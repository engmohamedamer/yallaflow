// PF-0231: knowledge review sessions — one tracked knowledge-review item for one fact or many,
// the Core confirmation guard bound to the reviewed evidence revision, and confirm, correct and
// dispute through the existing knowledge propose/promote path.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { initWorkspace } from '../src/core/workspace.js';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = (cwd, args, env = {}) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8', env: { ...process.env, ...env } });
const git = (cwd, args) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd, encoding: 'utf8' });
const hash = (text) => `sha256:${createHash('sha256').update(text).digest('hex')}`;
const read = async (root, rel) => JSON.parse(await readFile(path.join(root, '.yallaflow', rel), 'utf8'));
const ok = (result) => { assert.equal(result.status, 0, result.stderr || result.stdout); return result; };
const fails = (result, pattern) => { assert.notEqual(result.status, 0, result.stdout); assert.match(result.stderr, pattern); return result; };

async function project({ shared = false } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-review-'));
  git(root, ['init', '-q', '-b', 'main']);
  await initWorkspace(root, 'Rv', 'greenfield', 'adaptive');
  // A real work item the facts originate from (doctor checks origins; the session gets another ID).
  ok(run(root, ['investigate', 'Seed facts', '--scope', 'spike']));
  const files = { 'billing.js': 'export const round = "half-up";\n', 'docs.md': 'Billing rounds half up.\n', 'gone.js': 'x\n' };
  for (const [name, body] of Object.entries(files)) await writeFile(path.join(root, name), body);
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'base']);
  const commit = git(root, ['rev-parse', 'HEAD']).stdout.trim();
  const ev = (name) => ({ type: 'repository', path: name, contentHash: hash(files[name]), gitCommit: commit });
  const fact = (id, evidence, extra = {}) => ({ id, area: 'business-rule', state: 'current', confidence: 'confirmed', summary: `${id}: invoices round half up.`, provenance: 'repository', origin: { workId: 'PF-0001', candidateId: `K-${id.slice(-3)}` }, supersedes: [], supersededBy: null, evidence, history: [{ action: 'introduced', at: '2026-11-01T00:00:00Z', workId: 'PF-0001' }], verifiedAt: '2026-11-01T00:00:00Z', verifiedAtCommit: commit, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z', ...extra });
  const facts = [fact('CTX-0001', [ev('billing.js'), ev('docs.md')]), fact('CTX-0002', [ev('docs.md')]), fact('CTX-0003', [ev('gone.js')]), fact('CTX-0004', [ev('docs.md')])];
  await writeFile(path.join(root, '.yallaflow', 'context', 'index.yaml'), JSON.stringify({ schemaVersion: 1, facts, updatedAt: '2026-11-01T00:00:00Z' }));
  ok(run(root, ['context', 'render']));
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'memory']);
  if (shared) {
    ok(run(root, ['shared', 'enable', '--integration-branch', 'main']));
    git(root, ['add', '-A']);
    git(root, ['commit', '-qm', 'shared']);
    git(root, ['checkout', '-q', '-b', 'feature/review']);
  }
  // Evidence changes after the facts were verified.
  await writeFile(path.join(root, 'billing.js'), 'export const round = "half-even";\n');
  await writeFile(path.join(root, 'gone.js'), 'x\n');
  spawnSync('rm', ['-f', path.join(root, 'gone.js')]);
  return { root };
}

const startSession = (root, args = []) => {
  const result = ok(run(root, ['knowledge', 'session', 'start', '--json', ...args]));
  return JSON.parse(result.stdout);
};
const revision = (root, fact, file) => JSON.parse(ok(run(root, ['context', 'diff', fact, file, '--json'])).stdout).revision.currentHash;

test('AC-001: a session is a knowledge-review item in REVIEW that never takes the active work item, and is reused', async () => {
  const { root } = await project();
  const before = await read(root, 'state/current.yaml');
  const first = startSession(root, ['--fact', 'CTX-0001', '--title', 'Billing facts']);
  assert.equal(first.created, true);
  assert.equal(first.stage, 'REVIEW');
  const meta = await read(root, `work/${first.id}/meta.yaml`);
  assert.equal(meta.type, 'knowledge-review');
  assert.equal(meta.workflow, 'knowledge-review');
  assert.equal(meta.readOnly, true);
  assert.deepEqual(await read(root, 'state/current.yaml'), before, 'the checkout active work item is untouched');
  const second = startSession(root, ['--fact', 'CTX-0002']);
  assert.equal(second.id, first.id, 'one session serves many facts');
  assert.equal(second.created, false);
  assert.deepEqual(second.facts, ['CTX-0001', 'CTX-0002']);
  assert.match(ok(run(root, ['guide', first.id])).stdout, /Application code modification: NOT AUTHORIZED/);
  assert.match(ok(run(root, ['knowledge', 'session', 'start'])).stdout, new RegExp(`Using review session ${first.id}`));
});

test('AC-002: the Core guard — no review, a changed-again file, a partial view and missing evidence are refused; a full review or an attestation counts', async () => {
  const { root } = await project();
  const { id } = startSession(root);
  fails(run(root, ['knowledge', 'confirm', id, 'CTX-0001']), /cannot be confirmed yet: review the change in billing\.js/);
  const seen = revision(root, 'CTX-0001', 'billing.js');
  const partial = ok(run(root, ['knowledge', 'review-evidence', id, 'CTX-0001', 'billing.js', '--revision', seen]));
  assert.match(partial.stdout, /partial view does not count/);
  fails(run(root, ['knowledge', 'confirm', id, 'CTX-0001']), /review the change in billing\.js/);
  ok(run(root, ['knowledge', 'review-evidence', id, 'CTX-0001', 'billing.js', '--revision', seen, '--full']));
  await writeFile(path.join(root, 'billing.js'), 'export const round = "bankers";\n');
  fails(run(root, ['knowledge', 'confirm', id, 'CTX-0001']), /review the change in billing\.js first/);
  fails(run(root, ['knowledge', 'review-evidence', id, 'CTX-0001', 'billing.js', '--revision', seen, '--full']), /changed after you viewed it/);
  ok(run(root, ['knowledge', 'review-evidence', id, 'CTX-0001', 'billing.js', '--revision', revision(root, 'CTX-0001', 'billing.js'), '--attest']));
  ok(run(root, ['knowledge', 'confirm', id, 'CTX-0001', '--note', 'still half up for invoices']));
  fails(run(root, ['knowledge', 'confirm', id, 'CTX-0003']), /no longer exists \(gone\.js\)[\s\S]*correct or retire/);
  fails(run(root, ['knowledge', 'review-evidence', id, 'CTX-0001', 'not-evidence.js', '--revision', seen]), /is not repository evidence/);
});

test('AC-003: confirm reconfirms with today\'s evidence and keeps history; correct supersedes; dispute disputes', async () => {
  const { root } = await project();
  const { id } = startSession(root);
  ok(run(root, ['knowledge', 'review-evidence', id, 'CTX-0001', 'billing.js', '--revision', revision(root, 'CTX-0001', 'billing.js'), '--full']));
  ok(run(root, ['knowledge', 'confirm', id, 'CTX-0001']));
  const after = JSON.parse(ok(run(root, ['context', 'show', 'CTX-0001', '--json'])).stdout);
  assert.equal(after.freshness, 'fresh', 'the warning clears only through the recorded reconfirmation');
  const event = after.history.at(-1);
  assert.equal(event.action, 'reconfirmed');
  assert.equal(event.workId, id);
  assert.ok(event.previousEvidence >= 2, 'the old evidence stays in history');
  assert.ok(after.evidence.some((e) => e.type === 'user-confirmed' && /reviewed changes in billing\.js/.test(e.text)));
  const corrected = JSON.parse(ok(run(root, ['knowledge', 'correct', id, 'CTX-0002', '--summary', 'Invoices round half even.', '--evidence', 'billing.js', '--json'])).stdout);
  const ledger = await read(root, 'context/index.yaml');
  assert.equal(ledger.facts.find((f) => f.id === 'CTX-0002').state, 'superseded');
  assert.equal(ledger.facts.find((f) => f.id === 'CTX-0002').supersededBy, corrected.newFactId);
  ok(run(root, ['knowledge', 'dispute', id, 'CTX-0004', '--reason', 'The docs and the code disagree.', '--evidence', 'billing.js']));
  assert.equal((await read(root, 'context/index.yaml')).facts.find((f) => f.id === 'CTX-0004').state, 'disputed');
  fails(run(root, ['knowledge', 'confirm', id, 'CTX-0004']), /is disputed/);
});

test('AC-004/AC-005: review.yaml records acknowledgements and actions with console provenance; finish checks memory and completes', async () => {
  const { root } = await project();
  const { id } = startSession(root);
  fails(run(root, ['knowledge', 'session', 'finish', id]), /recorded no change/);
  const env = { YALLAFLOW_DECISION_PROVENANCE: JSON.stringify({ via: 'console', host: 'devbox', claimedGitName: 'Dev' }) };
  ok(run(root, ['knowledge', 'review-evidence', id, 'CTX-0001', 'billing.js', '--revision', revision(root, 'CTX-0001', 'billing.js'), '--full'], env));
  ok(run(root, ['knowledge', 'confirm', id, 'CTX-0001'], env));
  const review = await read(root, `work/${id}/review.yaml`);
  assert.equal(review.acknowledgements[0].method, 'full');
  assert.equal(review.acknowledgements[0].provenance.identity, 'not verified');
  assert.equal(review.actions[0].action, 'confirmed');
  assert.deepEqual(review.actions[0].reviewed, ['billing.js']);
  assert.equal(review.actions[0].provenance.host, 'devbox');
  assert.ok(!JSON.stringify(review).includes('half-even'), 'no file content is stored');
  const finish = ok(run(root, ['knowledge', 'session', 'finish', id]));
  assert.match(finish.stdout, /memory check passed \(V-001\)/);
  assert.equal((await read(root, `work/${id}/meta.yaml`)).status, 'DONE');
  const status = JSON.parse(ok(run(root, ['knowledge', 'session', 'status', '--json'])).stdout);
  assert.equal(status.session, null, 'a finished session is not reused');
});

test('AC-006: on a Shared Project feature branch, a confirmation is staged as the session\'s memory delta', async () => {
  const { root } = await project({ shared: true });
  const { id } = startSession(root);
  ok(run(root, ['knowledge', 'review-evidence', id, 'CTX-0001', 'billing.js', '--revision', revision(root, 'CTX-0001', 'billing.js'), '--full']));
  const confirm = ok(run(root, ['knowledge', 'confirm', id, 'CTX-0001']));
  assert.match(confirm.stdout, /staged as this session's shared-memory delta/);
  const ledger = await read(root, 'context/index.yaml');
  assert.equal(ledger.facts.find((f) => f.id === 'CTX-0001').history.length, 1, 'canonical memory is not written on a feature branch');
});
