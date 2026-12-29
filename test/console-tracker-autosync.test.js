// PF-0205: the console updates a pulled ticket by itself when the work item becomes DONE or
// is closed — once per state, through the same `tracker sync`, never for other stages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { syncState, createAutoSync, dueForSync } from '../src/console/autosync.js';

const settings = { writeBack: true, origin: 'https://tasks.example.com' };
const link = (over = {}) => ({ claim: { ref: 'C-1' }, tracker: { origin: 'https://tasks.example.com' }, lastSync: null, ...over });

test('a DONE or closed item is due once; other stages, released tickets and write-back off are not', () => {
  assert.equal(syncState({ status: 'DONE' }, link(), settings), 'DONE');
  assert.equal(syncState({ status: 'DONE' }, link({ lastSync: { stage: 'DONE', lifecycle: 'open' } }), settings), null, 'already told');
  assert.equal(syncState({ status: 'IMPLEMENTATION' }, link(), settings), null, 'intermediate stages are never posted');
  assert.equal(syncState({ status: 'PLAN', lifecycle: { state: 'closed' } }, link(), settings), 'closed');
  assert.equal(syncState({ status: 'PLAN', lifecycle: { state: 'closed' } }, link({ lastSync: { lifecycle: 'closed' } }), settings), null);
  assert.equal(syncState({ status: 'DONE', lifecycle: { state: 'on_hold' } }, link(), settings), null);
  assert.equal(syncState({ status: 'DONE' }, link({ claim: null }), settings), null, 'the ticket is no longer held');
  assert.equal(syncState({ status: 'DONE' }, link(), { ...settings, writeBack: false }), null, 'write-back off');
  assert.equal(syncState({ status: 'DONE' }, link(), { ...settings, origin: 'https://other.example.com' }), null, 'another tracker');
});

async function project(stage) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-autosync-'));
  const work = path.join(root, '.yallaflow', 'work', 'PF-0001');
  await mkdir(work, { recursive: true });
  await writeFile(path.join(root, '.yallaflow', 'config.yaml'), JSON.stringify({ requirements: { providers: { 'tracker-api': { baseUrl: 'https://tasks.example.com', writeBack: true } } } }));
  await writeFile(path.join(work, 'meta.yaml'), JSON.stringify({ id: 'PF-0001', title: 'x', type: 'change', status: stage }));
  await writeFile(path.join(work, 'tracker.json'), JSON.stringify({ schemaVersion: 1, workId: 'PF-0001', tracker: { origin: 'https://tasks.example.com' }, ticket: { id: 7 }, claim: { ref: 'C-1' }, lastSync: null, events: [] }));
  return root;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

test('the console runs tracker sync once for a DONE item and does not retry a failure by itself', async () => {
  const root = await project('DONE');
  const calls = [];
  const results = [];
  const runner = { write: async (r, args) => { calls.push(args); return { status: 1, stdout: '', stderr: 'The tracker update did not complete: offline' }; } };
  const sync = createAutoSync(runner, { onResult: (r) => results.push(r), env: {} });
  sync.check(root);
  await settle();
  sync.check(root);
  await settle();
  assert.deepEqual(calls, [['tracker', 'sync', 'PF-0001']], 'one attempt, then the button');
  assert.equal(results.length, 1);
  assert.equal(results[0].ok, false);
  assert.match(results[0].output, /offline/);
});

test('a work item that is not DONE is left alone', async () => {
  const root = await project('IMPLEMENTATION');
  const calls = [];
  const sync = createAutoSync({ write: async (r, args) => { calls.push(args); return { status: 0, stdout: '' }; } }, { env: {} });
  sync.check(root);
  await settle();
  assert.deepEqual(calls, []);
});

test('the server wires it for managed projects only, and the page shows the outcome', async () => {
  const server = await readFile(new URL('../src/console/server.js', import.meta.url), 'utf8');
  const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
  assert.match(server, /const autoSync = readOnly \|\| !trackerAutoSync \? null : createAutoSync\(runner/);
  assert.match(server, /if \(autoSync && !monitored\(project\) && project\.kind !== 'lane'\) autoSync\.check\(project\.root\)/);
  assert.match(app, /event\.type === 'tracker' && event\.project === pid\) toast\(esc\(/);
});

// PF-0244: a computer without a token for the project's tracker cannot update a ticket, so the
// console does not try: nothing is run and no failure is written into the work item's records.
test('a DONE item is not due on a computer that has no token for its tracker', async () => {
  const root = await project('DONE');
  await writeFile(path.join(root, '.yallaflow', 'config.yaml'), JSON.stringify({ requirements: { providers: { 'tracker-api': { baseUrl: 'https://tasks.example.com', boardId: 2, writeBack: true } } } }));
  const none = { YALLAFLOW_TRACKER_CONNECTION: path.join(root, 'no-connection.json') };
  assert.deepEqual(await dueForSync(root, none), []);
  assert.deepEqual(await dueForSync(root, { ...none, YALLAFLOW_TRACKER_TOKEN: 'a-token' }), [{ id: 'PF-0001', state: 'DONE' }]);
});
