/* Concept Mix — Control Room+ : shared UI helpers and the shell
 * (labelled sidebar ⇄ icon rail, 3-instrument status bar, ⌘K palette, Needs-you drawer, menus, dialogs, toasts).
 * Started from concept B's ui.js (research only). */
(function () {
  'use strict';
  const YF = window.YF, B = window.YFB;

  /* ---------- local UI state (not in the URL) ---------- */
  const S = {
    menu: null, dialog: null, view: 'list', filter: 'all', q: '', logOpen: true,
    density: 'comfortable', itemId: 'PF-0241', verifySel: 'V-016', mergeSel: 'lane-2', svcSel: 'queue', sessionSel: 'S-31',
    onb: { flow: 'new', step: 0, tick: false, discover: 0, decided: null, note: '' },
    gate: { decision: 'approve', note: '', tick: false, busy: false, done: null },
    base: { decision: 'approve', tick: false },
    perm: null, chatExtra: [], composer: '', busy: {}, svc: {}, merged: {}, sentBack: {}, tab: null,
    sessions: {}, queuePaused: false, queueOrder: ['PF-0241', 'PF-0242', 'PF-0243'],
    created: [], lastKey: '', resumed: false, retried: {}, open: {},
    side: 'open', tl: false, gsHidden: false, why: false,
    pal: { q: '', i: 0 }
  };
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  };
  if (store.get('yfm-density') === 'compact') S.density = 'compact';
  if (store.get('yfm-side') === 'rail') S.side = 'rail';
  if (store.get('yfm-tl') === '1') S.tl = true;
  if (store.get('yfm-gs') === '1') S.gsHidden = true;

  let C = null; // current ctx
  const L = (en, ar) => (C && C.lang === 'ar' ? ar : en);
  const t = (o) => (C ? C.t(o) : (o && o.en) || o);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* isolate IDs, paths and commands from the surrounding direction */
  const code = (s, cls = '') => `<bdi class="code ${cls}" dir="ltr">${esc(s)}</bdi>`;
  const ml = (en, ar) => `<span class="ml">${L(en, ar)}</span>`;
  const bidiParts = (str) => String(str).split(' · ').map((x) => `<bdi>${esc(x)}</bdi>`).join(' · ');
  /* escape, then isolate Latin tokens (IDs, paths, commands) inside running text */
  const rich = (s) => esc(s).replace(/(php artisan [^،,.—]*?(?=$|[،,.—]| —)|\b(?:PF|CTX|REQ|AC|SRC|V|Q|S|L)-\d+(?:\.\.\d+)?\b|\b[\w-]+(?:\/[\w.-]+)+\.(?:php|json|js|yml|xml)\b|\b[\w]+\.exchange_rate\b|\bLedgerPosting\b|\bInvoiceService\b|\bRefundLine\b|\blane-\d\b)/g, '<bdi dir="ltr" class="code">$1</bdi>');
  const num = (n) => `<span class="num">${n}</span>`;
  const arrow = () => (C && C.lang === 'ar' ? '←' : '→');

  /* ---------- icons (24px, stroke) ---------- */
  const P = {
    home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
    workspace: 'M3 4h18v6H3zM3 14h8v6H3zM15 14h6v6h-6z',
    board: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
    item: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
    chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
    agents: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
    queue: 'M4 6h16M4 12h16M4 18h10M18 16l3 2-3 2',
    memory: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
    services: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01M12 7h5M12 17h5',
    verify: 'M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5',
    merge: 'M6 3v12M6 21a2 2 0 100-4 2 2 0 000 4zM6 7a2 2 0 100-4 2 2 0 000 4zM18 13a2 2 0 100-4 2 2 0 000 4zM6 15c0-3 2-4 5-4h5',
    onboarding: 'M4 4h16v16H4zM12 8v8M8 12h8',
    settings: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2L10 4 7 5l.3 2L6 8.2 4 8 3 11l2 1v0l-2 1 1 3 2-.2 1.2 1.2L7 20l3 1 1-2h2l1 2 3-1-.3-2 1.3-1.3 2 .3 1-3z',
    chev: 'M8 10l4 4 4-4', more: 'M5 12h.01M12 12h.01M19 12h.01', bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20h4',
    branch: 'M6 3v12M6 21a2 2 0 100-4 2 2 0 000 4zM18 9a2 2 0 100-4 2 2 0 000 4zM18 9c0 5-6 4-12 8',
    play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14', stop: 'M6 6h12v12H6z', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18',
    search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', file: 'M6 3h9l4 4v14H6z', swap: 'M4 8h13l-3-3M20 16H7l3 3', kbd: 'M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8',
    up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', menu: 'M4 7h16M4 12h16M4 17h16', resume: 'M5 12a7 7 0 1 0 2-5M5 4v4h4',
    lock: 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3', compass: 'M12 3a9 9 0 100 18 9 9 0 000-18zM15.5 8.5l-2 5-5 2 2-5z', side: 'M3 4h18v16H3zM9 4v16',
    check: 'M5 12l5 5 9-10', read: 'M3 6h7a2 2 0 012 2v12a2 2 0 00-2-2H3zM21 6h-7a2 2 0 00-2 2v12a2 2 0 012-2h7z', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
    run: 'M4 5h16v14H4zM8 10l3 2-3 2M13 14h3', test: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3', timeline: 'M4 6h9M8 12h12M4 18h7', key: 'M15 7a4 4 0 11-3.9 5H3v3h3v-3', sparkle: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6'
  };
  const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${P[n] || ''}"/></svg>`;

  /* ---------- status vocabulary (glyph + text, never colour alone) ---------- */
  const TONE = { you: 'you', fail: 'fail', active: 'work', paused: 'mute', queued: 'queue', new: 'queue', agent: 'mute', held: 'mute', done: 'ok' };
  const chip = (state) => { const s = YF.states[state]; return `<span class="chip t-${TONE[state]}"><span class="g" aria-hidden="true">${s.glyph}</span>${t(s.label)}</span>`; };
  const tchip = (tone, glyph, label) => `<span class="chip t-${tone}"><span class="g" aria-hidden="true">${glyph}</span>${label}</span>`;
  function T2(en, ar) { return { en, ar }; }
  const sessTone = { working: ['work', '●', T2('Working', 'يعمل')], you: ['you', '◆', T2('Needs you', 'بانتظارك')], interrupted: ['mute', '‖', T2('Interrupted', 'متوقفة')], done: ['ok', '✓', T2('Finished', 'اكتملت')], blocked: ['fail', '✕', T2('Blocked', 'متوقفة')], failed: ['fail', '✕', T2('Failed', 'فشلت')], paused: ['mute', '‖', T2('Paused', 'موقوفة مؤقتًا')], stopped: ['mute', '■', T2('Stopped', 'أُوقفت')] };
  const schip = (st) => { const x = sessTone[st] || sessTone.working; return tchip(x[0], x[1], t(x[2])); };
  const provider = (p) => `<span class="prov prov-${p}">${p === 'codex' ? 'Codex' : 'Claude Code'}${p === 'claude' ? `<span class="exp">${L('exp.', 'تجريبي')}</span>` : ''}</span>`;
  const item = (id) => YF.items.find((i) => i.id === id) || S.created.find((i) => i.id === id);

  /* ---------- project context by state ---------- */
  function project() {
    if (C.state === 'first') return null;
    if (C.state === 'empty') return YF.projects.find((p) => p.id === 'nawa');
    return S.projectId ? YF.projects.find((p) => p.id === S.projectId) || YF.projects[0] : YF.projects[0];
  }
  const quiet = () => C.state === 'first' || C.state === 'empty';

  /* ---------- open decisions (the Needs-you list) ---------- */
  function needsList() {
    if (quiet()) return [];
    return B.approvals.filter((a) => !(a.kind === 'gate' && S.gate.done) && !(a.kind === 'perm' && S.perm) && !(a.kind === 'cmd' && S.svc.redis) && !(a.kind === 'draft' && S.onb.decided));
  }
  const needsCount = () => needsList().length;
  function svcList() { return YF.services.map((s) => Object.assign({}, s, S.svc[s.id] || {}, (s.id === 'queue' && S.svc.redis) ? { state: 'running', log: null } : {}, (s.id === 'redis' && S.svc.redis) ? { approved: true } : {})); }
  function runningCount() { return quiet() ? 0 : 2 + (S.resumed ? 1 : 0) - (S.sessions['S-31'] && S.sessions['S-31'].state !== 'working' ? 1 : 0); }
  function lastCheck() { return S.retried['V-016'] ? { id: 'V-017', ok: true } : { id: 'V-016', ok: false, failed: 2 }; }

  /* ---------- navigation model (grouped, labelled) ---------- */
  const NAV = [
    { group: null, items: [
      { id: 'home', icon: 'home', l: T2('Home', 'الرئيسية') },
      { id: 'needs', icon: 'bell', l: T2('Needs you', 'بانتظارك'), menu: true }
    ] },
    { group: 'project', items: [
      { id: 'workspace', icon: 'workspace', l: T2('Workspace', 'مساحة العمل') },
      { id: 'board', icon: 'board', l: T2('Work', 'العمل'), also: ['item'] },
      { id: 'agents', icon: 'agents', l: T2('Agents', 'الوكلاء'), kids: [
        { id: 'chat', icon: 'chat', l: T2('Conversation', 'المحادثة') },
        { id: 'queue', icon: 'queue', l: T2('Queue & parallel', 'الطابور والتوازي') },
        { id: 'merge', icon: 'merge', l: T2('Review & merge', 'المراجعة والدمج') }
      ] }
    ] },
    { group: 'proof', items: [
      { id: 'verify', icon: 'verify', l: T2('Verification', 'التحقق') },
      { id: 'services', icon: 'services', l: T2('Services', 'الخدمات') },
      { id: 'memory', icon: 'memory', l: T2('Memory', 'الذاكرة') }
    ] }
  ];
  const FOOT = [
    { id: 'onboarding', icon: 'onboarding', l: T2('Add a project', 'إضافة مشروع') },
    { id: 'settings', icon: 'settings', l: T2('Settings', 'الإعدادات') }
  ];
  const allNav = () => NAV.flatMap((g) => g.items.flatMap((n) => [n].concat(n.kids || []))).concat(FOOT);

  /* badge per destination: [tone, glyph, short text, screen-reader text] */
  function badge(id) {
    if (quiet()) return null;
    const v = lastCheck(), svc = svcList(), down = svc.filter((s) => s.state === 'failed' || !s.approved).length;
    switch (id) {
      case 'needs': { const n = needsCount(); return n ? ['you', '◆', n, L(`${n} waiting`, `${n} بانتظارك`)] : null; }
      case 'board': return ['plain', '', YF.items.filter((i) => i.state !== 'done').length + S.created.length, L('open items', 'مهام مفتوحة')];
      case 'agents': { const n = runningCount(); return ['work', '●', n, L(`${n} running`, `${n} تعمل`)]; }
      case 'merge': return S.sentBack['lane-3'] ? null : ['fail', '⚠', 1, L('1 conflict', 'تعارض واحد')];
      case 'verify': return v.ok ? ['ok', '✓', '', L('last check passed', 'آخر تحقق ناجح')] : ['fail', '✕', 1, L('1 failed run', 'تشغيل فاشل واحد')];
      case 'services': return down ? ['fail', '✕', down, L(`${down} need attention`, `${down} تحتاج انتباهًا`)] : ['ok', '▲', svc.filter((s) => s.state === 'running').length, L('all up', 'كلها تعمل')];
      case 'memory': return ['you', '◆', 4, L('4 facts need care', '4 حقائق تحتاج عناية')];
      default: return null;
    }
  }
  const badgeHtml = (b) => b ? `<span class="nb ${b[0] === 'plain' ? '' : 't-' + b[0]}" aria-hidden="true">${b[1] ? `<span class="g">${b[1]}</span>` : ''}${b[2] !== '' ? num(b[2]) : ''}</span><span class="sr">, ${b[3]}</span>` : '';

  function navBtn(n, sub = false) {
    const cur = C.screen === n.id || (n.also || []).includes(C.screen) || (n.menu && S.menu === 'needs');
    const b = badge(n.id);
    const attrs = n.menu ? `data-menu="needs" aria-haspopup="dialog" aria-expanded="${S.menu === 'needs'}"` : `data-go="${n.id}"`;
    return `<li><button class="nv ${sub ? 'sub' : ''}" ${attrs} ${cur && !n.menu ? 'aria-current="page"' : ''} data-tip="${esc(t(n.l))}">${ic(n.icon)}<span class="nv-l">${t(n.l)}</span>${badgeHtml(b)}${b && S.side === 'rail' ? `<span class="rdot t-${b[0] === 'plain' ? 'mute' : b[0]}" aria-hidden="true"></span>` : ''}</button></li>`;
  }

  function sidebar() {
    const p = project();
    const rail = S.side === 'rail';
    const groups = NAV.map((g) => {
      const head = g.group === 'project' ? `<div class="nv-h">${p ? `<span class="pdot t-${p.status === 'fail' ? 'fail' : p.status === 'empty' ? 'queue' : p.status === 'you' || p.status === 'setup' ? 'you' : 'ok'}" aria-hidden="true"></span>${esc(p.name)}` : L('No project yet', 'لا مشروع بعد')}</div>`
        : g.group === 'proof' ? `<div class="nv-h">${L('Proof & runtime', 'الدليل والتشغيل')}</div>` : '';
      return `<div class="nv-g">${rail ? '' : head}<ul>${g.items.map((n) => navBtn(n) + (n.kids && !rail ? `<li><ul class="nv-kids">${n.kids.map((k) => navBtn(k, true)).join('')}</ul></li>` : n.kids && rail ? n.kids.map((k) => navBtn(k, true)).join('') : '')).join('')}</ul></div>`;
    }).join('');
    return `<nav class="side ${rail ? 'is-rail' : ''}" aria-label="${L('Main navigation', 'التنقل الرئيسي')}">
      <div class="side-top"><a class="brand" href="#" data-go="home" aria-label="YallaFlow — ${L('Home', 'الرئيسية')}"><span class="mark" aria-hidden="true">YF</span><span class="brand-t">YallaFlow</span></a>
        <button class="ibtn side-tg" data-act="side" aria-pressed="${rail}" aria-label="${rail ? L('Expand sidebar', 'توسيع الشريط الجانبي') : L('Collapse sidebar to icons', 'طيّ الشريط الجانبي إلى أيقونات')}" data-tip="${rail ? L('Expand', 'توسيع') : L('Collapse', 'طيّ')}  [">${ic('side', 'sm')}</button></div>
      <div class="side-scroll">${groups}</div>
      <div class="side-foot"><ul>${FOOT.map((n) => navBtn(n)).join('')}</ul>
        <button class="me" data-menu="user" aria-haspopup="menu" aria-expanded="${S.menu === 'user'}" data-tip="Mariam"><span class="avatar" aria-hidden="true">MA</span><span class="me-t"><b>Mariam</b><span class="small muted">${L('Your own subscriptions', 'باشتراكاتك الخاصة')}</span></span></button></div>
    </nav>`;
  }

  function mobileNav() {
    const tabs = [['home', 'home', T2('Home', 'الرئيسية')], ['board', 'board', T2('Work', 'العمل')], ['agents', 'agents', T2('Agents', 'الوكلاء')], ['needs', 'bell', T2('Needs you', 'بانتظارك')], ['more', 'menu', T2('More', 'المزيد')]];
    const n = needsCount();
    return `<nav class="mnav" aria-label="${L('Main', 'الرئيسية')}">${tabs.map(([id, icn, l]) => {
      const isMenu = id === 'needs' || id === 'more';
      const cur = !isMenu && (C.screen === id || (id === 'board' && C.screen === 'item') || (id === 'agents' && ['chat', 'queue', 'merge'].includes(C.screen)));
      return `<button class="mtab ${id === 'needs' && n ? 'has-you' : ''}" ${isMenu ? `data-menu="${id}" aria-haspopup="dialog" aria-expanded="${S.menu === id}"` : `data-go="${id}"`} ${cur ? 'aria-current="page"' : ''}>${ic(icn)}<span>${t(l)}${id === 'needs' && n ? ` <b class="num">${n}</b>` : ''}</span></button>`;
    }).join('')}</nav>`;
  }

  /* ---------- status bar: project · 3 plain-language instruments · search ---------- */
  function statusbar() {
    const p = project();
    const n = needsCount(), run = runningCount(), v = lastCheck();
    const first = C.state === 'first';
    const inst = (id, tone, glyph, label, val, tip, attrs, mval) => `<button class="inst ${tone ? 't-' + tone : ''}" ${attrs} aria-describedby="tip-${id}"><span class="i-l">${label}</span><span class="iv">${glyph ? `<span class="g" aria-hidden="true">${glyph}</span>` : ''}<span class="iv-d">${val}</span><span class="iv-m" aria-hidden="true">${mval || val}</span></span><span class="tip" role="tooltip" id="tip-${id}">${tip}</span></button>`;
    return `<header class="sbar">
      <div class="sb-left">
        <button class="pswitch" data-menu="project" aria-haspopup="menu" aria-expanded="${S.menu === 'project'}">
          ${p ? `<span class="pname">${esc(p.name)}</span>` : `<span class="pname muted">${L('No project yet', 'لا مشروع بعد')}</span>`}${ic('chev', 'sm')}
        </button>
        ${p ? `<span class="branch">${ic('branch', 'sm')}${code(p.branch)}</span>` : ''}
      </div>
      <div class="instruments" role="group" aria-label="${L('Live status', 'الحالة المباشرة')}">
        ${inst('you', n ? 'you' : '', n ? '◆' : '✓', L('Needs you', 'بانتظارك'), n ? `${num(n)} ${L('decisions', 'قرارات')}` : L('Nothing', 'لا شيء'), L('Decisions only you can make: gates, permissions, commands. Opens the list.', 'قرارات لا يتخذها غيرك: بوابات وأذونات وأوامر. يفتح القائمة.'), `data-menu="needs" aria-haspopup="dialog" aria-expanded="${S.menu === 'needs'}"`)}
        ${inst('run', run ? 'work' : '', run ? '●' : '', L('Agents running', 'وكلاء يعملون'), run ? `${num(run)} ${L('now', 'الآن')}` : L('None', 'لا أحد'), L('Agent sessions working right now in this project. Opens Agents.', 'جلسات الوكلاء التي تعمل الآن في هذا المشروع. يفتح صفحة الوكلاء.'), 'data-go="agents"', run ? `${num(run)} ${L('running', 'تعمل')}` : L('No agents', 'لا وكلاء'))}
        ${first || C.state === 'empty' ? inst('chk', '', '', L('Last check', 'آخر تحقق'), L('Not run yet', 'لم يُشغَّل بعد'), L('The latest verification run (tests) recorded as evidence. Opens Verification.', 'آخر تشغيل للتحقق (الاختبارات) مسجّل كدليل. يفتح صفحة التحقق.'), 'data-go="verify"')
        : inst('chk', v.ok ? 'ok' : 'fail', v.ok ? '✓' : '✕', L('Last check', 'آخر تحقق'), v.ok ? `${code(v.id)} ${L('passed', 'نجح')}` : `${code(v.id)} ${num(v.failed)} ${L('failed', 'فشلت')}`, L('The latest verification run (tests) recorded as evidence. Opens Verification.', 'آخر تشغيل للتحقق (الاختبارات) مسجّل كدليل. يفتح صفحة التحقق.'), v.ok ? 'data-go="verify"' : 'data-go="verify" data-state="failed"', v.ok ? `${code(v.id)} ${L('passed', 'نجح')}` : `${code(v.id)} ${L('failed', 'فشل')}`)}
      </div>
      <div class="sb-right">
        <button class="searchbtn" data-act="palette" aria-haspopup="dialog" aria-label="${L('Search or jump to… (Ctrl K)', 'ابحث أو انتقل إلى… (Ctrl K)')}">${ic('search', 'sm')}<span class="sb-t">${L('Search or jump to…', 'ابحث أو انتقل إلى…')}</span><kbd>Ctrl K</kbd></button>
        ${first ? '' : `<button class="btn primary cw" data-dialog="create" aria-label="${L('Create work', 'إنشاء مهمة')}">${ic('plus', 'sm')}<span>${L('Create work', 'إنشاء مهمة')}</span></button>`}
        <span class="live" title="${L('Connected to the local console', 'متصل بوحدة التحكم المحلية')}"><span class="pulse" aria-hidden="true"></span><span class="live-t">${L('Live', 'مباشر')}</span></span>
        <button class="avatar sb-av" data-menu="user" aria-haspopup="menu" aria-expanded="${S.menu === 'user'}" aria-label="${L('Account and preferences', 'الحساب والتفضيلات')}">MA</button>
      </div>
    </header>`;
  }

  /* ---------- decision card (Companion) — used on Home, Workspace and the Needs-you drawer ---------- */
  const KIND = { gate: T2('Review gate', 'بوابة مراجعة'), perm: T2('Agent permission', 'إذن للوكيل'), cmd: T2('Command approval', 'موافقة على أمر'), draft: T2('Understanding draft', 'مسودة الفهم') };
  function decisionCard(a, where = 'page') {
    const meta = `${code(a.id)} · <bdi>${esc(a.project)}</bdi> · ${L('waiting', 'منذ')} <bdi>${t(a.age)}</bdi>`;
    const rule = (txt) => `<p class="rule">${ic('lock', 'xs')}<span>${txt}</span></p>`;
    let title = '', body = '', acts = '';
    if (a.kind === 'gate') {
      title = `${L('Specification ready for your decision', 'المواصفات جاهزة لقرارك')}`;
      body = `<p class="dc-sub">${code('PF-0238')} ${esc(t(item('PF-0238').title))} · ${L('Large: touches financial totals', 'كبيرة: تمس الإجماليات المالية')}</p>`;
      acts = `<button class="btn you" data-dialog="gate">${L('Review and decide…', 'راجع وقرّر…')}</button><button class="btn ghost" data-item="PF-0238">${L('Read the specification', 'اقرأ المواصفات')}</button>`;
      body += rule(L('Only you can decide this. A note and an explicit tick are required.', 'أنت وحدك تقرر هذا. يلزم كتابة ملاحظة ووضع علامة صريحة.'));
    } else if (a.kind === 'perm') {
      title = L('Codex asks to run a command', 'يطلب Codex تشغيل أمر');
      body = `<pre class="cmdbox" dir="ltr">$ php artisan migrate --database=testing</pre><p class="dc-sub">${L('On', 'على')} ${code('PF-0241')} · ${L('before writing the numbering tests', 'قبل كتابة اختبارات الترقيم')}</p>`;
      acts = `<button class="btn you" data-act="perm-allow">${L('Allow once', 'اسمح مرة واحدة')}</button><button class="btn" data-act="perm-deny">${L('Deny', 'ارفض')}</button><button class="btn ghost" data-go="chat">${L('Open conversation', 'افتح المحادثة')}</button>`;
      body += rule(L('Only you can decide this. It allows this exact command, this time only.', 'أنت وحدك تقرر هذا. يسمح بهذا الأمر بالضبط، هذه المرة فقط.'));
    } else if (a.kind === 'cmd') {
      title = L('Redis command changed — approve the exact command', 'تغيّر أمر Redis — وافق على الأمر بالضبط');
      body = `<pre class="cmdbox" dir="ltr">$ docker compose up redis</pre><p class="dc-sub">${L('The queue worker is down until Redis runs.', 'عامل الطابور متوقف حتى يعمل Redis.')}</p>`;
      acts = `<button class="btn you" data-dialog="cmd" data-id="redis">${L('Review and approve…', 'راجع ووافق…')}</button><button class="btn ghost" data-go="services">${L('Open services', 'افتح الخدمات')}</button>`;
      body += rule(L('Only you can decide this. A service runs only after you approve its exact command.', 'أنت وحدك تقرر هذا. لا تعمل الخدمة إلا بعد موافقتك على أمرها بالضبط.'));
    } else {
      title = L('Project-understanding draft to review', 'مسودة فهم المشروع للمراجعة');
      body = `<p class="dc-sub">${L('34 facts · 3 unresolved · 2 areas not inspected', '34 حقيقة · 3 غير محسومة · منطقتان لم تُفحصا')}</p>`;
      acts = `<button class="btn you" data-go="onboarding" data-onb="existing" data-onbstep="3">${L('Review the draft', 'راجع المسودة')}</button>`;
      body += rule(L('Only you can approve it. Nothing becomes project memory before that.', 'أنت وحدك توافق عليها. لا يصبح شيء ذاكرةً للمشروع قبل ذلك.'));
    }
    return `<article class="dcard" aria-labelledby="dc-${where}-${a.kind}"><div class="dc-k"><span class="t-you"><span class="g" aria-hidden="true">◆</span> ${t(KIND[a.kind])}</span><span class="dc-m">${meta}</span></div>
      <h3 class="dc-t" id="dc-${where}-${a.kind}">${title}</h3>${body}<div class="dc-a">${acts}</div></article>`;
  }

  /* ---------- menus, drawer & sheets ---------- */
  function menus() {
    if (!S.menu) return '';
    if (S.menu === 'project') {
      const list = C.state === 'first' ? [] : YF.projects;
      return `<div class="pop pop-project" role="menu" aria-label="${L('Projects', 'المشاريع')}">
        <div class="pop-h">${ml('Switch project', 'تبديل المشروع')}</div>
        ${list.map((p) => `<button role="menuitem" class="mi" data-project="${p.id}"><span class="mi-main"><b>${esc(p.name)}</b><span class="muted small">${bidiParts(t(p.desc))}</span></span>${p.needsYou ? tchip('you', '◆', `${num(p.needsYou)}`) : p.status === 'fail' ? tchip('fail', '✕', '') : tchip('ok', '✓', '')}</button>`).join('') || `<p class="pop-empty">${L('No projects yet.', 'لا مشاريع بعد.')}</p>`}
        <div class="pop-sep"></div>
        <button role="menuitem" class="mi" data-go="home">${ic('home', 'sm')}${L('All projects', 'كل المشاريع')}</button>
        <button role="menuitem" class="mi" data-go="onboarding" data-onb="new">${ic('plus', 'sm')}${L('Create a new project', 'إنشاء مشروع جديد')}</button>
        <button role="menuitem" class="mi" data-go="onboarding" data-onb="existing">${ic('onboarding', 'sm')}${L('Set up YallaFlow in an existing folder', 'إعداد YallaFlow في مجلد قائم')}</button>
      </div>`;
    }
    if (S.menu === 'needs') {
      const list = needsList();
      return `<div class="scrim light" data-menu="needs" aria-hidden="true"></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drw-h">
        <div class="drw-h"><div><h2 id="drw-h">${L('Needs you', 'بانتظارك')} ${list.length ? tchip('you', '◆', num(list.length)) : ''}</h2><p class="small muted">${L('Decisions only you can make, across all projects.', 'قرارات لا يتخذها غيرك، في كل المشاريع.')}</p></div><button class="ibtn" data-menu="needs" aria-label="${L('Close', 'إغلاق')}" id="drw-x">${ic('x')}</button></div>
        <div class="drw-b">${list.length ? list.map((a) => decisionCard(a, 'drw')).join('') : `<p class="empty-s center">${ic('verify')}<br>${L('Nothing needs you right now. Agents will stop here when they do.', 'لا شيء بانتظارك الآن. سيتوقف الوكلاء هنا عند الحاجة.')}</p>`}</div></aside>`;
    }
    if (S.menu === 'user') {
      return `<div class="pop pop-user" role="menu" aria-label="${L('Account', 'الحساب')}">
        <div class="pop-h"><b>Mariam</b><span class="muted small">${L('Local console · 127.0.0.1:4321', 'وحدة محلية · 127.0.0.1:4321')}</span></div>
        <button role="menuitem" class="mi" data-lang="${C.lang === 'ar' ? 'en' : 'ar'}">${C.lang === 'ar' ? 'English' : 'العربية'}</button>
        <button role="menuitem" class="mi" data-theme-set="${C.theme === 'dark' ? 'light' : 'dark'}">${C.theme === 'dark' ? L('Light theme', 'المظهر الفاتح') : L('Dark theme', 'المظهر الداكن')}</button>
        <button role="menuitem" class="mi" data-act="density">${L('Density', 'الكثافة')}: ${S.density === 'compact' ? L('compact', 'مضغوطة') : L('comfortable', 'مريحة')}</button>
        <button role="menuitem" class="mi" data-dialog="keys">${ic('kbd', 'sm')}${L('Keyboard shortcuts', 'اختصارات لوحة المفاتيح')} <kbd>?</kbd></button>
        <button role="menuitem" class="mi" data-go="settings">${ic('settings', 'sm')}${L('Settings', 'الإعدادات')}</button>
      </div>`;
    }
    if (S.menu === 'more') {
      return `<div class="scrim light" data-menu="more" aria-hidden="true"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${L('All destinations', 'كل الوجهات')}"><div class="sheet-h">${ml('Go to', 'انتقل إلى')}<button class="ibtn" data-menu="more" aria-label="${L('Close', 'إغلاق')}">${ic('x')}</button></div>
        <div class="sheet-grid">${allNav().filter((n) => !n.menu).map((n) => `<button class="sheet-btn" data-go="${n.id}" ${C.screen === n.id ? 'aria-current="page"' : ''}>${ic(n.icon)}<span>${t(n.l)}</span></button>`).join('')}</div>
        <div class="sheet-row"><button class="btn" data-lang="${C.lang === 'ar' ? 'en' : 'ar'}">${C.lang === 'ar' ? 'English' : 'العربية'}</button><button class="btn" data-theme-set="${C.theme === 'dark' ? 'light' : 'dark'}">${C.theme === 'dark' ? L('Light theme', 'المظهر الفاتح') : L('Dark theme', 'المظهر الداكن')}</button></div></div>`;
    }
    if (S.menu === 'item') {
      return `<div class="pop pop-item" role="menu" aria-label="${L('Work item actions', 'إجراءات المهمة')}">
        <button role="menuitem" class="mi" data-go="chat">${ic('chat', 'sm')}${L('Open the conversation', 'فتح المحادثة')}</button>
        <button role="menuitem" class="mi" data-go="verify">${ic('verify', 'sm')}${L('Ask the agent to verify', 'اطلب من الوكيل التحقق')}</button>
        <button role="menuitem" class="mi" data-act="copy-id">${ic('file', 'sm')}${L('Copy work ID', 'نسخ رقم المهمة')}</button>
        <button role="menuitem" class="mi" data-act="devcmd">${ic('kbd', 'sm')}${L('Developer commands', 'أوامر المطوّر')}</button>
        <div class="pop-sep"></div>
        <button role="menuitem" class="mi" data-act="hold">${ic('pause', 'sm')}${L('Put on hold…', 'تعليق…')}</button>
        <button role="menuitem" class="mi danger" data-act="close-item">${ic('x', 'sm')}${L('Close without delivery…', 'إغلاق دون تسليم…')}</button>
      </div>`;
    }
    return '';
  }

  /* ---------- ⌘K palette (Ledger) ---------- */
  function palItems() {
    const go = L('Go to', 'انتقل إلى'), wk = L('Work item', 'مهمة'), pr = L('Project', 'مشروع'), ac = L('Action', 'إجراء');
    const list = [];
    allNav().filter((n) => !n.menu).forEach((n) => list.push({ g: go, icon: n.icon, label: t(n.l), attrs: `data-go="${n.id}"`, k: n.id }));
    list.push({ g: go, icon: 'bell', label: L('Needs you', 'بانتظارك'), attrs: 'data-menu="needs"', k: 'needs approvals tray' });
    if (C.state !== 'first') YF.items.concat(S.created).forEach((i) => list.push({ g: wk, icon: 'item', label: t(i.title), id: i.id, hint: t(YF.states[i.state].label), attrs: `data-item="${i.id}"`, k: i.id }));
    YF.projects.forEach((p) => list.push({ g: pr, icon: 'workspace', label: p.name, hint: t(p.desc), attrs: `data-project="${p.id}"`, k: p.name }));
    list.push({ g: ac, icon: 'plus', label: L('Create work', 'إنشاء مهمة'), attrs: 'data-dialog="create"', kbd: 'C', k: 'new create' });
    if (!S.gate.done && C.state !== 'first') list.push({ g: ac, icon: 'verify', label: L('Decide the PF-0238 specification gate', 'قرّر في بوابة مواصفات PF-0238'), attrs: 'data-dialog="gate"', k: 'approve gate spec' });
    if (!S.svc.redis && C.state !== 'first') list.push({ g: ac, icon: 'services', label: L('Approve the Redis command', 'وافق على أمر Redis'), attrs: 'data-dialog="cmd" data-id="redis"', k: 'service start redis' });
    list.push({ g: ac, icon: 'onboarding', label: L('Set up YallaFlow in an existing folder', 'إعداد YallaFlow في مجلد قائم'), attrs: 'data-go="onboarding" data-onb="existing"', k: 'onboard existing' });
    list.push({ g: ac, icon: 'side', label: S.side === 'rail' ? L('Expand the sidebar', 'توسيع الشريط الجانبي') : L('Collapse the sidebar', 'طيّ الشريط الجانبي'), attrs: 'data-act="side"', kbd: '[', k: 'sidebar' });
    list.push({ g: ac, icon: 'settings', label: C.theme === 'dark' ? L('Switch to the light theme', 'التبديل إلى المظهر الفاتح') : L('Switch to the dark theme', 'التبديل إلى المظهر الداكن'), attrs: `data-theme-set="${C.theme === 'dark' ? 'light' : 'dark'}"`, k: 'theme dark light' });
    list.push({ g: ac, icon: 'settings', label: C.lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية', attrs: `data-lang="${C.lang === 'ar' ? 'en' : 'ar'}"`, k: 'language arabic english' });
    list.push({ g: ac, icon: 'kbd', label: L('Keyboard shortcuts', 'اختصارات لوحة المفاتيح'), attrs: 'data-dialog="keys"', kbd: '?', k: 'keys help' });
    const q = S.pal.q.trim().toLowerCase();
    return q ? list.filter((x) => (x.label + ' ' + (x.id || '') + ' ' + x.k + ' ' + (x.hint || '')).toLowerCase().includes(q)) : list;
  }
  function palette() {
    const items = palItems();
    const i = Math.min(S.pal.i, Math.max(items.length - 1, 0));
    let lastG = '';
    const rows = items.map((x, k) => { const h = x.g !== lastG ? `<li class="pal-g" role="presentation">${x.g}</li>` : ''; lastG = x.g; return `${h}<li role="option" id="pal-${k}" class="pal-o" aria-selected="${k === i}"><button class="pal-b" tabindex="-1" data-pal="${k}" ${x.attrs}>${ic(x.icon, 'sm')}<span class="pal-l">${x.id ? code(x.id) + ' ' : ''}${esc(x.label)}</span>${x.hint ? `<span class="pal-h">${esc(x.hint)}</span>` : ''}${x.kbd ? `<kbd>${x.kbd}</kbd>` : ''}</button></li>`; }).join('');
    return `<div class="scrim" data-close="1"></div><div class="pal" role="dialog" aria-modal="true" aria-label="${L('Search and jump', 'البحث والانتقال')}">
      <div class="pal-in">${ic('search')}<input id="pal-q" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-activedescendant="${items.length ? 'pal-' + i : ''}" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="${L('Search projects, work, screens and actions…', 'ابحث في المشاريع والمهام والشاشات والإجراءات…')}" value="${esc(S.pal.q)}"><kbd>Esc</kbd></div>
      <ul class="pal-list" id="pal-list" role="listbox" aria-label="${L('Results', 'النتائج')}">${rows || `<li class="pal-empty">${L('No match. Try an ID like PF-0241 or a word like “verify”.', 'لا نتائج. جرّب رقمًا مثل PF-0241 أو كلمة مثل «تحقق».')}</li>`}</ul>
      <div class="pal-f"><span><kbd>↑</kbd><kbd>↓</kbd> ${L('move', 'تنقّل')}</span><span><kbd>↵</kbd> ${L('open', 'فتح')}</span><span><kbd>Esc</kbd> ${L('close', 'إغلاق')}</span></div></div>`;
  }

  /* ---------- dialogs ---------- */
  function dialog() {
    const d = S.dialog; if (!d) return '';
    if (d.type === 'palette') return palette();
    const shell = (title, body, foot, wide = '') => `<div class="scrim" data-close="1"></div><div class="dlg ${wide}" role="dialog" aria-modal="true" aria-labelledby="dlg-h"><div class="dlg-h"><h2 id="dlg-h">${title}</h2><button class="ibtn" data-close="1" aria-label="${L('Close', 'إغلاق')}" id="dlg-x">${ic('x')}</button></div><div class="dlg-b">${body}</div><div class="dlg-f">${foot}</div></div>`;
    const rule = (txt) => `<p class="rule">${ic('lock', 'xs')}<span>${txt}</span></p>`;
    if (d.type === 'create') {
      return shell(L('Create work', 'إنشاء مهمة'), `
        <label class="fld"><span>${L('What should change?', 'ما الذي يجب أن يتغير؟')}</span><textarea id="cw-text" rows="4" placeholder="${L('Describe the outcome in your words. Your agent classifies the type and size.', 'صِف النتيجة بكلماتك. سيصنّف الوكيل النوع والحجم.')}">${esc(S.cwText || '')}</textarea></label>
        <div class="fld-row"><label class="fld"><span>${L('Agent', 'الوكيل')}</span><select id="cw-agent"><option>Codex</option><option>${L('Claude Code (experimental)', 'Claude Code (تجريبي)')}</option></select></label>
        <label class="fld"><span>${L('After creating', 'بعد الإنشاء')}</span><select><option>${L('Add to the queue (Q-7)', 'أضف إلى الطابور (Q-7)')}</option><option>${L('Start now in a new session', 'ابدأ الآن في جلسة جديدة')}</option><option>${L('Only record it', 'سجّلها فقط')}</option></select></label></div>
        <div class="drop">${ic('file')}<span>${L('Attach a screenshot, PDF or spreadsheet — the original is kept as a source.', 'أرفق صورة أو PDF أو جدولًا — يُحفظ الأصل كمصدر.')}</span></div>
        <p class="trust">${ic('key', 'xs')}${L('The agent runs on your own Codex or Claude subscription. YallaFlow never asks for an API key.', 'يعمل الوكيل باشتراكك في Codex أو Claude. لا يطلب YallaFlow مفتاح API أبدًا.')}</p>`,
        `<button class="btn" data-close="1">${L('Cancel', 'إلغاء')}</button><button class="btn primary" data-act="create-go" ${S.busy.create ? 'aria-busy="true"' : ''}>${S.busy.create ? '<span class="spin" aria-hidden="true"></span>' + L('Creating…', 'جارٍ الإنشاء…') : L('Create work', 'إنشاء المهمة')}</button>`);
    }
    if (d.type === 'gate') {
      const G = S.gate, g = B.gate;
      const ok = G.note.trim().length >= 3 && G.tick;
      return shell(`◆ ${L('Your decision · specification of', 'قرارك · مواصفات')} ${code('PF-0238')}`, `
        <p class="lead-s">${esc(t(g.summary))}</p>
        <ul class="ac compact">${g.criteria.map((c) => `<li><span class="ac-h">${code(c.id)}</span><span>${esc(t(c.text))}</span></li>`).join('')}</ul>
        <p class="small muted">${L('Codex stopped because this change touches financial totals across branches (Large).', 'توقف Codex لأن هذا التغيير يمس الإجماليات المالية عبر الفروع (كبير).')} <button class="lnk" data-item="PF-0238">${L('Read the full specification', 'اقرأ المواصفات كاملة')}</button></p>
        <fieldset class="radios two"><legend class="sr">${L('Decision', 'القرار')}</legend>
          <label class="rad ${G.decision === 'approve' ? 'on' : ''}"><input type="radio" name="gdd" value="approve" data-act="gate-dec" ${G.decision === 'approve' ? 'checked' : ''}><span><b>${L('Approve', 'موافقة')}</b><span class="small muted">${L('Codex continues to the plan.', 'يتابع Codex إلى الخطة.')}</span></span></label>
          <label class="rad ${G.decision === 'changes' ? 'on' : ''}"><input type="radio" name="gdd" value="changes" data-act="gate-dec" ${G.decision === 'changes' ? 'checked' : ''}><span><b>${L('Request changes', 'طلب تعديلات')}</b><span class="small muted">${L('Codex revises the specification.', 'يراجع Codex المواصفات.')}</span></span></label>
        </fieldset>
        <label class="fld"><span>${L('Note', 'ملاحظة')} <span class="req-m">${L('required', 'مطلوبة')}</span></span><textarea id="gate-note-d" class="gate-note" rows="3" aria-required="true" placeholder="${L('What did you check? What should the agent keep in mind?', 'ماذا راجعت؟ وما الذي يجب أن يتذكره الوكيل؟')}">${esc(G.note)}</textarea></label>
        <label class="tick"><input type="checkbox" id="gate-tick-d" class="gate-tick" data-act="gate-tick" ${G.tick ? 'checked' : ''}><span>${L('I reviewed the specification and its acceptance criteria.', 'راجعت المواصفات ومعايير القبول الخاصة بها.')}</span></label>
        ${rule(L('Only you can decide this. Agents propose, never approve. Approving this gate does not approve the plan.', 'أنت وحدك تقرر هذا. الوكلاء يقترحون ولا يوافقون. الموافقة على هذه البوابة لا تعني الموافقة على الخطة.'))}`,
        `<span class="why gate-why" id="gate-why-d">${!G.note.trim() ? L('Write a note to continue.', 'اكتب ملاحظة للمتابعة.') : !G.tick ? L('Tick “I reviewed…” to continue.', 'ضع علامة «راجعت…» للمتابعة.') : ''}</span><button class="btn" data-close="1">${L('Cancel', 'إلغاء')}</button><button class="btn ${G.decision === 'approve' ? 'primary' : 'you'} gate-go" id="gate-go-d" data-act="gate-go" aria-disabled="${!ok}" aria-describedby="gate-why-d" ${G.busy ? 'aria-busy="true"' : ''}>${G.busy ? '<span class="spin" aria-hidden="true"></span>' + L('Recording…', 'جارٍ التسجيل…') : G.decision === 'approve' ? L('Approve specification', 'وافق على المواصفات') : L('Request changes', 'اطلب تعديلات')}</button>`, 'wide');
    }
    if (d.type === 'baseline') {
      const O = S.onb, Bs = S.base;
      const ok = O.note.trim().length >= 3 && Bs.tick;
      return shell(L('Your decision · project understanding', 'قرارك · فهم المشروع'), `
        <p>${L('Souq Basket draft: 34 facts, 3 unresolved, 2 areas not inspected (legacy/ and the payment SDK).', 'مسودة Souq Basket: ‏34 حقيقة، 3 غير محسومة، ومنطقتان لم تُفحصا (legacy/‎ ومكتبة الدفع).')}</p>
        <fieldset class="radios two"><legend class="sr">${L('Decision', 'القرار')}</legend>
          <label class="rad ${Bs.decision === 'approve' ? 'on' : ''}"><input type="radio" name="bsd" value="approve" data-act="base-dec" ${Bs.decision === 'approve' ? 'checked' : ''}><span><b>${L('Approve', 'موافقة')}</b><span class="small muted">${L('The draft becomes project memory.', 'تصبح المسودة ذاكرة المشروع.')}</span></span></label>
          <label class="rad ${Bs.decision === 'changes' ? 'on' : ''}"><input type="radio" name="bsd" value="changes" data-act="base-dec" ${Bs.decision === 'changes' ? 'checked' : ''}><span><b>${L('Request changes', 'طلب تعديلات')}</b><span class="small muted">${L('The agent revises and asks again.', 'يراجع الوكيل ويسألك مجددًا.')}</span></span></label>
        </fieldset>
        <label class="fld"><span>${L('Note', 'ملاحظة')} <span class="req-m">${L('required', 'مطلوبة')}</span></span><textarea id="onb-note" rows="3" aria-required="true" placeholder="${L('e.g. Free-delivery rule confirmed with the client.', 'مثال: قاعدة التوصيل المجاني مؤكدة مع العميل.')}">${esc(O.note)}</textarea></label>
        <label class="tick"><input type="checkbox" id="base-tick" data-act="base-tick" ${Bs.tick ? 'checked' : ''}><span>${L('I reviewed the draft, its unresolved facts and what was not inspected.', 'راجعت المسودة والحقائق غير المحسومة وما لم يُفحص.')}</span></label>
        ${rule(L('Only you can approve project understanding — never the agent.', 'أنت وحدك توافق على فهم المشروع — وليس الوكيل أبدًا.'))}`,
        `<span class="why" id="base-why">${!O.note.trim() ? L('Write a note to continue.', 'اكتب ملاحظة للمتابعة.') : !Bs.tick ? L('Tick the box to continue.', 'ضع علامة للمتابعة.') : ''}</span><button class="btn" data-close="1">${L('Cancel', 'إلغاء')}</button><button class="btn primary" id="base-go" data-act="base-go" aria-disabled="${!ok}" aria-describedby="base-why">${Bs.decision === 'approve' ? L('Approve understanding', 'وافق على الفهم') : L('Request changes', 'اطلب تعديلات')}</button>`, 'wide');
    }
    if (d.type === 'cmd') {
      const s = YF.services.find((x) => x.id === d.id);
      const ok = !!d.tick;
      return shell(L('Approve the exact command', 'وافق على الأمر بالضبط'), `
        <p>${L('YallaFlow runs a service only after you approve its exact command. The approval is bound to this command, folder and files; any change asks you again.', 'لا يشغّل YallaFlow أي خدمة إلا بعد موافقتك على أمرها بالضبط. الموافقة مرتبطة بهذا الأمر والمجلد والملفات؛ وأي تغيير يطلب موافقتك من جديد.')}</p>
        <dl class="kv">
          <dt>${L('Service', 'الخدمة')}</dt><dd>${esc(s.name)}</dd>
          <dt>${L('Command', 'الأمر')}</dt><dd><pre class="cmdbox" dir="ltr">$ ${esc(s.cmd)}</pre></dd>
          <dt>${L('Folder', 'المجلد')}</dt><dd>${code('~/work/mizan')}</dd>
          <dt>${L('Reads', 'يقرأ')}</dt><dd>${code('docker-compose.yml')} · ${code('sha256 9f1c…a20e')}</dd>
          <dt>${L('Why asked again', 'سبب الطلب مجددًا')}</dt><dd>${L('docker-compose.yml changed since the last approval (image redis:7 → redis:7.2).', 'تغيّر docker-compose.yml منذ آخر موافقة (الصورة redis:7 ← redis:7.2).')}</dd>
        </dl>
        <label class="tick"><input type="checkbox" id="cmd-tick" data-act="cmd-tick" ${ok ? 'checked' : ''}><span>${L('I approve running exactly this command in this folder.', 'أوافق على تشغيل هذا الأمر بالضبط في هذا المجلد.')}</span></label>`,
        `${ok ? '' : `<span class="why">${L('Tick the box to approve.', 'ضع علامة للموافقة.')}</span>`}<button class="btn" data-close="1">${L('Cancel', 'إلغاء')}</button><button class="btn primary" data-act="cmd-go" aria-disabled="${!ok}" ${S.busy.cmd ? 'aria-busy="true"' : ''}>${S.busy.cmd ? '<span class="spin" aria-hidden="true"></span>' + L('Starting…', 'جارٍ التشغيل…') : L('Approve and start', 'وافق وشغّل')}</button>`);
    }
    if (d.type === 'merge') {
      const ln = YF.lanes.find((l) => l.id === d.lane), it = item(ln.item);
      return shell(L('Merge into main?', 'الدمج في main؟'), `
        <p>${L('The console never merges on its own. This merges the parallel workspace into your branch on this machine. Nothing is pushed.', 'لا تدمج وحدة التحكم من تلقاء نفسها. سيُدمج مسار العمل الموازي في فرعك على هذا الجهاز. لن يُرفع شيء.')}</p>
        <dl class="kv"><dt>${L('Work item', 'المهمة')}</dt><dd>${code(it.id)} ${esc(t(it.title))}</dd><dt>${L('From', 'من')}</dt><dd>${code(ln.branch)}</dd><dt>${L('Into', 'إلى')}</dt><dd>${code('main')} @ ${code('a41f9c2')}</dd><dt>${L('Changes', 'التغييرات')}</dt><dd>${num(ln.files)} ${L('files', 'ملفات')} · <span class="add">+${ln.add}</span> <span class="del">−${ln.del}</span> · ${L('tests', 'الاختبارات')} ${code(ln.tests)}</dd></dl>
        <label class="tick"><input type="checkbox" id="merge-tick" data-act="merge-tick" ${d.tick ? 'checked' : ''}><span>${L('I reviewed the changes and want to merge them into main.', 'راجعت التغييرات وأريد دمجها في main.')}</span></label>
        <p class="trust">${ic('lock', 'xs')}${L('Nothing is pushed. You push with Git when you are ready.', 'لا يُرفع شيء. أنت ترفع عبر Git عندما تكون جاهزًا.')}</p>`,
        `<button class="btn" data-close="1">${L('Cancel', 'إلغاء')}</button><button class="btn primary" data-act="merge-go" aria-disabled="${!d.tick}" ${S.busy.merge ? 'aria-busy="true"' : ''}>${S.busy.merge ? '<span class="spin" aria-hidden="true"></span>' + L('Merging and re-verifying…', 'جارٍ الدمج وإعادة التحقق…') : L('Merge into main', 'ادمج في main')}</button>`);
    }
    if (d.type === 'sendback') {
      return shell(L('Send back to its agent', 'أعِد إلى وكيلها'), `
        <p>${L('lane-3 goes back to Claude Code with the conflict and your note. The agent resolves it inside its own workspace and verifies again; main is not touched.', 'تعود lane-3 إلى Claude Code مع التعارض وملاحظتك. يحل الوكيل التعارض داخل مساحته ويعيد التحقق؛ لا يُمس main.')}</p>
        <label class="fld"><span>${L('Note for the agent', 'ملاحظة للوكيل')}</span><textarea id="sb-note" rows="3">${esc(S.sbNote != null ? S.sbNote : L('Keep the addMonthNoOverflow() fix from PF-0237, and keep startOfDay() from PF-0230. Add a 29-Feb test.', 'أبقِ إصلاح addMonthNoOverflow()‎ من PF-0237، وأبقِ startOfDay()‎ من PF-0230. أضف اختبارًا ليوم 29 فبراير.'))}</textarea></label>
        <p class="hint">${L('Files sent:', 'الملفات المرسلة:')} ${code('app/Jobs/RecurringInvoiceJob.php')} ${code('app/Support/BillingCalendar.php')}</p>`,
        `<button class="btn" data-close="1">${L('Cancel', 'إلغاء')}</button><button class="btn primary" data-act="sendback-go" ${S.busy.sb ? 'aria-busy="true"' : ''}>${S.busy.sb ? '<span class="spin" aria-hidden="true"></span>' + L('Sending…', 'جارٍ الإرسال…') : L('Send back', 'أعِدها')}</button>`);
    }
    if (d.type === 'keys') {
      return shell(L('Keyboard shortcuts', 'اختصارات لوحة المفاتيح'), `<table class="keys">${B.shortcuts.map(([k, l]) => `<tr><td>${k.split(' ').map((x) => `<kbd>${x}</kbd>`).join(' ')}</td><td>${t(l)}</td></tr>`).join('')}</table>`, `<button class="btn" data-close="1">${L('Close', 'إغلاق')}</button>`);
    }
    if (d.type === 'confirm') {
      return shell(d.title, `<p>${d.body}</p>`, `<button class="btn" data-close="1">${L('Cancel', 'إلغاء')}</button><button class="btn ${d.danger ? 'danger' : 'primary'}" data-act="${d.act}">${d.cta}</button>`);
    }
    return '';
  }

  /* ---------- toasts (DOM-only so typing is never interrupted; container is aria-live) ---------- */
  function toast(msg, tone = 'ok') {
    const box = document.getElementById('toasts'); if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast t-' + tone;
    el.innerHTML = `<span class="g" aria-hidden="true">${{ ok: '✓', fail: '✕', you: '◆', work: '●' }[tone] || '•'}</span><span>${msg}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); }, 3800);
  }
  /* polite announcement for live agent updates (no visual) */
  function announce(msg) { const el = document.getElementById('live'); if (el) { el.textContent = ''; setTimeout(() => { el.textContent = msg; }, 30); } }

  window.YFM_UI = { bidiParts, rich, S, store, setCtx: (c) => { C = c; }, ctx: () => C, L, t, esc, code, ml, num, ic, chip, tchip, schip, provider, item, project, quiet, sidebar, mobileNav, statusbar, menus, dialog, toast, announce, svcList, needsCount, needsList, runningCount, lastCheck, decisionCard, palItems, T2, allNav, arrow, sessTone };
})();
