import { loadProjectConfig } from '../shared/config.js';
import { loadConnection } from './connection.js';

// Tracker Inbox configuration (1.6.0, PF-0199). The tracker is a developer decision kept in
// the human-owned .yallaflow/config.yaml, never something a ticket or a URL can choose:
//
//   "requirements": { "providers": { "tracker-api": {
//     "baseUrl": "https://tasks.example.com",   required; the only origin that receives the token
//     "name": "Tasks",                          optional display name
//     "boardId": 2,                             optional; limits the inbox to one board
//     "tokenVariable": "YALLAFLOW_TRACKER_TOKEN", optional; the environment variable holding the token
//     "writeBack": true,                        optional (default false): claim, comment, move
//     "doneState": "in_review"                  optional: in_review (default) | done
//   } } }
export const TRACKER_PROVIDER = 'tracker-api';
export const DEFAULT_TOKEN_VARIABLE = 'YALLAFLOW_TRACKER_TOKEN';
export const DONE_STATES = Object.freeze(['in_review', 'done']);
export const TRANSITION_STATES = Object.freeze(['in_progress', 'in_review', 'done']);

export class TrackerError extends Error {
  constructor(code, message, { status = null, details = null } = {}) {
    super(message);
    this.name = 'TrackerError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const CONFIG_SNIPPET = `"requirements": { "providers": { "${TRACKER_PROVIDER}": { "baseUrl": "https://tasks.example.com", "boardId": 2, "tokenVariable": "${DEFAULT_TOKEN_VARIABLE}", "writeBack": true } } }`;

// Validates a raw provider entry. Returns the normalized settings; throws TrackerError.
export function normalizeTrackerConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new TrackerError('TRACKER_NOT_CONFIGURED', `No tracker is connected. Open Approved tickets in the console and choose Configure (or run: yallaflow tracker connect <tracker link>), or add it to .yallaflow/config.yaml:\n  ${CONFIG_SNIPPET}`);
  }
  let url;
  try {
    url = new URL(String(raw.baseUrl ?? ''));
  } catch {
    throw new TrackerError('TRACKER_CONFIG_INVALID', `requirements.providers.${TRACKER_PROVIDER}.baseUrl must be the tracker's address, for example https://tasks.example.com.`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new TrackerError('TRACKER_CONFIG_INVALID', `requirements.providers.${TRACKER_PROVIDER}.baseUrl must be an http(s) URL.`);
  if (url.username || url.password) throw new TrackerError('TRACKER_CONFIG_INVALID', `requirements.providers.${TRACKER_PROVIDER}.baseUrl must not contain credentials; put the token in an environment variable.`);
  const tokenVariable = raw.tokenVariable === undefined ? DEFAULT_TOKEN_VARIABLE : String(raw.tokenVariable);
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,100}$/.test(tokenVariable)) throw new TrackerError('TRACKER_CONFIG_INVALID', `requirements.providers.${TRACKER_PROVIDER}.tokenVariable must be an environment variable name.`);
  if (raw.boardId !== undefined && raw.boardId !== null && !(Number.isInteger(raw.boardId) && raw.boardId > 0)) throw new TrackerError('TRACKER_CONFIG_INVALID', `requirements.providers.${TRACKER_PROVIDER}.boardId must be a positive integer.`);
  if (raw.writeBack !== undefined && typeof raw.writeBack !== 'boolean') throw new TrackerError('TRACKER_CONFIG_INVALID', `requirements.providers.${TRACKER_PROVIDER}.writeBack must be true or false.`);
  const doneState = raw.doneState ?? 'in_review';
  if (!DONE_STATES.includes(doneState)) throw new TrackerError('TRACKER_CONFIG_INVALID', `requirements.providers.${TRACKER_PROVIDER}.doneState must be one of: ${DONE_STATES.join(', ')}.`);
  const base = `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
  return Object.freeze({
    provider: TRACKER_PROVIDER,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 80) : url.host,
    baseUrl: base,
    origin: url.origin,
    boardId: raw.boardId ?? null,
    tokenVariable,
    writeBack: raw.writeBack === true,
    doneState
  });
}

// The developer's saved token for a settings object; kept out of the object itself so it
// can never be serialized with it.
const savedTokens = new WeakMap();

// 1.6.0 (PF-0200): a project's config.yaml entry wins; otherwise the developer's own
// connection (Configure in the console, `yallaflow tracker connect`) is used, with
// write-back on. The saved token is used only for the origin it was saved for, and an
// environment variable, when set, still takes precedence over it.
export async function loadTrackerConfig(root, env = process.env) {
  const config = await loadProjectConfig(root).catch(() => ({}));
  const entry = config?.requirements?.providers?.[TRACKER_PROVIDER];
  const connection = await loadConnection(env);
  let settings;
  if (entry) settings = normalizeTrackerConfig(entry);
  else if (connection) settings = Object.freeze({ ...normalizeTrackerConfig({ baseUrl: connection.baseUrl, name: connection.name ?? undefined, writeBack: true }), connected: true });
  else settings = normalizeTrackerConfig(entry);
  if (connection) {
    let origin = null;
    try { origin = new URL(connection.baseUrl).origin; } catch { /* ignored */ }
    if (origin === settings.origin) savedTokens.set(settings, connection.token);
  }
  return settings;
}

// Settings with a token given directly (used to check a connection before saving it).
export function withToken(settings, token) {
  savedTokens.set(settings, token);
  return settings;
}

// The token value is returned only to build a request header; it is never stored or printed.
export function trackerToken(settings, env = process.env) {
  const value = env[settings.tokenVariable];
  if (typeof value === 'string' && value.trim()) return value.trim();
  const saved = savedTokens.get(settings);
  if (saved) return saved;
  throw new TrackerError('TRACKER_TOKEN_MISSING', `No tracker token. Open Approved tickets in the console and choose Configure (or run: yallaflow tracker connect ${settings.baseUrl}), or set the environment variable ${settings.tokenVariable}.`);
}
