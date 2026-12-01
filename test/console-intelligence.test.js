// PF-0238/PF-0239: the Project Intelligence Center in the console — six sections of Project
// knowledge rendered from the Core's intelligence document, agent requests that say honestly
// whether they were delivered, decisions on agent drafts and proposals, and one knowledge-session
// status shared by the tray, Pending actions and the session page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../resources/console/app.css', import.meta.url), 'utf8');
const cut = (from, to) => {
  const start = app.indexOf(from), end = app.indexOf(to, start);
  assert.ok(start >= 0 && end > start, from);
  return app.slice(start, end);
};
const formatCode = cut('  const esc =', '  // ---------- token:');
const piCode = cut('  // ---------- PF-0238: the Project Intelligence Center', '  // ---------- the Project destination (PF-0132)');

const fact = (id, over = {}) => ({ id, area: 'business-rule', state: 'current', confidence: 'confirmed', freshness: 'fresh', changed: [], missing: [], summary: `Fact ${id}`, verifiedAt: '2026-11-01T00:00:00Z', basis: 'verified', paths: [], ...over });
const FLOW = {
  kind: 'business-flow', name: 'Checkout', purpose: 'A shopper pays for the cart.', actors: ['Shopper', 'Shop'],
  preconditions: ['The cart is not empty.'], entryPoints: [{ label: 'checkout()', ref: 'src/routes.js#checkout' }],
  steps: [
    { id: 'S1', actor: 'Shopper', action: 'Submits the cart.', evidence: ['src/routes.js#checkout'], basis: 'code', next: ['S2'] },
    { id: 'S2', actor: 'Shop', action: 'Rounds the total.', evidence: ['src/billing.js#round'], basis: 'code', decision: { question: 'Total above zero?', branches: [{ label: 'yes', to: 'S3' }, { label: 'no', to: 'end' }] } },
    { id: 'S3', actor: 'Shop', action: 'Charges the card.', basis: 'question' }
  ],
  failures: [{ from: 'S2', condition: 'The total is not a number', outcome: 'Checkout fails.' }],
  rules: [{ text: 'Totals are rounded.', factId: 'CTX-0001' }], modules: ['billing'], entities: ['Cart']
};
function intelligence() {
  const modules = [
    { id: 'src/cli', path: 'src/cli', name: 'cli', app: '.', kind: 'code', basis: 'detected', files: 3, languages: { 'JavaScript/TypeScript': 3 }, entryPoints: ['src/cli/index.js'], sampleFiles: ['src/cli/index.js'], dependsOn: [{ to: 'src/billing', weight: 4 }], dependents: [], packages: ['pg'], externals: ['ext:postgresql'], facts: ['CTX-0001'], dependencyData: 'imports' },
    { id: 'src/billing', path: 'src/billing', name: 'billing', app: '.', kind: 'code', basis: 'detected', files: 2, languages: { 'JavaScript/TypeScript': 2 }, entryPoints: [], sampleFiles: ['src/billing/round.js'], dependsOn: [], dependents: [{ from: 'src/cli', weight: 4 }], packages: [], externals: [], facts: ['CTX-0002'], dependencyData: 'imports' },
    { id: 'test', path: 'test', name: 'test', app: '.', kind: 'tests', basis: 'detected', files: 5, languages: {}, entryPoints: [], sampleFiles: [], dependsOn: [], dependents: [], packages: [], externals: [], facts: [], dependencyData: 'imports' }
  ];
  return {
    schema: 'yallaflow.intelligence/1',
    health: { active: 3, fresh: 2, mayBeStale: 1, staleEvidence: 0, unknown: 0, disputed: 0, unresolved: 0, needsCare: 1, byArea: { 'business-rule': { active: 2, needsCare: 1 } }, lastVerifiedAt: '2026-11-01T00:00:00Z', lastUpdatedAt: '2026-11-02T00:00:00Z' },
    structured: { product: null, modules: [], flows: [{ ...fact('CTX-0009', { area: 'business-flow' }), body: FLOW, steps: [{ id: 'S1', evidence: 'unchanged' }, { id: 'S2', evidence: 'changed' }, { id: 'S3', evidence: 'none' }] }] },
    projectFacts: [fact('CTX-0003', { area: 'project', summary: `${'Long detail. '.repeat(30)}END` })],
    facts: [fact('CTX-0001', { paths: ['src/cli/index.js'] }), fact('CTX-0002', { freshness: 'may-be-stale', changed: ['src/billing/round.js'], paths: ['src/billing/round.js'] })],
    derived: { modules, apps: [{ path: '.', name: 'shop', manifests: ['package.json'], dependencies: 2 }], externals: [{ id: 'ext:postgresql', label: 'PostgreSQL', kind: 'database', basis: 'detected', sources: [{ path: 'package.json', locator: 'pg ^8' }], usedBy: ['src/cli'] }], scan: { sourceFiles: 10, parsedFiles: 10, parsedLanguages: ['JavaScript/TypeScript'], unparsed: [], truncated: false } },
    stack: {
      components: [{ component: 'Node.js', kind: 'runtime', basis: 'declared', declared: ['>=20'], count: null, sources: [{ path: 'package.json', locator: 'engines.node' }] }, { component: 'JavaScript', kind: 'language', basis: 'inferred', declared: [], count: 10, sources: [] }],
      dependencies: [{ name: 'pg', version: '^8', dev: false, ecosystem: 'npm', manifest: 'package.json', app: '.', used: true, usedBy: ['src/cli'] }, { name: 'left-pad', version: '1.0.0', dev: true, ecosystem: 'npm', manifest: 'package.json', app: '.', used: false, usedBy: [] }],
      externals: [{ id: 'ext:postgresql', label: 'PostgreSQL', kind: 'database', basis: 'detected', sources: [{ path: 'package.json', locator: 'pg ^8' }], usedBy: ['src/cli'] }]
    },
    architecture: {
      nodes: [
        { id: 'src/cli', label: 'cli', layer: 'module', basis: 'detected', path: 'src/cli', files: 3, languages: { 'JavaScript/TypeScript': 3 }, entryPoints: ['src/cli/index.js'], facts: ['CTX-0001'], module: null, dependencyData: 'imports' },
        { id: 'src/billing', label: 'billing', layer: 'module', basis: 'detected', path: 'src/billing', files: 2, languages: {}, entryPoints: [], facts: ['CTX-0002'], module: null, dependencyData: 'imports' },
        { id: 'ext:postgresql', label: 'PostgreSQL', layer: 'data', kind: 'database', basis: 'detected', sources: [{ path: 'package.json', locator: 'pg ^8' }], facts: [] }
      ],
      edges: [{ from: 'src/cli', to: 'src/billing', weight: 4, basis: 'detected', samples: [{ file: 'src/cli/index.js', import: '../billing/round.js' }] }, { from: 'src/cli', to: 'ext:postgresql', weight: 1, basis: 'detected', samples: [] }]
    },
    memoryError: null
  };
}
const overviewData = () => ({ project: { kind: 'brownfield', name: 'Shop' }, understanding: { state: 'PROJECT_UNDERSTANDING_ESTABLISHED' }, memory: { available: true, facts: 3, fresh: 2, mayBeStale: 1, staleEvidence: 0, unknown: 0, needsCare: 1 }, areas: {}, brief: null });

function page({ tab = 'overview', lang = 'en', data = intelligence(), isession = null, rsession = null, readOnly = false, agentsOn = true, extra = {} } = {}) {
  const posts = [];
  const context = vm.createContext({
    lang, pid: 'p1', readOnly, consoleReadOnly: readOnly, agentsOn, agent: null, readiness: null,
    L: (v) => (v == null ? '' : typeof v === 'string' ? v : v[lang] ?? v.en), route: () => ({ v: 'overview', id: tab }),
    api: async () => ({}), post: async (url, body) => { posts.push({ url, body: JSON.parse(body) }); return context.reply?.(url, JSON.parse(body)) ?? { ok: true }; },
    toast() {}, why: (e) => e.message, render() {}, canAct: () => !readOnly, setTimeout, clearInterval, setInterval: () => 1, Date, Math, JSON, Number, String, URLSearchParams, Promise, Map, Set,
    kx: { pid: 'p1', session: rsession, busy: false }, loadKSession: async () => {}, loadFacts: async () => {},
    factsView: { pid: 'p1', query: { q: '', area: 'all', status: 'care', path: '', page: 1, size: 25 } },
    FRESH_TEXT: { fresh: { en: 'fresh' }, 'may-be-stale': { en: 'may be stale' }, 'stale-evidence': { en: 'evidence missing' }, unknown: { en: 'unknown' } },
    KIND_TEXT: { runtime: { en: 'runtime' }, language: { en: 'language' }, database: { en: 'database' } }, BASIS_TEXT: { declared: { en: 'declared in a file' }, detected: { en: 'detected' }, inferred: { en: 'inferred from counts' } },
    AREA_TEXT: { 'business-rule': { en: 'Business rules' } },
    briefBlock: () => '', builtWith: () => [], understandingCard: () => '<section data-understanding></section>', readinessCard: () => '', factTotal: (m) => m?.facts ?? 0, careCount: (m) => m?.needsCare ?? 0,
    projectOverview: { pid: 'p1', data: overviewData() }, projectPage: (tabName, body) => `<main data-page="${tabName}">${body}</main>`, kxTray: () => '<div data-kxtray></div>', factsBrowser: () => '<section id="ov-care"></section>', devPanel: () => '', greenfieldOverview: () => '<section data-greenfield></section>',
    wcode: (id) => `<bdi class="ltr">${id}</bdi>`, ic: (n) => `<svg data-ic="${n}"></svg>`, ago: () => '5m ago', PROVIDER: { codex: 'Codex', claude: 'Claude Code' }, teamLabel: () => 'Agent Control Center',
    location: { hash: '' }, document: { querySelector: () => null }, ...extra
  });
  vm.runInContext(`${formatCode}\n${piCode}\nintel = { pid: 'p1', data: ${JSON.stringify(data)}, error: null, loading: false, seq: 1 };\nisess = { pid: 'p1', session: ${JSON.stringify(isession)}, error: null };\nthis.fx = { viewOverview, archModel, archMermaid, flowEntries, flowMermaid, kSessState, askAgent, kDecide, piMinBox, piAsk: () => piAsk, piUi, askLog, setAsk: (v) => { piAsk = { ...piAsk, ...v }; } };`, context);
  return { context, fx: context.fx, posts };
}

test('six sections are tabs with roles, deep links and one selected tab; the panel has the full width', () => {
  for (const tab of ['overview', 'architecture', 'flows', 'modules', 'stack', 'knowledge']) {
    const html = page({ tab }).fx.viewOverview();
    assert.match(html, /<div class="pi-tabs" role="tablist"/);
    assert.equal((html.match(/role="tab" /g) ?? []).length, 6);
    assert.match(html, new RegExp(`<a role="tab" id="pit-${tab}" href="#/overview/${tab}" aria-selected="true" aria-controls="pi-panel" tabindex="0"`));
    assert.equal((html.match(/aria-selected="true"/g) ?? []).length, 1);
    assert.match(html, new RegExp(`role="tabpanel" aria-labelledby="pit-${tab}"`));
    assert.doesNotMatch(html, /undefined|\[object Object\]|NaN/, tab);
  }
  const unknown = page({ tab: 'nothing' }).fx.viewOverview();
  assert.match(unknown, /id="pit-overview" href="#\/overview\/overview" aria-selected="true"/, '#/overview and unknown sections land on Overview');
  const ar = page({ tab: 'architecture', lang: 'ar' }).fx.viewOverview();
  assert.match(ar, />المعمارية </);
  assert.doesNotMatch(ar, /undefined/);
});

test('Overview: purpose from project facts when no product is approved; long facts stay whole under View more; health and a generate action', () => {
  const html = page().fx.viewOverview();
  assert.match(html, /What this project is/);
  assert.match(html, /END<\/p>/, 'full long content is preserved');
  assert.match(html, /class="disclosure fact-detail" data-overview="p1:pf:CTX-0003"/);
  assert.match(html, /There is no approved structured product description yet/);
  assert.match(html, /data-pi-ask="intelligence"/);
  assert.match(html, /<b>3<\/b> current facts/);
  assert.match(html, /data-pi-kgo="status:care"><i><\/i><b>1<\/b> need care/);
  assert.match(html, /Important components[\s\S]*data-pi-mod="det:src\/billing"/, 'the most depended-on module first');
  const ro = page({ readOnly: true }).fx.viewOverview();
  assert.doesNotMatch(ro, /data-pi-ask=/, 'no agent request from a read-only console');
});

test('Overview: an approved product shows structured cards; a product draft waits for approval', () => {
  const data = intelligence();
  data.structured.product = { ...fact('CTX-0010', { area: 'project' }), body: { kind: 'product', name: 'Shop', purpose: 'Sell things.', users: [{ name: 'Shopper', description: 'Buys.' }], capabilities: [{ name: 'Checkout' }], applications: [{ name: 'API', path: 'src', technology: 'Node.js' }], constraints: ['EU only'] } };
  const session = { id: 'PF-0050', purpose: 'intelligence', stage: 'REVIEW', drafts: [{ id: 'K-001', kind: 'product', status: 'proposed', summary: 'Shop', body: { kind: 'product', name: 'Shop 2', purpose: 'Sell more.' } }], progress: { draftsPending: 1, draftsApproved: 0 } };
  const html = page({ data, isession: session }).fx.viewOverview();
  assert.match(html, /Sell things\./);
  assert.match(html, /Users and actors[\s\S]*<b dir="auto">Shopper<\/b> — <span dir="auto">Buys\.<\/span>/);
  assert.match(html, /Not described yet: risks, open questions\./);
  assert.match(html, /Product description drafted by your agent[\s\S]*data-pi-dapprove="K-001"/);
  assert.match(html, /◆1<\/span>/, 'the Overview tab shows a pending draft');
});

test('Architecture: SVG nodes are buttons with names, edges carry their basis, a legend, zoom, Mermaid export and a phone list', () => {
  const { fx, context } = page({ tab: 'architecture' });
  fx.viewOverview();
  context.fx.piUi.arch.sel = 'src/cli';
  const html = fx.viewOverview();
  assert.match(html, /<g class="an an-module b-detected on " role="button" tabindex="0" aria-pressed="true" aria-label="cli \(src\/cli\)\. 3 files · 1 facts\. detected from code"/);
  assert.match(html, /<path class="pe e-detected on" [^>]*marker-end="url\(#pim-detected\)"><title>cli → billing · detected from code · 4 imports<\/title>/);
  assert.match(html, /Relationship basis:[\s\S]*detected from code[\s\S]*verified fact[\s\S]*approved inference[\s\S]*unresolved/);
  assert.match(html, /data-pi-zoom="-1"[\s\S]*data-pi-zoom="1"[\s\S]*data-pi-zoom="0">Fit/);
  assert.match(html, /class="pi-alist"/, 'a list for phones');
  assert.match(html, /Depends on \(2\)[\s\S]*data-an-go="src\/billing"[\s\S]*src\/cli\/index\.js → \.\.\/billing\/round\.js/, 'the inspector shows relationships with evidence samples');
  assert.match(html, /Test folders are not drawn \(1\)/);
  const mm = fx.archMermaid(fx.archModel());
  assert.match(mm, /^flowchart LR/);
  assert.match(mm, /subgraph data\["Data"\]/);
  assert.match(mm, /n0_cli -->\|4\| n1_billing/);
  // RTL mirrors the layout: the importer is drawn to the right of what it imports.
  const rtl = page({ tab: 'architecture', lang: 'ar' }).fx.viewOverview();
  const x = (id) => Number(new RegExp(`data-an="${id.replace('/', '\\/')}" transform="translate\\(([\\d.]+)`).exec(rtl)[1]);
  assert.ok(x('src/cli') > x('src/billing'));
});

test('Business flows: a lane diagram with decisions and failures, step evidence status, Mermaid, and an update action', () => {
  const { fx, context } = page({ tab: 'flows' });
  fx.viewOverview();
  context.fx.piUi.flow.step = 'S2';
  const html = fx.viewOverview();
  assert.match(html, /aria-label="Flow diagram: Checkout"/);
  assert.match(html, /data-fstep="S2"[^>]*>[\s\S]*?◆ Total above zero\?/);
  assert.match(html, /class="fn side fail/);
  assert.match(html, /The evidence of 1 step\(s\) changed since approval \(S2\)/);
  assert.match(html, /role="region" aria-label="Step S2"[\s\S]*evidence changed/);
  assert.match(html, /data-pi-ask="update" data-pi-target="CTX-0009"/);
  assert.match(html, /Business rules[\s\S]*data-pi-fact="CTX-0001"/);
  const mm = fx.flowMermaid(fx.flowEntries().approved[0]);
  assert.match(mm, /^flowchart TD/);
  assert.match(mm, /S2\{"S2 Total above zero\?"\}/);
  assert.match(mm, /S2 -->\|no\| END/);
  assert.match(mm, /S2 -.-> F1/);
});

test('Business flows: drafts from the intelligence session wait for approval, with reject and approve selected', () => {
  const session = { id: 'PF-0050', purpose: 'intelligence', stage: 'REVIEW', drafts: [{ id: 'K-002', kind: 'business-flow', status: 'proposed', summary: 'Refund', body: { ...FLOW, name: 'Refund' } }], progress: { draftsPending: 1, draftsApproved: 0 } };
  const html = page({ tab: 'flows', isession: session }).fx.viewOverview();
  assert.match(html, /Waiting for your approval \(1\)[\s\S]*Refund/);
  assert.match(html, /data-pi-dapprove="K-002"/);
  assert.match(html, /data-pi-dreject="K-002"/);
  assert.match(html, /data-pi-dapprove-picked="business-flow" disabled/);
  assert.match(html, /1 draft awaits approval/, 'the session strip says the same status');
});

test('Modules: approved and detected groups are labelled; detected modules link facts, flows and the agent review', () => {
  const { fx, context } = page({ tab: 'modules' });
  let html = fx.viewOverview();
  assert.match(html, /Approved business modules \(0\)/);
  assert.match(html, /Detected technical modules \(2\)[\s\S]*Detected from folders, not business domains\./);
  assert.match(html, /Show test folders \(1\)/);
  context.fx.piUi.mod.sel = 'det:src/billing';
  html = fx.viewOverview();
  assert.match(html, /Business flows \(1\)[\s\S]*data-pi-flow-go="f:CTX-0009"/, 'a flow citing files under the folder');
  assert.match(html, /data-pi-review-path="src\/billing"/);
  assert.match(html, /data-pi-kgo="path:src\/billing"/);
});

test('Technology stack: one row per technology, dependencies with their use, externals with evidence, no undefined', () => {
  const html = page({ tab: 'stack' }).fx.viewOverview();
  assert.match(html, /<td>Node\.js<\/td><td class="ltr">&gt;=20<\/td>/);
  assert.match(html, /<td class="ltr">pg<\/td>[\s\S]*?imported/);
  assert.match(html, /<td class="ltr">left-pad<\/td>[\s\S]*?declared, no import found/);
  assert.match(html, /PostgreSQL[\s\S]*Evidence \(1\)/);
  assert.doesNotMatch(html, /undefined/);
});

test('agent requests say honestly whether they were delivered; an undelivered one offers the request to copy', async () => {
  const { fx, context, posts } = page({ tab: 'knowledge' });
  context.reply = () => ({ ok: true, task: 'review', session: 'PF-0060', delivery: { delivered: false, reason: 'no-session' }, prompt: 'YallaFlow knowledge review session PF-0060: …', plan: { totals: { facts: 1 } } });
  await fx.askAgent({ task: 'review', stale: true, start: false });
  assert.equal(posts[0].url, '/api/p/p1/knowledge/ask');
  assert.deepEqual(posts[0].body, { task: 'review', stale: true, start: false });
  let html = fx.viewOverview();
  assert.match(html, /The request was not sent to an agent/);
  assert.match(html, /No agent session is open for this project, so nothing was sent\./);
  assert.match(html, /data-copy="YallaFlow knowledge review session PF-0060: …" data-copy-what="text"/);
  context.reply = () => ({ ok: true, task: 'review', session: 'PF-0060', delivery: { delivered: true, route: 'session', provider: 'codex' }, prompt: 'x' });
  await fx.askAgent({ task: 'review', stale: true, start: false });
  html = fx.viewOverview();
  assert.match(html, /Sent to Codex/);
  assert.match(html, /press Stop\. Stopping ends the agent's current turn only/);
  assert.match(html, /href="#\/team">Agent Control Center/);
  assert.ok(fx.askLog['PF-0060'].delivered);
});

test('agent proposals: progress, per-item decisions and batches; one session status everywhere', () => {
  const proposals = [
    { id: 'P-001', factId: 'CTX-0002', verdict: 'valid', reasoning: 'Still rounds.', evidence: [], status: 'pending' },
    { id: 'P-002', factId: 'CTX-0001', verdict: 'correct', reasoning: 'Changed.', summary: 'Totals are rounded to cents.', evidence: ['src/cli/index.js:1-4'], status: 'refused', refusal: 'Evidence changed after the agent read it: src/cli/index.js. Ask for a new review.' }
  ];
  const rsession = { id: 'PF-0061', purpose: 'review', stage: 'REVIEW', facts: ['CTX-0001', 'CTX-0002'], proposals, actions: [], progress: { facts: 2, proposed: 2, pending: 1, applied: 0, declined: 0, refused: 1, draftsPending: 0 } };
  const { fx } = page({ tab: 'knowledge', rsession });
  const html = fx.viewOverview();
  assert.match(html, /The agent proposed for 2 of 2 facts · 1 waiting for you · 0 applied · 0 declined · 1 refused/);
  assert.match(html, /data-pi-papply="P-001"/);
  assert.match(html, /data-pi-pdecline="P-001"/);
  assert.match(html, /Apply all still-valid \(1\)/);
  assert.match(html, /Proposed statement:<\/b> Totals are rounded to cents\./);
  assert.match(html, /Evidence changed after the agent read it/);
  assert.doesNotMatch(html, /data-pi-papply="P-002"/, 'a refused proposal cannot be applied');
  assert.equal(fx.kSessState(rsession).label, '1 agent proposal awaits your decision');
  assert.equal(fx.kSessState({ ...rsession, proposals: [], progress: { facts: 2, proposed: 0, pending: 0 } }).label, 'Waiting for your review', 'a manual review session is not the agent\'s turn');
  assert.equal(fx.kSessState({ id: 'PF-0062', purpose: 'intelligence', stage: 'REVIEW', drafts: [], progress: { draftsPending: 0 } }).label, 'Open, no drafts yet');
  assert.equal(fx.kSessState({ ...rsession, stage: 'DONE' }).key, 'finished');
});

test('Shared Project: a 1.6.0 minimum-version refusal asks for an explicit tick, then resends with acceptMinimumVersion', async () => {
  const { fx, context, posts } = page({ tab: 'knowledge' });
  let first = true;
  context.reply = (url, body) => { if (first) { first = false; throw Object.assign(new Error('Run again with --accept-minimum-version 1.6.0'), { code: 'CONFIRM_MINIMUM_VERSION', status: 409 }); } return { ok: true, result: { results: [{ id: 'K-001', ok: true }] }, body }; };
  await fx.kDecide('approve-draft', { session: 'PF-0050', ids: ['K-001'] });
  let box = fx.piMinBox();
  assert.match(box, /Require YallaFlow 1\.6\.0 for everyone on this project/);
  assert.match(box, /data-pi-min-send disabled/);
  fx.piUi.min.ack = true;
  box = fx.piMinBox();
  assert.doesNotMatch(box, /data-pi-min-send disabled/);
  await fx.piUi.min.resend();
  assert.deepEqual(posts.at(-1).body, { session: 'PF-0050', ids: ['K-001'], acceptMinimumVersion: true });
});

test('the page wiring: lazy intelligence on open, never an agent request on open, Refresh recomputes, polling only after a delivered request', () => {
  const load = cut('  async function loadForView() {', '  function diff(prev, next) {');
  assert.match(load, /loadIntel\(\)\.then\(\(\) => \{ if \(route\(\)\.v === 'overview'\) render\(\); \}\);/);
  assert.doesNotMatch(load, /knowledge\/ask/);
  assert.match(piCode, /api\(`\/api\/p\/\$\{forPid\}\/intelligence\$\{fresh \? '\?refresh=1' : ''\}`\)/);
  assert.match(app, /if \(t\.matches\('\[data-pi-refresh\]'\)\) \{ loadIntel\(\{ fresh: true \}\)/);
  assert.match(piCode, /return \[piRSess\(\), piSess\(\)\]\.some\(\(s\) => s && askLog\[s\.id\]\?\.delivered/);
  assert.match(css, /\.pe\.e-inferred \{ stroke: var\(--you\); stroke-dasharray: 6 4; \}/);
  assert.doesNotMatch(css.slice(css.indexOf('/* PF-0238: the Project Intelligence Center')), /#[0-9a-fA-F]{3,8}\b/, 'tokens only, no hex colours');
});

test('PF-0239: a knowledge session is labelled by its real status on its page, in Pending actions and in the tray', () => {
  assert.match(app, /function kItemState\(it\) \{/);
  assert.match(app, /<div class="ih-tags">\$\{itemChip\(it\)\}/);
  assert.match(app, /if \(ks\?\.key !== 'agent'\) waiting\.push\(\{ kind: ks\?\.key === 'proposals' \? 'kproposals' : ks\?\.key === 'drafts' \? 'kdrafts' : 'kreview'/);
  assert.match(app, /const st = kSessState\(s\); \/\/ PF-0239/);
  assert.match(app, /kproposals: \{ ar: 'اقتراحات الوكيل', en: 'Agent proposals' \}, kdrafts: \{ ar: 'مسودات الوكيل', en: 'Agent drafts' \}/);
});
