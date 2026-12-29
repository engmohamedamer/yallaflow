import { TRANSITION_STATES, TrackerError } from '../config.js';
import { loadCredentials } from '../connection.js';
import { createJiraClient, jiraKey } from '../jira-client.js';
import { adfToMarkdown } from '../../intake/providers/ticket.js';

// Jira Cloud as a ticket source (PF-0243). A Jira project is the scope; an issue is ready
// when it is in the status the project chose (default "Ready for Dev"). That is configured
// readiness, never an approval: who moved the issue there is read from its history, and the
// ticket-readiness rules decide whether a person must still confirm it.
// Jira has no atomic pick-up: a pull re-reads the issue, moves it to the in-progress status
// and assigns it. Two pulls in the same instant can both pass; the Inbox says "best-effort".
export const id = 'jira';
export const label = 'Jira';
export const capabilities = Object.freeze({
  list: true,
  claim: 'best-effort',
  comment: true,
  transition: TRANSITION_STATES,
  release: true,
  attachments: 'redirect',
  readiness: 'configured',
  actor: true,
  cursor: false,
  columns: false,
  move: false
});
export const readyCap = 50;
export const DEFAULT_READY_STATUS = 'Ready for Dev';
export const DEFAULT_STATES = Object.freeze({ in_progress: 'In Progress', in_review: 'In Review', done: 'Done' });
export const CREDENTIAL_VARIABLES = 'JIRA_EMAIL + JIRA_API_TOKEN';

const credentials = new WeakMap();
const accounts = new WeakMap();
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase();
const loopback = (host) => host === '127.0.0.1' || host === 'localhost' || host === '[::1]';

// Settings from a config.yaml source entry (the shared part) plus this developer's own
// credential: JIRA_EMAIL + JIRA_API_TOKEN when both are set, otherwise the one saved for
// this site with `yallaflow tracker connect` or the console.
export async function resolveSettings(entry, env = process.env) {
  let url;
  try { url = new URL(String(entry?.baseUrl ?? '')); } catch { throw new TrackerError('TRACKER_CONFIG_INVALID', 'A jira source needs baseUrl: the Jira site address, for example https://your-team.atlassian.net.'); }
  if (url.username || url.password) throw new TrackerError('TRACKER_CONFIG_INVALID', 'The Jira site address must not contain credentials.');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback(url.hostname))) throw new TrackerError('TRACKER_CONFIG_INVALID', 'The Jira site address must start with https.');
  const project = typeof entry.scope?.project === 'string' && /^[A-Z][A-Z0-9_]{1,19}$/.test(entry.scope.project) ? entry.scope.project : null;
  const doneState = entry.doneState ?? 'in_review';
  if (!['in_review', 'done'].includes(doneState)) throw new TrackerError('TRACKER_CONFIG_INVALID', 'doneState must be in_review or done.');
  const settings = Object.freeze({
    provider: id,
    name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim().slice(0, 80) : `Jira ${project ?? url.host}`,
    baseUrl: `${url.origin}${url.pathname.replace(/\/+$/, '')}`,
    origin: url.origin,
    // The scope every Inbox rule checks ("board" for Tasks Sys): the Jira project key.
    boardId: project,
    project,
    jql: typeof entry.scope?.jql === 'string' && entry.scope.jql.trim() ? entry.scope.jql.trim() : null,
    readyStatus: typeof entry.readiness?.rule?.status === 'string' && entry.readiness.rule.status.trim() ? entry.readiness.rule.status.trim() : DEFAULT_READY_STATUS,
    states: Object.freeze({ ...DEFAULT_STATES, ...(entry.states && typeof entry.states === 'object' ? entry.states : {}) }),
    assignOnPull: entry.assignOnPull !== false,
    writeBack: entry.writeBack === true,
    doneState,
    tokenVariable: CREDENTIAL_VARIABLES
  });
  const email = typeof env.JIRA_EMAIL === 'string' ? env.JIRA_EMAIL.trim() : '';
  const token = typeof env.JIRA_API_TOKEN === 'string' ? env.JIRA_API_TOKEN.trim() : '';
  if (email && token && environmentSite(env, url)) credentials.set(settings, { email, token, from: CREDENTIAL_VARIABLES });
  else {
    const saved = (await loadCredentials(env)).find((item) => item.provider === id && item.origin === settings.origin && item.email);
    if (saved) credentials.set(settings, { email: saved.email, token: saved.token, from: 'your saved Jira connection' });
  }
  return settings;
}

// The environment pair is sent only to the site it was made for: the one JIRA_SITE names, or,
// without JIRA_SITE, a Jira Cloud address (or this computer, for tests). A baseUrl someone
// changed in the shared config.yaml never receives it.
function environmentSite(env, url) {
  const named = typeof env.JIRA_SITE === 'string' ? env.JIRA_SITE.trim() : '';
  if (named) {
    try { return new URL(/^https?:\/\//.test(named) ? named : `https://${named}`).origin === url.origin; } catch { return false; }
  }
  return url.hostname.endsWith('.atlassian.net') || ['127.0.0.1', 'localhost'].includes(url.hostname);
}

// Settings with a credential given directly (to check a connection before saving it).
export function withCredential(settings, email, token) {
  credentials.set(settings, { email, token, from: 'the connection being checked' });
  return settings;
}

export function hasCredential(settings) {
  return credentials.has(settings);
}

function client(conn, options = {}) {
  const settings = conn.settings;
  return createJiraClient(settings, () => {
    const found = credentials.get(settings);
    if (!found) throw new TrackerError('TRACKER_TOKEN_MISSING', `No Jira credential on this computer for ${settings.origin}. Open Ticket Hub → Sources in the console and connect Jira (or run: yallaflow tracker connect ${settings.baseUrl} --provider jira --email <your Atlassian email>), or set ${CREDENTIAL_VARIABLES}.`);
    return found;
  }, { fetchImpl: options.fetchImpl });
}

async function account(conn, options) {
  if (!accounts.has(conn.settings)) accounts.set(conn.settings, await client(conn, options).myself());
  return accounts.get(conn.settings);
}

// The account these calls run as. A readiness status this same account set is never accepted
// without a person's decision.
export async function whoami(conn, options) {
  return (await account(conn, options)).displayName ?? null;
}

const quote = (text) => `"${String(text).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

function readyJql(settings) {
  return `project = ${quote(settings.project)} AND status = ${quote(settings.readyStatus)}${settings.jql ? ` AND (${settings.jql})` : ''} ORDER BY priority DESC, created ASC`;
}

const text = (value) => (value === null || value === undefined ? '' : typeof value === 'string' ? value : adfToMarkdown(value));

export function commentOrigin(entry) {
  const body = typeof entry?.body === 'string' ? entry.body : '';
  if (/^Released by .+ \(yallaflow:/.test(body) || /\n\n— yallaflow:\S+\s*$/.test(body)) return 'yallaflow';
  return entry?.bot ? 'system' : 'person';
}

// A Jira issue in the shape the Inbox commands read (the one Tasks Sys answers with).
function asTask(issue, settings, me) {
  const fields = issue.fields ?? {};
  const status = fields.status?.name ?? null;
  const role = same(status, settings.readyStatus) ? 'ready' : Object.keys(settings.states).find((state) => same(status, settings.states[state])) ?? null;
  const comments = (fields.comment?.comments ?? []).map((entry) => ({ id: entry.id ?? null, by: entry.author?.displayName ?? null, at: entry.created ?? null, body: text(entry.body), bot: entry.author?.accountType === 'app' }));
  // No claim field in Jira: an issue that left the ready status is held by the reference in
  // YallaFlow's newest note on it, unless that note is a release.
  const notes = comments.filter((entry) => commentOrigin(entry) === 'yallaflow');
  const held = role !== 'ready' && notes.length && !/^Released by /.test(notes.at(-1).body) ? /— (yallaflow:\S+)\s*$/.exec(notes.at(-1).body)?.[1] ?? null : null;
  return {
    id: issue.key,
    key: issue.key,
    title: String(fields.summary ?? issue.key),
    url: `${settings.origin}/browse/${issue.key}`,
    board: { id: fields.project?.key ?? String(issue.key).split('-')[0], name: fields.project?.name ?? null },
    column: { id: fields.status?.id ?? null, name: status, workflow_role: role },
    labels: Array.isArray(fields.labels) ? fields.labels.map(String) : [],
    priority: typeof fields.priority?.name === 'string' ? fields.priority.name.toLowerCase() : null,
    assignee: fields.assignee?.displayName ?? null,
    assigned_to_me: me ? Boolean(fields.assignee?.accountId && fields.assignee.accountId === me.accountId) : null,
    request_type: fields.issuetype?.name ?? null,
    approval: null,
    readiness: same(status, settings.readyStatus) ? { kind: 'configured', evidence: `status "${status}"` } : null,
    created_by: fields.reporter?.displayName ?? null,
    created_at: fields.created ?? null,
    updated_at: fields.updated ?? null,
    description: text(fields.description),
    comments,
    attachments: (fields.attachment ?? []).map((entry) => ({ id: entry.id, name: String(entry.filename ?? `attachment-${entry.id}`), size: Number.isInteger(entry.size) ? entry.size : null, mime_type: entry.mimeType ?? null, download_url: entry.content ?? null })),
    is_archived: false,
    claim: held ? { ref: held, by: fields.assignee?.displayName ?? null } : null
  };
}

export async function listReady(conn, { limit = 25 } = {}, options) {
  const api = client(conn, options);
  const me = await account(conn, options).catch(() => null);
  const { issues, more } = await api.search(readyJql(conn.settings), { limit });
  return { tickets: issues.map((issue) => asTask(issue, conn.settings, me)), next: more ? 'more' : null };
}

// → { task, issue, readiness }: the common shape, the Jira issue as it was read (what the
// intake stores), and who put it in the ready status.
export async function getTicket(conn, externalIdValue, options) {
  const api = client(conn, options);
  const issue = await api.issue(externalIdValue);
  const me = await account(conn, options).catch(() => null);
  const task = asTask(issue, conn.settings, me);
  let readiness = { ready: false, kind: 'configured', by: null, at: null, evidence: null };
  if (task.readiness) {
    const set = (await api.statusChanges(issue.key).catch(() => [])).filter((change) => same(change.to, conn.settings.readyStatus)).at(-1) ?? null;
    // The same account must never accept its own marker: compared by account id, and when
    // YallaFlow's own account could not be read the marker counts as set by nobody known.
    const known = Boolean(me?.accountId);
    const own = known && Boolean(set?.accountId) && set.accountId === me.accountId;
    readiness = { ready: true, kind: 'configured', by: known ? set?.by ?? null : null, at: set?.at ?? null, own, evidence: `status "${task.column.name}"${set ? '' : '; the issue history does not say who set it'}${known ? '' : '; YallaFlow could not read which Jira account it is using'}` };
  }
  return { task, issue, readiness };
}

export function readinessOf(_conn, raw) {
  return raw?.readiness ?? { ready: Boolean(raw?.task?.readiness ?? raw?.readiness), kind: 'configured', by: null, at: null, evidence: null };
}

export function externalId(raw) {
  return String((raw?.task ?? raw).key);
}

export function scopeOf(raw) {
  const board = (raw?.task ?? raw)?.board;
  return board?.id ? { boardId: board.id, name: board.name ?? null } : null;
}

export function inScope(conn, raw) {
  const scope = scopeOf(raw);
  return Boolean(scope && conn.settings.project && scope.boardId === conn.settings.project);
}

// KEY-123, jira:KEY-123, or the issue's link on the configured site.
export function parseTicket(input, settings) {
  const value = String(input ?? '').trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    let url = null;
    try { url = new URL(value); } catch { /* reported below */ }
    if (!url || url.origin !== settings.origin) throw new TrackerError('TRACKER_REF_OTHER_HOST', `That link is not on the configured Jira site (${settings.origin}). Pull issues from ${settings.origin} only.`);
    return jiraKey(/\/browse\/([A-Za-z][A-Za-z0-9_]+-\d+)\/?$/.exec(url.pathname)?.[1] ?? url.searchParams.get('selectedIssue'));
  }
  return jiraKey(value.replace(/^jira:/i, ''));
}

// How the pull imports the issue: the Jira intake adapter reads the issue itself, and the
// attachments are downloaded with this connection's credential.
export async function intake(conn, raw, options) {
  const key = externalId(raw);
  const { providerById } = await import('../../intake/providers/index.js');
  return {
    adapter: providerById(id),
    input: `jira:${key}`,
    ref: { provider: id, key, baseUrl: conn.settings.baseUrl },
    raw: raw.issue,
    credential: credentials.get(conn.settings)?.from ?? null,
    download: (entry, maxBytes) => client(conn, options).attachment(entry.url, maxBytes)
  };
}

// ---- writes ------------------------------------------------------------------------------

// Markdown-ish text → Atlassian Document Format: paragraphs and "- " lists. Text only; no
// marks, links or mentions are produced, so nothing in a comment can notify or link anyone.
export function toAdf(body) {
  const content = [];
  for (const block of String(body ?? '').replace(/\r\n/g, '\n').split(/\n{2,}/)) {
    const lines = block.split('\n').filter((line) => line.trim());
    if (!lines.length) continue;
    let run = [];
    let items = [];
    const flushRun = () => {
      if (!run.length) return;
      content.push({ type: 'paragraph', content: run.flatMap((line, index) => [...(index ? [{ type: 'hardBreak' }] : []), { type: 'text', text: line }]) });
      run = [];
    };
    const flushItems = () => {
      if (!items.length) return;
      content.push({ type: 'bulletList', content: items.map((item) => ({ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: item }] }] })) });
      items = [];
    };
    for (const line of lines) {
      const bullet = /^\s*[-*]\s+(.+)$/.exec(line);
      if (bullet) { flushRun(); items.push(bullet[1]); } else { flushItems(); run.push(line); }
    }
    flushRun();
    flushItems();
  }
  return { type: 'doc', version: 1, content: content.length ? content : [{ type: 'paragraph', content: [{ type: 'text', text: ' ' }] }] };
}

async function currentStatus(api, key) {
  const issue = await api.issue(key);
  return { issue, status: issue.fields?.status?.name ?? null };
}

// Moves the issue to the named status with whatever transition the team's workflow offers.
// Already there: nothing to do. No such transition: refused, with the ones that exist.
async function moveTo(api, key, status, from = null) {
  const now = from ?? (await currentStatus(api, key)).status;
  if (same(now, status)) return { moved: false };
  const transitions = await api.transitions(key);
  const found = transitions.find((entry) => same(entry?.to?.name, status));
  if (!found) {
    const names = [...new Set(transitions.map((entry) => entry?.to?.name).filter(Boolean))];
    throw new TrackerError('no_transition', `Jira has no way to move ${key} from "${now ?? 'its status'}" to "${status}" in this project's workflow. From here it can go to: ${names.join(', ') || 'nowhere'}. Change the status names in .yallaflow/config.yaml (states, readiness.rule.status) or the workflow in Jira.`);
  }
  await api.transition(key, found.id);
  return { moved: true };
}

// Best-effort pick-up: re-read, refuse when the issue already left the ready status, move it
// to the in-progress status, then assign it to the developer (unless assignOnPull is off).
export async function claim(conn, key, _ref, _actor, options) {
  const api = client(conn, options);
  const settings = conn.settings;
  const { issue, status } = await currentStatus(api, key);
  if (!same(status, settings.readyStatus)) throw new TrackerError('already_claimed', `${issue.key} is no longer in "${settings.readyStatus}" (it is in "${status ?? 'an unknown status'}"${issue.fields?.assignee?.displayName ? `, assigned to ${issue.fields.assignee.displayName}` : ''}). Someone picked it up or moved it.`);
  await moveTo(api, key, settings.states.in_progress, status);
  if (settings.assignOnPull) {
    try {
      await api.assign(key, (await account(conn, options)).accountId);
    } catch (error) {
      const back = await moveTo(api, key, settings.readyStatus).then(() => null, (failure) => failure);
      throw new TrackerError(error.code ?? 'assign_failed', `${issue.key} could not be assigned to you (${error.message}) ${back ? `and could not be moved back to "${settings.readyStatus}" either (${back.message}): it is still in "${settings.states.in_progress}", move it back in Jira` : `and was moved back to "${settings.readyStatus}"`}. Turn the assignment off with "assignOnPull": false for this source if your account may not assign issues.`);
    }
  }
  return asTask(issue, settings, null);
}

export async function comment(conn, key, body, ref, options) {
  return client(conn, options).comment(key, toAdf(`${body}${ref ? `\n\n— ${ref}` : ''}`));
}

export async function transition(conn, key, _ref, state, options) {
  const status = conn.settings.states[state];
  if (!status) throw new TrackerError('TRACKER_STATE_INVALID', `--state must be one of: ${TRANSITION_STATES.join(', ')}.`);
  return moveTo(client(conn, options), key, status);
}

// Back to the ready status, with the reason as a note. The assignee is left as it is.
export async function release(conn, key, ref, reason, options) {
  const api = client(conn, options);
  await moveTo(api, key, conn.settings.readyStatus);
  await api.comment(key, toAdf(`Released by YallaFlow (${ref}): ${reason}`)).catch(() => {});
}

// For connecting and mapping: the account, the project's name and the status names to choose from.
// What the setup card offers: the projects the account can see and, for one of them, its statuses.
export async function listProjects(conn, options) {
  return client(conn, options).projects();
}
export async function listStatuses(conn, project, options) {
  return client(conn, options).projectStatuses(project);
}

export async function describeProject(conn, options) {
  const api = client(conn, options);
  const project = await api.project(conn.settings.project);
  return { key: project.key ?? conn.settings.project, name: project.name ?? null, statuses: await api.projectStatuses(conn.settings.project) };
}
