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

export function connectionPath(env = process.env) {
  if (env.YALLAFLOW_TRACKER_CONNECTION) return env.YALLAFLOW_TRACKER_CONNECTION;
  const base = process.platform === 'win32'
    ? (env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming'))
    : (env.XDG_CONFIG_HOME ?? path.join(os.homedir(), '.config'));
  return path.join(base, 'yallaflow', 'tracker.json');
}

// {baseUrl, name, token, savedAt} or null. A damaged file reads as "not connected".
export async function loadConnection(env = process.env) {
  let data;
  try {
    data = JSON.parse(await readFile(connectionPath(env), 'utf8'));
  } catch {
    return null;
  }
  if (data?.schemaVersion !== CONNECTION_SCHEMA || typeof data.baseUrl !== 'string' || typeof data.token !== 'string' || !data.token) return null;
  return { baseUrl: data.baseUrl, name: typeof data.name === 'string' ? data.name : null, token: data.token, savedAt: data.savedAt ?? null };
}

export async function saveConnection({ baseUrl, name = null, token }, env = process.env) {
  const file = connectionPath(env);
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = `${file}.${randomBytes(6).toString('hex')}.tmp`;
  const body = { schemaVersion: CONNECTION_SCHEMA, baseUrl, name, token, savedAt: new Date().toISOString() };
  await writeFile(temp, `${JSON.stringify(body, null, 2)}\n`, { mode: 0o600 });
  await chmod(temp, 0o600).catch(() => {});
  await rename(temp, file);
  return { baseUrl, name, savedAt: body.savedAt };
}

export async function removeConnection(env = process.env) {
  await rm(connectionPath(env), { force: true });
}

// A token typed or pasted by a person: one line, no spaces, sane length.
export function cleanToken(value) {
  const token = String(value ?? '').trim();
  if (!token || token.length > 400 || /\s/.test(token)) return null;
  return token;
}
