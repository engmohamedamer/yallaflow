// PF-0209: the work item page — one column, a stepper, one control area, the request first as a
// formatted document, criteria by requirement, decision cards and an attachment gallery.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../resources/console/app.css', import.meta.url), 'utf8');
const cut = (from, to) => { const a = app.indexOf(from); const b = app.indexOf(to, a); assert.ok(a >= 0 && b > a, `${from} … ${to}`); return app.slice(a, b); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function page(over = {}) {
  const saved = new Map(Object.entries(over.saved ?? {}));
  const context = vm.createContext({
    A: (_ar, en) => en, L: (v) => (v == null ? '' : typeof v === 'string' ? v : v.en), esc, lang: 'en', pid: 'p1', readOnly: false,
    ago: () => '2h ago', fwd: () => '→', size: (b) => `${Math.round(b / 1000)} KB`, fileIcon: () => '📎', sxOpen: () => '',
    availChip: (v) => (v ? `<span class="chip">${v}</span>` : ''), STATE: { you: { en: 'waiting for you' } },
    GATE_AR: { specification: { en: 'specification' }, plan: { en: 'plan' } }, gateLabel: (g) => g,
    itemActions: () => over.actions ?? [], splitSetupNotes: (raw) => ({ mine: raw, notes: '' }), ticketOf: () => null, httpLink: () => null,
    store: { get: (k, d) => (saved.has(k) ? saved.get(k) : d), set: (k, v) => saved.set(k, v) },
    document: { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, activeElement: null, documentElement: { dir: 'ltr' } },
    detail: null, api: () => Promise.reject(new Error('no network in tests')), CSS: { escape: (s) => s }, URL, ...over.ctx
  });
  vm.runInContext(`${cut('  // PF-0209: a ticket pulled from a tracker', '  // PF-0209: one control area')}
${cut('  // ---------- PF-0209: the item\'s tabs', '  // ---------- drawer: attachment previews and handoffs')}
this.fx = { richText, ticketBlock, requestPanel, criteriaPanel, decisionsPanel, filesPanel, thumb, isImage, set: (o) => { if ('critOnlyOpen' in o) critOnlyOpen = o.critOnlyOpen; if ('filesView' in o) filesView = o.filesView; } };`, context);
  return context.fx;
}
const conv = { satisfied: ['done', 'satisfied'], missing: ['fail', 'missing'], 'not-assessed': ['todo', 'not yet'] };
const item = { id: 'PF-0007', title: 'Totals', createdAt: '2026-11-30T10:00:00Z', routing: 'routed' };
const img = (id, extra = {}) => ({ id, name: `${id}.png`, contentType: 'image/png', sizeBytes: 100000, contentAvailability: 'original-only', availabilityNote: 'This format is preserved as the original only; YallaFlow reads no text from it.', ...extra });

test('PF-0209: the request is shown as a document — paragraphs, lists, code and IDs — and nothing in it becomes markup', () => {
  const { richText } = page();
  const html = richText('First line\nsecond line\n\n- one `npm test`\n- two PF-0042\n\n<script>alert(1)</script> & SRC-0012');
  assert.match(html, /^<p dir="auto">First line<br>second line<\/p><ul dir="auto"><li>one <code class="ltr">npm test<\/code><\/li><li>two <bdi class="ltr idref">PF-0042<\/bdi><\/li><\/ul>/);
  assert.match(html, /<p dir="auto">&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; <bdi class="ltr idref">SRC-0012<\/bdi><\/p>$/, 'escaped first; only the formatter adds tags');
  assert.doesNotMatch(richText('<img src=x onerror=alert(1)>'), /<img/);
  assert.match(richText('1. a\n2. b'), /^<ol dir="auto"><li>a<\/li><li>b<\/li><\/ol>$/);
});

test('PF-0209: the Request tab opens first, then requirements, decisions, verification, attachments, memory and history', () => {
  const block = cut('  function detailsSection(it, d) {', '\n  }\n');
  assert.match(block, /const tabs = \[\['req', A\('الطلب', 'Request'\)\], \['delivery', `\$\{A\('المتطلبات والمعايير', 'Requirements & criteria'\)\}[\s\S]*?\['q', [\s\S]*?\['ver', [\s\S]*?\['files', [\s\S]*?\['mem', [\s\S]*?\['hist', /);
  assert.match(block, /const tab = dtab \?\? \(finished \? 'res' : 'req'\);/);
  assert.match(block, /role="tab" id="dt-\$\{k\}"/, 'the existing tab ids and keyboard handling stay');
});

test('PF-0209: the Request tab carries the request, its attachments, how it was understood and the decisions — each once', () => {
  const { requestPanel } = page();
  const d = { request: { raw: 'Fix the totals.\n\nThey are wrong in the report.' }, sources: [img('SRC-1'), img('SRC-2'), { id: 'SRC-3', name: 'spec.pdf', contentType: 'application/pdf', sizeBytes: 5000 }, img('SRC-4'), img('SRC-5'), img('SRC-6')], requirements: [{ id: 'REQ-001', statement: 'Totals match the ledger.' }], gates: [{ gate: 'plan', status: 'approved', respondedAt: '2026-11-30T12:00:00Z' }], questions: [{ id: 'Q-001', question: 'Rounding?', answer: 'Half up.' }] };
  const html = requestPanel(item, d);
  assert.match(html, /<h3>What was asked<\/h3>[\s\S]*<p dir="auto">Fix the totals\.<\/p><p dir="auto">They are wrong in the report\.<\/p>/);
  assert.match(html, /data-lb="SRC-1"/, 'an image opens the lightbox');
  assert.match(html, /data-file="SRC-3"/, 'any other file opens the existing file drawer');
  assert.match(html, /<button type="button" class="fmore" data-dtab="files">\+1<span>All attachments<\/span><\/button>/);
  assert.match(html, /How it was understood[\s\S]*REQ-001[\s\S]*Totals match the ledger\./);
  assert.match(html, /<b>plan<\/b>[\s\S]*1<\/span><b>questions answered<\/b>[\s\S]*data-dtab="q"/);
  const long = requestPanel(item, { ...d, request: { raw: 'x'.repeat(1200) } });
  assert.match(long, /class="rq-prose clamp"/);
  assert.match(long, /data-req-full="PF-0007" aria-expanded="false">Show the full request</);
});

test('PF-0209: criteria are grouped under their requirement, with a satisfied count and a Not satisfied filter', () => {
  const fx = page();
  const d = { requirements: [{ id: 'REQ-001', statement: 'Totals' }, { id: 'REQ-002', statement: 'Export' }], criteria: [{ id: 'AC-001', requirement: 'REQ-001', statement: 'Sums match', convergence: 'satisfied' }, { id: 'AC-002', requirement: 'REQ-002', statement: 'CSV opens', convergence: 'missing' }, { id: 'AC-003', requirement: 'REQ-009', statement: 'Orphan', convergence: 'not-assessed' }] };
  const html = fx.criteriaPanel(item, d, conv, () => '');
  assert.match(html, /<b>1\/3<\/b><span class="small muted">criteria satisfied<\/span>/);
  assert.match(html, /<bdi class="ltr idref">REQ-001<\/bdi><span class="crg-t" dir="auto">Totals<\/span><span class="crg-n">1\/1<\/span>/);
  assert.match(html, /Criteria without a recorded requirement[\s\S]*AC-003/, 'no criterion is lost');
  fx.set({ critOnlyOpen: true });
  const only = fx.criteriaPanel(item, d, conv, () => '');
  assert.doesNotMatch(only, /AC-001/);
  assert.match(only, /AC-002[\s\S]*AC-003/);
});

test('PF-0209: decisions and questions are cards; a waiting gate and an open question keep their existing actions', () => {
  const d = { gates: [{ gate: 'specification', status: 'approved', respondedAt: 'x', note: 'Approved by the owner: `ok`', provenance: { via: 'console' } }, { gate: 'plan', status: 'awaiting_review', requestedAt: 'x' }], questions: [{ id: 'Q-001', category: 'architecture', material: true, question: 'Keep fonts?', answer: 'Yes.' }, { id: 'Q-002', question: 'Rounding?' }] };
  const html = page({ actions: ['answer'] }).decisionsPanel(item, d);
  assert.match(html, /<span class="chip done"><i><\/i>approved<\/span><b>specification<\/b><span class="tiny muted">2h ago · from the console, identity not verified<\/span>/);
  assert.match(html, /<div class="dc-note"><p dir="auto">Approved by the owner: <code class="ltr">ok<\/code><\/p><\/div>/);
  assert.match(html, /data-gate="plan" data-gate-item="PF-0007"/, 'the existing gate dialog');
  assert.match(html, /<div class="dc-a"><span class="dc-al">Answer<\/span><p dir="auto">Yes\.<\/p><\/div>/, 'the answer label sits outside the answer, so its direction comes from the answer');
  assert.match(html, /Rounding\?[\s\S]*data-act="answer" data-act-item="PF-0007"/);
  assert.doesNotMatch(page({ ctx: { readOnly: true } }).decisionsPanel(item, d), /data-gate=/);
});

test('PF-0209: the gallery shows thumbnails for images only, through the existing original-file endpoint, with a size cap', () => {
  const fx = page();
  const d = { sources: [img('SRC-1'), img('SRC-2', { sizeBytes: 9e6 }), { id: 'SRC-3', name: 'a.pdf', contentType: 'application/pdf', sizeBytes: 1, contentAvailability: 'extracted' }, img('SRC-4', { contentType: 'image/svg+xml' })] };
  const html = fx.filesPanel(d);
  assert.match(html, /4 files · 2 images/);
  assert.match(html, /<img alt="" data-thumb="SRC-1"/);
  assert.doesNotMatch(html, /data-thumb="SRC-2"/, 'a large image shows an icon');
  assert.doesNotMatch(html, /data-thumb="SRC-4"/, 'SVG is never drawn as a thumbnail');
  assert.match(html, /data-file="SRC-3"[\s\S]*<span class="chip">extracted<\/span>/, 'a document keeps its availability');
  assert.match(html, /title="This format is preserved as the original only; YallaFlow reads no text from it\.">ⓘ Images are kept as-is; YallaFlow reads no text from them\./, 'one line says no text is read from images; the full note stays reachable');
  assert.match(html, /data-files-view="grid" aria-pressed="true"/);
  fx.set({ filesView: 'list' });
  assert.match(fx.filesPanel(d), /<ul class="flist2">/);
  const fill = cut('  function fillThumbs() {', '  function requestPanel(it, d) {');
  assert.match(fill, /api\(`\/api\/p\/\$\{pid\}\/sources\/\$\{encodeURIComponent\(id\)\}\/original`, 'blob'\)/, 'the existing endpoint, with the console token');
  assert.match(fill, /if \(!b\.type\.startsWith\('image\/'\)\) return;/);
  assert.match(app, /placeGraphLinks\(\); fillThumbs\(\); \}\);/, 'thumbnails load after each redraw');
});

test('PF-0209: the lightbox steps through images, keeps focus inside, and Esc returns focus to the opener', () => {
  const lb = cut('  function openLightbox(id, opener) {', '  // ---------- drawer: attachment previews');
  assert.match(lb, /box\.setAttribute\('role', 'dialog'\);/);
  assert.match(lb, /data-lb-go="-1" aria-label="\$\{A\('السابقة', 'Previous'\)\}" \$\{at \? '' : 'disabled'\}/);
  assert.match(lb, /data-lb-file="\$\{esc\(s\.id\)\}">\$\{A\('التفاصيل', 'Details'\)\}/, 'Details opens the existing file drawer');
  assert.match(lb, /if \(e\.key === 'Escape'\) \{ e\.preventDefault\(\); closeLightbox\(\); return; \}/);
  assert.match(lb, /const back = \(e\.key === 'ArrowLeft'\) !== \(document\.documentElement\.dir === 'rtl'\);/, 'arrows follow the reading direction');
  assert.match(lb, /if \(e\.key === 'Tab'\) \{ \/\/ keep focus inside the lightbox/);
  assert.match(lb, /if \(had && lbOpener\?\.isConnected\) lbOpener\.focus\(\);/);
});

test('PF-0209: one column with a collapsible navigator, a one-line title, and the timeline folded under the stepper', () => {
  const view = cut('  function viewItem(id) {', '  // PF-0203: what was asked');
  assert.match(view, /<div class="iv \$\{itemNav \? 'with-nav' : ''\}"><div class="iv-main">\$\{itemHead\(it\)\}\$\{itemFlow\(it, d\)\}\$\{itemControl\(it, d\)\}/);
  assert.doesNotMatch(view, /requestCard|tracePanel|chatcue/, 'the request lives in its tab; the chat action lives in the control area');
  assert.match(app, /<h1 id="page-h" class="ih-title \$\{full \? 'full' : ''\}" dir="auto" title="\$\{esc\(it\.title\)\}">/);
  assert.match(css, /\.ihd \.ih-row h1\.ih-title \{[^}]*text-overflow: ellipsis; white-space: nowrap; \}/, 'a long title is one line, with the full title on hover and on Full title');
  assert.match(app, /<button type="button" class="btn ghost" data-chat-toggle aria-controls="chatwin">\$\{ic\('chat'\)\}\$\{A\('اعمل عليها مع الوكيل', 'Work on it with the agent'\)\}<\/button>/, 'the agent action sits in the control area for every state');
  assert.match(css, /\.iv-main \.details \.dtabs \{ position: sticky;/, 'the tabs stay reachable while reading');
  assert.match(css, /\.iv-main \{ display: grid; grid-template-columns: minmax\(0, 1fr\);/, 'the column never grows past the screen (phones once scrolled sideways)');
  assert.match(app, /document\.getElementById\(`dt-\$\{dtab\}`\)\?\.scrollIntoView\(\{ block: 'nearest', inline: 'nearest' \}\)/, 'a chosen tab scrolls into view in the phone tab row');
});
