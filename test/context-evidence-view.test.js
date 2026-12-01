// PF-0230: reading a fact's evidence for review — `context show --json`, `context diff`, and
// the console's read routes. Local-first: real content for the developer, secrets masked by
// default with an explicit reveal, existing boundaries kept (evidence only, inside the
// project, no secret files, no binary text), honest paging and unavailable history.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, stat, symlink, writeFile } from 'node:fs/promises';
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
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-evidence-'));
  await initWorkspace(root, 'Ev', 'greenfield', 'adaptive');
  const files = {
    'app.js': 'export const a = 1;\n',
    'stable.js': 'export const b = 2;\n',
    'big.js': Array.from({ length: 10 }, (_, i) => `line ${i}`).join('\n') + '\n',
    '.env': 'TOKEN=abc\n',
    'server.key': 'KEY\n',
    'logo.bin': Buffer.from([0, 1, 2, 3, 0, 255])
  };
  for (const [name, body] of Object.entries(files)) await writeFile(path.join(root, name), body);
  git(root, ['init', '-q']);
  git(root, ['add', '-A']);
  git(root, ['commit', '-qm', 'base']);
  const commit = git(root, ['rev-parse', 'HEAD']).stdout.trim();
  const ev = (name, extra = {}) => ({ type: 'repository', path: name, contentHash: hash(files[name]), gitCommit: commit, ...extra });
  const facts = [
    { id: 'CTX-0001', area: 'architecture', state: 'current', confidence: 'confirmed', summary: 'App config.', provenance: 'repository', evidence: [ev('app.js'), ev('stable.js')], history: [{ action: 'introduced', at: '2026-11-01T00:00:00Z', workId: 'PF-0001' }], verifiedAt: '2026-11-01T00:00:00Z', verifiedAtCommit: commit },
    { id: 'CTX-0002', area: 'architecture', state: 'current', confidence: 'confirmed', summary: 'Big file.', provenance: 'repository', evidence: [ev('big.js')], history: [] },
    { id: 'CTX-0003', area: 'environment', state: 'current', confidence: 'confirmed', summary: 'Secrets live in .env and server.key.', provenance: 'repository', evidence: [ev('.env'), ev('server.key'), ev('logo.bin')], history: [] },
    { id: 'CTX-0004', area: 'architecture', state: 'current', confidence: 'confirmed', summary: 'No history.', provenance: 'repository', evidence: [{ type: 'repository', path: 'app.js', contentHash: hash(files['app.js']) }, { type: 'repository', path: 'stable.js', contentHash: hash(files['stable.js']), gitCommit: 'f'.repeat(40) }], history: [] },
    { id: 'CTX-0005', area: 'architecture', state: 'current', confidence: 'confirmed', summary: 'Linked.', provenance: 'repository', evidence: [{ type: 'repository', path: 'outside-link.txt', gitCommit: commit }, { type: 'repository', path: '../escape.txt', gitCommit: commit }], history: [] }
  ];
  await writeFile(path.join(root, '.yallaflow', 'context', 'index.yaml'), JSON.stringify({ schemaVersion: 2, facts }));
  // Changes after the facts were verified.
  await writeFile(path.join(root, 'app.js'), 'export const a = 1;\nexport const API_KEY = "sk-live-0123456789abcdef0123";\n');
  await writeFile(path.join(root, 'big.js'), Array.from({ length: 1000 }, (_, i) => `new line ${i}`).join('\n') + '\n');
  const outside = await mkdtemp(path.join(os.tmpdir(), 'yf-outside-'));
  await writeFile(path.join(outside, 'secret.txt'), 'outside\n');
  await symlink(path.join(outside, 'secret.txt'), path.join(root, 'outside-link.txt'));
  return { root, commit };
}

const json = (root, args) => {
  const result = run(root, args);
  return { status: result.status, doc: JSON.parse(result.stdout || '{}'), stderr: result.stderr };
};

async function stateTree(root) {
  const out = [];
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else out.push(`${path.relative(root, full)}:${(await stat(full)).mtimeMs}`);
    }
  }
  await walk(path.join(root, '.yallaflow'));
  return out.sort().join('\n');
}

test('AC-001: context show --json gives each evidence file its own status, revision and change size, plus lineage and history', async () => {
  const { root, commit } = await project();
  const { status, doc } = json(root, ['context', 'show', 'CTX-0001', '--json']);
  assert.equal(status, 0);
  assert.equal(doc.schema, 'yallaflow.fact-detail/1');
  assert.equal(doc.freshness, 'may-be-stale');
  const [changed, same] = doc.evidence;
  assert.deepEqual([changed.path, changed.status, changed.base, changed.lines], ['app.js', 'changed', commit, { added: 1, removed: 0 }]);
  assert.deepEqual([same.path, same.status, same.lines], ['stable.js', 'unchanged', null]);
  assert.equal(doc.history[0].action, 'introduced');
  assert.ok(Array.isArray(doc.lineage));
  assert.equal(doc.evidence.find((e) => e.path === '.env'), undefined);
  assert.equal(json(root, ['context', 'show', 'CTX-0003', '--json']).doc.evidence.find((e) => e.path === '.env').secretFile, true);
});

test('AC-002/AC-004: the diff masks secret values by default, reveals them on request, carries its revision, and writes nothing', async () => {
  const { root, commit } = await project();
  const before = await stateTree(root);
  const masked = json(root, ['context', 'diff', 'CTX-0001', 'app.js', '--json']).doc;
  assert.equal(masked.kind, 'diff');
  assert.ok(masked.lines.some((line) => line.startsWith('+') && line.includes('API_KEY')), 'the change is shown');
  assert.ok(!masked.lines.join('\n').includes('sk-live-0123456789abcdef0123'), 'the value is masked by default');
  assert.equal(masked.masked, 1);
  assert.equal(masked.revealed, false);
  const revealed = json(root, ['context', 'diff', 'CTX-0001', 'app.js', '--json', '--reveal']).doc;
  assert.ok(revealed.lines.join('\n').includes('sk-live-0123456789abcdef0123'), 'reveal shows the developer their own file');
  assert.equal(revealed.revealed, true);
  assert.equal(masked.revision.base, commit);
  assert.match(masked.revision.currentHash, /^sha256:[0-9a-f]{64}$/);
  assert.match(masked.revision.diffHash, /^sha256:/);
  assert.equal(await stateTree(root), before, 'nothing under .yallaflow changed');
  await writeFile(path.join(root, 'app.js'), 'export const a = 3;\n');
  assert.notEqual(json(root, ['context', 'diff', 'CTX-0001', 'app.js', '--json']).doc.revision.currentHash, masked.revision.currentHash, 'a new change is a new revision');
  const plain = run(root, ['context', 'diff', 'CTX-0001', 'stable.js']);
  assert.match(plain.stdout, /has not changed since/);
});

test('AC-003: refusals (not evidence, escape, symlink out, secret files, binary) and honest pages and history', async () => {
  const { root } = await project();
  const refuse = (id, file, code) => {
    const result = json(root, ['context', 'diff', id, file, '--json']);
    assert.equal(result.status, 1, `${file} refused`);
    assert.equal(result.doc.error.code, code, file);
  };
  refuse('CTX-0001', 'big.js', 'EVIDENCE_NOT_CITED');
  refuse('CTX-0005', '../escape.txt', 'EVIDENCE_PATH_INVALID');
  refuse('CTX-0005', 'outside-link.txt', 'EVIDENCE_OUTSIDE_PROJECT');
  refuse('CTX-0003', '.env', 'EVIDENCE_SECRET_FILE');
  refuse('CTX-0003', 'server.key', 'EVIDENCE_SECRET_FILE');
  const binary = json(root, ['context', 'diff', 'CTX-0003', 'logo.bin', '--json']).doc;
  assert.equal(binary.kind, 'binary');
  assert.deepEqual(binary.lines, []);
  const page1 = json(root, ['context', 'diff', 'CTX-0002', 'big.js', '--json']).doc;
  assert.equal(page1.lines.length, 400);
  assert.equal(page1.truncated, true);
  const total = page1.totalLines;
  const page3 = json(root, ['context', 'diff', 'CTX-0002', 'big.js', '--json', '--offset', '800']).doc;
  assert.equal(page3.offset, 800);
  assert.equal(page3.lines.length, total - 800);
  assert.equal(page3.truncated, false);
  assert.equal(page3.remaining, 0);
  assert.match(run(root, ['context', 'diff', 'CTX-0002', 'big.js']).stdout, /more line\(s\): add --offset 400/);
  const noBase = json(root, ['context', 'diff', 'CTX-0004', 'app.js', '--json']).doc;
  assert.equal(noBase.kind, 'current');
  assert.match(noBase.note, /No revision was recorded/);
  const gone = json(root, ['context', 'diff', 'CTX-0004', 'stable.js', '--json']).doc;
  assert.equal(gone.kind, 'current');
  assert.match(gone.note, /is not in this repository/);
});

test('AC-005: console read routes need the token, return the CLI documents uncached, and offer no write', async () => {
  const { root } = await project();
  const server = await startConsoleServer({ roots: [root], port: 0 });
  try {
    const headers = { Authorization: `Bearer ${server.token}` };
    const pid = (await (await fetch(`${server.url}api/projects`, { headers })).json()).projects[0].id;
    assert.equal((await fetch(`${server.url}api/p/${pid}/facts/CTX-0001`)).status, 401);
    const detail = await fetch(`${server.url}api/p/${pid}/facts/CTX-0001`, { headers });
    assert.equal(detail.headers.get('cache-control'), 'no-store');
    assert.equal((await detail.json()).schema, 'yallaflow.fact-detail/1');
    const diff = await fetch(`${server.url}api/p/${pid}/facts/CTX-0001/diff?path=app.js`, { headers });
    assert.equal(diff.headers.get('cache-control'), 'no-store');
    const doc = await diff.json();
    assert.equal(doc.kind, 'diff');
    assert.ok(!JSON.stringify(doc).includes('sk-live-0123456789abcdef0123'));
    const shown = await (await fetch(`${server.url}api/p/${pid}/facts/CTX-0001/diff?path=app.js&reveal=1`, { headers })).json();
    assert.ok(JSON.stringify(shown).includes('sk-live-0123456789abcdef0123'));
    assert.equal((await (await fetch(`${server.url}api/p/${pid}/facts/CTX-0003/diff?path=.env`, { headers })).json()).error.code, 'EVIDENCE_SECRET_FILE', 'the refusal reason reaches the page');
    assert.equal((await (await fetch(`${server.url}api/p/${pid}/facts/nope/diff?path=app.js`, { headers })).json()).error.code, 'INVALID');
    const post = await fetch(`${server.url}api/p/${pid}/facts/CTX-0001/diff?path=app.js`, { method: 'POST', headers: { ...headers, Origin: server.url.replace(/\/$/, ''), 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(post.status, 405);
  } finally {
    await server.close();
  }
});
