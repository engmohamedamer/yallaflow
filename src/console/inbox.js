// Tracker Inbox in the console (1.6.0, PF-0199). The console never talks to the tracker:
// every read and write is the canonical CLI command (`inbox list --json`, `inbox pull`,
// `tracker sync|release`) run through the runner, and Core keeps every rule (approval
// first, claim before create, write-back opt-in). Nothing here is polled: the inbox is
// read when the developer opens or refreshes the page.
import os from 'node:os';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { HttpError } from './create.js';
import { claimedGitName } from './actions.js';
import { DECISION_PROVENANCE_ENV, gateStatus, loadReviews } from '../reviews/store.js';
import { loadTrackerLink } from '../tracker/ledger.js';
import { loadWorkMetaOrThrow, workspacePath } from '../core/workspace.js';
import { isWorkId } from '../core/ids.js';
import { lifecycleOf } from '../core/lifecycle.js';
import { TICKET_READINESS_GATE } from '../tracker/readiness.js';
import { connectJira, connectTracker, describeConnection, jiraOptions } from '../commands/tracker.js';
import { removeConnection } from '../tracker/connection.js';

const MAX_REASON = 1000;

function cliText(result) {
  return (result.stderr || result.stdout || '').trim().split('\n').filter((line) => line.trim()).slice(0, 12).join('\n') || `yallaflow exited with ${result.status}`;
}

function parseJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}

// The inbox, or {error} when the tracker is not configured or unreachable: the page shows
// the reason (with the configuration snippet) instead of failing.
export async function readInbox(root, runner) {
  const result = await runner.runAside(root, ['inbox', 'list', '--json'], { timeoutMs: 45_000 });
  const parsed = parseJson(result.stdout);
  if (result.status === 0 && parsed?.tickets) return parsed;
  return { schema: 'yallaflow.inbox/1', tickets: [], error: parsed?.error ?? { code: 'INBOX_FAILED', message: cliText(result) } };
}

export function ticketArg(value) {
  // PF-0243: a Jira issue key (never something that could read as an option).
  if (typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_]{1,19}-\d{1,9}$/.test(value.trim())) return value.trim().toUpperCase();
  const id = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (!Number.isInteger(id) || id <= 0 || id > 1e12) throw new HttpError(422, 'INVALID', 'Name the ticket by its number.');
  return String(id);
}

// PF-0248: one waiting ticket in full, for the Preview dialog. Read-only (`inbox show`).
export async function previewTicket(root, ticket, source, runner) {
  const args = ['inbox', 'show', ticketArg(ticket), '--json'];
  if (source) {
    if (!/^[a-z][a-z0-9-]{0,39}$/.test(source)) throw new HttpError(422, 'INVALID', 'Name the ticket source by its id.');
    args.push(`--source=${source}`);
  }
  const result = await runner.runAside(root, args, { timeoutMs: 45_000 });
  const parsed = parseJson(result.stdout);
  if (result.status === 0 && parsed?.ticket) return parsed;
  return { schema: 'yallaflow.inbox.ticket/1', error: parsed?.error ?? { code: 'INBOX_FAILED', message: cliText(result) } };
}

export async function pullTicket(root, body, runner) {
  const args = ['inbox', 'pull', ticketArg(body?.ticket), '--json'];
  // PF-0218: the ticket's source when the project has several (a source id, never an option).
  if (body?.source !== undefined && body.source !== null && body.source !== '') {
    if (typeof body.source !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(body.source)) throw new HttpError(422, 'INVALID', 'Name the ticket source by its id.');
    args.push(`--source=${body.source}`);
  }
  const result = await runner.write(root, args);
  const parsed = parseJson(result.stdout);
  if (result.status === 0 && parsed?.pulled) return { ok: true, pulled: parsed.pulled };
  const error = parsed?.error;
  throw new HttpError(409, error?.code ?? 'REFUSED', error?.message ?? cliText(result));
}

// PF-0220: pulled tickets and their work items, from this checkout's own records only
// (tracker.json, meta.yaml, reviews.yaml), so the Ticket Hub shows them even when the
// tracker cannot be reached. Never the network, never a token.
export async function readLinked(root) {
  let names = [];
  try { names = (await readdir(path.join(workspacePath(root), 'work'))).filter((name) => isWorkId(name)); } catch { names = []; }
  const items = [];
  for (const id of names) {
    const link = await loadTrackerLink(root, id).catch(() => null);
    if (!link) continue;
    const meta = await loadWorkMetaOrThrow(root, id).catch(() => null);
    if (!meta) continue;
    const { ledger } = await loadReviews(root, id).catch(() => ({ ledger: { gates: {} } }));
    const last = link.events.filter((event) => ['comment', 'transition', 'release', 'sync'].includes(event.type)).at(-1) ?? null;
    const lifecycle = lifecycleOf(meta);
    items.push({
      workId: id,
      title: meta.title ?? meta.rawRequest ?? id,
      stage: meta.routingStatus === 'pending' ? 'PENDING' : meta.status ?? null,
      lifecycle,
      open: meta.status !== 'DONE' && lifecycle !== 'closed',
      source: link.source?.id ?? link.provider ?? 'tracker-api',
      provider: link.source?.provider ?? link.provider ?? 'tracker-api',
      tracker: { name: link.tracker?.name ?? null, origin: link.tracker?.origin ?? null },
      ticket: { id: link.ticket?.id ?? null, key: link.ticket?.key ?? null, title: link.ticket?.title ?? null, url: link.ticket?.url ?? null },
      held: Boolean(link.claim),
      writeBack: link.writeBack === true,
      lastSync: link.lastSync ? { at: link.lastSync.at, stage: link.lastSync.stage, lifecycle: link.lastSync.lifecycle } : null,
      lastEvent: last ? { type: last.type, ok: last.ok, at: last.at, state: last.state ?? null, error: last.ok ? null : (last.error ?? null) } : null,
      approval: link.approval ? { kind: link.approval.kind, status: link.approval.status, by: link.approval.by ?? null, reason: link.approval.reason ?? null } : null,
      readinessDecision: link.approval?.status === 'needs-human' ? gateStatus(ledger, TICKET_READINESS_GATE) : null,
      linkedAt: link.linkedAt ?? null
    });
  }
  items.sort((a, b) => String(b.linkedAt ?? '').localeCompare(String(a.linkedAt ?? '')) || b.workId.localeCompare(a.workId));
  return { schema: 'yallaflow.tracker-linked/1', items };
}

// PF-0246: the linked ticket as it is in the tracker now (column, comments by origin,
// attachments) and its board's columns, read when the Ticket tab asks. Never polled; a
// tracker that cannot be reached, or has no column list yet, is reported, not thrown.
export async function readTicket(root, workId, runner) {
  const run = async (args) => {
    const result = await runner.runAside(root, args, { timeoutMs: 45_000 });
    const parsed = parseJson(result.stdout);
    return result.status === 0 && parsed ? { data: parsed } : { error: cliText(result) };
  };
  const ticket = await run(['tracker', 'ticket', workId, '--json']);
  if (ticket.error) return { error: { code: 'TICKET_UNREADABLE', message: ticket.error } };
  const columns = await run(['tracker', 'columns', workId, '--json']);
  return { ...ticket.data, columns: columns.data?.columns ?? null, columnsNote: columns.error ?? null };
}

export async function trackerAction(root, workId, action, body, runner) {
  let args;
  if (action === 'readiness') return decideReadinessFromConsole(root, workId, body, runner);
  if (action === 'sync') args = ['tracker', 'sync', workId];
  // PF-0246: a comment the developer typed, a move to a chosen column, the ticket's new
  // content, and linking this work item to a ticket. Each is the CLI command, value by value.
  else if (action === 'comment') {
    const text = typeof body?.body === 'string' ? body.body.trim() : '';
    if (!text) throw new HttpError(422, 'MISSING', 'Write the comment.');
    if (text.length > 5000 || text.includes('\0')) throw new HttpError(422, 'INVALID', 'A comment is limited to 5000 characters.');
    args = ['tracker', 'comment', workId, `--body=${text}`];
  } else if (action === 'move') {
    const column = Number(body?.column);
    if (!Number.isInteger(column) || column <= 0 || column > 1e12) throw new HttpError(422, 'INVALID', 'Choose the column.');
    args = ['tracker', 'move', workId, `--column=${column}`];
  } else if (action === 'refresh') args = ['tracker', 'refresh', workId];
  else if (action === 'link') {
    args = ['tracker', 'link', workId, ticketArg(body?.ticket)];
    if (body?.source !== undefined && body.source !== null && body.source !== '') {
      if (typeof body.source !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(body.source)) throw new HttpError(422, 'INVALID', 'Name the ticket source by its id.');
      args.push(`--source=${body.source}`);
    }
  }
  else if (action === 'release') {
    const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
    if (!reason) throw new HttpError(422, 'MISSING', 'A reason is required.');
    if (reason.length > MAX_REASON || reason.includes('\0')) throw new HttpError(422, 'INVALID', `The reason is limited to ${MAX_REASON} characters.`);
    args = ['tracker', 'release', workId, `--reason=${reason}`];
  } else throw new HttpError(404, 'NOT_FOUND', 'Unknown tracker action.');
  const result = await runner.write(root, args);
  if (result.status === 0) return { ok: true, output: result.stdout.trim().split('\n').filter(Boolean) };
  throw new HttpError(409, 'REFUSED', cliText(result));
}

// PF-0220: a person's ticket-readiness decision (PF-0219) from the Ticket Hub. It is the same
// `yallaflow approve|feedback --stage ticket-readiness`, recorded as a console decision
// (identity not verified), and needs an explicit confirmation and a note in the person's words.
async function decideReadinessFromConsole(root, workId, body, runner) {
  const decision = body?.decision;
  if (!['approve', 'request_changes'].includes(decision)) throw new HttpError(422, 'INVALID', 'The decision is approve or request_changes.');
  if (body?.confirmed !== true) throw new HttpError(422, 'CONFIRMATION', 'Confirm that you checked the ticket and that this is your decision.');
  const note = typeof body?.note === 'string' ? body.note.trim() : '';
  if (!note) throw new HttpError(422, 'MISSING', 'Say in a few words why the ticket is (or is not) ready.');
  if (note.length > MAX_REASON || note.includes('\0')) throw new HttpError(422, 'INVALID', `The note is limited to ${MAX_REASON} characters.`);
  const link = await loadTrackerLink(root, workId).catch(() => null);
  if (link?.approval?.status !== 'needs-human') throw new HttpError(409, 'STALE', 'This ticket does not wait for a readiness decision. Nothing was recorded.');
  const provenance = JSON.stringify({ via: 'console', host: os.hostname(), claimedGitName: claimedGitName(root) });
  const args = decision === 'approve'
    ? ['approve', workId, `--stage=${TICKET_READINESS_GATE}`, `--note=${note}`]
    : ['feedback', workId, `--stage=${TICKET_READINESS_GATE}`, '--changes-requested', `--note=${note}`];
  const result = await runner.write(root, args, { env: { [DECISION_PROVENANCE_ENV]: provenance } });
  if (result.status !== 0) throw new HttpError(409, 'REFUSED', cliText(result));
  return { ok: true, decision, workId, recorded: 'console, identity not verified' };
}

// PF-0200: Configure (PF-0220: on the Ticket Hub's Sources tab). The developer's link and token are saved
// to their own user-level connection file (src/tracker/connection.js) after one read-only
// check; the token is never sent back or logged. This is the one place the console reaches
// the tracker itself, because the token must not travel through a command line.
export async function trackerConnection(root) {
  return describeConnection(root);
}

export async function connectTrackerFromConsole(root, body, options = {}) {
  const url = typeof body?.url === 'string' ? body.url : '';
  const token = typeof body?.token === 'string' ? body.token : '';
  if (url.length > 500 || token.length > 400) throw new HttpError(422, 'INVALID', 'The link or token is too long.');
  try {
    // PF-0243: Jira Cloud signs in with the account email and an API token.
    if (body?.provider === 'jira') {
      const email = typeof body?.email === 'string' ? body.email : '';
      if (email.length > 200) throw new HttpError(422, 'INVALID', 'The email is too long.');
      const done = await connectJira({ url, email, token, name: body?.name, ...options });
      return { ...done, connection: await describeConnection(root) };
    }
    const result = await connectTracker({ url, token, name: body?.name, ...options });
    return { ...result, connection: await describeConnection(root) };
  } catch (error) {
    throw new HttpError(422, error.code ?? 'TRACKER_CONNECT_FAILED', error.message);
  }
}

// PF-0211: the board this project lists tickets from. Runs `yallaflow tracker map` through
// the runner like every other write; the CLI checks the board with the developer's token and
// writes only the tracker block of config.yaml. The input is a board link or number, never
// something that could read as an option.
// PF-0243: this project's Jira project and the status that means ready (`tracker map --provider jira`).
// Every value is one argument written as --name=value, so none can read as an option.
async function mapJiraFromConsole(root, body, runner) {
  const project = typeof body?.project === 'string' ? body.project.trim() : '';
  if (!/^(?:[A-Za-z][A-Za-z0-9_]{1,19}|https:\/\/[^\s]{1,480})$/.test(project)) throw new HttpError(422, 'INVALID', 'Enter the Jira project key (for example VULT) or the project link from the browser.');
  const args = ['tracker', 'map', project, '--provider=jira', '--json'];
  const status = (value, what) => {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value !== 'string' || value.trim().length > 120 || /[\0\n\r]/.test(value)) throw new HttpError(422, 'INVALID', `The ${what} status name is not valid.`);
    return value.trim() || null;
  };
  for (const [key, flag, what] of [['readyStatus', 'ready-status', 'ready'], ['inProgressStatus', 'in-progress-status', 'in-progress'], ['inReviewStatus', 'in-review-status', 'in-review'], ['doneStatus', 'done-status', 'done']]) {
    const name = status(body?.[key], what);
    if (name) args.push(`--${flag}=${name}`);
  }
  if (typeof body?.assignOnPull === 'boolean') args.push(`--assign-on-pull=${body.assignOnPull}`);
  if (body?.source !== undefined && body.source !== null && body.source !== '') {
    if (typeof body.source !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(body.source)) throw new HttpError(422, 'INVALID', 'Name the ticket source by its id.');
    args.push(`--source=${body.source}`);
  }
  const result = await runner.write(root, args);
  const parsed = parseJson(result.stdout);
  if (result.status === 0 && parsed?.mapped) return { ok: true, mapped: parsed, connection: await describeConnection(root) };
  throw new HttpError(409, 'REFUSED', cliText(result));
}

// PF-0250: the lists the Jira setup card chooses from (projects, and one project's statuses),
// read with the developer's saved sign-in. Read-only and never the token.
export async function jiraSetupOptions(query, options = {}) {
  const site = query.get('site') ?? '';
  const project = query.get('project') ?? '';
  if (site.length > 500 || (project && !/^[A-Za-z][A-Za-z0-9_]{1,19}$/.test(project))) throw new HttpError(422, 'INVALID', 'Name the Jira project by its key.');
  try {
    return await jiraOptions({ site: site || null, project: project || null, ...options });
  } catch (error) {
    throw new HttpError(422, error.code ?? 'TRACKER_FAILED', error.message);
  }
}

export async function mapTrackerBoardFromConsole(root, body, runner) {
  if (body?.provider === 'jira') return mapJiraFromConsole(root, body, runner);
  const board = typeof body?.board === 'string' ? body.board.trim() : typeof body?.board === 'number' ? String(body.board) : '';
  if (!board || board.length > 500 || !/^(?:https?:\/\/[^\s]+|\d{1,12})$/.test(board)) throw new HttpError(422, 'INVALID', 'Paste the board link from the browser (the task system address ending in /boards/<number>) or the board number.');
  // PF-0220: the source whose board this is, when the project has several.
  const args = ['tracker', 'map', board, '--json'];
  if (body?.source !== undefined && body.source !== null && body.source !== '') {
    if (typeof body.source !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(body.source)) throw new HttpError(422, 'INVALID', 'Name the ticket source by its id.');
    args.push(`--source=${body.source}`);
  }
  const result = await runner.write(root, args);
  const parsed = parseJson(result.stdout);
  if (result.status === 0 && parsed?.mapped) return { ok: true, mapped: parsed, connection: await describeConnection(root) };
  throw new HttpError(409, 'REFUSED', cliText(result));
}

// Only the named provider's saved credential is removed; the other stays connected.
export async function disconnectTracker(root, body = null) {
  await removeConnection(process.env, body?.provider === 'jira' ? 'jira' : 'tracker-api');
  return { ok: true, connection: await describeConnection(root) };
}
