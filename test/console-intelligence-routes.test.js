// PF-0238: the console routes of the Project Intelligence Center — the intelligence document, the
// review plan, explicit agent requests (a tracked session, honest delivery), and the developer's
// decisions on drafts and proposals with console provenance.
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
const BILLING = 'export function round(value) {\n  return Math.round(value);\n}\nexport function tax(value) {\n  return value * 0.15;\n}\n';

async function project() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-console-intel-'));
  git(root, ['init', '-q', '-b', 'main']);
  await initWorkspace(root, 'Ci', 'greenfield', 'adaptive');
  assert.equal(run(root, ['investigate', 'Seed facts', '--scope', 'spike']).status, 0);
  await writeFile(path.join(root, 'billing.js'), BILLING);
  await writeFile(path.join(root, 'api.js'), 'import { round } from "./billing.js";\nexport function checkout(cart) {\n  return round(cart.total);\n}\n');
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'base']);
  const commit = git(root, ['rev-parse', 'HEAD']).stdout.trim();
  const ev = { type: 'repository', path: 'billing.js', contentHash: hash(BILLING), gitCommit: commit };
  const make = (id, summary) => ({ id, area: 'business-rule', state: 'current', confidence: 'confirmed', summary, provenance: 'repository', origin: { workId: 'PF-0001', candidateId: `K-${id.slice(-3)}` }, supersedes: [], supersededBy: null, evidence: [ev], history: [{ action: 'introduced', at: '2026-11-01T00:00:00Z', workId: 'PF-0001' }], verifiedAt: '2026-11-01T00:00:00Z', verifiedAtCommit: commit, createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' });
  await writeFile(path.join(root, '.yallaflow', 'context', 'index.yaml'), JSON.stringify({ schemaVersion: 1, facts: [make('CTX-0001', 'Totals round to whole units.'), make('CTX-0002', 'Tax is 15 percent.')], updatedAt: '2026-11-01T00:00:00Z' }));
  assert.equal(run(root, ['context', 'render']).status, 0);
  await writeFile(path.join(root, 'billing.js'), BILLING.replace('0.15', '0.2'));
  return root;
}

test('AC-008/AC-009/AC-010: intelligence and plan reads; an agent request starts a tracked session and is honest about delivery; decisions record console provenance', async () => {
  const root = await project();
  const server = await startConsoleServer({ roots: [root], port: 0 });
  try {
    const auth = { Authorization: `Bearer ${server.token}` };
    const origin = server.url.replace(/\/$/, '');
    const pid = (await (await fetch(`${server.url}api/projects`, { headers: auth })).json()).projects[0].id;
    const get = async (url) => (await fetch(`${server.url}api/p/${pid}/${url}`, { headers: auth })).json();
    const post = (action, body, headers = { ...auth, Origin: origin, 'Content-Type': 'application/json' }) => fetch(`${server.url}api/p/${pid}/knowledge/${action}`, { method: 'POST', headers, body: JSON.stringify(body) });

    const intel = await get('intelligence');
    assert.equal(intel.schema, 'yallaflow.intelligence/1');
    assert.ok(intel.architecture.nodes.length >= 1);
    assert.equal(intel.health.mayBeStale, 2);

    const plan = await get('knowledge/plan?stale=1');
    assert.deepEqual(plan.files.map((group) => [group.path, group.facts]), [['billing.js', ['CTX-0001', 'CTX-0002']]]);

    assert.equal((await post('ask', { task: 'review', stale: true }, { ...auth, 'Content-Type': 'application/json' })).status, 403, 'the Origin is required');
    const asked = await (await post('ask', { task: 'review', stale: true })).json();
    assert.equal(asked.delivery.delivered, false, 'agents are off: nothing pretends to run');
    assert.match(asked.prompt, new RegExp(`knowledge propose-review ${asked.session}`));
    assert.equal(asked.plan.totals.readsSaved, 1);
    const session = (await get('knowledge/session')).session;
    assert.equal(session.id, asked.session);
    assert.deepEqual(session.facts, ['CTX-0001', 'CTX-0002']);

    // The agent records proposals (here through the CLI); the developer applies one and declines one.
    for (const [factId, verdict, extra] of [['CTX-0001', 'valid', []], ['CTX-0002', 'correct', ['--summary', 'Tax is 20 percent.', '--evidence', 'billing.js#tax']]]) {
      assert.equal(run(root, ['knowledge', 'propose-review', asked.session, factId, '--verdict', verdict, '--reasoning', 'Checked billing.js.', ...extra]).status, 0);
    }
    assert.equal((await post('apply-proposal', { session: asked.session, ids: ['P-001'] })).status, 200);
    assert.equal((await post('decline-proposal', { session: asked.session, ids: ['P-002', 'P-001'], reason: 'x' })).status, 400, 'one item at a time with a reason');
    assert.equal((await post('decline-proposal', { session: asked.session, ids: ['P-002'], reason: 'I will correct it myself.' })).status, 200);
    const after = (await get('knowledge/session')).session;
    assert.deepEqual(after.proposals.map((entry) => entry.status), ['applied', 'declined']);
    assert.equal(after.proposals[0].decidedBy.via, 'console');
    assert.equal((await get('facts/CTX-0001')).freshness, 'fresh');

    // A flow request opens the intelligence session; drafts are approved from the console.
    const flows = await (await post('ask', { task: 'flows', focus: 'checkout' })).json();
    assert.notEqual(flows.session, asked.session);
    assert.match(flows.prompt, /Focus requested by the developer: checkout/);
    const body = { kind: 'business-flow', name: 'Checkout', purpose: 'Pay for a cart.', actors: ['Shopper'], steps: [{ id: 'S1', actor: 'Shopper', action: 'Checks out.', evidence: ['api.js#checkout'] }] };
    const file = path.join(os.tmpdir(), `flow-${Date.now()}.json`);
    await writeFile(file, JSON.stringify(body));
    assert.equal(run(root, ['knowledge', 'draft', flows.session, '--file', file]).status, 0);
    const drafts = (await get('knowledge/session?purpose=intelligence')).session.drafts;
    assert.equal(drafts[0].body.name, 'Checkout');
    assert.equal((await post('approve-draft', { session: flows.session, ids: ['nope'] })).status, 400);
    const approved = await (await post('approve-draft', { session: flows.session, ids: [drafts[0].id] })).json();
    assert.equal(approved.result.results[0].ok, true);
    const refreshed = await get('intelligence?refresh=1');
    assert.equal(refreshed.structured.flows[0].body.name, 'Checkout');
    assert.deepEqual(refreshed.structured.flows[0].steps, [{ id: 'S1', evidence: 'unchanged' }]);
    const review = JSON.parse(await readFile(path.join(root, '.yallaflow', 'work', flows.session, 'review.yaml'), 'utf8'));
    assert.equal(review.actions[0].provenance.via, 'console');
  } finally {
    await server.close();
  }
});

test('AC-010: a read-only console refuses agent requests and decisions', async () => {
  const root = await project();
  const server = await startConsoleServer({ roots: [root], port: 0, readOnly: true });
  try {
    const auth = { Authorization: `Bearer ${server.token}` };
    const pid = (await (await fetch(`${server.url}api/projects`, { headers: auth })).json()).projects[0].id;
    for (const action of ['ask', 'approve-draft', 'apply-proposal']) {
      const response = await fetch(`${server.url}api/p/${pid}/knowledge/${action}`, { method: 'POST', headers: { ...auth, Origin: server.url.replace(/\/$/, ''), 'Content-Type': 'application/json' }, body: '{"task":"review"}' });
      assert.equal(response.status, 405, action);
    }
    assert.equal((await (await fetch(`${server.url}api/p/${pid}/intelligence`, { headers: auth })).json()).schema, 'yallaflow.intelligence/1');
  } finally {
    await server.close();
  }
});
