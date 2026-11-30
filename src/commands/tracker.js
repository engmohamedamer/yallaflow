import path from 'node:path';
import { findProjectRoot, loadWorkMetaOrThrow } from '../core/workspace.js';
import { isWorkId } from '../core/ids.js';
import { lifecycleOf } from '../core/lifecycle.js';
import { loadProjectConfig } from '../shared/config.js';
import { TRANSITION_STATES, TrackerError, loadTrackerConfig, normalizeTrackerConfig, withToken } from '../tracker/config.js';
import { cleanToken, connectionPath, loadConnection, removeConnection, saveConnection } from '../tracker/connection.js';
import { createTrackerClient } from '../tracker/client.js';
import { loadTrackerLink, mergeTrackerUpdate, withTrackerOperation } from '../tracker/ledger.js';
import { cleanComment, collectSyncFacts, outcomeLine, syncComment } from '../tracker/compose.js';

// Tracker write-back for a pulled ticket (1.6.0, PF-0199):
//   yallaflow tracker status <work-id> [--json]
//   yallaflow tracker sync <work-id>
//   yallaflow tracker comment <work-id> --body TEXT
//   yallaflow tracker transition <work-id> --state in_progress|in_review|done
//   yallaflow tracker release <work-id> --reason TEXT
//   yallaflow tracker connect <tracker link> [--name NAME]   (token read from stdin)
//   yallaflow tracker disconnect
//   yallaflow tracker connection [--json]
// Writes need write-back turned on in config.yaml and the ticket still held by this work
// item. Every attempt is recorded in work/<id>/tracker.json; a tracker failure is
// reported and never changes the work item's lifecycle.
export const TRACKER_STATUS_SCHEMA = 'yallaflow.tracker/1';

async function context(workId) {
  const root = await findProjectRoot();
  if (!root) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
  if (!workId) throw new Error('Name the work item: yallaflow tracker <action> <work-id>.');
  const meta = await loadWorkMetaOrThrow(root, workId);
  const link = await loadTrackerLink(root, workId);
  if (!link) throw new TrackerError('TRACKER_NOT_LINKED', `${workId} is not linked to a tracker ticket. Tickets are linked when they are pulled: yallaflow inbox pull <ticket>.`);
  return { root, meta, link };
}

async function writeContext(workId) {
  const base = await context(workId);
  const settings = await loadTrackerConfig(base.root);
  if (settings.origin !== base.link.tracker.origin) throw new TrackerError('TRACKER_CONFIG_CHANGED', `${workId} is linked to ${base.link.tracker.origin}, but this project is now configured for ${settings.origin}. YallaFlow only writes to the tracker the ticket came from.`);
  if (!settings.writeBack) throw new TrackerError('TRACKER_WRITE_BACK_OFF', 'Write-back is off for this project. Turn it on with "writeBack": true in requirements.providers["tracker-api"] in .yallaflow/config.yaml.');
  if (!base.link.claim) throw new TrackerError('TRACKER_NOT_CLAIMED', `${workId} no longer holds ticket #${base.link.ticket.id} (it was released or never picked up). Pull it again if the work should continue.`);
  const config = await loadProjectConfig(base.root).catch(() => ({}));
  const project = (typeof config?.project?.name === 'string' && config.project.name.trim()) || path.basename(base.root);
  return { ...base, settings, project, client: createTrackerClient(settings), events: [], changes: {} };
}

// One tracker command per work item at a time; the link is read inside, so it is current.
async function writeOperation(workId, fn) {
  const root = await findProjectRoot();
  if (!root) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
  if (!isWorkId(String(workId ?? ''))) throw new Error(`Not a work item id: ${workId}.`);
  return withTrackerOperation(root, workId, () => writeContext(workId).then(fn));
}

// Runs one tracker call and remembers its event; persist() merges them into the current file.
async function recorded(ctx, event, call) {
  const at = new Date().toISOString();
  try {
    const value = await call();
    ctx.events.push({ ...event, ok: true, at });
    return { ok: true, value };
  } catch (error) {
    ctx.events.push({ ...event, ok: false, code: error.code, error: error.message, at });
    return { ok: false, error };
  }
}

async function persist(ctx, label) {
  await mergeTrackerUpdate(ctx.root, ctx.meta.id, { events: ctx.events, ...ctx.changes }, label);
}

function failIfAny(results) {
  const failed = results.filter((result) => result && !result.ok);
  if (failed.length) throw new TrackerError(failed[0].error.code ?? 'TRACKER_FAILED', `The tracker update did not complete: ${failed[0].error.message} (recorded in tracker.json; the work item is unchanged).`);
}

export async function trackerStatusCommand(workId, options = {}) {
  const { link, meta } = await context(workId);
  const result = { schema: TRACKER_STATUS_SCHEMA, work: { id: meta.id, title: meta.title, stage: meta.status, lifecycle: lifecycleOf(meta) }, ...link };
  if (options.json) return console.log(JSON.stringify(result, null, 2));
  console.log(`${meta.id} ↔ ${link.tracker.name} ticket #${link.ticket.id} — ${link.ticket.title}`);
  if (link.ticket.url) console.log(`Ticket: ${link.ticket.url}`);
  console.log(`Picked up: ${link.claim ? `yes (${link.claim.ref}, ${link.claim.at})` : 'no'}`);
  console.log(`Last sync: ${link.lastSync ? `${link.lastSync.at} (stage ${link.lastSync.stage})` : 'never'}`);
  const recent = link.events.slice(-8);
  if (recent.length) {
    console.log('Recent tracker updates:');
    for (const event of recent) console.log(`  ${event.id} ${event.at} ${event.type}${event.state ? ` → ${event.state}` : ''}: ${event.ok ? 'ok' : `failed${event.error ? ` — ${event.error}` : ''}`}`);
  }
  return result;
}

export async function trackerCommentCommand(workId, options = {}) {
  const body = cleanComment(options.body);
  return writeOperation(workId, async (ctx) => {
    const result = await recorded(ctx, { type: 'comment' }, () => ctx.client.comment(ctx.link.ticket.id, body, ctx.link.claim.ref));
    await persist(ctx, `yallaflow tracker comment ${workId}`);
    failIfAny([result]);
    console.log(`Comment added to ticket #${ctx.link.ticket.id}.`);
  });
}

export async function trackerTransitionCommand(workId, options = {}) {
  if (!TRANSITION_STATES.includes(options.state)) throw new Error(`--state must be one of: ${TRANSITION_STATES.join(', ')}.`);
  return writeOperation(workId, async (ctx) => {
    const result = await recorded(ctx, { type: 'transition', state: options.state }, () => ctx.client.transition(ctx.link.ticket.id, ctx.link.claim.ref, options.state));
    await persist(ctx, `yallaflow tracker transition ${workId}`);
    failIfAny([result]);
    console.log(`Ticket #${ctx.link.ticket.id} moved to ${options.state.replace('_', ' ')}.`);
  });
}

export async function trackerReleaseCommand(workId, options = {}) {
  const reason = String(options.reason ?? '').trim();
  if (!reason) throw new Error('--reason is required: say why the ticket goes back to Ready.');
  return writeOperation(workId, async (ctx) => {
    const result = await recorded(ctx, { type: 'release', state: 'ready', detail: reason }, () => ctx.client.release(ctx.link.ticket.id, ctx.link.claim.ref, cleanComment(reason)));
    if (result.ok) ctx.changes.claim = null;
    await persist(ctx, `yallaflow tracker release ${workId}`);
    failIfAny([result]);
    console.log(`Ticket #${ctx.link.ticket.id} was released back to Ready.`);
  });
}

// The outcome comment plus the move that matches the work item's state:
//   DONE → doneState (in_review by default) · closed → release · otherwise comment only.
// An unchanged state is never posted twice.
export function trackerSyncCommand(workId, options = {}) {
  return writeOperation(workId, (ctx) => sync(ctx, options));
}

async function sync(ctx, options) {
  const { facts, digest } = await collectSyncFacts(ctx.root, ctx.meta);
  if (ctx.link.lastSync?.digest === digest && !options.force) {
    console.log(`Ticket #${ctx.link.ticket.id} is already up to date (${outcomeLine(facts)}).`);
    return { changed: false };
  }
  const results = [];
  const comment = await recorded(ctx, { type: 'comment', detail: 'sync' }, () => ctx.client.comment(ctx.link.ticket.id, syncComment(facts, { project: ctx.project }), ctx.link.claim.ref));
  results.push(comment);
  if (comment.ok) {
    if (facts.lifecycle === 'closed') {
      const release = await recorded(ctx, { type: 'release', state: 'ready', detail: 'work closed' }, () => ctx.client.release(ctx.link.ticket.id, ctx.link.claim.ref, `Closed in YallaFlow without delivery${facts.closedAs ? ` (${facts.closedAs})` : ''}.`));
      if (release.ok) ctx.changes.claim = null;
      results.push(release);
    } else if (facts.stage === 'DONE') {
      results.push(await recorded(ctx, { type: 'transition', state: ctx.settings.doneState }, () => ctx.client.transition(ctx.link.ticket.id, ctx.link.claim.ref, ctx.settings.doneState)));
    }
  }
  if (results.every((result) => result.ok)) ctx.changes.lastSync = { at: new Date().toISOString(), stage: facts.stage, lifecycle: facts.lifecycle, digest };
  await persist(ctx, `yallaflow tracker sync ${ctx.meta.id}`);
  failIfAny(results);
  const moved = facts.lifecycle === 'closed' ? ' and released it back to Ready' : facts.stage === 'DONE' ? ` and moved it to ${ctx.settings.doneState.replace('_', ' ')}` : '';
  console.log(`Ticket #${ctx.link.ticket.id} updated: ${outcomeLine(facts)} (comment added${moved}).`);
  return { changed: true };
}

// ---- The developer's own connection (1.6.0, PF-0200) ------------------------------------
// Configure in the console and `tracker connect` both land here: the link is reduced to the
// tracker's origin, the token is checked with one read-only call, and only then saved to the
// user-level connection file (never to the project).
export async function connectTracker({ url, token, name, env = process.env, fetchImpl } = {}) {
  let origin;
  try {
    const parsed = new URL(String(url ?? '').trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('scheme');
    if (parsed.username || parsed.password) throw new Error('credentials');
    origin = parsed.origin;
  } catch {
    throw new TrackerError('TRACKER_CONFIG_INVALID', 'Enter the task system link as it appears in the browser address bar (it starts with https).');
  }
  const clean = cleanToken(token);
  if (!clean) throw new TrackerError('TRACKER_TOKEN_MISSING', 'Paste the token you created in the task system (Settings → YallaFlow connection).');
  const label = typeof name === 'string' && name.trim() ? name.trim().slice(0, 80) : 'Tasks Sys';
  const settings = withToken(normalizeTrackerConfig({ baseUrl: origin, name: label, tokenVariable: 'YALLAFLOW_TRACKER_TOKEN_UNUSED' }), clean);
  const tickets = await createTrackerClient(settings, { env: {}, fetchImpl }).ready({ limit: 1 });
  const saved = await saveConnection({ baseUrl: origin, name: label, token: clean }, env);
  return { connected: true, baseUrl: origin, name: label, savedAt: saved.savedAt, waiting: Array.isArray(tickets) ? tickets.length : 0 };
}

// What the developer is connected to, without the token. A project config.yaml entry wins.
export async function describeConnection(root, env = process.env) {
  const connection = await loadConnection(env);
  let project = null;
  if (root) {
    const config = await loadProjectConfig(root).catch(() => ({}));
    const entry = config?.requirements?.providers?.['tracker-api'];
    if (entry) {
      try { project = normalizeTrackerConfig(entry); } catch { project = null; }
    }
  }
  return {
    connected: Boolean(connection || project),
    source: project ? 'project' : connection ? 'user' : null,
    baseUrl: project?.baseUrl ?? connection?.baseUrl ?? null,
    name: project?.name ?? connection?.name ?? null,
    savedAt: connection?.savedAt ?? null,
    user: connection ? { baseUrl: connection.baseUrl, name: connection.name, savedAt: connection.savedAt } : null
  };
}

async function readStdin() {
  if (process.stdin.isTTY) process.stderr.write('Paste the token from the task system (Settings → YallaFlow connection), then press Enter: ');
  let text = '';
  for await (const chunk of process.stdin) {
    text += chunk;
    if (process.stdin.isTTY && text.includes('\n')) break;
    if (text.length > 4096) break;
  }
  return text.split('\n')[0];
}

export async function trackerConnectCommand(url, options = {}) {
  const result = await connectTracker({ url, token: await readStdin(), name: options.name });
  console.log(`Connected to ${result.name} (${result.baseUrl}). ${result.waiting ? 'Approved tickets are waiting' : 'No approved tickets are waiting right now'}.`);
  console.log(`The token is saved for you only in ${connectionPath()} (never in the project).`);
  return result;
}

export async function trackerDisconnectCommand() {
  await removeConnection();
  console.log('Disconnected. The saved tracker token was removed from this computer.');
}

export async function trackerConnectionCommand(options = {}) {
  const root = await findProjectRoot().catch(() => null);
  const info = await describeConnection(root);
  if (options.json) return console.log(JSON.stringify(info, null, 2));
  if (!info.connected) console.log('Not connected. Open Approved tickets in the console and choose Configure, or run: yallaflow tracker connect <tracker link>');
  else console.log(`Connected to ${info.name} (${info.baseUrl})${info.source === 'project' ? ' — set in this project\'s config.yaml' : ''}.`);
  return info;
}
