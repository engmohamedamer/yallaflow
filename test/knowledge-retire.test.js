// PF-0232: retired facts. A fact that is no longer true and has no replacement is retired
// through a tracked work item: it keeps its history, leaves active knowledge everywhere, and
// is written as context schema v3 only when one exists, so older YallaFlow versions refuse
// the ledger instead of counting a retired fact as active.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { initWorkspace } from '../src/core/workspace.js';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = (cwd, args, bin = cli) => spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8' });
const git = (cwd, args) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd, encoding: 'utf8' });
const hash = (text) => `sha256:${createHash('sha256').update(text).digest('hex')}`;
const raw = (root, rel) => readFile(path.join(root, '.yallaflow', rel), 'utf8');
const read = async (root, rel) => JSON.parse(await raw(root, rel));
const ok = (result) => { assert.equal(result.status, 0, result.stderr || result.stdout); return result; };
const fails = (result, pattern) => { assert.notEqual(result.status, 0, result.stdout); assert.match(result.stderr, pattern); return result; };
const fact = async (root, id) => (await read(root, 'context/index.yaml')).facts.find((item) => item.id === id);

async function project({ shared = false } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-retire-'));
  git(root, ['init', '-q', '-b', 'main']);
  await initWorkspace(root, 'Rt', 'greenfield', 'adaptive');
  ok(run(root, ['investigate', 'Seed facts', '--scope', 'spike']));
  const files = { 'billing.js': 'export const round = "half-up";\n', 'docs.md': 'Billing rounds half up.\n', 'gone.js': 'x\n' };
  for (const [name, body] of Object.entries(files)) await writeFile(path.join(root, name), body);
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'base']);
  const commit = git(root, ['rev-parse', 'HEAD']).stdout.trim();
  const ev = (name) => ({ type: 'repository', path: name, contentHash: hash(files[name]), gitCommit: commit });
  const make = (id, evidence, summary) => ({ id, area: 'business-rule', state: 'current', confidence: 'confirmed', summary, provenance: 'repository', origin: { workId: 'PF-0001', candidateId: `K-${id.slice(-3)}` }, supersedes: [], supersededBy: null, evidence, history: [{ action: 'introduced', at: '2026-11-01T00:00:00Z', workId: 'PF-0001' }], verifiedAt: '2026-11-01T00:00:00Z', verifiedAtCommit: commit, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' });
  const facts = [
    make('CTX-0001', [ev('billing.js')], 'Invoices round half up.'),
    make('CTX-0002', [ev('docs.md')], 'The billing docs describe rounding.'),
    make('CTX-0003', [ev('gone.js')], 'The legacy exporter writes nightly CSV files.'),
    make('CTX-0004', [ev('docs.md')], 'Refunds are approved by finance.')
  ];
  await writeFile(path.join(root, '.yallaflow', 'context', 'index.yaml'), JSON.stringify({ schemaVersion: 1, facts, updatedAt: '2026-11-01T00:00:00Z' }));
  ok(run(root, ['context', 'render']));
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'memory']);
  if (shared) {
    ok(run(root, ['shared', 'enable', '--integration-branch', 'main']));
    git(root, ['add', '-A']);
    git(root, ['commit', '-qm', 'shared']);
    git(root, ['checkout', '-q', '-b', 'feature/retire']);
  }
  // The exporter was removed: CTX-0003's only evidence is missing (it needs care).
  git(root, ['rm', '-q', 'gone.js']);
  git(root, ['commit', '-qm', 'remove exporter']);
  return { root };
}
const session = (root) => JSON.parse(ok(run(root, ['knowledge', 'session', 'start', '--json'])).stdout).id;

test('AC-001/AC-006: retiring records the state, reason, work and history; invalid retires and later transitions are refused', async () => {
  const { root } = await project();
  const id = session(root);
  fails(run(root, ['knowledge', 'retire', id, 'CTX-0003']), /--reason is required/);
  const result = JSON.parse(ok(run(root, ['knowledge', 'retire', id, 'CTX-0003', '--reason', 'The exporter was removed; nothing replaces it.', '--json'])).stdout);
  const retired = await fact(root, 'CTX-0003');
  assert.equal(retired.state, 'retired');
  assert.equal(retired.retired.reason, 'The exporter was removed; nothing replaces it.');
  assert.equal(retired.retired.workId, id);
  assert.equal(retired.retired.candidateId, result.candidate);
  assert.ok(retired.retired.at);
  assert.equal(retired.supersededBy, null, 'retirement is not a replacement');
  const event = retired.history.at(-1);
  assert.deepEqual([event.action, event.workId, event.reason], ['retired', id, 'The exporter was removed; nothing replaces it.']);
  assert.equal(retired.history[0].action, 'introduced', 'earlier history is kept');
  assert.equal((await read(root, `work/${id}/review.yaml`)).actions.at(-1).action, 'retired');

  fails(run(root, ['knowledge', 'retire', id, 'CTX-0003', '--reason', 'again']), /CTX-0003 is retired/);
  ok(run(root, ['knowledge', 'correct', id, 'CTX-0002', '--summary', 'The billing docs describe half-even rounding.', '--evidence', 'docs.md']));
  fails(run(root, ['knowledge', 'retire', id, 'CTX-0002', '--reason', 'x']), /CTX-0002 is superseded/);

  // AC-006: nothing reconfirms, supersedes or disputes a retired fact.
  const propose = (flag) => run(root, ['knowledge', 'propose', id, '--kind', 'business-rule', '--source', 'implementation-runtime', '--summary', 'The exporter is back.', '--evidence', 'billing.js', flag, 'CTX-0003']);
  fails(propose('--reconfirms'), /CTX-0003 is retired and cannot be reconfirmed/);
  fails(propose('--supersedes'), /CTX-0003 is retired and cannot be superseded/);
  fails(propose('--disputes'), /CTX-0003 is retired and cannot be disputed/);
  fails(run(root, ['knowledge', 'confirm', id, 'CTX-0003']), /CTX-0003 is retired/);

  // A disputed fact can be retired; the retirement settles the dispute.
  ok(run(root, ['knowledge', 'dispute', id, 'CTX-0004', '--reason', 'Support approves refunds now.', '--evidence', 'docs.md']));
  ok(run(root, ['knowledge', 'retire', id, 'CTX-0004', '--reason', 'Refund approval moved out of this system.']));
  const settled = await fact(root, 'CTX-0004');
  assert.equal(settled.state, 'retired');
  assert.equal(settled.dispute, undefined);
  assert.deepEqual(settled.history.slice(-2).map((entry) => [entry.action, entry.resolution ?? null]), [['dispute-resolved', 'retired'], ['retired', null]]);
  ok(run(root, ['doctor']));
});

test('AC-002: a retired fact leaves active knowledge everywhere and stays in history', async () => {
  const { root } = await project();
  const id = session(root);
  assert.match(ok(run(root, ['context', 'status'])).stdout, /CTX-0003/, 'before: listed to revalidate');
  assert.match(await raw(root, 'context/business-rules.md'), /CTX-0003/, 'before: projected');
  const before = JSON.parse(ok(run(root, ['overview', '--json'])).stdout).memory;
  ok(run(root, ['knowledge', 'retire', id, 'CTX-0003', '--reason', 'The exporter was removed.']));

  const status = ok(run(root, ['context', 'status'])).stdout;
  assert.doesNotMatch(status, /CTX-0003/);
  assert.match(status, /1 retired \(historical\)/);
  const after = JSON.parse(ok(run(root, ['overview', '--json'])).stdout).memory;
  assert.equal(after.facts, before.facts - 1);
  assert.equal(after.needsCare, before.needsCare - 1);
  assert.equal(after.retired, 1);
  assert.doesNotMatch(ok(run(root, ['brief'])).stdout, /CTX-0003/);
  assert.doesNotMatch(ok(run(root, ['handoff', id])).stdout, /CTX-0003/);
  assert.doesNotMatch(await raw(root, 'context/business-rules.md'), /CTX-0003/);

  const active = JSON.parse(ok(run(root, ['context', 'list', '--json'])).stdout);
  assert.ok(!JSON.stringify(active).includes('CTX-0003'));
  const all = JSON.parse(ok(run(root, ['context', 'list', '--json', '--all'])).stdout);
  const listed = (all.facts ?? all).find((item) => item.id === 'CTX-0003');
  assert.deepEqual([listed.state, listed.freshness, listed.flags], ['retired', 'historical', []]);
  assert.match(ok(run(root, ['context', 'history', 'CTX-0003'])).stdout, /retired: The exporter was removed\./);
  assert.match(ok(run(root, ['context', 'show', 'CTX-0003'])).stdout, /Retired: The exporter was removed\./);
});

test('AC-003/AC-004: the ledger stays v1 until a retirement, then v3; YallaFlow 1.5.5 refuses v3; config.yaml is untouched', async () => {
  const { root } = await project();
  const config = await raw(root, 'config.yaml');
  const id = session(root);
  const seen = JSON.parse(ok(run(root, ['context', 'diff', 'CTX-0001', 'billing.js', '--json'])).stdout).revision.currentHash;
  ok(run(root, ['knowledge', 'review-evidence', id, 'CTX-0001', 'billing.js', '--revision', seen, '--full']));
  ok(run(root, ['knowledge', 'confirm', id, 'CTX-0001']));
  assert.equal((await read(root, 'context/index.yaml')).schemaVersion, 1, 'other changes keep the schema');

  const frozen = await frozenCli('v1.5.5');
  if (frozen) ok(run(root, ['context', 'status'], frozen));
  ok(run(root, ['knowledge', 'retire', id, 'CTX-0003', '--reason', 'Removed.']));
  assert.equal((await read(root, 'context/index.yaml')).schemaVersion, 3);
  assert.equal(await raw(root, 'config.yaml'), config, 'no minimum-version raise');
  if (frozen) {
    const old = run(root, ['context', 'status'], frozen);
    assert.notEqual(old.status, 0);
    assert.match(old.stderr, /uses context schema v3, written by a newer YallaFlow/);
  }
});

test('AC-005: on a Shared Project feature branch the retirement is staged, integrates as retired, and is blocked when the fact changed', async () => {
  const { root } = await project({ shared: true });
  const id = session(root);
  // PF-0237: YallaFlow 1.5.x would skip a staged retirement; the first one raises the minimum version, once confirmed.
  fails(run(root, ['knowledge', 'retire', id, 'CTX-0003', '--reason', 'Removed.']), /--accept-minimum-version 1\.6\.0/);
  assert.notEqual((await read(root, 'config.yaml')).yallaflow.minimumVersion, '1.6.0', 'a refusal writes nothing');
  assert.match(ok(run(root, ['knowledge', 'retire', id, 'CTX-0003', '--reason', 'Removed.', '--accept-minimum-version', '1.6.0'])).stdout, /staged as this session's shared-memory delta/);
  assert.equal((await read(root, 'config.yaml')).yallaflow.minimumVersion, '1.6.0');
  ok(run(root, ['knowledge', 'retire', id, 'CTX-0004', '--reason', 'Finance no longer approves refunds.']));
  assert.equal((await fact(root, 'CTX-0003')).state, 'current', 'canonical memory is unchanged on the feature branch');
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'review session']);

  // Meanwhile on main, CTX-0004 is disputed by other work.
  git(root, ['checkout', '-q', 'main']);
  const other = session(root);
  ok(run(root, ['knowledge', 'dispute', other, 'CTX-0004', '--reason', 'Support approves refunds now.', '--evidence', 'docs.md']));
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'dispute']);
  const merge = git(root, ['merge', '-q', '--no-edit', 'feature/retire']);
  assert.equal(merge.status, 0, merge.stderr);

  const integrate = run(root, ['shared', 'integrate']);
  assert.match(`${integrate.stdout}${integrate.stderr}`, /CTX-0004 changed after this work related to it — now disputed/);
  assert.equal((await fact(root, 'CTX-0003')).state, 'retired');
  assert.equal((await fact(root, 'CTX-0004')).state, 'disputed', 'the blocked retirement is not applied');
  assert.equal((await read(root, 'context/index.yaml')).schemaVersion, 3);
  const memory = await read(root, `work/${id}/memory.yaml`);
  assert.equal(memory.integrations.find((entry) => entry.factId === 'CTX-0003').action, 'retired');
});

// A frozen release CLI extracted from its tag (null when the tag is absent, e.g. a shallow clone).
async function frozenCli(tag) {
  if (spawnSync('git', ['-C', REPO, 'rev-parse', '-q', '--verify', `refs/tags/${tag}`]).status !== 0) return null;
  const dir = await mkdtemp(path.join(os.tmpdir(), `yf-${tag}-`));
  const archive = spawnSync('sh', ['-c', `git -C "${REPO}" archive ${tag} src resources package.json | tar -x -C "${dir}"`], { encoding: 'utf8' });
  if (archive.status !== 0) return null;
  await symlink(path.join(REPO, 'node_modules'), path.join(dir, 'node_modules'));
  return path.join(dir, 'src', 'cli.js');
}

// PF-0232 code review: the cases an independent review found.
test('review: one work cannot stage two changes to one fact; a duplicate of a retired fact competes with the retirement', async () => {
  const { planIntegration } = await import('../src/shared/memory.js');
  const { root } = await project({ shared: true });
  const id = session(root);
  ok(run(root, ['knowledge', 'retire', id, 'CTX-0003', '--reason', 'Removed.', '--accept-minimum-version', '1.6.0']));
  fails(run(root, ['knowledge', 'retire', id, 'CTX-0003', '--reason', 'Removed again.']), /already staged K-001 \(retires CTX-0003\)/);
  assert.equal((await read(root, `work/${id}/knowledge.yaml`)).candidates.find((c) => c.id === 'K-002').status, 'rejected', 'the refused change leaves no open candidate');

  const ledger = await read(root, 'context/index.yaml');
  const pending = (workId, candidateId, extra) => ({ meta: { id: workId }, candidate: { id: candidateId, kind: 'business-rule', summary: 'The legacy exporter writes nightly CSV files.', status: 'staged', stagedAt: '2026-12-01T00:00:00Z', ...extra }, staging: { candidate: candidateId } });
  const fp = (await import('../src/shared/fingerprint.js')).factFingerprint(ledger.facts.find((f) => f.id === 'CTX-0003'));
  const plan = planIntegration(ledger, [
    pending('PF-0101', 'K-001', { relation: { type: 'retires', factId: 'CTX-0003', factFingerprint: fp } }),
    pending('PF-0102', 'K-001', {})
  ]);
  assert.deepEqual(plan.items.map((item) => item.action), ['blocked', 'blocked']);
  assert.ok(plan.items.every((item) => item.blockers.some((b) => b.code === 'competing-update')));
  const twice = planIntegration(ledger, [
    pending('PF-0101', 'K-001', { relation: { type: 'retires', factId: 'CTX-0003', factFingerprint: fp } }),
    pending('PF-0101', 'K-002', { relation: { type: 'retires', factId: 'CTX-0003', factFingerprint: fp } })
  ]);
  assert.deepEqual(twice.items.map((item) => item.action), ['blocked', 'blocked']);
});

test('review: retirement records are validated strictly', async () => {
  const { validateContextLedger } = await import('../src/context/ledger.js');
  const { root } = await project();
  const id = session(root);
  ok(run(root, ['knowledge', 'retire', id, 'CTX-0003', '--reason', 'Removed.']));
  const ledger = await read(root, 'context/index.yaml');
  assert.deepEqual(validateContextLedger(ledger), []);
  const broken = (mutate) => { const copy = structuredClone(ledger); mutate(copy.facts.find((f) => f.id === 'CTX-0003'), copy.facts.find((f) => f.id === 'CTX-0001')); return validateContextLedger(copy).join('\n'); };
  assert.match(broken((r) => { r.retired.workId = 'garbage'; }), /malformed work item or candidate/);
  assert.match(broken((r) => { r.history = r.history.filter((e) => e.action !== 'retired'); }), /history has no retired event/);
  assert.match(broken((r, c) => { c.history.push({ action: 'retired', at: 'now' }); }), /CTX-0001 is current but its history records a retirement/);
});
