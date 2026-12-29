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
const MEMBER_BOARDS = [2, 3];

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
  const state = { old: false };
  let base = '';
  const server = createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : null;
    const url = new URL(req.url, base);
    calls.push({ method: req.method, path: url.pathname, query: url.search, body, auth: req.headers.authorization });
    const send = (status, json, type = 'application/json') => { res.writeHead(status, { 'content-type': type }); res.end(typeof json === 'string' ? json : JSON.stringify(json)); };
    if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { error: 'Unauthenticated.', code: 'unauthenticated' });
    if (req.method === 'GET' && url.pathname === '/api/engineering/ready') {
      // Like Tasks Sys: board_id must be a board the token's user is a member of (2 and 3 here).
      const board = url.searchParams.get('board_id');
      if (board && !MEMBER_BOARDS.includes(Number(board))) return send(404, { error: 'Board not found.', code: 'not_found' });
      const limit = Number(url.searchParams.get('limit') ?? 25);
      return send(200, { tasks: [...tasks.values()].filter((task) => task.approval && !task.claim && !task.is_archived && task.column.workflow_role === 'ready' && (!board || task.board.id === Number(board))).slice(0, limit) });
    }
    // PF-0246: the board's columns (absent on an "old" tracker: tracker.old = true).
    const COLUMNS = [{ id: 27, name: 'Inbox', position: 1, workflow_role: null }, { id: 28, name: 'Ready', position: 2, workflow_role: 'ready' }, { id: 29, name: 'In Progress', position: 3, workflow_role: 'in_progress' }, { id: 31, name: 'QA', position: 4, workflow_role: null }];
    if (!state.old && req.method === 'GET' && url.pathname === '/api/engineering/boards/2/columns') return send(200, { columns: COLUMNS });
    const match = (state.old ? /^\/api\/engineering\/tasks\/(\d+)(?:\/(claim|comments|transition|release|attachments\/(\d+)))?$/ : /^\/api\/engineering\/tasks\/(\d+)(?:\/(claim|comments|transition|release|move|attachments\/(\d+)))?$/).exec(url.pathname);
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
    if (action === 'move') {
      if (task.claim?.ref !== body.ref) return send(409, { error: 'Not yours.', code: 'not_claimed_by_ref' });
      const column = COLUMNS.find((entry) => entry.id === body.column_id);
      if (!column) return send(422, { error: 'Not on this board.', code: 'column_not_on_board' });
      if (column.workflow_role === 'ready') return send(422, { error: 'Release it.', code: 'use_release' });
      task.column = { id: column.id, name: column.name, workflow_role: column.workflow_role };
      return send(200, { task });
    }
    if (action === 'comments') { task.comments.push({ id: task.comments.length + 1, by: 'YallaFlow', at: new Date().toISOString(), body: body.ref ? `${body.body}\n\n— ${body.ref}` : body.body, ...(state.old ? {} : { origin: body.person ? null : 'yallaflow' }) }); return send(201, { comment: { id: task.comments.length, task_id: task.id } }); }
    if ((action === 'transition' || action === 'release') && task.claim?.ref !== body.ref) return send(409, { error: 'Not yours.', code: 'not_claimed_by_ref' });
    if (action === 'transition' && task.noColumnFor === body.state) return send(422, { error: 'No column.', code: 'no_column_for_state' });
    if (action === 'transition') { task.column = { id: 30, name: body.state, workflow_role: body.state }; return send(200, { task }); }
    if (action === 'release') { task.claim = null; task.column = { id: 28, name: 'Ready', workflow_role: 'ready' }; return send(200, { task }); }
    return send(405, { error: 'No.', code: 'http_405' });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  return { base, calls, tasks, state, close: () => new Promise((resolve) => server.close(resolve)) };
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
  assert.match(result.stderr, /No tracker is connected[\s\S]*Ticket Hub → Sources[\s\S]*tracker-api/);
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

    // PF-0248: the ticket in full before it is pulled; reading it writes nothing anywhere.
    const before = tracker.calls.length;
    const show = await runAsync(root, ['inbox', 'show', '420', '--json']);
    assert.equal(show.status, 0, show.stderr);
    const shown = JSON.parse(show.stdout);
    assert.equal(shown.schema, 'yallaflow.inbox.ticket/1');
    assert.match(shown.ticket.description, /9 activities remain/);
    assert.deepEqual(shown.attachments, [{ name: 'M3.png', sizeBytes: 7, contentType: 'image/png' }]);
    assert.deepEqual(shown.comments.map((entry) => entry.origin), ['system']);
    assert.ok(tracker.calls.slice(before).every((call) => call.method === 'GET'));
    assert.equal(await workCount(root), 0, 'a preview creates no work');
    assert.match((await runAsync(root, ['inbox', 'show', '420'])).stdout, /Ticket #420 — Ticket 420[\s\S]*Attachments: M3\.png[\s\S]*inbox pull 420/);
    const other = await runAsync(root, ['inbox', 'show', '999', '--json']);
    assert.notEqual(other.status, 0);
    assert.ok(JSON.parse(other.stdout).error.code);

    const pull = await runAsync(root, ['inbox', 'pull', '420', '--json']);
    assert.equal(pull.status, 0, pull.stderr);
    const pulled = JSON.parse(pull.stdout).pulled;
    // PF-0242: the ticket's tracker labels are the work item's first groups.
    assert.deepEqual((await readYaml(path.join(workspacePath(root), 'work', pulled.work, 'meta.yaml'))).labels, ['Data/Ops']);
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
    // PF-0248: the comment says what was done, from the implementation checkpoint's summary.
    assert.match(tracker.tasks.get(420).comments.at(-1).body, /What was done:\n- done\n/);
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

// PF-0246: the ticket itself from a work item: read, comment, move, refresh, link.
test('the live ticket, a person\'s comment, a move to a chosen column, and what an older tracker answers', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, name: 'Tasks', boardId: 2, writeBack: true });
    tracker.tasks.set(420, ticket(420, { assignee: 'Mona' }));
    const workId = JSON.parse((await runAsync(root, ['inbox', 'pull', '420', '--json'])).stdout).pulled.work;
    tracker.tasks.get(420).comments.push({ id: 90, by: 'Omar', at: new Date(Date.now() + 5000).toISOString(), body: 'Please keep the old export.', origin: null });

    const said = await runAsync(root, ['tracker', 'comment', workId, '--body', 'Which export format?']);
    assert.equal(said.status, 0, said.stderr);
    assert.deepEqual(tracker.calls.findLast((call) => call.path.endsWith('/comments')).body, { body: 'Which export format?', person: true }, 'a comment a person asked for is not signed as automatic');

    const live = JSON.parse((await runAsync(root, ['tracker', 'ticket', workId, '--json'])).stdout);
    assert.equal(live.schema, 'yallaflow.tracker.ticket/1');
    assert.deepEqual([live.ticket.column, live.ticket.assignee, live.ticket.heldHere], ['In Progress', 'Mona', true]);
    assert.deepEqual(live.comments.map((entry) => entry.origin), ['system', 'yallaflow', 'person', 'person'], 'the approval note, the pull note, then people');
    const text = (await runAsync(root, ['tracker', 'ticket', workId])).stdout;
    assert.match(text, /2 from people, 2 automatic/);
    assert.doesNotMatch(text, /Pulled into YallaFlow/, 'automatic comments are left out unless --all');

    const columns = JSON.parse((await runAsync(root, ['tracker', 'columns', workId, '--json'])).stdout).columns;
    assert.deepEqual(columns.map((entry) => [entry.name, entry.role]), [['Inbox', null], ['Ready', 'ready'], ['In Progress', 'in_progress'], ['QA', null]]);
    const before = tracker.calls.length;
    const ready = await runAsync(root, ['tracker', 'move', workId, '--column', 'ready']);
    assert.notEqual(ready.status, 0);
    assert.match(ready.stderr, new RegExp(`tracker release ${workId}`));
    assert.equal(tracker.calls.filter((call) => call.path.endsWith('/move')).length, 0, 'the Ready column is refused before the tracker is asked to move');
    assert.match((await runAsync(root, ['tracker', 'move', workId, '--column', 'Nowhere'])).stderr, /no column "Nowhere"[\s\S]*31 QA/);
    assert.ok(tracker.calls.length > before);
    const moved = await runAsync(root, ['tracker', 'move', workId, '--column', 'qa']);
    assert.equal(moved.status, 0, moved.stderr);
    assert.match(moved.stdout, /moved to QA/);
    assert.equal(tracker.tasks.get(420).column.name, 'QA');
    assert.deepEqual((await trackerLink(root, workId)).events.at(-1), { ...(await trackerLink(root, workId)).events.at(-1), type: 'move', state: 'QA', ok: true });

    tracker.state.old = true; // a task system without the update
    const old = await runAsync(root, ['tracker', 'move', workId, '--column', '29']);
    assert.notEqual(old.status, 0);
    assert.match(old.stderr, /cannot list a board's columns yet/);
    delete tracker.tasks.get(420).comments.at(-1).origin;
    for (const entry of tracker.tasks.get(420).comments) delete entry.origin;
    assert.deepEqual(JSON.parse((await runAsync(root, ['tracker', 'ticket', workId, '--json'])).stdout).comments.map((entry) => entry.origin), ['system', 'yallaflow', 'person', 'person'], 'without origin from the tracker, YallaFlow\'s own fixed texts decide');
  } finally {
    await tracker.close();
  }
});

test('refresh brings in only what is new; link picks an approved ticket up for existing work', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, name: 'Tasks', boardId: 2, writeBack: true });
    const file = (id, name) => ({ id, name, mime_type: 'image/png', size: 7, download_url: `${tracker.base}/api/engineering/tasks/420/attachments/${id}` });
    tracker.tasks.set(420, ticket(420, { attachments: [file(7, 'first.png')] }));
    const workId = JSON.parse((await runAsync(root, ['inbox', 'pull', '420', '--json'])).stdout).pulled.work;
    const sources = () => JSON.parse(run(root, ['work', 'show', workId, '--json']).stdout).sources.map((source) => source.name);
    assert.equal(sources().length, 2);

    const nothing = await runAsync(root, ['tracker', 'refresh', workId]);
    assert.equal(nothing.status, 0, nothing.stderr);
    assert.match(nothing.stdout, /Nothing new on ticket #420/);
    assert.equal(sources().length, 2, 'automatic comments alone are not news');

    await new Promise((resolve) => setTimeout(resolve, 30));
    tracker.tasks.get(420).comments.push({ id: 91, by: 'Omar', at: new Date().toISOString(), body: 'Also cover refunds.', origin: null });
    tracker.tasks.get(420).attachments.push(file(8, 'second.png'));
    const downloads = () => tracker.calls.filter((call) => /attachments\/\d+$/.test(call.path)).length;
    const had = downloads();
    const fresh = JSON.parse((await runAsync(root, ['tracker', 'refresh', workId, '--json'])).stdout).refreshed;
    assert.deepEqual([fresh.newComments, fresh.newAttachments, fresh.imported, fresh.attachments.length], [1, 1, true, 1]);
    assert.equal(downloads() - had, 1, 'the attachment it already has is not downloaded again');
    assert.equal(sources().length, 4, 'a new ticket revision and the new file');
    assert.equal((await trackerLink(root, workId)).events.at(-1).type, 'refresh');
    assert.match((await runAsync(root, ['tracker', 'refresh', workId])).stdout, /Nothing new/);

    // link: existing work, an approved ticket
    tracker.tasks.set(430, ticket(430));
    tracker.tasks.set(431, ticket(431, { approval: null }));
    const existing = createdWork(run(root, ['start', 'Refunds report']).stdout);
    const count = await workCount(root);
    const refused = await runAsync(root, ['tracker', 'link', existing, '431']);
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /not approved/);
    assert.match((await runAsync(root, ['tracker', 'link', workId, '430'])).stderr, /already linked to a tracker ticket/);
    const linked = await runAsync(root, ['tracker', 'link', existing, '430', '--json']);
    assert.equal(linked.status, 0, linked.stderr);
    assert.equal(JSON.parse(linked.stdout).pulled.work, existing);
    assert.equal(await workCount(root), count, 'no new work item is created');
    assert.equal((await trackerLink(root, existing)).ticket.id, 430);
    assert.equal(tracker.tasks.get(430).claim.ref, (await trackerLink(root, existing)).claim.ref);
    assert.match((await runAsync(root, ['inbox', 'pull', '430'])).stderr, new RegExp(`already linked to ${existing}`));
  } finally {
    await tracker.close();
  }
});

// PF-0245: the developer's own tickets, every attachment, and the ones that did not arrive.
test('assignment reaches the list, --mine narrows it, same-name attachments are both kept, a failed one is named', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, name: 'Tasks', boardId: 2, writeBack: true });
    const file = (id, name) => ({ id, name, mime_type: 'audio/ogg', size: 7, download_url: `${tracker.base}/api/engineering/tasks/420/attachments/${id}` });
    tracker.tasks.set(420, ticket(420, { assignee: 'Mona', assigned_to_me: true, attachments: [file(7, 'voice.ogg'), file(8, 'voice.ogg'), { id: 9, name: 'gone.png', mime_type: 'image/png', size: 7, download_url: `${tracker.base}/api/engineering/tasks/999/attachments/9` }] }));
    tracker.tasks.set(421, ticket(421, { assignee: 'Omar', assigned_to_me: false }));
    tracker.tasks.set(422, ticket(422)); // a tracker that does not say

    const all = JSON.parse((await runAsync(root, ['inbox', 'list', '--json'])).stdout).tickets;
    assert.deepEqual(all.map((row) => [row.id, row.assignee, row.assignedToMe]), [[420, 'Mona', true], [421, 'Omar', false], [422, null, null]]);
    assert.deepEqual(JSON.parse((await runAsync(root, ['inbox', 'list', '--mine', '--json'])).stdout).tickets.map((row) => row.id), [420]);
    assert.match((await runAsync(root, ['inbox', 'list'])).stdout, /assigned to you[\s\S]*assigned to Omar/);

    const pull = await runAsync(root, ['inbox', 'pull', '420', '--json']);
    assert.equal(pull.status, 0, pull.stderr);
    const pulled = JSON.parse(pull.stdout).pulled;
    assert.equal(pulled.attachments.length, 2, 'both voice notes, although they share a name');
    assert.deepEqual(pulled.attachmentsMissing.map((entry) => entry.name), ['gone.png']);
    const names = JSON.parse(run(root, ['work', 'show', pulled.work, '--json']).stdout).sources.map((source) => source.name);
    assert.equal(names.filter((name) => /^voice.*\.ogg$/.test(name)).length, 2, names.join(', '));
  } finally {
    await tracker.close();
  }
});

// PF-0244: the outcome comment is posted once. When the board has no column for the done state
// the move fails; trying again (every console start does) retries only the move.
test('a sync whose move fails does not post its comment again; the move is retried alone', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, name: 'Tasks', boardId: 2, writeBack: true });
    tracker.tasks.set(420, ticket(420, { noColumnFor: 'in_review' }));
    const workId = JSON.parse((await runAsync(root, ['inbox', 'pull', '420', '--json'])).stdout).pulled.work;
    run(root, ['route', workId, '--type', 'change', '--scope', 'bounded', '--confidence', 'high', '--reason', 'Approved ticket.']);
    driveChangeToDone(root, workId);
    const outcomes = () => tracker.tasks.get(420).comments.filter((comment) => /Implemented and verified/.test(comment.body)).length;

    const first = await runAsync(root, ['tracker', 'sync', workId]);
    assert.notEqual(first.status, 0);
    assert.match(first.stderr, /no column for that state/);
    assert.equal(outcomes(), 1);
    assert.equal((await trackerLink(root, workId)).lastSync, null);

    const second = await runAsync(root, ['tracker', 'sync', workId]);
    assert.notEqual(second.status, 0);
    assert.equal(outcomes(), 1, 'the comment is not posted a second time');
    assert.match(run(root, ['finish', workId]).stdout, new RegExp(`tracker sync ${workId}`), 'finish still names the unfinished sync');

    delete tracker.tasks.get(420).noColumnFor; // a board owner gave a column the In review role
    const third = await runAsync(root, ['tracker', 'sync', workId]);
    assert.equal(third.status, 0, third.stderr);
    assert.match(third.stdout, /moved it to in review/);
    assert.equal(outcomes(), 1);
    assert.equal(tracker.tasks.get(420).column.workflow_role, 'in_review');
    const link = await trackerLink(root, workId);
    assert.equal(link.lastSync.stage, 'DONE');
    assert.equal('pendingSync' in link, false, 'nothing is left pending');
    assert.deepEqual(link.events.filter((event) => event.type !== 'claim').map((event) => [event.type, event.ok]), [['comment', true], ['comment', true], ['transition', false], ['transition', false], ['transition', true]]);

    // A link from before this fix has no pendingSync: its events show the comment went out and
    // the move failed, so the comment is not posted again either.
    const older = { ...link, lastSync: null };
    await writeYaml(path.join(workspacePath(root), 'work', workId, 'tracker.json'), { ...older, events: older.events.slice(0, 4) });
    const legacy = await runAsync(root, ['tracker', 'sync', workId]);
    assert.equal(legacy.status, 0, legacy.stderr);
    assert.match(legacy.stdout, /the comment was already there/);
    assert.equal(outcomes(), 1);

    const forced = await runAsync(root, ['tracker', 'sync', workId, '--force']);
    assert.equal(forced.status, 0, forced.stderr);
    assert.equal(outcomes(), 2, '--force posts the outcome again on purpose');
  } finally {
    await tracker.close();
  }
});

test('a lost claim race creates nothing; a failure after the claim releases it', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: true });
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
    await configure(root, { baseUrl: tracker.base, boardId: 2 });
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
    await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: true });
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
    await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: true });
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

    await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: true });
    tracker.tasks.set(470, ticket(470));
    const inbox = await (await fetch(`${server.url}api/p/${id}/inbox`, { headers: auth(server) })).json();
    assert.deepEqual(inbox.tickets.map((row) => row.id), [470]);

    // PF-0248: the Preview reads one ticket in full; a bad number is refused.
    const preview = await (await fetch(`${server.url}api/p/${id}/inbox/ticket/470`, { headers: auth(server) })).json();
    assert.equal(preview.ticket.id, 470);
    assert.match(preview.ticket.description, /Acceptance Criteria/);
    assert.equal((await fetch(`${server.url}api/p/${id}/inbox/ticket/abc`, { headers: auth(server) })).status, 422);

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
    await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: true });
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
    await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: true });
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
    await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: true });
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
    await configure(root, { baseUrl: tracker.base, boardId: 2 });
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
    // PF-0211: a saved connection alone lists nothing until the project is linked to a board.
    const readyCalls = () => tracker.calls.filter((call) => call.path === '/api/engineering/ready').length;
    const before = readyCalls();
    const unmapped = await runAsync(root, ['inbox', 'list', '--json'], noEnv);
    assert.notEqual(unmapped.status, 0);
    assert.equal(JSON.parse(unmapped.stdout).error.code, 'TRACKER_BOARD_REQUIRED');
    assert.equal(readyCalls(), before, 'no tracker call without a board');
    const map = await runAsync(root, ['tracker', 'map', `${tracker.base}/boards/2`], noEnv);
    assert.equal(map.status, 0, map.stderr);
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
    assert.match(list.stderr, /Ticket Hub → Sources/);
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
    // PF-0211: connected but not linked to a board → refused, never every board.
    const unmapped = await (await fetch(`${server.url}api/p/${id}/inbox`, { headers: auth(server) })).json();
    assert.equal(unmapped.error.code, 'TRACKER_BOARD_REQUIRED');
    assert.deepEqual(unmapped.tickets, []);
    assert.equal((await post(server, id, 'map', { board: '--help' })).status, 422, 'an option-looking board is refused');
    const notMember = await post(server, id, 'map', { board: `${tracker.base}/boards/99` });
    assert.equal(notMember.status, 409);
    assert.match(await notMember.text(), /not a member|not found/);
    const mapped = await post(server, id, 'map', { board: `${tracker.base}/boards/2` });
    const mappedText = await mapped.text();
    assert.equal(mapped.status, 200, mappedText);
    assert.equal(JSON.parse(mappedText).mapped.boardId, 2);
    assert.ok(!mappedText.includes(TOKEN));
    const inbox = await (await fetch(`${server.url}api/p/${id}/inbox`, { headers: auth(server) })).json();
    assert.deepEqual(inbox.tickets.map((row) => row.id), [490]);
    assert.equal(JSON.parse(await (await fetch(`${server.url}api/p/${id}/tracker/connection`, { headers: auth(server) })).text()).boardId, 2);
    assert.equal((await post(readOnly, await projectOf(readOnly), 'map', { board: `${tracker.base}/boards/2` })).status, 405);

    const roId = await projectOf(readOnly);
    assert.equal((await post(readOnly, roId, 'connect', { url: tracker.base, token: TOKEN })).status, 405);
    assert.equal((await post(server, id, 'disconnect', {})).status, 200);
    // The personal token is gone; the shared board mapping in config.yaml stays for the team.
    const after = await (await fetch(`${server.url}api/p/${id}/tracker/connection`, { headers: auth(server) })).json();
    assert.equal(after.user, null);
    assert.equal(after.source, 'project');
    assert.equal(after.boardId, 2);
    const noToken = await (await fetch(`${server.url}api/p/${id}/inbox`, { headers: auth(server) })).json();
    assert.equal(noToken.error.code, 'TRACKER_TOKEN_MISSING');
  } finally {
    await server.close();
    await readOnly.close();
    await tracker.close();
    for (const [key, value] of [['YALLAFLOW_TRACKER_TOKEN', saved.token], ['YALLAFLOW_TRACKER_CONNECTION', saved.conn]]) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
});

// PF-0210: attachments were silently skipped when the token came from the developer's saved
// connection (console Configure / `tracker connect`) instead of the environment variable.
test('attachments download with the saved connection token, with and without a config.yaml entry, and intake --fetch uses it', async () => {
  const { connectTracker } = await import('../src/commands/tracker.js');
  const tracker = await fakeTracker();
  const env = { YALLAFLOW_TRACKER_CONNECTION: await connectionFile() };
  const noEnv = { ...env, YALLAFLOW_TRACKER_TOKEN: '' };
  const attachment = (id) => ({ attachments: [{ id: 9, name: 'shot.png', mime_type: 'image/png', size: 7, download_url: `${tracker.base}/api/engineering/tasks/${id}/attachments/9` }] });
  try {
    await connectTracker({ url: tracker.base, token: TOKEN, env });
    for (const [id, withEntry] of [[601, false], [602, true]]) {
      const root = await freshProject();
      if (withEntry) await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: true });
      else assert.equal((await runAsync(root, ['tracker', 'map', `${tracker.base}/boards/2`], noEnv)).status, 0);
      tracker.tasks.set(id, ticket(id, attachment(id)));
      const pull = await runAsync(root, ['inbox', 'pull', String(id), '--json'], noEnv);
      assert.equal(pull.status, 0, pull.stderr);
      assert.equal(JSON.parse(pull.stdout).pulled.attachments.length, 1, `ticket ${id}: the attachment is preserved as a source`);
      const download = tracker.calls.find((call) => call.path === `/api/engineering/tasks/${id}/attachments/9`);
      assert.equal(download?.auth, `Bearer ${TOKEN}`, 'the saved token is sent to the tracker origin');
      assert.ok(!(await readWorkspaceText(root)).includes(TOKEN), 'the token never reaches .yallaflow');
    }
    const root = await freshProject();
    tracker.tasks.set(603, ticket(603, attachment(603)));
    const fetched = await runAsync(root, ['intake', 'ticket', 'tracker:603', '--fetch', '--attachments'], noEnv);
    assert.equal(fetched.status, 0, fetched.stderr);
    assert.ok(tracker.calls.some((call) => call.path === '/api/engineering/tasks/603/attachments/9' && call.auth === `Bearer ${TOKEN}`));
    assert.ok(!fetched.stdout.includes(TOKEN));
  } finally {
    await tracker.close();
  }
});

// PF-0211: a project lists and pulls only from the board it is linked to in config.yaml.
test('board isolation: no mapping refuses before any network call; each project sees only its board; another board is never pulled', async () => {
  const { connectTracker } = await import('../src/commands/tracker.js');
  const tracker = await fakeTracker();
  const env = { YALLAFLOW_TRACKER_CONNECTION: await connectionFile() };
  const noEnv = { ...env, YALLAFLOW_TRACKER_TOKEN: '' };
  const onBoard = (id, board) => ticket(id, { key: `${board}-${id}`, board: { id: board, name: `Board ${board}` } });
  const readyCalls = () => tracker.calls.filter((call) => call.path === '/api/engineering/ready');
  try {
    tracker.tasks.set(701, onBoard(701, 2));
    tracker.tasks.set(702, onBoard(702, 3));

    // An existing config.yaml entry without a board (env token): refused, nothing sent.
    const legacy = await freshProject();
    await configure(legacy, { baseUrl: tracker.base, name: 'Tasks', doneState: 'done', writeBack: false });
    const before = readyCalls().length;
    for (const args of [['inbox', 'list', '--json'], ['inbox', 'pull', '701', '--json']]) {
      const refused = await runAsync(legacy, args);
      assert.notEqual(refused.status, 0);
      assert.equal(JSON.parse(refused.stdout).error.code, 'TRACKER_BOARD_REQUIRED');
    }
    assert.equal(tracker.calls.length, before, 'no tracker call at all without a board');
    assert.equal(await workCount(legacy), 0);

    // Mapping keeps the entry's other settings, writes no token, and validates.
    const map = await runAsync(legacy, ['tracker', 'map', '2']);
    assert.equal(map.status, 0, map.stderr);
    const entry = (await readYaml(path.join(workspacePath(legacy), 'config.yaml'))).requirements.providers['tracker-api'];
    assert.deepEqual(entry, { baseUrl: tracker.base, name: 'Tasks', doneState: 'done', writeBack: false, boardId: 2 });
    assert.ok(!(await readWorkspaceText(legacy)).includes(TOKEN));
    assert.equal(run(legacy, ['doctor']).status, 0);

    // A board the token cannot see is refused and nothing changes.
    const notMember = await runAsync(legacy, ['tracker', 'map', `${tracker.base}/boards/99`]);
    assert.notEqual(notMember.status, 0);
    assert.match(notMember.stderr, /not a member/);
    assert.equal((await readYaml(path.join(workspacePath(legacy), 'config.yaml'))).requirements.providers['tracker-api'].boardId, 2);
    assert.equal((await runAsync(legacy, ['tracker', 'map', '--', '-x'])).status === 0, false);

    // Two local projects with the same saved connection, linked to different boards.
    await connectTracker({ url: tracker.base, token: TOKEN, env });
    const projectA = await freshProject();
    const projectB = await freshProject();
    assert.equal((await runAsync(projectA, ['tracker', 'map', `${tracker.base}/boards/2`], noEnv)).status, 0);
    assert.equal((await runAsync(projectB, ['tracker', 'map', `${tracker.base}/boards/3`], noEnv)).status, 0);
    const listA = JSON.parse((await runAsync(projectA, ['inbox', 'list', '--json'], noEnv)).stdout);
    const listB = JSON.parse((await runAsync(projectB, ['inbox', 'list', '--json'], noEnv)).stdout);
    assert.deepEqual(listA.tickets.map((row) => row.id), [701]);
    assert.deepEqual(listB.tickets.map((row) => row.id), [702]);
    assert.equal(listA.tracker.boardId, 2);
    assert.deepEqual(readyCalls().slice(-2).map((call) => new URLSearchParams(call.query).get('board_id')), ['2', '3'], 'each project asks the tracker for its own board only');

    // Pulling a ticket from another board is refused before the claim; nothing is created.
    const claimsBefore = tracker.calls.filter((call) => call.path.endsWith('/claim')).length;
    const wrong = await runAsync(projectA, ['inbox', 'pull', '702', '--json'], noEnv);
    assert.notEqual(wrong.status, 0);
    assert.equal(JSON.parse(wrong.stdout).error.code, 'TRACKER_BOARD_MISMATCH');
    assert.equal(tracker.calls.filter((call) => call.path.endsWith('/claim')).length, claimsBefore);
    assert.equal(await workCount(projectA), 0);
    assert.equal(tracker.tasks.get(702).claim, null);

    // The right board still pulls, with the saved token (no reconnect after mapping).
    const right = await runAsync(projectB, ['inbox', 'pull', '702', '--json'], noEnv);
    assert.equal(right.status, 0, right.stderr);
    assert.equal(JSON.parse(right.stdout).pulled.claimed, true);
    const connection = JSON.parse((await runAsync(projectB, ['tracker', 'connection', '--json'], noEnv)).stdout);
    assert.equal(connection.boardId, 3);
    assert.ok(!JSON.stringify(connection).includes(TOKEN));
  } finally {
    await tracker.close();
  }
});

// PF-0215: the list says when the tracker holds more approved tickets than it shows, and
// linked work is found with one pass over the work items.
test('inbox list reports more waiting tickets and still names linked work', async () => {
  const tracker = await fakeTracker();
  try {
    const root = await freshProject();
    await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: true });
    for (const id of [801, 802, 803]) tracker.tasks.set(id, ticket(id));
    const short = JSON.parse((await runAsync(root, ['inbox', 'list', '--json', '--limit', '2'])).stdout);
    assert.deepEqual(short.tickets.map((row) => row.id), [801, 802]);
    assert.equal(short.more, true);
    const ready = tracker.calls.filter((call) => call.path === '/api/engineering/ready').at(-1);
    assert.equal(new URLSearchParams(ready.query).get('limit'), '3', 'one more than shown is asked for');
    const text = await runAsync(root, ['inbox', 'list', '--limit', '2']);
    assert.match(text.stdout, /More approved tickets are waiting/);
    const all = JSON.parse((await runAsync(root, ['inbox', 'list', '--json'])).stdout);
    assert.equal(all.more, false);
    assert.equal(all.tickets.length, 3);

    // Linked work still shows on the ticket it belongs to (write-back off keeps it listed).
    await configure(root, { baseUrl: tracker.base, boardId: 2, writeBack: false });
    const pull = await runAsync(root, ['inbox', 'pull', '802', '--json']);
    assert.equal(pull.status, 0, pull.stderr);
    const workId = JSON.parse(pull.stdout).pulled.work;
    const linked = JSON.parse((await runAsync(root, ['inbox', 'list', '--json'])).stdout);
    assert.deepEqual(linked.tickets.map((row) => [row.id, row.linkedWork.map((entry) => entry.id)]), [[801, []], [802, [workId]], [803, []]]);
  } finally {
    await tracker.close();
  }
});

// PF-0218: a project with several ticket sources lists them side by side, pulls by source,
// records the source on the link, and writes back through that source.
test('several sources: listed side by side, a failing one never hides the others, pulls name their source', async () => {
  const { connectionForLink } = await import('../src/tracker/connections.js');
  const tracker = await fakeTracker();
  const onBoard = (id, board) => ticket(id, { key: `${board}-${id}`, board: { id: board, name: `Board ${board}` } });
  try {
    tracker.tasks.set(901, onBoard(901, 2));
    tracker.tasks.set(902, onBoard(902, 3));
    const root = await freshProject();
    const file = path.join(workspacePath(root), 'config.yaml');
    const config = await readYaml(file);
    config.requirements = {
      providers: { 'tracker-api': { baseUrl: tracker.base, name: 'Payments', boardId: 2, writeBack: true } },
      sources: [{ id: 'mobile', provider: 'tracker-api', baseUrl: tracker.base, name: 'Mobile', scope: { boardId: 3 }, readiness: { kind: 'enforced' }, writeBack: true }]
    };
    await writeYaml(file, config);

    const list = JSON.parse((await runAsync(root, ['inbox', 'list', '--json'])).stdout);
    assert.deepEqual(list.tickets.map((row) => [row.source, row.id]), [['tracker-api', 901], ['mobile', 902]]);
    assert.deepEqual(list.sources.map((source) => [source.id, source.state, source.count, source.error]), [['tracker-api', 'ready', 1, null], ['mobile', 'ready', 1, null]]);
    assert.ok(!JSON.stringify(list).includes(TOKEN));
    const one = JSON.parse((await runAsync(root, ['inbox', 'list', '--json', '--source', 'mobile'])).stdout);
    assert.deepEqual(one.tickets.map((row) => row.id), [902]);

    const unnamed = await runAsync(root, ['inbox', 'pull', '902', '--json']);
    assert.equal(JSON.parse(unnamed.stdout).error.code, 'TRACKER_SOURCE_REQUIRED');
    const wrongBoard = await runAsync(root, ['inbox', 'pull', '901', '--source', 'mobile', '--json']);
    assert.equal(JSON.parse(wrongBoard.stdout).error.code, 'TRACKER_BOARD_MISMATCH');
    const pull = await runAsync(root, ['inbox', 'pull', '902', '--source', 'mobile', '--json']);
    assert.equal(pull.status, 0, pull.stderr);
    const workId = JSON.parse(pull.stdout).pulled.work;
    const link = await trackerLink(root, workId);
    assert.equal(link.schemaVersion, 1, 'links stay readable by older versions');
    assert.deepEqual(link.source, { id: 'mobile', provider: 'tracker-api' });
    assert.equal(link.ticket.externalId, '902');
    const comment = await runAsync(root, ['tracker', 'comment', workId, '--body', 'Started on the fix.']);
    assert.equal(comment.status, 0, comment.stderr);
    assert.equal(tracker.tasks.get(902).comments.at(-1).body, 'Started on the fix.');

    // A source the token cannot read is reported beside the others; the list still succeeds.
    config.requirements.sources.push({ id: 'archive', provider: 'tracker-api', baseUrl: tracker.base, scope: { boardId: 99 }, readiness: { kind: 'enforced' } });
    await writeYaml(file, config);
    const partial = await runAsync(root, ['inbox', 'list', '--json']);
    assert.equal(partial.status, 0, partial.stderr);
    const parsed = JSON.parse(partial.stdout);
    assert.deepEqual(parsed.tickets.map((row) => row.id), [901]);
    assert.equal(parsed.sources.find((source) => source.id === 'archive').error.code, 'not_found');

    // An older link (no source id) still finds its connection by the tracker's origin.
    const connections = [{ id: 'tracker-api', provider: 'tracker-api', origin: tracker.base }, { id: 'mobile', provider: 'tracker-api', origin: 'https://other.example.com' }];
    assert.equal(connectionForLink(connections, { provider: 'tracker-api', tracker: { origin: tracker.base } })?.id, 'tracker-api');
    assert.equal(connectionForLink(connections, { source: { id: 'mobile' }, tracker: { origin: tracker.base } }), null, 'a source that moved to another tracker is not written to');
  } finally {
    await tracker.close();
  }
});
