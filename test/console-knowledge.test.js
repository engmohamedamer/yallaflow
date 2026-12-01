// PF-0233: Project knowledge actions from the console — the session read route and the guarded
// write route over the Core knowledge-review commands (PF-0231/PF-0232).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { initWorkspace } from '../src/core/workspace.js';
import { startConsoleServer } from '../src/console/server.js';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = (cwd, args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
const git = (cwd, args) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd, encoding: 'utf8' });
const hash = (text) => `sha256:${createHash('sha256').update(text).digest('hex')}`;

async function project() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-console-knowledge-'));
  git(root, ['init', '-q', '-b', 'main']);
  await initWorkspace(root, 'Ck', 'greenfield', 'adaptive');
  assert.equal(run(root, ['investigate', 'Seed facts', '--scope', 'spike']).status, 0);
  const files = { 'billing.js': 'export const round = "half-up";\n', 'docs.md': 'Billing rounds half up.\n' };
  for (const [name, body] of Object.entries(files)) await writeFile(path.join(root, name), body);
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'base']);
  const commit = git(root, ['rev-parse', 'HEAD']).stdout.trim();
  const ev = (name) => ({ type: 'repository', path: name, contentHash: hash(files[name]), gitCommit: commit });
  const make = (id, evidence) => ({ id, area: 'business-rule', state: 'current', confidence: 'confirmed', summary: `${id} statement.`, provenance: 'repository', origin: { workId: 'PF-0001', candidateId: `K-${id.slice(-3)}` }, supersedes: [], supersededBy: null, evidence, history: [{ action: 'introduced', at: '2026-11-01T00:00:00Z', workId: 'PF-0001' }], verifiedAt: '2026-11-01T00:00:00Z', verifiedAtCommit: commit, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' });
  await writeFile(path.join(root, '.yallaflow', 'context', 'index.yaml'), JSON.stringify({ schemaVersion: 1, facts: [make('CTX-0001', [ev('billing.js')]), make('CTX-0002', [ev('billing.js')]), make('CTX-0003', [ev('docs.md')])], updatedAt: '2026-11-01T00:00:00Z' }));
  assert.equal(run(root, ['context', 'render']).status, 0);
  await writeFile(path.join(root, 'billing.js'), 'export const round = "half-even";\n');
  return root;
}

test('AC-002/AC-004: knowledge actions need the token, the Origin and JSON; they start one session, record console provenance and return Core refusals', async () => {
  const root = await project();
  const server = await startConsoleServer({ roots: [root], port: 0 });
  try {
    const auth = { Authorization: `Bearer ${server.token}` };
    const origin = server.url.replace(/\/$/, '');
    const pid = (await (await fetch(`${server.url}api/projects`, { headers: auth })).json()).projects[0].id;
    const post = (action, body, headers = { ...auth, Origin: origin, 'Content-Type': 'application/json' }) => fetch(`${server.url}api/p/${pid}/knowledge/${action}`, { method: 'POST', headers, body: JSON.stringify(body) });
    const get = async (url) => (await fetch(`${server.url}api/p/${pid}/${url}`, { headers: auth })).json();

    assert.equal((await post('confirm', { fact: 'CTX-0001' }, { Origin: origin, 'Content-Type': 'application/json' })).status, 401);
    assert.equal((await post('confirm', { fact: 'CTX-0001' }, { ...auth, 'Content-Type': 'application/json' })).status, 403);
    assert.equal((await post('confirm', { fact: 'CTX-0001' }, { ...auth, Origin: origin, 'Content-Type': 'text/plain' })).status, 415);
    assert.equal((await post('approve', { fact: 'CTX-0001' })).status, 405, 'only the listed actions are routes');
    assert.equal((await post('review', { fact: 'CTX-0001', path: 'billing.js', revision: 'nope', method: 'full' })).status, 400);
    assert.equal((await get('knowledge/session')).session, null, 'a bad request started nothing');

    // The guard is the Core's: not reviewed yet → 409 with its message; the session now exists.
    const refused = await post('confirm', { fact: 'CTX-0001' });
    assert.equal(refused.status, 409);
    assert.match((await refused.json()).error.message, /cannot be confirmed yet: review the change in billing\.js/);
    const session = (await get('knowledge/session')).session;
    assert.ok(session?.id, 'the session was started with the Core-printed ID');

    const diff = await get('facts/CTX-0001/diff?path=billing.js');
    const reviewed = await (await post('review', { session: session.id, fact: 'CTX-0001', path: 'billing.js', revision: diff.revision.currentHash, method: 'full' })).json();
    assert.equal(reviewed.ok, true);
    assert.equal(reviewed.session, session.id);
    const confirmed = await post('confirm', { session: session.id, fact: 'CTX-0001', note: 'Checked in the console.' });
    assert.equal(confirmed.status, 200, await confirmed.clone().text());
    assert.equal((await get('facts/CTX-0001')).freshness, 'fresh');

    assert.equal((await post('retire', { session: session.id, fact: 'CTX-0003', reason: 'The docs page was removed.' })).status, 200);
    assert.equal((await post('correct', { session: session.id, fact: 'CTX-0002' })).status, 400, 'a correction needs a statement and evidence');

    const open = (await get('knowledge/session')).session;
    assert.deepEqual(open.actions.map((entry) => entry.action), ['confirmed', 'retired']);
    const review = JSON.parse(await readFile(path.join(root, '.yallaflow', 'work', session.id, 'review.yaml'), 'utf8'));
    assert.equal(review.acknowledgements[0].provenance.via, 'console');
    assert.equal(review.acknowledgements[0].provenance.identity, 'not verified');

    const finished = await (await post('finish', { session: session.id })).json();
    assert.equal(finished.ok, true);
    assert.equal((await get('knowledge/session')).session, null);
  } finally {
    await server.close();
  }
});

test('AC-002: a read-only console refuses knowledge actions', async () => {
  const root = await project();
  const server = await startConsoleServer({ roots: [root], port: 0, readOnly: true });
  try {
    const auth = { Authorization: `Bearer ${server.token}` };
    const pid = (await (await fetch(`${server.url}api/projects`, { headers: auth })).json()).projects[0].id;
    const response = await fetch(`${server.url}api/p/${pid}/knowledge/confirm`, { method: 'POST', headers: { ...auth, Origin: server.url.replace(/\/$/, ''), 'Content-Type': 'application/json' }, body: '{"fact":"CTX-0001"}' });
    assert.equal(response.status, 405);
    assert.equal((await (await fetch(`${server.url}api/p/${pid}/knowledge/session`, { headers: auth })).json()).session, null, 'reading is allowed');
  } finally {
    await server.close();
  }
});
