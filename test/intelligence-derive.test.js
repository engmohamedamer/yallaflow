// PF-0236: derived project intelligence — modules, detected dependencies, declared vs imported
// packages, external nodes, fact links, and the read boundaries.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { deriveIntelligence } from '../src/intelligence/derive.js';

async function tree(files) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yf-derive-'));
  for (const [name, body] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, name)), { recursive: true });
    await writeFile(path.join(root, name), body);
  }
  return root;
}

test('AC-001/AC-003: JS modules, detected edges with samples, declared vs imported packages, externals', async () => {
  const root = await tree({
    'package.json': JSON.stringify({ name: 'shop', dependencies: { stripe: '^14.0.0', pg: '^8.0.0', lodash: '^4.0.0' }, devDependencies: { vitest: '^1.0.0' } }),
    'src/billing/invoice.js': "import Stripe from 'stripe';\nimport { db } from '../data/db.js';\nexport const x = 1;\n",
    'src/data/db.js': "const { Pool } = require('pg');\nimport fs from 'node:fs';\nmodule.exports = {};\n",
    'src/api/routes.ts': "import { x } from '../billing/invoice';\n// import nope from 'commented-out';\n",
    'test/invoice.test.js': "import { x } from '../src/billing/invoice.js';\n"
  });
  const doc = await deriveIntelligence(root, { facts: [{ id: 'CTX-0001', paths: ['src/billing/invoice.js'] }] });
  const ids = doc.modules.map((module) => module.id);
  assert.deepEqual(ids, ['src/api', 'src/billing', 'src/data', 'test']);
  const billing = doc.modules.find((module) => module.id === 'src/billing');
  assert.deepEqual(billing.dependsOn, [{ to: 'src/data', weight: 1 }]);
  assert.deepEqual(billing.facts, ['CTX-0001']);
  assert.equal(doc.modules.find((module) => module.id === 'test').kind, 'tests');
  const edge = doc.edges.find((entry) => entry.from === 'src/api');
  assert.equal(edge.basis, 'detected');
  assert.deepEqual(edge.samples[0], { file: 'src/api/routes.ts', import: '../billing/invoice' });
  const dep = Object.fromEntries(doc.dependencies.map((entry) => [entry.name, entry.used]));
  assert.deepEqual(dep, { lodash: false, pg: true, stripe: true, vitest: false });
  assert.ok(!doc.dependencies.some((entry) => entry.name === 'commented-out'));
  const ext = Object.fromEntries(doc.externals.map((node) => [node.label, node]));
  assert.equal(ext.Stripe.kind, 'integration');
  assert.deepEqual(ext.Stripe.usedBy, ['src/billing']);
  assert.equal(ext.PostgreSQL.kind, 'database');
});

test('AC-001/AC-002: Python relative and absolute imports, PHP PSR-4, and languages without import parsing', async () => {
  const root = await tree({
    'requirements.txt': 'Django>=4\nrequests\n',
    'app/orders/views.py': 'from .models import Order\nfrom app.payments import charge\nimport requests\n',
    'app/orders/models.py': 'x = 1\n',
    'app/payments/__init__.py': 'def charge(): pass\n',
    'web/composer.json': JSON.stringify({ require: { 'stripe/stripe-php': '^10' }, autoload: { 'psr-4': { 'App\\': 'app/' } } }),
    'web/app/Http/Controllers/PayController.php': '<?php\nuse App\\Services\\Billing;\nuse Stripe\\StripeClient;\n',
    'web/app/Services/Billing.php': '<?php\nclass Billing {}\n',
    'tools/build.rb': 'puts 1\n'
  });
  const doc = await deriveIntelligence(root);
  const byId = Object.fromEntries(doc.modules.map((module) => [module.id, module]));
  assert.deepEqual(byId['app/orders'].dependsOn, [{ to: 'app/payments', weight: 1 }]);
  assert.deepEqual(byId['web/app/Http'].dependsOn, [{ to: 'web/app/Services', weight: 1 }]);
  assert.equal(byId.tools.dependencyData, 'none', 'Ruby is listed but has no dependency data');
  assert.deepEqual(doc.scan.unparsed, [{ extension: '.rb', files: 1 }]);
  assert.equal(doc.dependencies.find((entry) => entry.name === 'requests').used, true);
  assert.equal(doc.dependencies.find((entry) => entry.name === 'Django').used, null, 'an unmatched Python distribution is unknown, not unused');
  assert.ok(doc.externals.some((node) => node.label === 'Stripe'));
});

test('AC-004/AC-005: ignored directories, fixtures, symlinks and non-source files are never read; the walk reports truncation', async () => {
  const root = await tree({
    'src/a/x.js': "import y from '../b/y.js';\n",
    'src/b/y.js': 'export default 1;\n',
    'node_modules/pkg/index.js': 'export default 1;\n',
    'test/fixtures/app/src/z.js': 'export default 1;\n',
    '.env': 'SECRET=value\n',
    'src/a/notes.txt': 'not source\n'
  });
  await symlink(path.join(root, 'src/b'), path.join(root, 'src/link'));
  const doc = await deriveIntelligence(root);
  assert.deepEqual(doc.modules.map((module) => module.id), ['src/a', 'src/b']);
  assert.equal(doc.scan.sourceFiles, 2);
  assert.equal(doc.scan.skipped.symlinks, 1);
  assert.equal(doc.scan.skipped.fixtures, 1);
  assert.equal(doc.scan.truncated, false);
  assert.ok(!JSON.stringify(doc).includes('SECRET'));
});
