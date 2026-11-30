// PF-0194: polish from the first-use trial. Evaluated from the shipped app.js with minimal
// stand-ins, like the other console UI tests, plus the server-side pieces they rely on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { firstWorkRequest, SETUP_NOTES_MARKER } from '../src/newproject/project.js';
import { fromAcpUpdate, failureReason } from '../src/agents/events.js';

const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../resources/console/app.css', import.meta.url), 'utf8');
const cut = (from, to) => { const start = app.indexOf(from); assert.ok(start >= 0, from); const end = app.indexOf(to, start); assert.ok(end > start, to); return app.slice(start, end); };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function helpers(lang = 'en') {
  const context = vm.createContext({ esc, String, Object, Array, decodeURIComponent, lang, A: (ar, en) => (lang === 'ar' ? ar : en) });
  vm.runInContext(`${cut('  const fileRefPath', '  function richText(')}\n${cut('  const SETUP_NOTES_MARKER', '  const overviewExpanded')}\nthis.fx = { richInline, splitSetupNotes, toolTitle, localizeTitles, planStackLabel };`, context);
  context.setLang = (value) => { context.lang = value; };
  return context;
}

test('the first request keeps the developer\'s words first; the agent notes follow a fixed marker the page folds', () => {
  const body = { name: 'tip-calc', intent: { description: 'A tip calculator.' }, environment: 'later' };
  const raw = firstWorkRequest(body);
  assert.ok(raw.startsWith(`A tip calculator.\n\n${SETUP_NOTES_MARKER}\nProject: tip-calc, an empty project (no code yet).`), raw);
  const { fx } = helpers();
  assert.deepEqual(fx.splitSetupNotes(raw).mine, 'A tip calculator.');
  assert.match(fx.splitSetupNotes(raw).notes, /^Project: tip-calc[\s\S]*propose the chosen stack/);
  assert.deepEqual({ ...fx.splitSetupNotes('Fix the invoice totals') }, { mine: 'Fix the invoice totals', notes: '' }, 'any other request is shown whole');
  assert.match(app, /data-setup-notes><summary>\$\{A\('ملاحظات الإعداد للوكيل', 'Setup notes for the agent'\)\}/);
  assert.equal(app.includes(`const SETUP_NOTES_MARKER = '${SETUP_NOTES_MARKER}';`), true, 'the page and the wizard use the same marker');
});

test('a link to a local file shows its name with the full path on hover; web links stay links; nothing else becomes a link', () => {
  const { fx } = helpers();
  assert.equal(fx.richInline('[index.html](/home/u/p/index.html)'), '<code class="fileref" dir="ltr" title="/home/u/p/index.html">index.html</code>');
  assert.equal(fx.richInline('[store](src/store.js:12)'), '<code class="fileref" dir="ltr" title="src/store.js:12">store</code>');
  assert.equal(fx.richInline('[a b](file:///tmp/a%20b)'), '<code class="fileref" dir="ltr" title="/tmp/a b">a b</code>');
  assert.equal(fx.richInline('[d](C:\\x\\y.txt)'), '<code class="fileref" dir="ltr" title="C:\\x\\y.txt">d</code>');
  assert.match(fx.richInline('[site](https://example.com)'), /^<a href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer">site<\/a>$/);
  assert.equal(fx.richInline('[x](javascript:alert(1))'), '[x](javascript:alert(1))');
  assert.equal(fx.richInline('[m](mailto:a@b)'), '[m](mailto:a@b)');
});

test('Codex\'s generic tool titles read in Arabic; specific titles keep their command or file', () => {
  const ar = helpers('ar').fx;
  assert.equal(ar.toolTitle('Editing files'), 'يعدّل ملفات');
  assert.equal(ar.toolTitle('Run command'), 'تشغيل أمر');
  assert.equal(ar.toolTitle("Read file '/home/u/p/.yallaflow/AGENT.md'"), 'يقرأ الملف AGENT.md');
  assert.equal(ar.toolTitle('yallaflow verify PF-0001 -- node --test'), 'yallaflow verify PF-0001 -- node --test');
  assert.equal(helpers('en').fx.toolTitle('Editing files'), 'Editing files');
  for (const spot of ['يطلب إذنك: ${esc(toolTitle(p.title))}', "what: toolTitle(ev.title) || A('أداة', 'a tool')", 'const what = `«${toolTitle(ev.title)}»`;']) assert.ok(app.includes(spot), spot);
});

test('a failed tool says why: the end of its output, short, with secrets redacted; other updates carry no output', () => {
  const failed = fromAcpUpdate({ update: { sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'failed', rawOutput: { stderr: `${'x'.repeat(400)} draft invalid: facts[2].evidence is missing; OPENAI_API_KEY=sk-abcdefghijklmnopqrstuvwxyz123456` } } });
  assert.equal(failed.type, 'tool.updated');
  assert.ok(failed.reason.length <= 240);
  assert.match(failed.reason, /^….*draft invalid: facts\[2\]\.evidence is missing; OPENAI_API_KEY=<redacted>$/);
  assert.equal(failureReason({ content: [{ type: 'content', content: { type: 'text', text: 'exit 2: no such file' } }] }), 'exit 2: no such file');
  const done = fromAcpUpdate({ update: { sessionUpdate: 'tool_call_update', toolCallId: 't2', status: 'completed', rawOutput: { stdout: 'secret-ish output' } } });
  assert.equal('reason' in done, false, 'a completed tool keeps title and status only');
  assert.match(app, /if \(ev\.reason\) t\.reason = ev\.reason;/);
  assert.match(app, /const failWhy = \(e\) => \(e\.status === 'failed' && e\.reason \?/);
});

test('YallaFlow\'s own English titles and the empty stack read in the page\'s language, and switch with it', () => {
  const ctx = helpers('ar');
  const items = [{ id: 'PF-0001', title: 'Repository Baseline' }, { id: 'PF-0002', title: 'Add search' }];
  ctx.fx.localizeTitles(items);
  assert.equal(items[0].title, 'فهم المشروع');
  assert.equal(items[1].title, 'Add search');
  ctx.setLang('en');
  assert.equal(items[0].title, 'Repository Baseline');
  assert.equal(helpers('ar').fx.planStackLabel({ stack: 'empty', stackLabel: 'Empty project (no generator)' }), 'مشروع فارغ (بدون كود)');
  assert.equal(helpers('ar').fx.planStackLabel({ stack: 'laravel', stackLabel: 'Laravel' }), 'Laravel');
  assert.match(app, /const next = await api\(`\/api\/p\/\$\{pid\}\/snapshot`\);\n {6}localizeTitles\(next\.items\);/);
});

test('before classification no station is called "not needed"', () => {
  const context = vm.createContext({ A: (ar, en) => en, L: (v) => v.en, ST: [0, 1, 2, 3, 4].map((i) => ({ name: { en: `S${i}` } })), curIndex: () => -1 });
  vm.runInContext(`${cut('  function stationChips(it) {', '  const GATE_STATION =')}\nthis.chips = stationChips;`, context);
  const stations = [0, 1, 2, 3, 4].map(() => ({ status: 'na' }));
  const fresh = context.chips({ state: 'new', type: null, stations });
  assert.doesNotMatch(fresh, /not needed/);
  assert.equal((fresh.match(/not decided yet/g) ?? []).length, 5);
  assert.equal((context.chips({ state: 'new', type: 'bug', stations }).match(/not needed/g) ?? []).length, 5, 'once classified, skipped stations say so');
});

test('the wizard has one Advanced section; paths and notes keep their direction; the chat header shows the stations', () => {
  const step3 = cut('<fieldset><legend>${A(\'الوكيل\', \'Agent\')}</legend>', '${navRow(true, { nextLabel');
  assert.match(step3, /\$\{agentRequired\(f\) \? '' : `<details class="small"><summary>\$\{A\('متقدم', 'Advanced'\)\}<\/summary><label class="small optin"><input type="checkbox" name="allowNested"/);
  assert.match(step3, /data-agent-advanced[\s\S]*name="noAgent"[\s\S]*name="allowNested"[\s\S]*<\/details>` : ''\}/, 'with an agent step, the nesting option joins its Advanced');
  assert.match(app, /`\$\{A\('المجلد:', 'Folder:'\)\} <bdi dir="ltr">\$\{esc\(outcome\.destination\)\}<\/bdi>`/);
  assert.equal((app.match(/<textarea name="note" rows="\d" maxlength="10000" required dir="auto">/g) ?? []).length, 2);
  assert.match(app, /<div class="ch-prog" data-chat-progress>\$\{stationChips\(it\)\}<\/div>/);
  assert.match(app, /'workspace-write': \{ ar: 'يعدّل ملفات المشروع، ويسأل قبل أي شيء خارجها', en: 'Edits project files; asks before anything beyond them' \}/);
});

test('the layout makes room for the open chat and keeps narrow board names whole', () => {
  assert.match(css, /@media \(min-width: 1440px\) \{\n {2}body:has\(#chatwin:not\(\[hidden\]\):not\(\.wide\)\) main \{ padding-inline-end: 510px; \}\n\}/);
  assert.match(css, /\.map \.station \{ container-type: inline-size; \}\n@container \(max-width: 170px\) \{\n {2}\.map \.st-head \.st-ico \{ display: none; \}/);
});
