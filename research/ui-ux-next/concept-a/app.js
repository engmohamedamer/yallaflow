/* YallaFlow — Concept A "Ledger" (research prototype only, PF-0189).
 * Minimal, keyboard-first productivity workspace. Vanilla JS. Data: window.YF (+ local extras below). */
(function () {
  'use strict';
  const Y = window.YF;
  const T = Y.T;
  let C = null;            // proto ctx
  const L = (en, ar) => (C && C.lang === 'ar' ? ar : en);
  const t = (o) => C.t(o);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const idc = (x) => `<span class="id">${esc(x)}</span>`;
  const cmd = (x) => `<code class="cmd" title="${esc(x)}">${esc(x)}</code>`;

  /* ---------------- local extra fixtures ---------------- */
  const X = {
    spec238: {
      goal: T('Owners see dashboard totals per currency, so a branch that invoices in SAR and KWD never shows one meaningless mixed number.',
        'يرى المالكون إجماليات لوحة التحكم لكل عملة على حدة، فلا يظهر للفرع الذي يفوتر بالريال والدينار رقم مختلط بلا معنى.'),
      behaviour: [
        T('Totals are grouped by invoice currency; amounts are never added across currencies.', 'تُجمَّع الإجماليات حسب عملة الفاتورة، ولا تُجمع المبالغ بين عملات مختلفة.'),
        T('An optional “in base currency” line converts with the rate stored on each invoice, not today’s rate.', 'سطر اختياري «بالعملة الأساسية» يحوّل بسعر الصرف المحفوظ في كل فاتورة، وليس بسعر اليوم.'),
        T('Report cache keys include the currency, so cached totals cannot mix.', 'مفاتيح ذاكرة التقارير تتضمن العملة، فلا تختلط الإجماليات المخزنة.')
      ],
      out: T('Changing how invoices store amounts (CTX-0052 stays as is).', 'تغيير طريقة تخزين المبالغ في الفواتير (يبقى CTX-0052 كما هو).'),
      criteria: [
        { id: 'AC-001', text: T('A branch with SAR and KWD invoices shows two totals, one per currency', 'الفرع الذي لديه فواتير بالريال والدينار يعرض إجماليين، واحدًا لكل عملة') },
        { id: 'AC-002', text: T('The base-currency line uses each invoice’s stored rate', 'سطر العملة الأساسية يستخدم سعر الصرف المحفوظ في كل فاتورة') },
        { id: 'AC-003', text: T('KWD totals keep 3 decimal places everywhere', 'إجماليات الدينار تحتفظ بثلاث خانات عشرية في كل مكان') }
      ],
      risk: T('Large scope: touches financial totals across modules, the report cache and a business rule under dispute (CTX-0066).', 'نطاق كبير: يمس الإجماليات المالية في عدة وحدات وذاكرة التقارير وقاعدة عمل متنازع عليها (CTX-0066).')
    },
    handoff: {
      last: T('Implementation step 2 of 4 — statement PDF layout', 'التنفيذ: الخطوة 2 من 4 — تخطيط PDF للكشف'),
      tree: T('3 files changed, kept exactly as they are', '3 ملفات معدّلة، محفوظة كما هي'),
      next: T('Render statement totals in the invoice currency', 'عرض إجماليات الكشف بعملة الفاتورة'),
      why: T('Claude Code reached its usage limit at 11:52. Nothing was lost: the handoff was recorded before it stopped.', 'بلغ Claude Code حد الاستخدام الساعة 11:52. لم يضع شيء: سُجّل التسليم قبل التوقف.')
    },
    lane2files: [
      { path: 'app/Scopes/TenantScope.php', add: 88, del: 0 }, { path: 'app/Reports/ReportQuery.php', add: 64, del: 31 },
      { path: 'app/Reports/BranchTotals.php', add: 22, del: 18 }, { path: 'app/Providers/TenancyServiceProvider.php', add: 19, del: 4 },
      { path: 'tests/Feature/TenantIsolationTest.php', add: 97, del: 0 }, { path: 'tests/Feature/ReportsTest.php', add: 12, del: 29 }
    ],
    lane2checks: [
      { t: T('Work item is DONE and verified (V-013, 212 tests)', 'المهمة مكتملة وتم التحقق منها (V-013، 212 اختبارًا)'), ok: true },
      { t: T('Knowledge review completed', 'اكتملت مراجعة المعرفة'), ok: true },
      { t: T('No uncommitted files outside the lane', 'لا ملفات غير محفوظة خارج المساحة'), ok: true },
      { t: T('Merges cleanly into main', 'يندمج مع main دون تعارض'), ok: true }
    ],
    draftFacts: [
      { id: 'F-01', text: T('Laravel 10 storefront with a Vue 2 admin under resources/admin.', 'متجر Laravel 10 مع لوحة إدارة Vue 2 في resources/admin.'), s: 'confirmed', ev: 'composer.json' },
      { id: 'F-02', text: T('Orders move through pending → paid → shipped → delivered.', 'تمر الطلبات بالحالات: معلّق ← مدفوع ← مشحون ← مُسلَّم.'), s: 'confirmed', ev: 'app/Enums/OrderStatus.php' },
      { id: 'F-03', text: T('Stock is reserved when the cart is checked out, not when it is paid.', 'يُحجز المخزون عند إتمام السلة، وليس عند الدفع.'), s: 'inferred', ev: 'app/Services/CartCheckout.php' },
      { id: 'F-04', text: T('Admins and staff share one role table; there is no per-branch permission.', 'المدير والموظفون يتشاركون جدول أدوار واحدًا؛ لا توجد صلاحيات لكل فرع.'), s: 'confirmed', ev: 'database/migrations' },
      { id: 'F-05', text: T('How refunds reach the payment provider is not clear from the code.', 'طريقة وصول المبالغ المستردة إلى مزود الدفع غير واضحة من الكود.'), s: 'unresolved', ev: 'vendor/paysdk' }
    ],
    webLog: ['[10:02:11] INFO  Server running on [http://mizan.localhost:8000].', '[10:14:52] 200 GET /dashboard ......................... 84ms', '[10:15:03] 200 GET /invoices?branch=riyadh ............. 121ms', '[10:31:40] 302 POST /invoices/8841/refunds ............. 64ms', '[10:31:41] 200 GET /invoices/8841 ...................... 73ms'],
    redisLog: ['[10:44:20] Container mizan-redis-1  Created', '[10:44:21] Container mizan-redis-1  Started', '[10:44:21] Ready to accept connections tcp (port 6379)'],
    queueOkLog: ['[10:44:25] Processing: App\\Jobs\\SendInvoiceReminder', '[10:44:25] Processed:  App\\Jobs\\SendInvoiceReminder (38ms)', '[10:44:31] Processing: App\\Jobs\\RefreshReportCache'],
    rihla: { id: 'PF-0112', title: T('Loyalty points expiry', 'انتهاء صلاحية نقاط الولاء') },
    stepsWorking: [
      { kind: 'edit', text: 'app/Services/CreditNoteNumber.php  +22 −3', ok: true },
      { kind: 'edit', text: 'tests/Feature/CreditNoteNumberTest.php', ok: null }
    ]
  };

  /* ---------------- UI state (local to the prototype) ---------------- */
  const store = { get(k, d) { try { const v = localStorage.getItem('yfA.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('yfA.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };
  const ui = {
    key: null, view: store.get('view', 'board'), filter: 'all', item: 'PF-0241', tab: 'overview', verify: 'V-016', lane: 'lane-2', svcSel: 'queue',
    menu: null, dialog: null, palette: false, drawer: false, listMode: false,
    proj: 'mizan', first: false, working: false, perm: 'pending', chatExtra: [], typing: false,
    gate: { decision: 'approve', note: '', tick: false, tried: false }, gateDone: false,
    svc: {}, merged: {}, sentBack: {}, resumed: false, handoffOpen: false,
    qorder: ['PF-0241', 'PF-0242', 'PF-0243'], qpaused: false, qBetween: false,
    ob: { flow: null, step: 0, tick: false, note: '', ntick: false, discovered: false, approved: false, stack: 'agent', agent: 'codex', created: false },
    checklistHidden: false, busy: {}, newItems: [], pinned: ['PF-0241', 'PF-0238'], after: null, focus: null, rerun: 0
  };
  function resetSvc(allRunning) {
    ui.svc = {};
    Y.services.forEach((s) => { ui.svc[s.id] = { state: s.state, approved: s.approved }; });
    if (allRunning) { ui.svc.redis = { state: 'running', approved: true }; ui.svc.queue = { state: 'running', approved: true }; }
  }
  function preset(screen, st) {
    ui.menu = null; ui.dialog = null; ui.palette = false; ui.drawer = false; ui.listMode = false; ui.focus = null;
    ui.first = screen === 'home' && st === 'first';
    ui.proj = screen === 'workspace' && st === 'empty' ? 'nawa' : (ui.proj === 'nawa' && screen === 'workspace' ? 'mizan' : ui.proj === 'nawa' ? 'mizan' : ui.proj);
    if (screen === 'item') { ui.item = st === 'approval' ? 'PF-0238' : 'PF-0241'; ui.tab = 'overview'; if (st === 'approval') { ui.dialog = 'gate'; ui.gate = { decision: 'approve', note: '', tick: false, tried: false }; ui.gateDone = false; } }
    if (screen === 'chat') { ui.item = 'PF-0241'; ui.tab = 'activity'; ui.working = st === 'working'; ui.perm = 'pending'; ui.chatExtra = []; }
    if (screen === 'verify') ui.verify = st === 'verified' ? 'V-014' : 'V-016';
    if (screen === 'merge') ui.lane = st === 'conflict' ? 'lane-3' : 'lane-2';
    if (screen === 'services') { resetSvc(st === 'services'); ui.svcSel = st === 'services' ? 'web' : 'queue'; }
    if (screen === 'agents') { ui.handoffOpen = st === 'interrupted'; ui.resumed = false; }
    if (screen === 'onboarding') ui.ob = { flow: null, step: 0, tick: false, note: '', ntick: false, discovered: false, approved: false, stack: 'agent', agent: 'codex', created: false };
    if (!Object.keys(ui.svc).length) resetSvc(false);
    if (ui.after) { const a = ui.after; ui.after = null; for (const k in a) { if (k === 'ob') Object.assign(ui.ob, a.ob); else ui[k] = a[k]; } }
  }
  const rr = () => { if (C) render(C); };
  function nav(screen, st, after) { ui.after = after || null; ui.key = null; C.go(screen, st || 'default'); }
  function busy(k, ms, then) { ui.busy[k] = true; rr(); setTimeout(() => { ui.busy[k] = false; if (then) then(); rr(); }, ms); }
  function toast(msg, tone) {
    const box = document.getElementById('toasts'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast';
    el.innerHTML = `<span class="st ${tone || 'done'}"></span><span>${msg}</span><button type="button" aria-label="${L('Dismiss', 'إغلاق')}">${ic('x', 'sm')}</button>`;
    el.querySelector('button').onclick = () => el.remove();
    box.appendChild(el); setTimeout(() => el.remove(), 4200);
  }

  /* ---------------- icons ---------------- */
  const P = {
    inbox: '<path d="M3.5 13h4.5l1.5 2.5h5l1.5-2.5h4.5"/><path d="M6 5h12l2.5 8v5.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V13z"/>',
    mine: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    board: '<rect x="3.5" y="4" width="5" height="16" rx="1"/><rect x="9.5" y="4" width="5" height="11" rx="1"/><rect x="15.5" y="4" width="5" height="7" rx="1"/>',
    list: '<path d="M8.5 6h12M8.5 12h12M8.5 18h12M4 6h.5M4 12h.5M4 18h.5"/>',
    agent: '<rect x="4" y="7.5" width="16" height="12" rx="3"/><path d="M12 3.5v4M9.5 13v1.5M14.5 13v1.5"/>',
    chat: '<path d="M5 5.5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 3v-3H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z"/>',
    queue: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 5.5 5.5 6.5 4 7.5M4 11.5l1.5 1-1.5 1M4 17.5l1.5 1-1.5 1"/>',
    merge: '<circle cx="6.5" cy="5.5" r="2"/><circle cx="6.5" cy="18.5" r="2"/><circle cx="17.5" cy="12" r="2"/><path d="M6.5 7.5v9M6.5 8.5c0 3 2.5 3.5 9 3.5"/>',
    memory: '<path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H18v13H6.5A1.5 1.5 0 0 0 5 18.5z"/><path d="M5 18.5A1.5 1.5 0 0 0 6.5 20H18v-3"/>',
    server: '<rect x="4" y="4.5" width="16" height="6.5" rx="1.5"/><rect x="4" y="13" width="16" height="6.5" rx="1.5"/><path d="M8 7.75h.01M8 16.25h.01"/>',
    verify: '<path d="M12 3.5 19 6v5.5c0 4.2-3 7.4-7 9-4-1.6-7-4.8-7-9V6z"/><path d="m9 12 2 2 4-4"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>',
    down: '<path d="m7 10 5 5 5-5"/>', right: '<path d="m9.5 6 6 6-6 6"/>', left: '<path d="m14.5 6-6 6 6 6"/>',
    more: '<circle cx="6" cy="12" r="1.1" fill="currentColor"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/><circle cx="18" cy="12" r="1.1" fill="currentColor"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>', pin: '<path d="M9.5 4h5l-.8 5 3.3 3H7l3.3-3z"/><path d="M12 15v5"/>',
    play: '<path d="M8 5.5v13l10-6.5z"/>', stop: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>', pause: '<path d="M9 6.5v11M15 6.5v11"/>',
    up: '<path d="M12 18.5v-13M6.5 11 12 5.5l5.5 5.5"/>', dn: '<path d="M12 5.5v13M6.5 13l5.5 5.5 5.5-5.5"/>',
    grip: '<circle cx="9" cy="6" r="1" fill="currentColor"/><circle cx="15" cy="6" r="1" fill="currentColor"/><circle cx="9" cy="12" r="1" fill="currentColor"/><circle cx="15" cy="12" r="1" fill="currentColor"/><circle cx="9" cy="18" r="1" fill="currentColor"/><circle cx="15" cy="18" r="1" fill="currentColor"/>',
    term: '<path d="m5 8 4 4-4 4M12 16h7"/>', file: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/>',
    alert: '<path d="M12 4 21 19.5H3z"/><path d="M12 10v4M12 17h.01"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    refresh: '<path d="M19.5 11A7.5 7.5 0 1 0 17.3 16.5M19.5 5v6h-6"/>', branch: '<circle cx="7" cy="5.5" r="2"/><circle cx="7" cy="18.5" r="2"/><circle cx="17" cy="7.5" r="2"/><path d="M7 7.5v9M17 9.5c0 4-10 2-10 7"/>',
    folder: '<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', send: '<path d="M5 12h13M12.5 6l6 6-6 6"/>', check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    spark: '<path d="M12 3.5l1.9 5 5.1 1.9-5.1 1.9-1.9 5-1.9-5L5 10.4l5.1-1.9z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    ext: '<path d="M14 4.5h5.5V10M19.5 4.5 11 13M17 14v5.5H4.5V7H10"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="1.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>', copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="1.5"/><path d="M15.5 8.5V5.5a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>',
    attach: '<path d="M19 11.5 12.2 18.3a4.5 4.5 0 0 1-6.4-6.4l7-7a3 3 0 0 1 4.2 4.3l-7 7a1.5 1.5 0 0 1-2.1-2.1l6.4-6.4"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.5 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.5-3.5-8.5s1-6 3.5-8.5z"/>',
    sun: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
    hold: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9v6M14 9v6"/>', home: '<path d="M4.5 10.5 12 4.5l7.5 6V19a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1z"/><path d="M10 20v-5h4v5"/>'
  };
  const FLIP = { right: 1, left: 1, send: 1, ext: 0 };
  function ic(n, cls) { return `<svg class="i ${cls || ''} ${FLIP[n] ? 'flip' : ''}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`; }
  const kb = (...k) => `<span class="kbds" aria-hidden="true">${k.map((x) => `<kbd>${x}</kbd>`).join('')}</span>`;
  const MOD = /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘' : 'Ctrl';

  /* ---------------- domain helpers ---------------- */
  const allItems = () => [...ui.newItems, ...Y.items];
  function item(id) {
    let it = allItems().find((x) => x.id === id);
    if (!it) return null;
    if (id === 'PF-0238' && ui.gateDone) it = { ...it, state: 'agent', stage: 'PLAN', completion: 38, gate: null, next: T('Specification approved. The agent is writing the plan.', 'تمت الموافقة على المواصفات. الوكيل يكتب الخطة.'), agent: 'codex' };
    if (id === 'PF-0239' && ui.resumed) it = { ...it, state: 'active', next: T('Claude Code resumed from the recorded handoff.', 'تابع Claude Code من التسليم المسجّل.') };
    if (id === 'PF-0237' && ui.sentBack['lane-3']) it = { ...it, state: 'active', next: T('Sent back to Claude Code to resolve the conflicts.', 'أُعيدت إلى Claude Code لحل التعارضات.') };
    return it;
  }
  const project = () => Y.projects.find((p) => p.id === ui.proj) || Y.projects[0];
  function stl(state, extra) {
    const s = Y.states[state] || Y.states.agent;
    return `<span class="st ${s.tone}${state === 'active' ? ' live' : ''}">${esc(t(s.label))}${extra ? ' · ' + extra : ''}</span>`;
  }
  function meter(it) {
    const tone = it.state === 'done' ? 'done' : it.state === 'you' ? 'you' : it.state === 'fail' ? 'fail' : '';
    const segs = [0, 1, 2, 3, 4].map((i) => `<span class="${i < it.station ? 'on' : i === it.station ? 'cur' : ''}"></span>`).join('');
    const name = it.station >= 5 ? L('Done', 'مكتملة') : t(Y.stations[it.station].name);
    return `<span class="meter ${tone}" role="img" aria-label="${esc(L('Station', 'المحطة') + ': ' + name)}" title="${esc(name)}">${segs}</span>`;
  }
  const prov = (p) => p ? `<span class="prov ${p}"><i aria-hidden="true">${p === 'codex' ? 'Cx' : 'Cl'}</i>${p === 'codex' ? 'Codex' : 'Claude Code'}</span>` : `<span class="muted">${L('Unassigned', 'غير مسند')}</span>`;
  const glyphIc = (state) => { const s = Y.states[state] || Y.states.agent; return `<span class="ic ${s.tone}" aria-hidden="true">${s.glyph}</span>`; };
  const convTag = (s) => s === 'satisfied' ? `<span class="tag done">${L('Satisfied', 'متحقق')}</span>` : s === 'partial' ? `<span class="tag you">${L('Partial', 'جزئي')}</span>` : s === 'missing' ? `<span class="tag fail">${L('Missing', 'مفقود')}</span>` : `<span class="tag">${L('Not assessed', 'لم يُقيَّم')}</span>`;
  const btn = (label, act, o = {}) => {
    const b = ui.busy[o.busy];
    return `<button type="button" class="btn ${o.cls || ''}" data-act="${act}" ${o.data || ''} ${o.dis ? 'aria-disabled="true"' : ''} ${b ? 'aria-busy="true"' : ''}>${b ? '<span class="spin" aria-hidden="true"></span>' : o.icon ? ic(o.icon) : ''}<span class="lbl">${b ? (o.busyLabel || label) : label}</span>${o.kbd && !b ? kb(...o.kbd) : ''}</button>`;
  };

  /* ---------------- shell ---------------- */
  const NAV = [
    { id: 'home', icon: 'inbox', en: 'Inbox', ar: 'الوارد', count: 5, you: true },
    { id: 'workspace', icon: 'mine', en: 'My work', ar: 'عملي', count: 9 },
    { id: 'board', icon: 'board', en: 'Workflow', ar: 'سير العمل' },
    { id: 'agents', icon: 'agent', en: 'Agents', ar: 'الوكلاء', count: 4, children: [
      { id: 'chat', icon: 'chat', en: 'Conversation', ar: 'المحادثة' },
      { id: 'queue', icon: 'queue', en: 'Queue & parallel', ar: 'الطابور والتوازي' },
      { id: 'merge', icon: 'merge', en: 'Review & merge', ar: 'المراجعة والدمج', count: 2 } ] },
    { id: 'memory', icon: 'memory', en: 'Overview & memory', ar: 'النظرة العامة والذاكرة' },
    { id: 'services', icon: 'server', en: 'Services', ar: 'الخدمات' },
    { id: 'verify', icon: 'verify', en: 'Verification', ar: 'التحقق' }
  ];
  const CUR = { item: 'board', onboarding: null };
  function sidebar() {
    const cur = CUR[C.screen] !== undefined ? CUR[C.screen] : C.screen;
    const p = project();
    const navBtn = (n, child) => `<button type="button" class="nav ${child ? 'child' : ''}" data-act="go" data-screen="${n.id}" ${cur === n.id ? 'aria-current="page"' : ''}>${ic(n.icon)}<span>${L(n.en, n.ar)}</span>${n.count && (ui.proj !== 'nawa' || n.id === 'home') ? `<span class="count ${n.you ? 'you' : ''}">${n.count}</span>` : ''}</button>`;
    const navHtml = ui.first
      ? navBtn({ id: 'home', icon: 'home', en: 'Home', ar: 'الرئيسية' })
      : NAV.map((n) => navBtn(n) + (n.children ? n.children.map((c) => navBtn(c, true)).join('') : '')).join('');
    const pins = ui.first || ui.proj === 'nawa' ? '' : `<div class="sb-group"><div class="sb-label">${L('Pinned', 'المثبّتة')}</div>${ui.pinned.map((id) => { const it = item(id); return it ? `<button type="button" class="nav" data-act="open-item" data-id="${id}" ${C.screen === 'item' && ui.item === id ? 'aria-current="page"' : ''}><span class="pin-id">${id}</span><span class="pin-t">${esc(t(it.title))}</span></button>` : ''; }).join('')}</div>`;
    return `<aside class="sidebar" aria-label="${L('Main navigation', 'التنقل الرئيسي')}">
      <div class="sb-top" data-menu-root>
        <button type="button" class="switcher" data-act="menu" data-menu="proj" aria-haspopup="menu" aria-expanded="${ui.menu === 'proj'}">
          ${ui.first ? `<span class="pmark">Y</span><b>YallaFlow</b>` : `<span class="pmark ${p.id}">${p.name[0]}</span><b>${esc(p.name)}</b>`}${ic('down', 'sm')}
        </button>
        ${ui.menu === 'proj' ? projMenu() : ''}
      </div>
      <nav class="sb-nav">${navHtml}${pins}</nav>
      <div class="sb-foot">
        <button type="button" class="nav" data-act="go" data-screen="settings" ${C.screen === 'settings' ? 'aria-current="page"' : ''}>${ic('settings')}<span>${L('Settings', 'الإعدادات')}</span></button>
        <div class="me"><span class="avatar">${Y.user.initials}</span><span><span>${L('Mariam', 'مريم')}</span><br><span class="sb-sub">${L('Codex · your subscription', 'Codex · اشتراكك')}</span></span></div>
      </div>
    </aside>`;
  }
  function projMenu() {
    const list = ui.first ? '' : Y.projects.map((p) => `<button type="button" role="menuitemradio" class="mi" aria-checked="${p.id === ui.proj}" data-act="switch-proj" data-id="${p.id}"><span class="pmark ${p.id}" style="width:18px;height:18px;font-size:10px">${p.name[0]}</span><span>${esc(p.name)}</span>${p.needsYou ? `<span class="tag you" style="margin-inline-start:auto">${p.needsYou}</span>` : ''}</button>`).join('');
    return `<div class="menu" role="menu" style="top:44px;inset-inline-start:8px;width:264px">
      ${ui.first ? '' : `<div class="mlabel">${L('Projects', 'المشاريع')}</div>${list}<div class="msep"></div>`}
      <button type="button" role="menuitem" class="mi" data-act="go" data-screen="home">${ic('home')}<span>${L('All projects', 'كل المشاريع')}</span>${kb('G', 'H')}</button>
      <button type="button" role="menuitem" class="mi" data-act="ob-start" data-flow="new">${ic('plus')}<span>${L('New project…', 'مشروع جديد…')}</span></button>
      <button type="button" role="menuitem" class="mi" data-act="ob-start" data-flow="existing">${ic('folder')}<span>${L('Set up YallaFlow in an existing folder…', 'إعداد YallaFlow في مجلد موجود…')}</span></button>
    </div>`;
  }
  const SCREEN_NAME = {
    home: ['Inbox', 'الوارد'], workspace: ['My work', 'عملي'], board: ['Workflow', 'سير العمل'], item: ['Workflow', 'سير العمل'], chat: ['Conversation', 'المحادثة'],
    agents: ['Agents', 'الوكلاء'], queue: ['Queue & parallel', 'الطابور والتوازي'], memory: ['Overview & memory', 'النظرة العامة والذاكرة'], services: ['Services', 'الخدمات'],
    verify: ['Verification', 'التحقق'], merge: ['Review & merge', 'المراجعة والدمج'], onboarding: ['Add a project', 'إضافة مشروع'], settings: ['Settings', 'الإعدادات']
  };
  function topbar() {
    const sep = `<span class="sep" aria-hidden="true">/</span>`;
    const p = project();
    const nm = SCREEN_NAME[C.screen];
    let crumbs;
    if (ui.first) crumbs = `<b>${L('Welcome', 'مرحبًا')}</b>`;
    else if (C.screen === 'home' || C.screen === 'onboarding' || C.screen === 'settings') crumbs = `<b>${L(nm[0], nm[1])}</b>`;
    else if (C.screen === 'item') crumbs = `<button type="button" data-act="go" data-screen="workspace" class="hide-m">${esc(p.name)}</button>${'<span class="hide-m">' + sep + '</span>'}<button type="button" data-act="go" data-screen="board">${L(nm[0], nm[1])}</button>${sep}<b class="ltr">${ui.item}</b>`;
    else if (['chat', 'queue', 'merge'].includes(C.screen)) crumbs = `<button type="button" data-act="go" data-screen="workspace" class="hide-m">${esc(p.name)}</button><span class="hide-m">${sep}</span><button type="button" data-act="go" data-screen="agents">${L('Agents', 'الوكلاء')}</button>${sep}<b>${L(nm[0], nm[1])}</b>`;
    else crumbs = `<button type="button" data-act="go" data-screen="workspace">${esc(p.name)}</button>${sep}<b>${L(nm[0], nm[1])}</b>`;
    return `<header class="topbar">
      <button type="button" class="btn ghost icon hamb" data-act="drawer" aria-label="${L('Open navigation', 'فتح التنقل')}">${ic('menu')}</button>
      <div class="crumbs">${crumbs}</div>
      <button type="button" class="btn search-btn hide-m" data-act="palette" aria-label="${L('Search or run a command', 'ابحث أو نفّذ أمرًا')}">${ic('search')}<span class="lbl">${L('Search or run a command…', 'ابحث أو نفّذ أمرًا…')}</span>${kb(MOD, 'K')}</button>
      <button type="button" class="btn ghost icon only-mobile" data-act="palette" aria-label="${L('Search or run a command', 'ابحث أو نفّذ أمرًا')}">${ic('search')}</button>
      ${ui.first ? '' : `<button type="button" class="btn primary newwork" data-act="new-work" aria-label="${L('New work', 'عمل جديد')}">${ic('plus')}<span class="lbl">${L('New work', 'عمل جديد')}</span>${'<span class="hide-m">' + kb('C') + '</span>'}</button>`}
    </header>`;
  }
  function tabbar() {
    const cur = { home: 'home', workspace: 'workspace', board: 'board', item: 'board', agents: 'agents', chat: 'agents', queue: 'agents', merge: 'agents' }[C.screen] || 'more';
    const b = (id, icon, en, ar, extra) => `<button type="button" data-act="${id === 'more' ? 'drawer' : 'go'}" data-screen="${id}" ${cur === id ? 'aria-current="page"' : ''}>${ic(icon)}<span>${L(en, ar)}</span>${extra || ''}</button>`;
    return `<nav class="tabbar" aria-label="${L('Sections', 'الأقسام')}">${b('home', 'inbox', 'Inbox', 'الوارد', ui.first ? '' : '<span class="badge">5</span>')}${b('workspace', 'mine', 'My work', 'عملي')}${b('board', 'board', 'Workflow', 'سير العمل')}${b('agents', 'agent', 'Agents', 'الوكلاء')}${b('more', 'menu', 'More', 'المزيد')}</nav>`;
  }

  /* ---------------- screens ---------------- */
  const S = {};

  // ---- Home / Inbox ----
  function inboxRows() {
    const r = (o) => `<button type="button" class="row" data-act="${o.act}" ${o.data || ''}>${o.icon}<span class="two"><b>${o.title}</b><span>${o.sub}</span></span>${idc(o.id)}<span class="meta hide-sm">${o.when}</span><span class="btn sm ${o.primary ? 'primary' : ''}" aria-hidden="true">${o.cta}</span></button>`;
    const proj = (p, name) => `<div class="inbox-proj"><span class="pmark ${p}">${name[0]}</span>${name}</div>`;
    const g238 = !ui.gateDone ? r({ act: 'go', data: 'data-screen="item" data-state="approval"', icon: glyphIc('you'), title: L('Review the specification', 'راجع المواصفات'), sub: esc(t(item('PF-0238').title)) + ' · ' + L('decision gate', 'بوابة قرار'), id: 'PF-0238', when: L('18 min', '18 د'), cta: L('Review', 'مراجعة'), primary: true }) : '';
    return `<ul class="rows" role="list">
      ${proj('mizan', 'Mizan')}
      ${g238}
      ${ui.perm === 'pending' ? r({ act: 'go', data: 'data-screen="chat" data-state="working"', icon: glyphIc('you'), title: L('Codex asks to run a command', 'يطلب Codex تشغيل أمر'), sub: `<span class="ltr mono">php artisan migrate --database=testing</span>`, id: 'PF-0241', when: L('4 min', '4 د'), cta: L('Decide', 'قرّر') }) : ''}
      ${r({ act: 'go', data: 'data-screen="verify" data-state="failed"', icon: glyphIc('fail'), title: L('Verification failed — 2 of 148 tests', 'فشل التحقق — اختباران من 148'), sub: esc(t(item('PF-0244').title)), id: 'PF-0244', when: L('41 min', '41 د'), cta: L('Open', 'فتح') })}
      ${proj('rihla', 'Rihla')}
      ${r({ act: 'go', data: 'data-screen="verify" data-state="failed"', icon: glyphIc('fail'), title: L('Verification failed — 1 test', 'فشل التحقق — اختبار واحد'), sub: esc(t(X.rihla.title)), id: 'PF-0112', when: L('3 h', '3 س'), cta: L('Open', 'فتح') })}
      ${proj('souq', 'Souq Basket')}
      ${r({ act: 'ob-start', data: 'data-flow="existing" data-step="2"', icon: glyphIc('you'), title: L('Review the project-understanding draft', 'راجع مسودة فهم المشروع'), sub: L('34 facts · 3 unresolved · approve before work can start', '34 حقيقة · 3 غير محسومة · وافق قبل بدء العمل'), id: 'PF-0001', when: L('yesterday', 'أمس'), cta: L('Review', 'مراجعة') })}
    </ul>`;
  }
  function checklist() {
    if (ui.checklistHidden) return '';
    const items = [
      { ok: true, en: 'Connect an agent', ar: 'اربط وكيلًا', sub: L('Codex · signed in with ChatGPT', 'Codex · مسجّل عبر ChatGPT') },
      { ok: true, en: 'Project understood', ar: 'فهم المشروع', sub: L('Mizan, approved 3 Nov', 'ميزان، تمت الموافقة 3 نوفمبر') },
      { ok: true, en: 'Create your first work item', ar: 'أنشئ أول مهمة', sub: '' },
      { ok: ui.svc.redis && ui.svc.redis.approved, en: 'Run the app', ar: 'شغّل التطبيق', sub: L('1 command waits for your approval', 'أمر واحد بانتظار موافقتك'), go: 'services' }
    ];
    const done = items.filter((x) => x.ok).length;
    return `<section class="section well" aria-labelledby="gs-h">
      <div style="display:flex;align-items:center;gap:8px"><h2 id="gs-h" class="h2" style="font-size:13.5px;flex:1">${L('Getting started', 'البداية')}</h2><span class="muted" style="font-size:12px">${done}/4</span>
      <button type="button" class="btn ghost icon sm" data-act="hide-checklist" aria-label="${L('Dismiss getting started', 'إخفاء قائمة البداية')}">${ic('x', 'sm')}</button></div>
      <div class="progress" style="margin-top:10px"><span style="width:${done * 25}%"></span></div>
      <ul class="checklist">${items.map((x) => `<li class="${x.ok ? 'ok' : ''}"><span class="box">${x.ok ? ic('check') : ''}</span><span><span class="lbl">${L(x.en, x.ar)}</span>${x.sub && !x.ok ? `<br><span class="muted" style="font-size:12px">${x.sub}</span>` : ''}</span>${!x.ok && x.go ? `<button type="button" class="link" data-act="go" data-screen="${x.go}">${L('Open', 'فتح')}</button>` : ''}</li>`).join('')}</ul>
      <p class="sr">${L(done + ' of 4 steps complete', 'اكتملت ' + done + ' من 4 خطوات')}</p>
    </section>`;
  }
  function digest() {
    return `<ul class="digest">${Y.digest.map((d) => `<li><span class="st ${d.tone}" aria-label="${d.tone}"></span>${idc(d.id)}<span>${esc(t(d.text))}</span></li>`).join('')}</ul>`;
  }
  function machineBlock() {
    return `<dl class="kv" style="font-size:12.5px">
      <dt>Codex</dt><dd><span class="st done">${esc(t(Y.machine.codex.signedIn))}</span></dd>
      <dt>Claude Code</dt><dd><span class="st done">${L('Subscription', 'اشتراك')}</span> <span class="tag">${L('Experimental', 'تجريبي')}</span></dd>
      <dt>${L('Tools', 'الأدوات')}</dt><dd class="ltr" style="text-align:start">${Y.machine.tools.map((x) => x.n).join(' · ')}</dd></dl>
      <p class="hint" style="margin-top:10px">${ic('lock', 'sm')} ${L('Agents run on your own subscriptions. YallaFlow never asks for API keys.', 'يعمل الوكلاء باشتراكاتك أنت. لا يطلب YallaFlow مفاتيح API أبدًا.')}</p>`;
  }
  S.home = () => {
    if (ui.first) return S.first();
    const projRows = Y.projects.map((p) => {
      const stt = { you: ['you', L('Needs you', 'بانتظارك')], fail: ['fail', L('Needs a fix', 'تحتاج إصلاحًا')], setup: ['you', L('Setting up', 'قيد الإعداد')], empty: ['new', L('Not started', 'لم يبدأ')], ok: ['done', L('All clear', 'لا شيء معلق')] }[p.status];
      return `<tr class="click" data-act="switch-proj" data-id="${p.id}" data-goto="workspace" tabindex="0">
        <td><span style="display:flex;gap:10px;align-items:center"><span class="pmark ${p.id}">${p.name[0]}</span><span><b style="font-weight:500">${esc(p.name)}</b><br><span class="muted" style="font-size:12px">${esc(t(p.desc))}</span></span></span></td>
        <td><span class="st ${stt[0]}">${stt[1]}</span>${p.mode === 'monitor' ? ` <span class="tag">${L('Monitor', 'متابعة')}</span>` : ''}</td>
        <td class="num hide-m">${p.open}</td><td class="hide-m">${p.agent ? prov(p.agent.provider) : '<span class="muted">—</span>'}</td>
        <td class="hide-m">${p.memory.facts ? `${p.memory.facts} ${L('facts', 'حقيقة')}${p.memory.care ? ` · <span style="color:var(--c-you)">${p.memory.care} ${L('need care', 'تحتاج عناية')}</span>` : ''}` : '<span class="muted">—</span>'}</td>
        <td class="meta muted hide-m" style="white-space:nowrap">${esc(t(p.last))}</td></tr>`;
    }).join('');
    return `<div class="page wide" style="max-width:1240px">
      <div class="pagehead"><div class="grow"><h1 class="h1" tabindex="-1">${L('Inbox', 'الوارد')}</h1><p>${L('Good morning, Mariam. 5 things across 3 projects need you.', 'صباح الخير يا مريم. 5 أمور في 3 مشاريع بانتظارك.')}</p></div>
        <div class="seg hide-m" role="group" aria-label="${L('Inbox filter', 'تصفية الوارد')}"><button type="button" aria-pressed="true">${L('Needs you', 'بانتظارك')} 5</button><button type="button" aria-pressed="false" data-act="go" data-screen="agents">${L('Agents', 'الوكلاء')} 4</button></div></div>
      <div class="cols"><div>
        <section class="section"><div class="sechead"><h2>${L('Needs you', 'بانتظارك')}</h2><span class="n">5</span></div>${inboxRows()}</section>
        <section class="section"><div class="sechead"><h2>${L('Waiting on agents', 'بانتظار الوكلاء')}</h2><span class="n">2</span></div>
          <ul class="rows">
            <button type="button" class="row" data-act="go" data-screen="agents" data-state="interrupted">${glyphIc('paused')}<span class="two"><b>${L('Claude Code stopped mid-step — resume from the handoff', 'توقف Claude Code في منتصف خطوة — تابع من التسليم')}</b><span>${esc(t(item('PF-0239').title))}</span></span>${idc('PF-0239')}<span class="btn sm" aria-hidden="true">${L('Resume', 'متابعة')}</span></button>
            <button type="button" class="row" data-act="go" data-screen="merge" data-state="conflict">${glyphIc('fail')}<span class="two"><b>${L('Merge blocked: 2 files conflict with main', 'الدمج متوقف: ملفان متعارضان مع main')}</b><span>lane-3 · ${esc(t(item('PF-0237').title))}</span></span>${idc('PF-0237')}<span class="btn sm" aria-hidden="true">${L('Review', 'مراجعة')}</span></button>
          </ul></section>
        <section class="section"><div class="sechead"><h2>${L('All projects', 'كل المشاريع')}</h2><span class="n">${Y.projects.length}</span><span class="end"><button type="button" class="btn sm" data-act="ob-start" data-flow="existing">${ic('folder')}<span>${L('Add existing folder', 'إضافة مجلد موجود')}</span></button><button type="button" class="btn sm" data-act="ob-start" data-flow="new">${ic('plus')}<span>${L('New project', 'مشروع جديد')}</span></button></span></div>
          <div class="tblwrap"><table class="tbl"><thead class="sr"><tr><th>${L('Project', 'المشروع')}</th><th>${L('Status', 'الحالة')}</th><th>${L('Open', 'مفتوحة')}</th><th>${L('Agent', 'الوكيل')}</th><th>${L('Memory', 'الذاكرة')}</th><th>${L('Last activity', 'آخر نشاط')}</th></tr></thead><tbody>${projRows}</tbody></table></div></section>
      </div>
      <aside class="aside">${checklist()}
        <section class="section"><div class="sechead"><h2>${L('Since yesterday', 'منذ أمس')}</h2></div>${digest()}</section>
        <section class="section"><div class="sechead"><h2>${L('This machine', 'هذا الجهاز')}</h2><span class="end"><button type="button" class="link" data-act="go" data-screen="settings">${L('Manage', 'إدارة')}</button></span></div>${machineBlock()}</section>
      </aside></div></div>`;
  };
  S.first = () => `<div class="welcome">
      <h1 tabindex="-1">${L('Welcome to YallaFlow', 'مرحبًا بك في YallaFlow')}</h1>
      <p>${L('Your AI agents do the work. YallaFlow keeps the plan, the proof and the project memory — and asks you only for the decisions that are yours.', 'وكلاؤك ينفّذون العمل. ويحفظ YallaFlow الخطة والدليل وذاكرة المشروع، ولا يسألك إلا عن القرارات التي تخصك.')}</p>
      <div role="list">
        <button type="button" class="intent" data-act="ob-start" data-flow="new" role="listitem"><span class="ico">${ic('plus')}</span><span><b>${L('Start a new project', 'ابدأ مشروعًا جديدًا')}</b><span>${L('Describe the idea; your agent proposes the stack and the first work.', 'صِف الفكرة، ويقترح الوكيل التقنيات وأول مهمة.')}</span></span>${kb('N')}</button>
        <button type="button" class="intent" data-act="ob-start" data-flow="existing" role="listitem"><span class="ico">${ic('folder')}</span><span><b>${L('Set up YallaFlow in an existing folder', 'إعداد YallaFlow في مجلد موجود')}</b><span>${L('See every file that will change first. Your agent then drafts what it understood for you to approve.', 'اطّلع أولًا على كل ملف سيتغيّر. ثم يكتب الوكيل مسودة لما فهمه لتوافق عليها.')}</span></span>${kb('E')}</button>
        <button type="button" class="intent" data-act="toast" data-msg="monitor" role="listitem"><span class="ico">${ic('eye')}</span><span><b>${L('Monitor a team project', 'تابع مشروع فريق')}</b><span>${L('Read-only: follow work, verification and memory without changing anything.', 'قراءة فقط: تابع العمل والتحقق والذاكرة دون تغيير أي شيء.')}</span></span>${kb('M')}</button>
      </div>
      <div class="machine">
        <div class="line"><b style="color:var(--c-text-2);font-weight:500">${L('This machine', 'هذا الجهاز')}</b></div>
        <div class="line"><span class="st done">Codex ${Y.machine.codex.installed} · ${esc(t(Y.machine.codex.signedIn))}</span></div>
        <div class="line"><span class="st done">Claude Code ${Y.machine.claude.installed} · ${esc(t(Y.machine.claude.signedIn))}</span><span class="tag">${L('Experimental', 'تجريبي')}</span></div>
        <div class="line">${ic('lock', 'sm')}<span>${L('Agents use your subscriptions. No API keys, no API billing.', 'يستخدم الوكلاء اشتراكاتك. لا مفاتيح API ولا فوترة API.')}</span></div>
      </div></div>`;

  // ---- Workspace ----
  function itemRow(it, opts = {}) {
    return `<button type="button" class="row" data-act="open-item" data-id="${it.id}">${glyphIc(it.state)}${idc(it.id)}<span class="t">${esc(t(it.title))}</span>${it.state === 'you' || it.state === 'fail' ? '' : ''}<span class="hide-m">${meter(it)}</span><span class="hide-m" style="min-width:118px">${stl(it.state)}</span>${opts.noAgent ? '' : `<span class="hide-m" style="min-width:104px">${prov(it.agent)}</span>`}<span class="meta hide-sm" style="min-width:76px;text-align:end">${esc(t(it.last))}</span></button>`;
  }
  S.workspace = () => {
    if (ui.proj === 'nawa') return S.wsEmpty();
    const p = project();
    const open = allItems().filter((i) => i.state !== 'done' && i.state !== 'held').map((i) => item(i.id));
    const needs = open.filter((i) => i.state === 'you' || i.state === 'fail');
    const groups = [['active', L('In progress', 'قيد التنفيذ'), ['active', 'agent', 'paused']], ['queued', L('Up next', 'التالي'), ['queued', 'new']]];
    return `<div class="page wide" style="max-width:1240px">
      <div class="pagehead"><div class="grow"><h1 class="h1" tabindex="-1" style="display:flex;gap:10px;align-items:center"><span class="pmark ${p.id}">${p.name[0]}</span>${esc(p.name)}</h1>
        <p>${esc(t(p.desc))} · <span class="ltr mono">${esc(p.path)}</span> · ${ic('branch', 'sm')} <span class="ltr mono">${esc(p.branch)}</span></p></div>
        <span class="st done">${L('Ready', 'جاهز')}</span><span class="tag">${L('Team', 'فريق')}</span>
        <button type="button" class="btn sm" data-act="go" data-screen="board">${ic('board')}<span>${L('Open board', 'فتح اللوحة')}</span></button></div>
      <div class="cols"><div>
        ${needs.length ? `<section class="section"><div class="sechead"><h2>${L('Needs you', 'بانتظارك')}</h2><span class="n">${needs.length + (ui.perm === 'pending' ? 1 : 0)}</span></div><ul class="rows">
          ${needs.map((it) => `<button type="button" class="row" data-act="${it.id === 'PF-0238' ? 'go' : it.state === 'fail' ? 'go' : 'open-item'}" data-id="${it.id}" ${it.id === 'PF-0238' ? 'data-screen="item" data-state="approval"' : it.state === 'fail' ? 'data-screen="verify" data-state="failed"' : ''}>${glyphIc(it.state)}<span class="two"><b>${esc(t(it.next))}</b><span>${esc(t(it.title))}</span></span>${idc(it.id)}<span class="btn sm ${it.state === 'you' ? 'primary' : ''}" aria-hidden="true">${it.state === 'you' ? L('Review', 'مراجعة') : L('Open run', 'فتح التشغيل')}</span></button>`).join('')}
          ${ui.perm === 'pending' ? `<button type="button" class="row" data-act="go" data-screen="chat" data-state="working">${glyphIc('you')}<span class="two"><b>${L('Codex asks to run a migration on the testing database', 'يطلب Codex تشغيل ترحيل على قاعدة بيانات الاختبار')}</b><span>${esc(t(item('PF-0241').title))}</span></span>${idc('PF-0241')}<span class="btn sm" aria-hidden="true">${L('Decide', 'قرّر')}</span></button>` : ''}
        </ul></section>` : ''}
        <section class="section"><div class="sechead"><h2>${L('Agents now', 'الوكلاء الآن')}</h2><span class="end"><button type="button" class="link" data-act="go" data-screen="agents">${L('All runs', 'كل التشغيلات')}</button></span></div><ul class="rows">
          <button type="button" class="row" data-act="go" data-screen="chat">${prov('codex')}<span class="t">${L('Implementing step 3 of 5 — credit-note numbering', 'ينفّذ الخطوة 3 من 5 — ترقيم إشعارات الدائن')}</span>${idc('PF-0241')}<span class="st active live hide-m">${L('Working · 32 min', 'يعمل · 32 دقيقة')}</span></button>
          <button type="button" class="row" data-act="go" data-screen="agents" data-state="interrupted">${prov('claude')}<span class="t">${L('Stopped at its usage limit — handoff recorded', 'توقف عند حد الاستخدام — سُجّل التسليم')}</span>${idc('PF-0239')}<span class="st wait hide-m">${ui.resumed ? L('Resumed', 'استُؤنفت') : L('Interrupted', 'متوقفة')}</span></button>
          <button type="button" class="row" data-act="go" data-screen="queue">${ic('branch')}<span class="t">${L('3 parallel workspaces · 1 ready to merge · 1 conflict', '3 مساحات عمل موازية · واحدة جاهزة للدمج · تعارض واحد')}</span><span class="st you hide-m">${L('1 needs review', 'واحدة تحتاج مراجعة')}</span></button>
        </ul></section>
        <section class="section"><div class="sechead"><h2>${L('Open work', 'العمل المفتوح')}</h2><span class="n">${open.length}</span><span class="end"><button type="button" class="link" data-act="go" data-screen="board">${L('Board', 'اللوحة')}</button></span></div>
          ${groups.map((g) => { const its = open.filter((i) => g[2].includes(i.state)); return its.length ? `<div class="group-h">${g[1]}<span class="n">${its.length}</span></div><ul class="rows">${its.map((i) => itemRow(i)).join('')}</ul>` : ''; }).join('')}
        </section>
      </div>
      <aside class="aside">
        <section class="section"><div class="sechead"><h2>${L('Since you were last here', 'منذ زيارتك الأخيرة')}</h2></div>${digest()}</section>
        <section class="section"><div class="sechead"><h2>${L('Project memory', 'ذاكرة المشروع')}</h2><span class="end"><button type="button" class="link" data-act="go" data-screen="memory">${L('Open', 'فتح')}</button></span></div>
          <dl class="kv"><dt>${L('Understanding', 'الفهم')}</dt><dd><span class="st done">${L('Established', 'مُعتمد')}</span></dd><dt>${L('Facts', 'الحقائق')}</dt><dd>86</dd><dt>${L('Need care', 'تحتاج عناية')}</dt><dd><span class="st you">4</span></dd></dl></section>
        <section class="section"><div class="sechead"><h2>${L('Services', 'الخدمات')}</h2><span class="end"><button type="button" class="link" data-act="go" data-screen="services">${L('Open', 'فتح')}</button></span></div>
          <dl class="kv"><dt>${L('Running', 'تعمل')}</dt><dd>${Object.values(ui.svc).filter((s) => s.state === 'running').length}</dd><dt>${L('Failed', 'فشلت')}</dt><dd>${ui.svc.queue && ui.svc.queue.state === 'failed' ? `<span class="st fail">${L('Queue worker', 'عامل الطابور')}</span>` : '0'}</dd><dt>${L('Approval', 'الموافقة')}</dt><dd>${ui.svc.redis && !ui.svc.redis.approved ? `<span class="st you">${L('1 command waits', 'أمر واحد ينتظر')}</span>` : L('All approved', 'تمت الموافقة على الكل')}</dd></dl></section>
      </aside></div></div>`;
  };
  S.wsEmpty = () => {
    const p = Y.projects.find((x) => x.id === 'nawa');
    const ready = [[true, L('Project folder created', 'تم إنشاء مجلد المشروع'), '~/work/nawa'], [true, L('Agent connected', 'الوكيل متصل'), 'Codex'], [true, L('Product idea recorded', 'تم تسجيل فكرة المنتج'), ''], [false, L('First piece of work', 'أول مهمة'), ''], [false, L('Run the app', 'تشغيل التطبيق'), L('after the first change', 'بعد أول تغيير')]];
    return `<div class="page wide" style="max-width:1240px">
      <div class="pagehead"><div class="grow"><h1 class="h1" tabindex="-1" style="display:flex;gap:10px;align-items:center"><span class="pmark nawa">N</span>Nawa</h1><p>${esc(t(p.desc))} · <span class="ltr mono">${esc(p.path)}</span></p></div><span class="st new">${L('Nothing recorded yet', 'لم يُسجَّل شيء بعد')}</span></div>
      <div class="cols"><div>
        <section class="section" style="padding:var(--sp-8) 0;border-block:1px solid var(--c-line)">
          <h2 class="h2" style="font-size:17px;margin-bottom:6px">${L('Describe the first piece of work', 'صِف أول مهمة')}</h2>
          <p class="sub" style="margin:0 0 16px;max-width:560px">${L('Say what should exist when it is done. Your agent understands, plans and builds it, and stops for the decisions that are yours.', 'قل ما الذي يجب أن يكون موجودًا عند الانتهاء. يفهم الوكيل ويخطّط وينفّذ، ويتوقف عند القرارات التي تخصك.')}</p>
          <div class="composer" style="position:static;border:0;padding:0"><div class="box"><label class="sr" for="first-work">${L('First piece of work', 'أول مهمة')}</label><textarea id="first-work" rows="3" placeholder="${L('e.g. Clients can pick a free 30-minute slot and get a WhatsApp confirmation', 'مثال: يستطيع العميل اختيار موعد متاح لمدة 30 دقيقة ويصله تأكيد عبر واتساب')}"></textarea>
            <div class="bar">${prov('codex')}<span>${L('· classifies type and size for you', '· يصنّف النوع والحجم نيابةً عنك')}</span><span class="end">${btn(L('Create work', 'إنشاء العمل'), 'create-first', { cls: 'primary', busy: 'createFirst', busyLabel: L('Creating…', 'جارٍ الإنشاء…') })}</span></div></div></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px"><span class="muted" style="font-size:12.5px;align-self:center">${L('Or start from:', 'أو ابدأ من:')}</span>
            ${[L('Booking data model', 'نموذج بيانات الحجز'), L("Barber's day view", 'عرض يوم الحلاق'), L('WhatsApp reminders', 'تذكيرات واتساب')].map((s) => `<button type="button" class="chip" data-act="suggest" data-text="${esc(s)}">${ic('plus', 'sm')}${s}</button>`).join('')}</div>
        </section>
        <section class="section"><div class="sechead"><h2>${L('Open work', 'العمل المفتوح')}</h2><span class="n">0</span></div><p class="muted" style="font-size:13px;padding:14px 8px">${L('No work items yet. They will appear here with their station and whose turn it is.', 'لا توجد مهام بعد. ستظهر هنا مع محطتها ولمن الدور.')}</p></section>
      </div>
      <aside class="aside">
        <section class="section well"><h2 class="h2" style="font-size:13.5px">${L('Readiness', 'الجاهزية')}</h2><div class="progress" style="margin-top:10px"><span style="width:60%"></span></div>
          <ul class="checklist">${ready.map((r) => `<li class="${r[0] ? 'ok' : ''}"><span class="box">${r[0] ? ic('check') : ''}</span><span><span class="lbl">${r[1]}</span>${r[2] && !r[0] ? `<br><span class="muted" style="font-size:12px">${r[2]}</span>` : ''}</span></li>`).join('')}</ul></section>
        <section class="section"><div class="sechead"><h2>${L('How work moves', 'كيف يتقدم العمل')}</h2></div>
          <ol class="plan">${Y.stations.map((s, i) => `<li><span class="pbox" style="font-size:10px;border-radius:50%">${i + 1}</span><span class="t"><b style="font-weight:500">${esc(t(s.name))}</b> <span class="muted">— ${esc(t(s.gives))}</span></span></li>`).join('')}</ol></section>
      </aside></div></div>`;
  };

  // ---- Board / list ----
  function filtered() {
    const f = ui.filter;
    return allItems().map((i) => item(i.id)).filter((i) => f === 'all' || i.state === f);
  }
  S.board = () => {
    const its = filtered();
    const count = (s) => allItems().filter((i) => item(i.id).state === s).length;
    const chips = [['all', L('All', 'الكل'), allItems().length], ['you', t(Y.states.you.label), count('you')], ['active', t(Y.states.active.label), count('active')], ['fail', t(Y.states.fail.label), count('fail')], ['paused', t(Y.states.paused.label), count('paused')], ['queued', t(Y.states.queued.label), count('queued')]];
    const toolbar = `<div class="toolbar">
      <div class="seg" role="group" aria-label="${L('View', 'العرض')}"><button type="button" data-act="view" data-v="board" aria-pressed="${ui.view === 'board'}">${ic('board', 'sm')}${L('Board', 'لوحة')}</button><button type="button" data-act="view" data-v="list" aria-pressed="${ui.view === 'list'}">${ic('list', 'sm')}${L('List', 'قائمة')}</button></div>
      <span style="width:1px;height:20px;background:var(--c-line)" class="hide-m"></span>
      ${chips.map((c) => `<button type="button" class="chip ${c[0] !== 'all' && c[0] !== 'you' ? 'hide-m' : ''}" data-act="filter" data-f="${c[0]}" aria-pressed="${ui.filter === c[0]}">${c[1]}<span class="n">${c[2]}</span></button>`).join('')}
      <span style="margin-inline-start:auto" class="muted hide-m">${kb('V')} ${L('toggle view', 'تبديل العرض')}</span></div>`;
    let body;
    if (ui.view === 'board') {
      const cols = [{ key: 'new', name: L('New', 'جديدة'), gives: '', f: (i) => i.state === 'new' }]
        .concat(Y.stations.map((s, n) => ({ key: s.key, name: t(s.name), gives: t(s.gives), f: (i) => i.station === n && i.state !== 'new' && i.state !== 'done' })))
        .concat([{ key: 'done', name: L('Done', 'مكتملة'), gives: '', f: (i) => i.state === 'done' }]);
      body = `<div class="board" role="list">${cols.map((c) => { const ci = its.filter(c.f); return `<section class="col" role="listitem" aria-label="${esc(c.name)}"><div class="colhead">${c.name}<span class="n">${ci.length}</span>${c.gives ? `<span class="gives">${c.gives}</span>` : ''}</div><div class="colbody">
        ${ci.map((i) => `<button type="button" class="card ${i.state === 'you' ? 'you' : i.state === 'fail' ? 'fail' : ''}" data-act="open-item" data-id="${i.id}"><span class="top">${idc(i.id)}<span style="margin-inline-start:auto">${i.agent ? `<span class="prov ${i.agent}"><i>${i.agent === 'codex' ? 'Cx' : 'Cl'}</i></span>` : ''}</span></span><span class="title">${esc(t(i.title))}</span><span class="bot">${stl(i.state)}${i.lane ? `<span class="tag">${i.lane}</span>` : ''}</span></button>`).join('') || `<div class="colempty">${L('Nothing here', 'لا شيء هنا')}</div>`}
        ${c.key === 'new' ? `<button type="button" class="addcard" data-act="new-work">${ic('plus', 'sm')}${L('New work', 'عمل جديد')}</button>` : ''}</div></section>`; }).join('')}</div>`;
    } else {
      const groups = [{ n: L('New', 'جديدة'), f: (i) => i.state === 'new' }].concat(Y.stations.map((s, n) => ({ n: t(s.name), f: (i) => i.station === n && i.state !== 'new' && i.state !== 'done' }))).concat([{ n: L('Done', 'مكتملة'), f: (i) => i.state === 'done' }]);
      body = `<div>${groups.map((g) => { const gi = its.filter(g.f); return gi.length ? `<div class="group-h">${g.n}<span class="n">${gi.length}</span></div><ul class="rows">${gi.map((i) => itemRow(i)).join('')}</ul>` : ''; }).join('')}</div>`;
    }
    return `<div class="page wide"><div class="pagehead"><div class="grow"><h1 class="h1" tabindex="-1">${L('Workflow', 'سير العمل')}</h1><p>${L('Understand → Decide → Change → Verify → Remember', 'الفهم ← القرار ← التغيير ← التحقق ← التذكّر')}</p></div></div>${toolbar}${body}</div>`;
  };

  // ---- Work item (split) ----
  function listColumn(title, rows) { return `<div class="list" aria-label="${esc(title)}"><div class="listhead"><b>${title}</b><span>${rows.length}</span></div>${rows.join('')}</div>`; }
  function itemListRows() {
    return allItems().map((i) => item(i.id)).filter((i) => i.state !== 'done').map((i) => `<button type="button" class="lrow" data-act="sel-item" data-id="${i.id}" ${ui.item === i.id ? 'aria-current="true"' : ''}>${glyphIc(i.state)}<span class="m">${idc(i.id)} ${meter(i)}</span><span class="x">${esc(t(i.last))}</span><span class="t">${esc(t(i.title))}</span></button>`);
  }
  function itemMenu(it) {
    const pinned = ui.pinned.includes(it.id);
    return `<div class="menu" role="menu" style="top:32px;inset-inline-end:0">
      <button type="button" role="menuitem" class="mi" data-act="go" data-screen="chat">${ic('chat')}<span>${L('Open conversation', 'فتح المحادثة')}</span>${kb('A')}</button>
      <button type="button" role="menuitem" class="mi" data-act="pin" data-id="${it.id}">${ic('pin')}<span>${pinned ? L('Unpin', 'إلغاء التثبيت') : L('Pin to sidebar', 'تثبيت في الشريط الجانبي')}</span>${kb('P')}</button>
      <button type="button" role="menuitem" class="mi" data-act="copy-id" data-id="${it.id}">${ic('copy')}<span>${L('Copy ID', 'نسخ المعرّف')}</span>${kb(MOD, '.')}</button>
      <div class="msep"></div>
      <button type="button" role="menuitem" class="mi" data-act="go" data-screen="queue">${ic('queue')}<span>${L('Add to queue', 'إضافة إلى الطابور')}</span></button>
      <button type="button" role="menuitem" class="mi" data-act="go" data-screen="queue">${ic('branch')}<span>${L('Run in a parallel workspace', 'تشغيل في مساحة عمل موازية')}</span></button>
      <button type="button" role="menuitem" class="mi" data-act="switch-agent">${ic('agent')}<span>${L('Switch agent…', 'تبديل الوكيل…')}</span><span class="sub">${it.agent === 'claude' ? 'Codex' : 'Claude Code'}</span></button>
      <div class="msep"></div>
      <button type="button" role="menuitem" class="mi" data-act="toast" data-msg="hold">${ic('hold')}<span>${L('Put on hold', 'تعليق')}</span>${kb('H')}</button>
      <button type="button" role="menuitem" class="mi danger" data-act="toast" data-msg="close">${ic('x')}<span>${L('Close without delivery…', 'إغلاق دون تسليم…')}</span></button>
    </div>`;
  }
  function nextBox(it) {
    const map = {
      you: { who: L('Your turn', 'دورك'), cls: 'you', a: btn(L('Review specification', 'مراجعة المواصفات'), 'open-gate', { cls: 'primary', kbd: ['R'] }) },
      fail: { who: L('Your turn · needs a fix', 'دورك · تحتاج إصلاحًا'), cls: 'fail', a: btn(L('Open run V-016', 'فتح التشغيل V-016'), 'go', { data: 'data-screen="verify" data-state="failed"' }) + btn(L('Ask the agent to fix', 'اطلب من الوكيل الإصلاح'), 'ask-fix', { cls: 'primary', busy: 'askfix' }) },
      active: { who: L("Agent's turn · working", 'دور الوكيل · يعمل'), cls: '', a: btn(L('Open conversation', 'فتح المحادثة'), 'go', { data: 'data-screen="chat"', cls: 'primary', kbd: ['A'] }) },
      paused: { who: L('Interrupted', 'متوقفة'), cls: 'you', a: btn(L('Resume from handoff', 'متابعة من التسليم'), 'go', { cls: 'primary', data: 'data-screen="agents" data-state="interrupted"' }) },
      queued: { who: L('Queued', 'في الطابور'), cls: '', a: btn(L('Open queue', 'فتح الطابور'), 'go', { data: 'data-screen="queue"' }) },
      new: { who: L("Agent's turn", 'دور الوكيل'), cls: '', a: btn(L('Let the agent classify', 'دع الوكيل يصنّف'), 'classify', { cls: 'primary', busy: 'classify' }) },
      agent: { who: L("Agent's turn", 'دور الوكيل'), cls: '', a: it.lane ? btn(L('Review & merge', 'المراجعة والدمج'), 'go', { cls: 'primary', data: `data-screen="merge" data-state="${it.conflict ? 'conflict' : 'default'}"` }) : '' },
      held: { who: L('On hold', 'معلّقة'), cls: '', a: btn(L('Resume work', 'استئناف العمل'), 'toast', { data: 'data-msg="resume-hold"' }) },
      done: { who: L('Done', 'مكتملة'), cls: '', a: '' }
    }[it.state] || { who: '', cls: '', a: '' };
    return `<div class="next ${map.cls}"><div class="grow"><span class="who">${map.who}</span><span class="what">${esc(t(it.next))}</span></div><div style="display:flex;gap:8px;flex-wrap:wrap">${map.a}</div></div>`;
  }
  function stepper(it) {
    const tone = it.state === 'you' ? 'you' : it.state === 'fail' ? 'fail' : '';
    return `<ol class="stepper" style="list-style:none;padding:0" aria-label="${L('Stations', 'المحطات')}">${Y.stations.map((s, i) => `<li class="step ${i < it.station ? 'done' : i === it.station ? 'cur ' + tone : ''}" ${i === it.station ? 'aria-current="step"' : ''}><span class="bar"></span><b>${esc(t(s.name))}</b><span>${i < it.station ? L('Done', 'تم') : i === it.station ? (it.state === 'you' ? L('Your decision', 'قرارك') : it.state === 'fail' ? L('Failed', 'فشل') : L('Now', 'الآن')) : esc(t(s.gives))}</span></li>`).join('')}</ol>`;
  }
  function threadFor(it, full) {
    const D = Y.detail;
    if (it.id !== 'PF-0241') {
      const msgs = it.id === 'PF-0238'
        ? [{ who: 'agent', at: '09:40', text: T('Context discovered: DashboardTotals sums every invoice into one number. The specification is ready and waits for your decision.', 'تم اكتشاف السياق: DashboardTotals يجمع كل الفواتير في رقم واحد. المواصفات جاهزة وتنتظر قرارك.') }]
        : [{ who: 'agent', at: '—', text: it.next }];
      return `<div class="thread">${it.station > 0 ? `<div class="event cp"><span class="dot"></span>${L('Checkpoint', 'نقطة تحقق')}: ${esc(t(Y.stations[0].name))} ${L('completed', 'اكتملت')}</div>` : ''}${msgs.map((m) => msgHtml(m, it.agent || 'codex')).join('')}${it.id === 'PF-0238' && !ui.gateDone ? `<div class="event"><span class="dot" style="border-color:var(--c-you-dot)"></span>${L('Waiting for your decision on the specification', 'بانتظار قرارك بشأن المواصفات')}</div>` : ''}</div>${composer(it)}`;
    }
    const parts = [];
    parts.push(`<div class="event cp"><span class="dot"></span>${esc(t(D.checkpoints[0].label))} · <span>${esc(t(D.checkpoints[0].at))}</span></div>`);
    Y.chat.forEach((m, i) => {
      if (m.who === 'steps') parts.push(stepsHtml(m.items, false));
      else if (m.who === 'permission') parts.push(permHtml(m));
      else parts.push(msgHtml(m, 'codex'));
      if (i === 1) parts.push(`<div class="event cp"><span class="dot"></span>${esc(t(D.checkpoints[1].label))} · <span>${esc(t(D.checkpoints[1].at))}</span></div>`);
    });
    ui.chatExtra.forEach((m) => parts.push(m.who === 'steps' ? stepsHtml(m.items, true) : msgHtml(m, 'codex')));
    if (ui.working && ui.perm !== 'denied') {
      parts.push(stepsHtml(X.stepsWorking, true, true));
    }
    if (ui.typing || (ui.working && ui.perm === 'pending')) parts.push(`<div class="event" aria-live="polite"><span class="typing" aria-hidden="true"><i></i><i></i><i></i></span>${ui.typing ? L('Codex is replying…', 'Codex يكتب الرد…') : L('Codex is working · writing tests while it waits for you', 'Codex يعمل · يكتب الاختبارات أثناء انتظارك')}</div>`);
    return `<div class="thread">${parts.join('')}</div>${composer(it)}`;
  }
  function msgHtml(m, p) {
    const agent = m.who === 'agent';
    return `<div class="msg"><span class="av ${agent ? 'agent' : ''}" aria-hidden="true">${agent ? (p === 'codex' ? 'Cx' : 'Cl') : Y.user.initials}</span><div><div class="mh"><b>${agent ? (p === 'codex' ? 'Codex' : 'Claude Code') : L('You', 'أنت')}</b><time>${esc(m.at)}</time></div><div class="mb">${esc(t(m.text))}</div></div></div>`;
  }
  function stepsHtml(items, open, live) {
    const counts = {}; items.forEach((s) => { counts[s.kind] = (counts[s.kind] || 0) + 1; });
    const kind = { read: L('Read', 'قراءة'), run: L('Ran', 'تشغيل'), edit: L('Edited', 'تعديل') };
    const sum = Object.entries(counts).map(([k, n]) => `${kind[k]} ${n}`).join(' · ');
    return `<details class="steps" ${open ? 'open' : ''}><summary>${ic('right', 'sm chev')}<span>${items.length} ${L('steps', 'خطوات')}</span><span class="muted">· ${sum}</span>${live ? `<span class="st active live" style="margin-inline-start:auto">${L('running', 'يعمل')}</span>` : `<span class="st done" style="margin-inline-start:auto">${L('ok', 'تم')}</span>`}</summary>
      <ol>${items.map((s) => `<li><span class="k">${kind[s.kind]}</span><code>${esc(s.text)}</code>${s.ok === null ? '<span class="spin" style="width:10px;height:10px;border-width:1.5px" aria-label="running"></span>' : `<span class="add" aria-label="ok">${ic('check', 'sm')}</span>`}</li>`).join('')}</ol></details>`;
  }
  function permHtml(m) {
    if (ui.perm !== 'pending') {
      return `<div class="perm resolved"><div class="ph">${ic(ui.perm === 'allowed' ? 'check' : 'x', 'sm')}${ui.perm === 'allowed' ? L('Allowed once by you · 10:36', 'سمحت مرة واحدة · 10:36') : L('Denied by you · 10:36', 'رفضتَ الطلب · 10:36')}</div><pre>${esc(m.tool)}</pre></div>`;
    }
    return `<div class="perm" role="group" aria-labelledby="perm-h"><div class="ph" id="perm-h">${ic('lock', 'sm')}${L('Permission requested', 'طلب إذن')} · <span style="font-weight:400">${m.at}</span></div>
      <pre>${esc(m.tool)}</pre><p>${esc(t(m.why))}</p>
      <div class="acts">${btn(L('Allow once', 'اسمح مرة واحدة'), 'perm-allow', { cls: 'primary', busy: 'perm', busyLabel: L('Allowing…', 'جارٍ السماح…') })}${btn(L('Deny', 'رفض'), 'perm-deny')}<span class="hint">${L('The agent waits. Nothing runs until you decide.', 'الوكيل ينتظر. لن يُشغَّل شيء حتى تقرّر.')}</span></div></div>`;
  }
  function composer(it) {
    const pv = it.agent || 'codex';
    return `<div class="composer"><div class="box"><label class="sr" for="composer">${L('Message the agent', 'رسالة إلى الوكيل')}</label><textarea id="composer" rows="2" placeholder="${L('Message', 'رسالة إلى')} ${pv === 'codex' ? 'Codex' : 'Claude Code'} ${L('about', 'بخصوص')} ${it.id}…"></textarea>
      <div class="bar"><button type="button" class="btn ghost icon sm" data-act="toast" data-msg="attach" aria-label="${L('Attach a file', 'إرفاق ملف')}">${ic('attach', 'sm')}</button>${prov(pv)}<span class="hide-m">· ${L('your subscription · asks before commands', 'اشتراكك · يستأذن قبل الأوامر')}</span>
      <span class="end"><span class="hide-m">${kb(MOD, '↵')}</span><button type="button" class="btn primary sm" data-act="send">${ic('send', 'sm')}<span>${L('Send', 'إرسال')}</span></button></span></div></div></div>`;
  }
  function overviewTab(it) {
    if (it.id === 'PF-0241') {
      const D = Y.detail;
      return `<div class="block"><h3>${L('Acceptance criteria', 'معايير القبول')}<span class="n">${D.criteria.length}</span></h3>${D.criteria.map((c) => `<div class="crit">${idc(c.id)}<span>${esc(t(c.text))}</span>${convTag(c.status)}</div>`).join('')}</div>
        <div class="block"><h3>${L('Plan', 'الخطة')}<span class="n">${L('step 3 of 5', 'الخطوة 3 من 5')}</span></h3><ol class="plan">${D.plan.map((p) => `<li class="${p.done ? 'done' : p.now ? 'now' : ''}"><span class="pbox">${p.done ? ic('check') : ''}</span><span class="t">${esc(t(p.t))}</span>${p.now ? `<span class="st active live" style="margin-inline-start:auto">${L('now', 'الآن')}</span>` : ''}</li>`).join('')}</ol></div>
        <div class="block"><h3>${L('Checkpoints', 'نقاط التحقق')}</h3>${D.checkpoints.map((c) => `<div class="file"><span class="st ${c.station === 2 ? 'active live' : 'done'}">${esc(t(Y.stations[c.station].name))}</span><span style="flex:1">${esc(t(c.summary))}</span><span class="muted">${esc(t(c.at))}</span></div>`).join('')}</div>
        <div class="block"><h3>${L('Decisions', 'القرارات')}</h3>${D.questions.map((q) => `<div class="crit">${idc(q.id)}<span>${esc(t(q.q))}<br><span class="sub">${esc(t(q.a))}</span></span><span class="tag done">${L('Answered', 'مُجاب')}</span></div>`).join('')}</div>`;
    }
    if (it.id === 'PF-0238') {
      const s = X.spec238;
      return `<div class="block"><h3>${L('Specification', 'المواصفات')} <span class="tag you">${ui.gateDone ? L('Approved', 'تمت الموافقة') : L('Waiting for your decision', 'بانتظار قرارك')}</span></h3><p class="prose">${esc(t(s.goal))}</p></div>
        <div class="block"><h3>${L('Acceptance criteria', 'معايير القبول')}<span class="n">3</span></h3>${s.criteria.map((c) => `<div class="crit">${idc(c.id)}<span>${esc(t(c.text))}</span>${convTag('na')}</div>`).join('')}</div>
        <div class="banner you"><span class="ic">${ic('alert')}</span><div class="grow">${esc(t(s.risk))}</div></div>`;
    }
    return `<div class="block"><h3>${L('Summary', 'الملخص')}</h3><dl class="kv"><dt>${L('Stage', 'المرحلة')}</dt><dd class="ltr mono" style="text-align:start">${it.stage}</dd><dt>${L('Type', 'النوع')}</dt><dd>${esc(t(Y.types[it.type]))}</dd><dt>${L('Size', 'الحجم')}</dt><dd>${esc(t(Y.scopes[it.scope]))}</dd><dt>${L('Progress', 'التقدّم')}</dt><dd>${it.completion}%</dd><dt>${L('Sources', 'المصادر')}</dt><dd>${it.sources}</dd></dl></div>`;
  }
  function itemDetail(it, mode) {
    const tabs = [['overview', L('Overview', 'نظرة عامة')], ['activity', L('Activity', 'النشاط'), it.id === 'PF-0241' ? 9 + ui.chatExtra.length : ''], ['request', L('Request', 'الطلب')], ['files', L('Files', 'الملفات'), it.id === 'PF-0241' ? 5 : ''], ['memory', L('Memory used', 'الذاكرة المستخدمة')]];
    let body = '';
    if (ui.tab === 'overview') body = overviewTab(it);
    if (ui.tab === 'activity') body = threadFor(it);
    if (ui.tab === 'request') body = it.id === 'PF-0241' ? `<p class="prose">${esc(t(Y.detail.request))}</p><div class="block" style="margin-top:16px"><h3>${L('Attachments', 'المرفقات')}</h3>${Y.detail.attachments.map((a) => `<div class="file">${ic('file')}<span class="path">${a.name}</span>${idc(a.id)}<span class="muted">${a.size} · ${esc(t(a.text))}</span></div>`).join('')}</div>` : `<p class="prose">${esc(t(it.title))}. ${esc(t(it.next))}</p>`;
    if (ui.tab === 'files') body = it.id === 'PF-0241' ? Y.detail.files.map((f) => `<div class="file">${ic('file')}<span class="path">${f.path}</span><span class="diffstat"><span class="add">+${f.add}</span> <span class="del">−${f.del}</span></span></div>`).join('') : `<p class="muted">${L('No files changed yet.', 'لم تتغير أي ملفات بعد.')}</p>`;
    if (ui.tab === 'memory') body = (it.id === 'PF-0241' ? Y.detail.memoryUsed : ['CTX-0047', 'CTX-0052', 'CTX-0066']).map((id) => { const f = Y.memory.areas.flatMap((a) => a.facts).find((x) => x.id === id); return `<div class="crit">${idc(id)}<span>${esc(t(f.text))}</span>${freshTag(f.fresh)}</div>`; }).join('');
    const pinned = ui.pinned.includes(it.id);
    return `<div class="ditem">
      <div class="dhead">
        <button type="button" class="btn ghost sm only-narrow" style="display:none" data-act="list-mode">${ic('left', 'sm flip')}${L('All work', 'كل العمل')}</button>
        ${idc(it.id)}<span>·</span><span>${esc(t(Y.types[it.type]))}</span><span>·</span><span>${esc(t(Y.scopes[it.scope]))}</span>
        <span style="margin-inline-start:auto;display:flex;gap:2px;position:relative" data-menu-root>
          <button type="button" class="btn ghost icon" data-act="pin" data-id="${it.id}" aria-pressed="${pinned}" aria-label="${pinned ? L('Unpin', 'إلغاء التثبيت') : L('Pin', 'تثبيت')}" title="${L('Pin', 'تثبيت')} (P)">${ic('pin')}</button>
          <button type="button" class="btn ghost icon" data-act="menu" data-menu="item" aria-haspopup="menu" aria-expanded="${ui.menu === 'item'}" aria-label="${L('More actions', 'إجراءات أخرى')}">${ic('more')}</button>
          ${ui.menu === 'item' ? itemMenu(it) : ''}
          <button type="button" class="btn ghost icon hide-m" data-act="go" data-screen="board" aria-label="${L('Close', 'إغلاق')}">${ic('x')}</button>
        </span></div>
      <h1 class="dtitle" tabindex="-1">${esc(t(it.title))}</h1>
      <div class="dprops">${stl(it.state)}<span class="sepd"></span>${prov(it.agent)}<span class="sepd"></span><span>${L('Stage', 'المرحلة')} <span class="ltr mono" style="font-size:11.5px">${it.stage}</span></span><span class="sepd hide-m"></span><span class="hide-m">${L('Updated', 'آخر تحديث')} ${esc(t(it.last))}</span></div>
      ${stepper(it)}${nextBox(it)}
      <div class="tabs" role="tablist">${tabs.map((x) => `<button type="button" role="tab" aria-selected="${ui.tab === x[0]}" data-act="tab" data-tab="${x[0]}">${x[1]}${x[2] ? `<span class="n">${x[2]}</span>` : ''}</button>`).join('')}</div>
      <div role="tabpanel">${body}</div></div>`;
  }
  S.item = () => {
    const it = item(ui.item) || item('PF-0241');
    return `<div class="split ${ui.listMode ? 'listmode' : ''}">${listColumn(L('Open work', 'العمل المفتوح'), itemListRows())}<div class="detail">${itemDetail(it)}</div></div>`;
  };

  // ---- Chat (item split focused on the thread) ----
  S.chat = () => {
    const it = item('PF-0241');
    const rows = Y.sessions.map((s) => `<button type="button" class="lrow" data-act="${s.item === 'PF-0241' ? 'noop' : s.lane ? 'go' : 'go'}" data-screen="${s.state === 'interrupted' ? 'agents' : s.lane ? 'merge' : 'verify'}" data-state="${s.state === 'interrupted' ? 'interrupted' : s.state === 'blocked' ? 'conflict' : s.state === 'failed' ? 'failed' : 'default'}" ${s.item === 'PF-0241' ? 'aria-current="true"' : ''}>${glyphIc({ working: 'active', interrupted: 'paused', done: 'done', blocked: 'fail', failed: 'fail' }[s.state])}<span class="m">${idc(s.item)} ${prov(s.provider)}</span><span class="x">${esc(t(s.since))}</span><span class="t">${esc(t(s.title))}</span></button>`);
    return `<div class="split">${listColumn(L('Conversations', 'المحادثات'), rows)}<div class="detail"><div class="ditem" style="max-width:820px">
      <div class="dhead">${idc(it.id)}<span>·</span>${prov('codex')}<span>·</span><span>${L('Session', 'الجلسة')} <span class="ltr mono">S-31</span></span><span class="st active live">${L('Working', 'يعمل')} · 32 ${L('min', 'دقيقة')}</span>
        <span style="margin-inline-start:auto;display:flex;gap:6px"><button type="button" class="btn sm" data-act="open-item" data-id="PF-0241">${L('Open work item', 'فتح المهمة')}</button><button type="button" class="btn sm" data-act="switch-agent">${ic('agent', 'sm')}<span class="hide-m">${L('Switch agent', 'تبديل الوكيل')}</span></button><button type="button" class="btn sm danger" data-act="toast" data-msg="stop">${ic('stop', 'sm')}<span>${L('Stop', 'إيقاف')}</span></button></span></div>
      <h1 class="dtitle" style="font-size:18px" tabindex="-1">${esc(t(it.title))}</h1>
      <div style="margin-block:-4px 14px">${meter(it)} <span class="muted" style="font-size:12.5px">${L('Change · implementing step 3 of 5', 'التغيير · ينفّذ الخطوة 3 من 5')}</span></div>
      ${threadFor(it, true)}</div></div></div>`;
  };

  // ---- Agents ----
  function subnav(cur) {
    return `<div class="tabs" role="tablist" style="margin-bottom:20px">${[['agents', L('Sessions', 'الجلسات'), 5], ['queue', L('Queue & parallel', 'الطابور والتوازي'), ''], ['merge', L('Review & merge', 'المراجعة والدمج'), 2]].map((x) => `<button type="button" role="tab" aria-selected="${cur === x[0]}" data-act="go" data-screen="${x[0]}">${x[1]}${x[2] ? `<span class="n">${x[2]}</span>` : ''}</button>`).join('')}</div>`;
  }
  S.agents = () => {
    const h = X.handoff;
    const state = (s) => ({ working: stl('active'), interrupted: ui.resumed ? `<span class="st active live">${L('Resumed', 'استُؤنفت')}</span>` : `<span class="st wait">${L('Interrupted', 'متوقفة')}</span>`, done: `<span class="st done">${L('Finished', 'اكتملت')}</span>`, blocked: `<span class="st fail">${L('Blocked', 'متوقفة')}</span>`, failed: `<span class="st fail">${L('Failed', 'فشلت')}</span>` }[s.state]);
    const ctl = (s) => ({
      working: `<button type="button" class="btn sm" data-act="go" data-screen="chat">${L('Open', 'فتح')}</button> <button type="button" class="btn sm danger" data-act="toast" data-msg="stop">${ic('stop', 'sm')}${L('Stop', 'إيقاف')}</button>`,
      interrupted: ui.resumed ? `<button type="button" class="btn sm" data-act="go" data-screen="chat">${L('Open', 'فتح')}</button>` : `<button type="button" class="btn sm primary" data-act="resume">${ic('play', 'sm')}${L('Resume', 'متابعة')}</button>`,
      done: `<button type="button" class="btn sm" data-act="go" data-screen="merge">${L('Review & merge', 'مراجعة ودمج')}</button>`,
      blocked: `<button type="button" class="btn sm" data-act="go" data-screen="merge" data-state="conflict">${L('Resolve', 'حل')}</button>`,
      failed: `<button type="button" class="btn sm" data-act="go" data-screen="verify" data-state="failed">${L('Open run', 'فتح التشغيل')}</button>`
    }[s.state]);
    const resumeCard = ui.resumed ? `<div class="banner accent"><span class="ic">${ic('play')}</span><div class="grow"><b>${L('S-29 resumed from the recorded handoff.', 'استُؤنفت S-29 من التسليم المسجّل.')}</b> ${L('Claude Code continues with “Render statement totals in the invoice currency”.', 'يتابع Claude Code مع «عرض إجماليات الكشف بعملة الفاتورة».')}</div><button type="button" class="link" data-act="go" data-screen="chat">${L('Open conversation', 'فتح المحادثة')}</button></div>` : `
      <section class="resume ${C.state === 'interrupted' ? 'focus' : ''}" aria-labelledby="resume-h">
        <div><h3 id="resume-h">${ic('pause')}${L('Interrupted session', 'جلسة متوقفة')} ${idc('S-29')}${prov('claude')}</h3>
          <p style="margin:6px 0 0;font-size:13px">${esc(t(item('PF-0239').title))} ${idc('PF-0239')} — ${esc(t(h.why))}</p></div>
        <div class="acts">${btn(L('Resume from handoff', 'متابعة من التسليم'), 'resume', { cls: 'primary', icon: 'play', busy: 'resume', busyLabel: L('Resuming…', 'جارٍ الاستئناف…') })}<button type="button" class="btn" data-act="switch-agent">${L('Continue with Codex instead', 'المتابعة مع Codex بدلًا منه')}</button>
          <button type="button" class="btn ghost" data-act="handoff" aria-expanded="${ui.handoffOpen}">${ui.handoffOpen ? L('Hide handoff', 'إخفاء التسليم') : L('Show handoff', 'عرض التسليم')}</button></div>
        ${ui.handoffOpen ? `<div class="handoff"><div><b>${L('Last checkpoint', 'آخر نقطة تحقق')}</b>${esc(t(h.last))}</div><div><b>${L('Working tree', 'شجرة العمل')}</b>${esc(t(h.tree))}</div><div><b>${L('Next action on resume', 'الإجراء التالي عند المتابعة')}</b>${esc(t(h.next))}</div></div>` : ''}
      </section>`;
    return `<div class="page wide" style="max-width:1240px">
      <div class="pagehead"><div class="grow"><h1 class="h1" tabindex="-1">${L('Agents', 'الوكلاء')}</h1><p>${L('Every session runs on your own Codex or Claude Code subscription. YallaFlow never uses API keys.', 'كل جلسة تعمل باشتراكك في Codex أو Claude Code. لا يستخدم YallaFlow مفاتيح API أبدًا.')}</p></div>
        <button type="button" class="btn" data-act="go" data-screen="settings">${ic('settings')}<span>${L('Agent setup', 'إعداد الوكلاء')}</span></button></div>
      ${subnav('agents')}${resumeCard}
      <div class="sechead" style="border:0"><h2>${L('Sessions', 'الجلسات')}</h2><span class="n">${Y.sessions.length}</span></div>
      <div class="tblwrap"><table class="tbl"><thead><tr><th>${L('Session', 'الجلسة')}</th><th>${L('Agent', 'الوكيل')}</th><th>${L('Work item', 'المهمة')}</th><th class="hide-m">${L('Project', 'المشروع')}</th><th>${L('State', 'الحالة')}</th><th class="hide-m">${L('Current step', 'الخطوة الحالية')}</th><th class="hide-m">${L('Duration', 'المدة')}</th><th><span class="sr">${L('Controls', 'التحكم')}</span></th></tr></thead><tbody>
        ${Y.sessions.map((s) => `<tr class="${s.id === 'S-29' && C.state === 'interrupted' ? 'sel' : ''}"><td>${idc(s.id)}${s.lane ? ` <span class="tag">${L('parallel', 'موازية')}</span>` : ''}</td><td>${prov(s.provider)}</td><td><span style="display:flex;gap:8px;align-items:baseline">${idc(s.item)}<span>${esc(t(s.title))}</span></span></td><td class="hide-m">${s.project}</td><td>${state(s)}</td><td class="hide-m sub">${s.id === 'S-31' && ui.perm !== 'pending' ? L('Writing numbering tests', 'يكتب اختبارات الترقيم') : esc(t(s.step))}</td><td class="hide-m muted">${esc(t(s.since))}</td><td class="actions">${ctl(s)}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="sechead section" style="border:0"><h2>${L('Agents on this machine', 'الوكلاء على هذا الجهاز')}</h2></div>
      <ul class="rows"><li class="row" style="cursor:default">${prov('codex')}<span class="t sub">${Y.machine.codex.installed} · ${Y.machine.codex.adapter} · ${esc(t(Y.machine.codex.signedIn))}</span><span class="st done">${esc(t(Y.machine.codex.tested))}</span></li>
        <li class="row" style="cursor:default">${prov('claude')}<span class="t sub">${Y.machine.claude.installed} · ${esc(t(Y.machine.claude.signedIn))}</span><span class="tag">${L('Experimental', 'تجريبي')}</span></li></ul>
    </div>`;
  };

  // ---- Queue & parallel ----
  S.queue = () => {
    const qrows = ui.qorder.map((id, n) => { const it = item(id); const running = n === 0 && !ui.qpaused; return `<li class="row" style="cursor:default" draggable="true" data-drag="${id}">
      <span class="ic" style="cursor:grab" aria-hidden="true">${ic('grip')}</span><span class="muted" style="width:18px;font-variant-numeric:tabular-nums">${n + 1}</span>${idc(id)}<span class="t">${esc(t(it.title))}</span><span class="hide-m">${meter(it)}</span>
      <span style="min-width:110px">${running ? `<span class="st active live">${L('Running', 'يعمل')}</span>` : n === 0 ? `<span class="st wait">${L('Paused', 'متوقف')}</span>` : `<span class="st wait">${L('Waiting', 'ينتظر')}</span>`}</span>
      <span style="display:flex;gap:2px"><button type="button" class="btn ghost icon sm" data-act="qmove" data-id="${id}" data-d="-1" ${n === 0 ? 'aria-disabled="true"' : ''} aria-label="${L('Move up', 'تحريك لأعلى')} ${id}">${ic('up', 'sm')}</button><button type="button" class="btn ghost icon sm" data-act="qmove" data-id="${id}" data-d="1" ${n === ui.qorder.length - 1 ? 'aria-disabled="true"' : ''} aria-label="${L('Move down', 'تحريك لأسفل')} ${id}">${ic('dn', 'sm')}</button></span></li>`; }).join('');
    const lst = { ready: `<span class="st done">${L('Ready to merge', 'جاهزة للدمج')}</span>`, conflict: `<span class="st fail">${L('Conflict', 'تعارض')}</span>`, working: `<span class="st active live">${L('Working', 'تعمل')}</span>` };
    const chk = { pass: `<span class="st done">${L('Pass', 'ناجحة')}</span>`, conflict: `<span class="st fail">${L('Blocked', 'متوقفة')}</span>`, running: `<span class="st wait">${L('Running', 'تعمل')}</span>` };
    return `<div class="page wide" style="max-width:1240px">
      <div class="pagehead"><div class="grow"><h1 class="h1" tabindex="-1">${L('Queue & parallel', 'الطابور والتوازي')}</h1><p>${L('One agent works through the queue in order. Parallel workspaces are separate Git worktrees; nothing merges without your confirmation.', 'يعمل وكيل واحد على الطابور بالترتيب. مساحات العمل الموازية هي نسخ Git منفصلة، ولا يُدمج شيء دون تأكيدك.')}</p></div></div>
      ${subnav('queue')}
      <section class="section"><div class="sechead"><h2>${L('Queue', 'الطابور')} ${idc('Q-7')}</h2>${prov('codex')}<span class="n">· ${ui.qorder.length} ${L('items', 'مهام')}</span>
        <span class="end"><label class="hint hide-m" style="display:flex;gap:6px;align-items:center"><button type="button" class="switch" role="switch" aria-checked="${ui.qBetween}" data-act="qbetween" aria-label="${L('Pause between items', 'توقف بين المهام')}"></button>${L('Pause between items', 'توقف بين المهام')}</label>
        <button type="button" class="btn sm" data-act="qpause">${ic(ui.qpaused ? 'play' : 'pause', 'sm')}<span>${ui.qpaused ? L('Continue queue', 'متابعة الطابور') : L('Pause queue', 'إيقاف الطابور مؤقتًا')}</span></button><button type="button" class="btn sm" data-act="new-work">${ic('plus', 'sm')}<span>${L('Add', 'إضافة')}</span></button></span></div>
        <ol class="rows" aria-label="${L('Queue order — drag or use the arrow buttons', 'ترتيب الطابور — اسحب أو استخدم أزرار الأسهم')}">${qrows}</ol>
        <p class="hint" style="margin-top:8px">${L('Drag rows or use ↑ ↓ to reorder. The running item finishes its current step before a new order applies.', 'اسحب الصفوف أو استخدم ↑ ↓ لإعادة الترتيب. تُكمل المهمة الجارية خطوتها الحالية قبل تطبيق الترتيب الجديد.')}</p></section>
      <section class="section"><div class="sechead"><h2>${L('Parallel workspaces', 'مساحات العمل الموازية')}</h2><span class="n">${Y.lanes.length}</span><span class="end"><button type="button" class="btn sm" data-act="toast" data-msg="lane">${ic('plus', 'sm')}<span>${L('New workspace', 'مساحة جديدة')}</span></button></span></div>
        <div class="tblwrap"><table class="tbl"><thead><tr><th>${L('Workspace', 'المساحة')}</th><th>${L('Work item', 'المهمة')}</th><th class="hide-m">${L('Branch', 'الفرع')}</th><th class="hide-m">${L('Agent', 'الوكيل')}</th><th>${L('State', 'الحالة')}</th><th class="num hide-m">${L('Files', 'الملفات')}</th><th class="num">${L('Diff', 'الفرق')}</th><th class="hide-m">${L('Checks', 'الفحوص')}</th><th class="num hide-m">${L('Tests', 'الاختبارات')}</th><th><span class="sr">${L('Actions', 'الإجراءات')}</span></th></tr></thead><tbody>
        ${Y.lanes.map((l) => `<tr class="click" data-act="go" data-screen="merge" data-state="${l.state === 'conflict' ? 'conflict' : 'default'}"><td class="mono ltr" style="font-size:12px">${l.id}</td><td><span style="display:flex;gap:8px;align-items:baseline">${idc(l.item)}<span>${esc(t(item(l.item).title))}</span></span></td><td class="hide-m" style="white-space:nowrap"><span class="mono ltr muted" style="font-size:11.5px">${l.branch}</span></td><td class="hide-m">${prov(l.provider)}</td><td>${ui.merged[l.id] ? `<span class="st done">${L('Merged', 'دُمجت')}</span>` : lst[l.state]}</td><td class="num hide-m">${l.files}</td><td class="num"><span class="diffstat"><span class="add">+${l.add}</span> <span class="del">−${l.del}</span></span></td><td class="hide-m">${chk[l.checks]}</td><td class="num hide-m mono" style="font-size:12px">${l.tests}</td><td class="actions">${l.state !== 'working' ? `<span class="btn sm" aria-hidden="true">${L('Review', 'مراجعة')}</span>` : ''}</td></tr>`).join('')}
        </tbody></table></div></section></div>`;
  };

  // ---- Merge ----
  S.merge = () => {
    const rows = Y.lanes.map((l) => `<button type="button" class="lrow" data-act="sel-lane" data-id="${l.id}" ${ui.lane === l.id ? 'aria-current="true"' : ''}>${glyphIc(ui.merged[l.id] ? 'done' : l.state === 'conflict' ? 'fail' : l.state === 'ready' ? 'done' : 'active')}<span class="m">${idc(l.id)} ${idc(l.item)}</span><span class="x diffstat"><span class="add">+${l.add}</span> <span class="del">−${l.del}</span></span><span class="t">${esc(t(item(l.item).title))}</span></button>`);
    const l = Y.lanes.find((x) => x.id === ui.lane);
    const it = item(l.item);
    let body;
    if (l.id === 'lane-3') {
      const m = Y.merge;
      body = `${ui.sentBack['lane-3'] ? `<div class="banner accent"><span class="ic">${ic('send')}</span><div class="grow"><b>${L('Sent back to Claude Code.', 'أُعيدت إلى Claude Code.')}</b> ${L('It will rebase on main, resolve both files and verify again. You will see it here when it is ready.', 'سيعيد التأسيس على main ويحل الملفين ثم يتحقق مجددًا. ستظهر هنا عندما تجهز.')}</div></div>` : `<div class="banner fail"><span class="ic">${ic('alert')}</span><div class="grow"><b>${L('Merge blocked — 2 files conflict with main.', 'الدمج متوقف — ملفان متعارضان مع main.')}</b> ${L('The console never resolves conflicts by itself. Send it back to its agent, or resolve it in your editor.', 'لا تحل وحدة التحكم التعارضات بنفسها. أعِدها إلى وكيلها، أو حلّها في محررك.')}</div></div>`}
        <div class="block"><h3>${L('Checks', 'الفحوص')}</h3>${m.checks.map((c) => `<div class="file"><span class="st ${c.ok ? 'done' : 'fail'}">${c.ok ? L('Pass', 'ناجح') : L('Fail', 'فشل')}</span><span style="flex:1">${esc(t(c.t))}</span></div>`).join('')}</div>
        <div class="block"><h3>${L('Files', 'الملفات')}<span class="n">${m.files.length}</span></h3>${m.files.map((f) => `<div class="file">${ic('file')}<span class="path">${f.path}</span>${f.conflict ? `<span class="tag fail">${L('Conflict', 'تعارض')}</span><span class="muted hide-m" style="font-size:12px">${L('with', 'مع')} <span class="ltr">${f.other}</span></span>` : f.yf ? `<span class="tag">YallaFlow</span>` : ''}<span class="diffstat"><span class="add">+${f.add}</span> <span class="del">−${f.del}</span></span></div>`).join('')}</div>
        <div class="block"><h3><span class="mono ltr" style="font-weight:500;font-size:12px">app/Support/BillingCalendar.php</span><span class="tag fail">${L('Conflict', 'تعارض')}</span></h3>
          <pre class="code" aria-label="${L('Conflict hunk', 'جزء التعارض')}">${m.hunk.map((ln, i) => { const cls = /^(<<<<<<<|=======|>>>>>>>)/.test(ln) ? 'mk' : (i > 2 && i < 4) ? 'ours' : (i > 4 && i < 6) ? 'theirs' : ''; return `<span class="ln ${cls}"><span class="no">${41 + i}</span>${esc(ln)}</span>`; }).join('')}</pre>
          <p class="hint" style="margin-top:6px">${L('Green: lane-3 (PF-0237). Blue: main (PF-0230). Yellow: conflict markers.', 'الأخضر: lane-3 ‏(PF-0237). الأزرق: main ‏(PF-0230). الأصفر: علامات التعارض.')}</p></div>
        <div class="obnav" style="margin-top:0">${btn(L('Send back to its agent', 'إعادتها إلى وكيلها'), 'sendback', { cls: 'primary', icon: 'send', dis: ui.sentBack['lane-3'] })}<button type="button" class="btn" data-act="toast" data-msg="editor">${ic('ext')}<span>${L('Open in editor', 'فتح في المحرر')}</span></button><span class="grow"></span><button type="button" class="btn" aria-disabled="true" aria-describedby="mwhy">${ic('merge')}<span>${L('Merge into main', 'دمج في main')}</span></button><span id="mwhy" class="hint">${L('Resolve the 2 conflicts first', 'حلّ التعارضين أولًا')}</span></div>`;
    } else if (l.id === 'lane-2') {
      body = `${ui.merged['lane-2'] ? `<div class="banner accent"><span class="ic">${ic('check')}</span><div class="grow"><b>${L('Merged into main.', 'دُمجت في main.')}</b> ${L('The worktree is kept until you clean it up.', 'تبقى نسخة العمل حتى تنظفها بنفسك.')}</div><button type="button" class="btn sm" data-act="toast" data-msg="cleanup">${L('Clean up', 'تنظيف')}</button></div>` : ''}
        <div class="block"><h3>${L('Checks', 'الفحوص')}<span class="n">4/4</span></h3>${X.lane2checks.map((c) => `<div class="file"><span class="st done">${L('Pass', 'ناجح')}</span><span style="flex:1">${esc(t(c.t))}</span></div>`).join('')}</div>
        <div class="block"><h3>${L('Files', 'الملفات')}<span class="n">9</span></h3>${X.lane2files.map((f) => `<div class="file">${ic('file')}<span class="path">${f.path}</span><span class="diffstat"><span class="add">+${f.add}</span> <span class="del">−${f.del}</span></span></div>`).join('')}<div class="file muted">${L('+ 3 more files', '+ 3 ملفات أخرى')}</div></div>
        <div class="obnav" style="margin-top:0">${ui.merged['lane-2'] ? '' : btn(L('Merge into main…', 'دمج في main…'), 'merge-confirm', { cls: 'primary', icon: 'merge' })}<button type="button" class="btn" data-act="sendback-2">${ic('send')}<span>${L('Send back to its agent', 'إعادتها إلى وكيلها')}</span></button><span class="grow"></span><span class="hint">${L('Merging always asks you to confirm.', 'الدمج يطلب تأكيدك دائمًا.')}</span></div>`;
    } else {
      body = `<div class="banner"><span class="ic"><span class="spin"></span></span><div class="grow">${L('Codex is still working in this workspace. Checks run when it finishes.', 'ما زال Codex يعمل في هذه المساحة. تُشغَّل الفحوص عند انتهائه.')}</div></div>
        <div class="block"><h3>${L('Checks', 'الفحوص')}</h3>${[1, 2, 3, 4].map(() => `<div class="file"><span class="sk" style="width:60px"></span><span class="sk" style="flex:1;max-width:340px"></span></div>`).join('')}</div>`;
    }
    return `<div class="split">${listColumn(L('Workspaces', 'المساحات'), rows)}<div class="detail"><div class="ditem">
      <div class="dhead">${idc(l.id)}<span>·</span>${prov(l.provider)}<span>·</span><span class="mono" dir="ltr" style="font-size:11.5px;unicode-bidi:isolate">${l.branch} <span aria-label="into">→</span> main</span></div>
      <h1 class="dtitle" tabindex="-1">${esc(t(it.title))} ${idc(it.id)}</h1>
      <div class="dprops"><span class="diffstat"><span class="add">+${l.add}</span> <span class="del">−${l.del}</span></span><span class="sepd"></span><span>${l.files} ${L('files', 'ملفات')}</span><span class="sepd"></span><span>${L('Tests', 'الاختبارات')} <span class="mono ltr">${l.tests}</span></span></div>
      <div style="height:16px"></div>${body}</div></div></div>`;
  };

  // ---- Memory ----
  function freshTag(f) { return { fresh: `<span class="st done">${L('Fresh', 'حديثة')}</span>`, stale: `<span class="st you">${L('May be stale', 'قد تكون قديمة')}</span>`, unknown: `<span class="st wait">${L('Unknown', 'غير معروف')}</span>` }[f]; }
  function confTag(c) { return { confirmed: `<span class="tag">${L('Confirmed', 'مؤكدة')}</span>`, inferred: `<span class="tag">${L('Inferred', 'مستنتجة')}</span>`, disputed: `<span class="tag fail">${L('Disputed', 'متنازع عليها')}</span>`, unresolved: `<span class="tag you">${L('Unresolved', 'غير محسومة')}</span>` }[c]; }
  S.memory = () => {
    const M = Y.memory;
    const all = M.areas.flatMap((a) => a.facts);
    const care = all.filter((f) => f.fresh === 'stale' || f.conf === 'disputed' || f.conf === 'unresolved');
    return `<div class="page wide" style="max-width:1240px">
      <div class="pagehead"><div class="grow"><h1 class="h1" tabindex="-1">${L('Overview & memory', 'النظرة العامة والذاكرة')}</h1><p>${esc(t(M.understanding.approvedBy))} · ${esc(t(M.understanding.coverage))}</p></div><span class="st done">${L('Understanding established', 'الفهم مُعتمد')}</span></div>
      <div class="stats"><div class="stat"><b>86</b><span>${L('Current facts', 'حقائق حالية')}</span></div><div class="stat"><b style="color:var(--c-you)">4</b><span>${L('Need care', 'تحتاج عناية')}</span></div><div class="stat"><b>412<span class="muted" style="font-size:14px;font-weight:400"> / 530</span></b><span>${L('Files read', 'ملفات مقروءة')}</span></div><div class="stat"><b>7</b><span>${L('Stack parts', 'مكونات التقنية')}</span></div></div>
      <div class="cols"><div>
        <p class="prose" style="max-width:720px;margin-bottom:28px">${esc(t(M.brief))}</p>
        <section class="section"><div class="sechead"><h2>${L('Needs care', 'تحتاج عناية')}</h2><span class="n">${care.length}</span></div>
          ${care.map((f) => `<div class="fact">${idc(f.id)}<span>${esc(t(f.text))}<br><span style="display:inline-flex;gap:8px;margin-top:4px">${confTag(f.conf)}${freshTag(f.fresh)}</span></span><button type="button" class="btn sm" data-act="revalidate" data-id="${f.id}">${ic('refresh', 'sm')}<span>${L('Ask agent to revalidate', 'اطلب من الوكيل إعادة التحقق')}</span></button></div>`).join('')}</section>
        ${M.areas.map((a) => `<section class="section"><div class="sechead"><h2>${esc(t(a.name))}</h2><span class="n">${a.facts.length}</span></div>${a.facts.map((f) => `<div class="fact">${idc(f.id)}<span>${esc(t(f.text))}</span><span style="display:flex;gap:8px;align-items:center">${confTag(f.conf)}<span class="hide-m">${freshTag(f.fresh)}</span></span></div>`).join('')}</section>`).join('')}
      </div><aside class="aside">
        <section class="section"><div class="sechead"><h2>${L('Stack from repository evidence', 'التقنيات من أدلة المستودع')}</h2></div>
          <table class="tbl"><tbody>${M.stack.map((s) => `<tr><td>${s.name}</td><td class="mono ltr muted" style="font-size:11.5px">${s.from}</td><td><span class="tag">${s.basis === 'declared' ? L('declared', 'مُعلنة') : L('detected', 'مُكتشفة')}</span></td></tr>`).join('')}</tbody></table></section>
        <section class="section"><div class="sechead"><h2>${L('Coverage', 'التغطية')}</h2></div><div class="progress"><span style="width:78%"></span></div><p class="hint" style="margin-top:8px">${esc(t(M.understanding.coverage))}</p></section>
        <section class="section"><div class="sechead"><h2>${L('How memory stays honest', 'كيف تبقى الذاكرة صادقة')}</h2></div><p class="hint" style="margin:0">${L('Each fact cites the file it came from. When that file changes, the fact is marked “may be stale” until an agent rechecks it.', 'كل حقيقة تشير إلى الملف الذي جاءت منه. عندما يتغير الملف تُعلَّم الحقيقة «قد تكون قديمة» حتى يعيد الوكيل فحصها.')}</p></section>
      </aside></div></div>`;
  };

  // ---- Services ----
  S.services = () => {
    const sv = Y.services.map((s) => ({ ...s, ...ui.svc[s.id] }));
    const stt = (s) => s.state === 'running' ? `<span class="st done">${L('Running', 'يعمل')}</span>` : s.state === 'failed' ? `<span class="st fail">${L('Failed', 'فشل')}</span>` : s.state === 'outside' ? `<span class="st wait">${L('Managed outside', 'يُدار من الخارج')}</span>` : s.state === 'starting' ? `<span class="st active live">${L('Starting…', 'يبدأ…')}</span>` : `<span class="st wait">${L('Stopped', 'متوقف')}</span>`;
    const act = (s) => {
      if (!s.approved) return `<button type="button" class="btn sm primary" data-act="approve-svc" data-id="${s.id}">${L('Review & approve…', 'مراجعة وموافقة…')}</button>`;
      if (s.state === 'outside') return `<span class="hint">${L('Shared', 'مشتركة')}</span>`;
      if (s.state === 'running') return `${s.url ? `<a class="btn sm ghost" href="#" data-act="toast" data-msg="open-url" aria-label="${L('Open', 'فتح')} ${s.name}">${ic('ext', 'sm')}</a>` : ''}<button type="button" class="btn sm" data-act="svc-stop" data-id="${s.id}">${ic('stop', 'sm')}${L('Stop', 'إيقاف')}</button>`;
      return `<button type="button" class="btn sm" data-act="svc-start" data-id="${s.id}">${ic(s.state === 'failed' ? 'refresh' : 'play', 'sm')}${s.state === 'failed' ? L('Retry', 'إعادة') : L('Start', 'تشغيل')}</button>`;
    };
    const sel = sv.find((s) => s.id === ui.svcSel) || sv[0];
    const log = sel.id === 'queue' ? (sel.state === 'failed' ? sel.log : X.queueOkLog) : sel.id === 'redis' ? X.redisLog : sel.id === 'web' ? X.webLog : ['[10:02:14] VITE v5.4 ready in 412 ms', '[10:02:14] ➜ Local: http://localhost:5173/'];
    const q = sv.find((s) => s.id === 'queue');
    return `<div class="page wide" style="max-width:1240px">
      <div class="pagehead"><div class="grow"><h1 class="h1" tabindex="-1">${L('Services', 'الخدمات')}</h1><p>${L('Run the app on this machine. A service starts only after you approve its exact command; a changed command needs approval again.', 'شغّل التطبيق على هذا الجهاز. لا تبدأ أي خدمة إلا بعد موافقتك على أمرها الحرفي، وأي تغيير في الأمر يحتاج موافقة جديدة.')}</p></div>
        <button type="button" class="btn" data-act="toast" data-msg="find-svc">${ic('search')}<span>${L('Find services', 'اكتشاف الخدمات')}</span></button>${btn(L('Start all approved', 'تشغيل كل الموافق عليه'), 'svc-all', { icon: 'play', busy: 'svcall', busyLabel: L('Starting…', 'جارٍ التشغيل…') })}</div>
      ${q.state === 'failed' ? `<div class="banner fail"><span class="ic">${ic('alert')}</span><div class="grow"><b>${L('Queue worker stopped.', 'توقف عامل الطابور.')}</b> ${esc(t(q.why))} ${!ui.svc.redis.approved ? L('Approve and start Redis first.', 'وافق على Redis وشغّله أولًا.') : ''}</div>${!ui.svc.redis.approved ? `<button type="button" class="btn sm" data-act="approve-svc" data-id="redis">${L('Review Redis command', 'مراجعة أمر Redis')}</button>` : ''}</div>` : ''}
      <div class="tblwrap"><table class="tbl"><thead><tr><th>${L('Service', 'الخدمة')}</th><th>${L('Command', 'الأمر')}</th><th class="num hide-m">${L('Port', 'المنفذ')}</th><th>${L('State', 'الحالة')}</th><th class="hide-m">${L('Approval', 'الموافقة')}</th><th class="hide-m">${L('Up', 'مدة التشغيل')}</th><th><span class="sr">${L('Actions', 'الإجراءات')}</span></th></tr></thead><tbody>
      ${sv.map((s) => `<tr class="click ${ui.svcSel === s.id ? 'sel' : ''}" data-act="svc-sel" data-id="${s.id}"><td><b style="font-weight:500">${s.name}</b>${s.shared ? `<br><span class="hint">${L('Shared infrastructure · used by', 'بنية مشتركة · يستخدمها')} ${s.users.join('، ')}</span>` : ''}</td><td style="max-width:320px">${cmd(s.cmd)}</td><td class="num hide-m mono" style="font-size:12px">${s.port || '—'}</td><td>${stt(s)}</td><td class="hide-m">${s.approved ? `<span class="st done">${L('Approved', 'موافق عليه')}</span>` : `<span class="st you">${s.changed ? L('Changed · needs approval', 'تغيّر · يحتاج موافقة') : L('Needs approval', 'يحتاج موافقة')}</span>`}</td><td class="hide-m muted">${s.state === 'running' && s.since ? esc(t(s.since)) : s.state === 'running' ? L('just now', 'الآن') : '—'}</td><td class="actions">${act(s)}</td></tr>`).join('')}
      </tbody></table></div>
      <section class="section"><div class="sechead"><h2>${L('Logs', 'السجلات')} · ${sel.name}</h2><span class="end">${stt(sel)}<button type="button" class="btn ghost sm" data-act="toast" data-msg="copied">${ic('copy', 'sm')}${L('Copy', 'نسخ')}</button></span></div>
        <pre class="code log" style="margin-top:10px;padding:8px 0" aria-label="${L('Log output', 'مخرجات السجل')}">${log.map((x) => `<span class="ln ${/refused|stopped|exit code/i.test(x) ? 'err' : ''}">${esc(x)}</span>`).join('')}</pre></section></div>`;
  };

  // ---- Verification ----
  S.verify = () => {
    const rows = Y.verification.map((v) => `<button type="button" class="lrow" data-act="sel-run" data-id="${v.id}" ${ui.verify === v.id ? 'aria-current="true"' : ''}>${glyphIc(v.ok ? 'done' : 'fail')}<span class="m">${idc(v.id)} ${idc(v.item)}</span><span class="x">${esc(t(v.at))}</span><span class="t">${v.ok ? L(`${v.passed} passed`, `${v.passed} ناجح`) : L(`${v.failed} failed · ${v.passed} passed`, `${v.failed} فاشل · ${v.passed} ناجح`)}</span></button>`);
    const v = Y.verification.find((x) => x.id === ui.verify);
    const it = item(v.item);
    const total = v.passed + v.failed;
    let body = '';
    if (ui.busy.rerun) {
      body = `<div class="banner"><span class="ic"><span class="spin"></span></span><div class="grow">${L('Running', 'جارٍ تشغيل')} ${cmd(v.cmd)} …</div></div>${[1, 2, 3, 4, 5].map(() => `<div class="file"><span class="sk" style="width:16px"></span><span class="sk" style="flex:1;max-width:420px"></span></div>`).join('')}`;
    } else if (!v.ok) {
      body = `<div class="banner fail"><span class="ic">${ic('alert')}</span><div class="grow"><b>${L(`${v.failed} of ${total} tests failed.`, `فشل ${v.failed} من ${total} اختبارًا.`)}</b> ${L('This work item cannot be Done until a fresh run passes.', 'لا يمكن إكمال هذه المهمة حتى ينجح تشغيل جديد.')}</div></div>
        <div class="block"><h3>${L('Failures', 'الإخفاقات')}<span class="n">${v.failed}</span></h3>${v.failures.map((f) => `<div class="fail-item"><code>${esc(f.test)}</code><p>${esc(f.msg)}</p></div>`).join('')}</div>
        <div class="block"><h3>${L('Related memory', 'ذاكرة مرتبطة')}</h3><div class="fact">${idc('CTX-0066')}<span>${esc(t(Y.memory.areas[2].facts[1].text))}</span>${confTag('disputed')}</div></div>
        <div class="obnav" style="margin-top:0">${btn(L('Ask the agent to fix', 'اطلب من الوكيل الإصلاح'), 'ask-fix', { cls: 'primary', icon: 'spark', busy: 'askfix', busyLabel: L('Sending…', 'جارٍ الإرسال…') })}${btn(L('Run again', 'تشغيل مجددًا'), 'rerun', { icon: 'refresh' })}<span class="grow"></span><button type="button" class="btn ghost" data-act="toast" data-msg="copied">${ic('copy')}<span>${L('Copy command', 'نسخ الأمر')}</span></button></div>`;
    } else {
      const crit = v.id === 'V-014' ? Y.detail.criteria : null;
      body = `<div class="banner accent"><span class="ic">${ic('check')}</span><div class="grow"><b>${L(`All ${total} tests passed.`, `نجحت جميع الاختبارات (${total}).`)}</b> ${L('Recorded as fresh verification evidence.', 'سُجّلت كدليل تحقق حديث.')}</div></div>
        ${crit ? `<div class="block"><h3>${L('Acceptance criteria', 'معايير القبول')}<span class="n">${L('2 satisfied · 1 partial · 1 not assessed', '2 متحققة · 1 جزئي · 1 لم يُقيَّم')}</span></h3>${crit.map((c) => `<div class="crit">${idc(c.id)}<span>${esc(t(c.text))}${c.evidence ? `<br><span class="hint">${L('Evidence', 'الدليل')}: <span class="ltr mono">${c.evidence}</span></span>` : ''}</span>${convTag(c.status)}</div>`).join('')}
          <p class="hint" style="margin-top:8px">${L('Tests passing is not the same as delivering the intent. Done needs every criterion satisfied.', 'نجاح الاختبارات لا يعني تحقيق المطلوب. الإكمال يحتاج تحقق كل المعايير.')}</p></div>` : ''}
        <div class="obnav" style="margin-top:0">${btn(L('Run again', 'تشغيل مجددًا'), 'rerun', { icon: 'refresh' })}<button type="button" class="btn ghost" data-act="open-item" data-id="${v.item}">${L('Open work item', 'فتح المهمة')}</button></div>`;
    }
    return `<div class="split">${listColumn(L('Verification runs', 'تشغيلات التحقق'), rows)}<div class="detail"><div class="ditem">
      <div class="dhead">${idc(v.id)}<span>·</span>${idc(v.item)}<span>·</span><span>${esc(t(v.at))}</span><span>·</span><span>${v.dur}</span></div>
      <h1 class="dtitle" tabindex="-1">${esc(t(it.title))}</h1>
      <div style="margin-bottom:8px">${cmd(v.cmd)}</div>
      <div class="stats"><div class="stat"><b style="color:var(--c-done)">${v.passed}</b><span>${L('Passed', 'ناجح')}</span></div><div class="stat"><b style="color:${v.failed ? 'var(--c-fail)' : 'inherit'}">${v.failed}</b><span>${L('Failed', 'فاشل')}</span></div><div class="stat"><b>${v.dur}</b><span>${L('Duration', 'المدة')}</span></div></div>
      <div class="testbar" role="img" aria-label="${v.passed} ${L('passed', 'ناجح')}, ${v.failed} ${L('failed', 'فاشل')}" style="margin-bottom:20px"><span class="p" style="flex:${v.passed}"></span>${v.failed ? `<span class="f" style="flex:${Math.max(v.failed, 2)}"></span>` : ''}</div>
      ${body}</div></div></div>`;
  };

  // ---- Onboarding ----
  S.onboarding = () => {
    const o = ui.ob;
    if (!o.flow) {
      return `<div class="ob"><h1 class="h1" tabindex="-1" style="font-size:22px;margin-bottom:6px">${L('Add a project', 'إضافة مشروع')}</h1><p class="sub" style="margin:0 0 24px">${L('Start something new, or bring YallaFlow to a folder you already work in.', 'ابدأ شيئًا جديدًا، أو أضف YallaFlow إلى مجلد تعمل فيه أصلًا.')}</p>
        <div class="choice"><button type="button" data-act="ob-start" data-flow="new"><span class="ico">${ic('plus')}</span><b>${L('New project', 'مشروع جديد')}</b><span>${L('Describe the idea. Your agent proposes the stack and creates the folder.', 'صِف الفكرة. يقترح الوكيل التقنيات ويُنشئ المجلد.')}</span></button>
        <button type="button" data-act="ob-start" data-flow="existing"><span class="ico">${ic('folder')}</span><b>${L('Existing folder', 'مجلد موجود')}</b><span>${L('Preview every file that changes, then approve what your agent understood.', 'اطّلع على كل ملف سيتغير، ثم وافق على ما فهمه الوكيل.')}</span></button></div>
        <section class="section"><div class="sechead"><h2>${L('Either way', 'في الحالتين')}</h2></div><ul class="checklist">
          <li class="ok"><span class="box">${ic('check')}</span><span>${L('You see every file before YallaFlow writes it. Application code is never touched during setup.', 'ترى كل ملف قبل أن يكتبه YallaFlow. لا يُمس كود التطبيق أثناء الإعداد.')}</span></li>
          <li class="ok"><span class="box">${ic('check')}</span><span>${L('What your agent understood becomes project memory only after you approve it.', 'ما فهمه الوكيل لا يصبح ذاكرة للمشروع إلا بعد موافقتك.')}</span></li>
          <li class="ok"><span class="box">${ic('check')}</span><span>${L('Agents run on your Codex or Claude subscription — never API keys.', 'يعمل الوكلاء باشتراكك في Codex أو Claude — دون مفاتيح API أبدًا.')}</span></li></ul></section></div>`;
    }
    const steps = o.flow === 'new' ? [L('Describe', 'الوصف'), L('Folder & stack', 'المجلد والتقنيات'), L('Agent', 'الوكيل'), L('Create', 'الإنشاء')] : [L('Choose folder', 'اختيار المجلد'), L('Review changes', 'مراجعة التغييرات'), L('Understand & approve', 'الفهم والموافقة')];
    const stepper = `<div class="obsteps" aria-label="${L('Progress', 'التقدّم')}">${steps.map((s, i) => `${i ? '<span class="line"></span>' : ''}<span class="s ${i === o.step ? 'cur' : i < o.step ? 'ok' : ''}" ${i === o.step ? 'aria-current="step"' : ''}><i>${i < o.step ? '✓' : i + 1}</i>${s}</span>`).join('')}</div>`;
    const back = o.step > 0 ? `<button type="button" class="btn" data-act="ob-back">${ic('left', 'sm')}<span>${L('Back', 'رجوع')}</span></button>` : `<button type="button" class="btn ghost" data-act="ob-start" data-flow="">${L('Cancel', 'إلغاء')}</button>`;
    let body = '';
    const N = Y.onboarding.newProject, E = Y.onboarding.existing;
    if (o.flow === 'new') {
      if (o.step === 0) body = `<h1 class="h1" tabindex="-1">${L('What are you building?', 'ماذا تبني؟')}</h1><p class="sub" style="margin:4px 0 20px">${L('Plain words are enough. This becomes the product intent your agent works from.', 'تكفي كلمات بسيطة. تصبح هذه نية المنتج التي يعمل بها الوكيل.')}</p>
        <div class="field"><label for="pn">${L('Project name', 'اسم المشروع')}</label><input id="pn" class="input" value="${N.name}"></div>
        <div class="field"><label for="pi">${L('The idea', 'الفكرة')}</label><textarea id="pi" class="textarea">${esc(t(N.idea))}</textarea><span class="hint">${L('You can attach a brief, a sketch or a spreadsheet later.', 'يمكنك إرفاق ملخص أو رسم أو جدول لاحقًا.')}</span></div>`;
      if (o.step === 1) body = `<h1 class="h1" tabindex="-1">${L('Where and with what?', 'أين وبماذا؟')}</h1><div style="height:16px"></div>
        <div class="field"><label for="pf">${L('Folder', 'المجلد')}</label><div style="display:flex;gap:8px"><input id="pf" class="input mono ltr" value="${N.folder}" style="text-align:start"><button type="button" class="btn" data-act="toast" data-msg="picker">${ic('folder')}<span>${L('Browse', 'استعراض')}</span></button></div><span class="hint">${L('A new empty folder will be created here.', 'سيُنشأ مجلد فارغ جديد هنا.')}</span></div>
        <div class="field"><span class="lbl">${L('Stack', 'التقنيات')}</span><div class="radios" role="radiogroup">${N.stacks.map((s) => `<label class="radio"><input type="radio" name="stack" value="${s.id}" data-act="ob-stack" ${o.stack === s.id ? 'checked' : ''}><span><b>${esc(t(s.t))}${s.rec ? ` <span class="tag accent">${L('Recommended', 'مُوصى به')}</span>` : ''}</b>${s.id === 'agent' ? `<span>${L('It proposes options with reasons; you decide in the first work item.', 'يقترح خيارات مع أسبابها، وتقرر أنت في أول مهمة.')}</span>` : ''}</span></label>`).join('')}</div></div>`;
      if (o.step === 2) body = `<h1 class="h1" tabindex="-1">${L('Which agent works on it?', 'أي وكيل يعمل عليه؟')}</h1><div style="height:16px"></div>
        <div class="radios" role="radiogroup"><label class="radio"><input type="radio" name="ag" data-act="ob-agent" value="codex" ${o.agent === 'codex' ? 'checked' : ''}><span><b>Codex <span class="tag done">${L('Ready', 'جاهز')}</span></b><span>${esc(t(Y.machine.codex.signedIn))} · ${esc(t(Y.machine.codex.tested))}</span></span></label>
        <label class="radio"><input type="radio" name="ag" data-act="ob-agent" value="claude" ${o.agent === 'claude' ? 'checked' : ''}><span><b>Claude Code <span class="tag">${L('Experimental', 'تجريبي')}</span></b><span>${esc(t(Y.machine.claude.signedIn))}</span></span></label></div>
        <div class="banner" style="margin-top:16px"><span class="ic">${ic('lock')}</span><div class="grow">${L('Agents run on the subscription you are signed in with. YallaFlow never asks for API keys and never bills API usage.', 'يعمل الوكلاء بالاشتراك الذي سجلت الدخول به. لا يطلب YallaFlow مفاتيح API ولا يحاسب على استخدام API.')}</div></div>`;
      if (o.step === 3) body = o.created ? `<h1 class="h1" tabindex="-1">${ic('check')} ${L('Nawa is ready', 'Nawa جاهز')}</h1><p class="sub">${L('Folder created, YallaFlow set up, product intent recorded. Next: describe the first piece of work.', 'تم إنشاء المجلد وإعداد YallaFlow وتسجيل نية المنتج. التالي: صِف أول مهمة.')}</p>`
        : `<h1 class="h1" tabindex="-1">${L('Review and create', 'المراجعة والإنشاء')}</h1><div style="height:16px"></div><dl class="kv"><dt>${L('Name', 'الاسم')}</dt><dd>Nawa</dd><dt>${L('Folder', 'المجلد')}</dt><dd class="mono ltr" style="text-align:start">${N.folder}</dd><dt>${L('Stack', 'التقنيات')}</dt><dd>${esc(t(N.stacks.find((s) => s.id === o.stack).t))}</dd><dt>${L('Agent', 'الوكيل')}</dt><dd>${prov(o.agent)}</dd><dt>${L('Will write', 'سيكتب')}</dt><dd><span class="mono ltr">.yallaflow/  AGENTS.md  CLAUDE.md</span></dd></dl>`;
    } else {
      if (o.step === 0) body = `<h1 class="h1" tabindex="-1">${L('Choose the folder', 'اختر المجلد')}</h1><div style="height:16px"></div>
        <div class="field"><label for="ef">${L('Folder', 'المجلد')}</label><div style="display:flex;gap:8px"><input id="ef" class="input mono ltr" value="${E.folder}" style="text-align:start"><button type="button" class="btn" data-act="toast" data-msg="picker">${ic('folder')}<span>${L('Browse', 'استعراض')}</span></button></div></div>
        <div class="well subtle"><b style="font-weight:600;font-size:13px">${L('What we found (read-only)', 'ما وجدناه (قراءة فقط)')}</b><dl class="kv" style="margin-top:10px"><dt>${L('Detected', 'المكتشف')}</dt><dd>${E.detected.map((d) => `<span class="tag">${d}</span>`).join(' ')}</dd><dt>${L('Files', 'الملفات')}</dt><dd>${E.files.toLocaleString(C.lang === 'ar' ? 'ar-EG' : 'en')}</dd><dt>Git</dt><dd><span class="mono ltr">main</span> · ${L('clean', 'نظيف')}</dd></dl></div>`;
      if (o.step === 1) body = `<h1 class="h1" tabindex="-1">${L('These files will change', 'هذه الملفات ستتغير')}</h1><p class="sub" style="margin:4px 0 16px">${L('Nothing else in your project is touched. Application code stays exactly as it is.', 'لن يُمس أي شيء آخر في مشروعك. يبقى كود التطبيق كما هو تمامًا.')}</p>
        ${E.changes.map((c) => `<div class="file">${ic(c.path.endsWith('/') ? 'folder' : 'file')}<span class="path" style="flex:none;min-width:120px">${c.path}</span><span class="sub" style="flex:1">${esc(t(c.t))}</span><span class="tag ${c.path === '.yallaflow/' || c.path === 'AGENTS.md' ? 'accent' : 'you'}">${c.path === 'CLAUDE.md' ? L('edit', 'تعديل') : L('new', 'جديد')}</span></div>`).join('')}
        <label class="tick" style="margin-top:20px"><input type="checkbox" data-act="ob-tick" ${o.tick ? 'checked' : ''}><span>${L('I reviewed these 3 changes and want them written to', 'راجعت هذه التغييرات الثلاثة وأريد كتابتها في')} <span class="mono ltr">${E.folder}</span></span></label>`;
      if (o.step === 2) {
        if (!o.discovered) body = `<h1 class="h1" tabindex="-1">${L('Your agent is reading the project', 'الوكيل يقرأ المشروع')}</h1><p class="sub" style="margin:4px 0 20px">${L('Read-only discovery. It writes only to .yallaflow/.', 'اكتشاف للقراءة فقط. يكتب في ‎.yallaflow/‎ فقط.')}</p>
          <div class="banner"><span class="ic"><span class="spin"></span></span><div class="grow">${L('Reading routes, models and tests…', 'قراءة المسارات والنماذج والاختبارات…')} <span class="muted">1,212 / 1,840</span></div></div>${[1, 2, 3, 4].map(() => `<div class="file"><span class="sk" style="width:46px"></span><span class="sk" style="flex:1;max-width:480px"></span></div>`).join('')}`;
        else if (o.approved) body = `<h1 class="h1" tabindex="-1">${ic('check')} ${L('Project understanding approved', 'تمت الموافقة على فهم المشروع')}</h1><p class="sub">${L('Souq Basket now has project memory. Work items can start.', 'أصبحت لـ Souq Basket ذاكرة مشروع. يمكن بدء المهام.')}</p>`;
        else {
          const ok = o.note.trim().length > 0 && o.ntick;
          body = `<h1 class="h1" tabindex="-1">${L('Review the project-understanding draft', 'راجع مسودة فهم المشروع')}</h1>
          <div class="stats"><div class="stat"><b>${E.draft.facts}</b><span>${L('Facts', 'حقائق')}</span></div><div class="stat"><b style="color:var(--c-you)">${E.draft.unresolved}</b><span>${L('Unresolved', 'غير محسومة')}</span></div><div class="stat"><b>2</b><span>${L('Areas not inspected', 'مناطق لم تُفحص')}</span></div></div>
          <div class="banner you"><span class="ic">${ic('alert')}</span><div class="grow">${esc(t(E.draft.notInspected))}</div></div>
          ${X.draftFacts.map((f) => `<div class="fact">${idc(f.id)}<span>${esc(t(f.text))}<br><span class="hint">${L('Evidence', 'الدليل')}: <span class="mono ltr">${f.ev}</span></span></span>${confTag(f.s)}</div>`).join('')}
          <div class="file muted">${L('+ 29 more facts in the full draft', '+ 29 حقيقة أخرى في المسودة الكاملة')}</div>
          <div style="height:20px"></div>
          <div class="field"><label for="obnote">${L('Your note', 'ملاحظتك')} <span class="req">*</span></label><textarea id="obnote" class="textarea" data-input="obnote" placeholder="${L('e.g. Correct overall. Refund flow to be confirmed with the payments team.', 'مثال: صحيحة عمومًا. يُؤكَّد مسار الاسترداد مع فريق المدفوعات.')}">${esc(o.note)}</textarea></div>
          <label class="tick"><input type="checkbox" data-act="ob-ntick" ${o.ntick ? 'checked' : ''}><span>${L('I reviewed the draft, including what is unresolved and what was not inspected.', 'راجعت المسودة، بما فيها ما لم يُحسم وما لم يُفحص.')}</span></label>`;
        }
      }
    }
    let next = '';
    if (o.flow === 'new') next = o.step < 3 ? `<button type="button" class="btn primary" data-act="ob-next">${L('Continue', 'متابعة')}${ic('right', 'sm')}</button>` : o.created ? `<button type="button" class="btn primary" data-act="go" data-screen="workspace" data-state="empty">${L('Open Nawa', 'فتح Nawa')}</button>` : btn(L('Create project', 'إنشاء المشروع'), 'ob-create', { cls: 'primary', busy: 'obcreate', busyLabel: L('Creating…', 'جارٍ الإنشاء…') });
    else if (o.step === 0) next = `<button type="button" class="btn primary" data-act="ob-next">${L('Continue', 'متابعة')}${ic('right', 'sm')}</button>`;
    else if (o.step === 1) next = `<span class="hint" id="obwhy">${o.tick ? '' : L('Tick the box to continue', 'ضع علامة للمتابعة')}</span>${btn(L('Set up YallaFlow', 'إعداد YallaFlow'), 'ob-setup', { cls: 'primary', dis: !o.tick, busy: 'obsetup', busyLabel: L('Setting up…', 'جارٍ الإعداد…') })}`;
    else if (o.step === 2 && o.discovered && !o.approved) next = `<button type="button" class="btn" data-act="toast" data-msg="changes">${L('Request changes', 'طلب تعديلات')}</button><span class="hint" id="obwhy2">${o.note.trim() && o.ntick ? '' : L('A note and the tick are required', 'الملاحظة والعلامة مطلوبتان')}</span>${btn(L('Approve understanding', 'الموافقة على الفهم'), 'ob-approve', { cls: 'primary', dis: !(o.note.trim() && o.ntick), busy: 'obappr', busyLabel: L('Approving…', 'جارٍ الاعتماد…') })}`;
    else if (o.approved) next = `<button type="button" class="btn primary" data-act="toast" data-msg="souq">${L('Open Souq Basket', 'فتح Souq Basket')}</button>`;
    const title = o.flow === 'new' ? L('New project', 'مشروع جديد') : L('Set up YallaFlow in an existing folder', 'إعداد YallaFlow في مجلد موجود');
    return `<div class="ob"><p class="muted" style="margin:0 0 10px;font-size:12.5px">${title}</p>${stepper}${body}<div class="obnav">${back}<span class="grow"></span>${next}</div></div>`;
  };

  // ---- Settings ----
  S.settings = () => {
    const secs = [['agents', L('Agents on this machine', 'الوكلاء على هذا الجهاز')], ['project', L('This project', 'هذا المشروع')], ['appearance', L('Language & appearance', 'اللغة والمظهر')], ['keys', L('Keyboard shortcuts', 'اختصارات لوحة المفاتيح')]];
    const sc = [[[MOD, 'K'], L('Search & commands', 'البحث والأوامر')], [['C'], L('New work', 'عمل جديد')], [['V'], L('Board ⇄ List', 'لوحة ⇄ قائمة')], [['G', 'I'], L('Go to Inbox', 'الذهاب إلى الوارد')], [['G', 'W'], L('Go to Workflow', 'الذهاب إلى سير العمل')], [['G', 'A'], L('Go to Agents', 'الذهاب إلى الوكلاء')], [['A'], L('Open conversation', 'فتح المحادثة')], [['R'], L('Review the open gate', 'مراجعة البوابة المفتوحة')], [['P'], L('Pin work item', 'تثبيت المهمة')], [['Esc'], L('Close', 'إغلاق')]];
    return `<div class="page wide" style="max-width:1100px"><div class="pagehead"><div class="grow"><h1 class="h1" tabindex="-1">${L('Settings', 'الإعدادات')}</h1></div></div>
      <div class="setgrid"><nav class="setnav" aria-label="${L('Settings sections', 'أقسام الإعدادات')}">${secs.map((s, i) => `<a class="nav" href="#set-${s[0]}" ${i === 0 ? 'aria-current="page"' : ''}>${s[1]}</a>`).join('')}</nav>
      <div>
        <section class="section" id="set-agents"><div class="sechead"><h2>${secs[0][1]}</h2></div>
          <div class="banner" style="margin-top:12px"><span class="ic">${ic('lock')}</span><div class="grow">${L('YallaFlow uses the subscriptions you are signed in with. It never asks for, stores or bills API keys.', 'يستخدم YallaFlow الاشتراكات التي سجلت الدخول بها. لا يطلب مفاتيح API ولا يحفظها ولا يحاسب عليها.')}</div></div>
          <div class="setrow"><span>${prov('codex')}<br><span class="d">${Y.machine.codex.installed} · ${Y.machine.codex.adapter} · ${esc(t(Y.machine.codex.signedIn))} · ${esc(t(Y.machine.codex.tested))}</span></span>${btn(L('Test connection', 'اختبار الاتصال'), 'test-conn', { busy: 'test', busyLabel: L('Testing…', 'جارٍ الاختبار…') })}</div>
          <div class="setrow"><span>${prov('claude')} <span class="tag">${L('Experimental', 'تجريبي')}</span><br><span class="d">${Y.machine.claude.installed} · ${esc(t(Y.machine.claude.signedIn))} · ${esc(t(Y.machine.claude.tested))}</span></span><button type="button" class="btn" data-act="toast" data-msg="terminal">${L('Connect in terminal', 'الربط عبر الطرفية')}</button></div>
          <div class="setrow"><span><b>${L('Tools', 'الأدوات')}</b><span class="d ltr" style="display:block;text-align:start">${Y.machine.tools.map((x) => x.n).join(' · ')}</span></span><span class="st done">${L('All found', 'كلها موجودة')}</span></div></section>
        <section class="section" id="set-project"><div class="sechead"><h2>${secs[1][1]} · Mizan</h2></div>
          <div class="setrow"><span><b>${L('Default agent', 'الوكيل الافتراضي')}</b><span class="d">${L('Used for new work items and the queue.', 'يُستخدم للمهام الجديدة والطابور.')}</span></span><select class="select" style="width:160px" aria-label="${L('Default agent', 'الوكيل الافتراضي')}"><option>Codex</option><option>Claude Code</option></select></div>
          <div class="setrow"><span><b>${L('Ask before commands', 'الاستئذان قبل الأوامر')}</b><span class="d">${L('The agent asks before running anything outside read and edit.', 'يستأذن الوكيل قبل تشغيل أي شيء غير القراءة والتعديل.')}</span></span><button type="button" class="switch" role="switch" aria-checked="true" data-act="switch" aria-label="${L('Ask before commands', 'الاستئذان قبل الأوامر')}"></button></div>
          <div class="setrow"><span><b>${L('Team mode', 'وضع الفريق')}</b><span class="d">${L('Project memory is shared through Git with your team.', 'تُشارك ذاكرة المشروع مع فريقك عبر Git.')}</span></span><button type="button" class="switch" role="switch" aria-checked="true" data-act="switch" aria-label="${L('Team mode', 'وضع الفريق')}"></button></div></section>
        <section class="section" id="set-appearance"><div class="sechead"><h2>${secs[2][1]}</h2></div>
          <div class="setrow"><span><b>${L('Language', 'اللغة')}</b></span><div class="seg" role="group"><button type="button" data-act="lang" data-v="ar" aria-pressed="${C.lang === 'ar'}">العربية</button><button type="button" data-act="lang" data-v="en" aria-pressed="${C.lang === 'en'}">English</button></div></div>
          <div class="setrow"><span><b>${L('Theme', 'السمة')}</b></span><div class="seg" role="group"><button type="button" data-act="theme" data-v="light" aria-pressed="${C.theme === 'light'}">${L('Light', 'فاتح')}</button><button type="button" data-act="theme" data-v="dark" aria-pressed="${C.theme === 'dark'}">${L('Dark', 'داكن')}</button></div></div></section>
        <section class="section" id="set-keys"><div class="sechead"><h2>${secs[3][1]}</h2></div><div class="shortcuts">${sc.map((s) => `<div><span>${s[1]}</span><span style="display:flex;gap:3px">${s[0].map((k) => `<kbd>${k}</kbd>`).join('')}</span></div>`).join('')}</div></section>
      </div></div></div>`;
  };

  /* ---------------- overlays ---------------- */
  function gateDialog() {
    const s = X.spec238, g = ui.gate;
    const ok = g.note.trim() && g.tick;
    return `<div class="scrim" data-act="scrim"><div class="dialog gate" role="dialog" aria-modal="true" aria-labelledby="gate-h">
      <header><h2 id="gate-h">${L('Specification review', 'مراجعة المواصفات')} · <span class="id" style="font-size:13px">PF-0238</span></h2><button type="button" class="btn ghost icon" data-act="close" aria-label="${L('Close', 'إغلاق')}">${ic('x')}</button></header>
      <div class="gbody"><div class="spec">
        <p class="muted" style="margin:0 0 4px;font-size:12.5px">${esc(t(item('PF-0238').title))} · ${L('Large scope', 'نطاق كبير')}</p>
        <div class="block"><h3>${L('Goal', 'الهدف')}</h3><p class="prose">${esc(t(s.goal))}</p></div>
        <div class="block"><h3>${L('Behaviour', 'السلوك')}</h3><ul style="margin:0;padding-inline-start:18px;font-size:13.5px;line-height:1.7">${s.behaviour.map((b) => `<li>${esc(t(b))}</li>`).join('')}</ul></div>
        <div class="block"><h3>${L('Acceptance criteria', 'معايير القبول')}</h3>${s.criteria.map((c) => `<div class="crit" style="grid-template-columns:auto 1fr">${idc(c.id)}<span>${esc(t(c.text))}</span></div>`).join('')}</div>
        <div class="block"><h3>${L('Out of scope', 'خارج النطاق')}</h3><p class="prose sub">${esc(t(s.out))}</p></div>
        <div class="banner you" style="margin-bottom:0"><span class="ic">${ic('alert')}</span><div class="grow">${esc(t(s.risk))}</div></div>
        </div><div class="decide">
        <h3 style="font-size:13.5px;margin-bottom:12px">${L('Your decision', 'قرارك')}</h3><div class="field"><div class="seg" role="radiogroup" aria-label="${L('Your decision', 'قرارك')}" style="align-self:flex-start"><button type="button" role="radio" aria-checked="${g.decision === 'approve'}" aria-pressed="${g.decision === 'approve'}" data-act="gate-dec" data-v="approve">${L('Approve', 'موافقة')}</button><button type="button" role="radio" aria-checked="${g.decision === 'changes'}" aria-pressed="${g.decision === 'changes'}" data-act="gate-dec" data-v="changes">${L('Request changes', 'طلب تعديلات')}</button></div></div>
        <div class="field"><label for="gnote">${L('Note', 'ملاحظة')} <span class="req" aria-hidden="true">*</span><span class="sr">${L('required', 'مطلوبة')}</span></label><textarea id="gnote" class="textarea" data-input="gnote" aria-required="true" placeholder="${g.decision === 'approve' ? L('What you checked, and anything the agent should keep in mind', 'ما الذي راجعته، وأي شيء يجب أن يراعيه الوكيل') : L('What should change before you approve', 'ما الذي يجب تعديله قبل موافقتك')}">${esc(g.note)}</textarea>${g.tried && !g.note.trim() ? `<span class="hint" style="color:var(--c-fail)">${L('Write a note — it is saved with the decision.', 'اكتب ملاحظة — تُحفظ مع القرار.')}</span>` : `<span class="hint">${L('Saved with the decision in the work item history.', 'تُحفظ مع القرار في سجل المهمة.')}</span>`}</div>
        <label class="tick"><input type="checkbox" data-act="gate-tick" ${g.tick ? 'checked' : ''}><span>${L('I reviewed the specification and its acceptance criteria.', 'راجعت المواصفات ومعايير القبول الخاصة بها.')}</span></label>
        ${g.tried && !g.tick ? `<span class="hint" style="color:var(--c-fail);display:block;margin-top:6px">${L('Tick the box to confirm your review.', 'ضع العلامة لتأكيد مراجعتك.')}</span>` : ''}
        <dl class="kv" style="margin-top:20px;font-size:12.5px"><dt>${L('Recorded as', 'يُسجَّل باسم')}</dt><dd>${L('Mariam', 'مريم')} · ${L('specification gate', 'بوابة المواصفات')}</dd><dt>${L('Then', 'بعدها')}</dt><dd>${g.decision === 'approve' ? L('Codex writes the plan; you review it at the plan gate.', 'يكتب Codex الخطة، وتراجعها عند بوابة الخطة.') : L('Codex revises the specification and asks you again.', 'يعدّل Codex المواصفات ويسألك مجددًا.')}</dd></dl>
        </div></div>
      <footer><span class="why" id="gate-why">${ok ? L('Ready to record your decision.', 'جاهز لتسجيل قرارك.') : L('Needs a note and the tick.', 'يحتاج ملاحظة والعلامة.')}</span><button type="button" class="btn" data-act="close">${L('Cancel', 'إلغاء')}</button>${btn(g.decision === 'approve' ? L('Approve specification', 'الموافقة على المواصفات') : L('Request changes', 'طلب تعديلات'), 'gate-submit', { cls: 'primary', dis: !ok, busy: 'gate', busyLabel: L('Recording…', 'جارٍ التسجيل…'), data: 'aria-describedby="gate-why"' })}</footer>
    </div></div>`;
  }
  function newWorkDialog() {
    return `<div class="scrim" data-act="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="nw-h">
      <header><h2 id="nw-h">${L('New work', 'عمل جديد')}</h2><span class="muted" style="font-size:12px">${esc(project().name)}</span><button type="button" class="btn ghost icon" data-act="close" aria-label="${L('Close', 'إغلاق')}">${ic('x')}</button></header>
      <div class="body">
        <div class="field"><label for="nw-t">${L('Title', 'العنوان')}</label><input id="nw-t" class="input" placeholder="${L('e.g. Slow invoice search with 50k rows', 'مثال: بطء البحث في الفواتير مع 50 ألف سجل')}"></div>
        <div class="field"><label for="nw-d">${L('What should be true when it is done?', 'ما الذي يجب أن يتحقق عند الانتهاء؟')}</label><textarea id="nw-d" class="textarea" placeholder="${L('Describe the outcome. Attach screenshots, PDFs or spreadsheets if they matter.', 'صِف النتيجة. أرفق صورًا أو ملفات PDF أو جداول إن كانت مهمة.')}"></textarea></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <div class="field"><label for="nw-k">${L('Type and size', 'النوع والحجم')}</label><select id="nw-k" class="select"><option>${L('Let the agent classify', 'دع الوكيل يصنّف')}</option>${Object.values(Y.types).map((x) => `<option>${esc(t(x))}</option>`).join('')}</select></div>
          <div class="field"><label for="nw-a">${L('Agent', 'الوكيل')}</label><select id="nw-a" class="select"><option>Codex</option><option>Claude Code</option><option>${L('No agent — I will do it', 'بلا وكيل — سأنفّذها بنفسي')}</option></select></div></div>
        <div class="radios" role="radiogroup" aria-label="${L('When', 'متى')}"><label class="radio"><input type="radio" name="when" checked><span><b>${L('Add to the queue', 'أضف إلى الطابور')}</b><span>${L('Starts after PF-0243', 'تبدأ بعد PF-0243')}</span></span></label><label class="radio"><input type="radio" name="when"><span><b>${L('Just record it', 'سجّلها فقط')}</b><span>${L('Stays in New until you start it', 'تبقى في «جديدة» حتى تبدأها')}</span></span></label></div>
      </div>
      <footer><button type="button" class="btn ghost" data-act="toast" data-msg="attach">${ic('attach')}<span>${L('Attach', 'إرفاق')}</span></button><span class="why"></span><button type="button" class="btn" data-act="close">${L('Cancel', 'إلغاء')}</button>${btn(L('Create work', 'إنشاء العمل'), 'create-work', { cls: 'primary', busy: 'create', busyLabel: L('Creating…', 'جارٍ الإنشاء…'), kbd: [MOD, '↵'] })}</footer></div></div>`;
  }
  function approveSvcDialog() {
    const s = Y.services.find((x) => x.id === ui.dialogArg);
    return `<div class="scrim" data-act="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="as-h">
      <header><h2 id="as-h">${L('Approve a command', 'الموافقة على أمر')} · ${s.name}</h2><button type="button" class="btn ghost icon" data-act="close" aria-label="${L('Close', 'إغلاق')}">${ic('x')}</button></header>
      <div class="body">${s.changed ? `<div class="banner you"><span class="ic">${ic('alert')}</span><div class="grow">${L('This command changed since it was proposed, so it needs your approval again.', 'تغيّر هذا الأمر منذ اقتراحه، لذلك يحتاج موافقتك مجددًا.')}</div></div>` : ''}
        <p class="sub" style="margin:0 0 8px;font-size:13px">${L('Exactly this will run:', 'سيُشغَّل هذا بالضبط:')}</p><pre class="code" style="padding:10px 12px;font-size:13px">${esc(s.cmd)}</pre>
        <dl class="kv" style="margin:14px 0"><dt>${L('Folder', 'المجلد')}</dt><dd class="mono ltr" style="text-align:start">~/work/mizan</dd><dt>${L('Port', 'المنفذ')}</dt><dd class="mono">${s.port}</dd><dt>${L('Files bound', 'الملفات المرتبطة')}</dt><dd class="mono ltr" style="text-align:start">docker-compose.yml</dd><dt>${L('Scope', 'النطاق')}</dt><dd>${L('This machine', 'هذا الجهاز')}</dd></dl>
        <label class="tick"><input type="checkbox" data-act="svc-tick" ${ui.svcTick ? 'checked' : ''}><span>${L('I approve running exactly this command in this folder. If it changes, ask me again.', 'أوافق على تشغيل هذا الأمر بالضبط في هذا المجلد. إن تغيّر فاسألني مجددًا.')}</span></label></div>
      <footer><button type="button" class="btn" data-act="close">${L('Cancel', 'إلغاء')}</button>${btn(L('Approve and start', 'موافقة وتشغيل'), 'svc-approve', { cls: 'primary', dis: !ui.svcTick, busy: 'svcappr', busyLabel: L('Starting…', 'جارٍ التشغيل…') })}</footer></div></div>`;
  }
  function mergeDialog() {
    const l = Y.lanes.find((x) => x.id === 'lane-2');
    return `<div class="scrim" data-act="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="mg-h">
      <header><h2 id="mg-h">${L('Merge into main?', 'الدمج في main؟')}</h2><button type="button" class="btn ghost icon" data-act="close" aria-label="${L('Close', 'إغلاق')}">${ic('x')}</button></header>
      <div class="body"><p class="prose" style="margin-bottom:12px">${L('This merges', 'سيدمج هذا')} <span class="mono ltr">${l.branch}</span> ${L('into', 'في')} <span class="mono ltr">main</span> ${L('on this machine. It does not push.', 'على هذا الجهاز. لن يرفع التغييرات.')}</p>
        <dl class="kv" style="margin-bottom:14px"><dt>${L('Work item', 'المهمة')}</dt><dd>${idc('PF-0236')} ${esc(t(item('PF-0236').title))}</dd><dt>${L('Changes', 'التغييرات')}</dt><dd>${l.files} ${L('files', 'ملفات')} · <span class="diffstat"><span class="add">+${l.add}</span> <span class="del">−${l.del}</span></span></dd><dt>${L('Tests', 'الاختبارات')}</dt><dd class="mono">${l.tests}</dd></dl>
        <label class="tick"><input type="checkbox" data-act="merge-tick" ${ui.mergeTick ? 'checked' : ''}><span>${L('I reviewed the changes and want to merge them into main.', 'راجعت التغييرات وأريد دمجها في main.')}</span></label></div>
      <footer><button type="button" class="btn" data-act="close">${L('Cancel', 'إلغاء')}</button>${btn(L('Merge', 'دمج'), 'merge-do', { cls: 'primary', dis: !ui.mergeTick, busy: 'merge', busyLabel: L('Merging…', 'جارٍ الدمج…') })}</footer></div></div>`;
  }
  function sendBackDialog() {
    return `<div class="scrim" data-act="scrim"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="sb-h">
      <header><h2 id="sb-h">${L('Send back to its agent', 'إعادتها إلى وكيلها')}</h2><button type="button" class="btn ghost icon" data-act="close" aria-label="${L('Close', 'إغلاق')}">${ic('x')}</button></header>
      <div class="body"><p class="sub" style="margin:0 0 10px">${prov('claude')} · lane-3 · ${idc('PF-0237')}</p>
        <div class="field"><label for="sb-n">${L('Instructions', 'التعليمات')}</label><textarea id="sb-n" class="textarea" rows="4">${L('Rebase on main and resolve the conflicts in RecurringInvoiceJob.php and BillingCalendar.php. Keep the February fix from PF-0237 and the startOfDay() from PF-0230, then verify again.', 'أعد التأسيس على main وحلّ التعارضات في RecurringInvoiceJob.php وBillingCalendar.php. احتفظ بإصلاح فبراير من PF-0237 وstartOfDay()‎ من PF-0230، ثم تحقق مجددًا.')}</textarea></div></div>
      <footer><button type="button" class="btn" data-act="close">${L('Cancel', 'إلغاء')}</button>${btn(L('Send', 'إرسال'), 'sendback-do', { cls: 'primary', icon: 'send', busy: 'sendback', busyLabel: L('Sending…', 'جارٍ الإرسال…') })}</footer></div></div>`;
  }

  // Command palette
  function paletteEntries() {
    const go = (s, st, en, ar, icon, k) => ({ g: 'nav', label: L(en, ar), icon, run: () => nav(s, st), kbd: k });
    const acts = [
      { g: 'act', label: L('New work…', 'عمل جديد…'), icon: 'plus', kbd: ['C'], run: () => { ui.dialog = 'new'; rr(); } },
      { g: 'act', label: L('Approve spec PF-0238…', 'الموافقة على مواصفات PF-0238…'), icon: 'check', run: () => nav('item', 'approval') },
      { g: 'act', label: L('Start services', 'تشغيل الخدمات'), icon: 'play', run: () => { nav('services'); } },
      { g: 'act', label: L('Switch agent for PF-0241 → Claude Code', 'تبديل وكيل PF-0241 ← Claude Code'), icon: 'agent', run: () => doSwitchAgent() },
      { g: 'act', label: L('Resume S-29 from handoff', 'متابعة S-29 من التسليم'), icon: 'play', run: () => nav('agents', 'interrupted') },
      { g: 'act', label: L('Ask the agent to fix PF-0244', 'اطلب من الوكيل إصلاح PF-0244'), icon: 'spark', run: () => { toast(L('Sent to Codex: fix the 2 failing VAT tests.', 'أُرسل إلى Codex: أصلح اختباري الضريبة الفاشلين.'), 'active'); } },
      { g: 'act', label: L('Toggle theme', 'تبديل السمة'), icon: 'sun', run: () => C.set({ theme: C.theme === 'dark' ? 'light' : 'dark' }) },
      { g: 'act', label: L('Switch language → العربية', 'تبديل اللغة ← English'), icon: 'globe', run: () => C.set({ lang: C.lang === 'ar' ? 'en' : 'ar' }) }
    ];
    const navs = [go('home', 'default', 'Inbox', 'الوارد', 'inbox', ['G', 'I']), go('workspace', 'default', 'My work', 'عملي', 'mine'), go('board', 'default', 'Workflow board', 'لوحة سير العمل', 'board', ['G', 'W']), go('chat', 'default', 'Conversation', 'المحادثة', 'chat'), go('agents', 'default', 'Agents', 'الوكلاء', 'agent', ['G', 'A']), go('queue', 'default', 'Queue & parallel', 'الطابور والتوازي', 'queue'), go('merge', 'default', 'Review & merge', 'المراجعة والدمج', 'merge'), go('memory', 'default', 'Overview & memory', 'النظرة العامة والذاكرة', 'memory'), go('services', 'default', 'Services', 'الخدمات', 'server'), go('verify', 'default', 'Verification', 'التحقق', 'verify'), go('onboarding', 'default', 'Add a project', 'إضافة مشروع', 'folder'), go('settings', 'default', 'Settings', 'الإعدادات', 'settings')];
    const its = allItems().map((i) => ({ g: 'item', label: t(i.title), id: i.id, state: i.state, run: () => openItem(i.id) }));
    return acts.concat(navs, its);
  }
  let palSel = 0, palList = [];
  function paletteResults(q) {
    q = (q || '').trim().toLowerCase();
    palList = paletteEntries().filter((e) => !q || (e.label + ' ' + (e.id || '')).toLowerCase().includes(q)).slice(0, 18);
    if (palSel >= palList.length) palSel = 0;
    const groups = { act: L('Actions', 'إجراءات'), nav: L('Go to', 'انتقال إلى'), item: L('Work items', 'المهام') };
    let html = '', last = null;
    palList.forEach((e, i) => {
      if (e.g !== last) { html += `<div class="pg" role="presentation">${groups[e.g]}</div>`; last = e.g; }
      html += `<button type="button" class="po" role="option" id="po-${i}" aria-selected="${i === palSel}" data-pal="${i}">${e.g === 'item' ? glyphIc(e.state) + idc(e.id) : ic(e.icon)}<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(e.label)}</span>${e.kbd ? kb(...e.kbd) : ''}</button>`;
    });
    return html || `<p class="muted" style="padding:16px;margin:0">${L('No results', 'لا نتائج')}</p>`;
  }
  function paletteHtml() {
    return `<div class="scrim" data-act="scrim" style="padding-top:12vh"><div class="palette" role="dialog" aria-modal="true" aria-label="${L('Command palette', 'لوحة الأوامر')}">
      <div class="pin">${ic('search')}<input id="pal-in" role="combobox" aria-expanded="true" aria-controls="pal-res" aria-activedescendant="po-0" autocomplete="off" placeholder="${L('Search work, jump to a page, or run an action…', 'ابحث عن مهمة أو انتقل إلى صفحة أو نفّذ إجراءً…')}"><kbd>Esc</kbd></div>
      <div class="pres" id="pal-res" role="listbox">${paletteResults('')}</div>
      <div class="pfoot"><span><kbd>↑</kbd><kbd>↓</kbd> ${L('move', 'تنقّل')}</span><span><kbd>↵</kbd> ${L('open', 'فتح')}</span><span><kbd>Esc</kbd> ${L('close', 'إغلاق')}</span></div></div></div>`;
  }

  /* ---------------- render ---------------- */
  function render(ctx) {
    C = ctx;
    const key = ctx.screen + '|' + ctx.state;
    if (key !== ui.key) { ui.key = key; palSel = 0; preset(ctx.screen, ctx.state); ui.focus = 'h1'; }
    const app = document.getElementById('app');
    const scr = (S[ctx.screen] || S.home)();
    let overlay = '';
    if (ui.dialog === 'gate') overlay = gateDialog();
    else if (ui.dialog === 'new') overlay = newWorkDialog();
    else if (ui.dialog === 'svc') overlay = approveSvcDialog();
    else if (ui.dialog === 'merge') overlay = mergeDialog();
    else if (ui.dialog === 'sendback') overlay = sendBackDialog();
    if (ui.palette) overlay = paletteHtml();
    app.innerHTML = `<div class="shell ${ui.drawer ? 'drawer-open' : ''}" data-screen="${ctx.screen}">${sidebar()}<div class="drawer-scrim" data-act="drawer-close"></div>
      <div class="main">${topbar()}<main class="content" id="content">${scr}</main></div>${tabbar()}</div>${overlay}`;
    // focus management
    if (ui.palette) { const i = document.getElementById('pal-in'); if (i) i.focus(); }
    else if (ui.dialog && ui.focusDialog) { ui.focusDialog = false; const d = app.querySelector('[role=dialog] input.input, [role=dialog] textarea') || app.querySelector('[role=dialog] .tick input, [role=dialog] footer .btn'); if (d) d.focus(); }
    else if (ui.focus === 'h1' && !ctx.embedded && document.activeElement === document.body) { /* keep page focus neutral on first paint */ }
    else if (ui.focus && ui.focus !== 'h1') { const el = app.querySelector(ui.focus); if (el) el.focus(); }
    ui.focus = null;
  }

  /* ---------------- actions ---------------- */
  function openItem(id) {
    if (C.screen === 'item') { ui.item = id; ui.tab = 'overview'; ui.menu = null; ui.palette = false; rr(); return; }
    nav('item', 'default', { item: id, tab: 'overview' });
  }
  function doSwitchAgent() {
    ui.menu = null; ui.palette = false; rr();
    toast(L('Agent switched. Claude Code continues PF-0241 from the last checkpoint; Codex keeps nothing running.', 'تم تبديل الوكيل. يتابع Claude Code المهمة PF-0241 من آخر نقطة تحقق، ولا يبقى Codex يعمل.'), 'active');
  }
  const MSG = {
    monitor: ['Monitor mode: pick a team project folder. Nothing in it will be changed.', 'وضع المتابعة: اختر مجلد مشروع فريق. لن يتغير فيه شيء.', 'wait'],
    hold: ['Put on hold. It keeps its place and evidence.', 'عُلّقت المهمة. تحتفظ بمكانها وأدلتها.', 'wait'],
    close: ['Closing without delivery asks for a reason first.', 'الإغلاق دون تسليم يطلب سببًا أولًا.', 'wait'],
    stop: ['Stop requested. The agent finishes the current tool call, then records a handoff.', 'طُلب الإيقاف. يُنهي الوكيل الأداة الحالية ثم يسجّل التسليم.', 'wait'],
    attach: ['File picker opens here (prototype).', 'يُفتح منتقي الملفات هنا (نموذج أولي).', 'wait'],
    editor: ['Opening BillingCalendar.php in your editor…', 'جارٍ فتح BillingCalendar.php في محررك…', 'active'],
    cleanup: ['Worktree lane-2 removed. The branch is kept.', 'أُزيلت نسخة العمل lane-2. بقي الفرع.', 'done'],
    'open-url': ['Opening http://mizan.localhost:8000 …', 'جارٍ فتح http://mizan.localhost:8000 …', 'active'],
    copied: ['Copied to clipboard.', 'تم النسخ.', 'done'],
    'find-svc': ['Your agent looks for services in the repository and proposes them for approval.', 'يبحث الوكيل عن الخدمات في المستودع ويقترحها للموافقة.', 'active'],
    lane: ['Choose up to 4 items to run in parallel workspaces.', 'اختر حتى 4 مهام لتشغيلها في مساحات عمل موازية.', 'wait'],
    picker: ['Folder picker opens here (prototype).', 'يُفتح منتقي المجلدات هنا (نموذج أولي).', 'wait'],
    changes: ['Your change request goes to the agent; it revises the draft.', 'يذهب طلب التعديل إلى الوكيل ليعدّل المسودة.', 'wait'],
    souq: ['Souq Basket opens in My work (prototype uses Mizan data).', 'يُفتح Souq Basket في «عملي» (يستخدم النموذج بيانات ميزان).', 'done'],
    terminal: ['Run “yallaflow agent connect claude” in a terminal to link this session.', 'شغّل «yallaflow agent connect claude» في الطرفية لربط الجلسة.', 'wait'],
    'resume-hold': ['Work resumed. It goes back to Decide.', 'استُؤنف العمل. يعود إلى القرار.', 'done']
  };
  const A = {
    go: (el) => { ui.drawer = false; nav(el.dataset.screen, el.dataset.state || 'default'); },
    'open-item': (el) => { ui.drawer = false; openItem(el.dataset.id); },
    'sel-item': (el) => { ui.item = el.dataset.id; ui.tab = 'overview'; ui.listMode = false; rr(); },
    'list-mode': () => { ui.listMode = true; rr(); },
    'sel-run': (el) => { ui.verify = el.dataset.id; rr(); },
    'sel-lane': (el) => { ui.lane = el.dataset.id; rr(); },
    'svc-sel': (el, e) => { if (e.target.closest('button,a')) return; ui.svcSel = el.dataset.id; rr(); },
    tab: (el) => { ui.tab = el.dataset.tab; rr(); },
    view: (el) => { ui.view = el.dataset.v; store.set('view', ui.view); rr(); },
    filter: (el) => { ui.filter = el.dataset.f; rr(); },
    menu: (el) => { const m = el.dataset.menu; ui.menu = ui.menu === m ? null : m; rr(); const f = document.querySelector('.menu .mi'); if (ui.menu && f) f.focus(); },
    'switch-proj': (el) => {
      ui.menu = null; const id = el.dataset.id;
      if (id === 'nawa') { nav('workspace', 'empty'); return; }
      if (id === 'souq') { nav('onboarding', 'default', { ob: { flow: 'existing', step: 2, discovered: true } }); return; }
      if (id !== 'mizan') toast(L(`${Y.projects.find((p) => p.id === id).name}: this prototype shows Mizan's data.`, `${Y.projects.find((p) => p.id === id).name}: يعرض هذا النموذج بيانات ميزان.`), 'wait');
      ui.proj = 'mizan'; nav('workspace');
    },
    'ob-start': (el) => { ui.menu = null; const f = el.dataset.flow || null; const st = +(el.dataset.step || 0); nav('onboarding', 'default', { ob: { flow: f, step: st, discovered: st === 2 } }); },
    'ob-next': () => { ui.ob.step++; ui.focus = '.ob h1'; rr(); },
    'ob-back': () => { ui.ob.step--; if (ui.ob.step === 2 && ui.ob.flow === 'existing') ui.ob.step = 1; ui.focus = '.ob h1'; rr(); },
    'ob-tick': (el) => { ui.ob.tick = el.checked; rr(); },
    'ob-ntick': (el) => { ui.ob.ntick = el.checked; rr(); },
    'ob-stack': (el) => { ui.ob.stack = el.value; },
    'ob-agent': (el) => { ui.ob.agent = el.value; },
    'ob-setup': (el) => { if (el.getAttribute('aria-disabled') === 'true') { toast(L('Tick the box to confirm the changes first.', 'ضع العلامة لتأكيد التغييرات أولًا.'), 'you'); return; } busy('obsetup', 700, () => { ui.ob.step = 2; ui.ob.discovered = false; setTimeout(() => { ui.ob.discovered = true; rr(); }, 1600); }); },
    'ob-approve': (el) => { if (el.getAttribute('aria-disabled') === 'true') { toast(L('A note and the tick are required to approve.', 'الملاحظة والعلامة مطلوبتان للموافقة.'), 'you'); return; } busy('obappr', 800, () => { ui.ob.approved = true; toast(L('Project understanding approved. It is now project memory.', 'تمت الموافقة على فهم المشروع. أصبح الآن ذاكرة المشروع.'), 'done'); }); },
    'ob-create': () => busy('obcreate', 1200, () => { ui.ob.created = true; toast(L('Nawa created in ~/Projects/nawa', 'تم إنشاء Nawa في ~/Projects/nawa'), 'done'); }),
    'new-work': () => { ui.dialog = 'new'; ui.focusDialog = true; ui.menu = null; rr(); },
    'create-work': () => {
      const v = (document.getElementById('nw-t') || {}).value || L('Untitled work', 'عمل بلا عنوان');
      busy('create', 800, () => {
        const id = 'PF-02' + (45 + ui.newItems.length);
        ui.newItems.unshift({ id, title: T(v, v), type: 'change', scope: 'bounded', station: 0, stage: 'INTAKE', state: 'new', completion: 0, agent: 'codex', last: T('now', 'الآن'), sources: 0, next: T('Your agent classifies this request (type and size).', 'سيصنّف الوكيل هذا الطلب (النوع والحجم).') });
        ui.dialog = null; toast(`${id} ${L('created. Codex is classifying it.', 'أُنشئت. يصنّفها Codex الآن.')}`, 'done');
      });
    },
    'create-first': () => busy('createFirst', 900, () => toast(L('PF-0001 created in Nawa. Codex starts with Understand.', 'أُنشئت PF-0001 في Nawa. يبدأ Codex بالفهم.'), 'done')),
    suggest: (el) => { const ta = document.getElementById('first-work'); if (ta) { ta.value = el.dataset.text; ta.focus(); } },
    close: () => { ui.dialog = null; ui.menu = null; rr(); },
    scrim: (el, e) => { if (e.target === el) { ui.dialog = null; ui.palette = false; rr(); } },
    palette: () => { ui.palette = true; ui.menu = null; palSel = 0; rr(); },
    drawer: () => { ui.drawer = true; rr(); },
    'drawer-close': () => { ui.drawer = false; rr(); },
    'open-gate': () => { ui.dialog = 'gate'; ui.focusDialog = true; rr(); },
    'gate-dec': (el) => { ui.gate.decision = el.dataset.v; rr(); },
    'gate-tick': (el) => { ui.gate.tick = el.checked; rr(); },
    'gate-submit': (el) => {
      if (el.getAttribute('aria-disabled') === 'true') { ui.gate.tried = true; ui.focus = !ui.gate.note.trim() ? '#gnote' : '.tick input'; rr(); return; }
      busy('gate', 900, () => {
        ui.dialog = null;
        if (ui.gate.decision === 'approve') { ui.gateDone = true; toast(L('Specification approved with your note. The agent continues to the plan.', 'تمت الموافقة على المواصفات مع ملاحظتك. يتابع الوكيل إلى الخطة.'), 'done'); }
        else toast(L('Changes requested. The agent revises the specification.', 'طُلبت تعديلات. يعدّل الوكيل المواصفات.'), 'wait');
      });
    },
    'perm-allow': () => busy('perm', 600, () => {
      ui.perm = 'allowed';
      ui.chatExtra.push({ who: 'steps', items: [{ kind: 'run', text: 'php artisan migrate --database=testing', ok: true }] });
      ui.typing = true;
      setTimeout(() => { ui.typing = false; ui.chatExtra.push({ who: 'agent', at: '10:37', text: T('Migration ran on the testing database (1 table created). Writing the numbering tests now.', 'تم تشغيل الترحيل على قاعدة بيانات الاختبار (أُنشئ جدول واحد). أكتب اختبارات الترقيم الآن.') }); rr(); }, 1300);
    }),
    'perm-deny': () => { ui.perm = 'denied'; ui.chatExtra.push({ who: 'agent', at: '10:36', text: T('Understood — I will not run the migration. I will write the tests against an in-memory schema instead and flag it in the plan.', 'مفهوم — لن أشغّل الترحيل. سأكتب الاختبارات على مخطط في الذاكرة وأشير إلى ذلك في الخطة.') }); rr(); },
    send: () => {
      const ta = document.getElementById('composer'); const v = ta && ta.value.trim(); if (!v) { ta && ta.focus(); return; }
      ui.chatExtra.push({ who: 'user', at: '10:38', text: T(v, v) }); ui.typing = true; if (ui.tab !== 'activity' && C.screen === 'item') ui.tab = 'activity'; rr();
      setTimeout(() => { ui.typing = false; ui.chatExtra.push({ who: 'agent', at: '10:38', text: T('Noted. I will apply that in the current step and mention it in the next checkpoint.', 'تم. سأطبّق ذلك في الخطوة الحالية وأذكره في نقطة التحقق التالية.') }); rr(); const c = document.getElementById('content'); if (c) c.querySelector('.detail')?.scrollTo(0, 1e6); }, 1400);
    },
    pin: (el) => { const id = el.dataset.id; const i = ui.pinned.indexOf(id); if (i >= 0) ui.pinned.splice(i, 1); else ui.pinned.push(id); ui.menu = null; rr(); toast(i >= 0 ? L(`${id} unpinned`, `أُلغي تثبيت ${id}`) : L(`${id} pinned to the sidebar`, `ثُبّتت ${id} في الشريط الجانبي`), 'done'); },
    'copy-id': (el) => { try { navigator.clipboard && navigator.clipboard.writeText(el.dataset.id); } catch (e) { /* ignore */ } ui.menu = null; rr(); toast(L(`${el.dataset.id} copied`, `تم نسخ ${el.dataset.id}`), 'done'); },
    'switch-agent': () => doSwitchAgent(),
    toast: (el, e) => { e.preventDefault(); const m = MSG[el.dataset.msg]; ui.menu = null; if (m) { rr(); toast(L(m[0], m[1]), m[2]); } },
    'hide-checklist': () => { ui.checklistHidden = true; rr(); toast(L('Getting started hidden. Find it again in Settings.', 'أُخفيت قائمة البداية. تجدها في الإعدادات.'), 'done'); },
    resume: () => busy('resume', 1000, () => { ui.resumed = true; toast(L('S-29 resumed from the recorded handoff.', 'استُؤنفت S-29 من التسليم المسجّل.'), 'done'); }),
    handoff: () => { ui.handoffOpen = !ui.handoffOpen; rr(); },
    qmove: (el) => { if (el.getAttribute('aria-disabled') === 'true') return; const id = el.dataset.id, d = +el.dataset.d; const i = ui.qorder.indexOf(id), j = i + d; [ui.qorder[i], ui.qorder[j]] = [ui.qorder[j], ui.qorder[i]]; ui.focus = `[data-act=qmove][data-id="${id}"][data-d="${d}"]`; rr(); toast(L(`${id} moved to position ${j + 1}`, `نُقلت ${id} إلى الموضع ${j + 1}`), 'done'); },
    qpause: () => { ui.qpaused = !ui.qpaused; rr(); toast(ui.qpaused ? L('Queue paused after the current step.', 'سيتوقف الطابور بعد الخطوة الحالية.') : L('Queue continues.', 'يتابع الطابور.'), 'wait'); },
    qbetween: () => { ui.qBetween = !ui.qBetween; rr(); },
    'merge-confirm': () => { ui.dialog = 'merge'; ui.mergeTick = false; ui.focusDialog = true; rr(); },
    'merge-tick': (el) => { ui.mergeTick = el.checked; rr(); },
    'merge-do': (el) => { if (el.getAttribute('aria-disabled') === 'true') return; busy('merge', 1200, () => { ui.merged['lane-2'] = true; ui.dialog = null; toast(L('Merged lane-2 into main. Nothing was pushed.', 'دُمجت lane-2 في main. لم يُرفع شيء.'), 'done'); }); },
    sendback: (el) => { if (el.getAttribute('aria-disabled') === 'true') return; ui.dialog = 'sendback'; ui.focusDialog = true; rr(); },
    'sendback-2': () => toast(L('Choose what should change first (prototype).', 'اختر ما يجب تغييره أولًا (نموذج أولي).'), 'wait'),
    'sendback-do': () => busy('sendback', 900, () => { ui.sentBack['lane-3'] = true; ui.dialog = null; toast(L('Sent back to Claude Code with your instructions.', 'أُعيدت إلى Claude Code مع تعليماتك.'), 'done'); }),
    'approve-svc': (el) => { ui.dialog = 'svc'; ui.dialogArg = el.dataset.id; ui.svcTick = false; ui.focusDialog = true; rr(); },
    'svc-tick': (el) => { ui.svcTick = el.checked; rr(); },
    'svc-approve': (el) => {
      if (el.getAttribute('aria-disabled') === 'true') return;
      const id = ui.dialogArg;
      busy('svcappr', 700, () => {
        ui.dialog = null; ui.svc[id] = { state: 'starting', approved: true }; ui.svcSel = id;
        setTimeout(() => { ui.svc[id].state = 'running'; if (id === 'redis' && ui.svc.queue.state === 'failed') { ui.svc.queue.state = 'running'; } rr(); toast(L('Redis is running. The queue worker reconnected.', 'Redis يعمل. أعاد عامل الطابور الاتصال.'), 'done'); }, 1200);
      });
    },
    'svc-stop': (el) => { ui.svc[el.dataset.id].state = 'stopped'; rr(); toast(L('Service stopped.', 'أُوقفت الخدمة.'), 'wait'); },
    'svc-start': (el) => { const id = el.dataset.id; ui.svc[id].state = 'starting'; ui.svcSel = id; rr(); setTimeout(() => { if (id === 'queue' && ui.svc.redis.state !== 'running') { ui.svc[id].state = 'failed'; rr(); toast(L('Queue worker failed again: Redis is not running.', 'فشل عامل الطابور مجددًا: Redis لا يعمل.'), 'fail'); } else { ui.svc[id].state = 'running'; rr(); toast(L('Service running.', 'الخدمة تعمل.'), 'done'); } }, 1000); },
    'svc-all': () => busy('svcall', 1000, () => { Object.keys(ui.svc).forEach((k) => { const s = ui.svc[k]; if (s.approved && s.state === 'stopped') s.state = 'running'; }); toast(L('All approved services started. Redis still needs your approval.', 'بدأت كل الخدمات الموافق عليها. ما زال Redis يحتاج موافقتك.'), ui.svc.redis.approved ? 'done' : 'wait'); }),
    rerun: () => busy('rerun', 1500, () => { const v = Y.verification.find((x) => x.id === ui.verify); toast(v.ok ? L(`V-017 recorded: ${v.passed} passed.`, `سُجّل V-017: ${v.passed} ناجح.`) : L('V-017 recorded: still 2 failures.', 'سُجّل V-017: ما زال هناك إخفاقان.'), v.ok ? 'done' : 'fail'); }),
    'ask-fix': () => busy('askfix', 800, () => toast(L('Sent to Codex: fix the 2 failing VAT tests, then verify again.', 'أُرسل إلى Codex: أصلح اختباري الضريبة الفاشلين ثم تحقق مجددًا.'), 'active')),
    classify: () => busy('classify', 900, () => toast(L('Codex classified PF-0243 as an exploratory investigation.', 'صنّف Codex المهمة PF-0243 بحثًا استكشافيًا.'), 'done')),
    revalidate: (el) => toast(L(`Asked Codex to revalidate ${el.dataset.id}. The chat is prefilled for you to send.`, `طُلب من Codex إعادة التحقق من ${el.dataset.id}. تم تجهيز الرسالة لترسلها.`), 'active'),
    'test-conn': () => busy('test', 1100, () => toast(L('Codex connection OK (412 ms).', 'اتصال Codex سليم (412 ms).'), 'done')),
    switch: (el) => { el.setAttribute('aria-checked', el.getAttribute('aria-checked') === 'true' ? 'false' : 'true'); },
    lang: (el) => C.set({ lang: el.dataset.v }),
    theme: (el) => C.set({ theme: el.dataset.v }),
    noop: () => {}
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('#yfp-bar')) return;
    const pal = e.target.closest('[data-pal]');
    if (pal) { const en = palList[+pal.dataset.pal]; ui.palette = false; rr(); en && en.run(); return; }
    const el = e.target.closest('[data-act]');
    if (ui.menu && !e.target.closest('[data-menu-root]') && !(el && el.dataset.act === 'menu')) { ui.menu = null; if (!el) { rr(); return; } }
    if (!el || !document.getElementById('app').contains(el)) return;
    const fn = A[el.dataset.act];
    if (fn) {
      if (el.tagName === 'A') e.preventDefault();
      if (el.type === 'checkbox' || el.type === 'radio') { fn(el, e); return; }
      fn(el, e);
    }
  });
  document.addEventListener('input', (e) => {
    const k = e.target.dataset && e.target.dataset.input;
    if (e.target.id === 'pal-in') { palSel = 0; document.getElementById('pal-res').innerHTML = paletteResults(e.target.value); return; }
    if (k === 'gnote') {
      ui.gate.note = e.target.value;
      const ok = ui.gate.note.trim() && ui.gate.tick;
      const b = document.querySelector('[data-act=gate-submit]'); if (b) { if (ok) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); }
      const w = document.getElementById('gate-why'); if (w) w.textContent = ok ? L('Ready to record your decision.', 'جاهز لتسجيل قرارك.') : L('Needs a note and the tick.', 'يحتاج ملاحظة والعلامة.');
    }
    if (k === 'obnote') {
      ui.ob.note = e.target.value;
      const ok = ui.ob.note.trim() && ui.ob.ntick;
      const b = document.querySelector('[data-act=ob-approve]'); if (b) { if (ok) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true'); }
      const w = document.getElementById('obwhy2'); if (w) w.textContent = ok ? '' : L('A note and the tick are required', 'الملاحظة والعلامة مطلوبتان');
    }
  });
  // queue drag and drop
  let dragId = null;
  document.addEventListener('dragstart', (e) => { const r = e.target.closest && e.target.closest('[data-drag]'); if (r) { dragId = r.dataset.drag; e.dataTransfer.effectAllowed = 'move'; } });
  document.addEventListener('dragover', (e) => { if (dragId && e.target.closest('[data-drag]')) e.preventDefault(); });
  document.addEventListener('drop', (e) => { const r = e.target.closest('[data-drag]'); if (!dragId || !r) return; e.preventDefault(); const from = ui.qorder.indexOf(dragId), to = ui.qorder.indexOf(r.dataset.drag); ui.qorder.splice(to, 0, ui.qorder.splice(from, 1)[0]); dragId = null; rr(); toast(L('Queue reordered.', 'أُعيد ترتيب الطابور.'), 'done'); });

  let gPrefix = false;
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ui.palette = !ui.palette; ui.dialog = null; palSel = 0; rr(); return; }
    if (ui.palette) {
      if (e.key === 'Escape') { ui.palette = false; rr(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palList.length) % palList.length;
        document.querySelectorAll('[data-pal]').forEach((b) => b.setAttribute('aria-selected', String(+b.dataset.pal === palSel)));
        const s = document.getElementById('po-' + palSel); if (s) s.scrollIntoView({ block: 'nearest' });
        document.getElementById('pal-in').setAttribute('aria-activedescendant', 'po-' + palSel); return;
      }
      if (e.key === 'Enter') { e.preventDefault(); const en = palList[palSel]; ui.palette = false; rr(); en && en.run(); return; }
      return;
    }
    if (e.key === 'Escape') { if (ui.dialog || ui.menu || ui.drawer) { ui.dialog = null; ui.menu = null; ui.drawer = false; rr(); } return; }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { if (ui.dialog === 'new') A['create-work'](); else if (e.target.id === 'composer') A.send(); return; }
    if (typing || e.metaKey || e.ctrlKey || e.altKey || ui.dialog) return;
    const k = e.key.toLowerCase();
    if (gPrefix) { gPrefix = false; const m = { i: 'home', h: 'home', w: 'board', a: 'agents', m: 'memory', s: 'services', v: 'verify' }[k]; if (m) nav(m); return; }
    if (k === 'g') { gPrefix = true; setTimeout(() => { gPrefix = false; }, 900); return; }
    if (k === 'c' && !ui.first) { e.preventDefault(); A['new-work'](); }
    else if (k === 'v' && C.screen === 'board') { ui.view = ui.view === 'board' ? 'list' : 'board'; store.set('view', ui.view); rr(); }
    else if (k === 'a' && C.screen === 'item') nav('chat');
    else if (k === 'r' && C.screen === 'item' && ui.item === 'PF-0238' && !ui.gateDone) A['open-gate']();
    else if (k === 'p' && C.screen === 'item') A.pin({ dataset: { id: ui.item } });
    else if (ui.first && (k === 'n' || k === 'e')) nav('onboarding', 'default', { ob: { flow: k === 'n' ? 'new' : 'existing', step: 0 } });
  });

  /* ---------------- init ---------------- */
  YFProto.init({
    concept: 'Concept A', name: 'Ledger',
    screens: [
      { id: 'home', label: 'All projects / Home' }, { id: 'workspace', label: 'Project workspace' }, { id: 'board', label: 'Workflow board & list' },
      { id: 'item', label: 'Work item' }, { id: 'chat', label: 'AI agent chat' }, { id: 'agents', label: 'Agent execution center' },
      { id: 'queue', label: 'Queue & parallel' }, { id: 'memory', label: 'Overview & memory' }, { id: 'services', label: 'Services & runtime' },
      { id: 'verify', label: 'Testing & verification' }, { id: 'merge', label: 'Review & merge' }, { id: 'onboarding', label: 'New & existing project onboarding' },
      { id: 'settings', label: 'Settings' }
    ],
    states: [
      { id: 'first', label: 'First-time user', screen: 'home' }, { id: 'empty', label: 'Empty project', screen: 'workspace' },
      { id: 'active', label: 'Active project', screen: 'workspace' }, { id: 'working', label: 'Agent working', screen: 'chat' },
      { id: 'approval', label: 'Waiting for your approval', screen: 'item' }, { id: 'failed', label: 'Failed execution', screen: 'verify' },
      { id: 'interrupted', label: 'Interrupted session', screen: 'agents' }, { id: 'verified', label: 'Successful verification', screen: 'verify' },
      { id: 'conflict', label: 'Merge conflict', screen: 'merge' }, { id: 'services', label: 'Running services', screen: 'services' }
    ],
    render
  });
})();
