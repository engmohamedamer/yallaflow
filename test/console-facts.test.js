// PF-0223: every project-memory fact is reachable — `context list --json` and the console's
// searched, filtered and paged fact browser (read-only).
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
import { factQuery, filterFacts } from '../src/console/facts.js';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = (cwd, args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });

async function project(n = 30) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-facts-'));
  await initWorkspace(root, 'Facts', 'greenfield', 'adaptive');
  await writeFile(path.join(root, 'README.md'), 'Billing service.\n');
  const ok = `sha256:${createHash('sha256').update('Billing service.\n').digest('hex')}`;
  const areas = ['project', 'architecture', 'convention', 'business-rule'];
  const facts = Array.from({ length: n }, (_, i) => ({
    id: `CTX-${String(i + 1).padStart(4, '0')}`, area: areas[i % areas.length], state: 'current', confidence: i === 2 ? 'unresolved' : 'confirmed',
    summary: i === 7 ? 'Invoices round half up to two decimals.' : `Fact number ${i + 1}.`, provenance: 'repository',
    origin: { workId: `PF-00${String(10 + (i % 3))}` },
    evidence: [{ type: 'repository', path: 'README.md', contentHash: i % 2 ? ok : 'sha256:0000' }], history: []
  }));
  facts.push({ id: 'CTX-0999', area: 'architecture', state: 'superseded', confidence: 'confirmed', summary: 'Old.', provenance: 'repository', supersededBy: 'CTX-0002', evidence: [], history: [] });
  await writeFile(path.join(root, '.yallaflow', 'context', 'index.yaml'), JSON.stringify({ schemaVersion: 2, facts }));
  return root;
}

test('context list --json: every fact with freshness, changed evidence, flags, origins and supersession', async () => {
  const root = await project(6);
  const result = run(root, ['context', 'list', '--json', '--all']);
  assert.equal(result.status, 0, result.stderr);
  const doc = JSON.parse(result.stdout);
  assert.equal(doc.schema, 'yallaflow.context-list/1');
  assert.equal(doc.facts.length, 7, 'with --all, history is included');
  const stale = doc.facts.find((f) => f.id === 'CTX-0001');
  assert.equal(stale.freshness, 'may-be-stale');
  assert.deepEqual(stale.changed, ['README.md']);
  assert.deepEqual(stale.flags, ['may-be-stale']);
  assert.deepEqual(doc.facts.find((f) => f.id === 'CTX-0003').flags, ['unresolved', 'may-be-stale'], 'one fact, two flags');
  assert.equal(doc.facts.find((f) => f.id === 'CTX-0002').freshness, 'fresh');
  assert.equal(doc.facts.find((f) => f.id === 'CTX-0999').supersededBy, 'CTX-0002');
  assert.deepEqual(doc.facts.find((f) => f.id === 'CTX-0999').flags, [], 'history never needs care');
  assert.equal(stale.origins[0].workId, 'PF-0010');
  assert.match(stale.evidence[0].text, /README\.md/);
  assert.equal(JSON.parse(run(root, ['context', 'list', '--json']).stdout).facts.length, 6, 'without --all, only active facts');
  assert.match(run(root, ['context', 'list', '--help']).stdout, /--json/);
});

test('fact browser filter: need care counts each fact once; search covers evidence and work items; pages are bounded', async () => {
  const root = await project(30);
  const doc = JSON.parse(run(root, ['context', 'list', '--json', '--all']).stdout);
  const page = (q) => filterFacts(doc, factQuery(q, doc.areas));
  const care = page({ status: 'care', size: '10' });
  assert.equal(care.counts.care, 15, '15 stale facts; CTX-0003 is unresolved and stale and counts once');
  assert.equal(care.total, 15);
  assert.equal(care.pages, 2);
  assert.equal(care.facts.length, 10);
  assert.equal(page({ status: 'care', size: '10', page: '2' }).facts.length, 5);
  assert.equal(page({ status: 'care', size: '10', page: '99' }).query.page, 2, 'a page past the end is the last page');
  assert.equal(page({ status: 'unresolved' }).total, 1);
  assert.equal(page({ status: 'superseded' }).facts[0].id, 'CTX-0999');
  assert.equal(page({ status: 'active' }).total, 30);
  assert.equal(page({ status: 'all' }).total, 31);
  assert.deepEqual(page({ status: 'active', q: 'half up' }).facts.map((f) => f.id), ['CTX-0008'], 'search covers the text');
  assert.equal(page({ status: 'active', q: 'PF-0012' }).total, 10, 'and the origin work item');
  assert.equal(page({ status: 'active', area: 'business-rule' }).total, 7, 'every area can be listed');
  const bad = factQuery({ status: 'drop table', area: 'nope', size: '9999', page: '-3' }, doc.areas);
  assert.deepEqual([bad.status, bad.area, bad.size, bad.page], ['care', 'all', 25, 1], 'unknown values fall back to defaults');
  assert.equal(factQuery({ q: 'x'.repeat(500) }).q.length, 200);
});

test('console GET /facts: token required, paged and filtered, read-only', async () => {
  const root = await project(30);
  const server = await startConsoleServer({ roots: [root], port: 0 });
  try {
    const headers = { Authorization: `Bearer ${server.token}` };
    const pid = (await (await fetch(`${server.url}api/projects`, { headers })).json()).projects[0].id;
    assert.equal((await fetch(`${server.url}api/p/${pid}/facts`)).status, 401);
    const doc = await (await fetch(`${server.url}api/p/${pid}/facts?status=active&size=10&page=3`, { headers })).json();
    assert.equal(doc.schema, 'yallaflow.console-facts/1');
    assert.equal(doc.total, 30);
    assert.equal(doc.query.page, 3);
    assert.deepEqual(doc.facts.map((f) => f.id), Array.from({ length: 10 }, (_, i) => `CTX-${String(21 + i).padStart(4, '0')}`));
    const post = await fetch(`${server.url}api/p/${pid}/facts`, { method: 'POST', headers: { ...headers, Origin: server.url.replace(/\/$/, ''), 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(post.status, 405, 'no write here');
  } finally {
    await server.close();
  }
});

test('console page: the fact browser replaces the 12-per-area care table and keeps its search focus', async () => {
  const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
  assert.match(app, /api\(`\/api\/p\/\$\{forPid\}\/facts\?\$\{params\}`\)/);
  assert.match(app, /\$\{piReviewBar\(\)\}\$\{factsBrowser\(\)\}/, 'PF-0238: the browser is the Knowledge management section');
  assert.doesNotMatch(app, /careSec/, 'the old table built from 12 facts per area is gone');
  assert.match(app, /document\.activeElement\?\.matches\?\.\('\[data-fx-q\]'\) \? '\[data-fx-q\]'/);
  assert.match(app, /if \(factsView\.pid === forPid && factsView\.seq === seq\)/, 'a slow, older answer never overwrites a newer one');
  assert.match(app, /data-fx-page="\$\{d\.query\.page \+ 1\}" \$\{d\.query\.page >= d\.pages \? 'disabled' : ''\}/);
});
