// PF-0237: Project Intelligence Core — structured product/module/business-flow knowledge (agent
// drafts, human approval), agent review proposals bound to evidence revisions, review planning,
// narrow symbol/range fingerprints, schema v3 and the Shared Project minimum-version guard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { initWorkspace } from '../src/core/workspace.js';
import { normalizeEvidenceRefs } from '../src/context/evidence.js';
import { evidenceStatus } from '../src/context/freshness.js';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = (cwd, args, bin = cli, env = {}) => spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8', env: { ...process.env, ...env } });
const git = (cwd, args) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], { cwd, encoding: 'utf8' });
const hash = (text) => `sha256:${createHash('sha256').update(text).digest('hex')}`;
const read = async (root, rel) => JSON.parse(await readFile(path.join(root, '.yallaflow', rel), 'utf8'));
const ok = (result) => { assert.equal(result.status, 0, result.stderr || result.stdout); return result; };
const fails = (result, pattern) => { assert.notEqual(result.status, 0, result.stdout); assert.match(`${result.stderr}${result.stdout}`, pattern); return result; };
const json = (result) => JSON.parse(ok(result).stdout.trim().split('\n').at(-1));
const fact = async (root, id) => (await read(root, 'context/index.yaml')).facts.find((item) => item.id === id);

const BILLING = 'export function round(value) {\n  return Math.round(value);\n}\n\nexport function tax(value) {\n  return value * 0.15;\n}\n';
const ROUTES = 'import { round } from "./billing.js";\nexport function checkout(cart) {\n  return round(cart.total);\n}\n';

async function project({ shared = false } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-intel-'));
  git(root, ['init', '-q', '-b', 'main']);
  await initWorkspace(root, 'Shop', 'greenfield', 'adaptive');
  ok(run(root, ['investigate', 'Seed facts', '--scope', 'spike']));
  const files = { 'billing.js': BILLING, 'routes.js': ROUTES, 'docs.md': 'Checkout rounds the total.\n' };
  for (const [name, body] of Object.entries(files)) await writeFile(path.join(root, name), body);
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'base']);
  const commit = git(root, ['rev-parse', 'HEAD']).stdout.trim();
  const ev = (name) => ({ type: 'repository', path: name, contentHash: hash(files[name]), gitCommit: commit });
  const make = (id, evidence, summary) => ({ id, area: 'business-rule', state: 'current', confidence: 'confirmed', summary, provenance: 'repository', origin: { workId: 'PF-0001', candidateId: `K-${id.slice(-3)}` }, supersedes: [], supersededBy: null, evidence, history: [{ action: 'introduced', at: '2026-11-01T00:00:00Z', workId: 'PF-0001' }], verifiedAt: '2026-11-01T00:00:00Z', verifiedAtCommit: commit, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' });
  await writeFile(path.join(root, '.yallaflow', 'context', 'index.yaml'), JSON.stringify({ schemaVersion: 1, facts: [
    make('CTX-0001', [ev('billing.js')], 'Totals are rounded to whole units.'),
    make('CTX-0002', [ev('billing.js'), ev('docs.md')], 'Tax is 15 percent.'),
    make('CTX-0003', [ev('routes.js')], 'Checkout rounds the cart total.')
  ], updatedAt: '2026-11-01T00:00:00Z' }));
  ok(run(root, ['context', 'render']));
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'memory']);
  if (shared) {
    ok(run(root, ['shared', 'enable', '--integration-branch', 'main']));
    git(root, ['add', '-A']);
    git(root, ['commit', '-qm', 'shared']);
    git(root, ['checkout', '-q', '-b', 'feature/flows']);
  }
  return root;
}
const intelligence = (root) => json(run(root, ['knowledge', 'session', 'start', '--purpose', 'intelligence', '--json'])).id;
const review = (root) => json(run(root, ['knowledge', 'session', 'start', '--json'])).id;

const FLOW = {
  kind: 'business-flow',
  name: 'Checkout',
  purpose: 'A shopper pays for the cart.',
  actors: ['Shopper', 'Shop'],
  preconditions: ['The cart is not empty.'],
  entryPoints: [{ label: 'checkout()', ref: 'routes.js#checkout' }],
  steps: [
    { id: 'S1', actor: 'Shopper', action: 'Submits the cart.', evidence: ['routes.js#checkout'], next: ['S2'] },
    { id: 'S2', actor: 'Shop', action: 'Rounds the total.', evidence: ['billing.js#round'], decision: { question: 'Total above zero?', branches: [{ label: 'yes', to: 'S3' }, { label: 'no', to: 'end' }] } },
    { id: 'S3', actor: 'Shop', action: 'Charges the card (not found in code).', basis: 'question' }
  ],
  failures: [{ from: 'S2', condition: 'The total is not a number', outcome: 'Checkout fails.' }],
  rules: [{ text: 'Totals are rounded to whole units.', factId: 'CTX-0001' }],
  modules: ['billing'],
  entities: ['Cart']
};
async function bodyFile(root, body, name = 'flow.json') {
  const file = path.join(root, '..', `${path.basename(root)}-${name}`);
  await writeFile(file, JSON.stringify(body));
  return file;
}

test('AC-001/AC-003/AC-010/AC-012: a business-flow draft is validated, stays pending until approved, then is v3 project knowledge', async () => {
  const root = await project();
  const id = intelligence(root);
  fails(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, { ...FLOW, colour: 'red' }, 'bad1.json')]), /unknown field\(s\) colour/);
  fails(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, { ...FLOW, failures: [], steps: [{ id: 'S1', action: 'No evidence.' }] }, 'bad2.json')]), /body\.steps\[0\]\.evidence: needs at least one entry/);
  fails(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, { ...FLOW, failures: [], steps: [{ id: 'S1', action: 'x', evidence: ['nowhere.js'] }] }, 'bad3.json')]), /do not exist in the project: nowhere\.js/);
  fails(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, { ...FLOW, failures: [], steps: [{ id: 'S1', action: 'x', evidence: ['billing.js'], next: ['S9'] }] }, 'bad4.json')]), /unknown step S9/);

  const secret = { ...FLOW, preconditions: ['The gateway uses API_KEY=sk_live_abcdefghijklmnop1234 from .env'] };
  const draft = json(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, secret), '--json']));
  assert.equal(draft.status, 'proposed');
  const knowledge = await read(root, `work/${id}/knowledge.yaml`);
  assert.equal(knowledge.version, 3, 'a structured candidate is knowledge schema v3');
  const candidate = knowledge.candidates[0];
  assert.deepEqual(candidate.evidence, ['routes.js#checkout', 'billing.js#round']);
  assert.ok(!JSON.stringify(candidate).includes('sk_live_abcdefghijklmnop1234'), 'secret values are redacted from the body');
  assert.equal(candidate.confidence, 'inferred', 'an open-question step makes the flow inferred');
  assert.equal((await read(root, 'context/index.yaml')).schemaVersion, 1, 'nothing reaches project memory before approval');

  const approved = json(run(root, ['knowledge', 'approve-draft', id, draft.id, '--json'], cli, { YALLAFLOW_DECISION_PROVENANCE: JSON.stringify({ via: 'console', host: 'h', claimedGitName: null }) }));
  assert.equal(approved.results[0].ok, true);
  const flowId = approved.results[0].factId;
  const ledger = await read(root, 'context/index.yaml');
  assert.equal(ledger.schemaVersion, 3);
  const flow = ledger.facts.find((item) => item.id === flowId);
  assert.equal(flow.area, 'business-flow');
  assert.equal(flow.body.steps.length, 3);
  assert.ok(flow.evidence.every((entry) => entry.fingerprint), 'symbol evidence carries a fingerprint');
  const status = json(run(root, ['knowledge', 'session', 'status', id, '--json']));
  assert.equal(status.actions[0].action, 'approved-draft');
  assert.equal(status.actions[0].provenance.via, 'console');

  const frozen = await frozenCli('v1.5.5');
  if (frozen) fails(run(root, ['context', 'status'], frozen), /newer YallaFlow/);
});

test('AC-002/AC-003/AC-008: an approved flow is agent context and goes stale only when its cited symbols change; a superseding draft updates it', async () => {
  const root = await project();
  const id = intelligence(root);
  const draft = json(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, FLOW), '--json']));
  const flowId = json(run(root, ['knowledge', 'approve-draft', id, draft.id, '--json'])).results[0].factId;

  assert.match(ok(run(root, ['context', 'show', flowId])).stdout, /Business flow: Checkout[\s\S]*S2\. Shop: Rounds the total\. — Total above zero\? yes → S3, no → end/);
  assert.match(ok(run(root, ['brief'])).stdout, new RegExp(`Business Flows \\(1\\): ${flowId} Checkout`));
  const related = json(run(root, ['context', 'related', 'billing.js', '--json']));
  assert.equal(related.facts[0].id, flowId, 'flows come first');
  assert.match(await readFile(path.join(root, '.yallaflow', 'context', 'business-flows.md'), 'utf8'), /# Business Flows[\s\S]*Checkout/);

  // An edit outside both cited symbols keeps the flow fresh; the plain-file facts go stale.
  await writeFile(path.join(root, 'billing.js'), BILLING.replace('0.15', '0.2'));
  assert.equal(json(run(root, ['context', 'show', flowId, '--json'])).freshness, 'fresh');
  assert.equal(json(run(root, ['context', 'show', 'CTX-0001', '--json'])).freshness, 'may-be-stale');
  // An edit inside round() makes it may-be-stale.
  await writeFile(path.join(root, 'billing.js'), BILLING.replace('Math.round(value)', 'Math.floor(value)'));
  assert.equal(json(run(root, ['context', 'show', flowId, '--json'])).freshness, 'may-be-stale');

  const update = json(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, { ...FLOW, purpose: 'A shopper pays; totals round down.' }, 'v2.json'), '--supersedes', flowId, '--json']));
  const replaced = json(run(root, ['knowledge', 'approve-draft', id, update.id, '--json'])).results[0];
  assert.equal((await fact(root, flowId)).state, 'superseded');
  assert.equal((await fact(root, replaced.factId)).body.purpose, 'A shopper pays; totals round down.');

  const rejected = json(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, { kind: 'module', name: 'Billing', responsibility: 'Prices.', paths: ['billing.js'], entryPoints: ['billing.js#round'] }, 'mod.json'), '--json']));
  ok(run(root, ['knowledge', 'reject-draft', id, rejected.id, '--reason', 'Too vague.']));
  assert.equal((await read(root, `work/${id}/knowledge.yaml`)).candidates.find((entry) => entry.id === rejected.id).status, 'rejected');
  fails(run(root, ['knowledge', 'approve-draft', id, rejected.id]), /already rejected/);
});

test('AC-004/AC-005/AC-006/AC-007: review planning groups by shared files; proposals are bound to revisions and applied only by a person', async () => {
  const root = await project();
  await writeFile(path.join(root, 'billing.js'), BILLING.replace('0.15', '0.2'));
  await writeFile(path.join(root, 'routes.js'), ROUTES.replace('cart.total', 'cart.sum'));

  const plan = json(run(root, ['knowledge', 'review-plan', '--stale', '--json']));
  assert.deepEqual(plan.files.map((group) => [group.path, group.facts]), [['billing.js', ['CTX-0001', 'CTX-0002']], ['routes.js', ['CTX-0003']]]);
  assert.equal(plan.totals.readsSaved, 1);
  assert.ok(plan.totals.estimatedInputTokens > 0);

  const id = review(root);
  fails(run(root, ['knowledge', 'propose-review', id, 'CTX-0002', '--verdict', 'correct', '--reasoning', 'Tax changed.']), /needs --summary|corrected statement/);
  const p1 = json(run(root, ['knowledge', 'propose-review', id, 'CTX-0001', '--verdict', 'valid', '--reasoning', 'round() is unchanged; only tax() changed.', '--json']));
  const p2 = json(run(root, ['knowledge', 'propose-review', id, 'CTX-0002', '--verdict', 'correct', '--reasoning', 'tax() now multiplies by 0.2.', '--summary', 'Tax is 20 percent.', '--evidence', 'billing.js#tax', '--json']));
  const p3 = json(run(root, ['knowledge', 'propose-review', id, 'CTX-0003', '--verdict', 'valid', '--reasoning', 'Still rounds.', '--json']));
  assert.equal(p1.revisions[0].hash, hash(BILLING.replace('0.15', '0.2')));
  assert.equal((await fact(root, 'CTX-0001')).history.length, 1, 'a proposal changes nothing');
  fails(run(root, ['knowledge', 'session', 'finish', id]), /awaiting your decision/);

  // routes.js changes after the agent read it: P-003 is refused; the others apply in the same batch.
  await writeFile(path.join(root, 'routes.js'), ROUTES.replace('cart.total', 'cart.amount'));
  const applied = run(root, ['knowledge', 'apply-proposal', id, p1.id, p2.id, p3.id, '--json']);
  assert.equal(applied.status, 1);
  const results = JSON.parse(applied.stdout).results;
  assert.deepEqual(results.map((entry) => entry.ok), [true, true, false]);
  assert.match(results[2].error, /Evidence changed after the agent read it: routes\.js/);
  assert.equal(json(run(root, ['context', 'show', 'CTX-0001', '--json'])).freshness, 'fresh', 'a valid proposal reconfirms without a separate diff review');
  const reconfirmed = (await fact(root, 'CTX-0001')).evidence.find((entry) => entry.type === 'user-confirmed');
  assert.match(reconfirmed.description, /approved agent review P-001 of changes in billing\.js/);
  assert.equal((await fact(root, 'CTX-0002')).state, 'superseded');
  const state = json(run(root, ['knowledge', 'session', 'status', id, '--json']));
  assert.deepEqual(state.proposals.map((entry) => entry.status), ['applied', 'applied', 'refused']);
  assert.equal(state.acknowledgements.find((ack) => ack.factId === 'CTX-0001').method, 'agent-proposal');

  const p4 = json(run(root, ['knowledge', 'propose-review', id, 'CTX-0003', '--verdict', 'retire', '--reasoning', 'Checkout no longer rounds.', '--json']));
  ok(run(root, ['knowledge', 'decline-proposal', id, p4.id, '--reason', 'It still rounds.']));
  assert.equal((await fact(root, 'CTX-0003')).state, 'current');
  ok(run(root, ['knowledge', 'session', 'finish', id]));
});

test('AC-008/AC-009: symbol and range fingerprints — moved ranges are found by content, a missing symbol is stale, no silent upgrade', async () => {
  const root = await project();
  const [symbol, range, plain] = await normalizeEvidenceRefs(root, ['billing.js#tax', 'billing.js:1-3', 'billing.js']);
  assert.match(symbol.fingerprint, /^sha256:/);
  assert.match(range.fingerprint, /^sha256:/);
  assert.equal(plain.fingerprint, undefined, 'plain file evidence keeps the file-level rule');
  await writeFile(path.join(root, 'billing.js'), `// header\n\n${BILLING}`);
  assert.equal(await evidenceStatus(root, symbol), 'unchanged');
  assert.equal(await evidenceStatus(root, range), 'unchanged', 'the cited lines moved down but are found by content');
  assert.equal(await evidenceStatus(root, plain), 'changed');
  await writeFile(path.join(root, 'billing.js'), BILLING.replace('tax', 'vat'));
  assert.equal(await evidenceStatus(root, symbol), 'missing');
  assert.equal(await evidenceStatus(root, { ...symbol, fingerprint: undefined }), 'changed', 'without a fingerprint the file hash decides');
  // Existing (v1) evidence is untouched until it is recorded again.
  assert.equal((await read(root, 'context/index.yaml')).facts[0].evidence[0].fingerprint, undefined);
});

test('AC-011: on a Shared Project the first staged 1.6.0-only change needs --accept-minimum-version 1.6.0; then 1.5.5 refuses to change the project', async () => {
  const root = await project({ shared: true });
  const id = intelligence(root);
  const draft = json(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, FLOW), '--json']));
  const before = (await read(root, 'config.yaml')).yallaflow.minimumVersion;
  const refused = JSON.parse(run(root, ['knowledge', 'approve-draft', id, draft.id, '--json']).stdout);
  assert.match(refused.results[0].error, /--accept-minimum-version 1\.6\.0[\s\S]*No files were changed/);
  assert.equal((await read(root, 'config.yaml')).yallaflow.minimumVersion, before);
  assert.equal((await read(root, `work/${id}/knowledge.yaml`)).candidates[0].status, 'proposed');
  const staged = json(run(root, ['knowledge', 'approve-draft', id, draft.id, '--accept-minimum-version', '1.6.0', '--json']));
  assert.equal(staged.results[0].staged, true);
  assert.equal((await read(root, 'config.yaml')).yallaflow.minimumVersion, '1.6.0');
  const frozen = await frozenCli('v1.5.5');
  if (frozen) fails(run(root, ['start', 'Another change'], frozen), /requires YallaFlow >= 1\.6\.0/);
});

async function frozenCli(tag) {
  if (spawnSync('git', ['-C', REPO, 'rev-parse', '-q', '--verify', `refs/tags/${tag}`]).status !== 0) return null;
  const dir = await mkdtemp(path.join(os.tmpdir(), `yf-${tag}-`));
  const archive = spawnSync('sh', ['-c', `git -C "${REPO}" archive ${tag} src resources package.json | tar -x -C "${dir}"`], { encoding: 'utf8' });
  if (archive.status !== 0) return null;
  await symlink(path.join(REPO, 'node_modules'), path.join(dir, 'node_modules'));
  return path.join(dir, 'src', 'cli.js');
}

// PF-0237 independent review: each confirmed finding, reproduced and now refused.
test('review: proposals bind their own evidence; failed applies leave no acknowledgement; folder evidence needs a person', async () => {
  const root = await project();
  await writeFile(path.join(root, 'billing.js'), BILLING.replace('0.15', '0.2'));
  const id = review(root);
  // A failed apply (CTX-0002 also cites docs.md, now deleted) leaves nothing that counts later.
  const { rm } = await import('node:fs/promises');
  await rm(path.join(root, 'docs.md'));
  const p1 = json(run(root, ['knowledge', 'propose-review', id, 'CTX-0002', '--verdict', 'valid', '--reasoning', 'ok', '--json']));
  assert.equal(JSON.parse(run(root, ['knowledge', 'apply-proposal', id, p1.id, '--json']).stdout).results[0].ok, false);
  ok(run(root, ['knowledge', 'decline-proposal', id, p1.id, '--reason', 'no']));
  await writeFile(path.join(root, 'docs.md'), 'Checkout rounds the total.\n');
  fails(run(root, ['knowledge', 'confirm', id, 'CTX-0002']), /review the change in billing\.js/);
  assert.equal(json(run(root, ['knowledge', 'session', 'status', id, '--json'])).acknowledgements.length, 0);
  // A correction's own evidence is bound: changing it after the proposal refuses the apply.
  const p2 = json(run(root, ['knowledge', 'propose-review', id, 'CTX-0001', '--verdict', 'correct', '--reasoning', 'x', '--summary', 'Totals floor.', '--evidence', 'routes.js', '--json']));
  await writeFile(path.join(root, 'routes.js'), `${ROUTES}// changed\n`);
  assert.match(JSON.parse(run(root, ['knowledge', 'apply-proposal', id, p2.id, '--json']).stdout).results[0].error, /Evidence changed after the agent read it: routes\.js/);
});

test('review: drafts cannot be promoted or rejected around the developer; markers, symlinks and verification references', async () => {
  const root = await project();
  const id = intelligence(root);
  const draft = json(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, FLOW), '--json']));
  fails(run(root, ['knowledge', 'promote', id, '--candidate', draft.id]), /approve-draft/);
  fails(run(root, ['knowledge', 'reject', id, '--candidate', draft.id, '--reason', 'x']), /reject-draft/);
  fails(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, { ...FLOW, purpose: 'x <!-- yallaflow-context:end -->' }, 'm.json')]), /HTML comment markers/);
  const outside = await mkdtemp(path.join(os.tmpdir(), 'yf-outside-'));
  await writeFile(path.join(outside, 'secret.txt'), 'x');
  await symlink(outside, path.join(root, 'link'));
  fails(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, { ...FLOW, failures: [], steps: [{ id: 'S1', action: 'x', evidence: ['link/secret.txt'] }] }, 's.json')]), /do not exist in the project: link\/secret\.txt/);
  const long = { kind: 'module', name: 'Billing', responsibility: `${'a'.repeat(980)} password=y`, paths: ['billing.js'], entryPoints: ['billing.js'] };
  ok(run(root, ['knowledge', 'draft', id, '--file', await bodyFile(root, long, 'long.json')]));
});

test('review: a symbol citation on an ordinary fact keeps an older ledger readable; a refused Shared retirement writes nothing', async () => {
  const root = await project();
  await writeFile(path.join(root, 'billing.js'), BILLING.replace('0.15', '0.2'));
  const id = review(root);
  ok(run(root, ['knowledge', 'correct', id, 'CTX-0002', '--summary', 'Tax is 20 percent.', '--evidence', 'billing.js#tax']));
  const ledger = await read(root, 'context/index.yaml');
  assert.ok(ledger.schemaVersion < 3, 'no v3 for a fingerprint alone');
  assert.ok(ledger.facts.every((entry) => entry.evidence.every((item) => item.fingerprint === undefined)));

  const shared = await project({ shared: true });
  const sid = review(shared);
  fails(run(shared, ['knowledge', 'retire', sid, 'CTX-0003', '--reason', 'Removed.']), /No files were changed/);
  const { access } = await import('node:fs/promises');
  await assert.rejects(access(path.join(shared, '.yallaflow', 'work', sid, 'knowledge.yaml')), 'no candidate was written');
});
