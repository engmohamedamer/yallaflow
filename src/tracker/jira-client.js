import { basicAuth, httpGet, httpSendJson } from '../intake/providers/http.js';
import { TrackerError } from './config.js';
import { MAX_TICKET_PAYLOAD_BYTES } from '../intake/providers/ticket.js';

// Jira Cloud REST v3 client for the Tracker Inbox (PF-0243). Every request goes to the
// configured site origin only, signed with the developer's own email and API token; a write
// never follows a redirect, and answers are size- and time-limited (http.js).
//   POST /rest/api/3/search/jql                    {jql, fields, maxResults, nextPageToken}
//   GET  /rest/api/3/issue/{key}?expand=names
//   GET  /rest/api/3/issue/{key}/changelog         who moved the issue to the ready status
//   GET  /rest/api/3/myself
//   GET  /rest/api/3/issue/{key}/transitions       POST the same path {transition: {id}}
//   PUT  /rest/api/3/issue/{key}/assignee          {accountId}
//   POST /rest/api/3/issue/{key}/comment           {body: <Atlassian Document Format>}
//   GET  /rest/api/3/project/{key}/statuses
//   GET  /rest/api/3/attachment/content/{id}       303 to Jira's media host (followed without the credential)
const KEY = /^[A-Z][A-Z0-9_]{1,19}-\d{1,9}$/;
const LIST_FIELDS = Object.freeze(['summary', 'status', 'assignee', 'priority', 'issuetype', 'labels', 'reporter', 'created', 'updated', 'project']);

function explain(status, json, retryAfter) {
  const said = [...(Array.isArray(json?.errorMessages) ? json.errorMessages : []), ...Object.values(json?.errors && typeof json.errors === 'object' ? json.errors : {})].filter((entry) => typeof entry === 'string').join(' ').slice(0, 300);
  if (status === 401) return new TrackerError('unauthenticated', 'Jira refused the email or API token. Check the account email, and create a new API token if this one expired or was revoked (Atlassian account → Security → API tokens).', { status });
  if (status === 403) return new TrackerError('forbidden', `Your Jira account is not allowed to do this${said ? `: ${said}` : '.'}`, { status });
  if (status === 404) return new TrackerError('not_found', `Jira has no such issue or project, or your account cannot see it${said ? ` (${said})` : ''}.`, { status });
  if (status === 429) return new TrackerError('rate_limited', `Jira is rate-limiting requests. Try again${/^\d+$/.test(String(retryAfter ?? '')) ? ` in ${retryAfter} seconds` : ' in a minute'}.`, { status });
  return new TrackerError(`http_${status}`, said || `Jira answered ${status}.`, { status });
}

export function jiraKey(value) {
  const key = String(value ?? '').trim().toUpperCase();
  if (!KEY.test(key)) throw new TrackerError('TRACKER_REF_INVALID', `Not a Jira issue key: ${String(value ?? '').slice(0, 60) || '(empty)'}. Use the key as Jira shows it, for example VULT-123.`);
  return key;
}

// credential: () => {email, token}; read only to build the request header.
export function createJiraClient(settings, credential, { fetchImpl } = {}) {
  const headers = () => {
    const { email, token } = credential();
    return { Authorization: basicAuth(email, token) };
  };
  const api = `${settings.baseUrl}/rest/api/3`;

  async function request(method, path, body, maxBytes) {
    const { status, ok, json, retryAfter } = await httpSendJson(`${api}${path}`, body, { headers: headers(), allowedOrigin: settings.origin, fetchImpl, method, ...(maxBytes ? { maxBytes } : {}) });
    if (!ok) throw explain(status, json, retryAfter);
    return json;
  }
  const object = (json, what) => {
    if (!json || typeof json !== 'object') throw new TrackerError('TRACKER_BAD_RESPONSE', `Jira's answer to ${what} was not the expected JSON.`);
    return json;
  };
  const issuePath = (key) => `/issue/${encodeURIComponent(jiraKey(key))}`;

  return Object.freeze({
    async myself() {
      return object(await request('GET', '/myself'), 'the account check');
    },
    async search(jql, { limit = 25, fields = LIST_FIELDS } = {}) {
      const json = object(await request('POST', '/search/jql', { jql, fields, maxResults: Math.max(1, Math.min(100, limit)) }, MAX_TICKET_PAYLOAD_BYTES), 'the issue search');
      if (!Array.isArray(json.issues)) throw new TrackerError('TRACKER_BAD_RESPONSE', 'Jira\'s search answer has no issues array.');
      return { issues: json.issues, more: json.isLast === false || Boolean(json.nextPageToken && json.isLast !== true) };
    },
    async issue(key) {
      const json = object(await request('GET', `${issuePath(key)}?expand=names`, undefined, MAX_TICKET_PAYLOAD_BYTES), 'the issue');
      if (typeof json.key !== 'string' || !json.fields) throw new TrackerError('TRACKER_BAD_RESPONSE', 'Jira\'s issue answer has no key and fields.');
      return json;
    },
    // The newest status changes: the last page of the changelog (it is listed oldest first).
    async statusChanges(key) {
      const page = 100;
      const first = object(await request('GET', `${issuePath(key)}/changelog?startAt=0&maxResults=${page}`), 'the issue history');
      const total = Number.isInteger(first.total) ? first.total : 0;
      const last = total > page ? object(await request('GET', `${issuePath(key)}/changelog?startAt=${total - page}&maxResults=${page}`), 'the issue history') : first;
      const changes = [];
      for (const history of Array.isArray(last.values) ? last.values : []) {
        for (const item of Array.isArray(history.items) ? history.items : []) {
          if (item?.field === 'status') changes.push({ to: item.toString ?? null, by: history.author?.displayName ?? null, accountId: history.author?.accountId ?? null, at: history.created ?? null });
        }
      }
      return changes;
    },
    async transitions(key) {
      const json = object(await request('GET', `${issuePath(key)}/transitions`), 'the issue transitions');
      return Array.isArray(json.transitions) ? json.transitions : [];
    },
    async transition(key, transitionId) {
      await request('POST', `${issuePath(key)}/transitions`, { transition: { id: String(transitionId) } });
    },
    async assign(key, accountId) {
      await request('PUT', `${issuePath(key)}/assignee`, { accountId });
    },
    async comment(key, adf) {
      return request('POST', `${issuePath(key)}/comment`, { body: adf });
    },
    async projectStatuses(project) {
      const json = await request('GET', `/project/${encodeURIComponent(project)}/statuses`);
      const names = [];
      for (const type of Array.isArray(json) ? json : []) for (const status of Array.isArray(type.statuses) ? type.statuses : []) if (typeof status.name === 'string' && !names.includes(status.name)) names.push(status.name);
      return names;
    },
    // The projects this account can see (by name, up to five hundred): the console's project list.
    async projects() {
      const found = [];
      for (let startAt = 0; startAt < 500;) {
        const json = object(await request('GET', `/project/search?startAt=${startAt}&maxResults=50&orderBy=name`), 'the project list');
        const values = Array.isArray(json.values) ? json.values : [];
        for (const item of values) if (typeof item?.key === 'string') found.push({ key: item.key, name: typeof item.name === 'string' ? item.name : item.key });
        if (json.isLast !== false || values.length === 0) break;
        startAt += values.length;
      }
      return found;
    },
    async project(key) {
      return object(await request('GET', `/project/${encodeURIComponent(key)}`), 'the project');
    },
    // Attachment bytes. The site answers with a redirect to Jira's media host: the credential
    // goes to the site only, and the redirect target is fetched without it.
    async attachment(url, maxBytes) {
      const target = new URL(url);
      if (target.origin !== settings.origin) throw new Error(`attachment host ${target.origin} is not the Jira site`);
      const fetcher = fetchImpl ?? globalThis.fetch;
      let response;
      try {
        response = await fetcher(target.href, { method: 'GET', redirect: 'manual', headers: { Accept: '*/*', 'User-Agent': 'yallaflow', ...headers() }, signal: AbortSignal.timeout(30_000) });
      } catch (error) {
        throw new Error(`Could not reach ${target.origin} (${error.name === 'TimeoutError' ? 'timed out' : error.message}).`);
      }
      if (response.status >= 300 && response.status < 400 && response.headers.get('location')) {
        const next = new URL(response.headers.get('location'), target);
        if (next.origin === settings.origin) return (await httpGet(next.href, { headers: headers(), allowedOrigin: settings.origin, maxBytes, accept: '*/*', fetchImpl: fetcher })).buffer;
        return (await httpGet(next.href, { allowedOrigin: next.origin, maxBytes, accept: '*/*', fetchImpl: fetcher })).buffer;
      }
      if (!response.ok) throw new Error(`${target.origin} answered ${response.status} for the attachment.`);
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length > maxBytes) throw new Error(`The attachment exceeds the ${maxBytes}-byte limit.`);
      return buffer;
    }
  });
}
