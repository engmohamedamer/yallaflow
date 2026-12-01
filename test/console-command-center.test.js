// PF-0198: Command Center direction B (Canvas) — liveness labels, the item's place, the graph
// pieces and the boundaries the redesign must keep (no new API calls, env names only).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../resources/console/app.css', import.meta.url), 'utf8');
const cut = (from, to) => { const a = app.indexOf(from); const b = app.indexOf(to, a); assert.ok(a >= 0 && b > a, `${from} … ${to}`); return app.slice(a, b); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const GRAPH = cut('  // ---------- PF-0198 (direction B · Canvas): graph nodes', '  // ---------- PF-0198 (REQ-003)');
const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

function graph(over = {}) {
  const context = vm.createContext({
    A: (_ar, en) => en, esc, Date, Math, Number, String, Set, encodeURIComponent, CSS: { escape: (s) => s },
    agent: null, agentsOn: true, execView: {}, team: null, pid: 'p1',
    agentLanes: () => over.lanes ?? [], projectGit: () => over.git ?? null, baseName: (p) => String(p).split('/').at(-1),
    ...over.ctx
  });
  vm.runInContext(`${GRAPH}\nthis.fx = { liveness, workPlace, placeTag, gnode, inspector, QUIET_MIN, NOT_RESPONDING_MIN };`, context);
  return context;
}

test('AC-009: a working session with no event for 10 minutes reads "Quiet for N min"; a later event clears it', () => {
  const { fx } = graph();
  const working = { key: 'working' };
  assert.equal(fx.QUIET_MIN, 10);
  assert.equal(fx.liveness({ lastStep: { at: minsAgo(9) } }, working), null, 'under the threshold: no label');
  assert.match(fx.liveness({ lastStep: { at: minsAgo(12) } }, working).label, /^Quiet for 1[12] min$/);
  assert.equal(fx.liveness({ lastStep: { at: minsAgo(12) }, session: { startedAt: minsAgo(1) } }, working), null, 'the newest event counts');
  assert.equal(fx.liveness({ lastStep: { at: minsAgo(40) } }, { key: 'queued' }), null, 'only working or starting sessions');
  assert.equal(fx.liveness({}, working), null, 'no recorded time: no label, never a guess');
});

test('AC-009: a starting session with no event for 2 minutes reads "Not responding yet"; labels take no action', () => {
  const { fx } = graph();
  assert.equal(fx.NOT_RESPONDING_MIN, 2);
  assert.equal(fx.liveness({ session: { startedAt: minsAgo(1) } }, { key: 'starting' }), null);
  assert.equal(fx.liveness({ session: { startedAt: minsAgo(3) } }, { key: 'starting' }).key, 'unresponsive');
  const block = cut('  function liveness(lane, st) {', '  const liveTag');
  assert.doesNotMatch(block, /api\(|fetch\(|data-x-act|cancel|end/i, 'the label never stops, ends or retries anything');
});

test('AC-008: an item\'s branch and worktree come from recorded data only, and are absent when unknown', () => {
  const laneRun = [{ kind: 'lane', branch: 'yf/pf-0050', path: '/code/shop.lanes/pf-0050' }, { work: 'PF-0050' }];
  const mainRun = [{ kind: 'main', project: 'p1' }, { work: 'PF-0042' }];
  const c = graph({ lanes: [laneRun, mainRun], git: { branch: 'main' } });
  assert.deepEqual({ ...c.fx.workPlace('PF-0050') }, { branch: 'yf/pf-0050', folder: '/code/shop.lanes/pf-0050', main: false });
  assert.deepEqual({ ...c.fx.workPlace('PF-0042') }, { branch: 'main', folder: null, main: true });
  assert.equal(c.fx.workPlace('PF-0099'), null, 'not worked on anywhere known');
  assert.equal(graph({ lanes: [mainRun], git: null }).fx.workPlace('PF-0042'), null, 'unknown project branch: nothing shown');
  const wt = graph({ ctx: { team: { worktrees: [{ main: false, branch: 'fix/x', path: '/code/shop-x', activeWork: { id: 'PF-0007' } }] } } });
  assert.equal(wt.fx.workPlace('PF-0007').branch, 'fix/x');
  assert.equal(c.fx.placeTag(null), '');
  assert.match(c.fx.placeTag({ branch: 'yf/pf-0050', folder: '/code/shop.lanes/pf-0050' }), /<bdi class="ltr">⑂ yf\/pf-0050<\/bdi>[\s\S]*pf-0050/);
});

test('AC-003/AC-010: graph nodes are buttons with accessible names; links are decorative and drawn edge to edge', () => {
  const { fx } = graph();
  const html = fx.gnode('team', 'sess:p1', 'gn-sess', '<b>x</b>', ['item:PF-1'], 'Codex working, PF-1');
  assert.match(html, /^<button type="button" class="gnode gn-sess" data-gnode="sess:p1" data-gpage="team" data-glinks="item:PF-1" aria-pressed="false" aria-label="Codex working, PF-1">/);
  assert.match(app, /<svg class="glinks" aria-hidden="true" focusable="false"><\/svg>/);
  assert.match(GRAPH, /const fwd = rb\.left >= ra\.right - 2;/, 'direction comes from positions, so RTL mirrors by itself');
  assert.match(app, /requestAnimationFrame\(\(\) => \{ placeConnectors\(\); placeGraphLinks\(\); \}\)/, 'links are redrawn after every render and on resize');
  const tabs = fx.inspector('run', '<b>API</b>', [['ov', 'Overview', 'a'], ['manage', 'Controls', 'b']], '');
  assert.match(tabs, /role="tablist"/); assert.match(tabs, /role="tab" id="gt-run-ov" aria-selected="true" aria-controls="gp-run" tabindex="0"/);
  assert.match(tabs, /role="tabpanel" id="gp-run" aria-labelledby="gt-run-ov">a</);
  assert.match(app, /if \(n && \['ArrowUp', 'ArrowDown'\]\.includes\(e\.key\)\)/, 'arrow keys move within a column');
});

test('AC-006/AC-011: the redesigned pages add no API call and show environment names only', () => {
  const added = [GRAPH, cut('  // ---------- PF-0198 (REQ-003)', '  function viewTeam() {'), cut('  // ---------- PF-0198 (REQ-004)', '  function viewRun() {'), cut('  function wsSummary() {', '  function viewMap() {'), cut('  function itemControl(it) {', '\n  }\n')];
  for (const block of added) assert.doesNotMatch(block, /\bapi\(|fetch\(/, 'no new request');
  const run = added[2];
  assert.match(run, /sv\.env\?\.length \? esc\(sv\.env\.join\(', '\)\)/, 'env shows the recorded names');
  assert.doesNotMatch(run, /process\.env|\.value\b/);
  assert.match(run, /\['manage', A\('التحكم والسجل والتوثيق', 'Controls, log & trust'\), serviceCard\(sv\)\]/, 'the existing service block keeps every action, confirmation and trust rule');
});

test('AC-002: fixed station widths (owner, 2026-12-01), shorter empty stations, the next action and the summary lead the Workspace', () => {
  assert.match(css, /\.map \{ position: relative; margin-top: 26px; display: grid; grid-template-columns: repeat\(7, minmax\(0, 1fr\)\); gap: 26px; \}/, 'every station keeps the same width');
  assert.doesNotMatch(app, /--cols/, 'no load-based widths');
  assert.doesNotMatch(css, /\.ws-open \.map \{ align-items: start; \}|\.map \.station\.is-empty \{ min-height: 140px; \}/, 'PF-0201: every column stretches to the tallest');
  assert.match(app, /function wsSummary\(\) \{[\s\S]*?#\/team[\s\S]*?#\/run[\s\S]*?#\/verify[\s\S]*?#\/overview/);
});

test('AC-007: a board card opens the quick look; Open full page and focus return are kept', () => {
  assert.match(app, /const pb = e\.target\.closest\?\.\('\.map \.pchip a\.pbody'\);\n    if \(pb && e\.button === 0 && !e\.metaKey && !e\.ctrlKey && !e\.shiftKey && !e\.altKey\)/, 'modified clicks still open the page');
  assert.match(app, /A\('افتح الصفحة الكاملة', 'Open full page'\)/);
  assert.match(app, /if \(had && drawerOpener\?\.isConnected\) drawerOpener\.focus\(\);/);
  assert.match(app, /<aside class="ictl" aria-label="\$\{A\('التحكم في المهمة', 'Item controls'\)\}">/);
});

test('PF-0198 review fixes: inspector Run-to-finish redraws, names carry trust and readiness, the quick look is not a fake modal', () => {
  assert.match(app, /runAsk = ruleBtn\.dataset\.runAsk; renderAgent\(\); if \(route\(\)\.v === 'team'\) \{ render\(\);/);
  assert.match(app, /const label = `\$\{sv\.name\}: \$\{L\(st\.t\)\}\$\{sv\.trust\?\.trusted \? '' :/, 'a service node names its trust state');
  assert.match(app, /`\$\{PROV_NAME\[k\]\}: \$\{ready \?/, 'an agent node names its readiness');
  assert.doesNotMatch(app, /setAttribute\('aria-modal', 'true'\)/);
  assert.match(app, /if \(hadG\) document\.querySelector\(hadG\)\?\.focus\(\);/, 'focus survives live redraws');
  assert.ok(!app.includes('${L(TYPE[it.type] ?? { ar: it.type, en: it.type })}'), 'the item type is escaped');
  assert.match(css, /@media \(max-width: 640px\) \{ \.run-viewbar \{ display: none; \} \}/);
});

test('PF-0201: app.css has balanced braces (a stray brace once dropped the summary row style)', () => {
  let depth = 0;
  for (const [i, ch] of [...css].entries()) {
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; assert.ok(depth >= 0, `unexpected } near character ${i}`); }
  }
  assert.equal(depth, 0);
  assert.match(css, /\.wssum \{ display: grid; grid-template-columns: repeat\(auto-fit, minmax\(180px, 1fr\)\);/);
});

test('PF-0201: the next step and the summary close like notifications; a new next step shows again', () => {
  assert.match(app, /const key = `\$\{html\.match\(\/data-next="\(\[\^"\]\+\)"\/\)/);
  assert.match(app, /if \(store\.get\('wsNextHidden', ''\) === key\) return '';/);
  assert.match(app, /data-ws-close="summary"/);
  assert.match(app, /store\.get\('wsSumHidden', false\) === true \? `<button type="button" class="btn sm ghost ws-restore" data-ws-restore>/, 'a hidden summary can be shown again');
});

test('PF-0204: the chat shows animated dots with a short working line, folds the rules, and the item page gives way to the open chat', () => {
  assert.match(app, /<span class="wdots" aria-hidden="true"><i><\/i><i><\/i><i><\/i><\/span><span data-working-t>/);
  assert.match(app, /const t = line\.querySelector\('\[data-working-t\]'\); if \(t\) t\.textContent = workingText/, 'the 30 s refresh keeps the dots');
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.wdots i \{ animation: none; opacity: \.7; \} \}/);
  assert.match(app, /<details class="arules-d" data-sx="rules" \$\{sxOpen\('rules', false\)\}><summary class="tiny">\$\{A\(`قواعد هذه الجلسة \(\$\{rules\.length\}\)`, `Session rules \(\$\{rules\.length\}\)`\)\}<\/summary>/);
  assert.match(css, /body:has\(#chatwin:not\(\[hidden\]\):not\(\.wide\)\) \.isplit\.ib \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.match(app, /text !== String\(it\.title \?\? ''\)\.trim\(\) \? text : ''/, 'a request that repeats the title is not shown again');
});
