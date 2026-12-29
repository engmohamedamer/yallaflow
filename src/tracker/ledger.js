import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { workspacePath } from '../core/workspace.js';
import { writeYamlAtomic } from '../core/yaml.js';
import { redactSecrets } from '../security/redact.js';
import { withWorkspaceLock } from '../utils/lock.js';

// work/<id>/tracker.json (1.6.0, PF-0199): the work item's link to its tracker ticket and
// an append-only ledger of every tracker write YallaFlow attempted (claim, comment,
// transition, release, sync), successful or not. CLI-owned; written only by
// `yallaflow inbox pull` and `yallaflow tracker …`. A failed tracker call is recorded here
// and never changes the work item's lifecycle.
export const TRACKER_LINK_SCHEMA = 1;
export const TRACKER_FILE = 'tracker.json';
const MAX_EVENTS = 500;

export function trackerLinkPath(root, workId) {
  return path.join(workspacePath(root), 'work', workId, TRACKER_FILE);
}

export async function loadTrackerLink(root, workId) {
  let text;
  try {
    text = await readFile(trackerLinkPath(root, workId), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  const link = JSON.parse(text);
  if (link?.schemaVersion !== TRACKER_LINK_SCHEMA || !link.ticket || !Array.isArray(link.events)) {
    throw new Error(`${TRACKER_FILE} for ${workId} is not a valid tracker link (run yallaflow doctor).`);
  }
  return link;
}

// PF-0218: `source` (the project's source id and provider) and `ticket.externalId` are
// optional additions; schemaVersion stays 1 so older YallaFlow versions keep reading links.
export function newTrackerLink({ settings, ticket, claim, workId, source = null, at = new Date().toISOString() }) {
  return {
    schemaVersion: TRACKER_LINK_SCHEMA,
    workId,
    provider: settings.provider,
    ...(source ? { source: { id: source.id, provider: source.provider } } : {}),
    tracker: { name: settings.name, origin: settings.origin },
    ticket: { id: ticket.id, externalId: String(ticket.externalId ?? ticket.id), key: ticket.key ?? String(ticket.id), url: ticket.url ?? null, title: ticket.title },
    writeBack: settings.writeBack,
    claim: claim ?? null,
    linkedAt: at,
    lastSync: null,
    events: []
  };
}

export async function saveTrackerLink(root, workId, link) {
  await writeYamlAtomic(trackerLinkPath(root, workId), link);
}

// Appends one event (E-###) and returns it. Error text is redacted and bounded.
export function appendTrackerEvent(link, event, at = new Date().toISOString()) {
  const last = Number(/^E-(\d+)$/.exec(link.events.at(-1)?.id ?? '')?.[1] ?? 0);
  const next = Math.max(last, link.events.length) + 1;
  const entry = {
    id: `E-${String(next).padStart(3, '0')}`,
    type: event.type,
    ...(event.state ? { state: event.state } : {}),
    at,
    ok: event.ok === true,
    ...(event.code ? { code: event.code } : {}),
    ...(event.error ? { error: redactSecrets(String(event.error)).slice(0, 300) } : {}),
    ...(event.detail ? { detail: redactSecrets(String(event.detail)).slice(0, 300) } : {})
  };
  link.events.push(entry);
  if (link.events.length > MAX_EVENTS) link.events.splice(0, link.events.length - MAX_EVENTS);
  return entry;
}

// Every tracker link in this checkout, read once (PF-0215): lookup(origin, ticketId) returns
// the work items linked to that ticket. Use it when checking many tickets at once.
export async function linkedWorkIndex(root, workItems) {
  const byTicket = new Map();
  for (const work of workItems) {
    const link = await loadTrackerLink(root, work.id).catch(() => null);
    if (!link?.tracker?.origin || link.ticket?.id === undefined) continue;
    const key = `${link.tracker.origin}\0${link.ticket.id}`;
    if (!byTicket.has(key)) byTicket.set(key, []);
    byTicket.get(key).push({ work, link });
  }
  return { lookup: (origin, ticketId) => byTicket.get(`${origin}\0${ticketId}`) ?? [] };
}

// Work items in this checkout that are linked to the same tracker ticket.
export async function findLinkedWork(root, workItems, { origin, ticketId }) {
  return (await linkedWorkIndex(root, workItems)).lookup(origin, ticketId);
}

// Applies one command's tracker updates to the CURRENT tracker.json under the workspace lock:
// the file is re-read, this command's new events are appended after whatever another command
// recorded meanwhile (renumbered), and only the fields this command changed are set. Network
// calls never run under the lock, so two tracker commands can overlap; neither loses the
// other's events, claim change or sync.
export async function mergeTrackerUpdate(root, workId, { events = [], claim, lastSync, pendingSync } = {}, label = `yallaflow tracker ${workId}`) {
  return withWorkspaceLock(root, label, async () => {
    const current = await loadTrackerLink(root, workId);
    if (!current) throw new Error(`${TRACKER_FILE} for ${workId} disappeared while the tracker was being updated.`);
    for (const event of events) {
      const { id: _drop, at, ...rest } = event;
      appendTrackerEvent(current, rest, at);
    }
    if (claim !== undefined) current.claim = claim;
    if (lastSync !== undefined) current.lastSync = lastSync;
    // PF-0244 (optional field, schemaVersion stays 1): an outcome comment that was posted while
    // the move after it failed. Present only while that move is still owed.
    if (pendingSync) current.pendingSync = pendingSync;
    else if (pendingSync === null) delete current.pendingSync;
    await saveTrackerLink(root, workId, current);
    return current;
  });
}

// A ticket link the console may show: http(s) on the tracker's own origin only.
export function trackerUrl(value, origin) {
  try {
    const url = new URL(String(value ?? ''));
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.origin === origin ? url.href : null;
  } catch {
    return null;
  }
}

// One tracker command per work item at a time (sync, comment, transition, release), so two
// syncs can never both post the same outcome. A personal, git-ignored marker directory under
// .yallaflow/local/; a marker older than OP_STALE_MS (a killed process) is cleared.
const OP_STALE_MS = 5 * 60 * 1000;
export async function withTrackerOperation(root, workId, fn) {
  const dir = path.join(workspacePath(root), 'local', 'tracker-ops');
  await mkdir(dir, { recursive: true });
  const marker = path.join(dir, workId);
  try {
    await mkdir(marker);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const info = await stat(marker).catch(() => null);
    if (info && Date.now() - info.mtimeMs < OP_STALE_MS) {
      throw Object.assign(new Error(`Another tracker update for ${workId} is running. Try again when it has finished.`), { code: 'TRACKER_BUSY' });
    }
    await rm(marker, { recursive: true, force: true });
    await mkdir(marker);
  }
  try {
    return await fn();
  } finally {
    await rm(marker, { recursive: true, force: true });
  }
}
