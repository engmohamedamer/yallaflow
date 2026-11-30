// Tracker Inbox in the console (1.6.0, PF-0199). The console never talks to the tracker:
// every read and write is the canonical CLI command (`inbox list --json`, `inbox pull`,
// `tracker sync|release`) run through the runner, and Core keeps every rule (approval
// first, claim before create, write-back opt-in). Nothing here is polled: the inbox is
// read when the developer opens or refreshes the page.
import { HttpError } from './create.js';
import { connectTracker, describeConnection } from '../commands/tracker.js';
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
  const id = typeof value === 'number' ? value : Number(String(value ?? '').trim());
  if (!Number.isInteger(id) || id <= 0 || id > 1e12) throw new HttpError(422, 'INVALID', 'Name the ticket by its number.');
  return String(id);
}

export async function pullTicket(root, body, runner) {
  const args = ['inbox', 'pull', ticketArg(body?.ticket), '--json'];
  const result = await runner.write(root, args);
  const parsed = parseJson(result.stdout);
  if (result.status === 0 && parsed?.pulled) return { ok: true, pulled: parsed.pulled };
  const error = parsed?.error;
  throw new HttpError(409, error?.code ?? 'REFUSED', error?.message ?? cliText(result));
}

export async function trackerAction(root, workId, action, body, runner) {
  let args;
  if (action === 'sync') args = ['tracker', 'sync', workId];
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

// PF-0200: Configure on the Approved tickets page. The developer's link and token are saved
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
    const result = await connectTracker({ url, token, name: body?.name, ...options });
    return { ...result, connection: await describeConnection(root) };
  } catch (error) {
    throw new HttpError(422, error.code ?? 'TRACKER_CONNECT_FAILED', error.message);
  }
}

export async function disconnectTracker(root) {
  await removeConnection();
  return { ok: true, connection: await describeConnection(root) };
}
