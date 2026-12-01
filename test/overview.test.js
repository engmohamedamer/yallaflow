// 1.4.0 Project Overview: `yallaflow overview --json` and the console's read route.
// Evidence-based stack detection keeps declared / detected / inferred apart, never reads
// secrets, and the whole read changes nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { initWorkspace } from '../src/core/workspace.js';
import { startConsoleServer } from '../src/console/server.js';
import { composeImages } from '../src/inventory/stack.js';
import { loadSchema, validate } from '../test-support/schema.js';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const OVERVIEW = loadSchema('overview-1.schema.json');
const run = (cwd, args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
function overview(root) {
  const result = run(root, ['overview', '--json']);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const doc = JSON.parse(result.stdout);
  assert.deepEqual(validate(OVERVIEW, doc), []);
  return { doc, raw: result.stdout };
}

async function treeHash(root) {
  const hash = createHash('sha256');
  async function walk(dir) {
    for (const entry of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) {
        hash.update(path.relative(root, full));
        hash.update(await readFile(full));
        hash.update(String((await stat(full)).mtimeMs));
      }
    }
  }
  await walk(root);
  return hash.digest('hex');
}

const SECRET = 'S3cr3t-Value-That-Must-Not-Leak';

// A Laravel + Vite project with Docker services, two Node lockfiles and secrets in .env
// and in the compose environment block.
async function laravelProject() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-overview-'));
  await initWorkspace(root, 'Shop', 'brownfield', 'adaptive');
  await writeFile(path.join(root, 'composer.json'), JSON.stringify({ require: { php: '^8.2', 'laravel/framework': '^11.9' } }));
  await writeFile(path.join(root, 'composer.lock'), '{}');
  await writeFile(path.join(root, 'package.json'), JSON.stringify({ engines: { node: '>=20' }, devDependencies: { vite: '^5.0.0' }, packageManager: 'npm@10.8.1' }));
  await writeFile(path.join(root, 'package-lock.json'), '{}');
  await writeFile(path.join(root, 'yarn.lock'), '');
  await writeFile(path.join(root, '.env'), `APP_KEY=base64:${SECRET}\nDB_PASSWORD=${SECRET}\n`);
  await writeFile(path.join(root, 'docker-compose.yml'), `services:\n  db:\n    image: mysql:8.0\n    environment:\n      MYSQL_ROOT_PASSWORD: ${SECRET}\n  cache:\n    image: "redis:7-alpine"\n  app:\n    image: \${APP_IMAGE}\n`);
  await mkdir(path.join(root, 'app', 'Http'), { recursive: true });
  for (const name of ['User.php', 'Order.php', 'Kernel.php']) await writeFile(path.join(root, 'app', 'Http', name), '<?php\n');
  await mkdir(path.join(root, 'frontend'), { recursive: true });
  await writeFile(path.join(root, 'frontend', 'package.json'), JSON.stringify({ dependencies: { react: '18.3.1' } }));
  await writeFile(path.join(root, 'frontend', 'main.tsx'), 'export {};\n');
  return root;
}

test('overview: evidence-based stack with declared / detected / inferred kept apart; no secret is read', async () => {
  const root = await laravelProject();
  const before = await treeHash(root);
  const { doc, raw } = overview(root);
  assert.equal(raw.includes(SECRET), false, 'neither .env nor compose environment values appear');
  assert.equal(await treeHash(root), before, 'the read changed nothing');

  const find = (component, kind) => doc.stack.entries.find((entry) => entry.component === component && (!kind || entry.kind === kind));
  assert.deepEqual({ ...find('Laravel'), locator: undefined }, { component: 'Laravel', kind: 'framework', basis: 'declared', declared: '^11.9', path: 'composer.json', locator: undefined });
  assert.equal(find('PHP', 'runtime').declared, '^8.2');
  assert.equal(find('Node.js', 'runtime').declared, '>=20');
  assert.equal(find('npm', 'package manager').declared, '10.8.1');
  assert.equal(find('Vite').basis, 'declared');
  assert.equal(find('React').path, 'frontend/package.json');
  assert.deepEqual([find('MySQL').declared, find('MySQL').kind, find('MySQL').basis], ['8.0', 'database', 'declared']);
  assert.deepEqual([find('Redis').declared, find('Redis').kind], ['7-alpine', 'cache']);
  assert.ok(find('container image from a variable'), 'an unresolved image is reported, not guessed');
  assert.equal(find('composer.lock').basis, 'detected');
  assert.equal(find('Docker Compose').basis, 'detected');
  const php = find('PHP', 'language');
  assert.deepEqual([php.basis, php.count], ['inferred', 3]);

  const rootModule = doc.modules.find((module) => module.path === '.');
  assert.deepEqual(rootModule.ecosystems.sort(), ['Node.js', 'PHP']);
  assert.ok(rootModule.frameworks.includes('Laravel'));
  assert.match(rootModule.conflicts.join(' '), /more than one Node\.js lockfile: package-lock\.json, yarn\.lock/);
  assert.deepEqual(doc.modules.find((module) => module.path === 'frontend').frameworks, ['React']);

  assert.equal(doc.understanding.state, 'PROJECT_UNDERSTANDING_REQUIRED');
  assert.match(doc.understanding.ask, /project understanding/i);
  assert.match(doc.understanding.command, /yallaflow baseline start/);
  assert.equal(doc.project.classification.kind, 'brownfield');
  assert.equal(doc.coverage.available, true);
  assert.equal(doc.memory.current, 0);
});

test('overview: greenfield intent, a legacy workspace and a damaged ledger all yield a valid document', async () => {
  const green = await mkdtemp(path.join(os.tmpdir(), 'yf-overview-green-'));
  await initWorkspace(green, 'New', 'greenfield', 'adaptive');
  const g = overview(green).doc;
  assert.equal(g.understanding.state, 'GREENFIELD_UNDERSTANDING_FROM_INTENT');
  assert.deepEqual(g.stack.entries, []);
  assert.deepEqual(g.modules, []);

  const legacy = await mkdtemp(path.join(os.tmpdir(), 'yf-overview-legacy-'));
  spawnSync('cp', ['-a', `${fileURLToPath(new URL('./fixtures/v0.3.6-workspace/', import.meta.url))}.`, legacy]);
  const before = await treeHash(legacy);
  overview(legacy);
  assert.equal(await treeHash(legacy), before, 'a legacy workspace is read without writing');

  await mkdir(path.join(green, '.yallaflow', 'context'), { recursive: true });
  await writeFile(path.join(green, '.yallaflow', 'context', 'index.yaml'), '{ not json');
  const damaged = overview(green).doc;
  assert.equal(damaged.memory.available, false);
  assert.ok(damaged.memory.error);

  const human = run(green, ['overview']);
  assert.equal(human.status, 0, human.stderr);
  assert.match(human.stdout, /Machine-readable: yallaflow overview --json/);
});

test('overview: memory facts come with confidence and mechanical freshness', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-overview-mem-'));
  await initWorkspace(root, 'Mem', 'greenfield', 'adaptive');
  await writeFile(path.join(root, 'README.md'), 'Billing service.\n');
  const ledger = {
    schemaVersion: 2,
    facts: [
      { id: 'CTX-0001', area: 'project', state: 'current', confidence: 'confirmed', summary: 'A billing service.', provenance: 'repository', evidence: [{ type: 'repository', path: 'README.md', contentHash: `sha256:${createHash('sha256').update('Billing service.\n').digest('hex')}` }], history: [] },
      { id: 'CTX-0002', area: 'architecture', state: 'current', confidence: 'inferred', summary: 'One process.', provenance: 'repository', evidence: [{ type: 'repository', path: 'README.md', contentHash: 'sha256:0000' }], history: [] },
      { id: 'CTX-0003', area: 'architecture', state: 'superseded', confidence: 'confirmed', summary: 'Old.', provenance: 'repository', evidence: [], history: [] }
    ]
  };
  await writeFile(path.join(root, '.yallaflow', 'context', 'index.yaml'), JSON.stringify(ledger));
  const { doc } = overview(root);
  assert.equal(doc.memory.current, 2, 'superseded facts are history, not current memory');
  assert.deepEqual(doc.areas.project.facts.map((fact) => [fact.id, fact.freshness]), [['CTX-0001', 'fresh']]);
  assert.deepEqual(doc.areas.architecture.facts.map((fact) => [fact.id, fact.confidence, fact.freshness]), [['CTX-0002', 'inferred', 'may-be-stale']]);
  assert.equal(doc.understanding.state, 'PROJECT_UNDERSTANDING_ESTABLISHED');
});

test('composeImages: tags, digests, quotes and variables', () => {
  assert.deepEqual(composeImages('  image: postgres:16\n  image: "ghcr.io/acme/api:1.2"\n  image: nginx@sha256:abc\n  image: ${X}\n'), [
    { image: 'postgres', tag: '16' },
    { image: 'ghcr.io/acme/api', tag: '1.2' },
    { image: 'nginx', tag: null },
    { image: null, tag: null, unresolved: true }
  ]);
  assert.deepEqual(composeImages('environment:\n  IMAGE_PASSWORD: x\n'), []);
});

test('console: GET overview is token-protected, read-only and returns the contract', async () => {
  const root = await laravelProject();
  const server = await startConsoleServer({ roots: [root], port: 0 });
  try {
    const headers = { Authorization: `Bearer ${server.token}` };
    const pid = (await (await fetch(`${server.url}api/projects`, { headers })).json()).projects[0].id;
    assert.equal((await fetch(`${server.url}api/p/${pid}/overview`)).status, 401);
    const response = await fetch(`${server.url}api/p/${pid}/overview`, { headers });
    assert.equal(response.status, 200);
    const doc = await response.json();
    assert.deepEqual(validate(OVERVIEW, doc), []);
    assert.equal(JSON.stringify(doc).includes(SECRET), false);
    const post = await fetch(`${server.url}api/p/${pid}/overview`, { method: 'POST', headers: { ...headers, Origin: server.url.replace(/\/$/, ''), 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(post.status, 405, 'the overview offers no write');
  } finally {
    await server.close();
  }
});

// PF-0222: one fact is counted once; every area is present; the CLI line and context status agree.
test('overview: need care counts each fact once, all eight areas are present, and the totals add up', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-overview-care-'));
  await initWorkspace(root, 'Care', 'greenfield', 'adaptive');
  await writeFile(path.join(root, 'README.md'), 'Billing service.\n');
  const ok = `sha256:${createHash('sha256').update('Billing service.\n').digest('hex')}`;
  const fact = (id, area, extra = {}, hash = ok) => ({ id, area, state: 'current', confidence: 'confirmed', summary: `${id} summary.`, provenance: 'repository', evidence: [{ type: 'repository', path: 'README.md', contentHash: hash }], history: [], ...extra });
  const ledger = { schemaVersion: 2, facts: [
    fact('CTX-0001', 'architecture', { confidence: 'unresolved' }, 'sha256:0000'), // unresolved AND may be stale: one fact
    fact('CTX-0002', 'project', { state: 'disputed', dispute: { reason: 'x' } }), // disputed, fresh
    fact('CTX-0003', 'convention'), // fresh, in an area the page did not show before
    fact('CTX-0004', 'business-rule', {}, 'sha256:0000'), // may be stale
    fact('CTX-0005', 'architecture', { state: 'superseded', supersededBy: 'CTX-0001' })
  ] };
  await writeFile(path.join(root, '.yallaflow', 'context', 'index.yaml'), JSON.stringify(ledger));
  const { doc } = overview(root);
  const m = doc.memory;
  assert.equal(m.current, 4, 'schema 1: current is every active fact');
  assert.equal(m.facts, 4);
  assert.equal(m.superseded, 1);
  assert.equal(m.fresh + m.mayBeStale + m.staleEvidence + m.unknown, m.facts, 'freshness buckets sum to the active facts');
  assert.equal(m.needsCare, 3, 'CTX-0001 (unresolved and stale) is counted once; CTX-0002 disputed; CTX-0004 stale');
  assert.equal(m.toRevalidate, 3, 'disputed + may be stale, as context status');
  assert.ok(m.mayBeStale + m.staleEvidence + m.disputed + m.unresolved > m.needsCare, 'adding the flags would count CTX-0001 twice');
  for (const area of ['project', 'architecture', 'tech-stack', 'database', 'integration', 'environment', 'convention', 'business-rule']) assert.ok(doc.areas[area], area);
  assert.deepEqual([doc.areas.convention.total, doc.areas['business-rule'].total, doc.areas['business-rule'].needsCare, doc.areas.architecture.needsCare], [1, 1, 1, 1]);
  const human = run(root, ['overview']);
  assert.match(human.stdout, /Project memory: 4 active \(3 current · 1 disputed\) · 2 fresh · 3 to revalidate · 1 unresolved · 3 need care/);
  const status = run(root, ['context', 'status']);
  assert.equal(status.status, 0, status.stderr);
});

test('console: the need-care number comes from the Core, and every area has a label', async () => {
  const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
  assert.match(app, /const careCount = \(m\) => \(m\?\.available \? \(m\.needsCare \?\? \(m\.mayBeStale \?\? 0\) \+ \(m\.staleEvidence \?\? 0\)\) : 0\);/);
  assert.doesNotMatch(app, /\(m\.disputed \?\? 0\) \+ \(m\.unresolved \?\? 0\)/, 'flags are never added together again');
  for (const area of ["convention: { ar: 'الأعراف'", "'business-rule': { ar: 'قواعد العمل'"]) assert.ok(app.includes(area), area);
  assert.match(app, /const AREA_ORDER = \['project', 'architecture', 'business-rule', 'tech-stack', 'database', 'integration', 'environment', 'convention'\];/);
});

// PF-0224: one row per technology, never "(undefined)", fixtures are not modules, services kept.
test('overview: stack components merge sources, a dependency-only language has a null count, fixtures are flagged', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-overview-stack-'));
  await initWorkspace(root, 'Stack', 'greenfield', 'adaptive');
  await writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'app', engines: { node: '>=20' }, devDependencies: { typescript: '^5.4.0' } }));
  await mkdir(path.join(root, 'web'), { recursive: true });
  await writeFile(path.join(root, 'web', 'package.json'), JSON.stringify({ name: 'web', engines: { node: '>=20' } }));
  await mkdir(path.join(root, 'test', 'fixtures', 'old'), { recursive: true });
  await writeFile(path.join(root, 'test', 'fixtures', 'old', 'package.json'), JSON.stringify({ name: 'old', engines: { node: '>=14' } }));
  await writeFile(path.join(root, 'compose.yaml'), 'services:\n  cache:\n    image: redis:7\n');
  await writeFile(path.join(root, 'index.js'), 'export {};\n');
  const { doc } = overview(root);
  const rows = doc.stack.components;
  const node = rows.filter((row) => row.component === 'Node.js' && row.kind === 'runtime');
  assert.equal(node.length, 1, 'Node.js runtime once, not once per manifest');
  assert.deepEqual(node[0].sources.map((src) => src.path).sort(), ['package.json', 'web/package.json'], 'every source kept; the fixture left out');
  const ts = rows.find((row) => row.component === 'TypeScript');
  assert.equal(ts.kind, 'language');
  assert.equal(ts.count, null, 'named by a dependency only: null, never undefined');
  assert.deepEqual(ts.declared, ['^5.4.0']);
  assert.ok(rows.some((row) => row.component === 'Redis' && row.kind === 'cache'), 'cache services are kept');
  assert.equal(doc.modules.find((module) => module.path === 'test/fixtures/old').fixture, true);
  assert.equal(doc.modules.find((module) => module.path === '.').fixture, undefined);
  assert.ok(doc.stack.entries.filter((entry) => entry.component === 'Node.js').length >= 3, 'raw entries are unchanged (Setup compares scans by them)');
  const human = run(root, ['overview']);
  assert.doesNotMatch(human.stdout, /undefined/);
  assert.match(human.stdout, /TypeScript \(declared, no source files counted\)/);
  assert.match(human.stdout, /Test fixtures \(not modules\): test\/fixtures\/old/);
});

test('overview: a .ts file count and the typescript dependency become one TypeScript row', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-overview-ts-'));
  await initWorkspace(root, 'Ts', 'greenfield', 'adaptive');
  await writeFile(path.join(root, 'package.json'), JSON.stringify({ name: 'app', devDependencies: { typescript: '5.4.0' } }));
  await writeFile(path.join(root, 'a.ts'), 'export const a = 1;\n');
  await writeFile(path.join(root, 'b.ts'), 'export const b = 2;\n');
  const ts = overview(root).doc.stack.components.filter((row) => row.component === 'TypeScript');
  assert.equal(ts.length, 1);
  assert.equal(ts[0].count, 2);
  assert.deepEqual(ts[0].declared, ['5.4.0']);
});

test('console: the stack reads merged components, names services, and never prints a missing count', async () => {
  const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
  assert.match(app, /stackRows\(projectOverview\.data\)\.filter\(\(e\) => \['framework', 'runtime', 'database', 'cache', 'queue', 'search'\]\.includes\(e\.kind\)\)/);
  assert.doesNotMatch(app, /\(\$\{l\.count\}\)/, 'no raw l.count interpolation');
  // PF-0238: the Technology stack section prints a count only when one was counted, else a dash.
  assert.match(app, /Number\.isInteger\(c\.count\) \? c\.count : '—'/);
});
