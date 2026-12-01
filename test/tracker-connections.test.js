// PF-0217: the Ticket Hub connection model. Shared source entries live in config.yaml
// (requirements.sources[] and the legacy providers["tracker-api"]); each developer's token
// stays in their own credential file, read as schema 1 or 2. Nothing leaves the machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readYaml, writeYaml } from '../src/core/yaml.js';
import { workspacePath } from '../src/core/workspace.js';
import { validateProjectConfig } from '../src/shared/config.js';
import { loadConnection, loadCredentials, saveConnection } from '../src/tracker/connection.js';
import { resolveConnections } from '../src/tracker/connections.js';
import { cliPath, freshProject, readWorkspaceText } from '../test-support/optional.js';

const TOKEN = 'conn-secret-token-51b2';
const OTHER = 'conn-other-token-90c1';

async function credentialFile() {
  return path.join(await mkdtemp(path.join(os.tmpdir(), 'yf-cred-')), 'yallaflow', 'tracker.json');
}

function runAsync(root, args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [cliPath, ...args], { cwd: root, env: { ...process.env, YALLAFLOW_TRACKER_TOKEN: '', ...env } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

// A minimal tracker: board 2 and 3 exist, one approved ticket on each.
async function fakeTracker() {
  const calls = [];
  let base = '';
  const server = createServer((req, res) => {
    const url = new URL(req.url, base);
    calls.push({ path: url.pathname, query: url.search, auth: req.headers.authorization });
    const send = (status, json) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(json)); };
    if (req.headers.authorization !== `Bearer ${TOKEN}`) return send(401, { error: 'no', code: 'unauthenticated' });
    if (url.pathname !== '/api/engineering/ready') return send(404, { error: 'no', code: 'not_found' });
    const board = Number(url.searchParams.get('board_id'));
    if (board && ![2, 3].includes(board)) return send(404, { error: 'Board not found.', code: 'not_found' });
    const tasks = [2, 3].filter((id) => !board || id === board).map((id) => ({ id: 900 + id, key: `${id}-${900 + id}`, title: `Ticket on ${id}`, board: { id, name: `Board ${id}` }, column: { workflow_role: 'ready' }, approval: { by: 'Owner', at: '2026-12-01T00:00:00Z' }, claim: null, is_archived: false }));
    return send(200, { tasks });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  return { base, calls, close: () => new Promise((resolve) => server.close(resolve)) };
}

async function setRequirements(root, requirements) {
  const file = path.join(workspacePath(root), 'config.yaml');
  const config = await readYaml(file);
  config.requirements = requirements;
  await writeYaml(file, config);
}

test('the credential file stays schema 1 for one tracker and becomes schema 2 for a second origin', async () => {
  const env = { YALLAFLOW_TRACKER_CONNECTION: await credentialFile() };
  await saveConnection({ baseUrl: 'https://a.example.com', name: 'A', token: TOKEN }, env);
  assert.equal(JSON.parse(await readFile(env.YALLAFLOW_TRACKER_CONNECTION, 'utf8')).schemaVersion, 1);
  await saveConnection({ baseUrl: 'https://a.example.com', name: 'A again', token: TOKEN }, env);
  assert.equal(JSON.parse(await readFile(env.YALLAFLOW_TRACKER_CONNECTION, 'utf8')).schemaVersion, 1, 'same origin replaces, still one');
  await saveConnection({ baseUrl: 'https://b.example.com', name: 'B', token: OTHER }, env);
  const file = JSON.parse(await readFile(env.YALLAFLOW_TRACKER_CONNECTION, 'utf8'));
  assert.equal(file.schemaVersion, 2);
  assert.deepEqual(file.credentials.map((entry) => [entry.provider, entry.baseUrl]), [['tracker-api', 'https://a.example.com'], ['tracker-api', 'https://b.example.com']]);
  if (process.platform !== 'win32') assert.equal((await stat(env.YALLAFLOW_TRACKER_CONNECTION)).mode & 0o777, 0o600);
  const all = await loadCredentials(env);
  assert.deepEqual(all.map((entry) => entry.origin), ['https://a.example.com', 'https://b.example.com']);
  assert.equal((await loadConnection(env)).name, 'A again', 'older callers still get the first Tasks Sys connection');
});

test('config validation: sources need a portable id, a known provider, enforced readiness for Tasks Sys and no credential', () => {
  const base = { schemaVersion: 1, project: { name: 'x' } };
  const errors = (requirements) => validateProjectConfig({ ...base, requirements }).filter((message) => message.includes('requirements'));
  assert.deepEqual(errors({ sources: [{ id: 'tasks', provider: 'tracker-api', baseUrl: 'https://t.example.com', scope: { boardId: 2 }, readiness: { kind: 'enforced' }, writeBack: true }] }), []);
  assert.ok(errors({ sources: [{ id: 'tasks', provider: 'tracker-api', baseUrl: 'https://t.example.com', token: 'x' }] }).some((message) => /credentials never belong/.test(message)));
  assert.ok(errors({ sources: [{ id: 'Tasks', provider: 'tracker-api', baseUrl: 'https://t.example.com' }] }).some((message) => /short lower-case name/.test(message)));
  assert.ok(errors({ sources: [{ id: 'gh', provider: 'github' }] }).some((message) => /provider must be one of: tracker-api/.test(message)));
  assert.ok(errors({ sources: [{ id: 'tasks', provider: 'tracker-api', baseUrl: 'https://t.example.com', readiness: { kind: 'configured' } }] }).some((message) => /must be "enforced"/.test(message)));
  assert.ok(errors({ providers: { 'tracker-api': { baseUrl: 'https://a.example.com' } }, sources: [{ id: 'tracker-api', provider: 'tracker-api', baseUrl: 'https://b.example.com' }] }).some((message) => /used twice/.test(message)));
  assert.ok(errors({ sources: [{ id: 'tasks', provider: 'tracker-api', baseUrl: 'https://t.example.com', scope: { boardId: 0 } }] }).some((message) => /boardId must be a positive integer/.test(message)));
});

test('resolveConnections: implicit, ready, needs-token, needs-scope and invalid, in config order, never exposing a token', async () => {
  const env = { YALLAFLOW_TRACKER_CONNECTION: await credentialFile(), YALLAFLOW_TRACKER_TOKEN: '' };
  const root = await freshProject();
  assert.deepEqual(await resolveConnections(root, env), [], 'nothing configured, nothing saved');

  await saveConnection({ baseUrl: 'https://a.example.com', name: 'A', token: TOKEN }, env);
  const implicit = await resolveConnections(root, env);
  assert.deepEqual(implicit.map((conn) => [conn.id, conn.state, conn.implicit]), [['tracker-api', 'needs-scope', true]]);

  await setRequirements(root, {
    providers: { 'tracker-api': { baseUrl: 'https://a.example.com', boardId: 2, writeBack: true } },
    sources: [
      { id: 'mobile', provider: 'tracker-api', baseUrl: 'https://b.example.com', scope: { boardId: 7 }, readiness: { kind: 'enforced' } },
      { id: 'later', provider: 'tracker-api', baseUrl: 'https://a.example.com' },
      { id: 'broken', provider: 'tracker-api', baseUrl: 'not a url' }
    ]
  });
  const resolved = await resolveConnections(root, env);
  assert.deepEqual(resolved.map((conn) => [conn.id, conn.state, conn.boardId]), [['tracker-api', 'ready', 2], ['mobile', 'needs-token', 7], ['later', 'needs-scope', null], ['broken', 'invalid', null]]);
  assert.match(resolved[3].reason, /baseUrl/);
  assert.equal(resolved[0].legacy, true);
  const viaEnv = await resolveConnections(root, { ...env, YALLAFLOW_TRACKER_TOKEN: OTHER });
  assert.equal(viaEnv[1].state, 'ready', 'an environment variable token also counts');
});

test('tracker sources and map --source work on requirements.sources[]; the Inbox lists that source; no token is written or printed', async () => {
  const tracker = await fakeTracker();
  const env = { YALLAFLOW_TRACKER_CONNECTION: await credentialFile() };
  try {
    await saveConnection({ baseUrl: tracker.base, name: 'Tasks', token: TOKEN }, env);
    const root = await freshProject();
    await setRequirements(root, { sources: [{ id: 'tasks', provider: 'tracker-api', baseUrl: tracker.base, name: 'Tasks', readiness: { kind: 'enforced' }, doneState: 'done' }] });

    const before = JSON.parse((await runAsync(root, ['tracker', 'sources', '--json'], env)).stdout);
    assert.deepEqual(before.sources.map((source) => [source.id, source.state]), [['tasks', 'needs-scope']]);
    assert.ok(!JSON.stringify(before).includes(TOKEN));
    assert.equal(JSON.parse((await runAsync(root, ['inbox', 'list', '--json'], env)).stdout).error.code, 'TRACKER_BOARD_REQUIRED');

    assert.equal((await runAsync(root, ['tracker', 'map', '2', '--source', 'nope'], env)).status === 0, false);
    const map = await runAsync(root, ['tracker', 'map', `${tracker.base}/boards/3`, '--source', 'tasks', '--json'], env);
    assert.equal(map.status, 0, map.stderr);
    assert.equal(JSON.parse(map.stdout).source, 'tasks');
    const config = await readYaml(path.join(workspacePath(root), 'config.yaml'));
    assert.deepEqual(config.requirements, { sources: [{ id: 'tasks', provider: 'tracker-api', baseUrl: tracker.base, name: 'Tasks', doneState: 'done', writeBack: true, scope: { boardId: 3 }, readiness: { kind: 'enforced' } }] });
    assert.equal(config.requirements.providers, undefined, 'the legacy entry is not created');

    const after = JSON.parse((await runAsync(root, ['tracker', 'sources', '--json'], env)).stdout);
    assert.deepEqual(after.sources.map((source) => [source.id, source.state, source.boardId]), [['tasks', 'ready', 3]]);
    const text = await runAsync(root, ['tracker', 'sources'], env);
    assert.match(text.stdout, /tasks {2}Tasks \(http:\/\/127\.0\.0\.1:\d+\) · board 3 — ready/);
    const list = JSON.parse((await runAsync(root, ['inbox', 'list', '--json'], env)).stdout);
    assert.deepEqual(list.tickets.map((row) => row.id), [903]);
    assert.ok(!(await readWorkspaceText(root)).includes(TOKEN));
  } finally {
    await tracker.close();
  }
});
