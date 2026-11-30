/* Concept B — shared UI helpers, shell (rail, status bar, menus, tray, dialogs, toasts). */
(function () {
  'use strict';
  const YF = window.YF, B = window.YFB;

  /* ---------- local UI state (not in the URL) ---------- */
  const S = {
    menu: null, dialog: null, view: 'board', filter: 'all', q: '', logOpen: false,
    density: 'compact', itemId: 'PF-0241', verifySel: 'V-016', mergeSel: 'lane-2', svcSel: 'queue', sessionSel: 'S-31',
    onb: { flow: 'new', step: 0, tick: false, discover: 0, decided: null, note: '' },
    gate: { decision: 'approve', note: '', tick: false, busy: false, done: null },
    perm: null, chatExtra: [], composer: '', busy: {}, svc: {}, merged: {}, sentBack: {}, inspector: 'criteria',
    briefing: { open: true }, sessions: {}, queuePaused: false, queueOrder: ['PF-0241', 'PF-0242', 'PF-0243'],
    created: [], lastKey: '', resumed: false, retried: {}
  };
  try { const d = localStorage.getItem('yfb-density'); if (d === 'comfortable') S.density = d; } catch (e) { /* storage unavailable */ }

  let C = null; // current ctx
  const L = (en, ar) => (C && C.lang === 'ar' ? ar : en);
  const t = (o) => (C ? C.t(o) : (o && o.en) || o);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* isolate IDs, paths and commands from the surrounding direction */
  const code = (s, cls = '') => `<bdi class="code ${cls}" dir="ltr">${esc(s)}</bdi>`;
  const ml = (en, ar) => `<span class="ml">${L(en, ar)}</span>`;
  /* split mixed-direction ' · ' strings so each part is its own bidi run */
  const bidiParts = (str) => String(str).split(' · ').map((x) => `<bdi>${esc(x)}</bdi>`).join(' · ');
  const num = (n) => `<span class="num">${n}</span>`;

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
    up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6', ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', menu: 'M4 7h16M4 12h16M4 17h16', resume: 'M5 12a7 7 0 1 0 2-5M5 4v4h4'
  };
  const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${P[n] || ''}"/></svg>`;

  /* ---------- status vocabulary (glyph + text, never colour alone) ---------- */
  const TONE = { you: 'you', fail: 'fail', active: 'work', paused: 'mute', queued: 'queue', new: 'queue', agent: 'mute', held: 'mute', done: 'ok' };
  const chip = (state) => { const s = YF.states[state]; return `<span class="chip t-${TONE[state]}"><span class="g" aria-hidden="true">${s.glyph}</span>${t(s.label)}</span>`; };
  const tchip = (tone, glyph, label) => `<span class="chip t-${tone}"><span class="g" aria-hidden="true">${glyph}</span>${label}</span>`;
  const sessTone = { working: ['work', '●', T2('Working', 'يعمل')], interrupted: ['mute', '‖', T2('Interrupted', 'متوقفة')], done: ['ok', '✓', T2('Finished', 'اكتملت')], blocked: ['fail', '✕', T2('Blocked', 'متوقفة')], failed: ['fail', '✕', T2('Failed', 'فشلت')], paused: ['mute', '‖', T2('Paused', 'موقوفة مؤقتًا')], stopped: ['mute', '■', T2('Stopped', 'أُوقفت')] };
  function T2(en, ar) { return { en, ar }; }
  const schip = (st) => { const x = sessTone[st] || sessTone.working; return tchip(x[0], x[1], t(x[2])); };
  const provider = (p) => `<span class="prov prov-${p}">${p === 'codex' ? 'Codex' : 'Claude Code'}${p === 'claude' ? `<span class="exp">${L('exp.', 'تجريبي')}</span>` : ''}</span>`;
  const item = (id) => YF.items.find((i) => i.id === id);

  /* ---------- project context by state ---------- */
  function project() {
    if (C.state === 'first') return null;
    if (C.state === 'empty') return YF.projects.find((p) => p.id === 'nawa');
    return S.projectId ? YF.projects.find((p) => p.id === S.projectId) || YF.projects[0] : YF.projects[0];
  }

  /* ---------- navigation model ---------- */
  const NAV = [
    { id: 'home', icon: 'home', l: T2('All projects', 'كل المشاريع') },
    { id: 'workspace', icon: 'workspace', l: T2('Project workspace', 'مساحة عمل المشروع') },
    { id: 'board', icon: 'board', l: T2('Board & list', 'اللوحة والقائمة') },
    { id: 'item', icon: 'item', l: T2('Work item', 'المهمة') },
    { id: 'chat', icon: 'chat', l: T2('Agent console', 'وحدة الوكيل') },
    { id: 'agents', icon: 'agents', l: T2('Agent execution', 'تشغيل الوكلاء') },
    { id: 'queue', icon: 'queue', l: T2('Queue & parallel', 'الطابور والتوازي') },
    { id: 'verify', icon: 'verify', l: T2('Testing & verification', 'الاختبار والتحقق') },
    { id: 'merge', icon: 'merge', l: T2('Review & merge', 'المراجعة والدمج') },
    { id: 'services', icon: 'services', l: T2('Services & runtime', 'الخدمات والتشغيل') },
    { id: 'memory', icon: 'memory', l: T2('Overview & memory', 'النظرة العامة والذاكرة') },
    { sep: true },
    { id: 'onboarding', icon: 'onboarding', l: T2('New or existing project', 'مشروع جديد أو قائم') },
    { id: 'settings', icon: 'settings', l: T2('Settings', 'الإعدادات') }
  ];

  function rail() {
    return `<nav class="rail" aria-label="${L('Destinations', 'الوجهات')}">
      <a class="brand" href="#" data-go="home" aria-label="YallaFlow — ${L('All projects', 'كل المشاريع')}"><span class="mark" aria-hidden="true">YF</span></a>
      <ul>${NAV.map((n) => n.sep ? '<li class="sep" role="separator"></li>' : `<li><button class="rbtn" data-go="${n.id}" data-tip="${esc(t(n.l))}" aria-label="${esc(t(n.l))}" ${C.screen === n.id ? 'aria-current="page"' : ''}>${ic(n.icon)}${n.id === 'merge' ? '<span class="rdot t-fail" aria-hidden="true"></span>' : ''}${n.id === 'agents' && C.state !== 'first' ? '<span class="rdot t-work" aria-hidden="true"></span>' : ''}</button></li>`).join('')}</ul>
    </nav>`;
  }

  function mobileNav() {
    const tabs = [['home', 'home', T2('Home', 'الرئيسية')], ['workspace', 'workspace', T2('Workspace', 'المساحة')], ['agents', 'agents', T2('Agents', 'الوكلاء')], ['tray', 'bell', T2('Needs you', 'بانتظارك')], ['more', 'menu', T2('More', 'المزيد')]];
    const n = needsCount();
    return `<nav class="mnav" aria-label="${L('Main', 'الرئيسية')}">${tabs.map(([id, icn, l]) => {
      const isMenu = id === 'tray' || id === 'more';
      const cur = !isMenu && C.screen === id;
      return `<button class="mtab ${id === 'tray' && n ? 'has-you' : ''}" ${isMenu ? `data-menu="${id}" aria-expanded="${S.menu === id}"` : `data-go="${id}"`} ${cur ? 'aria-current="page"' : ''}>${ic(icn)}<span>${t(l)}${id === 'tray' && n ? ` <b class="num">${n}</b>` : ''}</span></button>`;
    }).join('')}</nav>`;
  }

  function needsCount() { if (C.state === 'first' || C.state === 'empty') return 0; return B.approvals.filter((a) => !(a.kind === 'gate' && S.gate.done) && !(a.kind === 'perm' && S.perm) && !(a.kind === 'cmd' && S.svc.redis)).length; }

  function clock() { const d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join(':'); }

  function statusbar() {
    const p = project();
    const first = C.state === 'first';
    const n = needsCount();
    const v = YF.verification.find((x) => x.id === (S.retried['V-016'] ? 'V-017' : 'V-016'));
    const running = YF.sessions.filter((s) => s.state === 'working' && s.project === 'Mizan').length + 1; // + lane-4
    const svcUp = svcList().filter((s) => s.state === 'running').length;
    const inst = (key, label, val, tone = '', act = '') => `<button class="inst ${tone ? 't-' + tone : ''}" ${act} ><span class="ml">${label}</span><span class="iv">${val}</span></button>`;
    return `<header class="sbar">
      <div class="sb-left">
        <button class="pswitch" data-menu="project" aria-haspopup="menu" aria-expanded="${S.menu === 'project'}">
          ${p ? `<span class="pname">${esc(p.name)}</span><span class="pready ${p.status === 'setup' ? 't-you' : p.status === 'empty' ? 't-queue' : 't-ok'}" aria-hidden="true"></span><span class="sr">${p.status === 'empty' ? L('not started', 'لم يبدأ') : L('ready', 'جاهز')}</span>` : `<span class="pname muted">${L('No project yet', 'لا مشروع بعد')}</span>`}
          ${ic('chev', 'sm')}
        </button>
        ${p ? `<span class="branch">${ic('branch', 'sm')}${code(p.branch)}<span class="mode">${p.team ? L('Team', 'فريق') : L('Solo', 'فردي')}</span></span>` : ''}
      </div>
      <div class="instruments" role="group" aria-label="${L('Live instruments', 'المؤشرات الحية')}">
        ${first ? inst('setup', L('Setup', 'الإعداد'), `${num('2/4')} ${L('checks', 'فحوص')}`, 'you', 'data-go="home"')
        : C.state === 'empty' ? inst('agents', L('Agents', 'الوكلاء'), L('none yet', 'لا أحد بعد'), '', 'data-go="agents"')
        : inst('agents', L('Agents', 'الوكلاء'), `<span class="g" aria-hidden="true">●</span>${num(running)} ${L('running', 'تعمل')}`, 'work', 'data-go="agents"')}
        ${inst('you', L('Needs you', 'بانتظارك'), `<span class="g" aria-hidden="true">◆</span>${num(n)} ${n ? L('waiting', 'بانتظارك') : L('clear', 'لا شيء')}`, n ? 'you' : '', `data-menu="tray" aria-haspopup="dialog" aria-expanded="${S.menu === 'tray'}"`)}
        ${first || C.state === 'empty' ? '' : inst('svc', L('Services', 'الخدمات'), `${num(svcUp + '/' + svcList().length)} ${L('up', 'تعمل')}`, svcUp < svcList().length ? 'fail' : 'ok', 'data-go="services"')}
        ${first || C.state === 'empty' ? '' : S.retried['V-016'] ? inst('ver', L('Last verification', 'آخر تحقق'), `<span class="g" aria-hidden="true">✓</span>${code('V-017')} ${L('passed', 'ناجح')}`, 'ok', 'data-go="verify"') : inst('ver', L('Last verification', 'آخر تحقق'), `<span class="g" aria-hidden="true">✕</span>${code(v.id)} ${num(v.failed)} ${L('failed', 'فشل')}`, 'fail', 'data-go="verify" data-state="failed"')}
        ${first || C.state === 'empty' ? '' : inst('mem', L('Memory', 'الذاكرة'), `${num(86)} ${L('facts', 'حقيقة')} · ${num(4)} ${L('care', 'تحتاج عناية')}`, '', 'data-go="memory"')}
      </div>
      <div class="sb-right">
        ${first ? '' : `<button class="btn primary sm cw" data-dialog="create" aria-label="${L('Create work', 'إنشاء مهمة')}">${ic('plus', 'sm')}<span>${L('Create work', 'إنشاء مهمة')}</span></button>`}
        <span class="live" title="${L('Connected to the local console', 'متصل بوحدة التحكم المحلية')}"><span class="pulse" aria-hidden="true"></span><span class="ml">${L('Live', 'مباشر')}</span><bdi class="code clock" dir="ltr" id="clock">${clock()}</bdi></span>
        <button class="avatar" data-menu="user" aria-haspopup="menu" aria-expanded="${S.menu === 'user'}" aria-label="${L('Account and preferences', 'الحساب والتفضيلات')}">MA</button>
      </div>
    </header>`;
  }

  function svcList() { return YF.services.map((s) => Object.assign({}, s, S.svc[s.id] || {}, (s.id === 'queue' && S.svc.redis) ? { state: 'running', log: null } : {})); }

  /* ---------- menus & popovers ---------- */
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
    if (S.menu === 'tray') {
      const list = needsCount() ? B.approvals.filter((a) => !(a.kind === 'gate' && S.gate.done) && !(a.kind === 'perm' && S.perm) && !(a.kind === 'cmd' && S.svc.redis)) : [];
      const kind = { gate: T2('Review gate', 'بوابة مراجعة'), perm: T2('Agent permission', 'إذن للوكيل'), cmd: T2('Command approval', 'موافقة على أمر'), draft: T2('Understanding draft', 'مسودة الفهم') };
      return `<div class="pop pop-tray" role="dialog" aria-label="${L('Needs you', 'بانتظارك')}">
        <div class="pop-h">${ml('Needs you — all projects', 'بانتظارك — كل المشاريع')}<span class="muted small">${L('Decisions only you can make', 'قرارات لا يتخذها غيرك')}</span></div>
        ${list.length ? list.map((a) => `<button class="tray-row" data-go="${a.go[0]}" data-state="${a.go[1]}" ${a.go[2] ? `data-onb="${a.go[2].flow}" data-onbstep="${a.go[2].step}"` : ''}>
          <span class="tr-k t-you"><span class="g" aria-hidden="true">◆</span>${t(kind[a.kind])}</span>
          <span class="tr-t">${esc(t(a.text)).replace(/(php artisan[^—]*?testing)/, '<bdi dir="ltr" class="code">$1</bdi>')}</span>
          <span class="tr-m">${code(a.id)} · <bdi>${esc(a.project)}</bdi> · <bdi>${t(a.age)}</bdi></span></button>`).join('') : `<p class="pop-empty">${ic('verify')}<br>${L('Nothing needs you right now.', 'لا شيء بانتظارك الآن.')}</p>`}
      </div>`;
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
      return `<div class="sheet" role="dialog" aria-label="${L('All destinations', 'كل الوجهات')}"><div class="sheet-h">${ml('Go to', 'انتقل إلى')}<button class="ibtn" data-menu="more" aria-label="${L('Close', 'إغلاق')}">${ic('x')}</button></div>
        <div class="sheet-grid">${NAV.filter((n) => !n.sep).map((n) => `<button class="sheet-btn" data-go="${n.id}" ${C.screen === n.id ? 'aria-current="page"' : ''}>${ic(n.icon)}<span>${t(n.l)}</span></button>`).join('')}</div></div>`;
    }
    if (S.menu === 'item') {
      return `<div class="pop pop-item" role="menu" aria-label="${L('Work item actions', 'إجراءات المهمة')}">
        <button role="menuitem" class="mi" data-go="chat">${ic('chat', 'sm')}${L('Open agent console', 'فتح وحدة الوكيل')}</button>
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

  /* ---------- dialogs ---------- */
  function dialog() {
    const d = S.dialog; if (!d) return '';
    const shell = (title, body, foot, wide = '') => `<div class="scrim" data-close="1"></div><div class="dlg ${wide}" role="dialog" aria-modal="true" aria-labelledby="dlg-h"><div class="dlg-h"><h2 id="dlg-h">${title}</h2><button class="ibtn" data-close="1" aria-label="${L('Close', 'إغلاق')}" id="dlg-x">${ic('x')}</button></div><div class="dlg-b">${body}</div><div class="dlg-f">${foot}</div></div>`;
    if (d.type === 'create') {
      return shell(L('Create work', 'إنشاء مهمة'), `
        <label class="fld"><span>${L('What should change?', 'ما الذي يجب أن يتغير؟')}</span><textarea id="cw-text" rows="4" placeholder="${L('Describe the outcome in your words. Your agent classifies the type and size.', 'صِف النتيجة بكلماتك. سيصنّف الوكيل النوع والحجم.')}">${esc(S.cwText || '')}</textarea></label>
        <div class="fld-row"><label class="fld"><span>${L('Agent', 'الوكيل')}</span><select id="cw-agent"><option>Codex</option><option>${L('Claude Code (experimental)', 'Claude Code (تجريبي)')}</option></select></label>
        <label class="fld"><span>${L('After creating', 'بعد الإنشاء')}</span><select><option>${L('Add to the queue (Q-7)', 'أضف إلى الطابور (Q-7)')}</option><option>${L('Start now in a new session', 'ابدأ الآن في جلسة جديدة')}</option><option>${L('Only record it', 'سجّلها فقط')}</option></select></label></div>
        <div class="drop">${ic('file')}<span>${L('Attach a screenshot, PDF or spreadsheet — the original is kept as a source.', 'أرفق صورة أو PDF أو جدولًا — يُحفظ الأصل كمصدر.')}</span></div>
        <p class="hint">${L('The agent runs on your own Codex or Claude subscription. YallaFlow never asks for an API key.', 'يعمل الوكيل باشتراكك في Codex أو Claude. لا يطلب YallaFlow مفتاح API أبدًا.')}</p>`,
        `<button class="btn" data-close="1">${L('Cancel', 'إلغاء')}</button><button class="btn primary" data-act="create-go" ${S.busy.create ? 'aria-busy="true"' : ''}>${S.busy.create ? '<span class="spin" aria-hidden="true"></span>' + L('Creating…', 'جارٍ الإنشاء…') : L('Create work', 'إنشاء المهمة')}</button>`);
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
        `<button class="btn" data-close="1">${L('Cancel', 'إلغاء')}</button><button class="btn primary" data-act="cmd-go" aria-disabled="${!ok}" ${S.busy.cmd ? 'aria-busy="true"' : ''}>${S.busy.cmd ? '<span class="spin" aria-hidden="true"></span>' + L('Starting…', 'جارٍ التشغيل…') : L('Approve and start', 'وافق وشغّل')}</button>${ok ? '' : `<span class="why">${L('Tick the box to approve.', 'ضع علامة للموافقة.')}</span>`}`);
    }
    if (d.type === 'merge') {
      const ln = YF.lanes.find((l) => l.id === d.lane), it = item(ln.item);
      return shell(L('Merge into main?', 'الدمج في main؟'), `
        <p>${L('The console never merges on its own. This merges the parallel workspace into your branch on this machine. Nothing is pushed.', 'لا تدمج وحدة التحكم من تلقاء نفسها. سيُدمج مسار العمل الموازي في فرعك على هذا الجهاز. لن يُرفع شيء.')}</p>
        <dl class="kv"><dt>${L('Work item', 'المهمة')}</dt><dd>${code(it.id)} ${esc(t(it.title))}</dd><dt>${L('From', 'من')}</dt><dd>${code(ln.branch)}</dd><dt>${L('Into', 'إلى')}</dt><dd>${code('main')} @ ${code('a41f9c2')}</dd><dt>${L('Changes', 'التغييرات')}</dt><dd>${num(ln.files)} ${L('files', 'ملفات')} · <span class="add">+${ln.add}</span> <span class="del">−${ln.del}</span> · ${L('tests', 'الاختبارات')} ${code(ln.tests)}</dd></dl>
        <label class="tick"><input type="checkbox" id="merge-tick" data-act="merge-tick" ${d.tick ? 'checked' : ''}><span>${L('I reviewed the changes and want to merge them into main.', 'راجعت التغييرات وأريد دمجها في main.')}</span></label>`,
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

  /* ---------- toasts (DOM-only so typing is never interrupted) ---------- */
  function toast(msg, tone = 'ok') {
    const box = document.getElementById('toasts'); if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast t-' + tone;
    el.innerHTML = `<span class="g" aria-hidden="true">${{ ok: '✓', fail: '✕', you: '◆', work: '●' }[tone] || '•'}</span><span>${msg}</span>`;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 250); }, 3600);
  }

  window.YFB_UI = { bidiParts, S, setCtx: (c) => { C = c; }, ctx: () => C, L, t, esc, code, ml, num, ic, chip, tchip, schip, provider, item, project, rail, mobileNav, statusbar, menus, dialog, toast, clock, svcList, needsCount, T2, NAV };
})();
