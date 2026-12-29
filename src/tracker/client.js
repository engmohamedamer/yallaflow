import { httpGet, httpSendJson } from '../intake/providers/http.js';
import { TRANSITION_STATES, TrackerError, trackerToken } from './config.js';
import { MAX_TICKET_PAYLOAD_BYTES } from '../intake/providers/ticket.js';

// Engineering Tracker Protocol v1 client (1.6.0, PF-0199). Every request goes to the
// configured origin only, with the token from the configured environment variable.
//   GET  /api/engineering/ready?board_id=&limit=
//   GET  /api/engineering/tasks/{id}
//   GET  /api/engineering/tasks/{id}/attachments/{attachment}
//   POST /api/engineering/tasks/{id}/claim       {ref, actor}
//   POST /api/engineering/tasks/{id}/comments    {body, ref}
//   POST /api/engineering/tasks/{id}/transition  {ref, state}
//   POST /api/engineering/tasks/{id}/release     {ref, reason}
// Protocol answers are {"error", "code"} on failure; codes are explained in plain words here.
const MESSAGES = Object.freeze({
  not_approved: 'This ticket is not approved for development yet. A board owner or admin approves it in the tracker first.',
  already_claimed: 'Another work item or person already picked up this ticket.',
  not_claimed_by_ref: 'This work item does not hold the ticket (it was released or picked up elsewhere).',
  no_column_for_state: 'The tracker board has no column for that state. A board owner or admin assigns column roles in the tracker.',
  no_ready_column: 'The tracker board has no Ready column. A board owner or admin assigns column roles in the tracker.',
  archived: 'This ticket is archived in the tracker.',
  not_found: 'The tracker has no such ticket, or YallaFlow\'s tracker account is not a member of its board.',
  unauthenticated: 'The tracker refused the token. Copy the whole token from the task system (Settings → YallaFlow connection) and check that it was not revoked.',
  forbidden: 'The tracker token is not allowed to do this. Use a token made for YallaFlow (engineering access).',
  rate_limited: 'The tracker is rate-limiting requests. Wait a minute and try again.',
  column_not_on_board: 'That column is not on this ticket\'s board.',
  use_release: 'A picked-up ticket goes back to the Ready column by releasing it: yallaflow tracker release <work-id> --reason "..."'
});

export function explainTrackerFailure(status, json) {
  const code = typeof json?.code === 'string' ? json.code : status === 401 ? 'unauthenticated' : status === 403 ? 'forbidden' : status === 404 ? 'not_found' : `http_${status}`;
  const message = MESSAGES[code] ?? (typeof json?.error === 'string' ? json.error.slice(0, 300) : `The tracker answered ${status}.`);
  return new TrackerError(code, message, { status, details: json && typeof json === 'object' ? { claim: json.claim ?? null } : null });
}

function taskPath(id) {
  if (!Number.isInteger(id) || id <= 0) throw new TrackerError('TRACKER_REF_INVALID', 'A ticket id is a positive whole number.');
  return `/api/engineering/tasks/${id}`;
}

// The intake adapter for protocol tickets (src/intake/providers/tracker-api.js), so the
// commands reach the provider layer only through the tracker layer.
export async function trackerAdapter() {
  const { providerById } = await import('../intake/providers/index.js');
  return providerById('tracker-api');
}

// A call only newer trackers answer: "not found" from an older one means the feature is missing.
async function newer(call, what) {
  try {
    return await call();
  } catch (error) {
    if (error.status === 404 || error.status === 405) throw new TrackerError('TRACKER_NOT_SUPPORTED', `This task system cannot ${what} yet. It needs the update that adds it (ask whoever runs the task system), or the ticket or board is not visible to your account.`, { status: error.status });
    throw error;
  }
}

export function createTrackerClient(settings, { env = process.env, fetchImpl } = {}) {
  const token = () => trackerToken(settings, env);
  const options = () => ({ headers: { Authorization: `Bearer ${token()}` }, allowedOrigin: settings.origin, fetchImpl });

  async function request(method, path, body, maxBytes) {
    const { status, ok, json } = await httpSendJson(`${settings.baseUrl}${path}`, body, { ...options(), method, ...(maxBytes ? { maxBytes } : {}) });
    if (!ok) throw explainTrackerFailure(status, json);
    if (!json || typeof json !== 'object') throw new TrackerError('TRACKER_BAD_RESPONSE', `The tracker's answer to ${path} was not the expected JSON.`);
    return json;
  }

  return Object.freeze({
    settings,
    async ready({ limit = 25 } = {}) {
      const query = new URLSearchParams({ limit: String(Math.max(1, Math.min(50, limit))) });
      if (settings.boardId) query.set('board_id', String(settings.boardId));
      const json = await request('GET', `/api/engineering/ready?${query}`);
      if (!Array.isArray(json.tasks)) throw new TrackerError('TRACKER_BAD_RESPONSE', 'The tracker\'s ready list has no tasks array.');
      return json.tasks;
    },
    async task(id) {
      const json = await request('GET', taskPath(id), undefined, MAX_TICKET_PAYLOAD_BYTES);
      if (!json.task || typeof json.task !== 'object') throw new TrackerError('TRACKER_BAD_RESPONSE', 'The tracker\'s ticket answer has no task.');
      return json;
    },
    // Raw bytes of one attachment (same origin, same token).
    async attachment(url, maxBytes) {
      const { buffer } = await httpGet(url, { ...options(), maxBytes, accept: '*/*' });
      return buffer;
    },
    async claim(id, ref, actor) {
      return (await request('POST', `${taskPath(id)}/claim`, { ref, ...(actor ? { actor } : {}) })).task;
    },
    // person: the developer typed it (PF-0246), so the tracker files it with people's comments.
    async comment(id, body, ref, { person = false } = {}) {
      return (await request('POST', `${taskPath(id)}/comments`, { body, ...(ref ? { ref } : {}), ...(person ? { person: true } : {}) })).comment;
    },
    // PF-0246: the board's columns, and a move of the held ticket to one of them. A tracker
    // that predates these answers 404 or 405; that is said plainly, never as "no such ticket".
    async columns(boardId) {
      const json = await newer(() => request('GET', `/api/engineering/boards/${Number(boardId)}/columns`), 'list a board\'s columns');
      if (!Array.isArray(json.columns)) throw new TrackerError('TRACKER_BAD_RESPONSE', 'The tracker\'s column list has no columns array.');
      return json.columns;
    },
    async move(id, ref, columnId) {
      return (await newer(() => request('POST', `${taskPath(id)}/move`, { ref, column_id: Number(columnId) }), 'move a ticket to a chosen column')).task;
    },
    async transition(id, ref, state) {
      if (!TRANSITION_STATES.includes(state)) throw new TrackerError('TRACKER_STATE_INVALID', `--state must be one of: ${TRANSITION_STATES.join(', ')}.`);
      return (await request('POST', `${taskPath(id)}/transition`, { ref, state })).task;
    },
    async release(id, ref, reason) {
      return (await request('POST', `${taskPath(id)}/release`, { ref, reason })).task;
    }
  });
}
