// 1.6.0 Tracker Inbox (PF-0199): approved tickets from an Engineering Tracker Protocol
// tracker are listed, pulled into YallaFlow work (claimed first, imported as sources,
// linked in tracker.json) and synced back on progress. A local fake tracker plays the
// protocol; nothing leaves the machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { readYaml, writeYaml } from '../src/core/yaml.js';
import { workspacePath } from '../src/core/workspace.js';
import { httpSendJson } from '../src/intake/providers/http.js';
import { normalizeTrackerConfig } from '../src/tracker/config.js';
import * as trackerApi from '../src/intake/providers/tracker-api.js';
import { resolveTicketRef } from '../src/intake/providers/index.js';
import { validateTicket } from '../src/intake/providers/ticket.js';
import { cliPath, createdWork, driveChangeToDone, freshProject, readWorkspaceText, run } from '../test-support/optional.js';

const TOKEN = 'tracker-secret-token-7f3a9c';

function runAsync(root, args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cliPath, ...args], { cwd: root, env: { ...process.env, YALLAFLOW_TRACKER_TOKEN: TOKEN, ...env } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

function ticket(id, extra = {}) {
  return {
    id, key: `2-${id}`, title: `Ticket ${id}`, board: { id: 2, name: 'Vult' }, column: { id: 28, name: 'Ready', workflow_role: 'ready' },
    labels: ['Data/Ops'], priority: 'medium', request_type: 'data_ops', assignee: null, created_by: 'Vult Bot',
    created_at: '2026-11-30T19:42:00+00:00', updated_at: '2026-11-30T19:43:00+00:00', is_archived: false,
    approval: { by: 'Amasi Tech', at: '2026-11-30T20:00:00+00:00' }, claim: null, url: null,
    description: 'Delete 4 activities of academy 153.\n\n## Acceptance Criteria\n- 9 activities remain\n- Aerobics is renamed',
    comments: [{ id: 1, by: 'Amasi Tech', at: '2026-11-30T20:00:00+00:00', body: 'Approved for development by Amasi Tech' }],
    attachments: [], ...extra
  };
}

async function fakeTracker() {
  const calls = [];
  const tasks = new Map();
  let base = '';
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : null;
    const url = new URL(req.url, base);
    calls.push({ method: req.method, path: url.pathname, body, auth: req.headers.authorization });
    const send = (status, json, type = 'application/json') => { res.writeHead(status, { 'content-type': type }); res.end(typeof json === 'string' ? json : JSON.stringify(json)); };
    if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { error: 'Unauthenticated.', code: 'unauthenticated' });
    if (req.method === 'GET' && url.pathname === '/api/engineering/ready') {
      return send(200, { tasks: [...tasks.values()].filter((task) => task.approval && !task.claim && !task.is_archived && task.column.workflow_role === 'ready') });
    }
    const match = /^\/api\/engineering\/tasks\/(\d+)(?:\/(claim|comments|transition|release|attachments\/(\d+)))?$/.exec(url.pathname);
    const task = match && tasks.get(Number(match[1]));
    if (!task) return send(404, { error: 'Not found.', code: 'not_found' });
    const action = match[2];
    if (req.method === 'GET' && !action) return send(200, { task });
    if (req.method === 'GET' && match[3]) return send(200, 'PNGDATA', 'image/png');
    if (action === 'claim') {
      if (task.forceClaimConflict || (task.claim && task.claim.ref !== body.ref)) return send(409, { error: 'Claimed.', code: 'already_claimed', claim: task.claim });
      if (!task.approval) return send(409, { error: 'Not approved.', code: 'not_approved' });
      task.claim = { ref: body.ref, by: 'YallaFlow', at: new Date().toISOString() };
      task.column = { id: 29, name: 'In Progress', workflow_role: 'in_progress' };
      return send(200, { task });
    }
    if (action === 'comments') { task.comments.push({ id: task.comments.length + 1, by: 'YallaFlow', body: body.body }); return send(201, { comment: { id: task.comments.length, task_id: task.id } }); }
    if ((action === 'transition' || action === 'release') && task.claim?.ref !== body.ref) return send(409, { error: 'Not yours.', code: 'not_claimed_by_ref' });
    if (action === 'transition') { task.column = { id: 30, name: body.state, workflow_role: body.state }; return send(200, { task }); }
    if (action === 'release') { task.claim = null; task.column = { id: 28, name: 'Ready', workflow_role: 'ready' }; return send(200, { task }); }
    return send(405, { error: 'No.', code: 'http_405' });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  return { base, calls, tasks, close: () => new Promise((resolve) => server.close(resolve)) };
}

async function configure(root, settings) {
  const file = path.join(workspacePath(root), 'config.yaml');
  const config = await readYaml(file);
  config.requirements = { providers: { 'tracker-api': settings } };
  await writeYaml(file, config);
}

const trackerLink = (root, id) => readYaml(path.join(workspacePath(root), 'work', id, 'tracker.json'));
const workCount = async (root) => (await readdir(path.join(workspacePath(root), 'work')).catch(() => [])).filter((name) => name.startsWith('PF-')).length;

test('without a configured tracker the inbox refuses before any network access', async () => {
  const root = await freshProject();
  const result = await runAsync(root, ['inbox', 'list']);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /No tracker is connected[\s\S]*Configure[\s\S]*tracker-api/);
});

test('config validation: baseUrl required, no credentials in it, known done states', () => {
  assert.throws(() => normalizeTrackerConfig({}), /baseUrl/);
  assert.throws(() => normalizeTrackerConfig({ baseUrl: 'https://u:p@tasks.example.com' }), /must not contain credentials/);
  assert.throws(() => normalizeTrackerConfig({ baseUrl: 'https://tasks.example.com', doneState: 'closed' }), /doneState/);
  const settings = normalizeTrackerConfig({ baseUrl: 'https://tasks.example.com/', boardId: 2 });
  assert.equal(settings.origin, 'https://tasks.example.com');
  assert.equal(settings.writeBack, false);
  assert.equal(settings.doneState, 'in_review');
});

test('the tracker-api provider normalizes a protocol ticket with its approval and request type', () => {
  assert.deepEqual(trackerApi.parseRef('tracker:420'), { provider: 'tracker-api', taskId: 420 });
  assert.equal(resolveTicketRef('https://tasks.example.com/boards/2?task=420').adapter.id, 'tracker-api');
  assert.equal(resolveTicketRef('https://github.com/acme/shop/issues/12').adapter.id, 'github');
  const normalized = validateTicket(trackerApi.normalize({ task: ticket(420, { url: 'https://tasks.example.com/boards/2?task=420' }) }), ['github', 'tracker-api']);
  assert.equal(normalized.key, '2-420');
  assert.deepEqual(normalized.approval, { by: 'Amasi Tech', at: '2026-11-30T20:00:00+00:00' });
  assert.equal(normalized.requestType, 'data_ops');
  assert.equal(normalized.acceptanceCriteria.length, 2);
});

test('a POST never follows a redirect and never leaves the configured origin', async () => {
  const fetchImpl = async () => new Response(null, { status: 302, headers: { location: 'https://evil.example/' } });
  await assert.rejects(httpSendJson('https://tasks.example.com/api/x', {}, { allowedOrigin: 'https://tasks.example.com', fetchImpl }), /never follows a redirect/);
  await assert.rejects(httpSendJson('https://evil.example/api/x', {}, { allowedOrigin: 'https://tasks.example.com', fetchImpl }), /Refusing to send/);
});

test('inbox list, pull, refusal of a second pull, sync on DONE, and finish naming the sync', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, name: 'Tasks', boardId: 2, writeBack: true });
    tracker.tasks.set(420, ticket(420, { attachments: [{ id: 7, name: 'M3.png', mime_type: 'image/png', size: 7, download_url: `${tracker.base}/api/engineering/tasks/420/attachments/7` }] }));
    tracker.tasks.set(421, ticket(421, { approval: null }));

    const list = await runAsync(root, ['inbox', 'list', '--json']);
    assert.equal(list.status, 0, list.stderr);
    const inbox = JSON.parse(list.stdout);
    assert.equal(inbox.schema, 'yallaflow.inbox/1');
    assert.deepEqual(inbox.tickets.map((row) => row.id), [420]);
    assert.ok(tracker.calls.some((call) => call.path === '/api/engineering/ready'));

    const pull = await runAsync(root, ['inbox', 'pull', '420', '--json']);
    assert.equal(pull.status, 0, pull.stderr);
    const pulled = JSON.parse(pull.stdout).pulled;
    assert.equal(pulled.claimed, true);
    assert.equal(pulled.commented, true);
    assert.equal(pulled.attachments.length, 1);
    const workId = pulled.work;
    const claimCall = tracker.calls.find((call) => call.path.endsWith('/claim'));
    assert.match(claimCall.body.ref, /^yallaflow:demo:[0-9a-f]{12}$/);
    assert.ok(tracker.calls.findIndex((call) => call.path.endsWith('/claim')) < tracker.calls.findIndex((call) => call.path.endsWith('/comments')));
    assert.match(tracker.tasks.get(420).comments.at(-1).body, new RegExp(`Pulled into YallaFlow as ${workId}`));

    const link = await trackerLink(root, workId);
    assert.equal(link.ticket.id, 420);
    assert.equal(link.claim.ref, claimCall.body.ref);
    assert.deepEqual(link.events.map((event) => [event.type, event.ok]), [['claim', true], ['comment', true]]);
    const source = await readFile(path.join(workspacePath(root), 'sources', pulled.source, 'extracted.txt'), 'utf8');
    assert.match(source, /untrusted content/);
    assert.match(source, /Approved for development: Amasi Tech/);
    assert.match(source, /Request type: data_ops/);

    const again = await runAsync(root, ['inbox', 'pull', '420']);
    assert.notEqual(again.status, 0);
    assert.match(again.stderr, new RegExp(`already linked to ${workId}`));

    const notApproved = await runAsync(root, ['inbox', 'pull', '421']);
    assert.notEqual(notApproved.status, 0);
    assert.match(notApproved.stderr, /not approved/);

    run(root, ['route', workId, '--type', 'change', '--scope', 'bounded', '--confidence', 'high', '--reason', 'Approved ticket.']);
    driveChangeToDone(root, workId);
    const finish = run(root, ['finish', workId]);
    assert.match(finish.stdout, /Ready to push/);
    assert.match(finish.stdout, new RegExp(`tracker sync ${workId}`));

    const sync = await runAsync(root, ['tracker', 'sync', workId]);
    assert.equal(sync.status, 0, sync.stderr);
    assert.match(sync.stdout, /moved it to in review/);
    assert.equal(tracker.tasks.get(420).column.workflow_role, 'in_review');
    assert.match(tracker.tasks.get(420).comments.at(-1).body, /Implemented and verified/);
    const calls = tracker.calls.length;
    const repeat = await runAsync(root, ['tracker', 'sync', workId]);
    assert.match(repeat.stdout, /already up to date/);
    assert.equal(tracker.calls.length, calls);
    assert.doesNotMatch(run(root, ['finish', workId]).stdout, /tracker sync/);

    const status = await runAsync(root, ['tracker', 'status', workId, '--json']);
    assert.equal(JSON.parse(status.stdout).lastSync.stage, 'DONE');
    const detail = JSON.parse(run(root, ['work', 'show', workId, '--json']).stdout);
    assert.equal(detail.tracker.ticket.id, 420);
    assert.equal(detail.tracker.lastSync.stage, 'DONE');
    assert.ok(detail.tracker.events.length >= 4);

    // The token is sent to the tracker and stored nowhere.
    assert.ok(tracker.calls.every((call) => call.auth === `Bearer ${TOKEN}`));
    assert.doesNotMatch(await readWorkspaceText(root), new RegExp(TOKEN));
    assert.doesNotMatch(pull.stdout + sync.stdout + status.stdout, new RegExp(TOKEN));
  } finally {
    await tracker.close();
  }
});

test('a lost claim race creates nothing; a failure after the claim releases it', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, writeBack: true });
    tracker.tasks.set(430, ticket(430, { forceClaimConflict: true }));
    const before = await workCount(root);
    const lost = await runAsync(root, ['inbox', 'pull', '430']);
    assert.notEqual(lost.status, 0);
    assert.match(lost.stderr, /already picked up/);
    assert.equal(await workCount(root), before);

    // An empty title is refused by the intake after the claim: the claim is released.
    tracker.tasks.set(431, ticket(431, { title: '' }));
    const failed = await runAsync(root, ['inbox', 'pull', '431']);
    assert.notEqual(failed.status, 0);
    assert.equal(await workCount(root), before);
    assert.ok(tracker.calls.some((call) => call.path === '/api/engineering/tasks/431/release'));
    assert.equal(tracker.tasks.get(431).claim, null);
  } finally {
    await tracker.close();
  }
});

test('write-back off: pull does not claim, and tracker writes are refused with the fix', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base });
    tracker.tasks.set(440, ticket(440));
    const pull = await runAsync(root, ['inbox', 'pull', '440']);
    assert.equal(pull.status, 0, pull.stderr);
    assert.match(pull.stdout, /write-back is off/);
    assert.ok(!tracker.calls.some((call) => call.method === 'POST'));
    const workId = createdWork(pull.stdout);
    const sync = await runAsync(root, ['tracker', 'sync', workId]);
    assert.notEqual(sync.status, 0);
    assert.match(sync.stderr, /Write-back is off/);
  } finally {
    await tracker.close();
  }
});

test('release hands the ticket back and records the event; later writes are refused', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, writeBack: true });
    tracker.tasks.set(450, ticket(450));
    const workId = JSON.parse((await runAsync(root, ['inbox', 'pull', '450', '--json'])).stdout).pulled.work;
    const release = await runAsync(root, ['tracker', 'release', workId, '--reason', 'Out of scope for this sprint']);
    assert.equal(release.status, 0, release.stderr);
    assert.equal(tracker.tasks.get(450).claim, null);
    const link = await trackerLink(root, workId);
    assert.equal(link.claim, null);
    assert.equal(link.events.at(-1).type, 'release');
    const comment = await runAsync(root, ['tracker', 'comment', workId, '--body', 'hello']);
    assert.notEqual(comment.status, 0);
    assert.match(comment.stderr, /no longer holds ticket #450/);
  } finally {
    await tracker.close();
  }
});

test('a failed tracker call is recorded and leaves the work item unchanged', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, writeBack: true });
    tracker.tasks.set(460, ticket(460));
    const workId = JSON.parse((await runAsync(root, ['inbox', 'pull', '460', '--json'])).stdout).pulled.work;
    const meta = await readYaml(path.join(workspacePath(root), 'work', workId, 'meta.yaml'));
    tracker.tasks.get(460).claim = { ref: 'someone-else' };
    const transition = await runAsync(root, ['tracker', 'transition', workId, '--state', 'in_review']);
    assert.notEqual(transition.status, 0);
    assert.match(transition.stderr, /does not hold the ticket/);
    const link = await trackerLink(root, workId);
    assert.deepEqual([link.events.at(-1).type, link.events.at(-1).ok, link.events.at(-1).code], ['transition', false, 'not_claimed_by_ref']);
    assert.deepEqual(await readYaml(path.join(workspacePath(root), 'work', workId, 'meta.yaml')), meta);
  } finally {
    await tracker.close();
  }
});

test('console: the Approved tickets page reads the inbox and pulls through the CLI; read-only refuses', async () => {
  const { startConsoleServer } = await import('../src/console/server.js');
  const tracker = await fakeTracker();
  const previous = process.env.YALLAFLOW_TRACKER_TOKEN;
  process.env.YALLAFLOW_TRACKER_TOKEN = TOKEN;
  const root = await freshProject();
  const server = await startConsoleServer({ roots: [root], port: 0 });
  const readOnly = await startConsoleServer({ roots: [root], port: 0, readOnly: true });
  try {
    const auth = (s) => ({ Authorization: `Bearer ${s.token}` });
    const projectOf = async (s) => (await (await fetch(`${s.url}api/projects`, { headers: auth(s) })).json()).projects[0].id;
    const id = await projectOf(server);
    const unconfigured = await (await fetch(`${server.url}api/p/${id}/inbox`, { headers: auth(server) })).json();
    assert.equal(unconfigured.error.code, 'TRACKER_NOT_CONFIGURED');

    await configure(root, { baseUrl: tracker.base, writeBack: true });
    tracker.tasks.set(470, ticket(470));
    const inbox = await (await fetch(`${server.url}api/p/${id}/inbox`, { headers: auth(server) })).json();
    assert.deepEqual(inbox.tickets.map((row) => row.id), [470]);

    const origin = new URL(server.url).origin;
    const pulled = await fetch(`${server.url}api/p/${id}/inbox/pull`, { method: 'POST', headers: { ...auth(server), Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: 470 }) });
    assert.equal(pulled.status, 201, await pulled.clone().text());
    const workId = (await pulled.json()).pulled.work;
    const detail = await (await fetch(`${server.url}api/p/${id}/work/${workId}`, { headers: auth(server) })).json();
    assert.equal(detail.tracker?.ticket?.id, 470, JSON.stringify(detail).slice(0, 400));

    const again = await fetch(`${server.url}api/p/${id}/inbox/pull`, { method: 'POST', headers: { ...auth(server), Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: 470 }) });
    assert.equal(again.status, 409);
    assert.equal((await again.json()).error.code, 'TICKET_ALREADY_PULLED');

    const roId = await projectOf(readOnly);
    const refused = await fetch(`${readOnly.url}api/p/${roId}/inbox/pull`, { method: 'POST', headers: { ...auth(readOnly), Origin: new URL(readOnly.url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: 470 }) });
    assert.equal(refused.status, 405);
  } finally {
    await server.close();
    await readOnly.close();
    await tracker.close();
    if (previous === undefined) delete process.env.YALLAFLOW_TRACKER_TOKEN; else process.env.YALLAFLOW_TRACKER_TOKEN = previous;
  }
});

test('review fixes: a pull link on another host is refused before any network call', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, writeBack: true });
    tracker.tasks.set(470, ticket(470));
    const result = await runAsync(root, ['inbox', 'pull', 'https://other.example/boards/2?task=470']);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /not on the configured tracker/);
    assert.equal(tracker.calls.length, 0);
    const same = await runAsync(root, ['inbox', 'pull', `${tracker.base}/boards/2?task=470`, '--json']);
    assert.equal(same.status, 0, same.stderr);
  } finally {
    await tracker.close();
  }
});

test('review fixes: the release after a failed pull sends a fixed text, never local error details', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, writeBack: true });
    tracker.tasks.set(471, ticket(471, { title: '' }));
    const failed = await runAsync(root, ['inbox', 'pull', '471']);
    assert.notEqual(failed.status, 0);
    const release = tracker.calls.find((call) => call.path === '/api/engineering/tasks/471/release');
    const sent = JSON.stringify(release.body);
    assert.match(sent, /could not create the work item/);
    assert.ok(!sent.includes(root), 'no local path reaches the tracker');
    assert.ok(!sent.includes(failed.stderr.trim().slice(0, 40)), 'the raw error message is not sent');
  } finally {
    await tracker.close();
  }
});

test('review fixes: ticket links that are not http(s) on the tracker origin are dropped', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, writeBack: true });
    tracker.tasks.set(472, ticket(472, { url: 'javascript:alert(1)' }));
    tracker.tasks.set(473, ticket(473, { url: 'https://phish.example/boards/2?task=473' }));
    tracker.tasks.set(474, ticket(474, { url: `${tracker.base}/boards/2?task=474` }));
    const list = JSON.parse((await runAsync(root, ['inbox', 'list', '--json'])).stdout);
    const urls = Object.fromEntries(list.tickets.map((row) => [row.id, row.url]));
    assert.deepEqual(urls, { 472: null, 473: null, 474: `${tracker.base}/boards/2?task=474` });
    const pulled = JSON.parse((await runAsync(root, ['inbox', 'pull', '472', '--json'])).stdout).pulled;
    assert.equal(pulled.url, null);
    assert.equal((await trackerLink(root, pulled.work)).ticket.url, null);
  } finally {
    await tracker.close();
  }
});

test('review fixes: two pulls of one ticket at once create one work item even without write-back', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base });
    tracker.tasks.set(475, ticket(475));
    const before = await workCount(root);
    const results = await Promise.all([runAsync(root, ['inbox', 'pull', '475']), runAsync(root, ['inbox', 'pull', '475'])]);
    assert.equal(results.filter((result) => result.status === 0).length, 1, results.map((result) => result.stderr).join('\n'));
    assert.match(results.find((result) => result.status !== 0).stderr, /already linked/);
    assert.equal(await workCount(root), before + 1);
  } finally {
    await tracker.close();
  }
});

test('review fixes: tracker.json updates merge into the current file; one tracker command per work item', async () => {
  const { loadTrackerLink, mergeTrackerUpdate, newTrackerLink, saveTrackerLink, withTrackerOperation } = await import('../src/tracker/ledger.js');
  const { mkdir } = await import('node:fs/promises');
  const root = await freshProject();
  const workId = 'PF-0901';
  await mkdir(path.join(workspacePath(root), 'work', workId), { recursive: true });
  const settings = { provider: 'tracker-api', name: 'Tracker', origin: 'http://127.0.0.1:1', writeBack: true };
  await saveTrackerLink(root, workId, newTrackerLink({ settings, ticket: { id: 9, title: 'T' }, claim: { ref: 'r', at: 'x' }, workId }));
  // A sync read the claim, then a release finished first: the sync's merge must not bring the claim back.
  await mergeTrackerUpdate(root, workId, { events: [{ type: 'release', ok: true }], claim: null });
  await mergeTrackerUpdate(root, workId, { events: [{ type: 'comment', ok: true, detail: 'sync' }], lastSync: { at: 'y', stage: 'DONE', digest: 'd' } });
  const link = await loadTrackerLink(root, workId);
  assert.equal(link.claim, null);
  assert.deepEqual(link.events.map((event) => [event.id, event.type]), [['E-001', 'release'], ['E-002', 'comment']]);
  assert.equal(link.lastSync.digest, 'd');

  let release;
  const held = withTrackerOperation(root, workId, () => new Promise((resolve) => { release = resolve; }));
  await new Promise((resolve) => setTimeout(resolve, 20));
  await assert.rejects(withTrackerOperation(root, workId, async () => 'second'), (error) => error.code === 'TRACKER_BUSY');
  release();
  await held;
  assert.equal(await withTrackerOperation(root, workId, async () => 'after'), 'after');
});

// ---- PF-0200: the developer's own connection (Configure / tracker connect) ----
async function connectionFile() {
  const { mkdtemp } = await import('node:fs/promises');
  const os = await import('node:os');
  return path.join(await mkdtemp(path.join(os.tmpdir(), 'yf-conn-')), 'yallaflow', 'tracker.json');
}

function runWithStdin(root, args, input, env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cliPath, ...args], { cwd: root, env: { ...process.env, ...env } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
    child.stdin.end(input);
  });
}

test('connect: a wrong token is refused and nothing is saved; a right one is saved 0600 and used without config or env', async () => {
  const { connectTracker } = await import('../src/commands/tracker.js');
  const { stat } = await import('node:fs/promises');
  const tracker = await fakeTracker();
  const file = await connectionFile();
  const env = { YALLAFLOW_TRACKER_CONNECTION: file };
  try {
    await assert.rejects(connectTracker({ url: tracker.base, token: 'wrong-token', env }), (error) => error.code === 'unauthenticated');
    await assert.rejects(stat(file), { code: 'ENOENT' });
    await assert.rejects(connectTracker({ url: 'ftp://x', token: TOKEN, env }), (error) => error.code === 'TRACKER_CONFIG_INVALID');

    const result = await connectTracker({ url: `${tracker.base}/boards/2?task=1`, token: TOKEN, env });
    assert.equal(result.baseUrl, tracker.base);
    assert.ok(!JSON.stringify(result).includes(TOKEN));
    if (process.platform !== 'win32') assert.equal((await stat(file)).mode & 0o777, 0o600);

    const root = await freshProject();
    tracker.tasks.set(480, ticket(480));
    const noEnv = { ...env, YALLAFLOW_TRACKER_TOKEN: '' };
    const list = await runAsync(root, ['inbox', 'list', '--json'], noEnv);
    assert.equal(list.status, 0, list.stderr);
    const parsed = JSON.parse(list.stdout);
    assert.deepEqual(parsed.tickets.map((row) => row.id), [480]);
    assert.equal(parsed.tracker.writeBack, true);
    assert.ok(!list.stdout.includes(TOKEN));
    const pull = await runAsync(root, ['inbox', 'pull', '480', '--json'], noEnv);
    assert.equal(pull.status, 0, pull.stderr);
    assert.equal(JSON.parse(pull.stdout).pulled.claimed, true);
    const workId = JSON.parse(pull.stdout).pulled.work;
    assert.ok(!(await readWorkspaceText(root)).includes(TOKEN), 'the token never reaches .yallaflow');
    const sync = await runAsync(root, ['tracker', 'sync', workId], noEnv);
    assert.equal(sync.status, 0, sync.stderr);
  } finally {
    await tracker.close();
  }
});

test('connect from the CLI reads the token from stdin; connection shows no token; disconnect removes it', async () => {
  const tracker = await fakeTracker();
  const file = await connectionFile();
  const env = { YALLAFLOW_TRACKER_CONNECTION: file, YALLAFLOW_TRACKER_TOKEN: '' };
  try {
    const root = await freshProject();
    const connect = await runWithStdin(root, ['tracker', 'connect', tracker.base], `${TOKEN}\n`, env);
    assert.equal(connect.status, 0, connect.stderr);
    assert.match(connect.stdout, /Connected to Tasks Sys/);
    assert.ok(!connect.stdout.includes(TOKEN));
    const info = await runWithStdin(root, ['tracker', 'connection', '--json'], '', env);
    const parsed = JSON.parse(info.stdout);
    assert.equal(parsed.connected, true);
    assert.equal(parsed.source, 'user');
    assert.ok(!info.stdout.includes(TOKEN));
    const off = await runWithStdin(root, ['tracker', 'disconnect'], '', env);
    assert.equal(off.status, 0, off.stderr);
    assert.equal(JSON.parse((await runWithStdin(root, ['tracker', 'connection', '--json'], '', env)).stdout).connected, false);
    const list = await runAsync(root, ['inbox', 'list'], env);
    assert.notEqual(list.status, 0);
    assert.match(list.stderr, /Configure/);
  } finally {
    await tracker.close();
  }
});

test('console: Configure saves the link and token, never returns the token, and read-only refuses it', async () => {
  const { startConsoleServer } = await import('../src/console/server.js');
  const tracker = await fakeTracker();
  const saved = { token: process.env.YALLAFLOW_TRACKER_TOKEN, conn: process.env.YALLAFLOW_TRACKER_CONNECTION };
  process.env.YALLAFLOW_TRACKER_TOKEN = '';
  process.env.YALLAFLOW_TRACKER_CONNECTION = await connectionFile();
  const root = await freshProject();
  const server = await startConsoleServer({ roots: [root], port: 0 });
  const readOnly = await startConsoleServer({ roots: [root], port: 0, readOnly: true });
  try {
    const auth = (s) => ({ Authorization: `Bearer ${s.token}` });
    const projectOf = async (s) => (await (await fetch(`${s.url}api/projects`, { headers: auth(s) })).json()).projects[0].id;
    const id = await projectOf(server);
    const post = (s, pid, what, body) => fetch(`${s.url}api/p/${pid}/tracker/${what}`, { method: 'POST', headers: { ...auth(s), Origin: new URL(s.url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

    assert.equal((await (await fetch(`${server.url}api/p/${id}/tracker/connection`, { headers: auth(server) })).json()).connected, false);
    const bad = await post(server, id, 'connect', { url: tracker.base, token: 'nope' });
    assert.equal(bad.status, 422);
    const good = await post(server, id, 'connect', { url: tracker.base, token: TOKEN });
    const goodText = await good.text();
    assert.equal(good.status, 200, goodText);
    assert.ok(!goodText.includes(TOKEN));
    const info = await (await fetch(`${server.url}api/p/${id}/tracker/connection`, { headers: auth(server) })).text();
    assert.ok(!info.includes(TOKEN));
    assert.equal(JSON.parse(info).connected, true);

    tracker.tasks.set(490, ticket(490));
    const inbox = await (await fetch(`${server.url}api/p/${id}/inbox`, { headers: auth(server) })).json();
    assert.deepEqual(inbox.tickets.map((row) => row.id), [490]);

    const roId = await projectOf(readOnly);
    assert.equal((await post(readOnly, roId, 'connect', { url: tracker.base, token: TOKEN })).status, 405);
    assert.equal((await post(server, id, 'disconnect', {})).status, 200);
    assert.equal((await (await fetch(`${server.url}api/p/${id}/tracker/connection`, { headers: auth(server) })).json()).connected, false);
  } finally {
    await server.close();
    await readOnly.close();
    await tracker.close();
    for (const [key, value] of [['YALLAFLOW_TRACKER_TOKEN', saved.token], ['YALLAFLOW_TRACKER_CONNECTION', saved.conn]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});
