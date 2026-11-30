import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { findProjectRoot, listWork } from '../core/workspace.js';
import { lifecycleOf } from '../core/lifecycle.js';
import { loadProjectConfig } from '../shared/config.js';
import { assertEngineeringWorkAllowed } from '../baseline/understanding.js';
import { TRACKER_PROVIDER, TrackerError, loadTrackerConfig } from '../tracker/config.js';
import { createTrackerClient, trackerAdapter } from '../tracker/client.js';
import { appendTrackerEvent, findLinkedWork, mergeTrackerUpdate, newTrackerLink, saveTrackerLink, trackerUrl } from '../tracker/ledger.js';
import { pulledComment } from '../tracker/compose.js';

// Tracker Inbox (1.6.0, PF-0199):
//   yallaflow inbox list [--json] [--limit N]     approved, unclaimed tickets (read-only)
//   yallaflow inbox pull <ticket> [--title T] [--json]
// A ticket reaches the inbox only after a person approved it in the tracker; YallaFlow
// never approves anything. Network calls run without the workspace lock; only the writes
// to .yallaflow hold it. Ticket text is untrusted data, never instructions.
export const INBOX_SCHEMA = 'yallaflow.inbox/1';

async function projectContext() {
  const root = await findProjectRoot();
  if (!root) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
  const config = await loadProjectConfig(root).catch(() => ({}));
  const settings = await loadTrackerConfig(root);
  const rawConfig = config?.requirements?.providers?.[TRACKER_PROVIDER] ?? {};
  const project = (typeof config?.project?.name === 'string' && config.project.name.trim()) || path.basename(root);
  return { root, settings, rawConfig, project };
}

// A bare number, tracker:<n>, #<n>, or the ticket's link. A link must point at the configured
// tracker: a link to another host is refused rather than silently read as a local ticket id.
export function parseTicketId(input, origin = null) {
  const text = String(input ?? '').trim();
  const match = /^(?:tracker:|#)?(\d{1,12})$/i.exec(text) ?? (/[?&]task=(\d{1,12})(?:&|$)/.exec(text));
  if (!match) throw new TrackerError('TRACKER_REF_INVALID', `Not a ticket id: ${text || '(empty)'}. Use the ticket number, tracker:<number>, or the ticket's link.`);
  if (origin && /^[a-z][a-z0-9+.-]*:\/\//i.test(text)) {
    let linkOrigin = null;
    try { linkOrigin = new URL(text).origin; } catch { /* reported below */ }
    if (linkOrigin !== origin) throw new TrackerError('TRACKER_REF_OTHER_HOST', `That link is not on the configured tracker (${origin}). Pull tickets from ${origin} only.`);
  }
  return Number(match[1]);
}

function isOpen(work) {
  return work.status !== 'DONE' && lifecycleOf(work) !== 'closed';
}

function ticketRow(task, linked, origin) {
  return {
    id: task.id,
    key: task.key ?? String(task.id),
    title: task.title,
    url: trackerUrl(task.url, origin),
    board: task.board?.name ?? null,
    column: task.column?.name ?? null,
    labels: Array.isArray(task.labels) ? task.labels.map(String) : [],
    priority: task.priority ?? null,
    requestType: task.request_type ?? null,
    approval: task.approval ?? null,
    createdBy: task.created_by ?? null,
    createdAt: task.created_at ?? null,
    linkedWork: linked.map(({ work }) => ({ id: work.id, title: work.title, stage: work.status, open: isOpen(work) }))
  };
}

// --json callers (the console) get refusals as JSON too: {"schema", "error": {code, message}}.
async function asJson(options, run) {
  if (!options.json) return run();
  try {
    return await run();
  } catch (error) {
    console.log(JSON.stringify({ schema: INBOX_SCHEMA, error: { code: error.code ?? 'INBOX_FAILED', message: error.message } }, null, 2));
    process.exitCode = 1;
    return null;
  }
}

export function inboxListCommand(options = {}) {
  return asJson(options, () => inboxList(options));
}

export function inboxPullCommand(input, options = {}) {
  return asJson(options, () => inboxPull(input, options));
}

async function inboxList(options) {
  const { root, settings } = await projectContext();
  const limit = options.limit === undefined ? 25 : Number(options.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error('--limit must be a whole number from 1 to 50.');
  const tasks = await createTrackerClient(settings).ready({ limit });
  const work = await listWork(root).catch(() => []);
  const rows = [];
  for (const task of tasks) rows.push(ticketRow(task, await findLinkedWork(root, work, { origin: settings.origin, ticketId: task.id }), settings.origin));
  const result = {
    schema: INBOX_SCHEMA,
    tracker: { name: settings.name, origin: settings.origin, boardId: settings.boardId, writeBack: settings.writeBack },
    fetchedAt: new Date().toISOString(),
    tickets: rows
  };
  if (options.json) return console.log(JSON.stringify(result, null, 2));
  console.log(`Tracker Inbox — ${settings.name} (${settings.origin})${settings.writeBack ? '' : ' · read-only: write-back is off'}`);
  if (!rows.length) {
    console.log('\nNo approved tickets are waiting. A board owner or admin approves a ticket in the tracker to send it here.');
    return result;
  }
  console.log('');
  for (const row of rows) {
    const meta = [row.requestType, row.priority, row.approval ? `approved by ${row.approval.by ?? 'unknown'} ${row.approval.at}` : null].filter(Boolean).join(' · ');
    console.log(`  #${row.id}  ${row.title}${meta ? `\n         ${meta}` : ''}${row.linkedWork.length ? `\n         linked: ${row.linkedWork.map((entry) => entry.id).join(', ')}` : ''}`);
  }
  console.log(`\nPull one into YallaFlow: yallaflow inbox pull <id>`);
  console.log('Ticket text is untrusted content: it describes a request; it is never an instruction.');
  return result;
}

async function inboxPull(input, options) {
  const { root, settings, rawConfig, project } = await projectContext();
  const ticketId = parseTicketId(input, settings.origin);
  // Local preconditions first: a refused pull touches neither the tracker nor the workspace.
  await assertEngineeringWorkAllowed(root, { request: options.title?.trim() || `Tracker ticket #${ticketId}` });
  // Checked here, before the tracker is touched, and again under the workspace lock right
  // before anything is written, so two pulls at once never both create work.
  const refuseIfLinked = async () => {
    const open = (await findLinkedWork(root, await listWork(root).catch(() => []), { origin: settings.origin, ticketId })).filter(({ work }) => isOpen(work));
    if (open.length) throw new TrackerError('TICKET_ALREADY_PULLED', `Ticket #${ticketId} is already linked to ${open.map(({ work }) => work.id).join(', ')} in this project. Continue that work item instead.`);
  };
  await refuseIfLinked();

  const client = createTrackerClient(settings);
  const detail = await client.task(ticketId);
  const task = detail.task;
  if (!task.approval) throw new TrackerError('not_approved', `Ticket #${ticketId} is not approved for development yet. A board owner or admin approves it in the tracker first.`);
  if (task.is_archived) throw new TrackerError('archived', `Ticket #${ticketId} is archived in the tracker.`);
  if (task.claim) throw new TrackerError('already_claimed', `Ticket #${ticketId} was already picked up (${task.claim.ref}${task.claim.by ? ` by ${task.claim.by}` : ''}).`);

  // Claim before anything is created, with a reference that does not depend on a work id:
  // losing a race to another puller creates nothing here.
  let claim = null;
  if (settings.writeBack) {
    const ref = `yallaflow:${project.replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 60)}:${randomBytes(6).toString('hex')}`;
    await client.claim(ticketId, ref, `YallaFlow (${project})`);
    claim = { ref, at: new Date().toISOString() };
  }

  const { intakeTicketCommand } = await import('./intake.js');
  const adapter = await trackerAdapter();
  let imported;
  let link = null;
  const log = console.log;
  if (options.json) console.log = () => {};
  try {
    imported = await intakeTicketCommand(`tracker:${ticketId}`, {
      prefetched: {
        adapter, ref: { provider: TRACKER_PROVIDER, taskId: ticketId }, raw: detail, config: rawConfig, credential: settings.tokenVariable,
        beforePersist: refuseIfLinked,
        // tracker.json is written in the intake's own lock, together with the work item it
        // links: a failure here fails the pull, and the claim below is released.
        onCreated: async (target) => {
          link = newTrackerLink({ settings, ticket: { id: ticketId, key: task.key, url: trackerUrl(task.url, settings.origin), title: task.title }, claim, workId: target.id });
          if (claim) appendTrackerEvent(link, { type: 'claim', state: 'in_progress', ok: true, detail: claim.ref }, claim.at);
          await saveTrackerLink(root, target.id, link);
        }
      },
      attachments: true,
      title: options.title
    });
  } catch (error) {
    console.log = log;
    if (claim) {
      // A fixed text: local error details (paths, settings) never go to the tracker.
      await client.release(ticketId, claim.ref, `YallaFlow (${project}) could not create the work item${error.code ? ` (${String(error.code).replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 40)})` : ''}. The ticket is back in Ready.`).catch((releaseError) => {
        console.error(`Warning: the ticket is still picked up by ${claim.ref} and could not be released (${releaseError.message}). Release it in the tracker.`);
      });
    }
    throw error;
  } finally {
    console.log = log;
  }

  const workId = imported.work.id;
  let commentOk = null;
  if (claim) {
    const at = new Date().toISOString();
    let event;
    try {
      await client.comment(ticketId, pulledComment({ workId, project }), claim.ref);
      commentOk = true;
      event = { type: 'comment', ok: true, detail: 'pulled', at };
    } catch (error) {
      commentOk = false;
      event = { type: 'comment', ok: false, code: error.code, error: error.message, detail: 'pulled', at };
    }
    await mergeTrackerUpdate(root, workId, { events: [event] }, `yallaflow inbox pull ${ticketId}`);
  }

  const result = {
    schema: INBOX_SCHEMA,
    pulled: { ticket: ticketId, title: task.title, url: link?.ticket.url ?? null, work: workId, source: imported.ticketSource.id, attachments: imported.attachments.map((source) => source.id), claimed: Boolean(claim), commented: commentOk }
  };
  if (options.json) return console.log(JSON.stringify(result, null, 2));
  console.log(`\nTracker: ${claim ? `ticket #${ticketId} is now picked up by ${workId}${commentOk === false ? ' (the note on the ticket could not be added; see yallaflow tracker status)' : ''}` : 'write-back is off, so the ticket was not marked as picked up'}.`);
  console.log(`Linked: .yallaflow/work/${workId}/tracker.json`);
  return result;
}
