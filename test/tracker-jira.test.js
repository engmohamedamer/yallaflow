// PF-0243: Jira Cloud as a ticket source. A local stand-in plays the Jira Cloud REST v3 calls
// YallaFlow makes (search/jql, issue, changelog, myself, transitions, assignee, comment,
// project statuses, attachment content); nothing leaves the machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, readdir, stat, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { readYaml, writeYaml } from '../src/core/yaml.js';
import { workspacePath } from '../src/core/workspace.js';
import { validateRequirementsConfig } from '../src/shared/config.js';
import { SOURCES } from '../src/tracker/sources/index.js';
import * as jiraSource from '../src/tracker/sources/jira.js';
import { parseTicket, toAdf } from '../src/tracker/sources/jira.js';
import { connectionPath, loadCredentials, removeConnection, saveConnection } from '../src/tracker/connection.js';
import { connectTrackerFromConsole, jiraSetupOptions, disconnectTracker, mapTrackerBoardFromConsole, ticketArg } from '../src/console/inbox.js';
import { cliPath, driveChangeToDone, freshProject, readWorkspaceText, run } from '../test-support/optional.js';

const EMAIL = 'dev@example.com';
const TOKEN = 'jira-secret-token-91c2e7';
const AUTH = `Basic ${Buffer.from(`${EMAIL}:${TOKEN}`).toString('base64')}`;
const ME = { accountId: 'acc-dev', displayName: 'Dev One', emailAddress: EMAIL };
const STATUSES = ['Backlog', 'Ready for Dev', 'In Progress', 'In Review', 'Done'];

function runAsync(root, args, { env = {}, input = null } = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cliPath, ...args], { cwd: root, env: { ...process.env, JIRA_EMAIL: EMAIL, JIRA_API_TOKEN: TOKEN, ...env } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
    child.stdin.end(input ?? '');
  });
}

const adf = (text) => ({ type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

function issue(key, extra = {}) {
  const { status = 'Ready for Dev', assignee = null, project = 'VULT', ...fields } = extra;
  return {
    id: key.replace(/\D/g, ''), key, self: null,
    fields: {
      summary: `Issue ${key}`, status: { id: String(STATUSES.indexOf(status)), name: status }, assignee, priority: { name: 'High' }, issuetype: { name: 'Bug' },
      labels: ['checkout'], reporter: { displayName: 'Sara PM', accountId: 'acc-sara' }, created: '2026-12-20T09:00:00.000+0000', updated: '2026-12-21T09:00:00.000+0000',
      project: { key: project, name: 'Vult' }, description: adf('The checkout button does nothing on mobile.'),
      comment: { comments: [{ id: '900', author: { displayName: 'Sara PM', accountType: 'atlassian' }, created: '2026-12-21T08:00:00.000+0000', body: adf('Please fix before the demo.') }] },
      attachment: [], ...fields
    }
  };
}

// history: who moved the issue to "Ready for Dev". noTransitionTo: statuses the workflow cannot reach.
async function fakeJira() {
  const calls = [];
  const issues = new Map();
  const history = new Map();
  const state = { noTransitionTo: [], refuseAssign: false, myselfFails: false, mediaAuth: [] };
  let base = '';
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : null;
    const url = new URL(req.url, base);
    calls.push({ method: req.method, path: url.pathname, body, auth: req.headers.authorization ?? null });
    const send = (status, json, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(json === undefined ? '' : typeof json === 'string' ? json : JSON.stringify(json)); };
    // Jira's media host: a different path here; it must never receive the credential.
    if (url.pathname.startsWith('/media/')) { state.mediaAuth.push(req.headers.authorization ?? null); return send(200, 'PNGDATA', { 'content-type': 'image/png' }); }
    if (req.headers.authorization !== AUTH) return send(401, { errorMessages: ['Client must be authenticated to access this resource.'] });
    const api = url.pathname.replace(/^\/rest\/api\/3/, '');
    if (req.method === 'GET' && api === '/myself') return state.myselfFails ? send(429, { errorMessages: ['Rate limit exceeded.'] }, { 'retry-after': '5' }) : send(200, ME);
    if (req.method === 'POST' && api === '/search/jql') {
      const project = /project = "([^"]+)"/.exec(body.jql)?.[1];
      const status = /status = "([^"]+)"/.exec(body.jql)?.[1];
      const found = [...issues.values()].filter((entry) => entry.fields.project.key === project && entry.fields.status.name === status);
      return send(200, { issues: found.slice(0, body.maxResults), isLast: found.length <= body.maxResults });
    }
    // One project a page, so the list is read across pages.
    if (req.method === 'GET' && api === '/project/search') { const all = [{ key: 'OPS', name: 'Operations' }, { key: 'VULT', name: 'Vult' }]; const at = Number(url.searchParams.get('startAt') ?? 0); return send(200, { values: all.slice(at, at + 1), isLast: at + 1 >= all.length }); }
    const projectMatch = /^\/project\/([A-Z0-9_]+)(\/statuses)?$/.exec(api);
    if (req.method === 'GET' && projectMatch) {
      if (projectMatch[1] !== 'VULT') return send(404, { errorMessages: ['No project could be found with key.'] });
      return projectMatch[2] ? send(200, [{ name: 'Bug', statuses: STATUSES.map((name, index) => ({ id: String(index), name })) }]) : send(200, { key: 'VULT', name: 'Vult' });
    }
    const attachment = /^\/attachment\/content\/(\d+)$/.exec(api);
    if (req.method === 'GET' && attachment) return send(303, undefined, { location: `${base.replace('127.0.0.1', 'localhost')}/media/${attachment[1]}` });
    const match = /^\/issue\/([A-Z0-9_]+-\d+)(?:\/(changelog|transitions|assignee|comment))?$/.exec(api);
    const found = match && issues.get(match[1]);
    if (!found) return send(404, { errorMessages: ['Issue does not exist or you do not have permission to see it.'] });
    found.self = `${base}/rest/api/3/issue/${found.id}`;
    const action = match[2];
    if (req.method === 'GET' && !action) return send(200, { ...found, names: {} });
    if (req.method === 'GET' && action === 'changelog') {
      const values = history.get(found.key) ?? [];
      return send(200, { startAt: 0, maxResults: 100, total: values.length, values });
    }
    const reachable = STATUSES.filter((name) => name !== found.fields.status.name && !state.noTransitionTo.includes(name));
    if (req.method === 'GET' && action === 'transitions') return send(200, { transitions: reachable.map((name) => ({ id: String(STATUSES.indexOf(name) + 10), name: `Move to ${name}`, to: { name } })) });
    if (req.method === 'POST' && action === 'transitions') {
      const to = STATUSES[Number(body.transition.id) - 10];
      if (!reachable.includes(to)) return send(400, { errorMessages: ['Transition is not valid.'] });
      found.fields.status = { id: String(STATUSES.indexOf(to)), name: to };
      return send(204);
    }
    if (req.method === 'PUT' && action === 'assignee') {
      if (state.refuseAssign) return send(403, { errorMessages: ['You do not have permission to assign issues.'] });
      found.fields.assignee = body.accountId === ME.accountId ? { accountId: ME.accountId, displayName: ME.displayName } : { accountId: body.accountId, displayName: 'Someone' };
      return send(204);
    }
    if (req.method === 'POST' && action === 'comment') {
      found.fields.comment.comments.push({ id: String(901 + found.fields.comment.comments.length), author: { displayName: ME.displayName, accountType: 'atlassian' }, created: new Date().toISOString(), body: body.body });
      return send(201, { id: 'new' });
    }
    return send(405, { errorMessages: ['No.'] });
  });
  // Every interface, so the media redirect can name another origin (localhost) on the same server.
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  const readyBy = (key, by, accountId = 'acc-sara') => history.set(key, [{ author: { displayName: by, accountId }, created: '2026-12-21T07:00:00.000+0000', items: [{ field: 'status', fromString: 'Backlog', toString: 'Ready for Dev' }] }]);
  return { base, calls, issues, history, state, readyBy, close: () => new Promise((resolve) => server.close(resolve)) };
}

async function configure(root, base, extra = {}) {
  const file = path.join(workspacePath(root), 'config.yaml');
  const config = await readYaml(file);
  config.requirements = { sources: [{ id: 'jira', provider: 'jira', baseUrl: base, scope: { project: 'VULT' }, readiness: { kind: 'configured', rule: { status: 'Ready for Dev' } }, writeBack: true, ...extra }] };
  await writeYaml(file, config);
}

const trackerLink = (root, id) => readYaml(path.join(workspacePath(root), 'work', id, 'tracker.json'));
const workCount = async (root) => (await readdir(path.join(workspacePath(root), 'work')).catch(() => [])).filter((name) => name.startsWith('PF-')).length;
const nodeText = (node) => node.text ?? (node.type === 'hardBreak' ? '\n' : (node.content ?? []).map(nodeText).join(node.type === 'bulletList' ? '\n' : ''));
const commentText = (entry) => entry.body.content.map(nodeText).join('\n\n');
const writes = (jira, from = 0) => jira.calls.slice(from).filter((call) => call.method !== 'GET' && call.path !== '/rest/api/3/search/jql');

test('AC-001: config.yaml accepts a jira source and refuses a credential, a non-https site or a missing project key', () => {
  const source = { id: 'jira', provider: 'jira', baseUrl: 'https://team.atlassian.net', scope: { project: 'VULT' }, readiness: { kind: 'configured', rule: { status: 'Ready for Dev' } }, states: { in_progress: 'Doing', in_review: 'Review', done: 'Closed' }, assignOnPull: false, writeBack: true };
  const errors = (entry) => validateRequirementsConfig({ sources: [entry] }).join('\n');
  assert.equal(errors(source), '');
  assert.equal(errors({ id: 'jira', provider: 'jira', baseUrl: 'https://team.atlassian.net', scope: { project: 'VULT' } }), '', 'defaults need nothing more');
  assert.match(errors({ ...source, baseUrl: 'http://team.atlassian.net' }), /baseUrl must be an https URL/);
  assert.match(errors({ ...source, baseUrl: 'https://me:secret@team.atlassian.net' }), /must not contain credentials/);
  assert.match(errors({ ...source, scope: {} }), /scope\.project must be the Jira project key/);
  assert.match(errors({ ...source, scope: undefined }), /scope must be \{ "project"/);
  assert.match(errors({ ...source, token: 'x' }), /unknown field\(s\): token \(credentials never belong in config/);
  assert.match(errors({ ...source, email: 'a@b.c' }), /unknown field\(s\): email/);
  assert.match(errors({ ...source, readiness: { kind: 'enforced' } }), /readiness\.kind must be "configured" for jira/);
  assert.match(errors({ ...source, states: { blocked: 'X' } }), /unknown state "blocked"/);
  assert.match(errors({ ...source, assignOnPull: 'no' }), /assignOnPull must be true or false/);
  // A 1.6.0 configuration with only Tasks Sys is still valid, and Jira-only fields are refused on it.
  const tasks = { id: 'tasks', provider: 'tracker-api', baseUrl: 'https://tasks.example.com', scope: { boardId: 2 }, readiness: { kind: 'enforced' }, writeBack: true };
  assert.equal(errors(tasks), '');
  assert.equal(validateRequirementsConfig({ providers: { 'tracker-api': { baseUrl: 'https://tasks.example.com', boardId: 2 } } }).join('\n'), '');
  assert.match(errors({ ...tasks, assignOnPull: true }), /only a jira source takes: assignOnPull/);
});

test('the jira source says what it can do, reads its own ticket references, and writes plain-text comments', () => {
  const source = SOURCES.jira;
  assert.equal(source.capabilities.claim, 'best-effort');
  assert.equal(source.capabilities.readiness, 'configured');
  assert.equal(source.capabilities.move, false);
  const settings = { origin: 'https://team.atlassian.net' };
  assert.equal(parseTicket('vult-12', settings), 'VULT-12');
  assert.equal(parseTicket('jira:VULT-12', settings), 'VULT-12');
  assert.equal(parseTicket('https://team.atlassian.net/browse/VULT-12', settings), 'VULT-12');
  assert.throws(() => parseTicket('https://evil.example/browse/VULT-12', settings), (error) => error.code === 'TRACKER_REF_OTHER_HOST');
  assert.throws(() => parseTicket('420', settings), (error) => error.code === 'TRACKER_REF_INVALID');
  assert.throws(() => parseTicket('--json', settings), (error) => error.code === 'TRACKER_REF_INVALID');
  const doc = toAdf('Done.\nSecond line\n\n- one\n- two\n\n— yallaflow:x');
  assert.deepEqual(doc.content.map((block) => block.type), ['paragraph', 'bulletList', 'paragraph']);
  assert.equal(doc.content[1].content.length, 2);
  assert.ok(JSON.stringify(doc).includes('hardBreak'));
  assert.ok(!JSON.stringify(toAdf('@sara see https://x.example')).includes('mention'), 'no mentions or links are produced');
});

test('AC-002: inbox list shows only ready issues of the mapped project; inbox show reads one without writing', async () => {
  const jira = await fakeJira();
  try {
    const root = await freshProject();
    await configure(root, jira.base);
    jira.issues.set('VULT-1', issue('VULT-1', { assignee: { accountId: ME.accountId, displayName: ME.displayName } }));
    jira.issues.set('VULT-2', issue('VULT-2', { status: 'Backlog' }));
    jira.issues.set('OTHER-1', issue('OTHER-1', { project: 'OTHER' }));
    jira.issues.set('VULT-3', issue('VULT-3', { assignee: { accountId: 'acc-x', displayName: 'Omar' } }));

    const list = await runAsync(root, ['inbox', 'list', '--json']);
    assert.equal(list.status, 0, list.stderr);
    const inbox = JSON.parse(list.stdout);
    assert.deepEqual(inbox.tickets.map((row) => row.id), ['VULT-1', 'VULT-3']);
    const [first, third] = inbox.tickets;
    assert.equal(first.key, 'VULT-1');
    assert.equal(first.title, 'Issue VULT-1');
    assert.equal(first.assignee, 'Dev One');
    assert.equal(first.assignedToMe, true);
    assert.equal(third.assignedToMe, false);
    assert.equal(first.url, `${jira.base}/browse/VULT-1`);
    assert.equal(first.approval, null, 'a status is never an approval');
    assert.deepEqual(first.readiness, { kind: 'configured', evidence: 'status "Ready for Dev"' });
    assert.equal(inbox.sources[0].provider, 'jira');
    assert.equal(inbox.sources[0].readiness, 'configured');
    assert.equal(inbox.sources[0].claim, 'best-effort');
    const search = jira.calls.find((call) => call.path === '/rest/api/3/search/jql');
    assert.match(search.body.jql, /^project = "VULT" AND status = "Ready for Dev" ORDER BY/);
    assert.deepEqual(JSON.parse((await runAsync(root, ['inbox', 'list', '--mine', '--json'])).stdout).tickets.map((row) => row.id), ['VULT-1']);
    const text = (await runAsync(root, ['inbox', 'list'])).stdout;
    assert.match(text, /VULT-1 {2}Issue VULT-1[\s\S]*ready by status "Ready for Dev"/);
    assert.doesNotMatch(text, /#VULT|approved by/);

    const before = jira.calls.length;
    const show = await runAsync(root, ['inbox', 'show', 'VULT-1', '--json']);
    assert.equal(show.status, 0, show.stderr);
    const shown = JSON.parse(show.stdout);
    assert.match(shown.ticket.description, /checkout button does nothing/);
    assert.deepEqual(shown.comments.map((entry) => [entry.by, entry.origin, entry.body]), [['Sara PM', 'person', 'Please fix before the demo.']]);
    assert.deepEqual(writes(jira, before), [], 'a preview writes nothing to Jira');
    assert.equal(await workCount(root), 0);
    const other = await runAsync(root, ['inbox', 'show', 'OTHER-1', '--json']);
    assert.equal(JSON.parse(other.stdout).error.code, 'TRACKER_BOARD_MISMATCH');
    // The credential went to the configured site only, and is nowhere in the workspace.
    assert.ok(jira.calls.every((call) => call.auth === AUTH));
    assert.ok(!(await readWorkspaceText(root)).includes(TOKEN));
  } finally {
    await jira.close();
  }
});

test('AC-003, AC-004: a pull imports the issue, moves it to In Progress, assigns it and comments; readiness names who set the status', async () => {
  const jira = await fakeJira();
  try {
    const root = await freshProject();
    await configure(root, jira.base);
    jira.issues.set('VULT-1', issue('VULT-1', { attachment: [{ id: '7', filename: 'screen.png', size: 7, mimeType: 'image/png', content: `${jira.base}/rest/api/3/attachment/content/7` }] }));
    jira.readyBy('VULT-1', 'Sara PM');

    const pull = await runAsync(root, ['inbox', 'pull', 'VULT-1', '--json']);
    assert.equal(pull.status, 0, pull.stderr + pull.stdout);
    const pulled = JSON.parse(pull.stdout).pulled;
    assert.equal(pulled.ticket, 'VULT-1');
    assert.equal(pulled.claimed, true);
    assert.equal(pulled.commented, true);
    assert.deepEqual(pulled.readiness, { kind: 'configured', status: 'accepted', by: 'Sara PM', reason: null });
    assert.equal(pulled.attachments.length, 1);
    assert.deepEqual(pulled.attachmentsMissing, []);
    // The attachment came through Jira's redirect, and the media host never saw the credential.
    assert.deepEqual(jira.state.mediaAuth, [null]);

    const now = jira.issues.get('VULT-1').fields;
    assert.equal(now.status.name, 'In Progress');
    assert.equal(now.assignee.accountId, ME.accountId);
    const note = commentText(now.comment.comments.at(-1));
    assert.match(note, new RegExp(`^Pulled into YallaFlow as ${pulled.work}[\\s\\S]*\\n\\n— yallaflow:`));

    const link = await trackerLink(root, pulled.work);
    assert.equal(link.schemaVersion, 1);
    assert.equal(link.provider, 'jira');
    assert.equal(link.ticket.id, 'VULT-1');
    assert.equal(link.ticket.url, `${jira.base}/browse/VULT-1`);
    assert.match(link.claim.ref, /^yallaflow:/);
    assert.equal(link.approval.kind, 'configured');
    assert.equal(await workCount(root), 1);
    const source = run(root, ['source', 'show', pulled.source, '--content']).stdout;
    assert.match(source, /checkout button does nothing[\s\S]*Please fix before the demo/);
    assert.doesNotMatch(run(root, ['work', 'show', pulled.work]).stdout, /Approved for development/);

    // It left the ready status: a second pull, here or by a teammate, is refused and writes nothing.
    const before = jira.calls.length;
    const again = await runAsync(root, ['inbox', 'pull', 'VULT-1', '--json']);
    assert.notEqual(again.status, 0);
    assert.equal(JSON.parse(again.stdout).error.code, 'TICKET_ALREADY_PULLED');
    jira.issues.set('VULT-4', issue('VULT-4', { status: 'In Progress' }));
    const gone = await runAsync(root, ['inbox', 'pull', 'VULT-4', '--json']);
    assert.equal(JSON.parse(gone.stdout).error.code, 'not_ready');
    assert.match(JSON.parse(gone.stdout).error.message, /VULT-4 is in "In Progress", not in "Ready for Dev"/);
    assert.deepEqual(writes(jira, before), []);
    assert.equal(await workCount(root), 1);

    // The live ticket of the linked work: held here, comments told apart.
    const live = JSON.parse((await runAsync(root, ['tracker', 'ticket', pulled.work, '--json'])).stdout);
    assert.equal(live.ticket.column, 'In Progress');
    assert.equal(live.ticket.heldHere, true);
    assert.deepEqual(live.comments.map((entry) => entry.origin), ['person', 'yallaflow']);
    assert.ok(!(await readWorkspaceText(root)).includes(TOKEN));
  } finally {
    await jira.close();
  }
});

test('AC-003, AC-004: assignOnPull off leaves the assignee; a status YallaFlow\'s own account or nobody set waits for a person; a failed pick-up moves the issue back', async () => {
  const jira = await fakeJira();
  try {
    const root = await freshProject();
    await configure(root, jira.base, { assignOnPull: false });
    jira.issues.set('VULT-5', issue('VULT-5'));
    jira.readyBy('VULT-5', ME.displayName, ME.accountId);
    const own = JSON.parse((await runAsync(root, ['inbox', 'pull', 'VULT-5', '--json'])).stdout).pulled;
    assert.equal(own.readiness.status, 'needs-human');
    assert.match(own.readiness.reason, /set by YallaFlow's own account \(Dev One\)/);
    assert.equal(jira.issues.get('VULT-5').fields.assignee, null, 'assignOnPull: false');
    assert.equal(jira.issues.get('VULT-5').fields.status.name, 'In Progress');
    const refused = run(root, ['route', own.work, '--type', 'bug', '--scope', 'bounded', '--confidence', 'high', '--reason', 'x'], { ok: false });
    assert.match(refused.stderr, /ticket-readiness/);

    jira.issues.set('VULT-6', issue('VULT-6'));
    const unknown = JSON.parse((await runAsync(root, ['inbox', 'pull', 'VULT-6', '--json'])).stdout).pulled;
    assert.equal(unknown.readiness.status, 'needs-human');
    assert.match(unknown.readiness.reason, /does not say who set the readiness marker/);

    // PF-0252: the own account is recognised by its id, whatever name the history shows.
    jira.issues.set('VULT-18', issue('VULT-18'));
    jira.readyBy('VULT-18', 'Dev One (renamed)', ME.accountId);
    const renamed = JSON.parse((await runAsync(root, ['inbox', 'pull', 'VULT-18', '--json'])).stdout).pulled;
    assert.equal(renamed.readiness.status, 'needs-human');
    assert.match(renamed.readiness.reason, /YallaFlow's own account/);

    // PF-0252: when Jira does not say which account YallaFlow uses, nobody's marker is accepted.
    jira.issues.set('VULT-19', issue('VULT-19'));
    jira.readyBy('VULT-19', 'Sara PM', 'acc-sara');
    jira.state.myselfFails = true;
    const blind = JSON.parse((await runAsync(root, ['inbox', 'pull', 'VULT-19', '--json'])).stdout).pulled;
    jira.state.myselfFails = false;
    assert.equal(blind.readiness.status, 'needs-human');

    // The account may not assign: the issue goes back to the ready status and no work is created.
    await configure(root, jira.base);
    jira.issues.set('VULT-7', issue('VULT-7'));
    jira.readyBy('VULT-7', 'Sara PM');
    jira.state.refuseAssign = true;
    const count = await workCount(root);
    const failed = await runAsync(root, ['inbox', 'pull', 'VULT-7', '--json']);
    assert.notEqual(failed.status, 0);
    assert.match(JSON.parse(failed.stdout).error.message, /could not be assigned to you[\s\S]*moved back to "Ready for Dev"[\s\S]*assignOnPull/);
    assert.equal(jira.issues.get('VULT-7').fields.status.name, 'Ready for Dev');
    assert.equal(await workCount(root), count);
    jira.state.refuseAssign = false;

    // The issue was picked up but the import failed (here: an issue without a summary): it is
    // moved back to the ready status with a note, and no work item is left behind.
    jira.issues.set('VULT-8', issue('VULT-8', { summary: '' }));
    jira.readyBy('VULT-8', 'Sara PM');
    const broken = await runAsync(root, ['inbox', 'pull', 'VULT-8', '--json']);
    assert.notEqual(broken.status, 0);
    assert.match(JSON.parse(broken.stdout).error.message, /non-empty title/);
    const back = jira.issues.get('VULT-8').fields;
    assert.equal(back.status.name, 'Ready for Dev');
    assert.match(commentText(back.comment.comments.at(-1)), /^Released by YallaFlow \(yallaflow:[^)]+\): YallaFlow \(.+\) could not create the work item/);
    assert.ok(jira.calls.some((call) => call.method === 'POST' && call.path === '/rest/api/3/issue/VULT-8/transitions'), 'it had been moved first');
    assert.equal(await workCount(root), count);

    // A workflow with no way into the in-progress status: refused with the statuses that exist.
    jira.state.noTransitionTo = ['In Progress'];
    const stuck = await runAsync(root, ['inbox', 'pull', 'VULT-7', '--json']);
    assert.equal(JSON.parse(stuck.stdout).error.code, 'no_transition');
    assert.match(JSON.parse(stuck.stdout).error.message, /no way to move VULT-7 from "Ready for Dev" to "In Progress"[\s\S]*Backlog, In Review, Done/);
    assert.equal(await workCount(root), count);
  } finally {
    await jira.close();
  }
});

test('AC-005: sync on DONE comments the outcome and moves the issue; a missing transition is refused and recorded; release puts it back', async () => {
  const jira = await fakeJira();
  try {
    const root = await freshProject();
    await configure(root, jira.base);
    jira.issues.set('VULT-1', issue('VULT-1'));
    jira.readyBy('VULT-1', 'Sara PM');
    const pulled = JSON.parse((await runAsync(root, ['inbox', 'pull', 'VULT-1', '--json'])).stdout).pulled;
    const workId = pulled.work;
    run(root, ['route', workId, '--type', 'change', '--scope', 'bounded', '--confidence', 'high', '--reason', 'a small fix']);
    driveChangeToDone(root, workId);

    jira.state.noTransitionTo = ['In Review'];
    const blocked = await runAsync(root, ['tracker', 'sync', workId]);
    assert.notEqual(blocked.status, 0);
    assert.match(blocked.stderr, /no way to move VULT-1 from "In Progress" to "In Review"[\s\S]*recorded in tracker\.json/);
    let link = await trackerLink(root, workId);
    assert.equal(link.events.at(-1).type, 'transition');
    assert.equal(link.events.at(-1).ok, false);
    assert.equal(link.events.at(-1).code, 'no_transition');
    assert.equal(link.lastSync, null);
    const comments = () => jira.issues.get('VULT-1').fields.comment.comments;
    const afterFirst = comments().length;
    assert.match(commentText(comments().at(-1)), /Implemented and verified[\s\S]*What was done:\n\ndone[\s\S]*— yallaflow:/);

    // The workflow is fixed in Jira: the next sync only moves the issue, it does not comment twice.
    jira.state.noTransitionTo = [];
    const sync = await runAsync(root, ['tracker', 'sync', workId]);
    assert.equal(sync.status, 0, sync.stderr);
    assert.match(sync.stdout, /Ticket VULT-1 updated/);
    assert.equal(jira.issues.get('VULT-1').fields.status.name, 'In Review');
    assert.equal(comments().length, afterFirst);
    link = await trackerLink(root, workId);
    assert.equal(link.lastSync.stage, 'DONE');

    const said = await runAsync(root, ['tracker', 'comment', workId, '--body', 'Deployed to staging.']);
    assert.equal(said.status, 0, said.stderr);
    assert.equal(commentText(comments().at(-1)), 'Deployed to staging.');
    const moved = await runAsync(root, ['tracker', 'transition', workId, '--state', 'done']);
    assert.equal(moved.status, 0, moved.stderr);
    assert.equal(jira.issues.get('VULT-1').fields.status.name, 'Done');
    const columns = await runAsync(root, ['tracker', 'move', workId, '--column', 'QA']);
    assert.notEqual(columns.status, 0);
    assert.match(columns.stderr, /Jira does not support columns/);

    const release = await runAsync(root, ['tracker', 'release', workId, '--reason', 'Needs a product decision']);
    assert.equal(release.status, 0, release.stderr);
    assert.match(release.stdout, /released back to "Ready for Dev"/);
    assert.equal(jira.issues.get('VULT-1').fields.status.name, 'Ready for Dev');
    assert.match(commentText(comments().at(-1)), /^Released by YallaFlow \(yallaflow:[^)]+\): Needs a product decision$/);
    assert.equal((await trackerLink(root, workId)).claim, null);
  } finally {
    await jira.close();
  }
});

test('AC-006: tracker connect saves site, email and token for the developer only; tracker map chooses the project and ready status', async () => {
  const jira = await fakeJira();
  try {
    const root = await freshProject();
    const home = path.join(root, '..', `cfg-${path.basename(root)}`);
    const env = { XDG_CONFIG_HOME: home, APPDATA: home, JIRA_EMAIL: '', JIRA_API_TOKEN: '' };
    const file = connectionPath(env);

    const wrong = await runAsync(root, ['tracker', 'connect', jira.base, '--provider', 'jira', '--email', EMAIL], { env, input: 'not-the-token\n' });
    assert.notEqual(wrong.status, 0);
    assert.match(wrong.stderr, /Jira refused the email or API token/);
    await assert.rejects(stat(file), 'nothing is saved when the check fails');
    const noEmail = await runAsync(root, ['tracker', 'connect', jira.base, '--provider', 'jira'], { env, input: `${TOKEN}\n` });
    assert.match(noEmail.stderr, /needs your Atlassian account email/);

    const connect = await runAsync(root, ['tracker', 'connect', jira.base, '--provider', 'jira', '--email', EMAIL], { env, input: `${TOKEN}\n` });
    assert.equal(connect.status, 0, connect.stderr);
    assert.match(connect.stdout, /Connected to Jira \(http:\/\/127\.0\.0\.1:\d+\) as Dev One/);
    assert.ok(!`${connect.stdout}${connect.stderr}`.includes(TOKEN), 'the token is never printed');
    if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600);
    const saved = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(saved.schemaVersion, 2);
    assert.deepEqual(saved.credentials.map((entry) => [entry.provider, entry.baseUrl, entry.email, entry.token]), [['jira', jira.base, EMAIL, TOKEN]]);
    assert.ok(jira.calls.some((call) => call.path === '/rest/api/3/myself' && call.auth === AUTH));

    const badStatus = await runAsync(root, ['tracker', 'map', 'VULT', '--provider', 'jira', '--ready-status', 'Approved'], { env });
    assert.notEqual(badStatus.status, 0);
    assert.match(badStatus.stderr, /has no status "Approved"\. Its statuses: Backlog, Ready for Dev, In Progress, In Review, Done[\s\S]*Nothing was changed/);
    const noProject = await runAsync(root, ['tracker', 'map', 'NOPE', '--provider', 'jira'], { env });
    assert.match(noProject.stderr, /Jira project NOPE was not found/);
    assert.equal((await readYaml(path.join(workspacePath(root), 'config.yaml'))).requirements?.sources, undefined);

    const map = await runAsync(root, ['tracker', 'map', 'vult', '--provider', 'jira', '--done-status', 'Closed', '--json'], { env });
    assert.equal(map.status, 0, map.stderr);
    const mapped = JSON.parse(map.stdout);
    assert.equal(mapped.project, 'VULT');
    assert.equal(mapped.readyStatus, 'Ready for Dev');
    assert.deepEqual(mapped.missingStates, [{ state: 'done', status: 'Closed' }]);
    const config = await readYaml(path.join(workspacePath(root), 'config.yaml'));
    assert.deepEqual(config.requirements.sources, [{ id: 'jira', provider: 'jira', baseUrl: jira.base, scope: { project: 'VULT' }, readiness: { kind: 'configured', rule: { status: 'Ready for Dev' } }, states: { done: 'Closed' }, writeBack: true }]);
    assert.ok(!JSON.stringify(config).includes(TOKEN) && !JSON.stringify(config).includes(EMAIL), 'no credential in the shared config');

    // With the saved connection (no environment variables) the inbox reads the mapped project.
    jira.issues.set('VULT-1', issue('VULT-1'));
    const list = await runAsync(root, ['inbox', 'list', '--json'], { env });
    assert.equal(list.status, 0, list.stderr);
    assert.deepEqual(JSON.parse(list.stdout).tickets.map((row) => row.id), ['VULT-1']);
    const sources = JSON.parse((await runAsync(root, ['tracker', 'sources', '--json'], { env })).stdout).sources;
    assert.deepEqual(sources.map((entry) => [entry.id, entry.state, entry.boardId, entry.readyStatus]), [['jira', 'ready', 'VULT', 'Ready for Dev']]);
    const connection = JSON.parse((await runAsync(root, ['tracker', 'connection', '--json'], { env })).stdout);
    assert.deepEqual(connection.jira.map((entry) => [entry.baseUrl, entry.email]), [[jira.base, EMAIL]]);
    assert.ok(!JSON.stringify(connection).includes(TOKEN));

    // Without a credential the source says what is missing instead of calling Jira.
    await runAsync(root, ['tracker', 'disconnect', '--provider', 'jira'], { env });
    await assert.rejects(stat(file));
    const before = jira.calls.length;
    const none = await runAsync(root, ['inbox', 'list'], { env });
    assert.notEqual(none.status, 0);
    assert.match(none.stderr, /No Jira credential on this computer[\s\S]*tracker connect/);
    assert.equal(jira.calls.length, before);
  } finally {
    await jira.close();
  }
});

test('PF-0252: the environment credential is used only for the site it belongs to', async () => {
  const env = (extra = {}) => ({ XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, APPDATA: process.env.APPDATA, JIRA_EMAIL: EMAIL, JIRA_API_TOKEN: TOKEN, ...extra });
  const has = async (baseUrl, extra) => jiraSource.hasCredential(await jiraSource.resolveSettings({ baseUrl }, env(extra)));
  assert.equal(await has('https://team.atlassian.net'), true);
  assert.equal(await has('https://jira.example.com'), false, 'another host never receives the environment credential');
  assert.equal(await has('https://jira.example.com', { JIRA_SITE: 'jira.example.com' }), true);
  assert.equal(await has('https://team.atlassian.net', { JIRA_SITE: 'https://other.atlassian.net' }), false);
});

test('AC-007: a Tasks Sys credential saved by 1.6.0 still loads, and a Jira one is kept beside it', async () => {
  const root = await freshProject();
  const home = path.join(root, '..', `cfg7-${path.basename(root)}`);
  const env = { XDG_CONFIG_HOME: home, APPDATA: home };
  const file = connectionPath(env);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify({ schemaVersion: 1, baseUrl: 'https://tasks.example.com', name: 'Tasks', token: 'tasks-token', savedAt: '2026-12-01T00:00:00.000Z' }));
  assert.deepEqual((await loadCredentials(env)).map((entry) => [entry.provider, entry.origin, entry.token, entry.email]), [['tracker-api', 'https://tasks.example.com', 'tasks-token', undefined]]);
  await saveConnection({ baseUrl: 'https://team.atlassian.net', name: 'Jira', token: 'jira-token', provider: 'jira', email: 'me@example.com' }, env);
  assert.equal(JSON.parse(await readFile(file, 'utf8')).schemaVersion, 2);
  assert.deepEqual((await loadCredentials(env)).map((entry) => [entry.provider, entry.email ?? null]), [['tracker-api', null], ['jira', 'me@example.com']]);
  // Disconnecting Jira leaves the Tasks Sys credential, back in the file 1.6.0 reads.
  await removeConnection(env, 'jira');
  const left = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(left.schemaVersion, 1);
  assert.equal(left.token, 'tasks-token');
  await removeConnection(env, 'tracker-api');
  await assert.rejects(stat(file));
});

test('AC-006: the console connects Jira with site, email and token, never returns the token, and maps the project through the CLI', async () => {
  const jira = await fakeJira();
  const keep = { XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, APPDATA: process.env.APPDATA };
  try {
    const root = await freshProject();
    const home = path.join(root, '..', `cfg-console-${path.basename(root)}`);
    process.env.XDG_CONFIG_HOME = home;
    process.env.APPDATA = home;
    await assert.rejects(connectTrackerFromConsole(root, { provider: 'jira', url: jira.base, email: EMAIL, token: 'wrong' }), (error) => error.status === 422 && /Jira refused/.test(error.message));
    await assert.rejects(connectTrackerFromConsole(root, { provider: 'jira', url: jira.base, email: 'not-an-email', token: TOKEN }), /email of your Atlassian account/);
    await assert.rejects(connectTrackerFromConsole(root, { provider: 'jira', url: 'http://jira.example.com', email: EMAIL, token: TOKEN }), /Jira site address/);
    const done = await connectTrackerFromConsole(root, { provider: 'jira', url: jira.base, email: EMAIL, token: TOKEN });
    assert.equal(done.account, 'Dev One');
    assert.deepEqual(done.connection.jira.map((entry) => [entry.baseUrl, entry.email]), [[jira.base, EMAIL]]);
    assert.ok(!JSON.stringify(done).includes(TOKEN), 'the answer never carries the token');

    // PF-0250: the setup card's lists come from the connected site: projects, then one project's statuses.
    const listed = await jiraSetupOptions(new URLSearchParams());
    assert.deepEqual(listed, { site: jira.base, projects: [{ key: 'OPS', name: 'Operations' }, { key: 'VULT', name: 'Vult' }], project: null, statuses: null });
    const withStatuses = await jiraSetupOptions(new URLSearchParams({ project: 'vult' }));
    assert.equal(withStatuses.project, 'VULT');
    assert.ok(withStatuses.statuses.includes('In Progress'));
    assert.ok(!JSON.stringify(withStatuses).includes(TOKEN), 'the lists never carry the token');
    await assert.rejects(jiraSetupOptions(new URLSearchParams({ project: '--json' })), (error) => error.status === 422);
    await assert.rejects(jiraSetupOptions(new URLSearchParams({ site: 'https://other.atlassian.net' })), (error) => error.status === 422 && /Jira credential|Connect Jira/.test(error.message));

    // The map goes through the runner as one CLI call; every value is a single --name=value argument.
    const seen = [];
    const runner = { write: async (_root, args) => { seen.push(args); return { status: 0, stdout: JSON.stringify({ mapped: true, project: 'VULT', readyStatus: 'Ready' }), stderr: '' }; } };
    await mapTrackerBoardFromConsole(root, { provider: 'jira', project: 'vult', readyStatus: 'Ready', doneStatus: '--json', assignOnPull: false, source: 'jira' }, runner);
    assert.deepEqual(seen[0], ['tracker', 'map', 'vult', '--provider=jira', '--json', '--ready-status=Ready', '--done-status=--json', '--assign-on-pull=false', '--source=jira']);
    await assert.rejects(mapTrackerBoardFromConsole(root, { provider: 'jira', project: '--help' }, runner), /Jira project key/);
    await assert.rejects(mapTrackerBoardFromConsole(root, { provider: 'jira', project: 'VULT', readyStatus: 'a\nb' }, runner), /status name is not valid/);
    assert.equal(seen.length, 1);

    assert.equal(ticketArg('vult-12'), 'VULT-12');
    assert.equal(ticketArg(420), '420');
    assert.throws(() => ticketArg('--json'), /by its number/);

    // Disconnecting Jira from the console leaves a Tasks Sys credential alone.
    await saveConnection({ baseUrl: 'https://tasks.example.com', name: 'Tasks', token: 'tasks-token' });
    const after = await disconnectTracker(root, { provider: 'jira' });
    assert.deepEqual(after.connection.jira, []);
    assert.deepEqual((await loadCredentials()).map((entry) => entry.provider), ['tracker-api']);
  } finally {
    process.env.XDG_CONFIG_HOME = keep.XDG_CONFIG_HOME;
    if (keep.APPDATA === undefined) delete process.env.APPDATA; else process.env.APPDATA = keep.APPDATA;
    await jira.close();
  }
});
