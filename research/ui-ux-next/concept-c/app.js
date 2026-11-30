/* Concept C "Companion" — research prototype (PF-0189). Fixture data only; nothing here talks to a backend.
 * The project is a living thread; structured spaces (board, item, memory, services, verification, merge,
 * agents, queue, settings) open in the centre column, with a Context rail that shows what the agent knows. */
(function () {
  'use strict';
  const Y = window.YF;
  let C = null; // proto ctx

  /* ------------------------------------------------------------------ local UI state */
  const ui = {
    project: 'mizan', ctx: null, rail: false, menu: null, dialog: null, sheet: null, key: '',
    itemId: null, tab: 'delivery', verifyId: null, lane: null, boardFilter: 'all', boardQ: '',
    ob: { flow: null, step: 0, tick: false, scanned: false, busy: false, monitor: false, stack: 'agent', agent: 'codex', t2: false },
    note: '', tick: false, decision: 'approve', approved238: false, gateClosed: false,
    msgs: {}, typing: null, permDone: false, fixAsked: false, rerun: false,
    svcApproved: false, queueRunning: true, logsOpen: null, resumeOpen: true, resumed: false,
    merging: false, merged: false, sentBack: false, queuePause: false, queueOrder: ['PF-0241', 'PF-0242', 'PF-0243'],
    settings: { guided: true, ctxDefault: true, hints: true, saveChat: true, approvalWait: true, team: true },
    projAgent: 'codex', scroll: {}, toBottom: false, focusSel: null, returnFocus: null
  };

  /* ------------------------------------------------------------------ helpers */
  const L = (en, ar) => (C.lang === 'ar' ? ar : en);
  const tt = (o) => C.t(o);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const id = (x) => `<span class="id" dir="ltr">${esc(x)}</span>`;
  const mono = (x) => `<span class="mono" dir="ltr">${esc(x)}</span>`;
  const item = (x) => Y.items.find((i) => i.id === x);
  const proj = (x) => Y.projects.find((p) => p.id === x);
  const stn = (i) => Y.stations[Math.min(i, 4)];

  const P = {
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5h4v5"/>',
    thread: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-5 4v-4.2A1.5 1.5 0 0 1 4 14.5z"/><path d="M8 9h8M8 12h5"/>',
    board: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="2.6"/>',
    memory: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M9 7.5h6M9 11h4"/>',
    services: '<rect x="3.5" y="4" width="17" height="7" rx="2"/><rect x="3.5" y="13" width="17" height="7" rx="2"/><path d="M7.5 7.5h.01M7.5 16.5h.01" stroke-width="2.6"/><path d="M11 7.5h5M11 16.5h5"/>',
    verify: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.3 2.3 4.4-4.6"/>',
    merge: '<circle cx="6.5" cy="5.5" r="2"/><circle cx="6.5" cy="18.5" r="2"/><circle cx="17.5" cy="12" r="2"/><path d="M6.5 7.5v9M6.5 7.5c0 3.5 3 4.5 9 4.5"/>',
    agents: '<path d="M12 3.5 13.9 8l4.6 1.9-4.6 1.9L12 16.3l-1.9-4.5L5.5 9.9 10.1 8z"/><path d="M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    queue: '<path d="M4 6h11M4 11h11M4 16h6"/><path d="m15 14 4 3-4 3"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2"/><circle cx="12" cy="12" r="7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3"/>',
    inbox: '<path d="M3 13.5h5l1.5 2.5h5l1.5-2.5h5"/><path d="M5.5 5h13l2.5 8.5V19H3v-5.5z"/>',
    chev: '<path d="m9.5 6 6 6-6 6"/>', back: '<path d="M14.5 6l-6 6 6 6"/>', down: '<path d="m6 9.5 6 6 6-6"/>',
    more: '<circle cx="5.5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="18.5" cy="12" r="1.4" fill="currentColor"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    play: '<path d="M8 5.5v13l11-6.5z"/>', stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>', pause: '<path d="M9 5.5v13M15 5.5v13"/>',
    send: '<path d="M4.5 12 20 4.5 16.5 20l-4-6.5z"/><path d="m12.5 13.5 7.5-9"/>',
    at: '<circle cx="12" cy="12" r="3.8"/><path d="M15.8 12v1.4a2.4 2.4 0 0 0 4.8 0V12a8.6 8.6 0 1 0-3.4 6.9"/>',
    slash: '<path d="M15 4 9 20"/>', clip: '<path d="m20 11.5-8 8a5 5 0 0 1-7-7l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8L9.8 17.3a1.8 1.8 0 0 1-2.6-2.6L14.5 7.5"/>',
    folder: '<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>', terminal: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="m7 9.5 3 2.5-3 2.5M12.5 15h4.5"/>',
    file: '<path d="M6.5 3h7.5l4.5 4.5V21h-12z"/><path d="M14 3v4.5h4.5"/>', panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
    alert: '<path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4M12 16.8h.01"/>', compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', layers: '<path d="m12 3.5 8.5 4.5L12 12.5 3.5 8z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/>',
    branch: '<circle cx="6.5" cy="6" r="2"/><circle cx="6.5" cy="18" r="2"/><circle cx="17.5" cy="8" r="2"/><path d="M6.5 8v8M17.5 10c0 4-5 3.5-9.5 6.5"/>',
    user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1-4 4-5.5 7-5.5s6 1.5 7 5.5"/>', globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>', key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8.5-8.5M16 7l2.5 2.5"/>',
    sparkle: '<path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z"/>',
    hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a6 6 0 0 1-6 6h-.5a5.5 5.5 0 0 1-4.6-2.5L4 14.5a1.6 1.6 0 0 1 2.6-1.8L8 14.5"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5l-8.5 8.5a2.1 2.1 0 0 1-3-3z"/><path d="M14.5 6.5 17 4a4 4 0 0 0-5 5"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
    log: '<path d="M5 4.5h14v15H5z"/><path d="M8 8.5h8M8 12h8M8 15.5h5"/>'
  };
  const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;
  const chip = (stateKey, extra = '') => {
    const s = Y.states[stateKey]; if (!s) return '';
    return `<span class="chip t-${s.tone} ${extra}"><span class="g" aria-hidden="true">${s.glyph}</span>${esc(tt(s.label))}</span>`;
  };
  const tchip = (tone, glyph, label) => `<span class="chip t-${tone}"><span class="g" aria-hidden="true">${glyph}</span>${label}</span>`;
  const toneOf = (stateKey) => (Y.states[stateKey] || {}).tone || 'neutral';
  const typeChip = (it) => `<span class="chip t-muted">${esc(tt(Y.types[it.type]))} · ${esc(tt(Y.scopes[it.scope]))}</span>`;
  const provName = (p) => (p === 'claude' ? 'Claude Code' : 'Codex');
  const whoAv = (p) => p === 'claude' ? '<div class="who claude" aria-hidden="true">Cl</div>' : '<div class="who codex" aria-hidden="true">Cx</div>';

  function journey(it) {
    const s = it.station; const tone = it.state === 'active' ? 'working' : it.state === 'fail' ? 'fail' : it.state === 'you' ? 'you' : '';
    const bars = Y.stations.map((x, i) => `<span class="stn ${s >= 5 || i < s ? 'done' : i === s ? 'now ' + tone : ''}"><span class="bar"></span></span>`).join('');
    const lab = s >= 5 ? L('All five stations done', 'اكتملت المحطات الخمس') : `${L('Station', 'المحطة')} ${s + 1}/5 · <b>${esc(tt(stn(s).name))}</b>`;
    const aria = s >= 5 ? L('Done', 'مكتملة') : `${L('Station', 'المحطة')} ${s + 1} / 5: ${tt(stn(s).name)}`;
    return `<div class="row wrap" style="gap:10px"><span class="journey" role="img" aria-label="${esc(aria)}">${bars}</span><span class="journey-lbl">${lab}</span></div>`;
  }
  function vjourney(it) {
    const s = it.station;
    return `<ol class="vjourney">${Y.stations.map((x, i) => {
      const st = s >= 5 || i < s ? 'done' : i === s ? 'now ' + (it.state === 'you' ? 'you' : '') : '';
      const sub = i < s || s >= 5 ? L('Done', 'تمت') : i === s ? tt(Y.states[it.state].label) : L('Later', 'لاحقًا');
      return `<li class="${st}"><span class="node" aria-hidden="true">${i < s || s >= 5 ? '✓' : i + 1}</span><div><div class="nm">${esc(tt(x.name))} <span class="muted xs">· ${esc(tt(x.gives))}</span></div><div class="sub">${esc(sub)}</div></div></li>`;
    }).join('')}</ol>`;
  }

  /* ------------------------------------------------------------------ local fixtures (concept C only) */
  const spec238 = {
    sections: [
      { h: { en: 'Problem', ar: 'المشكلة' }, p: { en: 'Owners with branches in Kuwait and the UAE see one dashboard total that silently adds KWD and AED amounts as if they were the same currency.', ar: 'المالكون الذين لديهم فروع في الكويت والإمارات يرون إجماليًا واحدًا في لوحة التحكم يجمع مبالغ الدينار والدرهم وكأنها عملة واحدة، دون أي تنبيه.' } },
      { h: { en: 'Proposed behaviour', ar: 'السلوك المقترح' }, list: [
        { en: 'Totals are grouped per currency, each with its own decimal places (KWD 3, AED 2).', ar: 'تُجمَّع الإجماليات لكل عملة على حدة، بخاناتها العشرية (الدينار 3، الدرهم 2).' },
        { en: 'An optional “reporting currency” converts with the rate stored on each invoice, never today’s rate.', ar: '«عملة تقارير» اختيارية تحوّل بسعر الصرف المحفوظ في كل فاتورة، وليس بسعر اليوم.' },
        { en: 'Cached report totals are invalidated when a rate is corrected.', ar: 'تُلغى الإجماليات المخزنة مؤقتًا عند تصحيح سعر صرف.' } ] },
      { h: { en: 'Out of scope', ar: 'خارج النطاق' }, p: { en: 'Live exchange rates and multi-currency payments.', ar: 'أسعار الصرف اللحظية والمدفوعات بعدة عملات.' } },
      { h: { en: 'Risks the agent flagged', ar: 'مخاطر نبّه إليها الوكيل' }, list: [
        { en: 'Touches financial totals shown to owners (large change).', ar: 'يمس الإجماليات المالية التي يراها المالكون (تغيير كبير).' },
        { en: 'CTX-0052 (money as minor units) may be stale — revalidated during discovery.', ar: 'قد تكون CTX-0052 (المبالغ بأصغر وحدة) قديمة — أُعيد التحقق منها أثناء الاستكشاف.' } ] }
    ],
    reqs: [
      { id: 'REQ-001', t: { en: 'Dashboard totals are never summed across currencies', ar: 'لا تُجمع إجماليات لوحة التحكم عبر عملات مختلفة' } },
      { id: 'REQ-002', t: { en: 'Conversion uses the rate stored on each invoice', ar: 'التحويل يستخدم سعر الصرف المحفوظ في كل فاتورة' } },
      { id: 'REQ-003', t: { en: 'Each currency keeps its own decimal places', ar: 'تحتفظ كل عملة بخاناتها العشرية' } }
    ]
  };
  const resume29 = {
    checkpoint: { en: 'Change · step 2 of 4 — statement PDF template', ar: 'التغيير · الخطوة 2 من 4 — قالب PDF للكشف' },
    objective: { en: 'Arabic statements must render right-to-left in the PDF, with totals aligned.', ar: 'يجب أن تظهر الكشوف العربية من اليمين إلى اليسار في ملف PDF، مع محاذاة الإجماليات.' },
    files: [{ path: 'app/Pdf/StatementPdf.php', add: 58, del: 4 }, { path: 'resources/views/pdf/statement.blade.php', add: 73, del: 0 }, { path: 'tests/Feature/StatementPdfTest.php', add: 31, del: 0 }],
    stop: { en: 'Claude Code reached its usage limit at 11:52. It is back at 14:00.', ar: 'بلغ Claude Code حد الاستخدام عند 11:52. يعود الساعة 14:00.' }
  };
  const lane2 = {
    checks: [
      { t: { en: 'Work item is DONE and verified (V-013, 212 tests)', ar: 'المهمة مكتملة وتم التحقق منها (V-013، 212 اختبارًا)' }, ok: true },
      { t: { en: 'Knowledge review completed', ar: 'اكتملت مراجعة المعرفة' }, ok: true },
      { t: { en: 'No uncommitted files outside the workspace', ar: 'لا ملفات غير محفوظة خارج مساحة العمل' }, ok: true },
      { t: { en: 'Merges cleanly into main', ar: 'يندمج مع main دون تعارض' }, ok: true }
    ],
    files: [{ path: 'app/Reports/TenantScope.php', add: 96, del: 0 }, { path: 'app/Reports/ReportQuery.php', add: 44, del: 31 }, { path: 'app/Http/Middleware/ResolveTenant.php', add: 12, del: 5 },
      { path: 'tests/Feature/TenantIsolationTest.php', add: 138, del: 0 }, { path: '.yallaflow/work/PF-0236/progress.yaml', add: 4, del: 0, yf: true }]
  };
  const needs = () => [
    { proj: 'mizan', id: 'PF-0238', tone: 'you', glyph: '◆', t: { en: 'Specification waits for your decision', ar: 'المواصفات بانتظار قرارك' }, go: ['item', 'approval'] },
    { proj: 'mizan', id: 'S-31', tone: 'you', glyph: '◆', t: { en: 'Codex asks to run a migration on the testing database', ar: 'يطلب Codex تشغيل ترحيل على قاعدة بيانات الاختبار' }, go: ['chat', 'default'], hide: ui.permDone },
    { proj: 'mizan', id: 'PF-0244', tone: 'fail', glyph: '✕', t: { en: 'Verification failed — 2 of 148 tests', ar: 'فشل التحقق — اختباران من 148' }, go: ['verify', 'failed'] },
    { proj: 'rihla', id: 'PF-0112', tone: 'fail', glyph: '✕', t: { en: 'Verification failed (1 test)', ar: 'فشل التحقق (اختبار واحد)' }, go: ['workspace', 'rihla'] },
    { proj: 'souq', id: 'PF-0001', tone: 'you', glyph: '◆', t: { en: 'Review the project-understanding draft', ar: 'راجع مسودة فهم المشروع' }, go: ['onboarding', 'souq'] }
  ].filter((n) => !n.hide);

  /* ------------------------------------------------------------------ navigation */
  const SPACES = [
    { id: 'workspace', icon: 'thread', l: { en: 'Thread', ar: 'المحادثة' } },
    { id: 'board', icon: 'board', l: { en: 'Work board', ar: 'لوحة العمل' } },
    { id: 'agents', icon: 'agents', l: { en: 'Agents', ar: 'الوكلاء' } },
    { id: 'queue', icon: 'queue', l: { en: 'Queue & parallel', ar: 'الطابور والتوازي' } },
    { id: 'verify', icon: 'verify', l: { en: 'Verification', ar: 'التحقق' } },
    { id: 'merge', icon: 'merge', l: { en: 'Review & merge', ar: 'المراجعة والدمج' } },
    { id: 'services', icon: 'services', l: { en: 'Services', ar: 'الخدمات' } },
    { id: 'memory', icon: 'memory', l: { en: 'Overview & memory', ar: 'النظرة العامة والذاكرة' } }
  ];
  const spaceOf = (scr) => (scr === 'item' ? 'board' : scr === 'chat' ? 'agents' : scr);
  const isFirst = () => C.screen === 'home' && C.state === 'first';
  function curProject() {
    if (C.screen === 'workspace' && C.state === 'empty') return 'nawa';
    if (C.screen === 'workspace' && (C.state === 'rihla' || C.state === 'ledger')) return C.state === 'rihla' ? 'rihla' : 'ledger-api';
    if (C.screen === 'onboarding' && C.state === 'souq') return 'souq';
    if (['home', 'onboarding', 'settings'].includes(C.screen)) return null;
    return 'mizan';
  }

  /* ------------------------------------------------------------------ shell */
  function rail() {
    const cp = curProject();
    const first = isFirst();
    const pr = first ? [] : Y.projects;
    const projectGo = (p) => p.id === 'nawa' ? "workspace|empty" : p.id === 'souq' ? 'onboarding|souq' : p.id === 'rihla' ? 'workspace|rihla' : p.id === 'ledger-api' ? 'workspace|ledger' : 'workspace|active';
    const nb = (n) => n ? `<span class="badge" aria-label="${n} ${L('need you', 'بانتظارك')}">${n}</span><span class="dot-badge" aria-hidden="true"></span>` : '';
    return `<nav class="rail" aria-label="${L('Projects and spaces', 'المشاريع والمساحات')}">
      <div class="rail-head">
        <button class="brand" style="border:0;background:none;padding:0;cursor:pointer;color:inherit;font:inherit;font-weight:600" data-act="go" data-arg="home" aria-label="YallaFlow — ${L('Home', 'الرئيسية')}"><span class="brand-mark" aria-hidden="true">Y</span><span class="brand-name">YallaFlow</span></button>
        <button class="btn ghost sm icon rail-collapse-btn" style="margin-inline-start:auto" data-act="rail" aria-label="${ui.rail ? L('Expand the project rail', 'وسّع شريط المشاريع') : L('Collapse the project rail', 'اطوِ شريط المشاريع')}" aria-expanded="${!ui.rail}">${icon(ui.rail ? 'chev' : 'back', 'sm flip')}</button>
      </div>
      <div class="rail-scroll">
        <button class="ritem" data-act="go" data-arg="home" ${C.screen === 'home' ? 'aria-current="page"' : ''}>${icon('home')}<span class="lbl">${L('Home', 'الرئيسية')}</span>${first ? '' : nb(5)}</button>
        ${pr.length ? `<div class="rail-sec eyebrow">${L('Projects', 'المشاريع')}</div>` : ''}
        ${pr.map((p) => {
          const on = cp === p.id;
          const spaces = on && p.id === 'mizan' ? `<div class="spaces">${SPACES.map((s) => `<button class="ritem" data-act="go" data-arg="${s.id}" ${spaceOf(C.screen) === s.id ? 'aria-current="page"' : ''}>${icon(s.icon, 'sm')}<span class="lbl">${esc(tt(s.l))}</span>${s.id === 'verify' ? '<span class="badge fail" aria-label="1 failed">1</span>' : s.id === 'merge' ? '<span class="badge" aria-label="2 ready">2</span>' : ''}</button>`).join('')}</div>` : '';
          return `<button class="ritem ${on ? 'on' : ''}" data-act="go" data-arg="${projectGo(p)}" title="${esc(p.name)}" ${on && C.screen === 'workspace' ? '' : ''}><span class="avatar av-${p.id}" aria-hidden="true">${esc(p.name.slice(0, 2))}</span><span class="lbl">${esc(p.name)}${p.mode === 'monitor' ? ` <span class="muted xs">· ${L('monitor', 'متابعة')}</span>` : ''}</span>${nb(p.needsYou)}</button>${spaces}`;
        }).join('')}
        <button class="ritem" data-act="go" data-arg="onboarding" ${C.screen === 'onboarding' && C.state !== 'souq' ? 'aria-current="page"' : ''}><span class="avatar" style="background:transparent;border:1.5px dashed var(--c-line-strong);color:var(--c-muted)" aria-hidden="true">${icon('plus', 'sm')}</span><span class="lbl">${L('Add a project', 'أضف مشروعًا')}</span></button>
      </div>
      <div class="rail-foot">
        <button class="ritem" data-act="go" data-arg="settings" ${C.screen === 'settings' ? 'aria-current="page"' : ''}>${icon('settings')}<span class="lbl">${L('Settings', 'الإعدادات')}</span></button>
        <button class="ritem" data-act="menu" data-arg="user" aria-haspopup="menu" aria-expanded="${ui.menu === 'user'}"><span class="avatar" style="background:var(--c-accent-soft);color:var(--c-accent);border:1px solid var(--c-accent-line)" aria-hidden="true">MA</span><span class="lbl">Mariam<br><span class="muted xs">${L('Local user', 'مستخدم محلي')}</span></span></button>
        ${ui.menu === 'user' ? `<div class="menu" role="menu" style="inset-block-end:64px;inset-inline-start:10px">
          <div class="mh">${L('Language', 'اللغة')}</div>
          <button class="mi" role="menuitem" data-act="lang" data-arg="ar">${icon('globe')}العربية ${C.lang === 'ar' ? '✓' : ''}</button>
          <button class="mi" role="menuitem" data-act="lang" data-arg="en">${icon('globe')}English ${C.lang === 'en' ? '✓' : ''}</button><hr>
          <button class="mi" role="menuitem" data-act="theme">${icon(C.theme === 'dark' ? 'sun' : 'moon')}${C.theme === 'dark' ? L('Light theme', 'المظهر الفاتح') : L('Dark theme', 'المظهر الداكن')}</button>
          <button class="mi" role="menuitem" data-act="go" data-arg="settings">${icon('settings')}${L('Settings', 'الإعدادات')}</button></div>` : ''}
      </div>
    </nav>`;
  }

  function projectSwitcher() {
    const p = proj(curProject()) || Y.projects[0];
    const ready = p.id === 'mizan' ? `<span class="ready warn"><span class="d"></span>${L('Ready · 1 service down', 'جاهز · خدمة متوقفة')}</span>`
      : p.id === 'nawa' ? `<span class="ready warn"><span class="d"></span>${L('Getting started', 'في البداية')}</span>`
      : p.id === 'souq' ? `<span class="ready warn"><span class="d"></span>${L('Understanding in review', 'الفهم قيد المراجعة')}</span>`
      : `<span class="ready"><span class="d"></span>${L('Ready', 'جاهز')}</span>`;
    return `<div class="anchor">
      <button class="switcher" data-act="menu" data-arg="projects" aria-haspopup="menu" aria-expanded="${ui.menu === 'projects'}" aria-label="${L('Switch project', 'بدّل المشروع')}: ${esc(p.name)}">
        <span class="avatar av-${p.id}" aria-hidden="true">${esc(p.name.slice(0, 2))}</span>
        <span style="display:grid;text-align:start;line-height:1.25"><span class="nm">${esc(p.name)}</span>${ready}</span>${icon('down', 'sm')}
      </button>
      ${ui.menu === 'projects' ? `<div class="menu" role="menu" style="inset-block-start:52px;inset-inline-start:0;inline-size:330px">
        <div class="mh">${L('Your projects', 'مشاريعك')}</div>
        ${Y.projects.map((q) => `<button class="mi" role="menuitem" data-act="go" data-arg="${q.id === 'nawa' ? 'workspace|empty' : q.id === 'souq' ? 'onboarding|souq' : q.id === 'rihla' ? 'workspace|rihla' : q.id === 'ledger-api' ? 'workspace|ledger' : 'workspace|active'}"><span class="avatar av-${q.id}" aria-hidden="true">${esc(q.name.slice(0, 2))}</span><span class="grow"><span style="display:block">${esc(q.name)} ${q.id === p.id ? '✓' : ''}</span><span class="sub">${esc(tt(q.next))}</span></span>${q.needsYou ? `<span class="badge">${q.needsYou}</span>` : ''}</button>`).join('')}
        <hr><button class="mi" role="menuitem" data-act="go" data-arg="home">${icon('home')}${L('All projects', 'كل المشاريع')}</button>
        <button class="mi" role="menuitem" data-act="go" data-arg="onboarding">${icon('plus')}${L('Add a project', 'أضف مشروعًا')}</button></div>` : ''}
    </div>`;
  }

  function topbar() {
    const s = C.screen; const cp = curProject();
    let mid = '';
    if (s === 'home') mid = `<div class="crumb"><b class="tb-title">${L('Home', 'الرئيسية')}</b><span class="desk-only">· ${L('all projects', 'كل المشاريع')}</span></div>`;
    else if (s === 'onboarding' && !cp) mid = `<div class="crumb"><b class="tb-title">${L('Add a project', 'أضف مشروعًا')}</b></div>`;
    else if (s === 'settings') mid = `<div class="crumb"><b class="tb-title">${L('Settings', 'الإعدادات')}</b></div>`;
    else {
      mid = projectSwitcher();
      if ((s === 'workspace' || s === 'board') && cp === 'mizan') {
        const v = s === 'workspace' ? 'thread' : (ui.boardView || 'board');
        mid += `<div class="seg desk-only" role="group" aria-label="${L('View', 'العرض')}" style="margin-inline-start:8px">
          <button data-act="view" data-arg="thread" aria-pressed="${v === 'thread'}">${icon('thread', 'sm')}<span class="seg-label">${L('Thread', 'المحادثة')}</span></button>
          <button data-act="view" data-arg="board" aria-pressed="${v === 'board'}">${icon('board', 'sm')}<span class="seg-label">${L('Board', 'اللوحة')}</span></button>
          <button data-act="view" data-arg="list" aria-pressed="${v === 'list'}">${icon('list', 'sm')}<span class="seg-label">${L('List', 'القائمة')}</span></button></div>`;
      } else if (cp === 'mizan') {
        const sp = SPACES.find((x) => x.id === spaceOf(s));
        mid += `<div class="crumb desk-only"><span aria-hidden="true">/</span><b>${esc(tt(sp ? sp.l : { en: '', ar: '' }))}</b>${s === 'item' ? ` <span aria-hidden="true">/</span> ${id(C.state === 'approval' ? 'PF-0238' : ui.itemId || 'PF-0241')}` : s === 'chat' ? ` <span aria-hidden="true">/</span> ${id('S-31')}` : ''}</div>`;
      }
    }
    const n = needs().length;
    return `<header class="topbar">
      <button class="btn ghost icon mob-only" data-act="go" data-arg="home" aria-label="YallaFlow — ${L('Home', 'الرئيسية')}"><span class="brand-mark" style="inline-size:28px;block-size:28px;font-size:15px" aria-hidden="true">Y</span></button>
      ${mid}
      <div class="tb-end">
        <button class="btn ghost sm desk-only" data-act="dialog" data-arg="search" aria-label="${L('Search and commands', 'البحث والأوامر')}">${icon('search', 'sm')}<span class="seg-label">${L('Search', 'بحث')}</span> <span class="kbd" dir="ltr">/</span></button>
        ${isFirst() ? '' : `<div class="anchor"><button class="btn sm needs-btn" data-act="menu" data-arg="needs" aria-haspopup="menu" aria-expanded="${ui.menu === 'needs'}">${icon('inbox', 'sm')}<span class="desk-only">${L('Needs you', 'بانتظارك')}</span><span class="badge" aria-label="${n}">${n}</span></button>${ui.menu === 'needs' ? needsMenu() : ''}</div>`}
        ${cp && cp !== 'ledger-api' ? `<button class="btn go sm" data-act="dialog" data-arg="create">${icon('plus', 'sm')}<span class="desk-only">${L('New work', 'عمل جديد')}</span></button>` : ''}
        ${s === 'home' && !isFirst() ? `<button class="btn go sm desk-only" data-act="go" data-arg="onboarding">${icon('plus', 'sm')}${L('Add a project', 'أضف مشروعًا')}</button>` : ''}
        <button class="btn ghost sm icon" data-act="ctx" aria-label="${L('Show or hide the context panel', 'إظهار أو إخفاء لوحة السياق')}" aria-pressed="${ctxVisible()}" title="${L('Context', 'السياق')}">${icon('panel', 'sm flip')}</button>
      </div>
    </header>`;
  }
  function needsMenu() {
    const list = needs();
    return `<div class="menu" role="menu" style="inset-block-start:44px;inset-inline-end:0;inline-size:min(380px,92vw)">
      <div class="mh">${L('Needs you · across projects', 'بانتظارك · في كل المشاريع')}</div>
      ${list.map((n) => `<button class="mi" role="menuitem" data-act="go" data-arg="${n.go.join('|')}"><span class="avatar av-${n.proj}" aria-hidden="true" style="inline-size:26px;block-size:26px;font-size:11px">${esc(proj(n.proj).name.slice(0, 2))}</span><span class="grow"><span style="display:block">${id(n.id)} · ${esc(tt(n.t))}</span><span class="sub">${esc(proj(n.proj).name)} · ${tchip(n.tone, n.glyph, n.tone === 'fail' ? L('Needs a fix', 'تحتاج إصلاحًا') : L('Your decision', 'قرارك'))}</span></span></button>`).join('')}
      <hr><button class="mi" role="menuitem" data-act="go" data-arg="home">${icon('home')}${L('Open Home', 'افتح الرئيسية')}</button></div>`;
  }

  function ctxVisible() {
    const desk = window.matchMedia('(min-width: 1024px)').matches;
    if (desk) return ui.ctx ? ui.ctx === 'open' : (C.screen !== 'board' && ui.settings.ctxDefault);
    return ui.ctx === 'open';
  }

  function tabbar() {
    const s = C.screen; const n = needs().length;
    const b = (act, arg, ic, l, cur, extra = '') => `<button data-act="${act}" data-arg="${arg}" ${cur ? 'aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${extra}</button>`;
    return `<nav class="tabbar" aria-label="${L('Main', 'الرئيسي')}">
      ${b('go', 'home', 'home', L('Home', 'الرئيسية'), s === 'home')}
      ${b('go', 'workspace', 'thread', L('Thread', 'المحادثة'), s === 'workspace')}
      ${b('go', 'board', 'board', L('Work', 'العمل'), s === 'board' || s === 'item')}
      ${b('sheet', 'spaces', 'layers', L('Spaces', 'المساحات'), !['home', 'workspace', 'board', 'item'].includes(s))}
      ${b('sheet', 'needs', 'inbox', L('Needs you', 'بانتظارك'), false, `<span class="badge">${n}</span>`)}
    </nav>`;
  }
  function sheet() {
    if (!ui.sheet) return '';
    let body = '';
    if (ui.sheet === 'spaces') {
      const all = [...SPACES, { id: 'onboarding', icon: 'plus', l: { en: 'Add a project', ar: 'أضف مشروعًا' } }, { id: 'settings', icon: 'settings', l: { en: 'Settings', ar: 'الإعدادات' } }];
      body = `<h2 class="disp" style="font-size:19px;margin-block-end:12px">${L('Spaces in Mizan', 'مساحات ميزان')}</h2><div class="sheet-grid">${all.map((s) => `<button data-act="go" data-arg="${s.id}" ${spaceOf(C.screen) === s.id ? 'aria-current="page"' : ''}>${icon(s.icon, 'lg')}${esc(tt(s.l))}</button>`).join('')}</div>`;
    } else {
      body = `<h2 class="disp" style="font-size:19px;margin-block-end:8px">${L('Needs you', 'بانتظارك')}</h2>${needs().map((n) => `<button class="lrow" data-act="go" data-arg="${n.go.join('|')}"><span class="avatar av-${n.proj}" aria-hidden="true">${esc(proj(n.proj).name.slice(0, 2))}</span><span class="grow"><b style="font-weight:500">${id(n.id)} · ${esc(tt(n.t))}</b><br><span class="muted xs">${esc(proj(n.proj).name)}</span></span>${icon('chev', 'sm flip')}</button>`).join('')}`;
    }
    return `<div class="sheet-scrim" data-act="close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${ui.sheet === 'spaces' ? L('Spaces', 'المساحات') : L('Needs you', 'بانتظارك')}"><div class="grab" aria-hidden="true"></div>${body}</div>`;
  }

  /* ------------------------------------------------------------------ composer */
  function composer(scope) {
    const chips = {
      mizan: [[L('Review PF-0238 spec', 'راجع مواصفات PF-0238'), 'goto:item|approval'], [L('Fix V-016 failures', 'أصلح إخفاقات V-016'), 'say:' + L('Please fix the 2 failing tests in V-016 (PF-0244).', 'من فضلك أصلح الاختبارين الفاشلين في V-016 ‏(PF-0244).')], [L('What changed today?', 'ما الذي تغيّر اليوم؟'), 'say:' + L('What changed today?', 'ما الذي تغيّر اليوم؟')], [L('Start Redis', 'شغّل Redis'), 'goto:services']],
      nawa: [[L('Booking flow first', 'ابدأ بمسار الحجز'), 'say:' + L('Let’s start with the booking flow: a client picks a slot.', 'لنبدأ بمسار الحجز: يختار العميل موعدًا.')], [L('Propose the stack', 'اقترح التقنيات'), 'say:' + L('Propose a stack for Nawa and explain why.', 'اقترح تقنيات لمشروع نوى واشرح السبب.')], [L('What will you record?', 'ماذا ستسجّل؟'), 'say:' + L('What will you record about this project?', 'ماذا ستسجّل عن هذا المشروع؟')]],
      chat: [[L('Allow and continue', 'اسمح وتابع'), 'perm'], [L('Explain step 3', 'اشرح الخطوة 3'), 'say:' + L('Explain step 3 before you continue.', 'اشرح الخطوة 3 قبل أن تتابع.')], [L('Show the diff so far', 'اعرض التغييرات حتى الآن'), 'goto:item']],
      home: [[L('Create a new project', 'أنشئ مشروعًا جديدًا'), 'goto:onboarding|new'], [L('Set up an existing folder', 'جهّز مجلدًا قائمًا'), 'goto:onboarding|existing'], [L('How does it work?', 'كيف يعمل؟'), 'say:' + L('How does YallaFlow work?', 'كيف يعمل YallaFlow؟')]]
    }[scope] || [];
    const who = scope === 'chat' ? 'Codex' : scope === 'home' ? 'YallaFlow' : L('your agent', 'وكيلك');
    const ph = scope === 'chat' ? L('Reply to Codex… “@” to reference work, “/” for commands', 'ردّ على Codex… «@» للإشارة إلى عمل، «/» للأوامر')
      : scope === 'home' ? L('Tell me what you want to do…', 'أخبرني بما تريد فعله…')
      : L('Ask, decide or describe new work… “@” work items, “/” commands', 'اسأل، قرّر أو صِف عملًا جديدًا… «@» للمهام، «/» للأوامر');
    return `<div class="composer-wrap"><div class="inner">
      <div class="chips-row" role="group" aria-label="${L('Suggested actions', 'إجراءات مقترحة')}">${chips.map(([l, a]) => `<button class="chip" data-act="chipact" data-arg="${esc(a)}">${icon('sparkle', 'sm')}${esc(l)}</button>`).join('')}</div>
      <div id="pop"></div>
      <form class="composer" data-act-form="send" data-scope="${scope}">
        <label class="sr" for="composer">${L('Message', 'رسالة')} ${esc(who)}</label>
        <textarea id="composer" rows="1" placeholder="${esc(ph)}" autocomplete="off"></textarea>
        <div class="tools">
          <button type="button" class="btn ghost sm icon" data-act="insert" data-arg="@" aria-label="${L('Reference a work item', 'أشر إلى مهمة')}">${icon('at', 'sm')}</button>
          <button type="button" class="btn ghost sm icon" data-act="insert" data-arg="/" aria-label="${L('Commands', 'الأوامر')}">${icon('slash', 'sm')}</button>
          <button type="button" class="btn ghost sm icon" data-act="toast" data-arg="${esc(L('Attach: the file is kept as a source (SRC-…) on the work item.', 'إرفاق: يُحفظ الملف كمصدر (SRC-…) في المهمة.'))}" aria-label="${L('Attach a file', 'أرفق ملفًا')}">${icon('clip', 'sm')}</button>
          <span class="hint">${scope === 'chat' ? L('Codex · your ChatGPT subscription', 'Codex · اشتراك ChatGPT الخاص بك') : L('Changes always go through a work item', 'أي تغيير يمر دائمًا عبر مهمة')}</span>
          <button type="submit" class="btn go sm send" aria-label="${L('Send', 'إرسال')}">${icon('send', 'sm flip')}<span class="desk-only">${L('Send', 'إرسال')}</span></button>
        </div>
      </form></div></div>`;
  }
  function popContent(kind) {
    if (kind === '@') {
      return `<div class="pop" role="listbox" aria-label="${L('Work items', 'المهام')}"><div class="ph">${L('Reference a work item', 'أشر إلى مهمة')}</div>${Y.items.slice(0, 6).map((i) => `<button class="mi" role="option" data-act="popins" data-arg="${i.id}">${id(i.id)}<span class="grow">${esc(tt(i.title))}</span>${chip(i.state)}</button>`).join('')}</div>`;
    }
    const cmds = [['/new', L('Create work from this message', 'أنشئ عملًا من هذه الرسالة')], ['/board', L('Open the work board', 'افتح لوحة العمل')], ['/queue', L('Queue work for one agent', 'ضع العمل في طابور لوكيل واحد')], ['/verify', L('Open verification runs', 'افتح عمليات التحقق')], ['/services', L('Run the app', 'شغّل التطبيق')], ['/memory', L('What the project knows', 'ما يعرفه المشروع')], ['/merge', L('Review & merge workspaces', 'مراجعة ودمج مساحات العمل')]];
    return `<div class="pop" role="listbox" aria-label="${L('Commands', 'الأوامر')}"><div class="ph">${L('Commands', 'الأوامر')}</div>${cmds.map(([c, d]) => `<button class="mi" role="option" data-act="cmd" data-arg="${c}">${mono(c)}<span class="sub grow">${esc(d)}</span></button>`).join('')}</div>`;
  }

  /* ------------------------------------------------------------------ thread pieces */
  const msgUser = (text, at) => `<div class="msg user"><div class="who user" aria-hidden="true">MA</div><div class="bub"><div class="meta"><b>${L('You', 'أنت')}</b><span>${at}</span></div><div class="txt">${text}</div></div></div>`;
  const msgAgent = (text, at, prov = 'codex', label) => `<div class="msg">${prov === 'yf' ? '<div class="who agent" aria-hidden="true">Y</div>' : whoAv(prov)}<div class="bub"><div class="meta"><b>${label || (prov === 'yf' ? 'YallaFlow' : provName(prov))}</b><span>${at}</span></div>${Array.isArray(text) ? text.map((x) => `<div class="txt">${x}</div>`).join('') : `<div class="txt">${text}</div>`}</div></div>`;
  const typingRow = (who) => `<div class="msg" aria-live="polite">${whoAv('codex')}<div class="bub"><div class="typing-row"><span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>${esc(who)}</div></div></div>`;
  function kicker(tone, ic, text, extra = '') { return `<div class="kicker"><span class="k-ic k-${tone}" aria-hidden="true">${icon(ic, 'sm')}</span><span>${text}</span>${extra}</div>`; }
  function receipt(steps, open = false, live = false) {
    const counts = {}; steps.forEach((s) => { counts[s.kind] = (counts[s.kind] || 0) + 1; });
    const k = { read: L('read', 'قراءة'), run: L('ran', 'تشغيل'), edit: L('edited', 'تعديل') };
    const sum = Object.entries(counts).map(([a, n]) => `${k[a]} ${n}`).join(' · ');
    return `<details class="receipt" ${open ? 'open' : ''}><summary>${live ? '<span class="spin" aria-hidden="true"></span>' : icon('check', 'sm')}<span><b style="font-weight:500">${L('Work receipt', 'إيصال العمل')}</b> · ${steps.length} ${L('steps', 'خطوات')} <span class="muted">(${sum})</span></span>${icon('chev', 'sm chev')}</summary>
      <ul>${steps.map((s) => `<li><span class="stepk ${s.kind}">${k[s.kind]}</span>${mono(s.text)}${s.live ? '<span class="spin" aria-label="' + L('in progress', 'جارٍ') + '"></span>' : `<span class="okmark" aria-label="${L('done', 'تم')}">✓</span>`}</li>`).join('')}</ul></details>`;
  }
  function permCard(compact) {
    const p = Y.chat.find((m) => m.who === 'permission');
    if (ui.permDone) return `<div class="perm done">${kicker('done', 'check', `${L('You allowed this once', 'سمحت بهذا مرة واحدة')} · 10:35`)}${mono(p.tool)}</div>`;
    return `<div class="perm" role="group" aria-label="${L('Permission request', 'طلب إذن')}">
      <div class="q">${icon('hand', 'sm')}${L('Codex asks to run a command', 'يطلب Codex تشغيل أمر')}<span class="muted xs" style="margin-inline-start:auto;font-weight:400">${p.at}</span></div>
      <code class="cmd">${esc(p.tool)}</code>
      <p class="why">${esc(tt(p.why))}</p>
      <div class="card-foot"><button class="btn go sm" data-act="perm">${icon('check', 'sm')}${L('Allow once', 'اسمح مرة واحدة')}</button><button class="btn sm" data-act="toast" data-arg="${esc(L('Denied. Codex will continue without running it and tell you how.', 'تم الرفض. سيتابع Codex دون تشغيله ويخبرك بالبديل.'))}">${L('Deny', 'ارفض')}</button>${compact ? `<button class="btn ghost sm" data-act="go" data-arg="chat">${L('Open the conversation', 'افتح المحادثة')}</button>` : ''}</div>
    </div>`;
  }
  function decisionForm(where) {
    const ok = ui.note.trim().length > 0 && ui.tick;
    return `<div class="decision" data-decision="${where}">
      <div class="choice" role="group" aria-label="${L('Your decision', 'قرارك')}">
        <button type="button" data-act="decide" data-arg="approve" aria-pressed="${ui.decision === 'approve'}">${icon('check', 'sm')}${L('Approve', 'موافقة')}</button>
        <button type="button" data-act="decide" data-arg="changes" aria-pressed="${ui.decision === 'changes'}">${icon('refresh', 'sm')}${L('Request changes', 'اطلب تعديلات')}</button>
      </div>
      <div class="field" style="margin:0"><label for="note-${where}">${L('Your note', 'ملاحظتك')} <span class="muted">(${L('required', 'إلزامية')})</span></label>
        <textarea id="note-${where}" data-bind="note" placeholder="${esc(L('e.g. Approved — keep the stored rate; show a warning when an invoice has no rate.', 'مثال: موافق — استخدم السعر المحفوظ، وأظهر تنبيهًا إذا لم يكن للفاتورة سعر.'))}">${esc(ui.note)}</textarea></div>
      <label class="tick"><input type="checkbox" data-bind="tick" ${ui.tick ? 'checked' : ''}><span>${L('I reviewed the specification of PF-0238 and this is my decision.', 'راجعت مواصفات PF-0238 وهذا قراري.')}</span></label>
      <div class="row wrap">
        <button class="btn go" data-act="submit-gate" aria-disabled="${!ok}" aria-describedby="why-${where}">${ui.decision === 'approve' ? L('Approve specification', 'وافق على المواصفات') : L('Send change request', 'أرسل طلب التعديل')}</button>
        <span id="why-${where}" class="reason ${ok ? 'ok' : ''}" data-reason>${ok ? icon('check', 'sm') + L('Ready to record', 'جاهز للتسجيل') : L('Write a note and tick the box to continue.', 'اكتب ملاحظة وضع علامة في المربع للمتابعة.')}</span>
      </div>
      <div class="trust">${icon('lock', 'sm')}<span>${L('Only you can decide this. Agents can propose, never approve. Recorded as a console decision by the local user (identity not verified).', 'أنت وحدك تقرر هذا. الوكلاء يقترحون ولا يوافقون أبدًا. يُسجَّل كقرار من الواجهة بواسطة المستخدم المحلي (الهوية غير موثقة).')}</span></div>
    </div>`;
  }

  /* ================================================================== SCREENS */

  /* ---------------------------------------------------------------- HOME */
  function scrHome() {
    if (isFirst()) return scrFirst();
    const hour = L('Good afternoon, Mariam', 'مساء الخير يا مريم');
    const n = needs();
    return `<div class="center-inner">
      <div class="greet"><p class="eyebrow">${L('Wednesday 26 November', 'الأربعاء 26 نوفمبر')}</p><h1 class="disp">${hour}</h1>
      <p>${L('Five things need you across three projects. Start with the specification in Mizan — it blocks two other items.', 'خمسة أمور بانتظارك في ثلاثة مشاريع. ابدأ بالمواصفات في ميزان — فهي تؤخر مهمتين أخريين.')}</p></div>
      <div class="nba" style="margin-block-start:18px">
        <div class="eyebrow">${icon('compass', 'sm')} ${L('Next best action', 'أفضل خطوة تالية')}</div>
        <h2 class="disp">${L('Review the specification of', 'راجع مواصفات')} ${id('PF-0238')}</h2>
        <p>${esc(tt(item('PF-0238').title))} · Mizan · ${L('about 6 minutes to read', 'نحو 6 دقائق للقراءة')}</p>
        <div class="card-foot"><button class="btn go" data-act="go" data-arg="item|approval">${L('Review and decide', 'راجع وقرّر')}</button><button class="btn ghost" data-act="go" data-arg="workspace">${L('Open the Mizan thread', 'افتح محادثة ميزان')}</button></div>
      </div>
      <div class="sec-h"><h2>${L('Needs you', 'بانتظارك')}</h2><span class="count">${n.length}</span></div>
      ${n.map((x) => `<button class="lrow" data-act="go" data-arg="${x.go.join('|')}"><span class="avatar av-${x.proj}" aria-hidden="true">${esc(proj(x.proj).name.slice(0, 2))}</span><span class="grow"><b style="font-weight:500">${esc(tt(x.t))}</b><br><span class="muted small">${esc(proj(x.proj).name)} · ${id(x.id)}</span></span>${tchip(x.tone, x.glyph, x.tone === 'fail' ? L('Needs a fix', 'تحتاج إصلاحًا') : L('Your decision', 'قرارك'))}${icon('chev', 'sm flip')}</button>`).join('')}
      <div class="sec-h"><h2>${L('Projects', 'المشاريع')}</h2><span class="count">${Y.projects.length}</span><button class="btn ghost sm act" data-act="go" data-arg="onboarding">${icon('plus', 'sm')}${L('Add a project', 'أضف مشروعًا')}</button></div>
      <div class="pgrid">${Y.projects.map((p) => {
        const st = p.status === 'setup' ? tchip('you', '◆', L('Understanding in review', 'الفهم قيد المراجعة')) : p.status === 'empty' ? tchip('new', '＋', L('Nothing recorded yet', 'لا شيء مسجّل بعد')) : p.status === 'ok' ? tchip('done', '✓', L('All clear', 'كل شيء على ما يرام')) : chip(p.status);
        const go = p.id === 'nawa' ? 'workspace|empty' : p.id === 'souq' ? 'onboarding|souq' : p.id === 'rihla' ? 'workspace|rihla' : p.id === 'ledger-api' ? 'workspace|ledger' : 'workspace|active';
        return `<button class="pcard" data-act="go" data-arg="${go}"><div class="row"><span class="avatar av-${p.id}" aria-hidden="true">${esc(p.name.slice(0, 2))}</span><span class="grow"><b style="font-size:15.5px">${esc(p.name)}</b>${p.mode === 'monitor' ? ` <span class="chip t-muted" style="min-block-size:20px">${icon('eye', 'sm')}${L('Monitor only', 'متابعة فقط')}</span>` : ''}<br><span class="muted small">${esc(tt(p.desc))}</span></span></div>
          <div class="row wrap">${st}${p.agent && p.agent.state === 'working' ? tchip('active', '●', `${provName(p.agent.provider)} ${L('working on', 'يعمل على')} ${id(p.agent.item)}`) : ''}</div>
          <div class="stats"><span><b>${p.open}</b> ${L('open', 'مفتوحة')}</span><span><b>${p.done}</b> ${L('done', 'مكتملة')}</span><span><b>${p.memory.facts}</b> ${L('facts', 'حقيقة')}</span><span>${esc(tt(p.last))}</span></div>
          <div class="nx">${icon('compass', 'sm')}<span class="grow">${esc(tt(p.next))}</span>${icon('chev', 'sm flip')}</div></button>`;
      }).join('')}</div>
      <div class="sec-h"><h2>${L('Since yesterday', 'منذ الأمس')}</h2><span class="count">Mizan</span></div>
      <div class="card"><ul class="digest">${Y.digest.map((d) => `<li>${tchip(d.tone, d.tone === 'done' ? '✓' : d.tone === 'fail' ? '✕' : d.tone === 'you' ? '◆' : '‖', d.tone === 'done' ? L('Done', 'تم') : d.tone === 'fail' ? L('Failed', 'فشل') : d.tone === 'you' ? L('For you', 'لك') : L('Stopped', 'توقف'))}${id(d.id)}<span>${esc(tt(d.text))}</span></li>`).join('')}</ul></div>
    </div>`;
  }
  function scrFirst() {
    const m = Y.machine;
    return `<div class="center-inner with-composer"><div class="thread">
      ${msgAgent([
        `<span class="disp" style="font-size:26px;line-height:1.3;display:block">${L('Welcome. Let’s get your first project in shape.', 'أهلًا بك. لنجهّز مشروعك الأول.')}</span>`,
        L('I’m the YallaFlow console. Your coding agents do the work; I make sure every change is understood, decided by you, verified and remembered. Nothing changes in your code without a work item, and only you approve the decisions that matter.', 'أنا واجهة YallaFlow. وكلاء البرمجة ينفّذون العمل، وأنا أتأكد أن كل تغيير مفهوم، وأنك من يقرّره، وأنه مُتحقق منه ومحفوظ. لا يتغير شيء في الكود دون مهمة، وأنت وحدك توافق على القرارات المهمة.'),
        L('What would you like to do first?', 'ماذا تريد أن تفعل أولًا؟')
      ], L('just now', 'الآن'), 'yf')}
      <div style="margin-inline-start:46px">
        <div class="intents">
          <button class="intent" data-act="go" data-arg="onboarding|new"><span class="ii k-accent">${icon('sparkle', 'lg')}</span><h3>${L('Start a new project', 'ابدأ مشروعًا جديدًا')}</h3><p>${L('Describe an idea. I create the folder, set up YallaFlow and your agent proposes the first work.', 'صِف فكرة. أنشئ المجلد وأجهّز YallaFlow، ويقترح وكيلك أول عمل.')}</p><span class="go-l">${L('Create', 'أنشئ')} ${icon('chev', 'sm flip')}</span></button>
          <button class="intent" data-act="go" data-arg="onboarding|existing"><span class="ii k-active">${icon('folder', 'lg')}</span><h3>${L('Set up an existing folder', 'جهّز مجلدًا قائمًا')}</h3><p>${L('Your agent reads the code and drafts what it understood. You review the draft before anything else happens.', 'يقرأ وكيلك الكود ويكتب مسودة بما فهمه. تراجع المسودة قبل أي خطوة أخرى.')}</p><span class="go-l">${L('Choose a folder', 'اختر مجلدًا')} ${icon('chev', 'sm flip')}</span></button>
          <button class="intent" data-act="monitor"><span class="ii k-wait">${icon('eye', 'lg')}</span><h3>${L('Monitor a team project', 'تابع مشروعًا للفريق')}</h3><p>${L('Read-only: see progress, memory and verification. The console never writes to it.', 'قراءة فقط: شاهد التقدم والذاكرة والتحقق. لا تكتب الواجهة فيه أبدًا.')}</p><span class="go-l">${L('Open a folder', 'افتح مجلدًا')} ${icon('chev', 'sm flip')}</span></button>
        </div>
      </div>
      ${msgAgent([L('I checked this machine while you read. Everything I need is here:', 'فحصت هذا الجهاز أثناء قراءتك. كل ما أحتاجه موجود:')], L('just now', 'الآن'), 'yf')}
      <div style="margin-inline-start:46px" class="card">
        <div class="check"><span class="ck ok" aria-hidden="true">✓</span><div class="grow"><b style="font-weight:500">Codex ${mono(m.codex.installed)}</b> · ${esc(tt(m.codex.signedIn))}<div class="muted xs">${esc(tt(m.codex.tested))}</div></div>${tchip('done', '✓', L('Ready', 'جاهز'))}</div>
        <div class="check"><span class="ck ok" aria-hidden="true">✓</span><div class="grow"><b style="font-weight:500">Claude Code ${mono(m.claude.installed)}</b> · ${esc(tt(m.claude.signedIn))}<div class="muted xs">${esc(tt(m.claude.tested))}</div></div>${tchip('wait', '◇', L('Experimental', 'تجريبي'))}</div>
        <div class="check"><span class="ck ok" aria-hidden="true">✓</span><div class="grow">${m.tools.map((t) => mono(t.n)).join(' · ')}</div></div>
        <div class="trust" style="margin-block-start:8px">${icon('key', 'sm')}<span>${L('Agents run on your existing ChatGPT or Claude subscription. YallaFlow never asks for, stores or bills an API key.', 'يعمل الوكلاء باشتراكك الحالي في ChatGPT أو Claude. لا يطلب YallaFlow مفتاح API ولا يحفظه ولا يحاسبك عليه أبدًا.')}</span></div>
      </div>
      ${msgAgent([L('Every piece of work moves through five stations. You’ll see this journey on every card:', 'كل عمل يمر بخمس محطات. سترى هذه الرحلة في كل بطاقة:')], L('just now', 'الآن'), 'yf')}
      <div style="margin-inline-start:46px" class="card"><div class="stations-explain">${Y.stations.map((s, i) => `<div><span class="muted xs">${i + 1}</span><b>${esc(tt(s.name))}</b><span class="muted">${L('gives', 'ينتج')} ${esc(tt(s.gives))}</span></div>`).join('')}</div></div>
      ${(ui.msgs.home || []).map((m) => m.who === 'user' ? msgUser(esc(m.text), m.at) : msgAgent(esc(m.text), m.at, 'yf')).join('')}${ui.typing === 'home' ? typingRow(L('YallaFlow is answering…', 'YallaFlow يجيب…')) : ''}
    </div></div>${composer('home')}`;
  }

  /* ---------------------------------------------------------------- WORKSPACE (thread) */
  function scrWorkspace() {
    const cp = curProject();
    if (cp === 'nawa') return scrEmpty();
    if (cp === 'rihla' || cp === 'ledger-api') return scrOtherProject(cp);
    const v16 = Y.verification[0];
    const extra = (ui.msgs.mizan || []).map((m) => m.who === 'user' ? msgUser(esc(m.text), m.at) : msgAgent(esc(m.text), m.at)).join('');
    const nba = ui.approved238
      ? `<div class="nba"><div class="eyebrow">${icon('compass', 'sm')} ${L('Next best action', 'أفضل خطوة تالية')}</div><h2 class="disp">${L('Fix the 2 failing tests in', 'أصلح الاختبارين الفاشلين في')} ${id('PF-0244')}</h2><p>${L('VAT rounding for 3-decimal currencies. Codex can take it next.', 'تقريب الضريبة للعملات ذات 3 خانات. يمكن لـ Codex أن يتولاها تاليًا.')}</p><div class="card-foot"><button class="btn go" data-act="go" data-arg="verify|failed">${L('Open the failed run', 'افتح العملية الفاشلة')}</button></div></div>`
      : `<div class="nba"><div class="eyebrow">${icon('compass', 'sm')} ${L('Next best action · only you can do this', 'أفضل خطوة تالية · لا يقوم بها غيرك')}</div>
        <h2 class="disp">${L('Review the specification of', 'راجع مواصفات')} ${id('PF-0238')}</h2>
        <p>${esc(tt(item('PF-0238').title))}. ${L('Large change: it touches the financial totals owners see.', 'تغيير كبير: يمس الإجماليات المالية التي يراها المالكون.')}</p>
        <div class="why"><span class="chip t-you"><span class="g" aria-hidden="true">◆</span>${L('Waiting 18 min', 'بانتظارك منذ 18 دقيقة')}</span><span class="chip">${L('Blocks', 'تؤخر')} ${id('PF-0242')}</span><span class="chip">${L('3 requirements · 4 criteria', '3 متطلبات · 4 معايير')}</span></div>
        <div class="card-foot"><button class="btn go" data-act="go" data-arg="item|approval">${L('Review and decide', 'راجع وقرّر')}</button><button class="btn ghost" data-act="scrollto" data-arg="gate-card">${L('Decide here in the thread', 'قرّر هنا في المحادثة')}</button></div></div>`;
    return `<div class="center-inner with-composer">
      <div class="pinned">${nba}</div>
      <div class="thread" style="margin-block-start:18px">
        <div class="day">${L('Today', 'اليوم')}</div>
        ${msgAgent([L('Good morning, Mariam. Here is what happened since yesterday:', 'صباح الخير يا مريم. هذا ما حدث منذ الأمس:'),
          `<ul class="digest">${Y.digest.map((d) => `<li>${tchip(d.tone, d.tone === 'done' ? '✓' : d.tone === 'fail' ? '✕' : d.tone === 'you' ? '◆' : '‖', d.tone === 'done' ? L('Done', 'تم') : d.tone === 'fail' ? L('Failed', 'فشل') : d.tone === 'you' ? L('For you', 'لك') : L('Stopped', 'توقف'))}<button class="link" data-act="openitem" data-arg="${d.id}">${id(d.id)}</button><span class="small">${esc(tt(d.text))}</span></li>`).join('')}</ul>`], '09:00', 'codex', L('Codex · project chat', 'Codex · محادثة المشروع'))}

        <article class="card tone-active" aria-label="PF-0241">
          ${kicker('active', 'agents', `${L('Codex is working', 'Codex يعمل')} · 32 ${L('min', 'دقيقة')}`, `<span style="margin-inline-start:auto">${chip('active')}</span>`)}
          <h3 class="card-title"><span class="id">PF-0241</span>${esc(tt(item('PF-0241').title))}</h3>
          <div style="margin-block:10px 4px">${journey(item('PF-0241'))}</div>
          <p class="muted small">${esc(tt(item('PF-0241').next))}</p>
          <div style="margin-block-start:12px">${receipt(Y.chat[2].items)}</div>
          <div style="margin-block-start:12px">${permCard(true)}</div>
          <div class="card-foot"><button class="btn sm" data-act="go" data-arg="chat">${icon('thread', 'sm')}${L('Open the conversation', 'افتح المحادثة')}</button><button class="btn ghost sm" data-act="openitem" data-arg="PF-0241">${L('Details', 'التفاصيل')}</button></div>
        </article>

        <article class="card tone-fail" aria-label="V-016">
          ${kicker('fail', 'verify', `${L('Verification failed', 'فشل التحقق')} · ${id('V-016')} · ${esc(tt(v16.at))}`, `<span style="margin-inline-start:auto">${tchip('fail', '✕', '2 / 148')}</span>`)}
          <h3 class="card-title"><span class="id">PF-0244</span>${esc(tt(item('PF-0244').title))}</h3>
          <p class="small muted" style="margin-block:6px 10px">${mono(v16.cmd)} · ${v16.passed} ${L('passed', 'نجح')} · ${v16.failed} ${L('failed', 'فشل')} · ${v16.dur}</p>
          ${v16.failures.map((f) => `<div class="lrow" style="align-items:flex-start;background:var(--c-fail-soft);border-color:var(--c-fail-line)"><span style="color:var(--c-fail)" aria-hidden="true">✕</span><span class="grow">${mono(f.test)}<br><span class="small" dir="ltr" style="display:block;text-align:start;unicode-bidi:isolate">${esc(f.msg)}</span></span></div>`).join('')}
          ${ui.fixAsked ? `<div class="typing-row" style="margin-block-start:12px"><span class="spin" aria-hidden="true"></span>${L('Sent to Codex. It will pick this up after PF-0241 step 3.', 'أُرسل إلى Codex. سيتولاه بعد الخطوة 3 من PF-0241.')}</div>` : ''}
          <div class="card-foot"><button class="btn go sm" data-act="fix" ${ui.fixAsked ? 'aria-disabled="true"' : ''}>${icon('wrench', 'sm')}${ui.fixAsked ? L('Asked', 'تم الطلب') : L('Ask the agent to fix', 'اطلب من الوكيل الإصلاح')}</button><button class="btn ghost sm" data-act="go" data-arg="verify|failed">${L('Open the run', 'افتح العملية')}</button></div>
        </article>

        <article class="card tone-you" id="gate-card" aria-label="${L('Decision', 'قرار')} PF-0238">
          ${ui.approved238
            ? `${kicker('done', 'check', `${L('You approved the specification', 'وافقت على المواصفات')} · ${L('just now', 'الآن')}`)}<h3 class="card-title"><span class="id">PF-0238</span>${esc(tt(item('PF-0238').title))}</h3><p class="small muted" style="margin-block-start:6px">“${esc(ui.lastNote || '')}” — ${L('Codex continues to the plan.', 'يتابع Codex إلى الخطة.')}</p>`
            : `${kicker('you', 'hand', `${L('Your decision', 'قرارك')} · ${L('specification gate', 'بوابة المواصفات')} · 09:42`, `<span style="margin-inline-start:auto">${chip('you')}</span>`)}
          <h3 class="card-title"><span class="id">PF-0238</span>${esc(tt(item('PF-0238').title))}</h3>
          <p style="margin-block:8px 6px;color:var(--c-ink-2)">${L('Codex finished the specification. In short: totals are grouped per currency, conversion uses the rate stored on each invoice, and caches are cleared when a rate is corrected.', 'أنهى Codex المواصفات. باختصار: تُجمَّع الإجماليات لكل عملة، ويستخدم التحويل السعر المحفوظ في كل فاتورة، وتُمسح الذاكرة المؤقتة عند تصحيح سعر.')}</p>
          <ul class="small" style="list-style:disc;padding-inline-start:20px;color:var(--c-ink-2);margin-block-end:12px">${spec238.reqs.map((r) => `<li>${id(r.id)} ${esc(tt(r.t))}</li>`).join('')}</ul>
          <button class="link small" data-act="go" data-arg="item|approval">${L('Read the full specification', 'اقرأ المواصفات كاملة')}</button>
          <div style="margin-block-start:14px">${decisionForm('thread')}</div>`}
        </article>

        ${msgAgent(L('The queue worker stopped at 10:41 because Redis isn’t running. Redis needs your approval first — its command changed since you last approved it.', 'توقف عامل الطابور عند 10:41 لأن Redis لا يعمل. يحتاج Redis موافقتك أولًا — تغيّر أمره منذ آخر موافقة.'), '10:42', 'codex', L('Codex · project chat', 'Codex · محادثة المشروع'))}
        <article class="card" aria-label="${L('Services', 'الخدمات')}">
          ${kicker(ui.svcApproved ? 'done' : 'fail', 'services', `${L('Services', 'الخدمات')} · ${ui.svcApproved ? L('all running', 'كلها تعمل') : L('1 stopped, 1 needs approval', 'واحدة متوقفة وواحدة تحتاج موافقة')}`)}
          ${Y.services.slice(0, 4).map((s) => svcMini(s)).join('')}
          <div class="card-foot">${ui.svcApproved ? '' : `<button class="btn go sm" data-act="dialog" data-arg="svc-redis">${icon('eye', 'sm')}${L('Review the Redis command', 'راجع أمر Redis')}</button>`}<button class="btn ghost sm" data-act="go" data-arg="services">${L('Open services', 'افتح الخدمات')}</button></div>
        </article>

        <article class="card tone-done" aria-label="lane-2">
          ${kicker('done', 'merge', `${L('Parallel workspace finished', 'انتهت مساحة العمل الموازية')} · ${id('lane-2')}`, `<span style="margin-inline-start:auto">${tchip('done', '✓', L('Checks pass', 'الفحوص ناجحة'))}</span>`)}
          <h3 class="card-title"><span class="id">PF-0236</span>${esc(tt(item('PF-0236').title))}</h3>
          <p class="small muted" style="margin-block-start:6px">9 ${L('files', 'ملفات')} · <span class="plus">+312</span> <span class="minus">−88</span> · 212 / 212 ${L('tests', 'اختبار')} · ${mono('yf/lane-2-tenant-isolation')}</p>
          <div class="card-foot"><button class="btn sm" data-act="go" data-arg="merge">${L('Review & merge', 'راجع وادمج')}</button><span class="small muted">${L('Also:', 'أيضًا:')} ${id('lane-3')} ${L('has 2 conflicts', 'فيها تعارضان')} — <button class="link" data-act="go" data-arg="merge|conflict">${L('see them', 'اعرضها')}</button></span></div>
        </article>

        <article class="card" aria-label="PF-0239">
          ${kicker('wait', 'pause', `${L('Interrupted', 'متوقفة مؤقتًا')} · Claude Code · 11:52`)}
          <h3 class="card-title"><span class="id">PF-0239</span>${esc(tt(item('PF-0239').title))}</h3>
          <p class="small muted" style="margin-block-start:6px">${esc(tt(resume29.stop))} ${L('The handoff is recorded; nothing is lost.', 'تم تسجيل التسليم؛ لم يضع شيء.')}</p>
          <div class="card-foot"><button class="btn sm" data-act="go" data-arg="agents|interrupted">${icon('play', 'sm flip')}${L('Resume from the handoff', 'تابع من التسليم')}</button></div>
        </article>
        ${extra}
        ${ui.typing === 'mizan' ? typingRow(L('Codex is thinking…', 'Codex يفكّر…')) : ''}
      </div></div>${composer('mizan')}`;
  }
  function svcMini(s) {
    let st = s.state; if (ui.svcApproved && (s.id === 'redis' || s.id === 'queue')) st = 'running';
    const c = st === 'running' ? tchip('done', '●', L('Running', 'تعمل')) : st === 'failed' ? tchip('fail', '✕', L('Stopped with an error', 'توقفت بخطأ')) : st === 'outside' ? tchip('wait', '◇', L('Shared · outside', 'مشتركة · خارجية')) : (!s.approved || s.changed) ? tchip('you', '◆', L('Needs approval', 'تحتاج موافقة')) : tchip('muted', '○', L('Stopped', 'متوقفة'));
    return `<div class="svc-mini">${icon('services', 'sm')}<span>${esc(s.name)}</span>${s.port ? `<span class="muted xs" dir="ltr">:${s.port}</span>` : ''}<span class="st">${c}</span></div>`;
  }
  function scrEmpty() {
    const ob = Y.onboarding.newProject;
    const extra = (ui.msgs.nawa || []).map((m) => m.who === 'user' ? msgUser(esc(m.text), m.at) : msgAgent(esc(m.text), m.at)).join('');
    const sugg = [
      { en: 'Booking: a client picks a free slot', ar: 'الحجز: يختار العميل موعدًا متاحًا' },
      { en: 'The barber’s day view', ar: 'جدول يوم الحلاق' },
      { en: 'WhatsApp reminders the day before', ar: 'تذكيرات واتساب قبل يوم' }
    ];
    return `<div class="center-inner with-composer">
      <div class="pinned"><div class="nba"><div class="eyebrow">${icon('compass', 'sm')} ${L('Next best action', 'أفضل خطوة تالية')}</div><h2 class="disp">${L('Describe the first piece of work', 'صِف أول مهمة')}</h2><p>${L('Nothing is recorded in Nawa yet — no work, no memory. Your first work item starts both.', 'لا شيء مسجّل في نوى بعد — لا مهام ولا ذاكرة. أول مهمة تبدأ الاثنين.')}</p><div class="card-foot"><button class="btn go" data-act="dialog" data-arg="create">${icon('plus', 'sm')}${L('New work', 'عمل جديد')}</button><button class="btn ghost" data-act="focus-composer">${L('Or just describe it below', 'أو صِفه في الأسفل')}</button></div></div></div>
      <div class="thread" style="margin-block-start:18px">
        <div class="day">${L('Today', 'اليوم')}</div>
        ${msgAgent([L('Nawa is set up in', 'تم تجهيز نوى في') + ' ' + mono(ob.folder) + '. ' + L('YallaFlow is ready and Codex is connected. Because this is a new project, I won’t scan anything — project memory will grow from the decisions you approve.', 'YallaFlow جاهز و Codex متصل. لأنه مشروع جديد، لن أفحص شيئًا — ستنمو ذاكرة المشروع من القرارات التي توافق عليها.'),
          `<div class="card" style="margin-block-start:4px;background:var(--c-surface-2)"><div class="eyebrow">${L('Your idea', 'فكرتك')}</div><p style="margin-block-start:4px">${esc(tt(ob.idea))}</p></div>`], L('2 min ago', 'منذ دقيقتين'), 'yf')}
        ${msgAgent(L('Here are three good first pieces of work. Pick one, or describe your own.', 'هذه ثلاث مهام أولى مناسبة. اختر واحدة أو صِف مهمتك.'), L('2 min ago', 'منذ دقيقتين'), 'yf')}
        <div style="margin-inline-start:46px;display:grid;gap:8px">${sugg.map((s, i) => `<div class="lrow"><span class="kicker" style="margin:0"><span class="k-ic k-accent" aria-hidden="true">${i + 1}</span></span><span class="grow">${esc(tt(s))}<br><span class="muted xs">${L('Feature · small', 'ميزة · صغيرة')}</span></span><button class="btn sm" data-act="dialog" data-arg="create|${i}">${L('Create as work', 'أنشئها كمهمة')}</button></div>`).join('')}</div>
        ${extra}${ui.typing === 'nawa' ? typingRow(L('Codex is thinking…', 'Codex يفكّر…')) : ''}
      </div></div>${composer('nawa')}`;
  }
  function scrOtherProject(cp) {
    const p = proj(cp);
    const mon = p.mode === 'monitor';
    return `<div class="center-inner">
      <div class="nba"><div class="eyebrow">${icon('compass', 'sm')} ${L('Next best action', 'أفضل خطوة تالية')}</div><h2 class="disp">${esc(tt(p.next))}</h2><p>${esc(tt(p.desc))}</p>
      ${mon ? `<div class="trust" style="margin-block-start:10px">${icon('eye', 'sm')}<span>${L('Monitor only: the console reads this project and never writes to it. Work is done by your team in their own sessions.', 'متابعة فقط: الواجهة تقرأ هذا المشروع ولا تكتب فيه أبدًا. يعمل فريقك عليه من جلساتهم.')}</span></div>` : `<div class="card-foot"><button class="btn go" data-act="toast" data-arg="${esc(L('In this prototype, only Mizan has full fixture data.', 'في هذا النموذج، ميزان وحده لديه بيانات كاملة.'))}">${L('Open the failed run', 'افتح العملية الفاشلة')}</button></div>`}</div>
      <div class="thread" style="margin-block-start:18px"><div class="day">${esc(tt(p.last))}</div>
      ${msgAgent(mon ? L('Ledger API is healthy: 3 items open, 77 delivered, 120 facts in memory and none need care.', 'خدمة Ledger API بحالة جيدة: 3 مهام مفتوحة، 77 مُسلّمة، 120 حقيقة في الذاكرة ولا شيء يحتاج عناية.') : L('PF-0112 “Loyalty points expiry” failed verification: 1 test. Claude Code is idle; I can ask it to fix the test when you’re ready.', 'فشل التحقق في PF-0112 «انتهاء صلاحية نقاط الولاء»: اختبار واحد. Claude Code متوقف حاليًا؛ أستطيع أن أطلب منه إصلاح الاختبار متى شئت.'), esc(tt(p.last)), mon ? 'yf' : 'claude')}
      <div class="card"><div class="stats"><span><b>${p.open}</b> ${L('open', 'مفتوحة')}</span><span><b>${p.done}</b> ${L('done', 'مكتملة')}</span><span><b>${p.memory.facts}</b> ${L('facts', 'حقيقة')}</span><span><b>${p.memory.care}</b> ${L('need care', 'تحتاج عناية')}</span><span>${icon('branch', 'sm')} ${mono(p.branch)}</span></div></div>
      <button class="btn ghost" data-act="go" data-arg="workspace|active">${L('Back to Mizan, the full demo project', 'العودة إلى ميزان، مشروع العرض الكامل')}</button>
      </div></div>`;
  }

  /* ---------------------------------------------------------------- BOARD / LIST */
  function scrBoard() {
    const view = ui.boardView || 'board';
    const f = ui.boardFilter;
    const counts = {}; Y.items.forEach((i) => { counts[i.state] = (counts[i.state] || 0) + 1; });
    const items = Y.items.filter((i) => (f === 'all' || i.state === f) && (!ui.boardQ || (i.id + tt(i.title)).toLowerCase().includes(ui.boardQ.toLowerCase())));
    const filters = `<div class="filters" role="group" aria-label="${L('Filter by state', 'تصفية حسب الحالة')}">
      <button class="chip" data-act="bfilter" data-arg="all" aria-pressed="${f === 'all'}">${L('All', 'الكل')} · ${Y.items.length}</button>
      ${['you', 'fail', 'active', 'paused', 'queued', 'agent', 'new', 'held'].filter((s) => counts[s]).map((s) => `<button class="chip t-${toneOf(s)}" data-act="bfilter" data-arg="${s}" aria-pressed="${f === s}"><span class="g" aria-hidden="true">${Y.states[s].glyph}</span>${esc(tt(Y.states[s].label))} · ${counts[s]}</button>`).join('')}
      <span class="grow"></span>
      <label class="search">${icon('search', 'sm')}<span class="sr">${L('Search work', 'ابحث في العمل')}</span><input data-bind="boardQ" value="${esc(ui.boardQ)}" placeholder="${L('Search work…', 'ابحث في العمل…')}"></label>
      <div class="seg mob-only" role="group" aria-label="${L('View', 'العرض')}"><button data-act="view" data-arg="board" aria-pressed="${view === 'board'}">${icon('board', 'sm')}</button><button data-act="view" data-arg="list" aria-pressed="${view === 'list'}">${icon('list', 'sm')}</button></div>
    </div>`;
    const head = `<div class="space-h"><div class="grow"><h1 class="disp">${L('Work in Mizan', 'العمل في ميزان')}</h1><p class="lead">${L('13 items · 9 open · the same work as the thread, laid out by station.', '13 مهمة · 9 مفتوحة · نفس عمل المحادثة، مرتبًا حسب المحطة.')}</p></div>
      <div class="acts"><button class="btn sm" data-act="go" data-arg="queue">${icon('queue', 'sm')}${L('Queue & parallel', 'الطابور والتوازي')}</button></div></div>`;
    if (view === 'list') {
      return `<div class="center-inner wide">${head}${filters}
      <table class="tbl resp"><thead><tr><th>${L('ID', 'المعرّف')}</th><th>${L('Work', 'العمل')}</th><th>${L('Type · size', 'النوع · الحجم')}</th><th>${L('Station', 'المحطة')}</th><th>${L('State', 'الحالة')}</th><th>${L('Agent', 'الوكيل')}</th><th>${L('Updated', 'آخر تحديث')}</th></tr></thead>
      <tbody>${items.map((i) => `<tr data-act="openitem" data-arg="${i.id}" tabindex="0"><td>${id(i.id)}</td><td class="tt">${esc(tt(i.title))}</td><td class="hide-m">${esc(tt(Y.types[i.type]))} · ${esc(tt(Y.scopes[i.scope]))}</td><td>${i.station >= 5 ? L('Done', 'مكتملة') : `${i.station + 1}/5 · ${esc(tt(stn(i.station).name))}`}</td><td>${chip(i.state)}</td><td class="hide-m">${i.agent ? provName(i.agent) : '—'}</td><td class="muted hide-m">${esc(tt(i.last))}</td></tr>`).join('')}</tbody></table></div>`;
    }
    const cols = Y.stations.map((s, si) => {
      const its = items.filter((i) => i.station === si);
      return `<section class="col" aria-label="${esc(tt(s.name))}"><div class="col-h"><span class="muted xs">${si + 1}</span><h2>${esc(tt(s.name))}</h2><span class="gv">${L('gives', 'ينتج')} ${esc(tt(s.gives))}</span><span class="n">${its.length}</span></div>
        ${its.map((i) => `<button class="bcard tone-${toneOf(i.state)}" data-act="openitem" data-arg="${i.id}"><div class="row">${id(i.id)}<span class="grow"></span>${i.agent ? `<span class="muted xs">${provName(i.agent)}</span>` : ''}</div><div class="t">${esc(tt(i.title))}</div><div class="f">${chip(i.state)}<span>${esc(tt(Y.scopes[i.scope]))}</span>${i.lane ? `<span>${mono(i.lane)}</span>` : ''}</div><div class="prog" role="img" aria-label="${i.completion}%"><i style="inline-size:${i.completion}%"></i></div></button>`).join('') || `<p class="muted xs" style="padding:8px">${L('Nothing here', 'لا شيء هنا')}</p>`}</section>`;
    }).join('');
    const done = items.filter((i) => i.station >= 5);
    return `<div class="center-inner wide" style="max-inline-size:1400px">${head}${filters}<div class="board">${cols}
      <section class="col" aria-label="${L('Done', 'مكتملة')}" style="background:transparent"><div class="col-h"><h2>${L('Done', 'مكتملة')}</h2><span class="n">${done.length}</span></div>${done.map((i) => `<button class="bcard" data-act="openitem" data-arg="${i.id}" style="padding:8px 10px"><div class="row">${id(i.id)}<span class="okmark">✓</span></div><div class="t" style="margin-block-end:0;font-size:12.5px">${esc(tt(i.title))}</div></button>`).join('')}</section></div></div>`;
  }

  /* ---------------------------------------------------------------- ITEM */
  function scrItem() {
    const iid = C.state === 'approval' ? 'PF-0238' : (ui.itemId || 'PF-0241');
    const it = item(iid) || item('PF-0241');
    const isGate = it.id === 'PF-0238' && !ui.approved238;
    const nextAction = isGate ? `<button class="btn go" data-act="dialog" data-arg="gate">${L('Review and decide', 'راجع وقرّر')}</button>`
      : it.id === 'PF-0241' ? `<button class="btn teal" data-act="go" data-arg="chat">${icon('thread', 'sm')}${L('Continue with the agent', 'تابع مع الوكيل')}</button>`
      : it.state === 'fail' ? `<button class="btn go" data-act="go" data-arg="verify|failed">${L('See what failed', 'اعرض ما فشل')}</button>`
      : it.state === 'paused' ? `<button class="btn go" data-act="go" data-arg="agents|interrupted">${L('Resume from the handoff', 'تابع من التسليم')}</button>`
      : it.lane ? `<button class="btn go" data-act="go" data-arg="${it.conflict ? 'merge|conflict' : 'merge'}">${L('Review & merge', 'راجع وادمج')}</button>`
      : it.state === 'new' ? `<button class="btn go" data-act="toast" data-arg="${esc(L('Codex will classify the request first. Nothing is edited until the work item authorizes it.', 'سيصنّف Codex الطلب أولًا. لا يُعدَّل شيء قبل أن تسمح المهمة بذلك.'))}">${L('Start with the agent', 'ابدأ مع الوكيل')}</button>` : '';
    const who = isGate ? L('Your turn', 'دورك') : it.state === 'active' ? L('Codex’s turn', 'دور Codex') : it.state === 'done' ? L('Finished', 'انتهت') : it.state === 'fail' ? L('Your call: ask for a fix', 'قرارك: اطلب إصلاحًا') : L('Next', 'التالي');
    const tabs = [['delivery', L('Delivery', 'التسليم')], ['request', L('Request', 'الطلب')], ['questions', L('Questions & decisions', 'الأسئلة والقرارات')], ['history', L('History', 'السجل')]];
    const tab = ui.tab;
    let body = '';
    if (it.id === 'PF-0238') body = specBody();
    else if (it.id !== 'PF-0241') body = `<div class="card"><p>${esc(tt(it.next))}</p><p class="muted small" style="margin-block-start:8px">${L('This prototype shows full delivery detail for PF-0241 and PF-0238.', 'يعرض هذا النموذج تفاصيل التسليم كاملة للمهمتين PF-0241 و PF-0238.')}</p></div>`;
    else if (tab === 'delivery') body = deliveryBody();
    else if (tab === 'request') body = `<div class="card"><p style="line-height:var(--lh-read)">${esc(tt(Y.detail.request))}</p></div><div class="sec-h"><h2>${L('Attachments', 'المرفقات')}</h2><span class="count">${L('kept as sources', 'محفوظة كمصادر')}</span></div>${Y.detail.attachments.map((a) => `<div class="lrow">${icon('file')}<span class="grow">${mono(a.name)}<br><span class="muted xs">${id(a.id)} · ${a.size} · ${esc(tt(a.text))}</span></span><button class="btn ghost sm">${L('Open', 'افتح')}</button></div>`).join('')}`;
    else if (tab === 'questions') body = Y.detail.questions.map((q) => `<div class="card">${kicker('done', 'check', `${id(q.id)} · ${L('answered by you', 'أجبت عنه')}`)}<p><b style="font-weight:500">${esc(tt(q.q))}</b></p><p class="muted" style="margin-block-start:6px">${esc(tt(q.a))}</p></div>`).join('') + `<div class="card">${kicker('done', 'check', L('Plan approved by you · Mon 11:40', 'وافقت على الخطة · الإثنين 11:40'))}<p class="muted small">“${L('Reuse the PF-0229 sequence; no new numbering table.', 'أعد استخدام تسلسل PF-0229؛ لا جدول ترقيم جديد.')}”</p></div>`;
    else body = `<ol class="vjourney" style="margin-block-start:4px">${Y.detail.checkpoints.map((c, i) => `<li class="${i < 2 ? 'done' : 'now'}"><span class="node" aria-hidden="true">${i < 2 ? '✓' : '●'}</span><div><div class="nm">${esc(tt(c.label))} <span class="muted xs">· ${esc(tt(c.at))}</span></div><div class="sub" style="font-size:13.5px;margin-block-start:2px">${esc(tt(c.summary))}</div></div></li>`).join('')}</ol>`;
    return `<div class="center-inner">
      <button class="back" data-act="go" data-arg="board">${icon('back', 'sm flip')}${L('Work board', 'لوحة العمل')}</button>
      <div class="space-h"><div class="grow">
        <div class="row wrap" style="margin-block-end:6px">${id(it.id)}${typeChip(it)}${isGate ? chip('you') : it.id === 'PF-0238' ? tchip('active', '●', L('Agent planning', 'الوكيل يخطط')) : chip(it.state)}</div>
        <h1 class="disp">${esc(tt(it.title))}</h1></div>
        <div class="acts acts-inline anchor"><button class="btn ghost icon" data-act="menu" data-arg="item" aria-haspopup="menu" aria-expanded="${ui.menu === 'item'}" aria-label="${L('More actions', 'إجراءات أخرى')}">${icon('more')}</button>${ui.menu === 'item' ? itemMenu(it) : ''}</div>
      </div>
      <div class="card ${isGate ? 'tone-you' : it.state === 'active' ? 'tone-active' : ''}">
        <div class="eyebrow">${L('Next step', 'الخطوة التالية')} · ${who}</div>
        <p style="font-size:16px;margin-block:6px 12px">${isGate ? L('The specification waits for your review and decision. Only you can approve it.', 'المواصفات بانتظار مراجعتك وقرارك. أنت وحدك من يوافق عليها.') : it.id === 'PF-0238' ? L('Approved with your note. Codex is writing the plan.', 'تمت الموافقة مع ملاحظتك. يكتب Codex الخطة الآن.') : esc(tt(it.next))}</p>
        <div class="row wrap">${nextAction}<span class="grow"></span>${journey(it.id === 'PF-0238' && ui.approved238 ? { ...it, station: 1, state: 'active' } : it)}</div>
      </div>
      ${it.id === 'PF-0241' ? `<div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-act="tab" data-arg="${k}">${l}</button>`).join('')}</div>` : '<div style="block-size:18px"></div>'}
      ${body}
    </div>`;
  }
  function itemMenu(it) {
    return `<div class="menu" role="menu" style="inset-block-start:42px;inset-inline-end:0">
      <button class="mi" role="menuitem" data-act="go" data-arg="chat">${icon('thread')}${L('Open agent conversation', 'افتح محادثة الوكيل')}</button>
      <button class="mi" role="menuitem" data-act="go" data-arg="queue">${icon('queue')}${L('Add to the queue', 'أضف إلى الطابور')}</button>
      <button class="mi" role="menuitem" data-act="toast" data-arg="${esc(L('A parallel workspace is a Git worktree beside the project with its own agent.', 'مساحة العمل الموازية هي worktree من Git بجانب المشروع مع وكيل خاص بها.'))}">${icon('branch')}${L('Run in a parallel workspace', 'شغّل في مساحة عمل موازية')}</button>
      <button class="mi" role="menuitem" data-act="copy" data-arg="${it.id}">${icon('copy')}${L('Copy ID', 'انسخ المعرّف')} ${id(it.id)}</button>
      <button class="mi" role="menuitem" data-act="dialog" data-arg="dev">${icon('terminal')}${L('Developer commands', 'أوامر المطوّر')}</button><hr>
      <button class="mi" role="menuitem" data-act="toast" data-arg="${esc(L('Put on hold — needs your confirmation in the real console.', 'تعليق — يحتاج تأكيدك في الواجهة الحقيقية.'))}">${icon('pause')}${L('Put on hold', 'علّق')}</button>
      <button class="mi danger" role="menuitem" data-act="toast" data-arg="${esc(L('Close without delivering — asks for a reason first.', 'إغلاق دون تسليم — يطلب سببًا أولًا.'))}">${icon('x')}${L('Close without delivering', 'أغلق دون تسليم')}</button></div>`;
  }
  function deliveryBody() {
    const d = Y.detail;
    const stc = (s) => s === 'satisfied' ? tchip('done', '✓', L('Satisfied', 'متحقق')) : s === 'partial' ? tchip('you', '◐', L('Partial', 'جزئي')) : tchip('muted', '○', L('Not assessed yet', 'لم يُقيَّم بعد'));
    return `<div class="sec-h" style="margin-block-start:0"><h2>${L('Plan', 'الخطة')}</h2><span class="count">2 / 5</span></div>
      <div class="card">${d.plan.map((p, i) => `<div class="check"><span class="ck ${p.done ? 'ok' : p.now ? 'warn' : 'todo'}" aria-hidden="true">${p.done ? '✓' : p.now ? '●' : i + 1}</span><span class="grow">${esc(tt(p.t))}</span>${p.now ? tchip('active', '●', L('Now', 'الآن')) : p.done ? `<span class="muted xs">${L('done', 'تم')}</span>` : ''}</div>`).join('')}</div>
      <div class="sec-h"><h2>${L('Acceptance criteria', 'معايير القبول')}</h2><span class="count">${L('convergence', 'التطابق')} · 2/4</span><button class="link small act" data-act="go" data-arg="verify|verified">${L('Latest run', 'آخر عملية')} ${id('V-014')}</button></div>
      <div class="card" style="padding:4px 16px">${d.criteria.map((c) => `<div class="check" style="padding-block:10px;border-block-end:1px solid var(--c-line)">${id(c.id)}<span class="grow">${esc(tt(c.text))}</span>${stc(c.status)}</div>`).join('')}</div>
      <div class="sec-h"><h2>${L('Files changed', 'الملفات المتغيرة')}</h2><span class="count">${d.files.length}</span></div>
      <div class="files">${d.files.map((f) => `<div class="lrow">${icon('file', 'sm')}<span class="grow">${mono(f.path)}</span><span class="plus">+${f.add}</span><span class="minus">−${f.del}</span></div>`).join('')}</div>`;
  }
  function specBody() {
    return `<div class="sec-h" style="margin-block-start:0"><h2>${L('Specification', 'المواصفات')}</h2><span class="count">${L('written by Codex · 09:42', 'كتبها Codex · 09:42')}</span></div>
      <div class="card">${spec238.sections.map((s) => `<div class="spec-sec"><h4>${esc(tt(s.h))}</h4>${s.p ? `<p>${esc(tt(s.p))}</p>` : `<ul>${s.list.map((x) => `<li>${esc(tt(x))}</li>`).join('')}</ul>`}</div>`).join('')}</div>
      <div class="sec-h"><h2>${L('Requirements', 'المتطلبات')}</h2><span class="count">3</span></div>
      <div class="card" style="padding:4px 16px">${spec238.reqs.map((r) => `<div class="check" style="padding-block:10px;border-block-end:1px solid var(--c-line)">${id(r.id)}<span class="grow">${esc(tt(r.t))}</span><span class="muted xs">${L('from your request', 'من طلبك')}</span></div>`).join('')}</div>`;
  }

  /* ---------------------------------------------------------------- CHAT */
  function scrChat() {
    const working = C.state === 'working' || ui.permDone;
    const c = Y.chat;
    const extra = (ui.msgs.chat || []).map((m) => m.who === 'user' ? msgUser(esc(m.text), m.at) : msgAgent(esc(m.text), m.at)).join('');
    const liveSteps = [{ kind: 'run', text: 'php artisan migrate --database=testing' }, { kind: 'edit', text: 'app/Services/CreditNoteNumber.php  +22 −3' }, { kind: 'edit', text: 'tests/Feature/CreditNoteNumberTest.php', live: true }];
    return `<div class="center-inner with-composer">
      <div class="space-h" style="margin-block-end:10px"><div class="grow">
        <button class="back" data-act="openitem" data-arg="PF-0241">${icon('back', 'sm flip')}${id('PF-0241')} ${esc(tt(item('PF-0241').title))}</button>
        <div class="row wrap"><h1 class="disp" style="font-size:22px">${L('Conversation with Codex', 'محادثة مع Codex')}</h1>${working ? tchip('active', '●', L('Working', 'يعمل')) : tchip('you', '◆', L('Waiting for your approval', 'بانتظار موافقتك'))}</div>
        <p class="lead small">${id('S-31')} · ${L('started 10:02 · asks before commands · saved on this machine', 'بدأت 10:02 · يستأذن قبل الأوامر · محفوظة على هذا الجهاز')}</p></div>
        <div class="acts">${working ? `<button class="btn danger sm" data-act="toast" data-arg="${esc(L('Stop asks for confirmation; the working tree stays as it is.', 'الإيقاف يطلب تأكيدًا؛ تبقى الملفات كما هي.'))}">${icon('stop', 'sm')}${L('Stop', 'أوقف')}</button>` : ''}</div>
      </div>
      <div class="thread">
        <div class="day">${L('Today', 'اليوم')}</div>
        ${msgUser(esc(tt(c[0].text)), c[0].at)}
        ${msgAgent(esc(tt(c[1].text)).replace('CTX-0047', id('CTX-0047')), c[1].at)}
        <div style="margin-inline-start:46px">${receipt(c[2].items)}</div>
        ${msgAgent(esc(tt(c[3].text)).replace('PF-0229', id('PF-0229')), c[3].at)}
        <div style="margin-inline-start:46px">${permCard(false)}</div>
        ${working ? `<div style="margin-inline-start:46px">${receipt(liveSteps, true, true)}</div>
          ${msgAgent(L('Migration ran on the testing database only. CreditNoteNumber now takes the next number from the branch sequence; writing the tests for gaps and concurrent refunds.', 'تم تشغيل الترحيل على قاعدة بيانات الاختبار فقط. أصبح CreditNoteNumber يأخذ الرقم التالي من تسلسل الفرع؛ أكتب الآن اختبارات الفجوات والاسترداد المتزامن.'), '10:38')}
          ${typingRow(L('Codex is writing CreditNoteNumberTest…', 'Codex يكتب CreditNoteNumberTest…'))}` : ''}
        ${extra}${ui.typing === 'chat' ? typingRow(L('Codex is thinking…', 'Codex يفكّر…')) : ''}
      </div></div>${composer('chat')}`;
  }

  /* ---------------------------------------------------------------- AGENTS */
  function scrAgents() {
    const S = Y.sessions;
    const focus = C.state === 'interrupted';
    const row = (s) => {
      const st = { working: tchip('active', '●', L('Working', 'يعمل')), interrupted: tchip('wait', '‖', L('Interrupted', 'متوقفة مؤقتًا')), done: tchip('done', '✓', L('Finished', 'اكتملت')), blocked: tchip('fail', '✕', L('Merge blocked', 'الدمج متوقف')), failed: tchip('fail', '✕', L('Verification failed', 'فشل التحقق')) }[s.state];
      const act = s.state === 'working' ? `<button class="btn sm" data-act="go" data-arg="chat">${L('Open', 'افتح')}</button>` : s.state === 'done' ? `<button class="btn sm" data-act="go" data-arg="merge">${L('Review & merge', 'راجع وادمج')}</button>` : s.state === 'blocked' ? `<button class="btn sm" data-act="go" data-arg="merge|conflict">${L('See conflicts', 'اعرض التعارضات')}</button>` : s.state === 'interrupted' ? `<button class="btn sm" data-act="resume-open">${L('Resume', 'تابع')}</button>` : `<button class="btn sm" data-act="go" data-arg="workspace|rihla">${L('Open', 'افتح')}</button>`;
      return `<div class="lrow ${focus && s.id === 'S-29' ? 'sel' : ''}">${whoAv(s.provider)}<span class="grow"><b style="font-weight:500">${esc(tt(s.title))}</b> <span class="muted small">${id(s.item)} · ${esc(s.project)}${s.lane ? ' · ' + L('parallel workspace', 'مساحة موازية') : ''}</span><br><span class="small muted">${id(s.id)} · ${provName(s.provider)} · ${esc(tt(s.step))} · ${esc(tt(s.since))}</span></span>${st}${act}</div>`;
    };
    return `<div class="center-inner">
      <div class="space-h"><div class="grow"><h1 class="disp">${L('Agents', 'الوكلاء')}</h1><p class="lead">${L('Every agent session, queue and parallel workspace — and what each one is doing right now.', 'كل جلسات الوكلاء والطوابير ومساحات العمل الموازية — وما يفعله كل منها الآن.')}</p></div><div class="acts"><button class="btn sm" data-act="go" data-arg="queue">${icon('queue', 'sm')}${L('Queue & parallel', 'الطابور والتوازي')}</button></div></div>
      <div class="row wrap" style="margin-block-end:14px">${tchip('active', '●', `1 ${L('working', 'يعمل')}`)}${tchip('wait', '‖', `1 ${L('interrupted', 'متوقف')}`)}${tchip('done', '✓', `1 ${L('ready to merge', 'جاهز للدمج')}`)}${tchip('fail', '✕', `2 ${L('need attention', 'تحتاج انتباهًا')}`)}</div>
      ${ui.resumed ? `<div class="card tone-active">${kicker('active', 'play', L('Resumed from the recorded handoff', 'تمت المتابعة من التسليم المسجّل'))}<p>${L('Codex picked up PF-0239 at “Change · step 2 of 4”. It read the checkpoint and the working tree, not the old conversation.', 'تولّى Codex المهمة PF-0239 من «التغيير · الخطوة 2 من 4». قرأ نقطة التحقق والملفات الحالية، وليس المحادثة القديمة.')}</p><div class="card-foot"><button class="btn sm" data-act="go" data-arg="chat|working">${L('Open the conversation', 'افتح المحادثة')}</button></div></div>` : ui.resumeOpen || focus ? resumeCard() : ''}
      <div class="sec-h"><h2>${L('This project', 'هذا المشروع')}</h2><span class="count">Mizan · 4</span></div>
      ${S.filter((s) => s.project === 'Mizan' && s.id !== 'S-29').map(row).join('')}
      ${ui.resumed || ui.resumeOpen || focus ? '' : row(S[1])}
      <div class="sec-h"><h2>${L('Other projects', 'مشاريع أخرى')}</h2><span class="count">1</span></div>
      ${S.filter((s) => s.project !== 'Mizan').map(row).join('')}
      <div class="sec-h"><h2>${L('On this machine', 'على هذا الجهاز')}</h2></div>
      <div class="card">${machineRows()}</div>
    </div>`;
  }
  function machineRows() {
    const m = Y.machine;
    return `<div class="check"><span class="ck ok" aria-hidden="true">✓</span><div class="grow"><b style="font-weight:500">Codex</b> ${mono(m.codex.installed)} · ${mono(m.codex.adapter)}<div class="muted xs">${esc(tt(m.codex.signedIn))} · ${esc(tt(m.codex.tested))}</div></div></div>
      <div class="check"><span class="ck ok" aria-hidden="true">✓</span><div class="grow"><b style="font-weight:500">Claude Code</b> ${mono(m.claude.installed)} <span class="chip t-wait" style="min-block-size:20px">${L('Experimental', 'تجريبي')}</span><div class="muted xs">${esc(tt(m.claude.signedIn))} · ${esc(tt(m.claude.tested))}</div></div></div>
      <div class="trust" style="margin-block-start:8px">${icon('key', 'sm')}<span>${L('Sessions use your own subscriptions. YallaFlow never uses API keys or API billing.', 'تستخدم الجلسات اشتراكاتك الخاصة. لا يستخدم YallaFlow مفاتيح API ولا فوترة API أبدًا.')}</span></div>`;
  }
  function resumeCard() {
    const r = resume29;
    return `<article class="card tone-you hl" aria-label="${L('Resume', 'متابعة')} S-29">
      ${kicker('wait', 'pause', `${L('Interrupted session', 'جلسة متوقفة')} · ${id('S-29')} · Claude Code · 11:52`, `<span style="margin-inline-start:auto">${tchip('wait', '‖', L('Interrupted', 'متوقفة مؤقتًا'))}</span>`)}
      <h3 class="card-title"><span class="id">PF-0239</span>${esc(tt(item('PF-0239').title))}</h3>
      <p style="margin-block:6px 12px;color:var(--c-ink-2)">${esc(tt(r.stop))}</p>
      <div class="card" style="background:var(--c-surface-2)">
        <div class="eyebrow">${L('Recorded handoff', 'التسليم المسجّل')}</div>
        <dl class="kv" style="margin-block-start:8px;grid-template-columns:auto 1fr"><dt>${L('Last checkpoint', 'آخر نقطة تحقق')}</dt><dd style="text-align:start">${esc(tt(r.checkpoint))}</dd>
        <dt>${L('Open objective', 'الهدف المفتوح')}</dt><dd style="text-align:start">${esc(tt(r.objective))}</dd>
        <dt>${L('Working tree', 'الملفات الحالية')}</dt><dd style="text-align:start">${L('kept as it was — 3 files changed', 'كما هي — 3 ملفات متغيرة')}</dd></dl>
        <div style="margin-block-start:8px">${r.files.map((f) => `<div class="row small" style="padding-block:3px">${icon('file', 'sm')}${mono(f.path)}<span class="grow"></span><span class="plus">+${f.add}</span><span class="minus">−${f.del}</span></div>`).join('')}</div>
      </div>
      <div class="card-foot"><button class="btn go" data-act="resume" data-arg="codex">${icon('play', 'sm flip')}${L('Resume now with Codex', 'تابع الآن مع Codex')}</button><button class="btn" data-act="toast" data-arg="${esc(L('Scheduled: Claude Code resumes PF-0239 at 14:00 from the same handoff.', 'تمت الجدولة: يتابع Claude Code المهمة PF-0239 الساعة 14:00 من نفس التسليم.'))}">${icon('clock', 'sm')}${L('Resume with Claude Code at 14:00', 'تابع مع Claude Code الساعة 14:00')}</button></div>
      <p class="muted xs" style="margin-block-start:10px">${L('Either agent continues from the recorded checkpoint, not from the old conversation. Nothing is reverted.', 'يتابع أي وكيل من نقطة التحقق المسجّلة، وليس من المحادثة القديمة. لا يتم التراجع عن شيء.')}</p>
    </article>`;
  }

  /* ---------------------------------------------------------------- QUEUE */
  function scrQueue() {
    const order = ui.queueOrder;
    const stOf = { 'PF-0241': 'running', 'PF-0242': 'waiting', 'PF-0243': 'waiting' };
    return `<div class="center-inner">
      <div class="space-h"><div class="grow"><h1 class="disp">${L('Queue & parallel', 'الطابور والتوازي')}</h1><p class="lead">${L('A queue runs items one after another with one agent. Parallel workspaces run items side by side, each in its own Git worktree with its own agent.', 'الطابور ينفّذ المهام واحدة بعد أخرى بوكيل واحد. مساحات العمل الموازية تنفّذها جنبًا إلى جنب، كل منها في worktree خاص من Git مع وكيله.')}</p></div></div>
      <div class="card">
        <div class="card-h">${whoAv('codex')}<div class="grow"><h2>${L('Queue', 'الطابور')} ${id('Q-7')} · Codex</h2><span class="muted small">${ui.queueRunning ? L('Running · item 1 of 3', 'يعمل · المهمة 1 من 3') : L('Paused after the current item', 'متوقف بعد المهمة الحالية')}</span></div>
          ${ui.queueRunning ? tchip('active', '●', L('Running', 'يعمل')) : tchip('wait', '‖', L('Paused', 'متوقف'))}</div>
        <ol>${order.map((iid, n) => { const it = item(iid); const run = stOf[iid] === 'running'; return `<li class="lrow" style="margin-block-start:8px"><span class="muted" style="inline-size:18px;text-align:center">${n + 1}</span><span class="grow">${id(iid)} <b style="font-weight:500">${esc(tt(it.title))}</b><br><span class="muted xs">${run ? L('in progress · step 3 of 5', 'قيد التنفيذ · الخطوة 3 من 5') : L('waiting', 'ينتظر')}</span></span>${run ? tchip('active', '●', L('Running', 'يعمل')) : tchip('wait', '◷', L('Waiting', 'ينتظر'))}
          ${run ? '' : `<button class="btn ghost sm icon" data-act="qmove" data-arg="${iid}|-1" aria-label="${L('Move up', 'انقل لأعلى')}" ${n <= 1 ? 'aria-disabled="true"' : ''}>▲</button><button class="btn ghost sm icon" data-act="qmove" data-arg="${iid}|1" aria-label="${L('Move down', 'انقل لأسفل')}" ${n === order.length - 1 ? 'aria-disabled="true"' : ''}>▼</button>`}</li>`; }).join('')}</ol>
        <div class="set-row" style="margin-block-start:6px"><div class="tx"><b>${L('Pause between items', 'توقف بين المهام')}</b><span>${L('Wait for you before starting the next item.', 'انتظر قبل بدء المهمة التالية.')}</span></div><button class="switch" role="switch" aria-checked="${ui.queuePause}" data-act="qpause" aria-label="${L('Pause between items', 'توقف بين المهام')}"></button></div>
        <div class="card-foot"><button class="btn sm" data-act="qtoggle">${ui.queueRunning ? icon('pause', 'sm') + L('Pause after current item', 'أوقف بعد المهمة الحالية') : icon('play', 'sm flip') + L('Continue', 'تابع')}</button><button class="btn sm" data-act="dialog" data-arg="addqueue">${icon('plus', 'sm')}${L('Add work', 'أضف عملًا')}</button><button class="btn sm danger" data-act="toast" data-arg="${esc(L('Cancel asks: after the current item, or right away.', 'الإلغاء يسأل: بعد المهمة الحالية أم فورًا.'))}">${L('Cancel queue', 'ألغِ الطابور')}</button></div>
      </div>
      <div class="sec-h"><h2>${L('Parallel workspaces', 'مساحات العمل الموازية')}</h2><span class="count">3 / 4</span><button class="btn ghost sm act" data-act="toast" data-arg="${esc(L('Choose up to 4 open items; each gets its own worktree and agent.', 'اختر حتى 4 مهام مفتوحة؛ لكل منها worktree ووكيل.'))}">${icon('plus', 'sm')}${L('Start another', 'ابدأ مساحة أخرى')}</button></div>
      ${Y.lanes.map((l) => { const it = item(l.item); const st = l.state === 'ready' ? tchip('done', '✓', L('Ready to merge', 'جاهزة للدمج')) : l.state === 'conflict' ? tchip('fail', '✕', L('2 conflicts', 'تعارضان')) : tchip('active', '●', L('Working', 'يعمل'));
        return `<div class="card"><div class="card-h">${whoAv(l.provider)}<div class="grow"><h3>${id(l.id)} · ${esc(tt(it.title))}</h3><span class="muted small">${id(l.item)} · ${mono(l.branch)}</span></div>${st}</div>
          <div class="stats"><span><b>${l.files}</b> ${L('files', 'ملفات')}</span><span class="plus">+${l.add}</span><span class="minus">−${l.del}</span><span>${L('tests', 'الاختبارات')} <b dir="ltr">${l.tests}</b></span></div>
          <div class="card-foot">${l.state === 'ready' ? `<button class="btn go sm" data-act="go" data-arg="merge">${L('Review & merge', 'راجع وادمج')}</button>` : l.state === 'conflict' ? `<button class="btn sm" data-act="go" data-arg="merge|conflict">${L('Resolve or send back', 'حل التعارض أو أعده')}</button>` : `<button class="btn sm" data-act="toast" data-arg="${esc(L('The lane’s own agent conversation opens here.', 'تُفتح محادثة وكيل المساحة هنا.'))}">${L('Watch', 'تابع')}</button>`}</div></div>`; }).join('')}
    </div>`;
  }

  /* ---------------------------------------------------------------- MEMORY */
  function scrMemory() {
    const m = Y.memory;
    const facts = m.areas.flatMap((a) => a.facts);
    const care = facts.filter((f) => f.fresh === 'stale' || f.conf === 'disputed' || f.conf === 'unresolved');
    return `<div class="center-inner">
      <div class="space-h"><div class="grow"><h1 class="disp">${L('Overview & memory', 'النظرة العامة والذاكرة')}</h1><p class="lead">${L('What your agents know about Mizan, where each fact comes from, and how fresh it is.', 'ما يعرفه وكلاؤك عن ميزان، ومصدر كل حقيقة، ومدى حداثتها.')}</p></div></div>
      <div class="card tone-done"><div class="card-h"><span class="kicker" style="margin:0"><span class="k-ic k-done" aria-hidden="true">${icon('check', 'sm')}</span></span><div class="grow"><h2>${L('Project understanding: established', 'فهم المشروع: مُعتمد')}</h2><span class="muted small">${esc(tt(m.understanding.approvedBy))} · ${esc(tt(m.understanding.coverage))}</span></div></div>
        <p style="font-size:var(--t-lg);line-height:var(--lh-read)">${esc(tt(m.brief))}</p>
        <div class="row" style="margin-block-start:12px;gap:12px"><div class="meter grow" role="img" aria-label="412 / 530"><i style="inline-size:78%"></i></div><span class="small muted" dir="ltr">412 / 530</span></div></div>
      <div class="sec-h"><h2>${L('Needs care', 'تحتاج عناية')}</h2><span class="count">${care.length}</span></div>
      ${care.map((f) => `<div class="lrow" style="align-items:flex-start">${id(f.id)}<span class="grow">${esc(tt(f.text))}<div class="row wrap" style="margin-block-start:6px">${freshChip(f)}</div></span><button class="btn sm" data-act="revalidate" data-arg="${f.id}">${icon('refresh', 'sm')}${L('Ask to revalidate', 'اطلب إعادة التحقق')}</button></div>`).join('')}
      ${m.areas.map((a) => `<div class="sec-h"><h2>${esc(tt(a.name))}</h2><span class="count">${a.facts.length}</span></div>${a.facts.map((f) => `<div class="fact">${id(f.id)} ${esc(tt(f.text))}<div class="meta">${freshChip(f)}</div></div>`).join('')}`).join('')}
      <div class="sec-h"><h2>${L('Stack', 'التقنيات')}</h2><span class="count">${L('from repository evidence', 'من أدلة المستودع')}</span></div>
      <div class="card" style="padding:4px 16px">${m.stack.map((s) => `<div class="check" style="border-block-end:1px solid var(--c-line);padding-block:9px"><b style="font-weight:500;min-inline-size:90px" dir="ltr">${esc(s.name)}</b><span class="grow">${mono(s.from)}</span><span class="chip t-muted">${s.basis === 'declared' ? L('declared', 'مُعلن') : L('detected', 'مُكتشف')}</span></div>`).join('')}</div>
    </div>`;
  }
  function freshChip(f) {
    const conf = { confirmed: tchip('done', '✓', L('Confirmed', 'مؤكدة')), inferred: tchip('wait', '≈', L('Inferred', 'مستنتجة')), disputed: tchip('fail', '⚠', L('Disputed', 'متنازع عليها')), unresolved: tchip('you', '?', L('Unresolved', 'غير محسومة')) }[f.conf];
    const fr = f.fresh === 'stale' ? `<span class="fresh stale">◷ ${L('May be stale — evidence changed', 'قد تكون قديمة — تغيّر الدليل')}</span>` : f.fresh === 'fresh' ? `<span class="fresh fresh-ok">● ${L('Fresh', 'حديثة')}</span>` : `<span class="fresh">○ ${L('No verification point', 'لا نقطة تحقق')}</span>`;
    return conf + fr;
  }

  /* ---------------------------------------------------------------- SERVICES */
  function scrServices() {
    const running = C.state === 'services' || ui.svcApproved;
    const svc = Y.services.map((s) => running && (s.id === 'redis' || s.id === 'queue') ? { ...s, state: 'running', approved: true, changed: false, since: { en: '4 min', ar: '4 دقائق' }, cpu: s.id === 'redis' ? '0.4%' : '2%' } : s);
    const logOpen = ui.logsOpen || (running ? 'queue' : 'queue');
    return `<div class="center-inner">
      <div class="space-h"><div class="grow"><h1 class="disp">${L('Services', 'الخدمات')}</h1><p class="lead">${L('Run Mizan locally. A service starts only after you approve its exact command.', 'شغّل ميزان محليًا. لا تبدأ أي خدمة قبل أن توافق على أمرها بالضبط.')}</p></div>
        <div class="acts"><button class="btn sm" data-act="toast" data-arg="${esc(L('Stop project never stops shared services.', 'إيقاف المشروع لا يوقف الخدمات المشتركة أبدًا.'))}">${icon('stop', 'sm')}${L('Stop project', 'أوقف المشروع')}</button><button class="btn go sm" data-act="toast" data-arg="${esc(L('Starting the approved services…', 'جارٍ تشغيل الخدمات الموافق عليها…'))}">${icon('play', 'sm flip')}${L('Start project', 'شغّل المشروع')}</button></div></div>
      <div class="row wrap" style="margin-block-end:14px">${running ? tchip('done', '●', `4 ${L('running', 'تعمل')}`) + tchip('wait', '◇', `1 ${L('shared, outside YallaFlow', 'مشتركة، خارج YallaFlow')}`) : tchip('done', '●', `2 ${L('running', 'تعمل')}`) + tchip('fail', '✕', `1 ${L('stopped with an error', 'متوقفة بخطأ')}`) + tchip('you', '◆', `1 ${L('needs approval', 'تحتاج موافقة')}`)}</div>
      ${svc.map((s) => {
        const st = s.state === 'running' ? tchip('done', '●', L('Running', 'تعمل')) : s.state === 'failed' ? tchip('fail', '✕', L('Stopped with an error', 'توقفت بخطأ')) : s.state === 'outside' ? tchip('wait', '◇', L('Running outside YallaFlow', 'تعمل خارج YallaFlow')) : tchip('you', '◆', L('Needs your approval', 'تحتاج موافقتك'));
        const acts = s.state === 'running' ? `${s.url ? `<button class="btn sm" data-act="toast" data-arg="${esc(L('Opens', 'يفتح') + ' ' + s.url)}">${L('Open', 'افتح')}</button>` : ''}<button class="btn ghost sm" data-act="logs" data-arg="${s.id}">${icon('log', 'sm')}${L('Logs', 'السجلات')}</button><button class="btn ghost sm" data-act="toast" data-arg="${esc(s.name + ' — ' + L('stopped', 'أُوقفت'))}">${icon('stop', 'sm')}${L('Stop', 'أوقف')}</button>`
          : s.state === 'failed' ? `<button class="btn sm" data-act="toast" data-arg="${esc(L('Start Redis first — the worker needs it.', 'شغّل Redis أولًا — العامل يحتاجه.'))}">${icon('refresh', 'sm')}${L('Restart', 'أعد التشغيل')}</button><button class="btn ghost sm" data-act="logs" data-arg="${s.id}">${icon('log', 'sm')}${L('Logs', 'السجلات')}</button>`
          : s.state === 'outside' ? `<button class="btn ghost sm" data-act="dialog" data-arg="svc-shared">${L('Stop shared service…', 'أوقف الخدمة المشتركة…')}</button>`
          : `<button class="btn go sm" data-act="dialog" data-arg="svc-redis">${icon('eye', 'sm')}${L('Review command', 'راجع الأمر')}</button>`;
        const tone = s.state === 'failed' ? 'tone-fail' : s.state === 'stopped' ? 'tone-you' : '';
        return `<article class="card ${tone}"><div class="card-h">${icon('services')}<div class="grow"><h3>${esc(s.name)}</h3><span class="muted small">${s.port ? `${L('port', 'المنفذ')} <span dir="ltr">${s.port}</span> · ` : ''}${s.scope === 'machine' ? L('this machine', 'هذا الجهاز') : L('this repository', 'هذا المستودع')}${s.since ? ' · ' + L('up', 'تعمل منذ') + ' ' + esc(tt(s.since)) : ''}${s.cpu ? ' · CPU ' + s.cpu : ''}${s.users ? ' · ' + L('used by', 'يستخدمها') + ' ' + s.users.join('، ') : ''}</span></div>${st}</div>
          <code class="cmd">${esc(s.cmd)}</code>
          ${s.state === 'failed' ? `<p class="small" style="margin-block-start:8px;color:var(--c-fail)">${icon('alert', 'sm')} ${esc(tt(s.why))}</p>` : ''}
          ${s.changed && s.state !== 'running' ? `<p class="small" style="margin-block-start:8px;color:var(--c-saffron)">${L('This command changed since your last approval, so it will not run until you approve it again.', 'تغيّر هذا الأمر منذ آخر موافقة، لذلك لن يعمل حتى توافق عليه من جديد.')}</p>` : ''}
          ${logOpen === s.id && (s.log || s.state === 'running') ? `<div class="log" style="margin-block-start:10px" role="log" aria-label="${L('Logs', 'السجلات')}">${(running && s.id === 'queue' ? ['[10:52:14] Processing: App\\Jobs\\SendInvoiceReminder', '[10:52:14] Processed:  App\\Jobs\\SendInvoiceReminder (41ms)', '[10:52:20] Processing: App\\Jobs\\RefreshReportCache', '[10:52:21] Processed:  App\\Jobs\\RefreshReportCache (612ms)'] : s.log || ['[10:12:03] Server running on [http://127.0.0.1:' + (s.port || '') + ']', '[10:52:18] GET /invoices 200 84ms']).map((l) => `<div class="${/refused|stopped|exit/i.test(l) ? 'err' : /Processed|200/.test(l) ? 'ok' : 'dim'}">${esc(l)}</div>`).join('')}</div>` : ''}
          <div class="card-foot">${acts}</div></article>`;
      }).join('')}
    </div>`;
  }

  /* ---------------------------------------------------------------- VERIFY */
  function scrVerify() {
    const sel = C.state === 'verified' ? 'V-014' : C.state === 'failed' ? 'V-016' : (ui.verifyId || 'V-016');
    const v = Y.verification.find((x) => x.id === sel);
    const it = item(v.item);
    const d = Y.detail;
    const stc = (s) => s === 'satisfied' ? tchip('done', '✓', L('Satisfied', 'متحقق')) : s === 'partial' ? tchip('you', '◐', L('Partial', 'جزئي')) : tchip('muted', '○', L('Not assessed yet', 'لم يُقيَّم بعد'));
    return `<div class="center-inner">
      <div class="space-h"><div class="grow"><h1 class="disp">${L('Testing & verification', 'الاختبار والتحقق')}</h1><p class="lead">${L('Fresh evidence for every claim. Failed runs stay in the record; they are re-run, never hidden.', 'دليل حديث لكل ادعاء. العمليات الفاشلة تبقى في السجل؛ يُعاد تشغيلها ولا تُخفى.')}</p></div></div>
      <div class="sec-h" style="margin-block-start:0"><h2>${id(v.id)} · ${v.ok ? L('passed', 'نجحت') : L('failed', 'فشلت')}</h2><span class="count">${esc(tt(v.at))} · ${v.dur}</span></div>
      <article class="card ${v.ok ? 'tone-done' : 'tone-fail'}">
        <div class="card-h"><div class="grow"><h3><span class="id">${v.item}</span> ${esc(tt(it.title))}</h3></div>${v.ok ? tchip('done', '✓', `${v.passed} / ${v.passed} ${L('passed', 'نجح')}`) : tchip('fail', '✕', `${v.failed} ${L('of', 'من')} ${v.passed + v.failed} ${L('failed', 'فشل')}`)}</div>
        <code class="cmd">$ ${esc(v.cmd)}</code>
        <div class="row" style="margin-block:12px 4px;gap:12px"><div class="meter grow" role="img" aria-label="${v.passed} / ${v.passed + v.failed}"><i style="inline-size:${(v.passed / (v.passed + v.failed)) * 100}%;background:${v.ok ? 'var(--c-done)' : 'var(--c-done)'}"></i></div><span class="small" dir="ltr">${v.passed} ✓ · ${v.failed} ✕</span></div>
        ${v.failures ? `<div class="sec-h" style="margin-block-start:14px"><h2>${L('Failing tests', 'الاختبارات الفاشلة')}</h2></div>${v.failures.map((f) => `<div class="lrow" style="align-items:flex-start;background:var(--c-fail-soft);border-color:var(--c-fail-line)"><span style="color:var(--c-fail)" aria-hidden="true">✕</span><span class="grow">${mono(f.test)}<br><span class="small" dir="ltr" style="display:block;text-align:start;unicode-bidi:isolate">${esc(f.msg)}</span></span></div>`).join('')}
          <div class="msg" style="margin-block-start:14px">${whoAv('codex')}<div class="bub"><div class="meta"><b>Codex</b><span>${L('suggestion', 'اقتراح')}</span></div><div class="txt small">${L('Both failures round the third decimal down. CTX-0066 says VAT rounds half-up per line — but that fact is disputed. I can fix the rounding in VatCalculator and add a KWD fixture.', 'الإخفاقان يقرّبان الخانة الثالثة للأسفل. تقول CTX-0066 إن الضريبة تُقرَّب لأعلى عند النصف لكل بند — لكن هذه الحقيقة متنازع عليها. أستطيع إصلاح التقريب في VatCalculator وإضافة بيانات اختبار للدينار.').replace('CTX-0066', id('CTX-0066'))}</div></div></div>
          ${ui.fixAsked ? `<div class="typing-row" style="margin-block-start:12px"><span class="spin" aria-hidden="true"></span>${L('Sent to Codex — queued after PF-0241 step 3.', 'أُرسل إلى Codex — في الطابور بعد الخطوة 3 من PF-0241.')}</div>` : ''}
          <div class="card-foot"><button class="btn go" data-act="fix" ${ui.fixAsked ? 'aria-disabled="true"' : ''}>${icon('wrench', 'sm')}${ui.fixAsked ? L('Asked', 'تم الطلب') : L('Ask the agent to fix', 'اطلب من الوكيل الإصلاح')}</button><button class="btn" data-act="rerun" ${ui.rerun ? 'aria-busy="true"' : ''}>${ui.rerun ? '<span class="spin" aria-hidden="true"></span>' + L('Running…', 'جارٍ التشغيل…') : icon('refresh', 'sm') + L('Run again', 'شغّل مرة أخرى')}</button><button class="btn ghost" data-act="openitem" data-arg="${v.item}">${L('Open work item', 'افتح المهمة')}</button></div>`
          : `<p class="small" style="margin-block-start:10px;color:var(--c-done)">${icon('check', 'sm')} ${L('All tests passed. Recorded as fresh evidence on', 'نجحت كل الاختبارات. سُجّلت كدليل حديث في')} ${id(v.item)}.</p>`}
      </article>
      ${v.id === 'V-014' ? `<div class="sec-h"><h2>${L('Acceptance criteria — does the delivery match what you approved?', 'معايير القبول — هل يطابق التسليم ما وافقت عليه؟')}</h2></div>
        <div class="card" style="padding:4px 16px">${d.criteria.map((c) => `<div class="check" style="padding-block:11px;border-block-end:1px solid var(--c-line)">${id(c.id)}<span class="grow">${esc(tt(c.text))}${c.evidence ? `<br><span class="muted xs">${L('evidence', 'الدليل')} ${id('verification:' + c.evidence)}</span>` : ''}</span>${stc(c.status)}</div>`).join('')}</div>
        <div class="trust" style="margin-block-start:12px">${icon('verify', 'sm')}<span>${L('Passing tests are not the same as matching intent. PF-0241 can finish only when all four criteria are satisfied — AC-002 is partial and AC-003 is not assessed yet.', 'نجاح الاختبارات لا يعني مطابقة المقصود. لا تكتمل PF-0241 إلا عندما تتحقق المعايير الأربعة — AC-002 جزئي و AC-003 لم يُقيَّم بعد.')}</span></div>` : ''}
      <div class="sec-h"><h2>${L('All runs', 'كل العمليات')}</h2><span class="count">${Y.verification.length}</span></div>
      <div role="list" aria-label="${L('Verification runs', 'عمليات التحقق')}">${Y.verification.map((r) => `<button role="listitem" class="lrow ${r.id === sel ? 'sel' : ''}" data-act="vsel" data-arg="${r.id}" aria-pressed="${r.id === sel}">${r.ok ? tchip('done', '✓', L('Passed', 'نجح')) : tchip('fail', '✕', L('Failed', 'فشل'))}${id(r.id)}<span class="grow"><b style="font-weight:500">${esc(tt(item(r.item).title))}</b><br><span class="muted xs">${id(r.item)} · ${mono(r.cmd)}</span></span><span class="small" dir="ltr">${r.passed}/${r.passed + r.failed}</span><span class="muted xs desk-only">${esc(tt(r.at))}</span></button>`).join('')}</div>
    </div>`;
  }

  /* ---------------------------------------------------------------- MERGE */
  function scrMerge() {
    const laneId = C.state === 'conflict' ? 'lane-3' : (ui.lane || 'lane-2');
    const l = Y.lanes.find((x) => x.id === laneId);
    const it = item(l.item);
    const conflict = laneId === 'lane-3';
    const checks = conflict ? Y.merge.checks : lane2.checks;
    const files = conflict ? Y.merge.files : lane2.files;
    const filesHtml = `<div class="sec-h"><h2>${L('Files to commit', 'الملفات للحفظ')}</h2><span class="count">${files.length}</span></div>
      <div class="files">${files.map((f) => `<div class="lrow" ${f.conflict ? 'style="border-color:var(--c-fail-line)"' : ''}><input type="checkbox" checked aria-label="${L('Include', 'تضمين')} ${esc(f.path)}" style="accent-color:var(--c-accent)">${icon('file', 'sm')}<span class="grow">${mono(f.path)}${f.conflict ? `<br><span class="small" style="color:var(--c-fail)">✕ ${L('conflicts with', 'يتعارض مع')} ${esc(f.other)}</span>` : ''}${f.yf ? `<br><span class="muted xs">${L('YallaFlow record', 'سجل YallaFlow')}</span>` : ''}</span><span class="plus">+${f.add}</span><span class="minus">−${f.del}</span></div>`).join('')}</div>`;
    const hunkCls = (ln) => ln.startsWith('<<<<<<<') || ln.startsWith('=======') || ln.startsWith('>>>>>>>') ? 'c-mark' : '';
    let side = null;
    const hunk = Y.merge.hunk.map((ln) => { if (ln.startsWith('<<<<<<<')) side = 'ours'; else if (ln.startsWith('=======')) side = 'theirs'; else if (ln.startsWith('>>>>>>>')) side = null; const c = hunkCls(ln) || (side ? 'c-' + side : ''); return `<div class="${c}">${esc(ln) || ' '}</div>`; }).join('');
    return `<div class="center-inner">
      <div class="space-h"><div class="grow"><h1 class="disp">${L('Review & merge', 'المراجعة والدمج')}</h1><p class="lead">${L('Finished parallel workspaces wait here. Nothing is merged until you confirm.', 'مساحات العمل الموازية المكتملة تنتظر هنا. لا يُدمج شيء حتى تؤكد.')}</p></div></div>
      <div class="seg" role="group" aria-label="${L('Workspaces', 'مساحات العمل')}" style="margin-block-end:16px">${Y.lanes.filter((x) => x.state !== 'working').map((x) => `<button data-act="lane" data-arg="${x.id}" aria-pressed="${x.id === laneId}">${x.state === 'ready' ? '✓' : '✕'} <span dir="ltr">${x.id}</span> · ${x.item}</button>`).join('')}</div>
      ${ui.merged && !conflict ? `<div class="card tone-done">${kicker('done', 'check', L('Merged & verified', 'تم الدمج والتحقق'))}<h3 class="card-title">${id('PF-0236')} ${L('is in main', 'موجودة في main')}</h3><p class="muted small" style="margin-block-start:6px">${L('Post-merge tests passed (212/212). The workspace can be cleaned up.', 'نجحت الاختبارات بعد الدمج (212/212). يمكن تنظيف مساحة العمل.')}</p><div class="card-foot"><button class="btn sm" data-act="toast" data-arg="${esc(L('Clean up asks before deleting the worktree and branch.', 'التنظيف يسأل قبل حذف الـ worktree والفرع.'))}">${L('Clean up', 'نظّف')}</button></div></div>` : ''}
      <article class="card ${conflict ? 'tone-fail' : 'tone-done'}">
        <div class="card-h">${whoAv(l.provider)}<div class="grow"><h2><span class="id">${l.item}</span> ${esc(tt(it.title))}</h2><span class="muted small">${mono(l.branch)} → ${mono('main')} · ${L('base', 'الأساس')} ${mono(Y.merge.base)}</span></div>${conflict ? tchip('fail', '✕', L('2 conflicts', 'تعارضان')) : tchip('done', '✓', L('Ready', 'جاهزة'))}</div>
        <div class="stats" style="margin-block-end:8px"><span><b>${l.files}</b> ${L('files', 'ملفات')}</span><span class="plus">+${l.add}</span><span class="minus">−${l.del}</span><span>${L('tests', 'الاختبارات')} <b dir="ltr">${l.tests}</b></span></div>
        ${checks.map((c) => `<div class="check"><span class="ck ${c.ok ? 'ok' : 'fail'}" aria-hidden="true">${c.ok ? '✓' : '✕'}</span><span class="grow">${esc(tt(c.t))}</span><span class="sr">${c.ok ? L('passed', 'ناجح') : L('failed', 'فاشل')}</span></div>`).join('')}
      </article>
      ${conflict ? `<div class="sec-h"><h2>${L('Conflict', 'التعارض')} · ${mono('app/Support/BillingCalendar.php')}</h2></div>
        <div class="diff" role="region" aria-label="${L('Conflict hunk', 'مقطع التعارض')}">${hunk}</div>
        <p class="small muted" style="margin-block-start:8px">${L('lane-3 clamps the day to the month’s length (the February fix). main, from PF-0230, adds a whole month. Keeping both needs a decision about which behaviour wins.', 'تحصر lane-3 اليوم في طول الشهر (إصلاح فبراير). أما main من PF-0230 فتضيف شهرًا كاملًا. الإبقاء على الاثنين يتطلب قرارًا بأي سلوك يُعتمد.')}</p>
        ${ui.sentBack ? `<div class="card tone-active" style="margin-block-start:14px">${kicker('active', 'agents', L('Sent back to Claude Code with your note', 'أُعيدت إلى Claude Code مع ملاحظتك'))}<p class="small">${L('It will rebase lane-3 on main, keep the clamp, and re-run verification. You’ll see it here again.', 'سيعيد بناء lane-3 على main، ويبقي الحصر، ويعيد التحقق. ستراها هنا مجددًا.')}</p></div>` : ''}
        <div class="card-foot"><button class="btn go" data-act="dialog" data-arg="sendback" ${ui.sentBack ? 'aria-disabled="true"' : ''}>${icon('agents', 'sm')}${L('Send back to its agent', 'أعدها إلى وكيلها')}</button><button class="btn" data-act="toast" data-arg="${esc(L('Opens the lane in your editor. YallaFlow never resolves conflicts on its own.', 'يفتح المساحة في محرّرك. لا يحل YallaFlow التعارضات بنفسه أبدًا.'))}">${icon('terminal', 'sm')}${L('Resolve in my editor', 'حلّها في محرّري')}</button>
          <span class="grow"></span><button class="btn" aria-disabled="true" aria-describedby="mwhy">${icon('merge', 'sm')}${L('Merge into main', 'ادمج في main')}</button><span id="mwhy" class="reason">${L('Resolve the 2 conflicts first', 'حل التعارضين أولًا')}</span></div>${filesHtml}`
        : `${filesHtml}<div class="card-foot" style="margin-block-start:16px"><button class="btn go" data-act="dialog" data-arg="merge" ${ui.merged ? 'aria-disabled="true"' : ''}>${ui.merging ? '<span class="spin" aria-hidden="true"></span>' + L('Merging…', 'جارٍ الدمج…') : icon('merge', 'sm') + L('Merge into main…', 'ادمج في main…')}</button><button class="btn" data-act="dialog" data-arg="sendback">${L('Send back to its agent', 'أعدها إلى وكيلها')}</button><span class="small muted">${L('You confirm in the next step.', 'تؤكد في الخطوة التالية.')}</span></div>`}
    </div>`;
  }

  /* ---------------------------------------------------------------- ONBOARDING */
  function scrOnboarding() {
    const ob = ui.ob;
    if (C.state === 'souq' && ob.flow !== 'existing') { ob.flow = 'existing'; ob.step = 3; }
    if (C.state === 'new' && !ob.flow) ob.flow = 'new';
    if (C.state === 'existing' && !ob.flow) ob.flow = 'existing';
    const choose = `<div class="seg" role="group" aria-label="${L('What are you adding?', 'ماذا تضيف؟')}" style="margin-block-end:18px">
      <button data-act="obflow" data-arg="new" aria-pressed="${ob.flow === 'new'}">${icon('sparkle', 'sm')}${L('Start something new', 'ابدأ شيئًا جديدًا')}</button>
      <button data-act="obflow" data-arg="existing" aria-pressed="${ob.flow === 'existing'}">${icon('folder', 'sm')}${L('Existing folder', 'مجلد قائم')}</button></div>`;
    if (!ob.flow) {
      return `<div class="center-inner"><div class="space-h"><div class="grow"><h1 class="disp">${L('Add a project', 'أضف مشروعًا')}</h1><p class="lead">${L('Two ways in. Both end with a project your agents understand — and you approve what they understood.', 'طريقتان للبدء. كلاهما ينتهي بمشروع يفهمه وكلاؤك — وأنت توافق على ما فهموه.')}</p></div></div>
        <div class="intents" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <button class="intent" data-act="obflow" data-arg="new"><span class="ii k-accent">${icon('sparkle', 'lg')}</span><h3>${L('Start a new project', 'ابدأ مشروعًا جديدًا')}</h3><p>${L('From an idea to a ready folder with YallaFlow and your agent. About 2 minutes.', 'من فكرة إلى مجلد جاهز مع YallaFlow ووكيلك. نحو دقيقتين.')}</p><span class="go-l">${L('Start', 'ابدأ')} ${icon('chev', 'sm flip')}</span></button>
          <button class="intent" data-act="obflow" data-arg="existing"><span class="ii k-active">${icon('folder', 'lg')}</span><h3>${L('Set up YallaFlow in an existing folder', 'جهّز YallaFlow في مجلد قائم')}</h3><p>${L('See exactly which files change, then review the project-understanding draft.', 'شاهد بالضبط أي الملفات ستتغير، ثم راجع مسودة فهم المشروع.')}</p><span class="go-l">${L('Choose a folder', 'اختر مجلدًا')} ${icon('chev', 'sm flip')}</span></button></div>
        <div class="sec-h"><h2>${L('Continue where you left off', 'تابع من حيث توقفت')}</h2></div>
        <div class="card tone-you">${kicker('you', 'hand', `Souq Basket · ${mono('~/clients/souq-basket')}`, `<span style="margin-inline-start:auto">${tchip('you', '◆', L('Your review', 'مراجعتك'))}</span>`)}<p>${L('Codex drafted what it understood: 34 facts, 3 unresolved, 2 areas not inspected. Nothing becomes project memory until you approve it.', 'كتب Codex مسودة بما فهمه: 34 حقيقة، 3 غير محسومة، ومنطقتان لم تُفحصا. لا يصبح شيء ذاكرةً للمشروع حتى توافق عليه.')}</p><div class="card-foot"><button class="btn go sm" data-act="go" data-arg="onboarding|souq">${L('Review the draft', 'راجع المسودة')}</button></div></div>
        <div class="sec-h"><h2>${L('Folders on this machine without YallaFlow', 'مجلدات على هذا الجهاز دون YallaFlow')}</h2><span class="count">${L('found in ~/work and ~/clients', 'في ~/work و ~/clients')}</span></div>
        ${[['~/work/khidma', 'Laravel 11 · Inertia', L('changed 2 days ago', 'تغيّر قبل يومين')], ['~/clients/dar-alkutub', 'Next.js 14 · Prisma', L('changed last week', 'تغيّر الأسبوع الماضي')], ['~/work/sandbox-rn', 'React Native · Expo', L('changed 3 weeks ago', 'تغيّر قبل 3 أسابيع')]].map(([f, st, w]) => `<div class="lrow">${icon('folder')}<span class="grow">${mono(f)}<br><span class="muted xs"><span dir="ltr">${st}</span> · ${w}</span></span><button class="btn sm" data-act="obflow" data-arg="existing">${L('Set up', 'جهّز')}</button></div>`).join('')}
        </div>`;
    }
    const steps = ob.flow === 'new' ? [L('Idea', 'الفكرة'), L('Folder & stack', 'المجلد والتقنيات'), L('Agent', 'الوكيل'), L('Create', 'الإنشاء')] : [L('Folder', 'المجلد'), L('What will change', 'ما سيتغير'), L('Understanding', 'الفهم'), L('Review draft', 'مراجعة المسودة')];
    const stepper = `<ol class="stepper" aria-label="${L('Steps', 'الخطوات')}">${steps.map((s, i) => `${i ? '<li class="sep" aria-hidden="true"></li>' : ''}<li class="st ${i < ob.step ? 'done' : i === ob.step ? 'now' : ''}" ${i === ob.step ? 'aria-current="step"' : ''}><span class="n">${i < ob.step ? '✓' : i + 1}</span>${s}</li>`).join('')}</ol>`;
    const body = ob.flow === 'new' ? obNew() : obExisting();
    const title = ob.flow === 'new' ? L('Start a new project', 'ابدأ مشروعًا جديدًا') : (C.state === 'souq' ? 'Souq Basket' : L('Set up YallaFlow in an existing folder', 'جهّز YallaFlow في مجلد قائم'));
    return `<div class="center-inner"><div class="space-h"><div class="grow"><h1 class="disp">${title}</h1></div></div>${C.state === 'souq' ? '' : choose}${stepper}${body}</div>`;
  }
  function obNav(nextLabel, opts = {}) {
    return `<div class="card-foot" style="margin-block-start:18px">${ui.ob.step > 0 ? `<button class="btn ghost" data-act="obstep" data-arg="-1">${icon('back', 'sm flip')}${L('Back', 'رجوع')}</button>` : ''}<span class="grow"></span>${opts.reason ? `<span class="reason" id="obwhy">${opts.reason}</span>` : ''}<button class="btn go" data-act="${opts.act || 'obstep'}" data-arg="1" ${opts.disabled ? 'aria-disabled="true" aria-describedby="obwhy"' : ''}>${ui.ob.busy ? '<span class="spin" aria-hidden="true"></span>' : ''}${nextLabel}${ui.ob.busy ? '' : icon('chev', 'sm flip')}</button></div>`;
  }
  function obNew() {
    const ob = ui.ob; const n = Y.onboarding.newProject;
    if (ob.step === 0) return `<div class="card">${msgAgent(L('Describe what you want to build, in your own words. I’ll keep it as the project’s first source.', 'صِف ما تريد بناءه بكلماتك. سأحفظه كأول مصدر للمشروع.'), '', 'yf')}
      <div class="field" style="margin-block-start:14px"><label for="ob-name">${L('Project name', 'اسم المشروع')}</label><input id="ob-name" type="text" value="${n.name}"></div>
      <div class="field"><label for="ob-idea">${L('The idea', 'الفكرة')}</label><textarea id="ob-idea">${esc(tt(n.idea))}</textarea></div>
      <div class="drop">${icon('clip', 'sm')} ${L('Drop sketches, PDFs or requirement files — they are kept as sources.', 'أفلت رسومات أو ملفات PDF أو متطلبات — تُحفظ كمصادر.')}</div>${obNav(L('Continue', 'متابعة'))}</div>`;
    if (ob.step === 1) return `<div class="card"><div class="field"><label for="ob-folder">${L('Folder', 'المجلد')}</label><input id="ob-folder" type="text" value="${n.folder}" dir="ltr" style="text-align:start"></div>
      <div class="lab small" style="font-weight:500;margin-block-end:8px">${L('Stack', 'التقنيات')}</div>
      ${n.stacks.map((s) => `<label class="opt ${ob.stack === s.id ? 'on' : ''}"><input type="radio" name="stack" data-act="obset" data-arg="stack|${s.id}" ${ob.stack === s.id ? 'checked' : ''}><span class="grow"><b style="font-weight:500">${esc(tt(s.t))}</b>${s.rec ? ` <span class="chip t-accent" style="min-block-size:20px">${L('Recommended', 'موصى به')}</span><br><span class="muted small">${L('Your agent proposes a stack as the first decision; you approve it like any other.', 'يقترح وكيلك التقنيات كأول قرار؛ وتوافق عليه كأي قرار آخر.')}</span>` : ''}</span></label>`).join('')}${obNav(L('Continue', 'متابعة'))}</div>`;
    if (ob.step === 2) return `<div class="card"><p style="margin-block-end:12px">${L('Which agent should work on Nawa? You can change this any time.', 'أي وكيل يعمل على نوى؟ يمكنك تغيير ذلك في أي وقت.')}</p>
      <label class="opt ${ob.agent === 'codex' ? 'on' : ''}"><input type="radio" name="agent" data-act="obset" data-arg="agent|codex" ${ob.agent === 'codex' ? 'checked' : ''}>${whoAv('codex')}<span class="grow"><b style="font-weight:500">Codex</b> ${tchip('done', '✓', L('Ready', 'جاهز'))}<br><span class="muted small">${esc(tt(Y.machine.codex.signedIn))}</span></span></label>
      <label class="opt ${ob.agent === 'claude' ? 'on' : ''}"><input type="radio" name="agent" data-act="obset" data-arg="agent|claude" ${ob.agent === 'claude' ? 'checked' : ''}>${whoAv('claude')}<span class="grow"><b style="font-weight:500">Claude Code</b> ${tchip('wait', '◇', L('Experimental', 'تجريبي'))}<br><span class="muted small">${esc(tt(Y.machine.claude.signedIn))}</span></span></label>
      <div class="trust" style="margin-block-start:12px">${icon('key', 'sm')}<span>${L('Your subscription, never an API key.', 'اشتراكك، وليس مفتاح API أبدًا.')}</span></div>${obNav(L('Continue', 'متابعة'))}</div>`;
    return `<div class="card"><p style="margin-block-end:10px">${L('This is what will be created:', 'هذا ما سيتم إنشاؤه:')}</p>
      ${[['~/Projects/nawa/', L('new folder, Git initialised on main', 'مجلد جديد، مع Git على main')], ['.yallaflow/', L('YallaFlow workspace', 'مساحة عمل YallaFlow')], ['AGENTS.md', L('created with a managed block', 'يُنشأ مع كتلة مُدارة')], ['SRC-0001', L('your idea, kept as the first source', 'فكرتك، محفوظة كأول مصدر')]].map(([p, d]) => `<div class="filechg">${icon(p.endsWith('/') ? 'folder' : 'file', 'sm')}<span>${mono(p)} <span class="muted small">— ${d}</span></span>${tchip('new', '＋', L('new', 'جديد'))}</div>`).join('')}
      ${ob.busy ? `<div style="margin-block-start:14px;display:grid;gap:8px"><div class="skel" style="inline-size:70%"></div><div class="skel" style="inline-size:45%"></div></div>` : ''}
      ${obNav(L('Create Nawa', 'أنشئ نوى'), { act: 'obcreate' })}</div>`;
  }
  function obExisting() {
    const ob = ui.ob; const e = Y.onboarding.existing;
    if (ob.step === 0) return `<div class="card">${ob.monitor ? `<div class="trust" style="margin-block-end:12px">${icon('eye', 'sm')}<span>${L('Monitor only: YallaFlow will read this project and never write to it.', 'متابعة فقط: سيقرأ YallaFlow هذا المشروع ولن يكتب فيه أبدًا.')}</span></div>` : ''}
      <div class="field"><label for="ob-ex">${L('Folder', 'المجلد')}</label><div class="row"><input id="ob-ex" class="input" type="text" value="${e.folder}" dir="ltr" style="text-align:start"><button class="btn" data-act="obscan">${ob.busy ? '<span class="spin" aria-hidden="true"></span>' : icon('search', 'sm')}${L('Look at this folder', 'افحص هذا المجلد')}</button></div></div>
      ${ob.busy ? `<div style="display:grid;gap:8px"><div class="skel" style="inline-size:60%"></div><div class="skel" style="inline-size:80%"></div></div>` : ob.scanned ? `<div class="card" style="background:var(--c-surface-2)">${kicker('done', 'check', L('A read-only look — nothing was changed', 'نظرة للقراءة فقط — لم يتغير شيء'))}<p class="small">${e.files} ${L('files', 'ملف')} · ${L('Existing project', 'مشروع قائم')}</p><div class="row wrap" style="margin-block-start:8px">${e.detected.map((d) => `<span class="chip" dir="ltr">${esc(d)}</span>`).join('')}</div></div>` : ''}
      ${obNav(L('Continue', 'متابعة'), { disabled: !ob.scanned, reason: ob.scanned ? '' : L('Look at the folder first', 'افحص المجلد أولًا') })}</div>`;
    if (ob.step === 1) return `<div class="card"><p style="margin-block-end:6px">${L('Setting up YallaFlow changes only these files. Your code is not touched.', 'تجهيز YallaFlow يغيّر هذه الملفات فقط. لا يُمس الكود الخاص بك.')}</p>
      ${e.changes.map((c) => `<div class="filechg">${icon(c.path.endsWith('/') ? 'folder' : 'file', 'sm')}<span>${mono(c.path)} <span class="muted small">— ${esc(tt(c.t))}</span></span>${c.path === 'CLAUDE.md' ? tchip('you', '~', L('changed', 'تعديل')) : tchip('new', '＋', L('new', 'جديد'))}</div>`).join('')}
      <label class="tick" style="margin-block-start:14px"><input type="checkbox" data-act="obtick" ${ob.tick ? 'checked' : ''}><span>${L('I reviewed the files above and want YallaFlow to add or change them.', 'راجعت الملفات أعلاه وأريد أن يضيفها YallaFlow أو يعدّلها.')}</span></label>
      ${obNav(L('Set up and start understanding', 'جهّز وابدأ الفهم'), { disabled: !ob.tick, reason: ob.tick ? '' : L('Tick the box to continue', 'ضع علامة في المربع للمتابعة') })}</div>`;
    if (ob.step === 2) return `<div class="card">${msgAgent(L('I’m reading the repository to draft what I understand: purpose, architecture, data, rules, integrations and risks. I only read; I change nothing.', 'أقرأ المستودع لأكتب مسودة بما فهمته: الهدف والمعمارية والبيانات والقواعد والتكاملات والمخاطر. أقرأ فقط ولا أغيّر شيئًا.'), '', 'codex')}
      <div class="row" style="margin-block:14px 6px;gap:12px"><div class="meter grow" role="img" aria-label="1,420 / 1,840"><i style="inline-size:77%"></i></div><span class="small" dir="ltr">1,420 / 1,840</span></div>
      ${receipt([{ kind: 'read', text: 'composer.json' }, { kind: 'read', text: 'routes/web.php' }, { kind: 'read', text: 'app/Models/Order.php' }, { kind: 'read', text: 'docs/checkout-flow.pdf (SRC-0002)' }, { kind: 'read', text: 'resources/js/cart/*.vue', live: true }], true, true)}
      ${obNav(L('See the draft', 'اعرض المسودة'))}</div>`;
    const d = e.draft; const ok = ui.note.trim() && ui.tick && ob.t2;
    return `<div class="card tone-you">${kicker('you', 'hand', L('Your review · project-understanding draft', 'مراجعتك · مسودة فهم المشروع'))}
      <h3 class="card-title">${L('Souq Basket: what Codex understood', 'Souq Basket: ما فهمه Codex')}</h3>
      <div class="row wrap" style="margin-block:10px">${tchip('done', '✓', `${d.facts} ${L('facts', 'حقيقة')}`)}${tchip('you', '?', `${d.unresolved} ${L('unresolved', 'غير محسومة')}`)}${tchip('wait', '○', L('2 areas not inspected', 'منطقتان لم تُفحصا'))}</div>
      ${[[L('Purpose', 'الهدف'), L('Online grocery storefront with same-day delivery slots in Riyadh and Jeddah.', 'متجر بقالة إلكتروني مع مواعيد توصيل في نفس اليوم في الرياض وجدة.'), 'confirmed'], [L('Architecture', 'المعمارية'), L('Laravel 10 with a Vue 2 storefront; checkout logic in app/Services/Checkout.', 'Laravel 10 مع واجهة Vue 2؛ منطق الدفع في app/Services/Checkout.'), 'confirmed'], [L('Business rule', 'قاعدة عمل'), L('A delivery slot holds stock for 15 minutes during checkout.', 'موعد التوصيل يحجز المخزون 15 دقيقة أثناء الدفع.'), 'inferred'], [L('Integration', 'تكامل'), L('Payment SDK under vendor-custom/ — not inspected.', 'مكتبة الدفع في vendor-custom/ — لم تُفحص.'), 'unresolved']].map(([a, t, c]) => `<div class="fact"><span class="eyebrow">${a}</span><br>${t}<div class="meta">${freshChip({ conf: c, fresh: c === 'unresolved' ? 'unknown' : 'fresh' })}</div></div>`).join('')}
      <p class="small muted" style="margin-block:10px">${esc(tt(d.notInspected))} · <button class="link" data-act="toast" data-arg="${esc(L('The full draft opens with every fact, its evidence and coverage.', 'تُفتح المسودة الكاملة بكل حقيقة ودليلها ونطاق الفحص.'))}">${L('Read all 34 facts', 'اقرأ الحقائق الـ34 كلها')}</button></p>
      <div class="decision">
        <div class="field" style="margin:0"><label for="note-ob">${L('Your note', 'ملاحظتك')} <span class="muted">(${L('required', 'إلزامية')})</span></label><textarea id="note-ob" data-bind="note" placeholder="${esc(L('e.g. Approved. The 15-minute hold is correct; we will look at the payment SDK later.', 'مثال: موافق. الحجز لمدة 15 دقيقة صحيح؛ سننظر في مكتبة الدفع لاحقًا.'))}">${esc(ui.note)}</textarea></div>
        <label class="tick"><input type="checkbox" data-bind="tick" ${ui.tick ? 'checked' : ''}><span>${L('I reviewed this understanding and this is my decision.', 'راجعت هذا الفهم وهذا قراري.')}</span></label>
        <label class="tick"><input type="checkbox" data-bind="t2" ${ob.t2 ? 'checked' : ''}><span>${L('I know 2 areas were not inspected and 3 facts are unresolved.', 'أعلم أن منطقتين لم تُفحصا وأن 3 حقائق غير محسومة.')}</span></label>
        <div class="row wrap"><button class="btn go" data-act="obapprove" aria-disabled="${!ok}" aria-describedby="why-ob">${L('Approve understanding', 'وافق على الفهم')}</button><button class="btn" data-act="obchanges">${L('Request changes', 'اطلب تعديلات')}</button><span id="why-ob" class="reason ${ok ? 'ok' : ''}" data-reason>${ok ? L('Ready to record', 'جاهز للتسجيل') : L('Write a note and tick both boxes.', 'اكتب ملاحظة وضع علامة في المربعين.')}</span></div>
        <div class="trust">${icon('lock', 'sm')}<span>${L('Approving makes these facts the project memory. Only you can do this — never the agent.', 'الموافقة تجعل هذه الحقائق ذاكرة المشروع. أنت وحدك من يفعل ذلك — وليس الوكيل أبدًا.')}</span></div>
      </div></div>`;
  }

  /* ---------------------------------------------------------------- SETTINGS */
  function scrSettings() {
    const s = ui.settings;
    const sw = (k, label, sub) => `<div class="set-row"><div class="tx"><b>${label}</b><span>${sub}</span></div><button class="switch" role="switch" aria-checked="${!!s[k]}" data-act="setting" data-arg="${k}" aria-label="${esc(label)}"></button></div>`;
    return `<div class="center-inner">
      <div class="space-h"><div class="grow"><h1 class="disp">${L('Settings', 'الإعدادات')}</h1><p class="lead">${L('Project settings live in the project. Machine settings apply to every project on this computer.', 'إعدادات المشروع تخصه. إعدادات الجهاز تنطبق على كل المشاريع في هذا الحاسوب.')}</p></div></div>
      <div class="sec-h" style="margin-block-start:0"><h2>${L('For Mizan', 'لمشروع ميزان')}</h2></div>
      <div class="card">
        <div class="set-row"><div class="tx"><b>${L('Agent for this project', 'وكيل هذا المشروع')}</b><span>${L('Saved in .yallaflow/local (not shared with the team).', 'يُحفظ في ‎.yallaflow/local (لا يُشارك مع الفريق).')}</span></div>
          <div class="seg" role="group" aria-label="${L('Agent', 'الوكيل')}"><button data-act="projagent" data-arg="codex" aria-pressed="${ui.projAgent === 'codex'}">Codex</button><button data-act="projagent" data-arg="claude" aria-pressed="${ui.projAgent === 'claude'}">Claude Code</button></div></div>
        ${sw('approvalWait', L('Ask before commands', 'استأذن قبل الأوامر'), L('The agent asks before running commands that change the machine or the database.', 'يستأذن الوكيل قبل تشغيل أوامر تغيّر الجهاز أو قاعدة البيانات.'))}
        ${sw('team', L('Team mode', 'وضع الفريق'), L('Project memory and work are shared through Git; personal state stays local.', 'ذاكرة المشروع والعمل تُشارك عبر Git؛ والحالة الشخصية تبقى محلية.'))}
        <div class="set-row"><div class="tx"><b>${L('Project mode', 'وضع المشروع')}</b><span>${L('Manage: the console can record decisions and run work. Monitor: read only.', 'إدارة: يمكن للواجهة تسجيل القرارات وتشغيل العمل. متابعة: قراءة فقط.')}</span></div><span class="chip t-done">✓ ${L('Manage', 'إدارة')}</span></div>
      </div>
      <div class="sec-h"><h2>${L('This machine', 'هذا الجهاز')}</h2></div>
      <div class="card">${machineRows()}<div class="row wrap" style="margin-block-start:10px">${Y.machine.tools.map((t) => `<span class="chip t-done" dir="ltr">✓ ${esc(t.n)}</span>`).join('')}</div></div>
      <div class="sec-h"><h2>${L('Appearance', 'المظهر')}</h2></div>
      <div class="card">
        <div class="set-row"><div class="tx"><b>${L('Language', 'اللغة')}</b><span>${L('Arabic is right-to-left; IDs, paths and commands stay left-to-right.', 'العربية من اليمين لليسار؛ المعرّفات والمسارات والأوامر تبقى من اليسار لليمين.')}</span></div><div class="seg" role="group" aria-label="${L('Language', 'اللغة')}"><button data-act="lang" data-arg="ar" aria-pressed="${C.lang === 'ar'}">العربية</button><button data-act="lang" data-arg="en" aria-pressed="${C.lang === 'en'}">English</button></div></div>
        <div class="set-row"><div class="tx"><b>${L('Theme', 'السمة')}</b><span>${L('Warm paper or deep ink.', 'ورق دافئ أو حبر داكن.')}</span></div><div class="seg" role="group" aria-label="${L('Theme', 'السمة')}"><button data-act="settheme" data-arg="light" aria-pressed="${C.theme === 'light'}">${icon('sun', 'sm')}${L('Light', 'فاتح')}</button><button data-act="settheme" data-arg="dark" aria-pressed="${C.theme === 'dark'}">${icon('moon', 'sm')}${L('Dark', 'داكن')}</button></div></div>
      </div>
      <div class="sec-h"><h2>${L('Guidance', 'الإرشاد')}</h2></div>
      <div class="card">
        ${sw('guided', L('Guided suggestions', 'اقتراحات موجّهة'), L('Next-best-action cards and suggestion chips. Decisions and failures are always shown either way.', 'بطاقات أفضل خطوة تالية واقتراحات سريعة. القرارات والإخفاقات تظهر دائمًا في الحالتين.'))}
        ${sw('ctxDefault', L('Show the context panel', 'أظهر لوحة السياق'), L('What the agent knows, beside every space. Hide it for more room.', 'ما يعرفه الوكيل، بجانب كل مساحة. أخفها لمساحة أكبر.'))}
        ${sw('saveChat', L('Save agent conversations on this machine', 'احفظ محادثات الوكلاء على هذا الجهاز'), L('Turning this off deletes nothing.', 'إيقاف هذا لا يحذف شيئًا.'))}
        <div class="set-row"><div class="tx"><b>${L('Keyboard', 'لوحة المفاتيح')}</b><span>${mono('/')} ${L('commands', 'الأوامر')} · ${mono('@')} ${L('work items', 'المهام')} · ${mono('g t')} ${L('thread', 'المحادثة')} · ${mono('g b')} ${L('board', 'اللوحة')}</span></div></div>
      </div></div>`;
  }

  /* ================================================================== CONTEXT RAIL */
  function ctxRail() {
    const s = C.screen; const cp = curProject();
    const head = (t) => `<div class="ctx-head"><h2>${icon('sparkle', 'sm')}${t}</h2><button class="btn ghost sm icon" data-act="ctx" aria-label="${L('Hide the context panel', 'أخفِ لوحة السياق')}">${icon('x', 'sm')}</button></div>`;
    const factMini = (fid) => { const f = Y.memory.areas.flatMap((a) => a.facts).find((x) => x.id === fid); return f ? `<div class="fact">${id(f.id)} ${esc(tt(f.text))}<div class="meta">${freshChip(f)}</div></div>` : ''; };
    const svcSec = `<div class="ctx-sec"><h3>${icon('services', 'sm')}${L('Services', 'الخدمات')}<button class="link xs act" data-act="go" data-arg="services">${L('Open', 'افتح')}</button></h3>${Y.services.map(svcMini).join('')}</div>`;
    if (s === 'home') {
      return head(L('Across your projects', 'في كل مشاريعك')) + `
        <div class="ctx-sec"><h3>${icon('agents', 'sm')}${L('Running now', 'يعمل الآن')}</h3>
          ${isFirst() ? `<p class="small muted">${L('Nothing yet. Agents start only when you ask them to.', 'لا شيء بعد. لا يبدأ الوكلاء إلا عندما تطلب.')}</p>` : `<div class="svc-mini">${icon('agents', 'sm')}<span>Codex · ${id('PF-0241')} · Mizan</span><span class="st">${tchip('active', '●', L('Working', 'يعمل'))}</span></div><div class="svc-mini">${icon('branch', 'sm')}<span>${id('lane-4')} · Mizan</span><span class="st">${tchip('active', '●', L('Working', 'يعمل'))}</span></div><div class="svc-mini">${icon('services', 'sm')}<span>${L('4 services', '4 خدمات')} · Mizan</span><span class="st">${tchip('fail', '✕', '1')}</span></div>`}</div>
        <div class="ctx-sec"><h3>${icon('key', 'sm')}${L('This machine', 'هذا الجهاز')}</h3>${machineRows()}</div>
        <div class="ctx-sec"><h3>${icon('compass', 'sm')}${L('Tip', 'نصيحة')}</h3><p class="small muted">${L('Type “/” in any composer for commands, or “@” to point at a work item.', 'اكتب «/» في أي مربع كتابة للأوامر، أو «@» للإشارة إلى مهمة.')}</p></div>`;
    }
    if (s === 'onboarding') {
      return head(L('What will happen', 'ما الذي سيحدث')) + `
        <div class="ctx-sec"><h3>${icon('check', 'sm')}${L('YallaFlow will', 'سيقوم YallaFlow بـ')}</h3><ul class="small" style="display:grid;gap:8px"><li>✓ ${L('Add a', 'إضافة مساحة')} ${mono('.yallaflow/')} ${L('workspace and agent instructions', 'وتعليمات الوكيل')}</li><li>✓ ${L('Let your agent read the code to draft an understanding', 'السماح لوكيلك بقراءة الكود لكتابة مسودة فهم')}</li><li>✓ ${L('Wait for your approval before using it as memory', 'انتظار موافقتك قبل اعتمادها كذاكرة')}</li></ul></div>
        <div class="ctx-sec"><h3>${icon('lock', 'sm')}${L('YallaFlow will never', 'لن يقوم YallaFlow أبدًا بـ')}</h3><ul class="small" style="display:grid;gap:8px"><li>✕ ${L('Change your application code during setup', 'تغيير كود تطبيقك أثناء التجهيز')}</li><li>✕ ${L('Read', 'قراءة قيم')} ${mono('.env')} ${L('values or store secrets', 'أو حفظ الأسرار')}</li><li>✕ ${L('Commit, push or merge on its own', 'الحفظ أو الدفع أو الدمج من تلقاء نفسه')}</li></ul></div>`;
    }
    if (s === 'settings') {
      return head(L('About', 'حول')) + `<div class="ctx-sec"><dl class="kv"><dt>YallaFlow</dt><dd dir="ltr">1.6 preview</dd><dt>${L('Console', 'الواجهة')}</dt><dd dir="ltr">127.0.0.1</dd><dt>${L('Identity', 'الهوية')}</dt><dd>${L('local user, not verified', 'مستخدم محلي، غير موثّق')}</dd></dl></div>
        <div class="ctx-sec"><div class="trust">${icon('lock', 'sm')}<span>${L('Settings never weaken trust rules: gate decisions always need your note and tick.', 'الإعدادات لا تُضعف قواعد الثقة أبدًا: قرارات البوابات تحتاج دائمًا ملاحظتك وعلامتك.')}</span></div></div>`;
    }
    if (cp === 'nawa') {
      return head(L('What your agent knows', 'ما يعرفه وكيلك')) + `
        <div class="ctx-sec"><h3>${L('Project understanding', 'فهم المشروع')}</h3><p class="small">${tchip('new', '＋', L('Grows from your decisions', 'ينمو من قراراتك'))}</p><p class="small muted" style="margin-block-start:8px">${L('New project: nothing to scan. Facts appear here as you approve specifications and plans.', 'مشروع جديد: لا شيء لفحصه. تظهر الحقائق هنا كلما وافقت على مواصفات وخطط.')}</p></div>
        <div class="ctx-sec"><h3>${L('Readiness', 'الجاهزية')}</h3>
          <div class="check"><span class="ck ok" aria-hidden="true">✓</span>${L('Project created · Git on main', 'تم إنشاء المشروع · Git على main')}</div>
          <div class="check"><span class="ck ok" aria-hidden="true">✓</span>${L('Codex connected', 'Codex متصل')}</div>
          <div class="check"><span class="ck todo" aria-hidden="true">3</span>${L('First work item', 'أول مهمة')}</div>
          <div class="check"><span class="ck todo" aria-hidden="true">4</span>${L('Services — after there is code', 'الخدمات — بعد وجود كود')}</div></div>
        <div class="ctx-sec"><h3>${L('Sources', 'المصادر')}</h3><div class="fact">${id('SRC-0001')} ${L('Your idea (text)', 'فكرتك (نص)')}</div></div>`;
    }
    if (cp && cp !== 'mizan') {
      const p = proj(cp);
      return head(L('What your agent knows', 'ما يعرفه وكيلك')) + `<div class="ctx-sec"><dl class="kv"><dt>${L('Folder', 'المجلد')}</dt><dd>${mono(p.path)}</dd><dt>${L('Branch', 'الفرع')}</dt><dd>${mono(p.branch)}</dd><dt>${L('Facts', 'الحقائق')}</dt><dd>${p.memory.facts}</dd><dt>${L('Need care', 'تحتاج عناية')}</dt><dd>${p.memory.care}</dd></dl></div>`;
    }
    // Mizan spaces
    const it = s === 'item' ? item(C.state === 'approval' ? 'PF-0238' : ui.itemId || 'PF-0241') : item('PF-0241');
    const understanding = `<div class="ctx-sec"><h3>${L('Project understanding', 'فهم المشروع')}<button class="link xs act" data-act="go" data-arg="memory">${L('Memory', 'الذاكرة')}</button></h3><div class="row wrap">${tchip('done', '✓', L('Established', 'مُعتمد'))}<span class="small muted">86 ${L('facts', 'حقيقة')} · 4 ${L('need care', 'تحتاج عناية')}</span></div></div>`;
    if (s === 'workspace' || s === 'board') {
      return head(L('What your agent knows', 'ما يعرفه وكيلك')) + understanding + `
        <div class="ctx-sec"><h3>${L('Readiness', 'الجاهزية')}</h3>
          <div class="check"><span class="ck ok" aria-hidden="true">✓</span>${L('Understanding approved', 'تمت الموافقة على الفهم')}</div>
          <div class="check"><span class="ck ok" aria-hidden="true">✓</span>${L('Codex connected · your subscription', 'Codex متصل · باشتراكك')}</div>
          <div class="check"><span class="ck ok" aria-hidden="true">✓</span>${L('Team mode · on main', 'وضع الفريق · على main')}</div>
          <div class="check"><span class="ck ${ui.svcApproved ? 'ok' : 'warn'}" aria-hidden="true">${ui.svcApproved ? '✓' : '!'}</span>${ui.svcApproved ? L('All services running', 'كل الخدمات تعمل') : L('Redis needs approval', 'Redis يحتاج موافقة')}</div></div>
        <div class="ctx-sec"><h3>${L('In focus', 'قيد التركيز')} · ${id(it.id)}</h3><p class="small" style="margin-block-end:10px">${esc(tt(it.title))}</p>${vjourney(it)}</div>
        <div class="ctx-sec"><h3>${L('Memory in use', 'ذاكرة مستخدمة')}</h3>${Y.detail.memoryUsed.map(factMini).join('')}</div>${svcSec}`;
    }
    if (s === 'item' || s === 'chat') {
      const mem = it.id === 'PF-0238' ? ['CTX-0052', 'CTX-0012', 'CTX-0047'] : Y.detail.memoryUsed;
      return head(L('What your agent knows', 'ما يعرفه وكيلك')) + `
        <div class="ctx-sec"><h3>${L('Journey', 'الرحلة')} · ${id(it.id)}</h3>${vjourney(it.id === 'PF-0238' && ui.approved238 ? { ...it, station: 1, state: 'active' } : it)}</div>
        ${s === 'chat' ? `<div class="ctx-sec"><h3>${L('Session', 'الجلسة')}</h3><dl class="kv"><dt>${L('Agent', 'الوكيل')}</dt><dd>Codex ${mono('0.61.0')}</dd><dt>${L('Login', 'الدخول')}</dt><dd>${L('ChatGPT subscription', 'اشتراك ChatGPT')}</dd><dt>${L('Mode', 'الوضع')}</dt><dd>${L('Asks before commands', 'يستأذن قبل الأوامر')}</dd><dt>${L('Plan', 'الخطة')}</dt><dd>3 / 5</dd></dl></div>` : ''}
        <div class="ctx-sec"><h3>${L('Memory in use', 'ذاكرة مستخدمة')}</h3>${mem.map(factMini).join('')}</div>
        <div class="ctx-sec"><h3>${L('Sources', 'المصادر')}</h3>${(it.id === 'PF-0241' ? Y.detail.attachments : [{ name: 'fx-rates-note.pdf', id: 'SRC-0091' }]).map((a) => `<div class="svc-mini">${icon('file', 'sm')}${mono(a.name)}<span class="st">${id(a.id)}</span></div>`).join('')}</div>`;
    }
    if (s === 'agents' || s === 'queue') {
      return head(L('How agents run here', 'كيف يعمل الوكلاء هنا')) + `
        <div class="ctx-sec"><h3>${L('Rules', 'القواعد')}</h3><ul class="small" style="display:grid;gap:8px"><li>● ${L('One agent session per checkout at a time.', 'جلسة وكيل واحدة لكل نسخة عمل في الوقت نفسه.')}</li><li>● ${L('A parallel workspace is a Git worktree beside the project.', 'مساحة العمل الموازية هي worktree من Git بجانب المشروع.')}</li><li>● ${L('Up to 4 parallel workspaces.', 'حتى 4 مساحات عمل موازية.')}</li><li>● ${L('Interrupted work resumes from its recorded handoff.', 'العمل المتوقف يُستأنف من تسليمه المسجّل.')}</li></ul></div>
        <div class="ctx-sec"><h3>${icon('key', 'sm')}${L('Billing', 'الفوترة')}</h3><p class="small muted">${L('Your ChatGPT and Claude subscriptions. Never API keys.', 'اشتراكاتك في ChatGPT و Claude. وليس مفاتيح API أبدًا.')}</p></div>${svcSec}`;
    }
    if (s === 'memory') {
      return head(L('Freshness', 'الحداثة')) + `
        <div class="ctx-sec"><h3>${L('How to read a fact', 'كيف تقرأ الحقيقة')}</h3><div style="display:grid;gap:8px" class="small"><div>${tchip('done', '✓', L('Confirmed', 'مؤكدة'))} ${L('evidence in the code', 'دليل في الكود')}</div><div>${tchip('wait', '≈', L('Inferred', 'مستنتجة'))} ${L('reasoned, not proven', 'استنتاج غير مثبت')}</div><div>${tchip('fail', '⚠', L('Disputed', 'متنازع عليها'))} ${L('conflicting evidence', 'أدلة متعارضة')}</div><div>${tchip('you', '?', L('Unresolved', 'غير محسومة'))} ${L('needs someone to settle it', 'تحتاج من يحسمها')}</div><div><span class="fresh stale">◷ ${L('May be stale', 'قد تكون قديمة')}</span> — ${L('a supporting file changed; not necessarily wrong', 'تغيّر ملف داعم؛ ليست خاطئة بالضرورة')}</div></div></div>
        <div class="ctx-sec"><h3>${L('Coverage', 'نطاق الفحص')}</h3><p class="small">${esc(tt(Y.memory.understanding.coverage))}</p></div>
        <div class="ctx-sec"><div class="trust">${icon('lock', 'sm')}<span>${L('Secret values are never stored — only where a setting is read from.', 'لا تُحفظ قيم الأسرار أبدًا — فقط مكان قراءة الإعداد.')}</span></div></div>`;
    }
    if (s === 'services') {
      return head(L('Runtime', 'التشغيل')) + `
        <div class="ctx-sec"><h3>${L('Shared infrastructure', 'بنية مشتركة')}</h3><div class="fact">MySQL 8 · ${mono(':3306')}<br><span class="small muted">${L('Used by Mizan and Rihla. Stopping it needs a tick that names both.', 'يستخدمها ميزان و Rihla. إيقافها يتطلب علامة تذكر الاثنين.')}</span></div></div>
        <div class="ctx-sec"><h3>${L('Ports', 'المنافذ')}</h3>${[8000, 5173, 6379, 3306].map((p) => `<div class="svc-mini">${mono(':' + p)}<span class="st small muted">${p === 6379 && !ui.svcApproved && C.state !== 'services' ? L('free', 'متاح') : L('in use', 'مستخدم')}</span></div>`).join('')}</div>
        <div class="ctx-sec"><div class="trust">${icon('lock', 'sm')}<span>${L('Services run only after you approve their exact command. A changed command needs approval again. .env is never read.', 'لا تعمل الخدمات إلا بعد موافقتك على أمرها بالضبط. أي أمر متغير يحتاج موافقة جديدة. لا يُقرأ ‎.env أبدًا.')}</span></div></div>`;
    }
    if (s === 'verify') {
      return head(L('What “verified” means', 'ما معنى «تم التحقق»')) + `
        <div class="ctx-sec"><h3>${L('Three questions', 'ثلاثة أسئلة')}</h3><ol class="small" style="display:grid;gap:8px"><li><b>1.</b> ${L('Do the recorded checks pass?', 'هل تنجح الفحوص المسجلة؟')} ${id('V-###')}</li><li><b>2.</b> ${L('Is the code acceptable? (review)', 'هل الكود مقبول؟ (المراجعة)')}</li><li><b>3.</b> ${L('Does it match what you approved?', 'هل يطابق ما وافقت عليه؟')} ${id('AC-###')}</li></ol></div>
        <div class="ctx-sec"><h3>${L('Memory in use', 'ذاكرة مستخدمة')}</h3>${factMini('CTX-0066')}${factMini('CTX-0052')}</div>`;
    }
    if (s === 'merge') {
      return head(L('Before you merge', 'قبل أن تدمج')) + `
        <div class="ctx-sec"><div class="trust">${icon('lock', 'sm')}<span>${L('The console never merges on its own. You confirm every merge, and nothing is pushed.', 'لا تدمج الواجهة من تلقاء نفسها أبدًا. أنت تؤكد كل دمج، ولا يُدفع شيء.')}</span></div></div>
        <div class="ctx-sec"><h3>${L('Workspaces', 'مساحات العمل')}</h3>${Y.lanes.map((l) => `<div class="svc-mini">${icon('branch', 'sm')}${mono(l.id)}<span class="st">${l.state === 'ready' ? tchip('done', '✓', L('Ready', 'جاهزة')) : l.state === 'conflict' ? tchip('fail', '✕', L('Conflict', 'تعارض')) : tchip('active', '●', L('Working', 'يعمل'))}</span></div>`).join('')}</div>`;
    }
    return head(L('Context', 'السياق')) + understanding;
  }

  /* ================================================================== DIALOGS */
  function dialog() {
    const d = ui.dialog; if (!d) return '';
    const [kind, arg] = d.split('|');
    const close = `<button class="btn ghost sm icon" data-act="close" aria-label="${L('Close', 'إغلاق')}" style="margin-inline-start:auto">${icon('x', 'sm')}</button>`;
    let inner = '';
    if (kind === 'gate') {
      inner = `<div class="dialog lg" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
        <div class="dh"><div class="grow"><div class="eyebrow">${L('Decision · specification gate', 'قرار · بوابة المواصفات')}</div><h2 id="dlg-t" class="disp">${id('PF-0238')} ${esc(tt(item('PF-0238').title))}</h2></div>${close}</div>
        <div class="decide-grid"><div class="read">${spec238.sections.map((s) => `<div class="spec-sec"><h4>${esc(tt(s.h))}</h4>${s.p ? `<p>${esc(tt(s.p))}</p>` : `<ul>${s.list.map((x) => `<li>${esc(tt(x))}</li>`).join('')}</ul>`}</div>`).join('')}
          <div class="spec-sec"><h4>${L('Requirements', 'المتطلبات')}</h4><ul>${spec238.reqs.map((r) => `<li>${id(r.id)} ${esc(tt(r.t))}</li>`).join('')}</ul></div></div>
        <div class="form"><p class="small muted" style="margin-block-end:10px">${L('Latest verification: none yet (no code). Open questions: 0.', 'آخر تحقق: لا يوجد بعد (لا كود). أسئلة مفتوحة: 0.')}</p>${decisionForm('dlg')}</div></div></div>`;
    } else if (kind === 'create') {
      const pre = arg != null && arg !== '' ? [{ en: 'Booking: a client picks a free slot', ar: 'الحجز: يختار العميل موعدًا متاحًا' }, { en: 'The barber’s day view', ar: 'جدول يوم الحلاق' }, { en: 'WhatsApp reminders the day before', ar: 'تذكيرات واتساب قبل يوم' }][+arg] : null;
      inner = `<form class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" data-act-form="create">
        <div class="dh"><div class="grow"><div class="eyebrow">${esc((proj(curProject()) || Y.projects[0]).name)}</div><h2 id="dlg-t" class="disp">${L('New work', 'عمل جديد')}</h2></div>${close}</div>
        <div class="db"><div class="field"><label for="cw-t">${L('What should change?', 'ما الذي يجب أن يتغير؟')}</label><input id="cw-t" type="text" value="${pre ? esc(tt(pre)) : ''}" placeholder="${esc(L('e.g. Customers can pay an invoice in two instalments', 'مثال: يمكن للعملاء دفع الفاتورة على قسطين'))}" required></div>
          <div class="field"><label for="cw-d">${L('Details, in your words', 'التفاصيل بكلماتك')} <span class="muted">(${L('optional', 'اختياري')})</span></label><textarea id="cw-d" placeholder="${esc(L('Who needs it, what must stay true, anything you already know…', 'من يحتاجه، ما الذي يجب أن يبقى صحيحًا، وأي شيء تعرفه مسبقًا…'))}"></textarea></div>
          <div class="drop">${icon('clip', 'sm')} ${L('Attach screenshots or documents — kept as sources on the work item', 'أرفق صورًا أو مستندات — تُحفظ كمصادر في المهمة')}</div>
          <div class="trust" style="margin-block-start:12px">${icon('sparkle', 'sm')}<span>${L('Your agent proposes the type and size (small, large, exploratory) with its reason. You can change it.', 'يقترح وكيلك النوع والحجم (صغير، كبير، استكشافي) مع السبب. ويمكنك تغييره.')}</span></div></div>
        <div class="df"><button type="button" class="btn ghost" data-act="close">${L('Cancel', 'إلغاء')}</button><span class="sp"></span><button type="submit" class="btn go">${icon('plus', 'sm')}${L('Create work', 'أنشئ العمل')}</button></div></form>`;
    } else if (kind === 'merge') {
      inner = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
        <div class="dh"><div class="grow"><div class="eyebrow">${L('Confirm merge', 'تأكيد الدمج')}</div><h2 id="dlg-t" class="disp">${L('Merge', 'ادمج')} ${id('lane-2')} ${L('into', 'في')} ${mono('main')}?</h2></div>${close}</div>
        <div class="db"><p>${L('YallaFlow will commit the 5 ticked files on', 'سيحفظ YallaFlow الملفات الخمسة المحددة في')} ${mono('yf/lane-2-tenant-isolation')}, ${L('merge into main, and re-run the tests. Nothing is pushed.', 'ويدمجها في main، ثم يعيد تشغيل الاختبارات. لا يُدفع شيء.')}</p>
          <label class="tick" style="margin-block-start:14px"><input type="checkbox" data-bind="tick" ${ui.tick ? 'checked' : ''}><span>${L('I reviewed the files and checks and want to merge PF-0236 into main.', 'راجعت الملفات والفحوص وأريد دمج PF-0236 في main.')}</span></label></div>
        <div class="df"><button class="btn ghost" data-act="close">${L('Cancel', 'إلغاء')}</button><span class="sp"></span><span class="reason" data-reason id="why-m">${ui.tick ? '' : L('Tick to confirm', 'ضع علامة للتأكيد')}</span><button class="btn go" data-act="domerge" aria-disabled="${!ui.tick}" aria-describedby="why-m">${icon('merge', 'sm')}${L('Merge into main', 'ادمج في main')}</button></div></div>`;
    } else if (kind === 'sendback') {
      inner = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
        <div class="dh"><div class="grow"><div class="eyebrow">${L('Send back to its agent', 'أعدها إلى وكيلها')}</div><h2 id="dlg-t" class="disp">${id('lane-3')} → Claude Code</h2></div>${close}</div>
        <div class="db"><div class="field"><label for="sb-n">${L('What should the agent do?', 'ماذا يجب أن يفعل الوكيل؟')}</label><textarea id="sb-n">${esc(L('Rebase lane-3 on main. Keep the day clamp from PF-0237 and keep PF-0230’s startOfDay(). Re-run BillingCalendarTest and the full suite.', 'أعد بناء lane-3 على main. أبقِ حصر اليوم من PF-0237 واحتفظ بـ startOfDay() من PF-0230. أعد تشغيل BillingCalendarTest والمجموعة الكاملة.'))}</textarea></div>
          <p class="small muted">${L('The agent works in its own workspace; main is not touched until you merge.', 'يعمل الوكيل في مساحته الخاصة؛ لا يُمس main حتى تدمج.')}</p></div>
        <div class="df"><button class="btn ghost" data-act="close">${L('Cancel', 'إلغاء')}</button><span class="sp"></span><button class="btn go" data-act="dosendback">${icon('send', 'sm flip')}${L('Send back', 'أعدها')}</button></div></div>`;
    } else if (kind === 'svc-redis' || kind === 'svc-shared') {
      const shared = kind === 'svc-shared';
      const s = Y.services.find((x) => x.id === (shared ? 'mysql' : 'redis'));
      inner = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
        <div class="dh"><div class="grow"><div class="eyebrow">${shared ? L('Stop a shared service', 'إيقاف خدمة مشتركة') : L('Approve an exact command', 'الموافقة على أمر محدد')}</div><h2 id="dlg-t" class="disp">${esc(s.name)}</h2></div>${close}</div>
        <div class="db"><code class="cmd">${esc(s.cmd)}</code>
          <dl class="kv" style="margin-block:14px;grid-template-columns:auto 1fr"><dt>${L('Folder', 'المجلد')}</dt><dd style="text-align:start">${mono(shared ? '~/infra' : '~/work/mizan')}</dd><dt>${L('Port', 'المنفذ')}</dt><dd style="text-align:start" dir="ltr">${s.port}</dd><dt>${L('Bound to', 'مرتبطة بـ')}</dt><dd style="text-align:start">${mono(shared ? '~/infra/compose.yml' : 'docker-compose.yml')} ${L('(SHA-256)', '(SHA-256)')}</dd>${shared ? `<dt>${L('Also used by', 'تستخدمها أيضًا')}</dt><dd style="text-align:start">Mizan, Rihla</dd>` : `<dt>${L('Changed', 'التغيير')}</dt><dd style="text-align:start">${L('image redis:7 → redis:7.2', 'الصورة redis:7 ← redis:7.2')}</dd>`}</dl>
          <label class="tick"><input type="checkbox" data-bind="tick" ${ui.tick ? 'checked' : ''}><span>${shared ? L('I know stopping MySQL also affects Mizan and Rihla.', 'أعلم أن إيقاف MySQL يؤثر أيضًا على ميزان و Rihla.') : L('I reviewed the command and files above, and I trust this service.', 'راجعت الأمر والملفات أعلاه، وأثق بهذه الخدمة.')}</span></label></div>
        <div class="df"><button class="btn ghost" data-act="close">${L('Cancel', 'إلغاء')}</button><span class="sp"></span><span class="reason" data-reason id="why-s">${ui.tick ? '' : L('Tick to continue', 'ضع علامة للمتابعة')}</span><button class="btn ${shared ? 'danger' : 'go'}" data-act="${shared ? 'stopshared' : 'approvesvc'}" aria-disabled="${!ui.tick}" aria-describedby="why-s">${shared ? icon('stop', 'sm') + L('Stop MySQL', 'أوقف MySQL') : icon('play', 'sm flip') + L('Approve and start', 'وافق وشغّل')}</button></div></div>`;
    } else if (kind === 'addqueue') {
      const open = Y.items.filter((i) => ['new', 'queued', 'held'].includes(i.state) || i.id === 'PF-0244');
      inner = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh"><div class="grow"><div class="eyebrow">${id('Q-7')} · Codex</div><h2 id="dlg-t" class="disp">${L('Add work to the queue', 'أضف عملًا إلى الطابور')}</h2></div>${close}</div>
        <div class="db">${open.map((i) => `<label class="opt"><input type="checkbox" ${ui.queueOrder.includes(i.id) ? 'checked disabled' : ''}><span class="grow">${id(i.id)} ${esc(tt(i.title))}<br><span class="muted xs">${ui.queueOrder.includes(i.id) ? L('already queued', 'في الطابور بالفعل') : esc(tt(i.next))}</span></span>${chip(i.state)}</label>`).join('')}</div>
        <div class="df"><button class="btn ghost" data-act="close">${L('Cancel', 'إلغاء')}</button><span class="sp"></span><button class="btn go" data-act="doaddqueue">${L('Add to queue', 'أضف إلى الطابور')}</button></div></div>`;
    } else if (kind === 'dev') {
      const iid = C.state === 'approval' ? 'PF-0238' : ui.itemId || 'PF-0241';
      inner = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh"><div class="grow"><h2 id="dlg-t" class="disp">${L('Developer commands', 'أوامر المطوّر')}</h2></div>${close}</div>
        <div class="db stack">${[`yallaflow guide ${iid}`, `yallaflow work show ${iid}`, `yallaflow handoff ${iid}`].map((c) => `<div class="row"><code class="cmd grow">${c}</code><button class="btn sm icon" data-act="copy" data-arg="${c}" aria-label="${L('Copy', 'انسخ')}">${icon('copy', 'sm')}</button></div>`).join('')}</div></div>`;
    } else if (kind === 'search') {
      inner = `<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t"><div class="dh"><h2 id="dlg-t" class="sr">${L('Search', 'بحث')}</h2><label class="search grow" style="min-block-size:42px">${icon('search')}<input id="q" placeholder="${L('Search work, facts, files… or type / for commands', 'ابحث في العمل والحقائق والملفات… أو اكتب / للأوامر')}" style="inline-size:100%"></label>${close}</div>
        <div class="db"><div class="eyebrow" style="margin-block-end:6px">${L('Jump to', 'انتقل إلى')}</div>${[...SPACES, { id: 'settings', icon: 'settings', l: { en: 'Settings', ar: 'الإعدادات' } }].map((s) => `<button class="lrow" data-act="go" data-arg="${s.id}">${icon(s.icon, 'sm')}<span class="grow">${esc(tt(s.l))}</span>${icon('chev', 'sm flip')}</button>`).join('')}</div></div>`;
    }
    const anim = ui.anim; ui.anim = false;
    return `<div class="scrim ${anim ? 'anim' : ''}" data-act="scrim">${inner}</div>`;
  }

  /* ================================================================== RENDER */
  function screenBody() {
    switch (C.screen) {
      case 'home': return scrHome();
      case 'workspace': return scrWorkspace();
      case 'board': return scrBoard();
      case 'item': return scrItem();
      case 'chat': return scrChat();
      case 'agents': return scrAgents();
      case 'queue': return scrQueue();
      case 'memory': return scrMemory();
      case 'services': return scrServices();
      case 'verify': return scrVerify();
      case 'merge': return scrMerge();
      case 'onboarding': return scrOnboarding();
      case 'settings': return scrSettings();
      default: return scrHome();
    }
  }
  function mainHtml() {
    const html = screenBody();
    const i = html.indexOf('<div class="composer-wrap">');
    if (i < 0) return `<main id="main" class="center" tabindex="-1"><div class="scroller">${html}</div></main>`;
    return `<main id="main" class="center has-composer" tabindex="-1"><div class="scroller">${html.slice(0, i)}</div>${html.slice(i)}</main>`;
  }
  function resetTransient() {
    Object.assign(ui, { menu: null, sheet: null, ctx: null, note: '', tick: false, decision: 'approve', gateClosed: false, typing: null, logsOpen: null });
    ui.dialog = C.state === 'approval' && C.screen === 'item' ? 'gate' : null;
    ui.returnFocus = ui.dialog ? '[data-act="dialog"][data-arg="gate"]' : null; ui.hadOverlay = !!ui.dialog;
    if (C.screen === 'onboarding') { Object.assign(ui.ob, { flow: C.state === 'new' ? 'new' : C.state === 'existing' || C.state === 'souq' ? 'existing' : null, step: C.state === 'souq' ? 3 : 0, tick: false, scanned: false, busy: false, t2: false }); }
    if (C.screen === 'agents') ui.resumeOpen = true;
    if (C.screen === 'workspace' && C.state === 'active') ui.boardView = 'board';
  }
  function render(ctx) {
    C = ctx;
    const app = document.getElementById('app');
    const key = C.screen + '|' + C.state;
    const center = app.querySelector('.scroller');
    if (center) ui.scroll[ui.key] = center.scrollTop;
    if (key !== ui.key) { resetTransient(); }
    const sameKey = key === ui.key; ui.key = key;
    if (C.screen === 'board' && !ui.boardView) ui.boardView = 'board';
    document.title = `YallaFlow — ${L('Companion', 'الرفيق')}`;
    const vis = ctxVisible();
    const desk = window.matchMedia('(min-width: 1024px)').matches;
    app.innerHTML = `<div class="shell ${ui.rail ? 'rail-collapsed' : ''} ${vis ? (desk ? '' : 'ctx-open') : 'ctx-hidden'}" data-screen="${C.screen}">
      <a class="skip" href="#main">${L('Skip to content', 'انتقل إلى المحتوى')}</a>
      ${rail()}
      <div class="main">${topbar()}
        <div class="body">${mainHtml()}<aside class="context" aria-label="${L('Context', 'السياق')}">${ctxRail()}</aside></div>
        ${tabbar()}
      </div>
      ${sheet()}${dialog()}
    </div>`;
    const c2 = app.querySelector('.scroller');
    if (ui.toBottom || (!sameKey && C.screen === 'chat')) { c2.scrollTop = c2.scrollHeight; ui.toBottom = false; } else if (sameKey && ui.scroll[key]) c2.scrollTop = ui.scroll[key];
    if (ui.scrollTo) { const el = document.getElementById(ui.scrollTo); if (el) { el.scrollIntoView({ block: 'start' }); c2.scrollTop -= 150; } ui.scrollTo = null; }
    const overlay = !!(ui.dialog || ui.sheet);
    if (ui.hadOverlay && !overlay && sameKey && ui.returnFocus) { const el = app.querySelector(ui.returnFocus); if (el) el.focus({ preventScroll: true }); ui.returnFocus = null; ui.focusSel = null; }
    ui.hadOverlay = overlay;
    if (ui.focusSel) { const el = app.querySelector(ui.focusSel); if (el) el.focus({ preventScroll: !!ui.dialog }); ui.focusSel = null; }
    else if (ui.dialog && !sameKey) { const el = app.querySelector('.dialog textarea, .dialog input, .dialog button'); el && el.focus({ preventScroll: true }); }
  }
  const rerender = () => render(YFProto.ctx);

  /* ------------------------------------------------------------------ toasts */
  function toast(msg, ic = 'check') {
    const box = document.getElementById('toasts'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = `${icon(ic, 'sm')}<span>${msg}</span><button aria-label="${L('Dismiss', 'إغلاق')}">✕</button>`;
    el.querySelector('button').onclick = () => el.remove();
    box.appendChild(el); setTimeout(() => el.remove(), 5200);
  }
  const now = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  function agentReply(scope, text) {
    const t = text.toLowerCase();
    if (/pf-0238|spec|مواصف/.test(t)) return L('The specification of PF-0238 is ready, but I can’t approve it — only you can. The decision card is above, or open “Review and decide”.', 'مواصفات PF-0238 جاهزة، لكني لا أستطيع الموافقة عليها — أنت وحدك تستطيع. بطاقة القرار في الأعلى، أو افتح «راجع وقرّر».');
    if (/v-016|fix|أصلح|إصلاح/.test(t)) { ui.fixAsked = true; return L('On it. I’ll route the fix under PF-0244, start from the two failing tests, and re-run the full suite. It goes after PF-0241 step 3.', 'حاضر. سأتابع الإصلاح ضمن PF-0244، أبدأ من الاختبارين الفاشلين ثم أعيد تشغيل المجموعة كاملة. يأتي بعد الخطوة 3 من PF-0241.'); }
    if (/changed|تغيّر|تغير/.test(t)) return L('Today: PF-0240 passed verification, PF-0244 failed 2 tests, lane-2 finished and is ready to merge, and Claude Code stopped on PF-0239 at its usage limit.', 'اليوم: نجح التحقق في PF-0240، وفشل اختباران في PF-0244، وانتهت lane-2 وهي جاهزة للدمج، وتوقف Claude Code في PF-0239 عند حد الاستخدام.');
    if (scope === 'nawa') return L('Good first step. I’ll create it as a small feature and start by asking two questions about slot length and cancellations. Nothing is written until you approve the specification.', 'بداية جيدة. سأنشئها كميزة صغيرة وأبدأ بسؤالين عن مدة الموعد والإلغاء. لا يُكتب شيء قبل أن توافق على المواصفات.');
    if (scope === 'home') return L('YallaFlow keeps your agents honest: every change goes through a work item with five stations, you approve the decisions, and nothing is “done” without fresh evidence. Start by adding a project.', 'يُبقي YallaFlow وكلاءك منضبطين: كل تغيير يمر عبر مهمة بخمس محطات، وأنت توافق على القرارات، ولا شيء «مكتمل» دون دليل حديث. ابدأ بإضافة مشروع.');
    return L('Noted. If this needs a change, I’ll route it as new work first and show you the type and size before touching any file.', 'تم. إذا كان هذا يتطلب تغييرًا، سأسجله كعمل جديد أولًا وأعرض عليك النوع والحجم قبل لمس أي ملف.');
  }
  function send(scope, text) {
    text = text.trim(); if (!text) return;
    const k = scope === 'home' ? 'home' : scope;
    (ui.msgs[k] = ui.msgs[k] || []).push({ who: 'user', text, at: now() });
    ui.typing = k; ui.toBottom = true; rerender();
    setTimeout(() => { ui.msgs[k].push({ who: 'agent', text: agentReply(scope, text), at: now() }); ui.typing = null; ui.toBottom = true; rerender(); }, 1400);
  }

  /* ------------------------------------------------------------------ events */
  function openerSel(a) {
    // Menu items disappear when the menu closes, so focus returns to the menu's own button instead.
    if (a.closest('.menu')) { const m = ui.menu; return m ? `[data-act="menu"][data-arg="${m}"]` : null; }
    return `[data-act="${a.dataset.act}"]${a.dataset.arg ? `[data-arg="${a.dataset.arg}"]` : ''}`;
  }
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function trapTab(e) {
    const box = document.querySelector('.dialog, .sheet'); if (!box) return;
    const f = [...box.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null || x === document.activeElement);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1], act = document.activeElement;
    if (!box.contains(act)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if (e.shiftKey && act === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && act === last) { e.preventDefault(); first.focus(); }
  }
  function go(arg) { const [scr, st] = arg.split('|'); ui.menu = null; ui.sheet = null; ui.dialog = null; YFProto.ctx.go(scr, st || 'default'); const m = document.getElementById('main'); m && m.focus({ preventScroll: true }); }
  function updateGateButtons() {
    document.querySelectorAll('[data-act="submit-gate"],[data-act="obapprove"],[data-act="domerge"],[data-act="approvesvc"],[data-act="stopshared"]').forEach((b) => {
      const act = b.dataset.act;
      const ok = act === 'submit-gate' ? ui.note.trim() && ui.tick : act === 'obapprove' ? ui.note.trim() && ui.tick && ui.ob.t2 : ui.tick;
      b.setAttribute('aria-disabled', String(!ok));
      const r = document.getElementById(b.getAttribute('aria-describedby'));
      if (r) { r.classList.toggle('ok', !!ok); r.innerHTML = ok ? (act === 'submit-gate' || act === 'obapprove' ? icon('check', 'sm') + L('Ready to record', 'جاهز للتسجيل') : '') : act === 'submit-gate' ? L('Write a note and tick the box to continue.', 'اكتب ملاحظة وضع علامة في المربع للمتابعة.') : act === 'obapprove' ? L('Write a note and tick both boxes.', 'اكتب ملاحظة وضع علامة في المربعين.') : L('Tick to continue', 'ضع علامة للمتابعة'); }
    });
  }
  document.addEventListener('input', (e) => {
    const b = e.target.dataset && e.target.dataset.bind;
    if (b === 'note') { ui.note = e.target.value; document.querySelectorAll('[data-bind="note"]').forEach((x) => { if (x !== e.target) x.value = ui.note; }); updateGateButtons(); }
    if (b === 'boardQ') { ui.boardQ = e.target.value; const pos = e.target.selectionStart; rerender(); const n = document.querySelector('[data-bind="boardQ"]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }
    if (e.target.id === 'composer') {
      const v = e.target.value; const last = v.slice(-1); const pop = document.getElementById('pop');
      if (pop) pop.innerHTML = last === '@' || last === '/' ? popContent(last) : '';
      e.target.style.blockSize = 'auto'; e.target.style.blockSize = Math.min(140, e.target.scrollHeight) + 'px';
    }
  });
  document.addEventListener('change', (e) => {
    const b = e.target.dataset && e.target.dataset.bind;
    if (b === 'tick') { ui.tick = e.target.checked; updateGateButtons(); }
    if (b === 't2') { ui.ob.t2 = e.target.checked; updateGateButtons(); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-act-form]'); if (!f) return; e.preventDefault();
    if (f.dataset.actForm === 'send') { const ta = f.querySelector('textarea'); const v = ta.value; ta.value = ''; send(f.dataset.scope, v); }
    if (f.dataset.actForm === 'create') {
      const t = f.querySelector('#cw-t').value.trim() || L('New work', 'عمل جديد');
      ui.dialog = null; ui.busy = true; rerender();
      toast(`${L('Created', 'تم إنشاء')} <span class="id" dir="ltr">PF-0245</span> · ${esc(t)} — ${L('your agent is classifying it.', 'وكيلك يصنّفها الآن.')}`, 'plus');
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && (ui.dialog || ui.sheet)) trapTab(e);
    if (e.key === 'Escape') { if (ui.dialog || ui.menu || ui.sheet) { ui.dialog = null; ui.menu = null; ui.sheet = null; rerender(); } const pop = document.getElementById('pop'); if (pop) pop.innerHTML = ''; }
    if (e.key === 'Enter' && e.target.id === 'composer' && !e.shiftKey) { e.preventDefault(); e.target.closest('form').requestSubmit(); }
    if (e.key === 'Enter' && e.target.matches('tr[data-act]')) e.target.click();
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName) && !ui.dialog) { e.preventDefault(); ui.dialog = 'search'; ui.focusSel = '#q'; rerender(); }
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('#yfp-bar')) return;
    const a = e.target.closest('[data-act]');
    if (!a) { if (ui.menu && !e.target.closest('.menu')) { ui.menu = null; rerender(); } return; }
    const act = a.dataset.act; const arg = a.dataset.arg || '';
    if (a.getAttribute('aria-disabled') === 'true') {
      if (['submit-gate', 'obapprove', 'domerge', 'approvesvc', 'stopshared'].includes(act)) { const r = document.getElementById(a.getAttribute('aria-describedby')); r && r.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], 220); }
      return;
    }
    if (act === 'scrim') { if (e.target === a) { ui.dialog = null; rerender(); } return; }
    if (act === 'obset' || act === 'obtick') { /* radio/checkbox: let default happen */ } else e.preventDefault();
    switch (act) {
      case 'go': go(arg); break;
      case 'openitem': ui.itemId = arg; ui.tab = 'delivery'; go(arg === 'PF-0238' && !ui.approved238 ? 'item|approval' : 'item'); break;
      case 'menu': ui.menu = ui.menu === arg ? null : arg; ui.focusSel = ui.menu ? '.menu .mi' : null; rerender(); break;
      case 'close': ui.dialog = null; ui.sheet = null; if (C.state === 'approval') ui.gateClosed = true; rerender(); break;
      case 'dialog': ui.returnFocus = openerSel(a); ui.menu = null; ui.tick = false; ui.dialog = arg; ui.anim = true; ui.focusSel = '.dialog textarea, .dialog input, .dialog .btn'; rerender(); break;
      case 'sheet': ui.returnFocus = openerSel(a); ui.sheet = arg; ui.focusSel = '.sheet button'; rerender(); break;
      case 'rail': ui.rail = !ui.rail; rerender(); break;
      case 'ctx': ui.ctx = ctxVisible() ? 'closed' : 'open'; rerender(); break;
      case 'view': if (arg === 'thread') go('workspace'); else { ui.boardView = arg; if (C.screen !== 'board') go('board'); else rerender(); } break;
      case 'bfilter': ui.boardFilter = arg; rerender(); break;
      case 'tab': ui.tab = arg; rerender(); break;
      case 'lang': YFProto.ctx.set({ lang: arg }); break;
      case 'theme': YFProto.ctx.set({ theme: C.theme === 'dark' ? 'light' : 'dark' }); break;
      case 'settheme': YFProto.ctx.set({ theme: arg }); break;
      case 'toast': toast(esc(arg), 'sparkle'); break;
      case 'copy': try { navigator.clipboard && navigator.clipboard.writeText(arg); } catch (_) { /* ignore */ } toast(`${L('Copied', 'تم النسخ')} <span class="id" dir="ltr">${esc(arg)}</span>`, 'copy'); ui.menu = null; rerender(); break;
      case 'perm': ui.permDone = true; toast(L('Allowed once. Codex is running the migration on the testing database.', 'تم السماح مرة واحدة. يشغّل Codex الترحيل على قاعدة بيانات الاختبار.')); if (C.screen === 'chat') YFProto.ctx.go('chat', 'working'); else rerender(); break;
      case 'decide': ui.decision = arg; rerender(); break;
      case 'submit-gate': {
        ui.lastNote = ui.note; ui.approved238 = ui.decision === 'approve'; ui.dialog = null; ui.gateClosed = true;
        toast(ui.decision === 'approve' ? L('Specification approved with your note. Codex continues to the plan.', 'تمت الموافقة على المواصفات مع ملاحظتك. يتابع Codex إلى الخطة.') : L('Change request sent with your note. Codex revises the specification.', 'أُرسل طلب التعديل مع ملاحظتك. يراجع Codex المواصفات.'));
        ui.note = ''; ui.tick = false; rerender(); break;
      }
      case 'scrollto': ui.scrollTo = arg; rerender(); break;
      case 'fix': ui.fixAsked = true; toast(L('Sent to Codex with both failing tests. It starts after PF-0241 step 3.', 'أُرسل إلى Codex مع الاختبارين الفاشلين. يبدأ بعد الخطوة 3 من PF-0241.'), 'wrench'); rerender(); break;
      case 'rerun': ui.rerun = true; rerender(); setTimeout(() => { ui.rerun = false; rerender(); toast(L('V-017 recorded: the same 2 tests still fail.', 'سُجّلت V-017: الاختباران نفسهما ما زالا يفشلان.'), 'alert'); }, 1600); break;
      case 'vsel': ui.verifyId = arg; if (C.state !== 'default') YFProto.ctx.go('verify', arg === 'V-014' ? 'verified' : arg === 'V-016' ? 'failed' : 'default'); else rerender(); break;
      case 'lane': ui.lane = arg; YFProto.ctx.go('merge', arg === 'lane-3' ? 'conflict' : 'default'); break;
      case 'domerge': ui.dialog = null; ui.merging = true; ui.tick = false; rerender(); setTimeout(() => { ui.merging = false; ui.merged = true; rerender(); toast(L('Merged into main and verified (212/212). Nothing was pushed.', 'تم الدمج في main والتحقق (212/212). لم يُدفع شيء.'), 'merge'); }, 1500); break;
      case 'dosendback': ui.dialog = null; ui.sentBack = true; rerender(); toast(L('Sent back to Claude Code with your note.', 'أُعيدت إلى Claude Code مع ملاحظتك.'), 'send'); break;
      case 'approvesvc': ui.dialog = null; ui.tick = false; ui.svcApproved = true; rerender(); toast(L('Redis approved and started on :6379. The queue worker restarted.', 'تمت الموافقة على Redis وتشغيله على ‎:6379. أُعيد تشغيل عامل الطابور.'), 'play'); break;
      case 'stopshared': ui.dialog = null; ui.tick = false; rerender(); toast(L('In this prototype MySQL keeps running.', 'في هذا النموذج تبقى MySQL قيد التشغيل.'), 'sparkle'); break;
      case 'logs': ui.logsOpen = ui.logsOpen === arg ? 'none' : arg; rerender(); break;
      case 'resume-open': ui.resumeOpen = true; rerender(); break;
      case 'resume': ui.resumed = true; rerender(); toast(L('Codex resumed PF-0239 from the recorded handoff.', 'تابع Codex المهمة PF-0239 من التسليم المسجّل.'), 'play'); break;
      case 'qmove': { const [iid, dir] = arg.split('|'); const o = ui.queueOrder; const i = o.indexOf(iid); const j = i + +dir; if (j >= 1 && j < o.length) { [o[i], o[j]] = [o[j], o[i]]; } rerender(); break; }
      case 'qpause': ui.queuePause = !ui.queuePause; rerender(); break;
      case 'qtoggle': ui.queueRunning = !ui.queueRunning; rerender(); toast(ui.queueRunning ? L('Queue continues.', 'يتابع الطابور.') : L('Queue pauses after PF-0241.', 'يتوقف الطابور بعد PF-0241.'), ui.queueRunning ? 'play' : 'pause'); break;
      case 'doaddqueue': ui.dialog = null; if (!ui.queueOrder.includes('PF-0244')) ui.queueOrder.push('PF-0244'); rerender(); toast(L('Added PF-0244 to the queue.', 'أُضيفت PF-0244 إلى الطابور.'), 'queue'); break;
      case 'revalidate': toast(`${L('Asked Codex to revalidate', 'طُلب من Codex إعادة التحقق من')} <span class="id" dir="ltr">${esc(arg)}</span>. ${L('It only proposes; you confirm.', 'يقترح فقط؛ وأنت تؤكد.')}`, 'refresh'); break;
      case 'setting': ui.settings[arg] = !ui.settings[arg]; rerender(); break;
      case 'projagent': ui.projAgent = arg; rerender(); toast(arg === 'claude' ? L('Claude Code is experimental and connects through its terminal.', 'Claude Code تجريبي ويتصل عبر الطرفية.') : L('Codex selected for Mizan.', 'تم اختيار Codex لمشروع ميزان.')); break;
      case 'chipact': if (arg.startsWith('goto:')) go(arg.slice(5)); else if (arg === 'perm') { ui.permDone = true; YFProto.ctx.go('chat', 'working'); } else if (arg.startsWith('say:')) { const f = document.querySelector('form[data-act-form="send"]'); send(f.dataset.scope, arg.slice(4)); } break;
      case 'insert': { const ta = document.getElementById('composer'); ta.value += arg; ta.focus(); ta.dispatchEvent(new Event('input', { bubbles: true })); break; }
      case 'popins': { const ta = document.getElementById('composer'); ta.value = ta.value.replace(/@$/, '') + arg + ' '; document.getElementById('pop').innerHTML = ''; ta.focus(); break; }
      case 'cmd': { const map = { '/new': 'dialog:create', '/board': 'board', '/queue': 'queue', '/verify': 'verify', '/services': 'services', '/memory': 'memory', '/merge': 'merge' }; const t = map[arg]; document.getElementById('pop').innerHTML = ''; if (t.startsWith('dialog:')) { ui.dialog = 'create'; rerender(); } else go(t); break; }
      case 'focus-composer': document.getElementById('composer')?.focus(); break;
      case 'monitor': ui.ob.monitor = true; go('onboarding|existing'); setTimeout(() => { ui.ob.monitor = true; rerender(); }, 0); break;
      case 'obflow': ui.ob.flow = arg; ui.ob.step = 0; rerender(); break;
      case 'obstep': ui.ob.step = Math.max(0, Math.min(3, ui.ob.step + +arg)); ui.ob.tick = ui.ob.step === 1 ? ui.ob.tick : ui.ob.tick; rerender(); break;
      case 'obset': { const [k, v] = arg.split('|'); ui.ob[k] = v; setTimeout(rerender, 0); break; }
      case 'obtick': ui.ob.tick = a.checked; setTimeout(rerender, 0); break;
      case 'obscan': ui.ob.busy = true; rerender(); setTimeout(() => { ui.ob.busy = false; ui.ob.scanned = true; rerender(); }, 1200); break;
      case 'obcreate': ui.ob.busy = true; rerender(); setTimeout(() => { ui.ob.busy = false; toast(L('Nawa is ready. Describe the first piece of work.', 'نوى جاهز. صِف أول مهمة.'), 'sparkle'); go('workspace|empty'); }, 1400); break;
      case 'obapprove': toast(L('Understanding approved with your note. It is now the project memory of Souq Basket.', 'تمت الموافقة على الفهم مع ملاحظتك. أصبح الآن ذاكرة مشروع Souq Basket.')); ui.note = ''; ui.tick = false; go('home'); break;
      case 'obchanges': if (!ui.note.trim()) { toast(L('Write a note so Codex knows what to change.', 'اكتب ملاحظة ليعرف Codex ما يجب تغييره.'), 'alert'); document.getElementById('note-ob')?.focus(); } else { toast(L('Change request sent. Codex revises the draft.', 'أُرسل طلب التعديل. يراجع Codex المسودة.'), 'refresh'); } break;
      default: break;
    }
  });
  window.addEventListener('resize', () => { if (C) rerender(); });

  /* ------------------------------------------------------------------ boot */
  YFProto.init({
    concept: 'C', name: 'Companion',
    screens: [
      { id: 'home', label: 'All projects / Home' }, { id: 'workspace', label: 'Project workspace' }, { id: 'board', label: 'Workflow board & list' },
      { id: 'item', label: 'Work item' }, { id: 'chat', label: 'AI agent chat' }, { id: 'agents', label: 'Agent execution center' },
      { id: 'queue', label: 'Queue & parallel' }, { id: 'memory', label: 'Overview & memory' }, { id: 'services', label: 'Services & runtime' },
      { id: 'verify', label: 'Testing & verification' }, { id: 'merge', label: 'Review & merge' }, { id: 'onboarding', label: 'New & existing project onboarding' },
      { id: 'settings', label: 'Settings' }
    ],
    states: [
      { id: 'first', label: 'First-time user', screen: 'home' },
      { id: 'empty', label: 'Empty project', screen: 'workspace' },
      { id: 'active', label: 'Active project', screen: 'workspace' },
      { id: 'working', label: 'Agent working', screen: 'chat' },
      { id: 'approval', label: 'Waiting for your approval', screen: 'item' },
      { id: 'failed', label: 'Failed execution', screen: 'verify' },
      { id: 'interrupted', label: 'Interrupted session', screen: 'agents' },
      { id: 'verified', label: 'Successful verification', screen: 'verify' },
      { id: 'conflict', label: 'Merge conflict', screen: 'merge' },
      { id: 'services', label: 'Running services', screen: 'services' }
    ],
    render
  });
})();
