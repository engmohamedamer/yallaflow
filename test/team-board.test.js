// PF-0242: the team board. Groups (labels) on work items, who created an item and the ticket
// it was pulled from in the snapshot, and the console's person filter, group filter, archive
// rule and ticket tag (run from app.js in a VM, as the other console tests do).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { readYaml, writeYaml } from '../src/core/yaml.js';
import { initWorkspace, workspacePath } from '../src/core/workspace.js';
import { applyLabelChange, labelsFrom, MAX_LABELS } from '../src/core/labels.js';
import { actionArgs } from '../src/console/actions.js';
import { newTrackerLink, saveTrackerLink } from '../src/tracker/ledger.js';
import { loadSchema, validate } from '../test-support/schema.js';
import { createdWork, driveChangeToDone, freshProject, routedBoundedChange, run } from '../test-support/optional.js';

const SNAPSHOT = loadSchema('snapshot-1.schema.json');
const snapshot = (root) => JSON.parse(run(root, ['snapshot', '--json']).stdout);
const metaOf = (root, id) => readYaml(path.join(workspacePath(root), 'work', id, 'meta.yaml'));

test('AC-005: work label adds and removes groups, validates names, and logs the change', async () => {
  const root = await freshProject();
  const id = createdWork(run(root, ['start', 'Attendance report']).stdout);
  assert.match(run(root, ['work', 'label', id]).stdout, /is in no group/);
  assert.match(run(root, ['work', 'label', id, '--add', 'التحضير', '--add', '  QA   round 1 ']).stdout, /groups: التحضير, QA round 1/);
  assert.deepEqual((await metaOf(root, id)).labels, ['التحضير', 'QA round 1']);
  assert.match(run(root, ['work', 'label', id, '--add', 'qa ROUND 1']).stdout, /nothing changed/, 'the same name in another case is the same group');
  run(root, ['work', 'label', id, '--remove', 'qa round 1']);
  assert.deepEqual((await metaOf(root, id)).labels, ['التحضير']);
  for (const bad of ['a,b', '', 'x'.repeat(41)]) assert.notEqual(run(root, ['work', 'label', id, `--add=${bad}`], { ok: false }).status, 0, `refused: ${bad.slice(0, 5)}`);
  assert.match(run(root, ['work', 'label', id, '--remove', 'nope'], { ok: false }).stderr, /Not in this work item's groups/);
  assert.deepEqual((await metaOf(root, id)).labels, ['التحضير'], 'a refused change writes nothing');
  run(root, ['work', 'label', id, '--remove', 'التحضير']);
  assert.equal('labels' in (await metaOf(root, id)), false, 'no empty list is left behind');
  const log = await readFile(path.join(workspacePath(root), 'work', id, 'progress.md'), 'utf8');
  assert.match(log, /Groups: added التحضير, QA round 1/);
  assert.match(log, /Groups: removed التحضير/);
  assert.match(run(root, ['doctor']).stdout, /Workspace healthy/);
});

test('AC-005: a group can be set on DONE and on held work, and never moves the stage', async () => {
  const root = await freshProject();
  const done = routedBoundedChange(root);
  driveChangeToDone(root, done);
  run(root, ['work', 'label', done, '--add', 'Release 7']);
  assert.equal((await metaOf(root, done)).status, 'DONE');
  const held = routedBoundedChange(root, 'Another change');
  run(root, ['work', 'hold', held, '--reason', 'waiting', '--accept-minimum-version', '1.4.0']);
  run(root, ['work', 'label', held, '--add', 'Release 7']);
  const byId = Object.fromEntries(snapshot(root).items.map((item) => [item.id, item]));
  assert.deepEqual([byId[done].labels, byId[done].state, byId[held].labels, byId[held].state], [['Release 7'], 'done', ['Release 7'], 'held']);
});

test('labels: the limit, and untrusted ticket labels are cleaned, never an error', () => {
  const full = Array.from({ length: MAX_LABELS }, (_, i) => `g${i}`);
  assert.throws(() => applyLabelChange(full, { add: ['one more'] }), /at most 10/);
  assert.deepEqual(applyLabelChange(full, { add: ['new'], remove: ['G0'] }).at(-1), 'new');
  assert.deepEqual(labelsFrom(['Bug', ' bug ', '', 'a,b', 7, { name: 'UI' }, 'x'.repeat(50), 'line\nbreak']), ['Bug', 'UI', 'line break']);
  assert.deepEqual(labelsFrom('Bug'), []);
});

test('AC-001, AC-004: the snapshot reports groups, the creator in a Shared Project, and the linked ticket', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yallaflow-team-'));
  const git = (args) => spawnSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd: root, encoding: 'utf8' });
  git(['init', '-q', '-b', 'main']);
  git(['config', 'user.name', 'Mona Dev']);
  git(['config', 'user.email', 'Mona@Example.invalid']);
  await initWorkspace(root, 'Team', 'greenfield', 'adaptive');
  git(['add', '-A']);
  git(['commit', '-qm', 'workspace']);
  const solo = createdWork(run(root, ['start', 'Before sharing']).stdout);
  assert.deepEqual([snapshot(root).items[0].owner, snapshot(root).items[0].ticket, snapshot(root).items[0].labels], [null, null, []], 'a single-user project reports no owner');
  run(root, ['shared', 'enable', '--integration-branch', 'main']);
  const mine = createdWork(run(root, ['start', 'My task']).stdout);
  const theirs = createdWork(run(root, ['start', 'A teammate task']).stdout);
  const sameEmail = createdWork(run(root, ['start', 'Mine from my other machine']).stdout);
  const memory = (id) => path.join(workspacePath(root), 'work', id, 'memory.yaml');
  // Fixtures for records that came through Git from other checkouts.
  const other = await readYaml(memory(theirs));
  await writeYaml(memory(theirs), { ...other, createdBy: { ...other.createdBy, cloneTag: 'ZZZZZZZZZZ', actor: { name: 'Omar Dev', email: 'omar@example.invalid' } } });
  const laptop = await readYaml(memory(sameEmail));
  await writeYaml(memory(sameEmail), { ...laptop, createdBy: { ...laptop.createdBy, cloneTag: 'YYYYYYYYYY', actor: { name: 'Mona Dev', email: 'mona@example.invalid' } } });
  await saveTrackerLink(root, mine, newTrackerLink({ settings: { provider: 'tracker-api', name: 'Tasks', origin: 'https://tasks.example.com', writeBack: true }, ticket: { id: 420, key: '2-420', url: 'https://tasks.example.com/boards/2?task=420', title: 'T' }, claim: null, workId: mine }));
  run(root, ['work', 'label', mine, '--add', 'Attendance']);

  const snap = snapshot(root);
  assert.deepEqual(validate(SNAPSHOT, snap), []);
  const byId = Object.fromEntries(snap.items.map((item) => [item.id, item]));
  assert.deepEqual(byId[mine].owner, { name: 'Mona Dev', key: 'mona dev', mine: true });
  assert.deepEqual(byId[theirs].owner, { name: 'Omar Dev', key: 'omar dev', mine: false });
  assert.equal(byId[sameEmail].owner.mine, true, 'the same Git email on another checkout is still mine');
  assert.equal(byId[solo].owner, null, 'work created before sharing has no recorded creator');
  assert.deepEqual(byId[mine].ticket, { id: 420, key: '2-420', url: 'https://tasks.example.com/boards/2?task=420', tracker: 'Tasks' });
  assert.deepEqual(byId[mine].labels, ['Attendance']);
  assert.doesNotMatch(JSON.stringify(snap), /example\.invalid/i, 'an email never reaches the snapshot');
});

test('AC-006: the console label action runs work label with one value per name, and refuses junk', () => {
  assert.deepEqual(actionArgs('label', 'PF-0001', { add: ['Attendance', '--force'], remove: ['Old'] }), ['work', 'label', 'PF-0001', '--add=Attendance', '--add=--force', '--remove=Old']);
  assert.throws(() => actionArgs('label', 'PF-0001', {}), /Name a group/);
  assert.throws(() => actionArgs('label', 'PF-0001', { add: 'Attendance' }), /short list/);
  assert.throws(() => actionArgs('label', 'PF-0001', { add: [7] }), /required/);
});

// ----- the console's own rules, from app.js -----
const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../resources/console/app.css', import.meta.url), 'utf8');
const cut = (from, to) => { const a = app.indexOf(from); const b = app.indexOf(to, a); assert.ok(a >= 0 && b > a, `${from} … ${to}`); return app.slice(a, b); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function board() {
  const context = vm.createContext({ A: (_ar, en) => en, esc, Date, Map, String, Boolean });
  vm.runInContext(`${cut('  // ---------- PF-0242: the team board', '  // ---------- PF-0242 end')}\n${cut('  function groupChange(', '  function openGroups(')}\nthis.fx = { ARCHIVE_DAYS, people, groupsOf, whoNow, groupNow, whoOk, groupOk, isArchived, searchText, ticketTag, groupTags, groupChange };`, context);
  return context.fx;
}
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const ITEMS = [
  { id: 'PF-A-0001', title: 'Check-in screen', state: 'active', labels: ['Attendance'], owner: { name: 'Mona Dev', key: 'mona dev', mine: true }, ticket: { id: 420, key: '2-420', url: 'https://tasks.example.com/boards/2?task=420', tracker: 'Tasks' } },
  { id: 'PF-B-0001', title: 'Check-out report', state: 'new', labels: ['attendance', 'Reports'], owner: { name: 'Omar Dev', key: 'omar dev', mine: false }, ticket: null },
  { id: 'PF-B-0002', title: 'Login fix', state: 'done', labels: [], owner: { name: 'Omar Dev', key: 'omar dev', mine: false }, ticket: null, lastActivityAt: daysAgo(9) },
  { id: 'PF-0003', title: 'Old solo item', state: 'done', labels: [], owner: null, ticket: null, lastActivityAt: daysAgo(2) }
];

test('AC-002: Everyone, Mine or one teammate; a stored choice that no longer exists reads as everyone', () => {
  const fx = board();
  const ids = (who) => ITEMS.filter((it) => fx.whoOk(it, who)).map((it) => it.id);
  assert.deepEqual(JSON.parse(JSON.stringify(fx.people(ITEMS))), [{ key: 'mona dev', name: 'Mona Dev' }, { key: 'omar dev', name: 'Omar Dev' }]);
  assert.equal(ids('all').length, 4);
  assert.deepEqual(ids('mine'), ['PF-A-0001']);
  assert.deepEqual(ids('omar dev'), ['PF-B-0001', 'PF-B-0002']);
  assert.equal(fx.whoNow(ITEMS, 'someone who left'), 'all');
  assert.equal(fx.whoNow(ITEMS, 'omar dev'), 'omar dev');
  assert.equal(fx.whoNow(ITEMS.filter((it) => !it.owner), 'mine'), 'all', 'no recorded creators: nothing to filter by');
  const bar = cut('  function teamFilters(', '  const vis = ');
  assert.match(bar, /ppl\.length \? `<select[^`]*data-fwho/, 'the person select is absent when no item has an owner');
  assert.match(app, /store\.set\(`wsWho:\$\{pid\}`/, 'remembered per project');
  assert.match(cut('  function wsToolbar(', '  function wsSummary('), /teamFilters\('wst-type'\)/);
  assert.match(cut('  function filterBar(', '  const cardPlace'), /teamFilters\(\)/);
  assert.match(cut('  const vis = ', '\n'), /whoOk\(it, wsWho\(\)\) && groupOk\(it, wsGroup\(\)\)/, 'board, list and counts share one filter');
});

test('AC-003: finished or closed work idle for 7 days is archived; open work never is', () => {
  const fx = board();
  assert.equal(fx.ARCHIVE_DAYS, 7);
  assert.equal(fx.isArchived({ state: 'done', lastActivityAt: daysAgo(8) }), true);
  assert.equal(fx.isArchived({ state: 'closed', updatedAt: daysAgo(30) }), true);
  assert.equal(fx.isArchived({ state: 'done', lastActivityAt: daysAgo(6) }), false);
  assert.equal(fx.isArchived({ state: 'active', lastActivityAt: daysAgo(90) }), false);
  assert.equal(fx.isArchived({ state: 'done' }), false, 'no recorded time: never hidden on a guess');
  assert.match(cut('  function stationBoard(', '  function wsNext('), /boardItems\(\)\.filter\(vis\)\.filter\(onBoard\)/);
  assert.match(cut('  function wsToolbar(', '  function wsSummary('), /archivedCount\(\) \? `<button[^`]*role="switch"[^`]*data-ws-arch/, 'the switch shows only when something is archived');
  assert.doesNotMatch(cut('  function viewLines() {', '\n  }\n'), /onBoard|isArchived/, 'the Work index keeps listing everything');
});

test('AC-004: the ticket number is a link only for a web address, and search finds it', () => {
  const fx = board();
  const tag = fx.ticketTag(ITEMS[0]);
  assert.match(tag, /^<a class="ptix" href="https:\/\/tasks\.example\.com\/boards\/2\?task=420" target="_blank" rel="noopener noreferrer"/);
  assert.match(tag, />#420</);
  assert.match(fx.ticketTag({ ticket: { id: 7, key: '7', url: 'javascript:alert(1)', tracker: null } }), /^<span class="ptix"/, 'never a link for another scheme');
  assert.equal(fx.ticketTag(ITEMS[1]), '');
  assert.ok(fx.searchText(ITEMS[0]).includes('#420') && fx.searchText(ITEMS[0]).includes('2-420') && fx.searchText(ITEMS[0]).includes('attendance'));
  const card = cut('  function pchip(', '  // PF-0191: the strips');
  assert.match(card, /<\/a>\$\{ticketTag\(it\)\}/, 'outside the card link: a link is never nested in a link');
  assert.match(css, /\.ptix \{[^}]*position: absolute/);
});

test('AC-006: groups filter the board, cards show them, and the dialog computes one change', () => {
  const fx = board();
  const ids = (group) => ITEMS.filter((it) => fx.groupOk(it, group)).map((it) => it.id);
  assert.deepEqual(JSON.parse(JSON.stringify(fx.groupsOf(ITEMS))), [{ key: 'attendance', name: 'Attendance', n: 2 }, { key: 'reports', name: 'Reports', n: 1 }]);
  assert.deepEqual(ids('attendance'), ['PF-A-0001', 'PF-B-0001']);
  assert.deepEqual(ids('none'), ['PF-B-0002', 'PF-0003']);
  assert.equal(fx.groupNow(ITEMS, 'removed group'), 'all');
  assert.equal(fx.groupTags({ labels: ['<b>x</b>'] }), '<span class="bdg grp" dir="auto">&lt;b&gt;x&lt;/b&gt;</span>');
  assert.deepEqual(JSON.parse(JSON.stringify(fx.groupChange(['Attendance', 'Old'], ['Attendance'], ' reports ، QA,attendance'))), { add: ['reports', 'QA'], remove: ['Old'] });
  assert.match(cut('  function pchip(', '  // PF-0191: the strips'), /groupTags\(it\)/);
  assert.match(cut('  const groupsButton', '  function groupChange('), /readOnly \? '' :/, 'no edit control in the read-only console');
  assert.match(cut('  async function submitGroups(', '  // One dialog for every action'), /actions\/label/);
});

// ----- PF-0245: my tickets first, and audio attachments -----
test('PF-0245 AC-002: the Ticket Hub opens on my tickets only when the tracker says whose they are', () => {
  const context = vm.createContext({});
  vm.runInContext(`${cut('  const thWho = ', '  function thRow(')}\nthis.fx = { thWho, thMine };`, context);
  const { thWho, thMine } = context.fx;
  const list = [{ id: 1, assignedToMe: true }, { id: 2, assignedToMe: false }, { id: 3, assignedToMe: null }];
  assert.equal(thWho(list, 'mine'), 'mine');
  assert.equal(thWho(list, 'all'), 'all');
  assert.equal(thWho(list, 'junk'), 'mine', 'my tickets are the default');
  assert.equal(thWho([{ id: 3, assignedToMe: null }], 'mine'), null, 'an older tracker: no switch, every ticket');
  assert.deepEqual(thMine(list, 'mine').map((tk) => tk.id), [1]);
  assert.equal(thMine(list, null).length, 3);
  const tab = cut('  function thTicketsTab() {', '  function thConfigure() {');
  assert.match(tab, /store\.get\(`thWho:\$\{pid\}`, 'mine'\)/);
  assert.match(tab, /data-th-who="mine"[\s\S]*data-th-who="all"/);
  assert.match(tab, /data-tickets-none-mine/);
  assert.match(cut('  function thAssignee(', '  function thRow('), /tk\.assignedToMe\)[^;]*Assigned to you[\s\S]*tk\.assignee/);
});

test('PF-0245 AC-004: the console serves audio originals, the page may play them, and the drawer has a player', async () => {
  const { startConsoleServer } = await import('../src/console/server.js');
  const { writeFile } = await import('node:fs/promises');
  const root = await freshProject();
  const id = createdWork(run(root, ['start', 'Voice note ticket']).stdout);
  const voice = path.join(root, 'voice.ogg');
  await writeFile(voice, Buffer.from('OggS-not-really-audio'));
  await writeFile(path.join(root, 'tool.exe'), Buffer.from('MZ'));
  run(root, ['intake', 'add', id, voice, path.join(root, 'tool.exe')]);
  const sources = JSON.parse(run(root, ['work', 'show', id, '--json']).stdout).sources;
  const server = await startConsoleServer({ roots: [root], port: 0, trackerAutoSync: false });
  try {
    const auth = { Authorization: `Bearer ${server.token}` };
    const pid = (await (await fetch(`${server.url}api/projects`, { headers: auth })).json()).projects[0].id;
    const original = (name) => fetch(`${server.url}api/p/${pid}/sources/${sources.find((source) => source.name === name).id}/original`, { headers: auth });
    const audio = await original('voice.ogg');
    assert.equal(audio.status, 200);
    assert.equal(audio.headers.get('content-type'), 'audio/ogg');
    assert.equal(Buffer.from(await audio.arrayBuffer()).toString(), 'OggS-not-really-audio');
    assert.equal((await original('tool.exe')).status, 415, 'other binaries still have no preview');
    const page = await fetch(server.url, { headers: auth });
    assert.match(page.headers.get('content-security-policy'), /media-src blob:/);
  } finally {
    await server.close();
  }
  assert.match(cut('  async function openFile(', '  function openArtifact('), /blob\.type\.startsWith\('audio\/'\)\) pv\.innerHTML = `<audio class="pv-audio" controls/);
});

// ----- PF-0246: the ticket on the work item's Ticket tab -----
test('PF-0246: console tracker actions travel as single values, and junk is refused before the CLI', async () => {
  const { trackerAction } = await import('../src/console/inbox.js');
  const calls = [];
  const runner = { write: async (_root, args) => { calls.push(args); return { status: 0, stdout: 'ok\n', stderr: '' }; } };
  await trackerAction('/r', 'PF-0001', 'comment', { body: '  --force is not an option here  ' }, runner);
  await trackerAction('/r', 'PF-0001', 'move', { column: '31' }, runner);
  await trackerAction('/r', 'PF-0001', 'refresh', {}, runner);
  await trackerAction('/r', 'PF-0001', 'link', { ticket: 430, source: 'tasks' }, runner);
  assert.deepEqual(calls, [['tracker', 'comment', 'PF-0001', '--body=--force is not an option here'], ['tracker', 'move', 'PF-0001', '--column=31'], ['tracker', 'refresh', 'PF-0001'], ['tracker', 'link', 'PF-0001', '430', '--source=tasks']]);
  await assert.rejects(trackerAction('/r', 'PF-0001', 'comment', { body: ' ' }, runner), /Write the comment/);
  await assert.rejects(trackerAction('/r', 'PF-0001', 'move', { column: 'QA; rm' }, runner), /Choose the column/);
  await assert.rejects(trackerAction('/r', 'PF-0001', 'link', { ticket: '430 --json' }, runner), /by its number/);
  await assert.rejects(trackerAction('/r', 'PF-0001', 'link', { ticket: 430, source: '--x' }, runner), /source by its id/);
  assert.equal(calls.length, 4);
});

test('PF-0246: the Ticket tab splits comments, explains a failed update, and offers only allowed columns', () => {
  const state = { tkLive: null };
  const context = vm.createContext({ A: (_ar, en) => en, esc, Date, String, Number, pid: 'p1', readOnly: false, ago: () => 'now', why: (e) => e.message, document: { querySelector: () => null }, window: {} });
  vm.runInContext(`${cut('  // ---------- PF-0246: the ticket itself', '  function openTicketComment(')}\nthis.fx = { tkShown, tkFix, tkFailure, tkLivePanel, set: (v) => { tkLive = v; } };`, context);
  const fx = context.fx;
  const comments = [{ by: 'Owner', origin: 'system', body: 'Approved' }, { by: 'Dev', origin: 'yallaflow', body: 'Picked up' }, { by: 'Omar', origin: 'person', body: '<b>Keep the export</b>' }];
  assert.deepEqual([fx.tkShown(comments, 'all').length, fx.tkShown(comments, 'people').map((c) => c.by).join(), fx.tkShown(comments, 'auto').length], [3, 'Omar', 2]);

  const failed = { events: [{ type: 'comment', ok: true }, { type: 'transition', state: 'in_review', ok: false, code: 'no_column_for_state', error: 'The tracker board has no column for that state.' }] };
  const note = fx.tkFailure(failed, 'PF-0001', true);
  assert.match(note, /did not complete: moving the ticket/);
  assert.match(note, /board owner or admin gives a column that role/);
  assert.match(note, /data-tracker-sync="PF-0001"[^>]*>Try again/);
  assert.doesNotMatch(fx.tkFailure(failed, 'PF-0001', false), /data-tracker-sync/, 'no retry when this console cannot write');
  assert.equal(fx.tkFailure({ events: [{ type: 'comment', ok: true }] }, 'PF-0001', true), '');
  assert.match(fx.tkFix({ code: 'TRACKER_TOKEN_MISSING' }), /Ticket Hub → Sources/);
  assert.equal(fx.tkFix({ code: 'something_else' }), '');

  const it = { id: 'PF-0001' };
  assert.match(fx.tkLivePanel(it, {}, true), /data-tk-load="PF-0001"[^>]*>Read the ticket/, 'nothing is read until asked');
  fx.set({ pid: 'p1', id: 'PF-0001', loading: false, data: { ticket: { column: 'In Progress', columnId: 29, assignee: 'Mona', heldHere: true }, comments, attachments: [{ name: 'a.png', imported: true }, { name: 'b.ogg', imported: false }], columns: [{ id: 28, name: 'Ready', role: 'ready' }, { id: 29, name: 'In Progress', role: 'in_progress' }, { id: 31, name: 'QA', role: null }] } });
  const panel = fx.tkLivePanel(it, {}, true);
  assert.match(panel, /All <span class="muted">3<[\s\S]*People <span class="muted">1<[\s\S]*Automatic <span class="muted">2</);
  assert.match(panel, /&lt;b&gt;Keep the export&lt;\/b&gt;/, 'ticket text is escaped');
  assert.match(panel, /1 not in this work item yet/);
  assert.match(panel, /<option value="31">QA<\/option>/);
  assert.doesNotMatch(panel, /<option value="28">|<option value="29">/, 'neither Ready nor the column it is already in');
  assert.match(panel, /data-tk-comment="PF-0001"/);
  const readOnlyish = fx.tkLivePanel(it, {}, false);
  assert.doesNotMatch(readOnlyish, /data-tk-comment=|data-tk-move=/, 'no writes without write-back and a held ticket');
  fx.set({ pid: 'p1', id: 'PF-0001', loading: false, data: { ticket: { column: 'In Progress', columnId: 29, heldHere: true }, comments: [], attachments: [], columns: null } });
  assert.match(fx.tkLivePanel(it, {}, true), /needs the task system update/);
  assert.match(cut('  const linkButton = ', '  // ---------- PF-0246 end'), /readOnly \|\| it\.ticket \|\|/, 'link is offered only to work without a ticket');
  assert.match(css, /\.tk-body \{[^}]*white-space: pre-wrap/);
});

// ----- PF-0247: the Ticket Hub's linked list starts with open work -----
test('PF-0247: finished work is hidden from the linked list until asked for, and nothing is removed', () => {
  const context = vm.createContext({});
  vm.runInContext(`${cut('  function thLinkedView(', '  // PF-0245: null when')}\nthis.fx = { thLinkedView };`, context);
  const items = [
    { workId: 'A', open: true, held: true, writeBack: true, lastSync: null },
    { workId: 'B', open: false, held: true, writeBack: true, lastSync: null },
    { workId: 'C', open: false, held: true, writeBack: true, lastSync: { stage: 'DONE' } },
    { workId: 'D', open: false, held: false, writeBack: true, lastSync: null }
  ];
  const hidden = context.fx.thLinkedView(items, false);
  assert.deepEqual([hidden.shown.map((it) => it.workId).join(), hidden.finished, hidden.owed], ['A', 3, 1]);
  assert.equal(context.fx.thLinkedView(items, true).shown.length, 4);
  assert.equal(items.length, 4, 'the records themselves are untouched');
  const tab = cut('  function thTicketsTab() {', '  function thConfigure() {');
  assert.match(tab, /finished \? `<p class="small th-done-sw"><button[^`]*role="switch"[^`]*data-th-done/, 'the switch shows only when something is finished');
  assert.match(tab, /No tickets are linked to open work right now/);
});

// ----- PF-0248: the waiting-ticket card, its preview, and the outcome of finished work -----
test('PF-0248 AC-001/AC-003: a waiting ticket is a card with Preview beside Pull; an older tracker gets a note', () => {
  const context = vm.createContext({ A: (_ar, en) => en, L: (o) => o.en, esc, REQ_TYPE: { bug: { en: 'Bug' } }, readOnly: false, ticketBusy: null, wcode: (id) => id, httpLink: (u) => u, srcName: () => 'Tasks', thLogo: () => '', thProv: () => '<i>approved</i>', ago: () => '1 d ago', tkNo: (id) => (/^\d+$/.test(String(id)) ? `#${id}` : String(id)) });
  vm.runInContext(`${cut('  const thInitials = ', '  // The ticket in full, read from the task system')}\nthis.fx = { thRow, thInitials };`, context);
  const { thRow, thInitials } = context.fx;
  assert.equal(thInitials('Mohamed Alaa'), 'MA');
  assert.equal(thInitials('منة الله عماد'), 'ما');
  const mine = thRow({ id: 603, source: 'tracker-api', title: 'test <2>', priority: 'medium', requestType: 'bug', assignee: 'Mohamed Alaa', assignedToMe: true, createdBy: 'Super Admin', labels: ['Prep'], url: 'https://t/x' }, []);
  assert.match(mine, /class="card th-row tkc mine"/);
  assert.match(mine, /#603<\/span> <b class="ti" dir="auto">test &lt;2&gt;<\/b>/);
  assert.match(mine, /data-ticket-preview="603"[\s\S]*data-ticket-pull="603"/, 'Preview comes before Pull');
  assert.match(mine, /Medium[\s\S]*Bug[\s\S]*Prep[\s\S]*Assigned to you[\s\S]*approved[\s\S]*Filed by/);
  // PF-0243: a Jira issue shows its key, without the number sign.
  assert.match(thRow({ id: 'VULT-7', source: 'jira', title: 'j' }, [{ id: 'jira', provider: 'jira' }]), /<span class="k ltr">VULT-7<\/span>[\s\S]*data-ticket-pull="VULT-7"/);
  const other = thRow({ id: 602, title: 't', assignee: 'Super Admin', assignedToMe: false }, []);
  assert.match(other, /class="card th-row tkc "[\s\S]*Assignee <bdi>Super Admin<\/bdi>/);
  assert.match(thRow({ id: 1, title: 't', assignee: null, assignedToMe: null }, []), /Unassigned/);
  context.readOnly = true;
  const ro = thRow({ id: 1, title: 't' }, []);
  assert.match(ro, /data-ticket-preview/);
  assert.doesNotMatch(ro, /data-ticket-pull/, 'the read-only console previews but never pulls');
  const tab = cut('  function thTicketsTab() {', '  function thConfigure() {');
  assert.match(tab, /const whoNote = !who && bySource\.length \?[^;]*data-th-who-unknown/);
  const dialog = cut('  function paintTicketPreview() {', '  async function openTicketPreview(');
  assert.match(dialog, /readOnly \|\| !t \|\| taken/, 'no Pull in the preview for a taken ticket or a read-only console');
  assert.match(cut('  async function openTicketPreview(', '  function thLinkedState('), /\/inbox\/ticket\//);
});

test('PF-0248 AC-004: finished work opens on its outcome, in full and as points', () => {
  const context = vm.createContext({ A: (_ar, en) => en, L: (o) => o.en, esc, iso: esc, ago: () => '5 min ago', ST: [{ name: { en: 'Understand' } }], stIndex: () => 0, richText: (t) => `<rt>${esc(t)}</rt>`, tkNo: (id) => (/^\d+$/.test(String(id)) ? `#${id}` : String(id)) });
  vm.runInContext(`${cut('  const THE_WORK = [', '  const KN_STATUS = {')}\nthis.fx = { asPoints, resultSteps, resultTicket, resultPanel };`, context);
  const { asPoints, resultSteps, resultTicket, resultPanel } = context.fx;
  assert.equal(asPoints('One sentence only.'), 'One sentence only.');
  assert.equal(asPoints('Stack read from composer.json. PNG is valid. الصورة سليمة.'), '- Stack read from composer.json.\n- PNG is valid.\n- الصورة سليمة.');
  assert.equal(asPoints('a\nb. C'), 'a\nb. C', 'text with its own lines is left as written');
  const long = `Found the cause. ${'x'.repeat(400)} The end.`;
  const d = {
    checkpoints: [
      { skill: 'context-discovery', station: 'understand', status: 'completed', completedAt: '2026-12-29T13:35:00Z', summary: 'Read the ticket.' },
      { skill: 'systematic-debugging', station: 'build', status: 'completed', completedAt: '2026-12-29T13:36:00Z', summary: long },
      { skill: 'verification', station: 'verify', status: 'completed', completedAt: '2026-12-29T13:37:00Z', summary: 'V-002 passes.' },
      { skill: 'code-review', station: 'verify', status: 'pending', summary: null }
    ],
    verification: [{ id: 'V-001', success: false, command: 'x' }, { id: 'V-002', success: true, command: 'node check.js' }],
    criteria: [], knowledge: { candidates: [{ id: 'K-001', status: 'staged', summary: 'PHP ^8.2' }, { id: 'K-002', status: 'rejected', summary: 'no' }] },
    tracker: { ticket: { id: 602 }, writeBack: true, lastSync: null, events: [{ type: 'comment', detail: 'sync', ok: true }, { type: 'transition', ok: false, error: 'The tracker board has no column for that state.' }] }
  };
  const steps = resultSteps(d);
  assert.deepEqual([steps.main.map((c) => c.skill), steps.rest.map((c) => c.skill)], [['systematic-debugging'], ['context-discovery', 'verification']]);
  const html = resultPanel({ id: 'PF-1', title: 'Identify the stack', state: 'done' }, d);
  assert.match(html, /The work is finished and verified/);
  assert.match(html, /What was asked[\s\S]*Identify the stack[\s\S]*The outcome[\s\S]*Analysis and findings/);
  assert.ok(html.includes('x'.repeat(400)), 'the summary is shown in full, never cut');
  assert.match(html, /<b>1<\/b><span>check passed[\s\S]*1 failed attempt/);
  assert.match(html, /<b>1<\/b><span>fact saved to project memory/);
  assert.match(html, /PHP \^8\.2/);
  assert.doesNotMatch(html, />no</);
  assert.match(html, /The outcome comment reached ticket[\s\S]*#602[\s\S]*moving it did not complete[\s\S]*no column for that state/);
  assert.match(html, /The steps in detail[\s\S]*What was read and understood[\s\S]*Verification/);
  assert.equal(resultTicket({}), null);
  assert.equal(resultTicket({ tracker: { ticket: { id: 5 }, writeBack: true, lastSync: { at: 'x', stage: 'DONE' }, events: [{ type: 'transition', ok: true }] } }).tone, 'ok');
  assert.match(resultPanel({ title: 't' }, { ...d, checkpoints: [], tracker: null }), /recorded no summary/);
  const section = cut('  function detailsSection(', '  // ---------- PF-0209: the item');
  assert.match(section, /const finished = it\.state === 'done';[\s\S]*tabs\.unshift\(\['res'/);
  assert.match(section, /const tab = dtab \?\? \(finished \? 'res' : 'req'\);/);
});
