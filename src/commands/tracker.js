import path from 'node:path';
import { findProjectRoot, loadWorkMetaOrThrow } from '../core/workspace.js';
import { isWorkId } from '../core/ids.js';
import { lifecycleOf } from '../core/lifecycle.js';
import { loadProjectConfig } from '../shared/config.js';
import { TRACKER_PROVIDER, TRANSITION_STATES, TrackerError, normalizeTrackerConfig, resolveTrackerSettings, withToken } from '../tracker/config.js';
import { workspacePath } from '../core/workspace.js';
import { readYaml, writeYaml } from '../core/yaml.js';
import { validateProjectConfig } from '../shared/config.js';
import { withWorkspaceLock } from '../utils/lock.js';
import { cleanToken, connectionPath, loadConnection, removeConnection, saveConnection } from '../tracker/connection.js';
import { connectionFor, requireCapability, sourceById } from '../tracker/sources/index.js';
import { connectionForLink, publicConnection, resolveConnections } from '../tracker/connections.js';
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
//   yallaflow tracker map <board link | board id> [--json]   (PF-0211: this project's board)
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
  // PF-0218: the link's own source (by id, or by tracker origin for older links).
  const connections = await resolveConnections(base.root);
  if (!connections.length) normalizeTrackerConfig(undefined);
  const found = connectionForLink(connections, base.link);
  if (!found?.settings) {
    const now = [...new Set(connections.map((conn) => conn.origin).filter(Boolean))].join(', ') || 'no tracker';
    throw new TrackerError('TRACKER_CONFIG_CHANGED', `${workId} is linked to ${base.link.tracker.origin}, but this project is now configured for ${now}. YallaFlow only writes to the tracker the ticket came from.`);
  }
  const settings = found.settings;
  if (!settings.writeBack) throw new TrackerError('TRACKER_WRITE_BACK_OFF', `Write-back is off for this project. Turn it on with "writeBack": true for the "${found.id}" source in .yallaflow/config.yaml (requirements.providers["tracker-api"] or requirements.sources).`);
  if (!base.link.claim) throw new TrackerError('TRACKER_NOT_CLAIMED', `${workId} no longer holds ticket #${base.link.ticket.id} (it was released or never picked up). Pull it again if the work should continue.`);
  const config = await loadProjectConfig(base.root).catch(() => ({}));
  const project = (typeof config?.project?.name === 'string' && config.project.name.trim()) || path.basename(base.root);
  return { ...base, settings, project, client: sourceClient(settings), events: [], changes: {} };
}

// PF-0216: tracker writes go through the ticket source; a write it cannot do is refused.
function sourceClient(settings) {
  const conn = connectionFor(settings);
  const source = sourceById(conn.provider);
  return {
    comment: (ticketId, body, ref) => { requireCapability(source, 'comment'); return source.comment(conn, ticketId, body, ref); },
    transition: (ticketId, ref, state) => { requireCapability(source, 'transition', state); return source.transition(conn, ticketId, ref, state); },
    release: (ticketId, ref, reason) => { requireCapability(source, 'release'); return source.release(conn, ticketId, ref, reason); }
  };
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
  // One read-only call checks the token. Its answer is not reported: without a board it spans
  // every board the account can see (PF-0211), and tickets are listed per project only.
  await sourceById(settings.provider).listReady(connectionFor(settings), { limit: 1 }, { env: {}, fetchImpl });
  const saved = await saveConnection({ baseUrl: origin, name: label, token: clean }, env);
  return { connected: true, baseUrl: origin, name: label, savedAt: saved.savedAt };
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
    // PF-0211: the board this project is linked to (shared config.yaml); null means the
    // Inbox refuses until someone runs `tracker map`.
    boardId: project?.boardId ?? null,
    user: connection ? { baseUrl: connection.baseUrl, name: connection.name, savedAt: connection.savedAt } : null,
    // PF-0217: every ticket source of this project with its state (never a token).
    sources: root ? (await resolveConnections(root, env)).map(publicConnection) : []
  };
}

// `yallaflow tracker sources [--json]` (PF-0217): this project's ticket sources, what is
// shared (config.yaml) and whether this computer has a token for each. Read-only.
export async function trackerSourcesCommand(options = {}) {
  const root = await findProjectRoot();
  if (!root) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
  const sources = (await resolveConnections(root)).map(publicConnection);
  if (options.json) return console.log(JSON.stringify({ schema: 'yallaflow.tracker-sources/1', sources }, null, 2));
  if (!sources.length) {
    console.log('No ticket source yet. Connect one: yallaflow tracker connect <tracker link>, then yallaflow tracker map <board link>.');
    return sources;
  }
  const WHAT = { ready: 'ready', 'needs-token': 'needs your token', 'needs-scope': 'needs a board', invalid: 'invalid' };
  for (const source of sources) {
    console.log(`${source.id}  ${source.name ?? source.provider}${source.origin ? ` (${source.origin})` : ''}${source.boardId ? ` · board ${source.boardId}` : ''} — ${WHAT[source.state]}${source.implicit ? ' · from your saved connection only' : ''}`);
    if (source.reason && source.state !== 'ready') console.log(`    ${source.reason}`);
  }
  return sources;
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
  console.log(`Connected to ${result.name} (${result.baseUrl}).`);
  const root = await findProjectRoot().catch(() => null);
  const info = root ? await describeConnection(root) : null;
  if (root && !info?.boardId) console.log('Next, link this project to its board: yallaflow tracker map <board link>');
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
  if (!info.connected) console.log('Not connected. Open Ticket Hub → Sources in the console and choose Connect, or run: yallaflow tracker connect <tracker link>');
  else console.log(`Connected to ${info.name} (${info.baseUrl})${info.source === 'project' ? ' — set in this project\'s config.yaml' : ''}.`);
  if (info.connected) console.log(info.boardId ? `This project shows approved tickets from board ${info.boardId}.` : 'This project is not linked to a board yet: yallaflow tracker map <board link>');
  return info;
}

// ---- This project's board (PF-0211) ------------------------------------------------------
// The board mapping is shared project configuration: it is written to
// requirements.providers["tracker-api"] in .yallaflow/config.yaml (baseUrl, boardId, and
// writeBack, on unless the entry already says otherwise), so a teammate who pulls the
// repository sees which tracker and board the project uses and connects with their own
// token. No token is ever written. The board is checked first with the developer's own
// token: a board they cannot see is refused and nothing is written.
export function parseBoardInput(input) {
  const text = String(input ?? '').trim();
  const bare = /^(?:board:)?(\d{1,12})$/i.exec(text);
  if (bare) return { boardId: Number(bare[1]), origin: null };
  let url;
  try { url = new URL(text); } catch { url = null; }
  const match = url && (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password ? /^(.*?)\/boards\/(\d{1,12})\/?$/.exec(url.pathname) : null;
  if (!match) throw new TrackerError('TRACKER_BOARD_INVALID', 'Give the board link as it appears in the browser (the task system address ending in /boards/<number>) or the board number.');
  return { boardId: Number(match[2]), origin: url.origin, baseUrl: `${url.origin}${match[1].replace(/\/+$/, '')}` };
}

// PF-0217: which shared entry `tracker map` changes — the legacy providers["tracker-api"]
// entry, or one requirements.sources[] entry (named with --source when there are several).
function mapTarget(config, sourceId) {
  const legacy = config?.requirements?.providers?.[TRACKER_PROVIDER] ?? null;
  const sources = Array.isArray(config?.requirements?.sources) ? config.requirements.sources : [];
  const listed = sources.filter((entry) => entry?.provider === TRACKER_PROVIDER);
  if (sourceId && sourceId !== TRACKER_PROVIDER) {
    const index = sources.findIndex((entry) => entry?.id === sourceId);
    if (index === -1) throw new TrackerError('TRACKER_SOURCE_UNKNOWN', `This project has no ticket source "${sourceId}" in config.yaml requirements.sources.`);
    if (sources[index].provider !== TRACKER_PROVIDER) throw new TrackerError('TRACKER_NOT_SUPPORTED', `Source "${sourceId}" is not a Tasks Sys source.`);
    return { kind: 'source', index, id: sourceId };
  }
  if (sourceId === TRACKER_PROVIDER || legacy || !listed.length) {
    if (!legacy && sources.some((entry) => entry?.id === TRACKER_PROVIDER)) return { kind: 'source', index: sources.findIndex((entry) => entry?.id === TRACKER_PROVIDER), id: TRACKER_PROVIDER };
    if (!sourceId && legacy && listed.length) throw new TrackerError('TRACKER_SOURCE_REQUIRED', `This project has several ticket sources (${[TRACKER_PROVIDER, ...listed.map((entry) => entry.id)].join(', ')}). Name one with --source <id>.`);
    return { kind: 'legacy', id: TRACKER_PROVIDER };
  }
  if (listed.length > 1) throw new TrackerError('TRACKER_SOURCE_REQUIRED', `This project has several ticket sources (${listed.map((entry) => entry.id).join(', ')}). Name one with --source <id>.`);
  return { kind: 'source', index: sources.indexOf(listed[0]), id: listed[0].id };
}

function flatEntry(config, target) {
  if (target.kind === 'legacy') return config?.requirements?.providers?.[TRACKER_PROVIDER] ?? null;
  const { id: _id, provider: _provider, scope, readiness: _readiness, ...rest } = config.requirements.sources[target.index];
  return { ...rest, ...(scope?.boardId !== undefined ? { boardId: scope.boardId } : {}) };
}

function withEntry(config, target, entry) {
  const requirements = { ...(config.requirements ?? {}) };
  if (target.kind === 'legacy') requirements.providers = { ...(requirements.providers ?? {}), [TRACKER_PROVIDER]: entry };
  else {
    const { boardId, ...rest } = entry;
    const sources = [...requirements.sources];
    const { id, provider, readiness } = sources[target.index];
    sources[target.index] = { id, provider, ...rest, scope: { boardId }, ...(readiness ? { readiness } : {}) };
    requirements.sources = sources;
  }
  return { ...config, requirements };
}

export async function mapTrackerBoard({ root, input, sourceId, env = process.env, fetchImpl } = {}) {
  const parsed = parseBoardInput(input);
  const file = path.join(workspacePath(root), 'config.yaml');
  const target = mapTarget(await readYaml(file), sourceId);
  const current = flatEntry(await readYaml(file), target);
  const connection = await loadConnection(env);
  let baseUrl = parsed.baseUrl ?? current?.baseUrl ?? connection?.baseUrl ?? null;
  if (!baseUrl) throw new TrackerError('TRACKER_NOT_CONFIGURED', 'No tracker is connected yet. Connect first (console: Ticket Hub → Sources → Connect, or yallaflow tracker connect <tracker link>), or give the full board link.');
  // Keep the project's own address form (a sub-path install) when the link is on the same origin.
  if (parsed.origin && current?.baseUrl) {
    try { if (new URL(current.baseUrl).origin === parsed.origin) baseUrl = current.baseUrl; } catch { /* the link's own form is used */ }
  }
  const entry = { ...(current ?? {}), baseUrl, boardId: parsed.boardId, writeBack: typeof current?.writeBack === 'boolean' ? current.writeBack : true };
  const settings = await resolveTrackerSettings(entry, env);
  try {
    await sourceById(settings.provider).listReady(connectionFor(settings), { limit: 1 }, { env, fetchImpl });
  } catch (error) {
    if (error.code === 'not_found') throw new TrackerError('TRACKER_BOARD_NOT_FOUND', `Board ${parsed.boardId} was not found at ${settings.origin}, or your tracker account is not a member of it. Nothing was changed.`);
    throw error;
  }
  return withWorkspaceLock(root, 'yallaflow tracker map', async () => {
    const config = await readYaml(file);
    const next = withEntry(config, mapTarget(config, sourceId ?? (target.kind === 'source' ? target.id : undefined)), entry);
    const problems = validateProjectConfig(next);
    if (problems.length) throw new TrackerError('TRACKER_CONFIG_INVALID', `config.yaml would not be valid; nothing was changed:\n${problems.join('\n')}`);
    await writeYaml(file, next);
    const previous = current?.boardId ?? null;
    return { mapped: true, source: target.id, name: settings.name, baseUrl: settings.baseUrl, boardId: parsed.boardId, previousBoardId: previous, writeBack: entry.writeBack };
  });
}

export async function trackerMapCommand(input, options = {}) {
  const root = await findProjectRoot();
  if (!root) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
  const result = await mapTrackerBoard({ root, input, sourceId: options.source });
  if (options.json) return console.log(JSON.stringify(result, null, 2));
  console.log(`This project now shows approved tickets from board ${result.boardId} of ${result.name} (${result.baseUrl}).`);
  console.log('Saved in .yallaflow/config.yaml, shared with your team through Git. No token was written: each teammate connects with their own.');
  if (result.previousBoardId && result.previousBoardId !== result.boardId) console.log(`It was board ${result.previousBoardId} before. Work already pulled stays linked to its ticket.`);
  return result;
}
