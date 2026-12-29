// The developer's own tracker connection (1.6.0, PF-0200): the tracker link and personal
// token entered once with Configure in the console (or `yallaflow tracker connect`).
// A user-level file, never inside a repository:
//   $XDG_CONFIG_HOME/yallaflow/tracker.json (or ~/.config/…, %APPDATA%\yallaflow\… on
//   Windows), mode 0600 in a 0700 directory.
// The token never reaches .yallaflow state, command output or the console API.
import { chmod, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const CONNECTION_SCHEMA = 1;
// PF-0217: several saved credentials (one per provider and tracker origin). Written only
// when a second origin is saved, so a single connection keeps the schema-1 file older
// YallaFlow versions read.
export const CREDENTIALS_SCHEMA = 2;
const DEFAULT_PROVIDER = 'tracker-api';

export function connectionPath(env = process.env) {
  if (env.YALLAFLOW_TRACKER_CONNECTION) return env.YALLAFLOW_TRACKER_CONNECTION;
  const base = process.platform === 'win32'
    ? (env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming'))
    : (env.XDG_CONFIG_HOME ?? path.join(os.homedir(), '.config'));
  return path.join(base, 'yallaflow', 'tracker.json');
}

function originOf(value) {
  try { return new URL(String(value)).origin; } catch { return null; }
}

function credential(entry, provider = DEFAULT_PROVIDER) {
  if (!entry || typeof entry.baseUrl !== 'string' || typeof entry.token !== 'string' || !entry.token) return null;
  const origin = originOf(entry.baseUrl);
  if (!origin) return null;
  return { provider: typeof entry.provider === 'string' ? entry.provider : provider, baseUrl: entry.baseUrl, origin, name: typeof entry.name === 'string' ? entry.name : null, token: entry.token, savedAt: entry.savedAt ?? null,
    // PF-0243: Jira Cloud signs in with the account email plus the API token.
    ...(typeof entry.email === 'string' && entry.email ? { email: entry.email } : {}) };
}

// Every saved credential: [{provider, baseUrl, origin, name, token, savedAt}]. Schema 1 is
// one tracker-api credential. A damaged file reads as "nothing saved".
export async function loadCredentials(env = process.env) {
  let data;
  try {
    data = JSON.parse(await readFile(connectionPath(env), 'utf8'));
  } catch {
    return [];
  }
  if (data?.schemaVersion === CONNECTION_SCHEMA) return [credential(data)].filter(Boolean);
  if (data?.schemaVersion === CREDENTIALS_SCHEMA && Array.isArray(data.credentials)) return data.credentials.map((entry) => credential(entry)).filter(Boolean);
  return [];
}

// {baseUrl, name, token, savedAt} of the first Tasks Sys credential, or null.
export async function loadConnection(env = process.env) {
  const found = (await loadCredentials(env)).find((entry) => entry.provider === DEFAULT_PROVIDER);
  return found ? { baseUrl: found.baseUrl, name: found.name, token: found.token, savedAt: found.savedAt } : null;
}

// Saves (or replaces) the credential for this provider and origin. One credential is
// written as schema 1; more than one as schema 2.
export async function saveConnection({ baseUrl, name = null, token, provider = DEFAULT_PROVIDER, email = null }, env = process.env) {
  const file = connectionPath(env);
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const savedAt = new Date().toISOString();
  const origin = originOf(baseUrl);
  const others = (await loadCredentials(env)).filter((entry) => !(entry.provider === provider && entry.origin === origin));
  const all = [...others, { provider, baseUrl, origin, name, token, savedAt, ...(email ? { email } : {}) }];
  const body = all.length === 1 && provider === DEFAULT_PROVIDER
    ? { schemaVersion: CONNECTION_SCHEMA, baseUrl, name, token, savedAt }
    : { schemaVersion: CREDENTIALS_SCHEMA, credentials: all.map(({ origin: _origin, ...entry }) => entry) };
  const temp = `${file}.${randomBytes(6).toString('hex')}.tmp`;
  await writeFile(temp, `${JSON.stringify(body, null, 2)}\n`, { mode: 0o600 });
  await chmod(temp, 0o600).catch(() => {});
  await rename(temp, file);
  return { baseUrl, name, savedAt };
}

// Removes the saved credentials of one provider (every provider when none is named). The
// others stay; the file is removed when nothing is left.
export async function removeConnection(env = process.env, provider = null) {
  const file = connectionPath(env);
  const rest = provider ? (await loadCredentials(env)).filter((entry) => entry.provider !== provider) : [];
  if (!rest.length) return rm(file, { force: true });
  const only = rest.length === 1 && rest[0].provider === DEFAULT_PROVIDER ? rest[0] : null;
  const body = only
    ? { schemaVersion: CONNECTION_SCHEMA, baseUrl: only.baseUrl, name: only.name, token: only.token, savedAt: only.savedAt }
    : { schemaVersion: CREDENTIALS_SCHEMA, credentials: rest.map(({ origin: _origin, ...entry }) => entry) };
  const temp = `${file}.${randomBytes(6).toString('hex')}.tmp`;
  await writeFile(temp, `${JSON.stringify(body, null, 2)}\n`, { mode: 0o600 });
  await chmod(temp, 0o600).catch(() => {});
  await rename(temp, file);
}

// A token typed or pasted by a person: one line, no spaces, sane length.
export function cleanToken(value) {
  const token = String(value ?? '').trim();
  if (!token || token.length > 400 || /\s/.test(token)) return null;
  return token;
}
