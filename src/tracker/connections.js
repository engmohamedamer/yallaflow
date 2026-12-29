import { loadProjectConfig } from '../shared/config.js';
import { TRACKER_PROVIDER, resolveTrackerSettings, trackerToken } from './config.js';
import { loadCredentials } from './connection.js';
import { sourceById } from './sources/index.js';
import { DEFAULT_READINESS_POLICY } from './readiness.js';

// Ticket Hub connections (PF-0217). A connection is a shared source entry from
// .yallaflow/config.yaml plus this developer's own credential for it:
//   shared:   requirements.sources[] {id, provider, baseUrl, scope, readiness, writeBack, …}
//             and the legacy requirements.providers["tracker-api"] (read as id "tracker-api")
//   personal: the saved credential for the same provider and origin, or the entry's
//             environment variable (never written to the project)
// With no shared entry at all, a saved Tasks Sys credential gives one implicit connection,
// which still needs a board (PF-0211).
//
// state: ready        mapped and a token is present
//        needs-token  mapped, no token on this computer
//        needs-scope  no board yet (`yallaflow tracker map`)
//        invalid      the entry does not validate (reason says why)
export const CONNECTION_STATES = Object.freeze(['ready', 'needs-token', 'needs-scope', 'invalid']);

function sharedEntries(config) {
  const block = config?.requirements ?? {};
  const entries = [];
  const legacy = block.providers?.[TRACKER_PROVIDER];
  if (legacy && typeof legacy === 'object') entries.push({ id: TRACKER_PROVIDER, provider: TRACKER_PROVIDER, entry: legacy, legacy: true });
  for (const source of Array.isArray(block.sources) ? block.sources : []) {
    if (!source || typeof source !== 'object') continue;
    const { id, provider, scope, readiness, ...rest } = source;
    // Tasks Sys settings are flat (boardId); another provider reads its own scope and readiness rule.
    const flat = { ...rest, ...(scope?.boardId !== undefined ? { boardId: scope.boardId } : {}) };
    const entry = provider === TRACKER_PROVIDER ? flat : { ...flat, scope, readiness };
    entries.push({ id, provider, readiness: readiness && typeof readiness === 'object' ? readiness : null, entry, legacy: false });
  }
  return entries;
}

async function resolveOne({ id, provider, entry, legacy, implicit = false, readiness = null }, env) {
  let module = null;
  try { module = sourceById(provider); } catch { module = null; }
  // A source whose readiness is always a configured marker (Jira) is one without saying so.
  const kind = readiness?.kind ?? (module?.capabilities?.readiness === 'configured' ? 'configured' : 'enforced');
  const base = { id, provider, legacy, implicit, entry: entry ?? null, code: null, name: null, origin: null, baseUrl: null, boardId: null, writeBack: false, doneState: null, readiness: kind, readinessApproval: kind === 'configured' ? (readiness?.approval ?? DEFAULT_READINESS_POLICY) : null };
  if (!module || (provider !== TRACKER_PROVIDER && typeof module.resolveSettings !== 'function')) return { ...base, state: 'invalid', reason: `Unknown ticket source provider ${JSON.stringify(provider)}.`, code: 'TRACKER_PROVIDER_UNKNOWN', settings: null };
  let settings;
  try {
    settings = provider === TRACKER_PROVIDER ? await resolveTrackerSettings(entry, env) : await module.resolveSettings(entry ?? {}, env);
  } catch (error) {
    return { ...base, state: 'invalid', reason: error.message, code: error.code ?? 'TRACKER_CONFIG_INVALID', settings: null };
  }
  const described = { ...base, name: settings.name, origin: settings.origin, baseUrl: settings.baseUrl, boardId: settings.boardId, writeBack: settings.writeBack, doneState: settings.doneState,
    // PF-0243: what a status-based source is set to (shown in Sources; never a credential).
    ...(settings.readyStatus ? { readyStatus: settings.readyStatus, states: settings.states, assignOnPull: settings.assignOnPull, claim: module.capabilities?.claim ?? null } : {}) };
  if (!settings.boardId) return { ...described, state: 'needs-scope', reason: provider === TRACKER_PROVIDER ? 'No board yet: yallaflow tracker map <board link>.' : `No ${module.label} project yet: yallaflow tracker map <project key> --source ${id}.`, settings };
  try {
    if (provider === TRACKER_PROVIDER) trackerToken(settings, env);
    else if (typeof module.hasCredential === 'function' && !module.hasCredential(settings, env)) throw new Error(`No token for ${settings.name ?? provider} on this computer.`);
  } catch (error) {
    return { ...described, state: 'needs-token', reason: error.message, settings };
  }
  return { ...described, state: 'ready', reason: null, settings };
}

// Every connection of this project, in config order (legacy entry first). Never throws for
// a bad entry: it is returned with state "invalid".
export async function resolveConnections(root, env = process.env) {
  const config = await loadProjectConfig(root).catch(() => ({}));
  const entries = sharedEntries(config);
  if (!entries.length) {
    const saved = (await loadCredentials(env)).find((item) => item.provider === TRACKER_PROVIDER);
    if (!saved) return [];
    return [await resolveOne({ id: TRACKER_PROVIDER, provider: TRACKER_PROVIDER, entry: undefined, legacy: false, implicit: true }, env)];
  }
  const resolved = [];
  for (const entry of entries) resolved.push(await resolveOne(entry, env));
  return resolved;
}

// What may be shown or serialized about a connection: never settings or a token.
export function publicConnection(conn) {
  const { settings: _settings, entry: _entry, ...rest } = conn;
  return rest;
}

// The configured connection a pulled ticket's link belongs to: by its source id (links made
// since PF-0218), otherwise the Tasks Sys connection on the link's tracker origin (older
// links). null when the project no longer has it.
export function connectionForLink(connections, link) {
  const origin = link?.tracker?.origin ?? null;
  const byId = link?.source?.id ? connections.find((conn) => conn.id === link.source.id) : null;
  if (byId) return byId.origin === origin ? byId : null;
  return connections.find((conn) => conn.provider === (link?.provider ?? 'tracker-api') && conn.origin === origin) ?? null;
}

// The connection a command should use: the one named, or the only one.
export function pickConnection(connections, id) {
  if (id) {
    const found = connections.find((conn) => conn.id === id);
    if (!found) throw Object.assign(new Error(`This project has no ticket source "${id}". Sources: ${connections.map((conn) => conn.id).join(', ') || 'none'}.`), { code: 'TRACKER_SOURCE_UNKNOWN' });
    return found;
  }
  if (connections.length > 1) throw Object.assign(new Error(`This project has several ticket sources (${connections.map((conn) => conn.id).join(', ')}). Name one with --source <id>.`), { code: 'TRACKER_SOURCE_REQUIRED' });
  return connections[0] ?? null;
}
