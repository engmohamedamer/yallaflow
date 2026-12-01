// PF-0236: derived project intelligence. A deterministic, read-only view of what the code itself
// says: modules grouped by source root, dependencies between them from import statements, the
// external packages and services they use, and a consolidated technology stack that separates
// what manifests declare from what source files actually import. No AI, nothing stored: the
// result is computed on read for the checkout being viewed (a lane is its own checkout).
//
// Boundaries:
// - Only files with a recognised source extension are read, capped by count and size; .env,
//   key files and every non-source file are never opened. Ignored directories (node_modules,
//   vendor, dist, .git, .yallaflow …), test fixtures and symbolic links are skipped.
// - Every relationship carries its basis. Here it is always `detected` (from code); approved
//   module facts add `verified` relationships later (src/intelligence/collect.js).
// - Languages without import parsing still list their modules and say they have no dependency
//   data. Nothing is guessed.
import { lstat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { IGNORED_DIRECTORIES, SOURCE_CODE_EXTENSIONS } from '../inventory/constants.js';
import { isFixturePath } from '../overview/collect.js';

export const MAX_SOURCE_FILES = 8000;
export const MAX_FILE_BYTES = 256 * 1024;
const IGNORED = new Set(IGNORED_DIRECTORIES);
const SOURCE = new Set(SOURCE_CODE_EXTENSIONS);
const SOURCE_ROOTS = new Set(['src', 'app', 'lib', 'source', 'server', 'client', 'internal', 'pkg', 'cmd']);
const MULTI_ROOTS = new Set(['packages', 'apps', 'services', 'modules']);
const TEST_DIR = /(^|\/)(tests?|__tests__|spec|specs|e2e|test-support)(\/|$)/;
const PARSED = { js: 'JavaScript/TypeScript', py: 'Python', php: 'PHP', go: 'Go' };
const PARSER = {
  '.js': 'js', '.mjs': 'js', '.cjs': 'js', '.jsx': 'js', '.ts': 'js', '.tsx': 'js', '.vue': 'js', '.svelte': 'js',
  '.py': 'py', '.php': 'php', '.go': 'go'
};
const JS_RESOLVE = ['', '.js', '.ts', '.tsx', '.jsx', '.mjs', '.cjs', '.vue', '.svelte', '/index.js', '/index.ts', '/index.tsx', '/index.jsx', '/index.mjs'];
const NODE_BUILTINS = new Set(['assert', 'buffer', 'child_process', 'cluster', 'crypto', 'dgram', 'dns', 'events', 'fs', 'fs/promises', 'http', 'http2', 'https', 'net', 'os', 'path', 'perf_hooks', 'process', 'querystring', 'readline', 'stream', 'string_decoder', 'timers', 'tls', 'tty', 'url', 'util', 'v8', 'vm', 'worker_threads', 'zlib', 'module', 'inspector', 'async_hooks', 'constants', 'punycode', 'sys', 'test']);

// Known packages and services → an architecture node. Only names that unambiguously identify
// a datastore, cache, queue, search engine or external integration; anything else stays a
// plain dependency.
const KNOWN_PACKAGES = [
  [/^(pg|postgres|pg-promise|@neondatabase\/serverless|psycopg2?(-binary)?|asyncpg)$/, 'PostgreSQL', 'database'],
  [/^(mysql2?|mariadb|pymysql|mysqlclient)$/, 'MySQL', 'database'],
  [/^(mongodb|mongoose|pymongo|motor)$/, 'MongoDB', 'database'],
  [/^(sqlite3|better-sqlite3)$/, 'SQLite', 'database'],
  [/^(@prisma\/client|prisma)$/, 'Prisma ORM', 'orm'],
  [/^(typeorm|sequelize|knex|drizzle-orm|sqlalchemy|django|doctrine\/orm)$/, null, 'orm'],
  [/^(redis|ioredis|@redis\/client|predis\/predis)$/, 'Redis', 'cache'],
  [/^(memcached|pymemcache)$/, 'Memcached', 'cache'],
  [/^(amqplib|amqp-connection-manager|pika|php-amqplib\/php-amqplib)$/, 'RabbitMQ', 'queue'],
  [/^(bull|bullmq|bee-queue)$/, 'Redis queue', 'queue'],
  [/^(kafkajs|kafka-python|confluent-kafka)$/, 'Kafka', 'queue'],
  [/^(celery)$/, 'Celery', 'queue'],
  [/^(@elastic\/elasticsearch|elasticsearch)$/, 'Elasticsearch', 'search'],
  [/^(@opensearch-project\/opensearch|opensearch-py)$/, 'OpenSearch', 'search'],
  [/^(meilisearch)$/, 'Meilisearch', 'search'],
  [/^(algoliasearch)$/, 'Algolia', 'search'],
  [/^(stripe|stripe\/stripe-php)$/, 'Stripe', 'integration'],
  [/^(@paypal\/.+|paypal-rest-sdk|paypalrestsdk)$/, 'PayPal', 'integration'],
  [/^(twilio|twilio\/sdk)$/, 'Twilio', 'integration'],
  [/^(@sendgrid\/mail|sendgrid)$/, 'SendGrid', 'integration'],
  [/^(nodemailer|phpmailer\/phpmailer)$/, 'Email (SMTP)', 'integration'],
  [/^(@aws-sdk\/client-s3|aws-sdk|boto3|aws\/aws-sdk-php)$/, 'AWS', 'integration'],
  [/^(@google-cloud\/.+|google-cloud-.+)$/, 'Google Cloud', 'integration'],
  [/^(firebase|firebase-admin)$/, 'Firebase', 'integration'],
  [/^(@slack\/.+|slack-sdk|slack_sdk)$/, 'Slack', 'integration'],
  [/^(@sentry\/.+|sentry-sdk)$/, 'Sentry', 'integration']
];
export function knownPackage(name) {
  for (const [pattern, label, kind] of KNOWN_PACKAGES) if (pattern.test(name)) return { label: label ?? name, kind };
  return null;
}

const posix = (value) => value.split(path.sep).join('/');
const extOf = (name) => {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : '';
};

// → [{ path, ext, size }] for recognised source files, bounded.
async function walkSources(root) {
  const files = [];
  const skipped = { symlinks: 0, ignoredDirectories: 0, fixtures: 0, unreadable: 0 };
  let truncated = false;
  const queue = [''];
  outer: while (queue.length) {
    const relative = queue.shift();
    let entries;
    try {
      entries = await readdir(path.join(root, relative), { withFileTypes: true });
    } catch {
      skipped.unreadable += 1;
      continue;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink()) { skipped.symlinks += 1; continue; }
      if (entry.isDirectory()) {
        if (IGNORED.has(entry.name) || entry.name.startsWith('.')) { skipped.ignoredDirectories += 1; continue; }
        if (isFixturePath(`${child}/`)) { skipped.fixtures += 1; continue; }
        queue.push(child);
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = extOf(entry.name);
      if (!SOURCE.has(ext)) continue;
      if (files.length >= MAX_SOURCE_FILES) { truncated = true; break outer; }
      files.push({ path: child, ext });
    }
  }
  return { files, skipped, truncated };
}

// Applications: a directory with a manifest. The module key of a file is computed inside the
// application that contains it.
const MANIFESTS = ['package.json', 'composer.json', 'pyproject.toml', 'requirements.txt', 'setup.py', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle', 'build.gradle.kts', 'Gemfile', 'pubspec.yaml', 'mix.exs'];

async function readJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}
async function readText(file, limit = MAX_FILE_BYTES) {
  const info = await lstat(file);
  if (!info.isFile() || info.size > limit) return null;
  return readFile(file, 'utf8');
}

function moduleKeyFor(file, appDir) {
  const inner = appDir ? file.slice(appDir.length + 1) : file;
  const parts = inner.split('/');
  const prefix = appDir ? `${appDir}/` : '';
  if (parts.length === 1) return { key: appDir || '.', depth: 0 };
  if (SOURCE_ROOTS.has(parts[0]) && parts.length > 2) return { key: `${prefix}${parts[0]}/${parts[1]}`, depth: 2 };
  if (SOURCE_ROOTS.has(parts[0])) return { key: `${prefix}${parts[0]}`, depth: 1 };
  return { key: `${prefix}${parts[0]}`, depth: 1 };
}

// ---------- import extraction (specifiers only; no evaluation) ----------
const JS_IMPORT = /(?:^|[^\w$.])(?:import\s+(?:[^'"`;]*?\s+from\s+)?|export\s+[^'"`;]*?\s+from\s+|require\s*\(\s*|import\s*\(\s*)['"]([^'"\n]+)['"]/g;
function jsSpecifiers(text) {
  const out = new Set();
  const stripped = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
  for (const match of stripped.matchAll(JS_IMPORT)) out.add(match[1]);
  return [...out];
}
function pySpecifiers(text) {
  const out = new Set();
  for (const line of text.split('\n')) {
    const from = /^\s*from\s+(\.*[\w.]*)\s+import\s+/.exec(line);
    if (from) { out.add(from[1]); continue; }
    const imp = /^\s*import\s+([\w.]+(?:\s*,\s*[\w.]+)*)/.exec(line);
    if (imp) for (const name of imp[1].split(',')) out.add(name.trim().split(/\s+/)[0]);
  }
  return [...out];
}
function phpSpecifiers(text) {
  const out = new Set();
  for (const match of text.matchAll(/^\s*use\s+(?:function\s+|const\s+)?([A-Za-z_\\][\w\\]*)/gm)) out.add(match[1].replace(/^\\/, ''));
  return [...out];
}
function goSpecifiers(text) {
  const out = new Set();
  const block = /import\s*\(([\s\S]*?)\)/g;
  for (const match of text.matchAll(block)) for (const spec of match[1].matchAll(/"([^"]+)"/g)) out.add(spec[1]);
  for (const match of text.matchAll(/import\s+(?:\w+\s+)?"([^"]+)"/g)) out.add(match[1]);
  return [...out];
}

const packageOf = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);

export async function deriveIntelligence(root, { facts = [] } = {}) {
  const walk = await walkSources(root);
  const fileSet = new Set(walk.files.map((file) => file.path));

  // Applications (manifests), nearest first.
  const apps = new Map();
  const appQueue = [''];
  const seenDirs = new Set(walk.files.map((file) => path.posix.dirname(file.path)));
  const candidateDirs = new Set(['']);
  for (const dir of seenDirs) {
    const parts = dir === '.' ? [] : dir.split('/');
    for (let i = 0; i <= Math.min(parts.length, 3); i++) candidateDirs.add(parts.slice(0, i).join('/'));
  }
  appQueue.push(...candidateDirs);
  for (const dir of candidateDirs) {
    for (const name of MANIFESTS) {
      const relative = dir ? `${dir}/${name}` : name;
      if (isFixturePath(relative)) continue;
      try {
        const info = await lstat(path.join(root, relative));
        if (!info.isFile()) continue;
      } catch {
        continue;
      }
      const app = apps.get(dir) ?? { path: dir || '.', manifests: [], name: null, declared: new Map(), psr4: [], goModule: null };
      app.manifests.push(relative);
      if (name === 'package.json') {
        const doc = await readJson(path.join(root, relative));
        if (doc) {
          app.name = app.name ?? doc.name ?? null;
          for (const group of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
            for (const [pkg, version] of Object.entries(doc[group] ?? {})) app.declared.set(pkg, { name: pkg, version: String(version), dev: group === 'devDependencies', manifest: relative, ecosystem: 'npm' });
          }
        }
      } else if (name === 'composer.json') {
        const doc = await readJson(path.join(root, relative));
        if (doc) {
          app.name = app.name ?? doc.name ?? null;
          for (const group of ['require', 'require-dev']) {
            for (const [pkg, version] of Object.entries(doc[group] ?? {})) if (pkg.includes('/')) app.declared.set(pkg, { name: pkg, version: String(version), dev: group === 'require-dev', manifest: relative, ecosystem: 'composer' });
          }
          for (const [ns, dirs] of Object.entries({ ...(doc.autoload?.['psr-4'] ?? {}), ...(doc['autoload-dev']?.['psr-4'] ?? {}) })) {
            for (const target of [].concat(dirs)) app.psr4.push({ ns: ns.replace(/\\+$/, ''), dir: posix(path.posix.join(dir, String(target))).replace(/\/$/, '') });
          }
        }
      } else if (name === 'requirements.txt') {
        const text = await readText(path.join(root, relative)).catch(() => null);
        for (const line of (text ?? '').split('\n')) {
          const match = /^\s*([A-Za-z0-9][\w.-]*)\s*(?:\[[^\]]*\])?\s*([<>=!~].*)?$/.exec(line.replace(/#.*/, ''));
          if (match) app.declared.set(match[1].toLowerCase(), { name: match[1], version: (match[2] ?? '').trim() || null, dev: false, manifest: relative, ecosystem: 'pip' });
        }
      } else if (name === 'pyproject.toml') {
        const text = await readText(path.join(root, relative)).catch(() => null);
        const deps = /\bdependencies\s*=\s*\[([\s\S]*?)\]/.exec(text ?? '');
        for (const spec of deps ? deps[1].matchAll(/["']([A-Za-z0-9][\w.-]*)([^"']*)["']/g) : []) app.declared.set(spec[1].toLowerCase(), { name: spec[1], version: spec[2].trim() || null, dev: false, manifest: relative, ecosystem: 'pip' });
      } else if (name === 'go.mod') {
        const text = await readText(path.join(root, relative)).catch(() => null);
        app.goModule = /^module\s+(\S+)/m.exec(text ?? '')?.[1] ?? null;
        for (const match of (text ?? '').matchAll(/^\s*(?:require\s+)?([a-z0-9.-]+\.[a-z]+\/[^\s]+)\s+(v[^\s]+)/gm)) app.declared.set(match[1], { name: match[1], version: match[2], dev: false, manifest: relative, ecosystem: 'go' });
      }
      apps.set(dir, app);
    }
  }
  const appDirs = [...apps.keys()].sort((a, b) => b.length - a.length);
  const appOf = (file) => appDirs.find((dir) => !dir || file.startsWith(`${dir}/`)) ?? '';

  // Modules.
  const modules = new Map();
  const moduleOfFile = new Map();
  for (const file of walk.files) {
    const appDir = appOf(file.path);
    const { key } = moduleKeyFor(file.path, appDir);
    const module = modules.get(key) ?? { id: key, path: key, name: key.split('/').pop() === '.' ? path.basename(root) : key.split('/').pop(), app: appDir || '.', files: [], languages: {}, kind: TEST_DIR.test(`${key}/`) ? 'tests' : 'code' };
    module.files.push(file.path);
    const language = PARSED[PARSER[file.ext]] ?? file.ext.slice(1);
    module.languages[language] = (module.languages[language] ?? 0) + 1;
    modules.set(key, module);
    moduleOfFile.set(file.path, key);
  }

  // Imports → edges, package use.
  const edges = new Map();
  const packageUse = new Map(); // `${app}\u0000${pkg}` → Set(module)
  const unparsed = new Map();
  let parsedFiles = 0;
  let unreadable = 0;
  const addEdge = (from, to, file, spec) => {
    if (!to || from === to) return;
    const key = `${from}\u0000${to}`;
    const edge = edges.get(key) ?? { from, to, weight: 0, basis: 'detected', samples: [] };
    edge.weight += 1;
    if (edge.samples.length < 3) edge.samples.push({ file, import: spec });
    edges.set(key, edge);
  };
  const usePackage = (appDir, pkg, moduleKey) => {
    const key = `${appDir}\u0000${pkg}`;
    if (!packageUse.has(key)) packageUse.set(key, new Set());
    packageUse.get(key).add(moduleKey);
  };
  for (const file of walk.files) {
    const parser = PARSER[file.ext];
    const moduleKey = moduleOfFile.get(file.path);
    if (!parser) {
      unparsed.set(file.ext, (unparsed.get(file.ext) ?? 0) + 1);
      continue;
    }
    let text;
    try {
      text = await readText(path.join(root, file.path));
    } catch {
      text = null;
    }
    if (text === null) { unreadable += 1; continue; }
    parsedFiles += 1;
    const appDir = appOf(file.path);
    const dir = path.posix.dirname(file.path);
    if (parser === 'js') {
      for (const spec of jsSpecifiers(text)) {
        if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('@/') || spec.startsWith('~/')) {
          const base = spec.startsWith('.') ? path.posix.normalize(path.posix.join(dir, spec)) : spec.startsWith('/') ? spec.slice(1) : path.posix.join(appDir, 'src', spec.slice(2));
          const target = JS_RESOLVE.map((suffix) => base + suffix).find((candidate) => fileSet.has(candidate));
          if (target) addEdge(moduleKey, moduleOfFile.get(target), file.path, spec);
          continue;
        }
        const bare = spec.replace(/^node:/, '');
        if (spec.startsWith('node:') || NODE_BUILTINS.has(bare) || NODE_BUILTINS.has(bare.split('/')[0])) continue;
        usePackage(appDir, packageOf(spec), moduleKey);
      }
    } else if (parser === 'py') {
      for (const spec of pySpecifiers(text)) {
        if (spec.startsWith('.')) {
          const dots = spec.match(/^\.+/)[0].length;
          let base = dir;
          for (let i = 1; i < dots; i++) base = path.posix.dirname(base);
          const rest = spec.slice(dots).replace(/\./g, '/');
          const target = [`${base}/${rest}.py`, `${base}/${rest}/__init__.py`].map((p) => path.posix.normalize(p)).find((candidate) => fileSet.has(candidate));
          if (target) addEdge(moduleKey, moduleOfFile.get(target), file.path, spec);
          continue;
        }
        const asPath = spec.replace(/\./g, '/');
        const bases = [appDir, appDir ? `${appDir}/src` : 'src'].filter((value, index, list) => list.indexOf(value) === index);
        const target = bases.flatMap((base) => [`${base ? `${base}/` : ''}${asPath}.py`, `${base ? `${base}/` : ''}${asPath}/__init__.py`]).find((candidate) => fileSet.has(candidate));
        if (target) addEdge(moduleKey, moduleOfFile.get(target), file.path, spec);
        else usePackage(appDir, spec.split('.')[0].toLowerCase(), moduleKey);
      }
    } else if (parser === 'php') {
      const app = apps.get(appDir);
      for (const spec of phpSpecifiers(text)) {
        const mapping = (app?.psr4 ?? []).filter((entry) => spec === entry.ns || spec.startsWith(`${entry.ns}\\`)).sort((a, b) => b.ns.length - a.ns.length)[0];
        if (mapping) {
          const target = `${mapping.dir}/${spec.slice(mapping.ns.length + 1).replace(/\\/g, '/')}.php`.replace(/^\.\//, '');
          if (fileSet.has(target)) addEdge(moduleKey, moduleOfFile.get(target), file.path, spec);
          continue;
        }
        usePackage(appDir, spec.split('\\')[0].toLowerCase(), moduleKey);
      }
    } else if (parser === 'go') {
      const app = apps.get(appDir);
      for (const spec of goSpecifiers(text)) {
        if (app?.goModule && spec.startsWith(`${app.goModule}/`)) {
          const targetDir = path.posix.join(appDir, spec.slice(app.goModule.length + 1));
          const target = walk.files.find((candidate) => path.posix.dirname(candidate.path) === targetDir);
          if (target) addEdge(moduleKey, moduleOfFile.get(target.path), file.path, spec);
          continue;
        }
        if (spec.includes('.')) usePackage(appDir, spec, moduleKey);
      }
    }
  }

  // Declared vs used dependencies.
  const dependencies = [];
  for (const [appDir, app] of apps) {
    for (const dep of app.declared.values()) {
      let used = null;
      const users = new Set();
      if (dep.ecosystem === 'npm') {
        used = packageUse.has(`${appDir}\u0000${dep.name}`);
        for (const module of packageUse.get(`${appDir}\u0000${dep.name}`) ?? []) users.add(module);
      } else if (dep.ecosystem === 'pip') {
        const names = [dep.name.toLowerCase(), dep.name.toLowerCase().replace(/-/g, '_'), dep.name.toLowerCase().replace(/^python-/, '')];
        const hit = names.find((name) => packageUse.has(`${appDir}\u0000${name}`));
        used = hit ? true : null; // import names often differ from distribution names: unknown, not "unused"
        for (const module of hit ? packageUse.get(`${appDir}\u0000${hit}`) : []) users.add(module);
      } else if (dep.ecosystem === 'go') {
        const hit = [...packageUse.keys()].filter((key) => key.startsWith(`${appDir}\u0000${dep.name}`));
        used = hit.length > 0;
        for (const key of hit) for (const module of packageUse.get(key)) users.add(module);
      }
      dependencies.push({ name: dep.name, version: dep.version, dev: dep.dev, ecosystem: dep.ecosystem, manifest: dep.manifest, app: app.path, used, usedBy: [...users].sort() });
    }
  }

  // External architecture nodes from known packages (declared or imported).
  const externals = new Map();
  const addExternal = (label, kind, source, users) => {
    const id = `ext:${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const node = externals.get(id) ?? { id, label, kind, basis: 'detected', sources: [], usedBy: new Set() };
    if (node.sources.length < 6 && !node.sources.some((entry) => entry.path === source.path && entry.locator === source.locator)) node.sources.push(source);
    for (const user of users) node.usedBy.add(user);
    externals.set(id, node);
  };
  for (const dep of dependencies) {
    const known = knownPackage(dep.name);
    if (known && known.kind !== 'orm') addExternal(known.label, known.kind, { path: dep.manifest, locator: `${dep.name} ${dep.version ?? ''}`.trim() }, dep.usedBy);
  }
  for (const [key, users] of packageUse) {
    const pkg = key.split('\u0000')[1];
    const known = knownPackage(pkg);
    if (known && known.kind !== 'orm') addExternal(known.label, known.kind, { path: [...users][0], locator: `imports ${pkg}` }, users);
  }

  // Fact ↔ module links by evidence path.
  const moduleList = [...modules.values()].sort((a, b) => a.path.localeCompare(b.path));
  const factLinks = new Map();
  for (const fact of facts) {
    for (const ref of fact.paths ?? []) {
      const clean = String(ref).replace(/[#:].*$/, '');
      const module = moduleOfFile.get(clean) ?? moduleList.find((entry) => clean === entry.path || clean.startsWith(`${entry.path}/`))?.id;
      if (!module) continue;
      if (!factLinks.has(module)) factLinks.set(module, new Set());
      factLinks.get(module).add(fact.id);
    }
  }

  const edgeList = [...edges.values()].sort((a, b) => b.weight - a.weight || a.from.localeCompare(b.from));
  const entryName = /(^|\/)(index|main|app|server|cli|routes?|api|urls|manage|wsgi|asgi|kernel)\.[a-z]+$/i;
  return {
    schema: 'yallaflow.intelligence.derived/1',
    scan: {
      sourceFiles: walk.files.length,
      parsedFiles,
      unreadable,
      truncated: walk.truncated,
      limits: { files: MAX_SOURCE_FILES, bytesPerFile: MAX_FILE_BYTES },
      skipped: walk.skipped,
      parsedLanguages: [...new Set(walk.files.map((file) => PARSED[PARSER[file.ext]]).filter(Boolean))],
      unparsed: [...unparsed].map(([ext, count]) => ({ extension: ext, files: count }))
    },
    apps: [...apps.values()].map((app) => ({ path: app.path, name: app.name, manifests: app.manifests, dependencies: app.declared.size })).sort((a, b) => a.path.localeCompare(b.path)),
    modules: moduleList.map((module) => {
      const out = edgeList.filter((edge) => edge.from === module.id);
      const into = edgeList.filter((edge) => edge.to === module.id);
      const packages = [...packageUse].filter(([, users]) => users.has(module.id)).map(([key]) => key.split('\u0000')[1]).sort();
      return {
        id: module.id,
        path: module.path,
        name: module.name,
        app: module.app,
        kind: module.kind,
        basis: 'detected',
        files: module.files.length,
        languages: module.languages,
        entryPoints: module.files.filter((file) => entryName.test(file)).slice(0, 8),
        sampleFiles: module.files.slice(0, 12),
        dependsOn: out.map((edge) => ({ to: edge.to, weight: edge.weight })),
        dependents: into.map((edge) => ({ from: edge.from, weight: edge.weight })),
        packages: packages.slice(0, 40),
        externals: [...externals.values()].filter((node) => node.usedBy.has(module.id)).map((node) => node.id),
        facts: [...(factLinks.get(module.id) ?? [])].sort(),
        dependencyData: module.files.some((file) => PARSER[extOf(file)]) ? 'imports' : 'none'
      };
    }),
    edges: edgeList,
    externals: [...externals.values()].map((node) => ({ ...node, usedBy: [...node.usedBy].sort() })).sort((a, b) => a.kind.localeCompare(b.kind) || a.label.localeCompare(b.label)),
    dependencies: dependencies.sort((a, b) => a.app.localeCompare(b.app) || a.name.localeCompare(b.name))
  };
}
