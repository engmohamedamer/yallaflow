// PF-0191 (stage 3): Control Room+ Home and Workspace. The next step comes from recorded state in
// a fixed order; Needs-you decision cards say only the developer decides, show the exact command,
// and reuse the existing decision paths; read-only and monitored projects get no actions; the
// agents timeline draws status spans only. Evaluated from the shipped app.js with stand-ins.
// PF-0191 (stage 4): the work item — list pane, now banner, checkpoint trace from recorded data only,
// work receipts grouped by kind without invented counts, and permission requests as inline cards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../resources/console/app.css', import.meta.url), 'utf8');
const cut = (from, to) => { const start = app.indexOf(from); assert.ok(start >= 0, from); const end = app.indexOf(to, start); assert.ok(end > start, to); return app.slice(start, end); };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString();

function room(over = {}) {
  const lang = over.lang ?? 'en';
  const saved = new Map(Object.entries(over.saved ?? {}));
  const context = vm.createContext({ ruleButtons: () => '', sessionRules: () => '',  toolTitle: (t) => String(t ?? ''), kItemState: () => null, sessFor: () => null, // PF-0239: knowledge sessions have their own tests
    lang, pid: 'p1', projects: [{ id: 'p1', name: 'Shop', mode: 'manage' }, { id: 'p2', name: 'Blog', mode: 'manage' }], consoleReadOnly: false, readOnly: false, agentsOn: true,
    execView: { inbox: [], limits: [], lanes: [] }, execError: null, agent: null, runtime: null, readiness: null, snap: { project: { name: 'Shop', activeWork: null }, items: [] }, overview: null,
    projectOverview: null, machineInfo: null, reduced: true,
    store: { get: (k, d) => (saved.has(k) ? saved.get(k) : d), set: (k, v) => saved.set(k, v) }, document: { addEventListener() {} }, render() {},
    A: (ar, en) => (lang === 'ar' ? ar : en), esc, L: (v) => (v == null ? '' : typeof v === 'string' ? v : v[lang] ?? v.en), iso: esc, fwd: () => '→', ago: () => '5m ago',
    agoMin: (at) => Math.round((Date.now() - Date.parse(at)) / 60000), ic: (n) => `<svg data-ic="${n}"></svg>`, route: () => ({ v: over.view ?? 'map' }),
    PROVIDER: { codex: 'Codex', claude: 'Claude Code' }, GATE_AR: { specification: { ar: 'المواصفات', en: 'specification' } },
    permScope: (p) => (p.command ? `<pre class="pdetail" dir="ltr">$ ${esc(p.command)}</pre>` : ''), cmdText: (argv) => argv.join(' '),
    projectMode: (id) => (over.monitor?.includes(id) ? 'monitor' : 'manage'), stopNeed: () => [], stopText: (r) => r,
    readyPair: (st) => ({ agent: ['اختر الوكيل', 'Choose this project\'s agent'], runtime: ['شغّل', 'Run the app'] })[st.id], readinessAction: (st) => `<button data-readiness-action="${st.id}"></button>`, createBlockedReason: () => null,
    chip: (s) => `<span class="chip ${s}">${s}</span>`, nowText: () => 'now text', stName: () => 'Decide', curIndex: () => 1, attentionBadge: () => '', TYPE: {}, ST: [],
    TASK_LABEL: { working: { en: 'Working' }, done: { en: 'Done' }, failed: { en: 'Failed' } }, taskTone: (s) => ({ working: 'active', done: 'done', failed: 'fail' }[s] ?? ''),
    RT_STATE: {}, runsOutside: () => false, careCount: () => 0, digestCard: () => '', OPEN_STATES: ['new', 'active', 'paused', 'you', 'fail'],
    byRecent: (a, b) => String(b.lastActivityAt ?? '').localeCompare(String(a.lastActivityAt ?? '')),
    lanesOf: (id) => (context.execView?.lanes ?? []).filter((lane) => lane.project === id || lane.parent === id), closedWork: () => new Set(), laneStatus: () => null,
    items: () => context.snap.items, ...over.ctx
  });
  vm.runInContext(`${cut('  // ---------- PF-0191 (stage 3): Control Room+', '  function viewTeam() {')}
this.fx = { decisions, decisionCard, needsSection, nextStep, timeline, agentsSec, gettingStarted, set: (o) => { if ('nextWhyOpen' in o) nextWhyOpen = o.nextWhyOpen; } };`, context);
  return context;
}
const item = (over) => ({ id: 'PF-0001', title: 'Work', type: 'feature', state: 'paused', currentStation: 'decide', lastActivityAt: iso(30), waitingFor: null, ...over });
const gate = (id, min) => item({ id, state: 'you', waitingFor: { kind: 'review', gate: 'specification' }, lastActivityAt: iso(min) });

test('the next step follows recorded state: oldest decision, then a failed check, then readiness, then the current item', () => {
  const failing = item({ id: 'PF-0009', state: 'fail', latestVerification: { id: 'V-003', success: false, at: iso(5) } });
  const both = room({ ctx: { snap: { project: { name: 'Shop' }, items: [gate('PF-0002', 10), gate('PF-0001', 40), failing] } } });
  const first = both.fx.nextStep('ws');
  assert.match(first, /data-next="gate"/);
  assert.match(first, /Review the specification of PF-0001/, 'the oldest waiting decision comes first');
  assert.match(first, /data-gate="specification" data-gate-item="PF-0001"/, 'the existing gate dialog (note and tick) is the action');
  assert.match(first, /data-next-why aria-expanded="false"/);
  assert.match(first, /<div class="nl-more" id="nba-why-ws" hidden><p class="nl-full">/, 'PF-0206: Details shows the full text, the wait and the reason');
  assert.match(first, /<p class="nl-t" title="Review the specification of PF-0001/, 'PF-0206: the truncated line carries its full text');
  assert.match(first, /<span class="nl-k">[\s\S]*?Your decision<\/span>/, 'PF-0206: the badge names the state');
  assert.match(room({ ctx: { snap: { project: {}, items: [failing] } } }).fx.nextStep('ws'), /data-next="fail"[\s\S]*Fix the failed check of PF-0009[\s\S]*href="#\/item\/PF-0009"/);
  const ready = room({ ctx: { readiness: { pid: 'p1', data: { level: 'incomplete', steps: [{ id: 'initialized', status: 'done' }, { id: 'runtime', status: 'not-configured', optional: true }, { id: 'agent', status: 'missing', blocks: ['agentSession'] }] } }, snap: { project: {}, items: [item({})] } } });
  assert.match(ready.fx.nextStep('ws'), /data-next="readiness"[\s\S]*Choose this project&#39;s agent[\s\S]*data-readiness-action="agent"/, 'an optional step never leads; the readiness action is reused');
  const current = room({ ctx: { snap: { project: { activeWork: 'PF-0004' }, items: [item({ id: 'PF-0003', lastActivityAt: iso(1) }), item({ id: 'PF-0004', nextAction: 'yallaflow advance PF-0004' })] } } });
  const next = current.fx.nextStep('ws');
  assert.match(next, /data-next="item"[\s\S]*Continue PF-0004/, 'the active work item, not just the most recent');
  assert.match(next, /<code class="ltr">yallaflow advance PF-0004<\/code>/, 'Why this? names the recorded next action');
  const calm = room().fx.nextStep('ws');
  assert.match(calm, /data-next="none"[\s\S]*Nothing needs you/);
  assert.doesNotMatch(calm, /data-create/, 'PF-0206: the Workspace relies on the global Create work button');
  assert.match(room().fx.nextStep('home'), /data-create|data-next="none"/);
});

test('Needs-you cards say only you decide, show the exact command, and reuse the existing decision paths', () => {
  const ctx = room({
    ctx: {
      snap: { project: {}, items: [gate('PF-0005', 20), item({ id: 'PF-0002', state: 'you', waitingFor: { kind: 'question', questions: ['Q-001'] } }), item({ id: 'PF-0007', state: 'you', waitingFor: { kind: 'baseline' } })] },
      agent: { pid: 'p1', pending: [{ requestId: 'r1', title: 'Run a command', command: 'npm test', decisions: ['allow', 'deny'], provider: 'codex' }], session: { workId: 'PF-0005' } },
      execView: { limits: [], lanes: [], inbox: [{ project: 'p2', requestId: 'r2', title: 'Edit', decisions: ['allow', 'deny'], workId: 'PF-0101' }] },
      runtime: { pid: 'p1', data: { services: [{ id: 'web', name: 'Web', command: ['python3', '-m', 'http.server'], trust: { trusted: false, reason: 'changed' } }, { id: 'db', name: 'DB', command: ['x'], trust: { trusted: true } }] } }
    }
  });
  const kinds = [...ctx.fx.decisions('ws').map((d) => d.kind)];
  assert.deepEqual(kinds, ['perm', 'question', 'baseline', 'gate', 'cmd'], 'permissions first, then items oldest first (the gate waited 20 min, the others 30), then commands; another project stays off the Workspace');
  const html = ctx.fx.needsSection('ws');
  assert.equal((html.match(/class="rule"/g) ?? []).length, 5, 'every card states the rule');
  assert.match(html, /Only you can decide this\. A note and an explicit tick are required\./);
  assert.match(html, /data-agent-perm="r1" data-decision="allow">Allow once<\/button><button type="button" class="btn " data-agent-perm="r1" data-decision="deny">Deny/, 'the chat permission path');
  assert.match(html, /\$ npm test/, 'the exact command of the request');
  assert.match(html, /data-act="answer" data-act-item="PF-0002"/, 'the existing answer form');
  assert.match(html, /href="#\/item\/PF-0007">Review the draft/, 'the understanding draft is decided on its page');
  assert.match(html, /<pre class="cmdbox" dir="ltr">\$ python3 -m http\.server<\/pre>/);
  assert.match(html, /href="#\/run">Review and approve…<\/a>/, 'commands are approved on Run & services, never inline');
  assert.doesNotMatch(html, /data-rt=|data-run-approve/);
  const home = ctx.fx.needsSection('home');
  assert.match(home, /id="inbox"/, 'Home keeps the #/projects/inbox target');
  assert.match(home, /data-x-perm="r2" data-x-pid="p2" data-decision="allow"/, 'the execution inbox path for another project');
  const empty = room().fx.needsSection('home');
  assert.match(empty, /id="inbox"[\s\S]*role="status"><span class="chip done"><i><\/i>Nothing needs you<\/span>/, 'nothing waiting is one calm line');
  assert.doesNotMatch(empty, /class="dgrid"/);
  const ar = room({ lang: 'ar', ctx: { snap: { project: {}, items: [gate('PF-0005', 20)] } } }).fx.needsSection('ws');
  assert.match(ar, /القرار لك وحدك/);
  assert.match(css, /\.dcard \{/);
});

test('read-only consoles and monitored projects see the decisions without any action', () => {
  const base = { snap: { project: {}, items: [gate('PF-0005', 20), item({ id: 'PF-0002', state: 'you', waitingFor: { kind: 'question', questions: ['Q-001'] } })] }, agent: { pid: 'p1', pending: [{ requestId: 'r1', title: 'Run', command: 'npm test', decisions: ['allow', 'deny'] }], session: {} } };
  for (const over of [{ ctx: { ...base, consoleReadOnly: true, readOnly: true } }, { monitor: ['p1'], ctx: { ...base, readOnly: true } }]) {
    const ctx = room(over);
    const html = ctx.fx.needsSection('ws') + ctx.fx.nextStep('ws');
    assert.doesNotMatch(html, /data-gate=|data-act=|data-agent-perm|data-x-perm|data-create/);
    assert.match(html, /\$ npm test/, 'the request is still shown');
    assert.match(html, /href="#\/item\/PF-0005"/, 'and the item stays reachable');
  }
});

test('the agents timeline draws spans by status only, with a legend and a remembered toggle', () => {
  const lane = { project: 'p1', name: 'Shop', kind: 'home', parent: null, session: null, pending: [], lastStep: null,
    runs: [{ id: 'r1', state: 'running', lanes: [{ id: 'main', tasks: [{ id: 't1', workId: 'PF-0001', provider: 'codex', state: 'done', startedAt: iso(90), endedAt: iso(60) }, { id: 't2', workId: 'PF-0002', provider: 'codex', state: 'working', startedAt: iso(20), endedAt: null }, { id: 't3', workId: 'PF-0003', provider: 'codex', state: 'queued', startedAt: null }] }] }] };
  const ctx = room({ ctx: { execView: { inbox: [], limits: [], lanes: [lane] }, agent: { pid: 'p1', pending: [], history: [{ id: 's1', provider: 'claude', workId: 'PF-0004', startedAt: iso(200), endedAt: iso(150), status: 'ended', lastStop: { reason: 'error' } }] } } });
  const html = ctx.fx.timeline('ws');
  assert.equal((html.match(/class="sg /g) ?? []).length, 3, 'two started tasks and one session; a queued task never started');
  assert.match(html, /class="sg t-done /);
  assert.match(html, /class="sg t-active live"/);
  assert.match(html, /class="sg t-fail /);
  assert.match(html, /inset-inline-start:/, 'inline-start, so Arabic mirrors the axis');
  assert.match(html, /class="sl-now"/);
  assert.match(html, /class="legend"><span><i class="sw t-active"><\/i>working/);
  assert.doesNotMatch(html, /Understand|Change|Verify/, 'no invented stage spans');
  assert.doesNotMatch(ctx.fx.agentsSec('ws'), /id="tl-ws"/, 'closed by default');
  const open = room({ saved: { agentTimeline: true }, ctx: { execView: { inbox: [], limits: [], lanes: [lane] } } }).fx.agentsSec('ws');
  assert.match(open, /data-tl-toggle aria-pressed="true"/);
  assert.match(open, /id="tl-ws"/);
  assert.match(app, /store\.set\('agentTimeline', tlOpen\)/);
});

test('Getting started lists the readiness steps and stays dismissed once dismissed', () => {
  const readiness = { pid: 'p1', data: { level: 'incomplete', steps: [{ id: 'agent', status: 'choose' }, { id: 'runtime', status: 'done' }] } };
  const html = room({ ctx: { readiness } }).fx.gettingStarted();
  assert.match(html, /1\/2/);
  assert.match(html, /data-gs-dismiss/);
  assert.match(html, /href="#\/settings\/agents">Open/);
  assert.equal(room({ saved: { 'gsDismissed.p1': true }, ctx: { readiness } }).fx.gettingStarted(), '');
  assert.equal(room({ ctx: { readiness: { pid: 'p1', data: { level: 'ready', steps: [{ id: 'agent', status: 'done' }] } } } }).fx.gettingStarted(), '', 'nothing left to do, no checklist');
});

// ---------- PF-0191 (stage 4): the work item — list pane, now banner, checkpoint trace, receipts ----------
function itemRoom(over = {}) {
  const lang = over.lang ?? 'en';
  const context = vm.createContext({ ruleButtons: () => '', sessionRules: () => '',  toolTitle: (t) => String(t ?? ''), kItemState: () => null, sessFor: () => null, // PF-0239: knowledge sessions have their own tests
    lang, pid: 'p1', readOnly: false, agentsOn: true, agent: null, snap: { project: { name: 'Shop' }, items: [] },
    A: (ar, en) => (lang === 'ar' ? ar : en), esc, L: (v) => (v == null ? '' : typeof v === 'string' ? v : v[lang] ?? v.en), iso: esc,
    ic: (n) => `<svg data-ic="${n}"></svg>`, wcode: (id) => `<bdi class="ltr">${esc(id)}</bdi>`, chip: (s) => `<span class="chip ${s}">${s}</span>`,
    ROW_GLYPH: { you: '◆', fail: '✕', active: '●', new: '＋', done: '✓' }, TYPE: { feature: { en: 'feature' }, bug: { en: 'bug' } },
    STATE: { you: { en: 'waiting for you' }, fail: { en: 'failing' }, active: { en: 'working' }, paused: { en: 'agent\'s turn' }, done: { en: 'done' }, new: { en: 'new' }, held: { en: 'on hold' } },
    ST: ['understand', 'decide', 'change', 'verify', 'remember'].map((k) => ({ k, name: { en: k[0].toUpperCase() + k.slice(1) } })),
    stIndex: (k) => ['understand', 'decide', 'change', 'verify', 'remember'].indexOf(k), stName: (i) => ['Understand', 'Decide', 'Change', 'Verify', 'Remember'][i] ?? 'New', curIndex: (it) => it.cur ?? 1,
    GATE_AR: { specification: { ar: 'المواصفات', en: 'specification' } }, PROVIDER: { codex: 'Codex', claude: 'Claude Code' },
    formula: () => 'Each station = 20%.', nowText: (it) => it.now ?? 'now text', blockerText: (t) => t, agentOnItem: () => null,
    itemActions: (it) => (context.readOnly ? [] : it.waitingFor?.kind === 'question' ? ['answer', 'hold'] : ['hold']),
    items: () => context.snap.items, fwd: () => '→', sxOpen: () => '', ...over.ctx
  });
  vm.runInContext(`${cut('  // ---------- PF-0191 (stage 4): Control Room+ work item', '  // ---------- item ----------')}
this.fx = { itemListPane, nowBanner, traceRows, traceView, itemFlow, itemSteps, stationChips, set: (o) => { if ('ilq' in o) ilq = o.ilq; } };`, context);
  return context;
}
const at = (min) => new Date(Date.now() - min * 60000).toISOString();
const detailOf = () => ({
  checkpoints: [
    { skill: 'context-discovery', station: 'understand', status: 'completed', startedAt: at(300), completedAt: at(280), summary: 'Read the dashboard totals' },
    { skill: 'requirement-clarification', station: 'understand', status: 'completed', startedAt: null, completedAt: at(260), summary: null },
    { skill: 'specification', station: 'decide', status: 'in_progress', startedAt: at(200), completedAt: null, summary: null },
    { skill: 'implementation', station: 'change', status: 'pending', startedAt: null, completedAt: null, summary: null }
  ],
  gates: [{ gate: 'specification', status: 'approved', requestedAt: at(190), respondedAt: at(120), provenance: { via: 'console', identity: 'not verified' } }],
  verification: [{ id: 'V-001', success: false, command: 'npm test', at: at(60) }, { id: 'V-002', success: true, command: 'npm test', at: at(30) }],
  history: [{ kind: 'revision', skill: 'specification', from: 'completed', to: 'in_progress', reason: 'The scope changed', at: at(100) }]
});

test('the checkpoint trace draws only recorded checkpoints, gates, runs and history, grouped by station, with no actor', () => {
  const ctx = itemRoom();
  const d = detailOf();
  const rows = ctx.fx.traceRows(d);
  assert.deepEqual([...rows.map((r) => `${r.kind}:${r.code}`)], ['checkpoint:context-discovery', 'checkpoint:requirement-clarification', 'checkpoint:specification', 'gate:specification', 'history:specification', 'checkpoint:implementation', 'verification:V-001', 'verification:V-002'], 'grouped by station, then by recorded time; one row per record');
  assert.ok(rows.every((r) => !('actor' in r) && !('who' in r)), 'no actor field is invented');
  const pending = rows.find((r) => r.code === 'implementation');
  assert.equal(pending.start, null, 'a checkpoint without a recorded time has no time');
  const html = ctx.fx.traceView({ id: 'PF-0001', state: 'active', cur: 1 }, d);
  assert.equal((html.match(/class="tr-row /g) ?? []).length, 8);
  assert.equal((html.match(/class="tr-bar /g) ?? []).length, 7, 'every timed row has a bar or a point; the untimed one has none');
  assert.match(html, /title="implementation">implementation<\/code><\/div><div class="tr-track"><span class="tr-txt" style="inset-inline-start:0%"><span class="muted">not started yet/);
  assert.equal((html.match(/data-art="0"/g) ?? []).length, 1, 'a station name shows once for its group and opens its hand-offs');
  assert.match(html, /specification gate approved <span class="muted">· from the console, identity not verified<\/span>/, 'gate provenance is shown as recorded');
  assert.match(html, /class="tr-bar t-fail pt /, 'a failed run is a point');
  assert.match(html, /class="tr-bar t-work  live /, 'an open checkpoint runs to now');
  assert.match(html, /inset-inline-start:/, 'inline-start, so Arabic mirrors the axis');
  assert.doesNotMatch(html, /\b(you|codex|Codex|Claude)\b(?![^<]*waiting)/, 'no invented actors');
  assert.doesNotMatch(html, /[+−]\d+/, 'no invented counts');
  assert.match(ctx.fx.traceView({ routing: 'pending', state: 'new' }, { checkpoints: [], gates: [], verification: [], history: [] }), /not classified yet/);
  // PF-0209: a horizontal stepper (each step still opens the station's hand-off) with the trace folded under it.
  const panel = ctx.fx.itemFlow({ id: 'PF-0001', type: 'feature', state: 'active', cur: 1, completion: 37, stations: [{ status: 'done' }, { status: 'active' }, { status: 'todo' }, { status: 'na' }, { status: 'todo' }] }, d);
  assert.match(panel, /<li class="is-done" ><button type="button" class="is-b" data-art="0"[^>]*><span class="is-g" aria-hidden="true">✓<\/span><span class="is-l">Understand<\/span><span class="sr-only"> · done<\/span>/);
  assert.match(panel, /<li class="is-cur" aria-current="step"><button type="button" class="is-b" data-art="1"[^>]*><span class="is-g" aria-hidden="true">●<\/span><span class="is-l">Decide/, 'the current station is marked, in text too');
  assert.match(panel, /<li class="is-na" >[\s\S]*?not needed/, 'a skipped station says so');
  assert.match(panel, /<b>37%<\/b>/, 'the completion stays, once');
  assert.match(panel, /title="Each station = 20%\."/);
  assert.match(panel, /<details class="if-tl" data-sx="itrace" ><summary>Timeline & checkpoints <span class="muted">· 4 checkpoints · 2 checks<\/span><\/summary>[\s\S]*class="trace"/, 'the trace sits in an expandable section');
  assert.match(ctx.fx.itemSteps({ id: 'PF-0001', type: 'feature', state: 'you', cur: 1, stations: [{ status: 'done' }, { status: 'you' }] }), /<li class="is-you" aria-current="step">[\s\S]*?◆/, 'a step waiting for you is marked as yours');
  assert.match(css, /\.tr-row \{/);
  assert.match(css, /@media \(max-width: 640px\) \{[\s\S]*\.tr-txt \{ position: static;/, 'phones stack the trace text under the bar');
});

test('the work list beside the item marks the open item, filters, and says each state in words', () => {
  const items = [{ id: 'PF-0003', title: 'Done thing', type: 'bug', state: 'done' }, { id: 'PF-0001', title: 'Spec waits', type: 'feature', state: 'you' }, { id: 'PF-0002', title: 'Totals fail', type: 'bug', state: 'fail' }];
  const ctx = itemRoom({ ctx: { snap: { project: { name: 'Shop' }, items } } });
  const html = ctx.fx.itemListPane('PF-0002');
  assert.deepEqual([...html.matchAll(/data-ilist-item="([^"]+)"/g)].map((m) => m[1]), ['PF-0001', 'PF-0002'], 'PF-0203: open work only — waiting for you first, then failing');
  assert.deepEqual([...ctx.fx.itemListPane('PF-0003').matchAll(/data-ilist-item="([^"]+)"/g)].map((m) => m[1]), ['PF-0001', 'PF-0002', 'PF-0003'], 'a finished item on screen stays listed');
  assert.match(html, /<a class="il-all tiny" href="#\/lines">All work, including finished →<\/a>/);
  assert.match(html, /<a class="wrow on" href="#\/item\/PF-0002" data-ilist-item="PF-0002" aria-current="page">/);
  assert.match(html, /<span class="w-l s-fail">failing<\/span>/, 'the state glyph comes with a text label');
  assert.match(html, /data-ilq value=""/);
  ctx.fx.set({ ilq: 'totals' });
  assert.deepEqual([...ctx.fx.itemListPane('PF-0002').matchAll(/data-ilist-item="([^"]+)"/g)].map((m) => m[1]), ['PF-0002']);
  ctx.fx.set({ ilq: 'zzz' });
  assert.match(ctx.fx.itemListPane('PF-0002'), /No matching work item/);
  assert.match(app, /<div class="iv-nav" id="ilist-pane" \$\{itemNav \? '' : 'hidden'\}>\$\{itemListPane\(it\.id\)\}<\/div>/, 'PF-0209: the list folds away behind Open work');
  assert.match(app, /if \(t\.hasAttribute\('data-inav'\)\) \{ itemNav = !itemNav; store\.set\('itemNav', itemNav\);/, 'and the choice is remembered');
  assert.match(app, /else if \(e\.target\.matches\('\[data-ilq\]'\)\) \{ ilq = e\.target\.value; render\(\); \}/);
});

test('the now banner says whose turn it is and offers the existing action; read-only shows none', () => {
  const gate = { id: 'PF-0005', title: 'Spec', state: 'you', waitingFor: { kind: 'review', gate: 'specification' }, now: 'Waiting for your review (specification).' };
  const ctx = itemRoom();
  const html = ctx.fx.nowBanner(gate, null);
  assert.match(html, /data-now="you"><span class="nb-who">◆ Your turn<\/span>/);
  assert.match(html, /data-gate="specification" data-gate-item="PF-0005"/, 'the gate dialog (note and tick) is the main action');
  assert.match(ctx.fx.nowBanner({ id: 'PF-0002', state: 'you', waitingFor: { kind: 'question', questions: ['Q-001'] } }, null), /data-act="answer" data-act-item="PF-0002"/);
  assert.match(ctx.fx.nowBanner({ id: 'PF-0007', state: 'fail' }, { verification: [{ id: 'V-002' }] }), /data-now="fail"[\s\S]*data-dtab="ver" data-jump/);
  assert.match(ctx.fx.nowBanner({ id: 'PF-0006', state: 'active' }, null), /● Agent's turn[\s\S]*data-chat-item="PF-0006"/, 'no provider is named unless a session is working on it');
  const ro = itemRoom({ ctx: { readOnly: true } });
  const quiet = ro.fx.nowBanner(gate, null) + ro.fx.nowBanner({ id: 'PF-0002', state: 'you', waitingFor: { kind: 'question', questions: ['Q-001'] } }, null);
  assert.doesNotMatch(quiet, /data-gate=|data-act=|data-chat-item/);
  assert.match(app, /\$\{actionBar\(it, \{ banner: true \}\)\}/, 'the action bar leaves the banner\'s action out on the item page');
});

function chatRoom(lang = 'en') {
  const context = vm.createContext({ ruleButtons: () => '', sessionRules: () => '',  toolTitle: (t) => String(t ?? ''),  A: (ar, en) => (lang === 'ar' ? ar : en), L: (v) => v.en, esc, agent: null, richText: (t) => `<p>${esc(t)}</p>`, messageState: () => '', readOnly: false, PROVIDER: { codex: 'Codex' } });
  vm.runInContext(`${cut('  function agentEntries(events) {', '  // The agent chat as a floating window')}
    ${cut('  function groupSteps(entries) {', '  // PF-0105: the message that starts or continues')}
    ${cut('  let chatOlder = { busy: false, error: null }; // loading older messages', '  function agentPanel(it) {')}
    globalThis.fx = { html: () => chatEntriesHtml(), set: (a) => { agent = a; }, perm: permCard, group: (e) => groupSteps(agentEntries(e)) };`, context);
  return context.fx;
}

test('work receipts group consecutive steps of one kind, open to the full titles, and never invent counts', () => {
  const fx = chatRoom();
  const tool = (id, kind, title, status = 'completed', min = 5) => ({ type: 'tool.started', toolCallId: id, kind, title, status, at: at(min) });
  const events = [{ type: 'message.sent', text: 'go' }, tool('r1', 'read', 'Read src/a.js'), tool('r2', 'read', 'Read src/b.js'), tool('r3', 'search', 'Search "total"'), tool('e1', 'edit', 'Edit src/a.js'), tool('x1', 'execute', 'npm test', 'failed'), tool('x2', 'execute', 'npm test -- --grep total'), { type: 'message.done', text: 'Done.' }];
  assert.deepEqual([...fx.group(events).map((e) => (e.kind === 'steps' ? `${e.toolKind}×${e.steps.length}` : e.kind))], ['user', 'read×3', 'tool', 'execute×2', 'agent'], 'same kind folds; another kind starts a new receipt');
  fx.set({ events });
  const html = fx.html();
  assert.match(html, /<details class="atools" data-steps="r1" ><summary><span class="rc-ic k-read" aria-hidden="true">[\s\S]*?<span class="rc-t">3 reads<\/span>/);
  assert.match(html, /<details class="atools one" data-steps="t:e1" ><summary><span class="rc-ic k-edit"[\s\S]*?<span class="rc-t" dir="auto">Edit src\/a\.js<\/span><span class="rc-at ltr">\d\d:\d\d<\/span>/, 'a single step is a receipt with its title and time');
  assert.match(html, /<span class="rc-t">2 commands · 1 failed<\/span>/);
  assert.match(html, /<div class="rc-l"><div class="atool done"><span>✓<\/span> <span dir="auto">Read src\/a\.js<\/span>/, 'opening shows every full title');
  assert.doesNotMatch(html.replace(/\d\d:\d\d/g, ''), /[+−]\d+|\d+ lines?/, 'no line counts: the events do not carry them');
  // steps without a recorded kind keep the earlier "N steps" wording
  fx.set({ events: ['a', 'b'].map((id) => ({ type: 'tool.started', toolCallId: id, title: `yallaflow ${id}`, status: 'completed' })) });
  assert.match(fx.html(), /<details class="atools" data-steps="a" ><summary>[\s\S]*2 steps/);
});

test('a permission request in the conversation is an inline decision card on the existing allow/deny hooks', () => {
  const fx = chatRoom();
  const card = fx.perm({ requestId: 'r7', title: 'Run a command', provider: 'codex', command: 'php artisan migrate --database=testing', decisions: ['allow', 'deny'], at: at(2) });
  assert.match(card, /^<article class="aperm open dcard inline k-perm" data-perm-state="open"/);
  assert.match(card, /Codex asks for your permission: Run a command/);
  assert.match(card, /\$ php artisan migrate --database=testing/, 'the exact command');
  assert.match(card, /<p class="rule"><svg[^>]*>[\s\S]*?<\/svg><span>Only you can decide this\./);
  assert.match(card, /<button type="button" class="btn you" data-agent-perm="r7" data-decision="allow">Allow once<\/button><button type="button" class="btn " data-agent-perm="r7" data-decision="deny">Deny<\/button>/);
  const done = fx.perm({ requestId: 'r7', title: 'Run a command', decisions: ['allow', 'deny'], decision: 'deny', by: 'timeout' });
  assert.doesNotMatch(done, /data-agent-perm/, 'an answered request has no buttons');
  assert.match(done, /data-perm-state="deny"[\s\S]*Denied \(no answer, denied automatically\)/);
  const ar = chatRoom('ar').perm({ requestId: 'r7', title: 'x', decisions: ['allow', 'deny'] });
  assert.match(ar, /القرار لك وحدك/);
});

// PF-0191 (stage 5): the Agents page — the event log, the sessions roster, and Review & merge.
function agentsPage(over = {}) {
  const lang = over.lang ?? 'en';
  const saved = new Map(Object.entries(over.saved ?? {}));
  const context = vm.createContext({ ruleButtons: () => '', sessionRules: () => '',  toolTitle: (t) => String(t ?? ''), kItemState: () => null, sessFor: () => null, // PF-0239: knowledge sessions have their own tests
    lang, pid: 'p1', agentsOn: true, readOnly: false, execView: { lanes: [], inbox: [] }, execError: null, team: { git: true, worktrees: [], overlaps: [] }, snap: { project: { name: 'Shop' } },
    agent: null, selecting: false, selected: [], location: { hash: '' },
    store: { get: (k, d) => (saved.has(k) ? saved.get(k) : d), set: (k, v) => saved.set(k, v) }, document: { addEventListener() {}, querySelector: () => null }, render() {}, setTimeout: () => 1,
    A: (ar, en) => (lang === 'ar' ? ar : en), esc, L: (v) => (v == null ? '' : typeof v === 'string' ? v : v[lang] ?? v.en), fwd: () => '→', ago: () => '5m ago', ic: (n) => `<svg data-ic="${n}"></svg>`,
    wcode: (id) => `<bdi class="ltr">${esc(id)}</bdi>`, provChip: (p) => `<span class="prov">${p ?? '—'}</span>`, nameOf: (id) => ({ p1: 'Shop' })[id] ?? '', itemsOf: () => [{ id: 'PF-0006', title: 'VAT rounding' }],
    canAct: () => !over.readOnly, stopText: (r) => `stopped:${r}`, STOP_LABEL: { usage_limit: { ar: 'حد', en: 'reached its usage limit' }, error: { ar: 'خطأ', en: 'stopped on an error' } },
    continueText: (it, stop) => `Continue ${it.id}. Start with yallaflow handoff ${it.id} (${stop.reason})`, PROVIDER: { codex: 'Codex', claude: 'Claude Code' },
    agentLanes: () => context.lanes ?? [], decisions: () => [], limitNotices: () => '', timeline: () => '<div class="sl"></div>', agentLanesSection: () => '<section id="agents"></section>', pageLoader: () => '', devPanel: () => '', chip: (s) => s, ST: [], stIndex: () => 0, baseName: (p) => p,
    teamLabel: () => (lang === 'ar' ? 'الوكلاء ونسخ العمل' : 'Agents & worktrees'),
    agentInfo: null, gsel: {}, STATE: {}, TASK_LABEL: {}, TYPE: {}, stHue: () => 'var(--s1)', stName: () => 'Change', curIndex: () => 2, items: () => [], projectGit: () => null, FINAL_TASK: ['done', 'failed', 'skipped', 'cancelled'], // PF-0198: the Agent Control Center map reads these
    ...over.ctx
  });
  if (over.readOnly) context.readOnly = true;
  vm.runInContext(`${cut('  // ---------- PF-0191 (stage 5): Agents', '  // ---------- insights:')}
this.fx = { viewTeam, rosterSec, rosterRows, evlogDock, logEvent, evlog, EVLOG_MAX, setOpen: (v) => { evlogOpen = v; } };`, context);
  return context;
}
const liveLane = { project: 'p1', name: 'proj', kind: 'home', session: { provider: 'codex', status: 'working', workId: 'PF-0006', recordId: 's1', startedAt: iso(40) }, lastStep: { title: 'npm test', at: iso(1) }, runs: [] };
const otherLane = { project: 'lane-2', name: 'yf/PF-0002', kind: 'lane', parent: 'p1', session: { provider: 'claude', status: 'idle', workId: 'PF-0002', recordId: 's2', startedAt: iso(70) }, lastStep: null, runs: [] };

test('the event log is in memory, bounded to 200, collapsed by default, remembered, and drawn on the Agents page only', () => {
  const ctx = agentsPage();
  const dock = ctx.fx.evlogDock();
  assert.match(dock, /data-evlog-toggle aria-expanded="false" aria-controls="evlog-body"/);
  assert.match(dock, /id="evlog-body" hidden>/, 'collapsed by default');
  assert.match(dock, /aria-live="polite" data-evlog-live/);
  for (let i = 0; i < 260; i++) ctx.fx.logEvent({ type: 'agent', project: 'p1', event: { type: 'tool.started', title: `step ${i}`, at: iso(1) } });
  ctx.fx.logEvent({ type: 'agent', project: 'p1', event: { type: 'message.delta', text: 'chunk' } });
  ctx.fx.logEvent({ type: 'execution', project: 'p1', at: iso(0) });
  ctx.fx.logEvent({ type: 'change', project: 'p1', at: iso(0) });
  assert.equal(ctx.fx.EVLOG_MAX, 200);
  assert.equal(ctx.fx.evlog.length, 200, 'the oldest entries are dropped');
  assert.equal(ctx.fx.evlog.at(-1).text.en, 'Project records changed');
  assert.equal(ctx.fx.evlog.at(-2).text.en, 'Queues or lanes changed');
  assert.ok(!ctx.fx.evlog.some((e) => /chunk/.test(e.text.en)), 'message deltas are not logged');
  ctx.fx.setOpen(true);
  const open = ctx.fx.evlogDock();
  assert.match(open, /aria-expanded="true"/);
  assert.equal((open.match(/class="ev-r/g) ?? []).length, 200);
  assert.match(open, /<time class="ev-t ltr"[^>]*>\d\d:\d\d:\d\d<\/time>[\s\S]*?<span class="ev-s"><bdi>Shop<\/bdi><\/span><span class="ev-x" dir="auto">Project records changed<\/span>/, 'newest first: time, source, text');
  assert.equal(agentsPage({ saved: { eventLog: true } }).fx.evlogDock().includes('aria-expanded="true"'), true, 'the open state is read from the store');
  assert.match(app, /store\.set\('eventLog', evlogOpen\)/);
  assert.match(app, /logEvent\(event\); \/\/ PF-0191 \(stage 5\)/, 'fed from the existing /api/events stream; no new route');
  assert.equal((app.match(/evlogDock\(\)/g) ?? []).length, 2, 'drawn only by viewTeam (one call besides the definition)');
  assert.match(cut('  function viewTeam() {', '  function teamHead() {'), /evlogDock\(\)/);
});

test('the sessions roster lists live lanes and earlier sessions with the existing hooks, and no actions when read-only', () => {
  const lanes = [[liveLane, { key: 'working', tone: 'active', label: 'working', work: 'PF-0006' }, 'p1'], [otherLane, { key: 'approval', tone: 'you', label: 'needs your approval', work: 'PF-0002' }, 'p1']];
  const agent = { pid: 'p1', session: null, resumable: [{ id: 'h1' }], history: [{ id: 's1', provider: 'codex', workId: 'PF-0006', startedAt: iso(40), status: 'running' }, { id: 'h1', provider: 'codex', workId: 'PF-0005', startedAt: iso(200), endedAt: iso(150), status: 'ended', lastStop: { reason: 'usage_limit' } }] };
  const ctx = agentsPage({ ctx: { lanes, agent } });
  const html = ctx.fx.rosterSec();
  assert.equal(ctx.fx.rosterRows().length, 3, 'the live session is not listed twice');
  assert.match(html, /<table class="roster">/);
  assert.match(html, /data-chat-item="PF-0006" data-chat-draft=""/, 'open the conversation through the existing chat hook');
  assert.match(html, /data-x-act="cancel" data-x-pid="p1"/);
  assert.match(html, /data-x-act="end" data-x-pid="p1"/);
  assert.match(html, /data-x-open="lane-2" data-x-work="PF-0002"/, 'a lane in another checkout opens through the existing project switch');
  assert.match(html, /data-agent-resume="h1"/, 'resume an earlier session with the existing hook');
  assert.match(html, /data-copy="Continue PF-0005\. Start with yallaflow handoff PF-0005/, 'resume from the handoff message');
  assert.match(html, /<span class="chip you"><i><\/i>needs your approval<\/span>/, 'the status chip carries its words');
  assert.doesNotMatch(html, /data-x-act="end" data-x-pid="lane-2"/, 'Claude Code has no End in the console');
  const ro = agentsPage({ readOnly: true, ctx: { lanes, agent } }).fx.rosterSec();
  assert.doesNotMatch(ro, /data-chat-item|data-x-act|data-x-open|data-agent-resume|data-copy|class="ro-a"/);
  assert.match(ro, /needs your approval/, 'read-only still shows the sessions');
  const page = agentsPage({ ctx: { lanes, agent } }).fx.viewTeam();
  assert.match(page, /never asks for an API key/, 'the subscription line stays on Agents');
  assert.ok(page.indexOf('h-tm-tl') < page.indexOf('h-tm-ro') && page.indexOf('h-tm-ro') < page.indexOf('id="agents"') && page.indexOf('id="agents"') < page.indexOf('h-tm-wt'), 'timeline, roster, lanes, worktrees');
  assert.match(page, /class="card flush tl-panel tl-scroll" role="region" tabindex="0"/, 'the timeline is always open and scrolls in its own box');
  assert.match(page, /data-team-queue/);
  assert.doesNotMatch(agentsPage({ readOnly: true, ctx: { lanes, agent } }).fx.viewTeam(), /data-team-queue/);
  assert.match(css, /\.tl-scroll \{ overflow-x: auto;/);
});

test('Review & merge stays gated by the tick, never pushes, and says why it is disabled in a conflict', async () => {
  const review = (ok, conflicts) => ({ ok, planHash: 'h', conflicts, historySecrets: [], agentChecks: [], manual: [],
    readiness: [{ id: 'task', level: 'ok', text: 'DONE' }, ...(conflicts.length ? [{ id: 'conflicts', level: 'block', text: 'conflicts' }] : [])],
    changes: [{ path: 'src/a.js', committed: false, approved: true }], plan: { lane: { branch: 'yf/PF-0004' }, target: { branch: 'main' }, workIds: ['PF-0004'], laneMessage: 'm', checks: [{ argv: ['npm', 'test'] }], expectedKnowledge: [], hooks: [], approved: ['src/a.js'] } });
  const run = async (r) => {
    const dlg = { open: true, innerHTML: '' };
    const context = vm.createContext({ ruleButtons: () => '', sessionRules: () => '',  toolTitle: (t) => String(t ?? ''),  lang: 'en', A: (ar, en) => en, esc, ic: (n) => `<svg data-ic="${n}"></svg>`, trDir: () => '', trHtml: (x) => esc(x.text), why: (e) => e.message,
      lockRule: (t) => `<p class="rule">${t}</p>`, api: async () => r, document: { getElementById: () => dlg, body: { appendChild() {} }, createElement: () => dlg } });
    vm.runInContext(`${cut('  // Arabic headings for the server', '  async function approveMerge() {')}\nthis.fx = { openReview, state: () => reviewState };`, context);
    await context.fx.openReview('p1', 'lane-4');
    return { html: dlg.innerHTML, state: context.fx.state() };
  };
  const clean = await run(review(true, []));
  assert.match(clean.html, /data-review-confirm >/, 'the tick is enabled when the plan is ready');
  assert.match(clean.html, /type="submit" data-review-start disabled>/, 'merge starts disabled until ticked');
  assert.doesNotMatch(clean.html, /data-review-blocked/);
  assert.match(clean.html, /never merges without your explicit confirmation, and never pushes/);
  assert.equal(clean.state.planHash, 'h');
  const conflict = await run(review(false, ['src/a.js']));
  assert.match(conflict.html, /data-review-confirm disabled>/);
  assert.match(conflict.html, /data-review-start disabled aria-describedby="rv-why">/);
  assert.match(conflict.html, /<p class="xs-why" id="rv-why" role="note" data-review-blocked>[\s\S]*Merge is disabled: 1 file\(s\) conflict\. Resolve them in your editor or send the task back to its agent/);
  assert.match(conflict.html, /YallaFlow never resolves a conflict automatically/);
  assert.match(conflict.html, /data-sendback="lane-4" data-home="p1"/);
  assert.equal(conflict.state.ok, false);
  assert.match(app, /if \(e\.target\.matches\?\.\('\[data-review-confirm\]'\)\) \{ const b = document\.querySelector\('\[data-review-start\]'\); if \(b\) b\.disabled = !e\.target\.checked \|\| !reviewState\?\.ok; \}/, 'the tick handler is unchanged');
  assert.match(app, /JSON\.stringify\(\{ laneId: s\.laneId, planHash: s\.planHash, exclude: s\.exclude, include: s\.include, checksInclude: s\.checks, confirmed: true, acceptMinimumVersion: '1\.5\.0' \}\)/, 'the approval still sends the reviewed plan hash');
  assert.doesNotMatch(app, /execution\/push|\/push`/, 'the console has no push route');
});

// ---- PF-0191 (stage 6): Run & services, Settings, Verification and the guided welcome ----
const svcReview = (id, over = {}) => ({ id, definitionHash: `sha256:${id}`, covered: ['docker-compose.yml'], notCovered: [], blocking: [], shared: { shared: false }, trust: { trusted: false, reason: 'never' },
  effective: { command: ['docker', 'compose', 'up', id], cwd: '.', folder: '/home/dev/shop', profile: '.yallaflow/runtime.yaml', env: ['DB_PASSWORD', 'API_TOKEN'], ports: [8000], ready: null, stopSignal: 'SIGTERM', stopTimeoutSeconds: 10, dependsOn: [] }, ...over });

test('services approval shows the exact command, its folder and env names (never values); trust stays behind its tick', () => {
  const context = vm.createContext({ ruleButtons: () => '', sessionRules: () => '',  toolTitle: (t) => String(t ?? ''),  lang: 'en', A: (ar, en) => en, esc, readOnly: false, setupBusy: null, runtimeBusy: {}, runtimeReview: {}, rtTicked: new Set(), L: (v) => v?.en ?? v, fwd: () => '→', PROVIDER: {} });
  vm.runInContext(`${cut('  let bulkPid = null;', '  async function approveAll(start) {')}\n${cut('  function reviewPanel(sv) {', '  async function loadReview(id) {')}\nthis.fx = { runApprove, reviewPanel, bulkReview };`, context);
  const sv = { id: 'web', name: 'Web', trust: { trusted: false, reason: 'never' } };
  context.fx.bulkReview.web = svcReview('web');
  const card = context.fx.runApprove({ services: [sv] });
  assert.match(card, /data-approve-command>\$ docker compose up web</, 'the exact command is on the card, not behind a disclosure');
  assert.match(card, /data-approve-cwd>\/home\/dev\/shop</);
  assert.match(card, /Environment \(names only, never values\)<\/dt><dd class="ltr mono" dir="ltr" data-approve-env>DB_PASSWORD, API_TOKEN</);
  assert.doesNotMatch(card, /DB_PASSWORD=|API_TOKEN=/, 'no value is ever shown');
  assert.match(card, /data-approve-service="web" data-approve-hash="sha256:web"/);
  // The per-service review (shared or blocked services): the trust button waits for its tick.
  context.runtimeReview.web = svcReview('web');
  const panel = context.fx.reviewPanel(sv);
  assert.match(panel, /\[&quot;docker&quot;,&quot;compose&quot;,&quot;up&quot;,&quot;web&quot;\]/, 'the exact argv');
  assert.match(panel, /DB_PASSWORD, API_TOKEN/);
  assert.match(panel, /data-trust-input="web" >[\s\S]*data-rt="trust" data-id="web" data-needs-tick="web" disabled>/, 'disabled until ticked');
  context.rtTicked.add('trust:web');
  assert.match(context.fx.reviewPanel(sv), /data-needs-tick="web" >Trust this service/);
  context.readOnly = true;
  assert.doesNotMatch(context.fx.reviewPanel(sv), /data-trust-input|data-rt=/, 'read-only: no approval');
  assert.equal(context.fx.runApprove({ services: [sv] }), '');
  // The health table: one row per service with its exact command, and shared or outside services named.
  const row = cut('  function serviceCard(sv) {', '  // ---------- Analyze → Review and save');
  assert.match(row, /data-l="\$\{esc\(A\('الأمر بالضبط', 'Exact command'\)\)\}"><code class="ltr mono" dir="ltr"/);
  assert.match(row, /A\('مشتركة مع مشاريع أخرى', 'Shared with other projects'\)/);
  assert.match(row, /A\('خارج YallaFlow', 'Outside YallaFlow'\)/);
  for (const hook of ['data-rt="start"', 'data-rt="stop"', 'data-rt="restart"', 'data-rt-review=', 'data-rt-logs=', 'data-svc-edit=', 'data-in-approve-card']) assert.ok(row.includes(hook), hook);
});

test('Settings rows reuse the existing controls: theme with follow-system, density, sidebar, language; machine setup keeps the subscription-only line', () => {
  const make = (over = {}) => {
    const context = vm.createContext({ ruleButtons: () => '', sessionRules: () => '',  toolTitle: (t) => String(t ?? ''),  lang: 'en', theme: null, density: 'comfortable', sideRail: false, readOnly: false, setupBusy: null, A: (ar, en) => en, esc, ic: (n) => `<svg data-ic="${n}"></svg>`, agentSetupCard: () => '<div data-agent-setup></div>', ...over });
    vm.runInContext(`${cut('  function segRow(', '  function viewSettings() {')}\nthis.fx = { appearanceSec, machineSec };`, context);
    return context.fx;
  };
  const ap = make().appearanceSec();
  assert.match(ap, /data-set-theme="system" aria-pressed="true">System/, 'with no choice the theme follows the system');
  assert.match(ap, /data-set-theme="dark" aria-pressed="false">Dark/);
  assert.match(ap, /data-set-density="comfortable" aria-pressed="true"/);
  assert.match(ap, /data-set-side="rail" aria-pressed="false">Icons/);
  assert.match(ap, /data-set-lang="ar" aria-pressed="false">/);
  assert.match(make({ theme: 'dark', density: 'compact', lang: 'ar', A: (ar) => ar }).appearanceSec(), /data-set-theme="dark" aria-pressed="true"[\s\S]*data-set-density="compact" aria-pressed="true"[\s\S]*data-set-lang="ar" aria-pressed="true"/);
  // The buttons call the same functions as the shell's menu (preferences saved by setTheme/setLang).
  assert.match(app, /if \(b\.dataset\.setTheme\) setTheme\(b\.dataset\.setTheme === 'system' \? null : b\.dataset\.setTheme\);/);
  assert.match(app, /else if \(b\.dataset\.setDensity\) \{ if \(b\.dataset\.setDensity !== density\) toggleDensity\(\); \}/);
  assert.match(app, /else if \(b\.dataset\.setLang\) setLang\(b\.dataset\.setLang\);/);
  assert.match(app, /function setLang\(next\) \{ lang = next; store\.set\('lang', lang\); savePrefs\(\{ language: lang \}\); render\(\); \}/);
  const mc = make().machineSec();
  assert.match(mc, /id="set-machine"[\s\S]*data-agents-rescan[\s\S]*<div data-agent-setup><\/div>[\s\S]*data-subscription-only[\s\S]*no field for an API key/);
  const ro = make({ readOnly: true }).machineSec();
  assert.doesNotMatch(ro, /data-agents-rescan|data-agent-setup/, 'read-only: nothing to install or sign in to');
  // Every existing settings control is still there.
  const settings = cut('  function viewSettings() {', '  // The add-service form is never redrawn');
  for (const part of ['appearanceSec()', 'agentsSection()', 'machineSec()', 'data-mode-switch="monitor"', 'data-remove-project=', 'data-open-folder=', 'gitLine(g)', 'addServicePanel()', 'stackSection()']) assert.ok(settings.includes(part), part);
  const agents = cut('  function agentsSection() {', '  // PF-0112 D15');
  for (const part of ['data-agents-settings', 'approvalWaitForm(d)', 'data-agents-launch']) assert.ok(agents.includes(part), part);
});

test('the guided welcome: three paths, each saying what it writes; set up a folder opens the picker; read-only offers none', () => {
  const calls = { opened: [], hash: null, prefs: [] };
  const make = (readOnly, lang = 'en') => {
    const context = vm.createContext({ ruleButtons: () => '', sessionRules: () => '',  toolTitle: (t) => String(t ?? ''),  A: (ar, en) => (lang === 'ar' ? ar : en), esc, readOnly, lang, machineInfo: null, agentSetupCard: () => '', savePrefs: (p) => calls.prefs.push(p), openFolder: (m) => calls.opened.push(m), location: { set hash(v) { calls.hash = v; } } });
    vm.runInContext(`${cut('  let welcomeSetup = false;', '  function viewProjects() {')}\nthis.fx = { welcomePanel, chooseIntent, intent: () => folderIntent };`, context);
    return context.fx;
  };
  const html = make(false).welcomePanel();
  assert.match(html, /<h1 id="page-h" class="wl-t">/, 'the welcome carries the page heading');
  assert.deepEqual([...html.matchAll(/data-intent-go="(\w+)"/g)].map((m) => m[1]), ['create', 'manage', 'monitor']);
  assert.match(html, /Set up an existing folder[\s\S]*Writes:<\/span> <span class="ltr">\.yallaflow\/<\/span> \+ managed blocks, after your tick/);
  assert.match(html, /data-welcome-agent="checking"/);
  const fx = make(false);
  fx.chooseIntent('manage');
  assert.deepEqual(calls.opened, ['existing'], 'Set up an existing folder opens the folder picker, which leads to the preview and its tick');
  assert.equal(fx.intent(), 'manage');
  fx.chooseIntent('create');
  assert.equal(calls.hash, '#/new');
  assert.ok(!/data-intent-go/.test(make(true).welcomePanel()), 'read-only: no path is offered');
  assert.match(make(false, 'ar').welcomePanel(), /جهّز مجلدًا موجودًا[\s\S]*يكتب:<\/span> لا شيء/);
  // The New project page keeps the wizard and offers the existing-folder path; the picker is unchanged.
  const page = cut('  function viewNew() {', '  function newBody() {');
  assert.match(page, /data-folder-open="existing"/);
  assert.match(page, /\$\{newBody\(\)\}/);
  assert.match(app, /if \(!t \|\| atHome\) return `<div class="fpick-foot" data-folder-foot>/, 'the folder footer is unchanged');
  assert.match(app, /function folderRoots\(x\) \{\n {4}const roots = x\?\.roots \?\? \[\];/, 'drives and roots (Windows) are unchanged');
});

test('Verification lists recorded runs only: id, item, result, command and time; read-only has nothing to act on', () => {
  const runs = [{ id: 'V-002', success: false, command: 'npm test', at: iso(5), summary: '146 passed, 2 failed', workId: 'PF-0007', title: 'Overdue reminders' }, { id: 'V-001', success: true, command: 'npm test -- --grep vat', at: iso(60), summary: null, workId: 'PF-0002', title: 'VAT' }];
  const make = (verifyRuns) => {
    const context = vm.createContext({ ruleButtons: () => '', sessionRules: () => '',  toolTitle: (t) => String(t ?? ''),  lang: 'en', pid: 'p1', snap: { project: { name: 'Shop' }, items: [] }, A: (ar, en) => en, esc, ago: () => '5 min ago', wcode: (id) => `<bdi class="ltr">${esc(id)}</bdi>`, pageLoader: (t) => `<div class="pageload">${t}</div>`, items: () => [], api: async () => ({}) });
    vm.runInContext(`${cut('  let verifyRuns = null;', '  // ---------- insights')}\nthis.fx = { viewVerify, set: (v) => { verifyRuns = v; } };`, context);
    context.fx.set(verifyRuns);
    return context.fx;
  };
  const html = make({ pid: 'p1', sig: '', runs, unread: 0, more: 0 }).viewVerify();
  assert.match(html, /<h1 id="page-h">Verification<\/h1>/);
  assert.match(html, /data-verify-run="PF-0007\/V-002" class="is-fail"[\s\S]*✕<\/span>Failed[\s\S]*href="#\/item\/PF-0007"[\s\S]*\$ npm test[\s\S]*146 passed, 2 failed/);
  assert.match(html, /data-verify-run="PF-0002\/V-001" class=""[\s\S]*✓<\/span>Passed/);
  assert.match(html, /<b>1<\/b><span>passed<\/span>[\s\S]*<b>1<\/b><span>failed<\/span>/);
  assert.doesNotMatch(html, /<button|data-rt|data-verify-act/, 'nothing to act on: the list only reads the records');
  assert.match(make({ pid: 'p1', sig: '', runs: [], unread: 0, more: 0 }).viewVerify(), /data-verify-none/);
  assert.match(make(null).viewVerify(), /class="pageload"/);
  assert.match(app, /const views = \{[^}]*verify: viewVerify/);
  assert.match(app, /navLink\('#\/verify', 'verify', A\('التحقق', 'Verification'\)/);
});

// PF-0191 review fixes: the merge review shows its error instead of hanging, Verification loads when
// reached by an in-app link, scrolled panes keep their place across redraws, and the palette runs
// exactly the entry it drew.
test('review fixes: no shadowed why in openReview, verify loads on navigation, scroll kept, palette runs drawn entries', () => {
  const start = app.indexOf('async function openReview(');
  const body = app.slice(start, app.indexOf('\n  }\n', start));
  assert.doesNotMatch(body, /const why\b/, 'a local `why` would shadow the error helper used in the catch');
  assert.match(body, /catch[\s\S]*why\(err\)/, 'the failed review still reports its reason');
  assert.match(app, /\['team', 'projects', 'overview', 'run', 'settings', 'map', 'lines', 'new', 'insights', 'verify', 'tickets'\]\.includes/);
  assert.match(app, /const SCROLL_KEEP = '[^']*\.ilist, \.side-scroll/);
  assert.match(app, /pal\.shown = entries;/);
  assert.match(app, /const entry = \(pal\?\.shown \?\? palEntries\(\)\)\[k\];/);
  assert.doesNotMatch(app, /next: A\(`وافق على أمر «\$\{esc\(sv\.name\)\}»`/, 'next is escaped once, in nextStep');
});

// PF-0192: the Workspace opens on the kanban board; the other panels follow below it.
test('Workspace opens on the board (PF-0198: after the compact next-action bar and summary row), before Needs you and agents', () => {
  assert.match(app, /let wsMode = store\.get\('wsMode', 'board'\) === 'list' \? 'list' : 'board';/);
  const start = app.indexOf('function viewMap()');
  const body = app.slice(start, app.indexOf('\n  }\n', start));
  assert.match(body, /return head \+ wsNext\(\) \+ strip \+ open \+ `<div class="g-main ws-below"><div class="gcol">\$\{wsStrips\(\)\}/);
  assert.match(body, /\$\{wsToolbar\(seg\)\}\$\{store\.get\('wsSumHidden', false\) === true \? '' : wsSummary\(\)\}/, 'PF-0206: the toolbar, then the remembered summary row');
  assert.match(body, /const strip = wsMode === 'board' \? '' : stationStrip\('wide'\);/, 'the board columns carry the counts');
});
