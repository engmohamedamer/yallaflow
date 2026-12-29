import * as trackerApi from './tracker-api.js';
import * as jira from './jira.js';
import { TrackerError } from '../config.js';

// Ticket source registry (PF-0216). A source is one plain module per provider:
//   id, label, capabilities { list, claim: 'atomic'|'best-effort'|false, comment,
//     transition: [states] | false, release, attachments, readiness: 'enforced'|'configured',
//     actor, cursor }, readyCap
//   listReady(conn, {limit, cursor}) -> { tickets, next }
//   getTicket(conn, externalId)      -> raw payload (normalized by the intake adapter of the same id)
//   readinessOf(conn, raw)           -> { ready, kind, by, at, evidence }
//   externalId(raw), scopeOf(raw), inScope(conn, raw)
//   claim / comment / transition / release (only where capabilities allow)
// Optional (PF-0219), for providers other than tracker-api:
//   resolveSettings(entry, env) -> settings {provider, name, origin, baseUrl, boardId, writeBack,
//                                  doneState} used by connection resolution
//   parseTicket(input, settings) -> the source's own ticket reference (default: a number)
//   intake(conn, raw)           -> { adapter, input, ref, raw, credential, download } for the pull
//   whoami(conn)                -> the account YallaFlow uses on that tracker (automation
//                                  identity), so a readiness marker it set is never accepted
// conn is a resolved connection: { id, provider, settings }. Adding a provider means adding
// one module here; the Inbox commands and Core rules do not change.
export const SOURCES = Object.freeze({ [trackerApi.id]: trackerApi, [jira.id]: jira });

// Test seam (PF-0219): tests register a stand-in source to exercise configured readiness.
// No provider ships through it; shipped sources are the SOURCES above.
const testSources = new Map();
export function registerSource(module) {
  testSources.set(module.id, module);
  return () => testSources.delete(module.id);
}

export function sourceById(provider) {
  const source = SOURCES[provider] ?? testSources.get(provider);
  if (!source) throw new TrackerError('TRACKER_PROVIDER_UNKNOWN', `Unknown ticket source ${JSON.stringify(provider)}. Use one of: ${Object.keys(SOURCES).join(', ')}.`);
  return source;
}

// A write the source cannot do is refused with a plain reason, never emulated.
export function requireCapability(source, capability, state) {
  const value = source.capabilities?.[capability];
  const ok = Array.isArray(value) ? (state === undefined || value.includes(state)) : Boolean(value);
  if (!ok) throw new TrackerError('TRACKER_NOT_SUPPORTED', `${source.label} does not support ${capability}${state ? ` to ${state}` : ''} from YallaFlow.`);
  return value;
}

// The connection a Tasks Sys settings object stands for (until PF-0217 resolves several).
export function connectionFor(settings, id = settings.provider) {
  return Object.freeze({ id, provider: settings.provider, settings });
}
