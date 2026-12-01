import { extractAcceptanceSection, isHttpUrl, TICKET_SHAPE_VERSION } from './ticket.js';

// Engineering Tracker Protocol adapter (1.6.0, PF-0199). A self-hosted tracker that speaks
// the protocol (first implementer: TaskManagment) is configured in config.yaml
// requirements.providers["tracker-api"]; see src/tracker/config.js. Accepts:
//   tracker:420                                  short form
//   <baseUrl>/boards/2?task=420                  the ticket's web URL on the configured tracker
//   GET /api/engineering/tasks/{id} answer        {"task": {...}} as a payload file
export const id = 'tracker-api';
export const label = 'Engineering Tracker';
export const credentialVariables = ['YALLAFLOW_TRACKER_TOKEN'];

export function parseRef(input) {
  const short = /^tracker:(\d+)$/i.exec(input);
  if (short) return { provider: id, taskId: Number(short[1]) };
  if (!isHttpUrl(input)) return null;
  const url = new URL(input);
  const task = url.searchParams.get('task');
  if (!/^\/boards\/\d+\/?$/.test(url.pathname) || !/^\d+$/.test(task ?? '')) return null;
  return { provider: id, taskId: Number(task), webOrigin: url.origin };
}

export function describeRef(ref) {
  return `tracker:${ref.taskId}`;
}

// The configured tracker, resolved exactly as the Tracker Inbox does it (PF-0210): the
// project's config.yaml entry, otherwise the developer's saved connection; the token is the
// environment variable when set, otherwise the saved token for that same origin.
async function settingsFor(ref, config, env) {
  const { resolveTrackerSettings } = await import('../../tracker/config.js');
  const settings = await resolveTrackerSettings(config && Object.keys(config).length ? config : undefined, env);
  // A web URL names a tracker; the token still goes only to the configured one.
  if (ref.webOrigin && ref.webOrigin !== settings.origin) {
    throw new Error(`${label}: ${ref.webOrigin} is not the configured tracker (${settings.origin}). YallaFlow never sends a token to a host taken only from a ticket URL.`);
  }
  return settings;
}

export async function fetchTicket(ref, { env = process.env, config = {}, fetchImpl } = {}) {
  const settings = await settingsFor(ref, config, env);
  const { createTrackerClient } = await import('../../tracker/client.js');
  const payload = await createTrackerClient(settings, { env, fetchImpl }).task(ref.taskId);
  return { payload, credential: settings.tokenVariable };
}

// Attachments are downloaded from the tracker's own origin with the same token as the ticket
// (environment variable or the saved connection). No token: the request goes without one
// and the tracker's refusal is recorded as "not downloaded".
export async function attachmentRequest(ref, { env = process.env, config = {} } = {}) {
  const { trackerToken } = await import('../../tracker/config.js');
  const settings = await settingsFor(ref, config, env);
  let token = null;
  try { token = trackerToken(settings, env); } catch { token = null; }
  return { headers: token ? { Authorization: `Bearer ${token}` } : {}, allowedOrigin: settings.origin };
}

export function normalize(raw) {
  const task = raw?.task && typeof raw.task === 'object' ? raw.task : raw;
  if (!task || typeof task !== 'object' || !Number.isInteger(task.id) || typeof task.title !== 'string') {
    throw new Error('Not an Engineering Tracker ticket: expected {"task": {...}} with id and title (GET /api/engineering/tasks/{id}).');
  }
  const description = typeof task.description === 'string' ? task.description : '';
  const comments = (Array.isArray(task.comments) ? task.comments : []).map((comment, index) => ({
    id: String(comment.id ?? index + 1),
    author: comment.by ?? null,
    createdAt: comment.at ?? null,
    body: typeof comment.body === 'string' ? comment.body : '',
    bot: false
  }));
  const attachments = (Array.isArray(task.attachments) ? task.attachments : []).map((entry, index) => ({
    id: String(entry.id ?? index + 1),
    name: typeof entry.name === 'string' && entry.name.trim() ? entry.name : `attachment-${index + 1}`,
    ...(isHttpUrl(entry.download_url) ? { url: entry.download_url } : {}),
    ...(Number.isInteger(entry.size) ? { sizeBytes: entry.size } : {}),
    ...(typeof entry.mime_type === 'string' ? { contentType: entry.mime_type } : {})
  }));
  const approval = task.approval && typeof task.approval === 'object' && task.approval.at
    ? { by: task.approval.by ?? null, at: String(task.approval.at) }
    : null;
  return {
    yallaflowTicket: TICKET_SHAPE_VERSION,
    provider: id,
    instance: isHttpUrl(task.url) ? new URL(task.url).origin : null,
    key: typeof task.key === 'string' && task.key ? task.key : String(task.id),
    url: isHttpUrl(task.url) ? task.url : null,
    title: task.title,
    type: typeof task.request_type === 'string' ? task.request_type : 'ticket',
    state: task.column?.name ?? null,
    labels: (Array.isArray(task.labels) ? task.labels : []).map(String),
    author: task.created_by ?? null,
    createdAt: task.created_at ?? null,
    updatedAt: task.updated_at ?? null,
    revision: task.updated_at ?? null,
    description,
    acceptanceCriteria: extractAcceptanceSection(description),
    comments,
    attachments,
    approval,
    ...(typeof task.request_type === 'string' ? { requestType: task.request_type } : {}),
    ...(typeof task.priority === 'string' ? { priority: task.priority } : {})
  };
}
