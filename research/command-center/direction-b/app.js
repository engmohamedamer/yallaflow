/* Direction B — Canvas (research prototype, PF-0197). Fixture data only (../assets/data.js).
 * Screens: workspace (the existing flow page, refined), agents (relationship map), item (full page),
 * runtime (service dependency graph). Connector lines are drawn after each render from element
 * positions, so they follow RTL, theme and resize. */
(function () {
  'use strict';
  let C = null; // proto ctx
  let D = null; // scenario
  const ui = { ws: 'board', filter: 'all', sel: null, tab: 'activity', svc: null, stab: 'overview', rv: 'canvas', itab: 'overview', menu: null, itemId: 'PF-0042', q: '' };
  let lastKey = '';

  const t = (o) => C.t(o);
  const A = (en, ar) => (C.lang === 'ar' ? ar : en);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const m = (s) => `<bdi class="m" dir="ltr">${esc(s)}</bdi>`;
  const MK = { exists: ['Exists', 'موجود'], proposed: ['Proposed', 'مقترح'], engineering: ['Needs engineering', 'يحتاج تطويرًا'] };
  const mk = (key) => { const c = YF.cap(key); return `<span class="mk mk-${c.level}" title="${esc(c.note)}">${A(...MK[c.level])}</span>`; };
  const isEng = (key) => key && YF.cap(key).level === 'engineering';
  // A button. Unsupported (needs engineering) actions are always disabled, never shown as working.
  function btn(label, act, opts = {}) {
    const dis = opts.disabled || isEng(opts.cap);
    const cls = ['btn', opts.cls].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" data-act="${esc(act)}" ${dis ? 'disabled' : ''} ${opts.title || dis ? `title="${esc(opts.title || (opts.cap ? YF.cap(opts.cap).note : ''))}"` : ''}>${opts.icon ? ico(opts.icon) : ''}${label}</button>${opts.cap ? mk(opts.cap) : ''}`;
  }
  const ICON = {
    ws: 'M3 4h7v7H3zM14 4h7v4h-7zM14 12h7v8h-7zM3 15h7v5H3z', agents: 'M8 8h8v8H8zM10 4v4M14 4v4M10 16v4M14 16v4M4 10h4M4 14h4M16 10h4M16 14h4',
    run: 'M4 5h16v14H4zM8 10l3 2-3 2M13 14h3', bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20h4', verify: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5',
    book: 'M5 4h10a4 4 0 014 4v12H9a4 4 0 01-4-4zM5 16a4 4 0 014-4h10', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2L10 4 7 5l.3 2L6 8.2 4 8 3 11l2 1-2 1 1 3 2-.2 1.2 1.2L7 20l3 1 1-2h2l1 2 3-1-.3-2 1.3-1.3 2 .3 1-3z',
    search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', play: 'M7 5l12 7-12 7z', stop: 'M6 6h12v12H6z', restart: 'M4 12a8 8 0 1 0 3-6.2M4 4v5h5',
    ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6', plus: 'M12 5v14M5 12h14', more: 'M12 6h.01M12 12h.01M12 18h.01', menu: 'M4 7h16M4 12h16M4 17h16',
    refresh: 'M20 12a8 8 0 1 1-3-6.2M20 4v5h-5', chat: 'M5 4h14a2 2 0 012 2v10a2 2 0 01-2 2H9l-6 4V6a2 2 0 012-2z', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    canvas: 'M4 4h6v6H4zM14 14h6v6h-6zM10 7h4v10'
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
  const item = (id) => D.items.find((x) => x.id === id);
  const agentOf = (id) => D.agents.find((a) => a.id === id);
  const av = (aid) => (aid ? `<span class="agav ${aid}" title="${esc(agentOf(aid)?.name)}" aria-label="${esc(agentOf(aid)?.name)}">${aid === 'codex' ? 'Cx' : 'Cl'}</span>` : '');
  const ST = (k) => t(YF.STATE[k] || { en: k, ar: k });
  const st = (k, label) => `<span class="st ${k}"><i></i>${label ?? ST(k)}</span>`;
  const ago = (x) => (C.lang === 'ar' ? String(x).replace(/(\d+) min/, '$1 د').replace(/(\d+) h/, '$1 س').replace(/(\d+) d/, '$1 يوم').replace('now', 'الآن') : x);
  const stationName = (k) => t(YF.STATIONS.find((s) => s.k === k)?.name);

  function toast(msg) {
    const box = document.getElementById('toasts'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; box.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  // ---------- derived state ----------
  function pending() {
    const out = [];
    if (D.permission) out.push({ k: 'perm', tone: 'you' });
    D.items.filter((x) => x.state === 'you').forEach((x) => out.push({ k: 'gate', id: x.id, tone: 'you' }));
    D.items.filter((x) => x.state === 'fail').forEach((x) => out.push({ k: 'fail', id: x.id, tone: 'fail' }));
    D.services.filter((s) => s.state === 'approval').forEach((s) => out.push({ k: 'cmd', id: s.id, tone: 'you' }));
    const s0 = D.sessions[0];
    if (s0 && (s0.status === 'crashed' || s0.stopReason)) out.push({ k: 'stop', tone: s0.status === 'crashed' ? 'fail' : 'warn' });
    return out;
  }
  const upCount = () => D.services.filter((s) => s.state === 'running').length;

  // ---------- shell ----------
  function sidebar(screen) {
    const n = pending().length;
    const running = D.sessions.filter((s) => s.status === 'working').length;
    const svcBad = D.services.filter((s) => ['failed', 'blocked'].includes(s.state)).length;
    const nv = (id, icon, label, badge, core) => `<li><button class="nv ${core ? 'core' : ''}" data-go="${id}" ${screen === id || (id === 'workspace' && screen === 'item') ? 'aria-current="page"' : ''} title="${esc(label)}">${ico(icon)}<span class="l">${label}</span>${badge || ''}</button></li>`;
    const sup = (id, icon, label, badge) => `<li><button class="nv" data-soon="${id}" title="${esc(label)}">${ico(icon)}<span class="l">${label}</span>${badge || ''}</button></li>`;
    return `<aside class="side" aria-label="${A('Main navigation', 'التنقل الرئيسي')}">
      <div class="brand"><svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"${C.lang === 'ar' ? '' : ' transform="matrix(-1 0 0 1 64 0)"'}><path d="M28.5 15.5 12.5 32 28.5 48.5" stroke="#0fae9d"/><path d="M50.5 15.5 34.5 32 50.5 48.5" stroke="#5961e8"/></g></svg><span>YallaFlow</span></div>
      <button class="proj" data-act="${A('Open the project switcher', 'فتح مبدّل المشاريع')}" aria-label="${A('Project', 'المشروع')}: ${esc(D.project.name)}"><span class="av">N<span class="dot"></span></span><span class="proj-t"><b dir="ltr">${esc(D.project.name)}</b><span>${m(D.project.branch)} · ${A(`${D.items.filter((x) => x.state !== 'done').length} open`, `${D.items.filter((x) => x.state !== 'done').length} مفتوحة`)}</span></span><span class="chev muted">▾</span></button>
      <nav class="nav">
        <div><ul>
          ${nv('workspace', 'ws', A('Workspace', 'مساحة العمل'), D.items.length ? `<span class="nb">${D.items.filter((x) => x.state !== 'done').length}</span>` : '', true)}
          ${nv('agents', 'agents', A('Agent Control Center', 'مركز الوكلاء'), running ? `<span class="nb work">● ${running}</span>` : '', true)}
          ${nv('runtime', 'run', A('Runtime & Services', 'التشغيل والخدمات'), svcBad ? `<span class="nb fail">✕ ${svcBad}</span>` : D.services.length ? `<span class="nb">${upCount()}/${D.services.length}</span>` : '', true)}
        </ul></div>
        <div><h6>${A('Supporting', 'مساندة')}</h6><ul>
          ${sup('pending', 'bell', A('Pending actions', 'بانتظارك'), n ? `<span class="nb you">◆ ${n}</span>` : '')}
          ${sup('verify', 'verify', A('Verification', 'التحقق'))}
          ${sup('knowledge', 'book', A('Project knowledge', 'معرفة المشروع'), D.project.memory.care ? `<span class="nb">${D.project.memory.care}</span>` : '')}
          ${sup('analytics', 'chart', A('Analytics', 'التحليلات'))}
          ${sup('settings', 'gear', A('Settings', 'الإعدادات'))}
        </ul></div>
      </nav>
      <div class="side-foot"><span class="live"><i></i><span>${A('Live', 'مباشر')}</span></span></div>
    </aside>`;
  }
  function topbar(crumbs) {
    return `<header class="top"><nav class="crumb" aria-label="${A('Breadcrumb', 'مسار التنقل')}">${crumbs}</nav><span class="grow"></span>
      <button class="search" data-act="${A('Open search (Ctrl K)', 'فتح البحث (Ctrl K)')}">${ico('search')}<span class="t">${A('Search or jump to…', 'ابحث أو انتقل إلى…')}</span><kbd class="kb">Ctrl K</kbd></button>
      <span class="live"><i></i>${A('Live', 'مباشر')}</span></header>`;
  }
  function btabs(screen) {
    const n = pending().length;
    const b = (id, icon, label, extra = '') => `<button data-go="${id}" ${screen === id || (id === 'workspace' && screen === 'item') ? 'aria-current="page"' : ''}>${ico(icon)}<span>${label}</span>${extra}</button>`;
    return `<nav class="btabs" aria-label="${A('Navigation', 'التنقل')}">${b('workspace', 'ws', A('Workspace', 'مساحة العمل'))}${b('agents', 'agents', A('Agents', 'الوكلاء'))}${b('runtime', 'run', A('Runtime', 'التشغيل'))}<button data-soon="pending">${ico('bell')}<span>${A('Pending', 'بانتظارك')}</span>${n ? `<span class="nb you">${n}</span>` : ''}</button><button data-soon="more">${ico('menu')}<span>${A('More', 'المزيد')}</span></button></nav>`;
  }
  const crumb = (...parts) => [`<a href="#" data-go="workspace" dir="ltr">${esc(D.project.name)}</a>`, ...parts].join('<span aria-hidden="true">/</span>');

  // ---------- next action (shared by Workspace and the agent map) ----------
  function nextAction(scope) {
    const s0 = D.sessions[0];
    if (scope === 'rt' && D.state === 'approval') return `<section class="next you"><span class="ico">◆</span><div class="tx"><span class="k">${A('Needs you now', 'يحتاجك الآن')}</span><b>${A('Queue worker needs your trust before it runs', 'خدمة Queue worker تحتاج ثقتك قبل التشغيل')}</b><span>${A('Its command changed since you trusted it:', 'تغيّر أمرها منذ وثقت بها:')} ${m('--tries=3')}</span></div><div class="acts">${btn(A('Review and trust', 'راجع وثق'), 'stab:trust', { cls: 'pri', cap: 'run.trust' })}</div></section>`;
    if (scope === 'rt' && D.state === 'failed') return `<section class="next fail"><span class="ico">✕</span><div class="tx"><span class="k">${A('Needs you now', 'يحتاجك الآن')}</span><b>${A('Web (Vite) exited: port 5173 is already in use', 'توقف Web (Vite): المنفذ 5173 مستخدم')}</b><span>${A('Free the port or change it, then start the service again.', 'حرّر المنفذ أو غيّره، ثم شغّل الخدمة من جديد.')}</span></div><div class="acts">${btn(A('Change port…', 'غيّر المنفذ…'), A('Change port', 'تغيير المنفذ'), { cls: 'pri' })}${btn(A('Show logs', 'اعرض السجل'), 'stab:logs')}</div></section>`;
    if (D.state === 'empty') return `<section class="next info"><span class="ico">1</span><div class="tx"><span class="k">${A('Next action', 'الخطوة التالية')}</span><b>${A('Create your first work item', 'أنشئ أول مهمة')}</b><span>${A('Describe what you want; your agent classifies it and takes it through the stations.', 'اكتب ما تريده، وسيصنّفه وكيلك ويمر به على المحطات.')}</span></div><div class="acts">${btn(A('New work item', 'مهمة جديدة'), A('Create work', 'إنشاء مهمة'), { cls: 'pri', icon: 'plus', cap: 'item.actions' })}</div></section>`;
    if (D.permission) { const p = D.permission; return `<section class="next you"><span class="ico">◆</span><div class="tx"><span class="k">${A('Needs you now', 'يحتاجك الآن')} · ${A(`auto-deny in ${p.left}`, `رفض تلقائي بعد ${p.left}`)}</span><b>${A('Codex asks to run a command', 'Codex يطلب تشغيل أمر')} · ${m(p.item)}</b><span>${m(p.cmd)}</span></div><div class="acts">${btn(A('Allow once', 'اسمح مرة'), A('Allow once', 'السماح مرة'), { cls: 'ok' })}${btn(A('Allow for session', 'اسمح لهذه الجلسة'), A('Allow for session', 'السماح للجلسة'))}${btn(A('Deny', 'ارفض'), A('Deny', 'الرفض'), { cls: 'danger', cap: 'perm.decide' })}</div></section>`; }
    if (D.state === 'failed') return `<section class="next fail"><span class="ico">✕</span><div class="tx"><span class="k">${A('Needs you now', 'يحتاجك الآن')}</span><b>${A('The Codex session crashed while working on', 'تعطلت جلسة Codex أثناء العمل على')} ${m('PF-0042')}</b><span>${A('V-005 failed: English totals moved (AC-003). Resume to let the agent fix it, or open the item.', 'فشل V-005: تغيّر موضع الإجماليات الإنجليزية (AC-003). استأنف ليصلحه الوكيل، أو افتح المهمة.')}</span></div><div class="acts">${btn(A('Resume session', 'استئناف الجلسة'), A('Resume session', 'استئناف الجلسة'), { cls: 'pri', cap: 'session.resume' })}${btn(A('Open item', 'افتح المهمة'), 'go:item')}</div></section>`;
    if (D.state === 'blocked') return `<section class="next warn"><span class="ico">!</span><div class="tx"><span class="k">${A('Blocked', 'متعطل')}</span><b>${A('Codex stopped: usage limit reached', 'توقف Codex: وصل حد الاستخدام')}</b><span>${A('Queue Q-3 is paused at PF-0042. PostgreSQL is stopped, so API and Web cannot start.', 'الطابور Q-3 متوقف عند PF-0042. PostgreSQL متوقف، لذلك لا يمكن تشغيل API وWeb.')}</span></div><div class="acts">${btn(A('Resume when reset', 'استأنف عند التجدد'), A('Resume session', 'استئناف الجلسة'), { cap: 'session.resume' })}${btn(A('Start PostgreSQL', 'شغّل PostgreSQL'), A('Start PostgreSQL', 'تشغيل PostgreSQL'), { cls: 'pri', cap: 'run.lifecycle' })}</div></section>`;
    const g = D.items.find((x) => x.state === 'you');
    return `<section class="next you"><span class="ico">◆</span><div class="tx"><span class="k">${A('Next action', 'الخطوة التالية')} · ${A(`${pending().length} waiting`, `${pending().length} بانتظارك`)}</span><b>${t(g.gate)} · ${m(g.id)}</b><span>${t(g.title)} — ${A('Claude Code wrote the specification and waits for your decision.', 'كتب Claude Code المواصفات وينتظر قرارك.')}</span></div><div class="acts">${btn(A('Review specification', 'راجع المواصفات'), `item:${g.id}`, { cls: 'pri', cap: 'item.gate' })}</div></section>`;
  }

  function summaryRow() {
    const running = D.sessions.filter((s) => s.status === 'working').length;
    const v = D.verification[0];
    const bad = D.services.filter((s) => ['failed', 'blocked'].includes(s.state)).length;
    return `<nav class="sumrow" aria-label="${A('Project summary', 'ملخص المشروع')}">
      <a href="#" data-go="agents"><span><span class="lbl">${A('Agents', 'الوكلاء')}</span><span class="val">${running ? st('working', A(`${running} working`, `${running} يعمل`)) : D.sessions.length ? st('idle', ST(D.sessions[0].status === 'crashed' ? 'fail' : 'idle')) : `<span class="muted">${A('No sessions', 'لا جلسات')}</span>`}</span></span></a>
      <a href="#" data-go="runtime"><span><span class="lbl">${A('Runtime', 'التشغيل')}</span><span class="val">${D.services.length ? (bad ? st('fail', A(`${upCount()}/${D.services.length} up · ${bad} down`, `${upCount()}/${D.services.length} تعمل · ${bad} متوقفة`)) : st('up', A(`${upCount()}/${D.services.length} up`, `${upCount()}/${D.services.length} تعمل`))) : `<span class="muted">${A('No services yet', 'لا خدمات بعد')}</span>`}</span></span></a>
      <a href="#" data-soon="verify"><span><span class="lbl">${A('Last verification', 'آخر تحقق')}</span><span class="val">${v ? `${st(v.ok ? 'ok' : 'fail', `${m(v.id)} ${v.ok ? A('passed', 'نجح') : A('failed', 'فشل')}`)} <span class="muted small">${m(v.item)}</span>` : `<span class="muted">${A('None yet', 'لا شيء بعد')}</span>`}</span></span></a>
      <a href="#" data-soon="knowledge"><span><span class="lbl">${A('Project knowledge', 'معرفة المشروع')}</span><span class="val">${D.project.memory.current} ${A('facts', 'حقيقة')} · <span class="tag warn">${D.project.memory.care} ${A('need care', 'تحتاج مراجعة')}</span></span></span></a>
    </nav>`;
  }

  // ---------- Workspace (the existing flow page, refined) ----------
  const FILTERS = [['all', ['All', 'الكل']], ['you', ['◆ Waiting for you', '◆ بانتظارك']], ['fail', ['✕ Failing', '✕ به مشكلة']], ['working', ['● Working', '● يعمل']], ['agent', ["Agent's turn", 'دور الوكيل']]];
  function visibleItems() {
    return D.items.filter((x) => (ui.filter === 'all' || x.state === ui.filter || (ui.filter === 'working' && x.state === 'queued')) && (!ui.q || `${x.id} ${t(x.title)}`.toLowerCase().includes(ui.q.toLowerCase())));
  }
  function card(x) {
    const ag = x.agent && D.sessions.find((s) => s.item === x.id);
    const stateKey = x.state === 'you' ? 'you' : x.state;
    const vb = x.verify ? `<span class="tag ${x.verify.ok ? 'ok' : 'fail'}">${x.verify.ok ? '✓' : '✕'} ${m(x.verify.id)}</span>` : '';
    const menu = ui.menu === x.id ? `<div class="menu" role="menu">
        <button role="menuitem" data-act="item:${x.id}">${A('Open work item', 'افتح المهمة')}</button>
        <button role="menuitem" data-act="${A('Open conversation', 'فتح المحادثة')}">${A('Open conversation', 'افتح المحادثة')}</button>
        <button role="menuitem" data-act="${A('Hold', 'إيقاف مؤقت')}">${A('Put on hold…', 'أوقفها مؤقتًا…')}</button>
        <button role="menuitem" data-act="${A('Add to queue', 'إضافة إلى الطابور')}">${A('Add to a queue', 'أضفها إلى طابور')}</button>
        <hr><button role="menuitem" disabled title="${esc(YF.cap('item.assign').note)}">${A('Assign an agent', 'عيّن وكيلًا')} ${mk('item.assign')}</button>
        <button role="menuitem" data-act="${A('Close without delivery', 'إغلاق دون تسليم')}">${A('Close without delivery…', 'أغلقها دون تسليم…')}</button></div>` : '';
    return `<article class="card ${ui.menu === x.id ? 'sel' : ''}" data-open="${x.id}" tabindex="0" aria-label="${esc(x.id)} ${esc(t(x.title))}">
      <div class="r1"><span class="id" dir="ltr">${x.id}</span><span class="tag">${t(YF.TYPE[x.type])}</span>${C.mode === 'expert' ? `<span class="tag">${x.scope}</span>` : ''}<button class="more" data-menu="${x.id}" aria-label="${A('Actions', 'إجراءات')}" aria-haspopup="menu">⋯</button></div>
      <div class="ttl">${t(x.title)}</div>
      ${ag ? `<div class="now">${av(x.agent)}<span>${t(ag.now)}</span></div>` : ''}
      <div class="r3">${st(stateKey)}${vb}<span class="grow"></span><span class="tiny muted">${A(`${ago(x.updated)} ago`, `قبل ${ago(x.updated)}`)}</span></div>
      ${x.station !== 'new' && x.station !== 'done' ? `<div class="prog ${x.state === 'fail' ? 'fail' : x.state === 'you' ? 'you' : ''}"><b style="width:${x.pct}%"></b></div>` : ''}
      ${menu}</article>`;
  }
  function board(list) {
    const cols = YF.STATIONS.map((s) => ({ s, items: list.filter((x) => x.station === s.k) }));
    const tmpl = cols.map((c) => (c.items.length ? (c.s.k === 'done' ? 'minmax(140px, .8fr)' : 'minmax(150px, 1fr)') : '46px')).join(' ');
    return `<div class="board" style="grid-template-columns:${tmpl}">${cols.map(({ s, items }) => items.length
      ? `<section class="col ${s.k === 'done' ? 'done' : ''}" style="--hue:${s.hue}" aria-label="${esc(t(s.name))}"><div class="col-h"><b>${t(s.name)}</b><span class="n">${items.length}</span></div><div class="col-g">${t(s.gives)}</div><div class="col-b">${items.map(card).join('')}</div></section>`
      : `<section class="col empty" style="--hue:${s.hue}" aria-label="${esc(t(s.name))}: 0" title="${esc(t(s.gives))}"><div class="col-h"><span class="n tiny">0</span></div><span class="vt">${t(s.name)}</span></section>`).join('')}</div>`;
  }
  function listView(list) {
    return `<table class="tbl"><thead><tr><th>${A('Item', 'المهمة')}</th><th class="x-hide">${A('Station', 'المحطة')}</th><th>${A('State', 'الحالة')}</th><th class="x-hide">${A('Agent', 'الوكيل')}</th><th class="x-exp">${A('Verification', 'التحقق')}</th><th class="x-exp">${A('Updated', 'آخر تحديث')}</th></tr></thead><tbody>
      ${list.map((x) => `<tr class="click" data-open="${x.id}"><td><span class="id muted mono">${m(x.id)}</span> <b>${t(x.title)}</b></td><td class="x-hide">${stationName(x.station)}</td><td>${st(x.state)}</td><td class="x-hide">${x.agent ? av(x.agent) : '<span class="muted">—</span>'}</td><td class="x-exp">${x.verify ? `<span class="tag ${x.verify.ok ? 'ok' : 'fail'}">${m(x.verify.id)}</span>` : '—'}</td><td class="x-exp muted">${ago(x.updated)}</td></tr>`).join('')}</tbody></table>`;
  }
  function viewWorkspace() {
    const open = D.items.filter((x) => x.state !== 'done').length;
    const head = `<div class="phead"><div><h1>${A('Workspace', 'مساحة العمل')}</h1><p class="sub">${A('Existing codebase', 'مشروع قائم')} · ${m(D.project.branch)} · ${A(`${open} open`, `${open} مفتوحة`)}${C.mode === 'expert' ? ` · ${A('j / k to move, Enter to open', 'j / k للتنقل، Enter للفتح')}` : ''}</p></div>
      <div class="acts"><div class="seg" role="group" aria-label="${A('View', 'طريقة العرض')}"><button data-ws="board" aria-pressed="${ui.ws === 'board'}">${A('Board', 'اللوحة')}</button><button data-ws="list" aria-pressed="${ui.ws === 'list'}">${A('List', 'القائمة')}</button></div>${btn(A('New work item', 'مهمة جديدة'), A('Create work', 'إنشاء مهمة'), { cls: 'pri', icon: 'plus' })}</div></div>`;
    if (!D.items.length) {
      return head + nextAction('ws') + summaryRow() + `<section class="empty-s"><h2>${A('No work yet', 'لا توجد مهام بعد')}</h2><p>${A('Every request becomes a work item that moves through seven stations: New, Understand, Decide, Change, Verify, Remember, Done. You decide at the review gates; the agent does the rest.', 'كل طلب يصبح مهمة تمر بسبع محطات: جديد، افهم، قرّر، نفّذ، تحقّق، تذكّر، تم. أنت تقرر عند بوابات المراجعة، والوكيل يتولى الباقي.')}</p><ol class="steps"><li>${A('Codex is installed and connected to this project.', 'Codex مثبّت ومتصل بهذا المشروع.')} ✓</li><li>${A('The project understanding is approved.', 'فهم المشروع معتمد.')} ✓</li><li>${A('Create a work item, or start the app from Runtime & Services.', 'أنشئ مهمة، أو شغّل التطبيق من التشغيل والخدمات.')}</li></ol><div class="rowb">${btn(A('New work item', 'مهمة جديدة'), A('Create work', 'إنشاء مهمة'), { cls: 'pri', icon: 'plus' })}${btn(A('Set up services', 'جهّز الخدمات'), 'go:runtime')}</div></section>` + board([]);
    }
    const list = visibleItems();
    const fbar = `<div class="fbar"><input type="search" data-q value="${esc(ui.q)}" placeholder="${A('Search by title or ID…', 'ابحث بالاسم أو الرقم…')}" aria-label="${A('Search', 'بحث')}">${FILTERS.map(([k, l]) => `<button class="fchip" data-f="${k}" aria-pressed="${ui.filter === k}">${A(...l)}</button>`).join('')}<select aria-label="${A('Type', 'النوع')}"><option>${A('All types', 'كل الأنواع')}</option>${Object.values(YF.TYPE).map((x) => `<option>${t(x)}</option>`).join('')}</select><span class="grow"></span><span class="tiny muted">${A(`${list.length} of ${D.items.length}`, `${list.length} من ${D.items.length}`)}</span></div>`;
    const guide = `<p class="guide">${A('Items move left to right through seven stations. Empty stations fold to a strip so the work stays in view.', 'تتحرك المهام عبر سبع محطات. المحطات الفارغة تُطوى إلى شريط ضيق كي يبقى العمل ظاهرًا.')}</p>`;
    return head + nextAction('ws') + summaryRow() + guide + fbar + (ui.ws === 'board' ? board(list) : listView(list));
  }

  // ---------- Agent Control Center ----------
  const SS = { working: ['Working', 'يعمل'], connected: ['Connected', 'متصل'], idle: ['Stopped', 'متوقف'], 'needs-you': ['Needs you', 'يحتاجك'], crashed: ['Crashed', 'تعطلت'] };
  const sst = (s) => st(s.status === 'idle' ? 'blocked' : s.status, A(...(SS[s.status] || [s.status, s.status])));
  function agentNode(a) {
    const p = a.project; const on = p.enabled;
    const chan = a.id === 'claude' ? (p.channel === 'connected' ? st('connected', A('Channel connected', 'القناة متصلة')) : p.channel === 'terminal' ? st('blocked', A('Terminal mode: copy & paste', 'وضع نافذة الأوامر: نسخ ولصق')) : st('queued', A('Not enabled here', 'غير مفعّل هنا'))) : st('connected', A('Connected to this project', 'متصل بهذا المشروع'));
    const caps = a.id === 'codex' ? [A('start', 'بدء'), A('stop', 'إيقاف'), A('resume', 'استئناف'), A('send', 'إرسال')] : [A('send', 'إرسال'), A('connect', 'اتصال')];
    return `<button class="node ${on ? '' : 'ghost'}" data-node="ag-${a.id}" aria-pressed="${ui.sel === `ag-${a.id}`}">
      <div class="nh">${av(a.id)}<b>${a.name}</b><span class="tag ${a.id === 'codex' ? 'ok' : 'acc'}">${t(a.support)}</span></div>
      <div class="nl">${st('ok', A('Installed', 'مثبّت'))}${C.mode === 'expert' ? `<span>${m(a.version)}</span>` : ''}</div>
      <div class="nl">${chan}</div>
      ${C.mode === 'expert' || C.state === 'empty' ? `<div class="caps">${caps.map((c) => `<span>${c}</span>`).join('')}</div>` : `<div class="nl small">${t(a.control)}</div>`}
    </button>`;
  }
  function sessionNode(s) {
    const a = agentOf(s.agent);
    const callout = D.permission && D.permission.agent === s.agent ? `<div class="callout" data-stop>
        <b class="small">${A('Permission request', 'طلب إذن')} · ${A(`auto-deny in ${D.permission.left}`, `رفض تلقائي بعد ${D.permission.left}`)}</b>
        <pre>${esc(D.permission.cmd)}</pre>
        <div class="row">${btn(A('Allow once', 'اسمح مرة'), A('Allow once', 'السماح مرة'), { cls: 'ok sm' })}${btn(A('For this session', 'لهذه الجلسة'), A('Allow for session', 'السماح للجلسة'), { cls: 'sm' })}${btn(A('Deny', 'ارفض'), A('Deny', 'الرفض'), { cls: 'danger sm', cap: 'perm.decide' })}</div></div>` : '';
    return `<div><button class="node s-${s.status} ${s.stopReason ? 'stopped' : ''}" data-node="se-${s.id}" data-links="it-${s.item}${s.agent === 'codex' ? ',wt-main' : ''}" aria-pressed="${ui.sel === `se-${s.id}`}">
      <div class="nh">${av(s.agent)}<b>${A(`${a.name} session`, `جلسة ${a.name}`)}</b>${sst(s)}</div>
      <div class="now">${t(s.now)}</div>
      <div class="nl">${A(`for ${ago(s.since)}`, `منذ ${ago(s.since)}`)} · ${t(s.where)}${s.mode ? ` · ${C.mode === 'expert' ? m(s.mode) : A('can edit files', 'يعدّل الملفات')}` : ''}${s.rules.length ? ` · <span class="tag acc">${A(`${s.rules.length} rules`, `${s.rules.length} قواعد`)}</span>` : ''}</div>
    </button>${callout}</div>`;
  }
  function viewAgents() {
    const sess = D.sessions;
    const q = D.queue;
    const head = `<div class="phead"><div><h1>${A('Agent Control Center', 'مركز الوكلاء')}</h1><p class="sub">${A(`${D.agents.length} agents installed`, `${D.agents.length} وكلاء مثبّتون`)} · ${A(`${sess.length} sessions`, `${sess.length} جلسات`)}${q ? ` · ${A('queue', 'طابور')} ${m(q.id)} ${q.state === 'paused' ? A('paused', 'متوقف') : A('running', 'يعمل')}` : ''}</p></div>
      <div class="acts">${btn(A('Start Codex session', 'ابدأ جلسة Codex'), A('Start a Codex session', 'بدء جلسة Codex'), { icon: 'play', disabled: sess.some((s) => s.agent === 'codex' && s.status === 'working'), title: sess.some((s) => s.agent === 'codex' && s.status === 'working') ? A('One session per checkout: this checkout already has one', 'جلسة واحدة لكل نسخة: هذه النسخة لديها جلسة') : '', cap: 'session.start' })}${btn(A('New queue…', 'طابور جديد…'), A('Create a queue', 'إنشاء طابور'), { cap: 'queue.run' })}${btn(A('Run in parallel…', 'تشغيل متوازٍ…'), '', { cap: 'queue.parallel' })}</div></div>`;
    const guide = `<p class="guide">${A('Read left to right: an agent on this machine → its session → the work item and the folder it changes. Lines show who works on what. Select anything to see its activity and controls.', 'اقرأ من البداية: الوكيل على هذا الجهاز ← جلسته ← المهمة والمجلد الذي يغيّره. الخطوط تبيّن من يعمل على ماذا. اختر أي عنصر لترى نشاطه وأدواته.')}</p>`;
    // column 3: items + worktrees
    const qItems = q ? q.tasks : [];
    const sessItems = sess.map((s) => s.item).filter((id) => !qItems.some((tk) => tk.item === id));
    const itemNode = (id, extra = '') => { const x = item(id); if (!x) return ''; return `<button class="node ${extra}" data-node="it-${id}" aria-pressed="${ui.sel === `it-${id}`}"><span class="nid" dir="ltr">${id}</span><b class="nt">${t(x.title)}</b><div class="nl">${st(x.state === 'blocked' ? 'blocked' : x.state)} · ${stationName(x.station)}${x.verify && !x.verify.ok ? ` · <span class="tag fail">✕ ${m(x.verify.id)}</span>` : ''}</div></button>`; };
    const chain = q ? `<div><div class="qhead"><span>${A('Queue', 'طابور')} ${m(q.id)}</span>${st(q.state === 'paused' ? 'blocked' : 'working', q.state === 'paused' ? A('Paused', 'متوقف') : A('Running', 'يعمل'))}<span class="grow"></span><span class="tiny muted">${A('1 at a time', 'واحدة في كل مرة')}</span>${mk('queue.run')}</div><div class="chain">${q.tasks.map((tk, i) => { const x = item(tk.item); return `<button class="node ${i ? 'q' : ''}" data-node="it-${tk.item}" aria-pressed="${ui.sel === `it-${tk.item}`}"><span class="nid" dir="ltr">${i + 1} · ${tk.item}</span><b class="nt">${t(x.title)}</b><div class="nl">${st(tk.state === 'needs-you' ? 'you' : tk.state, tk.state === 'needs-you' ? ST('you') : tk.state === 'working' ? ST('working') : tk.state === 'interrupted' ? A('Interrupted', 'انقطعت') : tk.state === 'failed' ? A('Failed', 'فشلت') : ST('queued'))}${i === 0 ? ` · ${stationName(x.station)}` : ''}</div></button>`; }).join('')}</div></div>` : '';
    const wts = D.worktrees.map((w) => `<button class="node ${w.disabled ? 'ghost' : ''}" data-node="wt-${w.disabled ? 'lane' : 'main'}" aria-pressed="${ui.sel === `wt-${w.disabled ? 'lane' : 'main'}`}"><div class="nh"><span aria-hidden="true">⑂</span><b>${t(w.kind)}</b>${w.disabled ? mk('queue.parallel') : ''}</div><div class="nl">${m(w.branch)} · ${m(w.path)}</div><div class="nl small">${t(w.note)}</div></button>`).join('');
    const col3 = sess.length ? `<div class="stack">${chain}${sessItems.map((id) => itemNode(id)).join('')}<div class="ch" style="margin-top:6px">${A('Worktrees', 'نسخ العمل')}</div>${wts}</div>`
      : `<div class="stack"><div class="node ghost"><div class="nh"><b>${A('No work running', 'لا عمل قيد التشغيل')}</b></div><div class="nl">${A('Start a session on a work item, or queue several to run one after the other.', 'ابدأ جلسة على مهمة، أو ضع عدة مهام في طابور لتُنفذ واحدة تلو الأخرى.')}</div></div><div class="ch" style="margin-top:6px">${A('Worktrees', 'نسخ العمل')}</div>${wts}</div>`;
    const col2 = `<div class="stack">${sess.map(sessionNode).join('')}
      <button class="node ghost" data-node="lanes" aria-pressed="${ui.sel === 'lanes'}"><div class="nh"><b>${A('Parallel lanes', 'مسارات متوازية')}</b>${mk('session.multi')}</div><div class="nl">${A('Off in this release — one session per checkout. Lanes would add one session per worktree.', 'متوقفة في هذا الإصدار — جلسة واحدة لكل نسخة. المسارات تضيف جلسة لكل نسخة عمل.')}</div></button>
      ${!sess.length ? `<button class="node ghost" data-act="${A('Start a Codex session', 'بدء جلسة Codex')}"><div class="nh">${ico('plus')}<b>${A('Start a Codex session', 'ابدأ جلسة Codex')}</b>${mk('session.start')}</div><div class="nl">${A('Pick a work item; Codex works in this checkout.', 'اختر مهمة؛ يعمل Codex في هذه النسخة.')}</div></button>` : ''}</div>`;
    const col1 = `<div class="stack">${D.agents.map(agentNode).join('')}<button class="node ghost" data-act="${A('Check for other agents', 'البحث عن وكلاء آخرين')}"><div class="nl">${A('Only Codex and Claude Code are supported. ', 'الوكلاء المدعومون: Codex وClaude Code فقط. ')}<a href="#" data-act="${A('Recheck agents', 'إعادة فحص الوكلاء')}">${A('Recheck', 'أعد الفحص')}</a>${mk('agent.detect')}</div></button></div>`;
    // agent→session links
    const agentLinks = (aid) => sess.filter((s) => s.agent === aid).map((s) => `se-${s.id}`).join(',');
    const cols = `<div class="cols3">
      <div><h2 class="ch">${A('On this machine', 'على هذا الجهاز')} ${mk('agent.detect')}</h2>${col1.replace(/data-node="ag-(\w+)"/g, (s0, id) => `${s0} data-links="${agentLinks(id)}"`)}</div>
      <div><h2 class="ch">${A('Sessions', 'الجلسات')} ${mk('session.stop')}</h2>${col2}</div>
      <div><h2 class="ch">${A('Work & worktrees', 'المهام ونسخ العمل')}</h2>${col3}</div></div>`;
    const events = C.mode === 'expert' && sess.length ? `<section><h2 class="ch">${A('Event log (this console run, last 200)', 'سجل الأحداث (هذا التشغيل، آخر 200)')} ${mk('session.stop')}</h2><table class="tbl"><tbody>${sess.flatMap((s) => s.activity.map((e) => ({ ...e, s }))).sort((a, b) => b.t.localeCompare(a.t)).map((e) => `<tr><td class="mono muted" style="width:70px">${e.t}</td><td style="width:120px">${av(e.s.agent)} <span class="mono small" dir="ltr">${e.s.item}</span></td><td><span class="tag">${e.k}</span></td><td>${t(e.text)}</td></tr>`).join('')}</tbody></table></section>` : '';
    return head + (D.state !== 'default' && !D.permission ? nextAction('acc') : '') + guide + `<div class="stage"><div class="cv" id="cv">${cols}<svg class="links" aria-hidden="true"></svg></div>${inspector()}</div>` + events;
  }

  function inspector() {
    if (!ui.sel) ui.sel = D.sessions[0] ? `se-${D.sessions[0].id}` : 'ag-codex';
    const sel = ui.sel;
    const tabs = (list, cur, attr) => `<div class="tabs" role="tablist">${list.map(([k, l]) => `<button role="tab" ${attr}="${k}" aria-selected="${cur === k}">${l}</button>`).join('')}</div>`;
    if (sel.startsWith('se-')) {
      const s = D.sessions.find((x) => `se-${x.id}` === sel); if (!s) { ui.sel = null; return inspector(); }
      const a = agentOf(s.agent); const x = item(s.item);
      let body = '';
      if (ui.tab === 'activity') {
        body = `<div class="sec"><h3>${A('Now', 'الآن')}</h3><div class="box ${s.status === 'crashed' ? 'fail' : s.status === 'needs-you' ? 'you' : s.status === 'idle' ? 'warn' : 'info'}"><b>${t(s.now)}</b>${s.stopReason ? `<p>${A('Stopped with reason', 'توقفت لسبب')} ${m(s.stopReason)}. ${A('Work done so far stays in the folder.', 'ما أُنجز يبقى في المجلد.')}</p>` : ''}</div></div>
          <div class="sec"><h3>${A('Activity', 'النشاط')} ${mk('session.stop')}</h3><ol class="tl">${s.activity.slice().reverse().map((e) => `<li class="${e.k}"><span class="t">${e.t}</span><span class="e"><span class="g">${e.k === 'perm' ? '◆' : e.k === 'gate' ? '◇' : e.k === 'turn' ? '▸' : '·'}</span><span>${t(e.text)}</span></span></li>`).join('')}${s.status === 'crashed' ? `<li class="fail"><span class="t">12:53</span><span class="e"><span class="g">✕</span><span>${A('session.crashed — codex-acp exited (code 1)', 'session.crashed — انتهى codex-acp (الرمز 1)')}</span></span></li>` : ''}</ol></div>
          <div class="sec"><h3>${A('Steer', 'وجّه الوكيل')} ${mk('session.steer')}</h3><textarea class="steer" placeholder="${A('Message the agent; it reads it after the current step…', 'اكتب للوكيل؛ يقرأها بعد الخطوة الحالية…')}"></textarea><div class="rowb">${btn(A('Send', 'أرسل'), A('Send message', 'إرسال الرسالة'), { cls: 'pri sm' })}${btn(A('Continue', 'تابع'), A('Continue', 'المتابعة'), { cls: 'sm', cap: 'session.continue' })}</div></div>`;
      } else if (ui.tab === 'rules') {
        body = `${D.permission && D.permission.agent === s.agent ? `<div class="box you"><b>${A('Waiting for your permission', 'ينتظر إذنك')}</b><p>${t(D.permission.why)}</p><pre class="cmd">${esc(D.permission.cmd)}</pre><p class="small">${A('Folder', 'المجلد')}: ${m(D.permission.cwd)} · ${A(`auto-deny in ${D.permission.left}`, `رفض تلقائي بعد ${D.permission.left}`)}</p><div class="rowb">${btn(A('Allow once', 'اسمح مرة'), A('Allow once', 'السماح مرة'), { cls: 'ok sm' })}${btn(A('For this session', 'لهذه الجلسة'), A('Allow for session', 'السماح للجلسة'), { cls: 'sm' })}${btn(A('Deny', 'ارفض'), A('Deny', 'الرفض'), { cls: 'danger sm', cap: 'perm.decide' })}</div></div>` : ''}
          <div class="sec"><h3>${A('Session rules', 'قواعد الجلسة')} ${mk('perm.rules')}</h3>${s.rules.length ? s.rules.map((r) => `<div class="box"><div class="rowb"><b class="grow">${t(r.text)}</b>${btn(A('Stop', 'أوقف'), A('Stop rule', 'إيقاف القاعدة'), { cls: 'sm' })}</div>${C.mode === 'expert' ? `<span class="tiny muted mono">${r.kind}</span>` : ''}</div>`).join('') : `<p class="small muted">${a.id === 'claude' ? A('Claude Code asks in your terminal; rules for it apply only while its stream runs.', 'يسأل Claude Code في نافذة الأوامر؛ قواعده تسري أثناء تشغيل جلسته فقط.') : A('No rules. Every command asks first.', 'لا قواعد. كل أمر يطلب الإذن أولًا.')}</p>`}<p class="tiny muted">${A('Rules live in memory for this session only. Unanswered requests are denied after the approval wait (5 min).', 'القواعد في الذاكرة لهذه الجلسة فقط. الطلبات غير المجابة تُرفض بعد مهلة الموافقة (5 دقائق).')}</p></div>
          <div class="sec"><h3>${A('Mode', 'الوضع')}</h3><dl class="kv"><dt>${A('Access', 'الصلاحية')}</dt><dd>${s.mode ? `${m(s.mode)} — ${t(a.project.modeLabel)}` : A('Set in your Claude Code terminal', 'يُضبط في نافذة Claude Code')}</dd><dt>${A('Never', 'أبدًا')}</dt><dd>${A('Full access / bypass modes are refused', 'أوضاع الوصول الكامل مرفوضة')}</dd></dl></div>`;
      } else {
        const codex = s.agent === 'codex';
        body = `<div class="sec"><h3>${A('Session', 'الجلسة')}</h3><div class="acts-g">${codex ? `${btn(A('Stop turn', 'أوقف الدور'), A('Stop turn', 'إيقاف الدور'), { cls: 'sm', icon: 'stop', disabled: s.status !== 'working' && s.status !== 'needs-you' })}${btn(A('End session', 'أنهِ الجلسة'), A('End session', 'إنهاء الجلسة'), { cls: 'sm danger', disabled: s.status === 'crashed' })}${btn(A('Resume', 'استأنف'), A('Resume', 'الاستئناف'), { cls: 'sm', disabled: !(s.status === 'crashed' || s.stopReason), cap: 'session.resume' })}` : `${btn(A('Open terminal', 'افتح نافذة الأوامر'), A('Open terminal', 'فتح نافذة الأوامر'), { cls: 'sm' })}${btn(A('Disconnect', 'افصل'), A('Disconnect', 'الفصل'), { cls: 'sm' })}${mk('agent.connect')}`}${btn(A('Open conversation', 'افتح المحادثة'), A('Open conversation', 'فتح المحادثة'), { cls: 'sm', icon: 'chat' })}${btn(A('Copy handoff', 'انسخ رسالة التسليم'), A('Copy handoff', 'نسخ رسالة التسليم'), { cls: 'sm' })}</div>${codex ? '' : `<p class="tiny muted">${A('Claude Code runs in your own terminal; the console cannot start, stop or end it.', 'يعمل Claude Code في نافذة الأوامر لديك؛ لا يستطيع الكونسول بدأه أو إيقافه أو إنهاءه.')}</p>`}</div>
          ${codex && x && x.scope === 'bounded' ? `<div class="sec"><h3>${A('Run to finish', 'تشغيل حتى النهاية')} ${mk('perm.rules')}</h3><p class="small muted">${A('Bounded work only: answers routine permission requests until the item is DONE, closed or changes scope. Edits to .git, .yallaflow, .claude and .codex still ask.', 'للعمل المحدود فقط: يجيب طلبات الإذن الروتينية حتى تكتمل المهمة أو تُغلق أو يتغير حجمها. تعديل ‎.git و‎.yallaflow و‎.claude و‎.codex يظل يطلب الإذن.')}</p><div class="rowb">${s.rules.some((r) => r.kind === 'run-to-finish') ? btn(A('Stop run to finish', 'أوقف التشغيل حتى النهاية'), A('Stop run to finish', 'إيقاف التشغيل حتى النهاية'), { cls: 'sm' }) : btn(A('Run to finish', 'شغّل حتى النهاية'), A('Run to finish', 'التشغيل حتى النهاية'), { cls: 'sm pri' })}</div></div>` : ''}
          ${codex && D.queue ? `<div class="sec"><h3>${A('Queue', 'الطابور')} ${m(D.queue.id)} ${mk('queue.run')}</h3><div class="acts-g">${D.queue.state === 'paused' ? btn(A('Continue queue', 'تابع الطابور'), A('Continue queue', 'متابعة الطابور'), { cls: 'sm pri' }) : btn(A('Pause after current', 'أوقف بعد الحالية'), A('Pause after current', 'الإيقاف بعد الحالية'), { cls: 'sm' })}${btn(A('Cancel after current', 'ألغِ بعد الحالية'), A('Cancel after current', 'الإلغاء بعد الحالية'), { cls: 'sm' })}${btn(A('Cancel now…', 'ألغِ الآن…'), A('Cancel now (needs confirmation)', 'الإلغاء الآن (يحتاج تأكيدًا)'), { cls: 'sm danger' })}${btn(A('Switch the rest to Claude', 'حوّل الباقي إلى Claude'), A('Switch provider', 'تبديل الوكيل'), { cls: 'sm' })}${D.queue.tasks[0].state === 'failed' || D.queue.tasks[0].state === 'interrupted' ? btn(A('Retry PF-0042', 'أعد PF-0042'), A('Retry', 'إعادة المحاولة'), { cls: 'sm' }) + btn(A('Skip', 'تخطَّ'), A('Skip', 'التخطي'), { cls: 'sm' }) : ''}</div></div>` : ''}
          <div class="sec"><h3>${A('Work item', 'المهمة')}</h3><div class="acts-g">${btn(A('Open', 'افتح') + ' ' + s.item, `item:${s.item}`, { cls: 'sm' })}${btn(A('Assign another agent', 'عيّن وكيلًا آخر'), '', { cls: 'sm', cap: 'item.assign' })}</div></div>`;
      }
      return `<aside class="insp" aria-label="${A('Inspector', 'التفاصيل')}"><div class="insp-h"><span class="k">${A('Session', 'جلسة')}</span><h2>${av(s.agent)} ${a.name} · ${m(s.item)}</h2><div class="nl">${sst(s)} <span class="muted small">${t(s.where)} · ${m(s.branch)}</span></div></div>
        ${tabs([['activity', A('Activity', 'النشاط')], ['rules', A('Rules & permissions', 'القواعد والأذونات') + (D.permission && D.permission.agent === s.agent ? ' ◆' : '')], ['controls', A('Controls', 'الأدوات')]], ui.tab, 'data-tab')}<div class="insp-b">${body}</div></aside>`;
    }
    if (sel.startsWith('ag-')) {
      const a = agentOf(sel.slice(3)); const p = a.project;
      return `<aside class="insp"><div class="insp-h"><span class="k">${A('Agent', 'وكيل')}</span><h2>${av(a.id)} ${a.name} <span class="tag ${a.id === 'codex' ? 'ok' : 'acc'}">${t(a.support)}</span></h2></div><div class="insp-b">
        <div class="sec"><h3>${A('On this machine', 'على هذا الجهاز')} ${mk('agent.detect')}</h3><dl class="kv"><dt>${A('Version', 'الإصدار')}</dt><dd>${m(a.version)}</dd><dt>${A('Account', 'الحساب')}</dt><dd>${t(a.account)}</dd><dt>${A('Control', 'التحكم')}</dt><dd>${t(a.control)}</dd></dl><div class="rowb">${btn(A('Recheck', 'أعد الفحص'), A('Recheck', 'إعادة الفحص'), { cls: 'sm', icon: 'refresh' })}${a.id === 'codex' ? btn(A('Update / sign in…', 'تحديث / تسجيل الدخول…'), A('Install or sign in', 'التثبيت أو تسجيل الدخول'), { cls: 'sm', cap: 'agent.install' }) : ''}</div></div>
        <div class="sec"><h3>${A('In this project', 'في هذا المشروع')} ${mk('agent.connect')}</h3><dl class="kv"><dt>${A('Enabled', 'مفعّل')}</dt><dd>${p.enabled ? A('Yes', 'نعم') : A('No', 'لا')}</dd><dt>${A('Instructions', 'التعليمات')}</dt><dd>${m(p.file)} — ${t(p.block)}</dd>${a.id === 'claude' ? `<dt>${A('Channel', 'القناة')}</dt><dd>${p.channel === 'connected' ? A(`Connected · last hook ${ago(p.lastHook)} ago`, `متصلة · آخر إشارة قبل ${ago(p.lastHook)}`) : p.channel === 'terminal' ? A('No reply to the connection check in 60 s — Terminal mode: copy messages into Claude Code yourself.', 'لا رد على فحص الاتصال خلال 60 ثانية — وضع نافذة الأوامر: انسخ الرسائل إلى Claude Code بنفسك.') : A('Off', 'متوقفة')}</dd>` : `<dt>${A('Access', 'الصلاحية')}</dt><dd>${m(p.mode)}</dd>`}</dl>
        <div class="rowb">${a.id === 'claude' ? btn(p.enabled ? A('Connect in a terminal', 'اتصل من نافذة الأوامر') : A('Enable for this project', 'فعّله لهذا المشروع'), A('Connect Claude Code', 'اتصال Claude Code'), { cls: 'sm pri' }) + btn(A('Run connection check', 'افحص الاتصال'), A('Connection check', 'فحص الاتصال'), { cls: 'sm' }) : btn(A('Start a session…', 'ابدأ جلسة…'), A('Start a Codex session', 'بدء جلسة Codex'), { cls: 'sm pri', cap: 'session.start', disabled: D.sessions.some((s) => s.agent === 'codex' && s.status === 'working') })}</div></div>
        <div class="sec"><h3>${A('Sessions', 'الجلسات')}</h3>${D.sessions.filter((s) => s.agent === a.id).map((s) => `<a href="#" class="box" data-sel="se-${s.id}" style="text-decoration:none"><div class="rowb">${sst(s)}<span class="mono small" dir="ltr">${s.item}</span></div><p>${t(s.now)}</p></a>`).join('') || `<p class="small muted">${A('No sessions.', 'لا جلسات.')}</p>`}<p class="tiny muted">${A('One session per checkout today. Several sessions per agent need parallel lanes.', 'اليوم: جلسة واحدة لكل نسخة. عدة جلسات للوكيل تحتاج مسارات متوازية.')} ${mk('session.multi')}</p></div></div></aside>`;
    }
    if (sel.startsWith('it-')) {
      const x = item(sel.slice(3)); const qi = D.queue?.tasks.findIndex((tk) => tk.item === x.id);
      return `<aside class="insp"><div class="insp-h"><span class="k">${A('Work item', 'مهمة')} ${m(x.id)}</span><h2>${t(x.title)}</h2><div class="nl">${st(x.state)} · ${stationName(x.station)} · ${t(YF.TYPE[x.type])}</div></div><div class="insp-b">
        <dl class="kv"><dt>${A('Queue', 'الطابور')}</dt><dd>${qi >= 0 ? A(`${D.queue.id} · ${qi + 1} of ${D.queue.tasks.length}`, `${D.queue.id} · ${qi + 1} من ${D.queue.tasks.length}`) : '—'}</dd><dt>${A('Agent', 'الوكيل')}</dt><dd>${x.agent ? `${av(x.agent)} ${agentOf(x.agent).name}` : A('Not running', 'لا يعمل عليها أحد')}</dd><dt>${A('Branch', 'الفرع')}</dt><dd>${m('main')} ${mk('item.branch')}</dd></dl>
        ${C.mode === 'expert' ? `<div class="rowb">${btn(A('Move up', 'ارفعها'), A('Move up', 'الرفع'), { cls: 'sm', disabled: !(qi > 1) })}${btn(A('Move down', 'أنزلها'), A('Move down', 'الإنزال'), { cls: 'sm', disabled: !(qi > 0 && qi < D.queue.tasks.length - 1) })}</div>` : ''}
        <div class="rowb">${btn(A('Open work item', 'افتح المهمة'), `item:${x.id}`, { cls: 'pri sm' })}${btn(A('Open conversation', 'افتح المحادثة'), A('Open conversation', 'فتح المحادثة'), { cls: 'sm' })}</div></div></aside>`;
    }
    if (sel.startsWith('wt-')) {
      const w = D.worktrees.find((z) => (z.disabled ? 'wt-lane' : 'wt-main') === sel);
      return `<aside class="insp"><div class="insp-h"><span class="k">${A('Worktree', 'نسخة عمل')}</span><h2>${t(w.kind)}</h2></div><div class="insp-b"><dl class="kv"><dt>${A('Folder', 'المجلد')}</dt><dd>${m(w.path)}</dd><dt>${A('Branch', 'الفرع')}</dt><dd>${m(w.branch)}</dd><dt>${A('Changes', 'التغييرات')}</dt><dd>${t(w.note)}</dd></dl>
        ${w.disabled ? `<div class="box warn"><b>${A('Parallel lanes are off', 'المسارات المتوازية متوقفة')}</b><p>${A('Each lane is its own worktree on a yf/ branch with its own session. Review & merge shows readiness; merging is by hand.', 'كل مسار نسخة عمل على فرع yf/ بجلسة خاصة. «المراجعة والدمج» تعرض الجاهزية؛ الدمج يدوي.')}</p></div><div class="rowb">${btn(A('Review & merge', 'راجع وادمج'), '', { cls: 'sm', disabled: true })}${btn(A('Merge automatically', 'ادمج تلقائيًا'), '', { cls: 'sm', cap: 'merge.auto' })}</div>` : `<div class="sec"><h3>${A('Changed files', 'الملفات المتغيرة')}</h3><ul class="files">${(D.detail['PF-0042'].files).slice(0, w.changed).map((f) => `<li>${m(f)}</li>`).join('') || `<li class="muted">${A('None', 'لا شيء')}</li>`}</ul>${btn(A('View diff', 'اعرض الفروق'), '', { cls: 'sm', cap: 'item.diff' })}</div>`}</div></aside>`;
    }
    return `<aside class="insp"><div class="insp-h"><span class="k">${A('Parallel lanes', 'مسارات متوازية')}</span><h2>${A('Off in this release', 'متوقفة في هذا الإصدار')} ${mk('queue.parallel')}</h2></div><div class="insp-b"><p class="small">${A('Today one agent session runs per checkout. Parallel lanes (up to 2, or 4 experimental) exist behind YALLAFLOW_EXPERIMENTAL_PARALLEL and need Shared Project Mode. This canvas would show one session node per lane, each linked to its worktree.', 'اليوم تعمل جلسة وكيل واحدة لكل نسخة. المسارات المتوازية (حتى 2، أو 4 تجريبيًا) موجودة خلف YALLAFLOW_EXPERIMENTAL_PARALLEL وتحتاج وضع الفريق. ستعرض هذه اللوحة جلسة لكل مسار مرتبطة بنسخة عملها.')}</p>${btn(A('Run in parallel…', 'تشغيل متوازٍ…'), '', { cls: 'sm', cap: 'queue.parallel' })}</div></aside>`;
  }

  // ---------- Runtime & Services ----------
  const SVS = { running: ['Running', 'يعمل'], stopped: ['Stopped', 'متوقف'], failed: ['Failed', 'فشل'], blocked: ['Waiting', 'ينتظر'], approval: ['Needs your approval', 'يحتاج موافقتك'], outside: ['Outside YallaFlow', 'خارج YallaFlow'] };
  const svst = (s) => st(s.state === 'running' ? 'up' : s.state === 'stopped' ? 'queued' : s.state === 'outside' ? 'idle' : s.state, A(...SVS[s.state]));
  function svcNode(s) {
    const deps = (s.dependsOn || []).map((d) => `sv-${d}`).join(',');
    const run = s.state === 'running';
    return `<div class="node svc" role="button" tabindex="0" data-node="sv-${s.id}" data-svc="${s.id}" ${deps ? `data-dep="${deps}"` : ''} aria-pressed="${ui.svc === s.id}">
      <div class="nh"><span class="ring ${s.state}">${esc(s.name[0])}</span><b>${esc(s.name)}</b>${s.shared ? `<span class="tag" title="${A('Shared: Stop project never stops it', 'مشتركة: «أوقف المشروع» لا يوقفها')}">${A('shared', 'مشتركة')}</span>` : ''}</div>
      <div class="nl">${svst(s)}${s.port ? ` · ${m(':' + s.port)}` : ''}${s.trust === 'changed' ? ` · <span class="tag you">${A('trust: changed', 'الثقة: تغيّر')}</span>` : ''}</div>
      ${s.blockedBy ? `<div class="nl small">${A('waiting for', 'ينتظر')} ${esc(D.services.find((z) => z.id === s.blockedBy).name)}</div>` : ''}
      ${C.mode === 'expert' ? `<div class="nl">${m(s.cmd)}</div>` : ''}
      <div class="acts">${s.state === 'outside' ? '' : run ? `<button class="ib" data-act="${A('Stop', 'إيقاف')} ${esc(s.name)}" title="${A('Stop', 'أوقف')}${s.shared ? A(' (asks first: shared)', ' (يسأل أولًا: مشتركة)') : ''}">${ico('stop')}</button><button class="ib" data-act="${A('Restart', 'إعادة تشغيل')} ${esc(s.name)}" title="${A('Restart', 'أعد التشغيل')}">${ico('restart')}</button>` : `<button class="ib" data-act="${A('Start', 'تشغيل')} ${esc(s.name)}" title="${A('Start', 'شغّل')}" ${s.trust === 'changed' && s.state !== 'approval' ? '' : ''}>${ico('play')}</button>`}${s.open && (run || s.state === 'outside') ? `<button class="ib" data-act="${A('Open', 'فتح')} ${esc(s.open)}" title="${A('Open', 'افتح')} ${esc(s.open)}">${ico('ext')}</button>` : ''}</div>
    </div>`;
  }
  function viewRuntime() {
    const sv = D.services;
    const total = sv.length; const up = upCount();
    const web = sv.find((s) => s.id === 'web');
    const bad = sv.filter((s) => ['failed', 'blocked'].includes(s.state));
    const appr = sv.filter((s) => s.state === 'approval' || s.trust === 'changed');
    const sentence = !total ? A('No services yet — discovery found 4 you can add.', 'لا خدمات بعد — وجد الاستكشاف 4 يمكنك إضافتها.')
      : bad.length ? A(`${bad.map((s) => s.name).join(', ')} ${bad.length > 1 ? 'are' : 'is'} not running`, `${bad.map((s) => s.name).join('، ')} لا ${bad.length > 1 ? 'تعمل' : 'يعمل'}`)
      : A(`The app is running — ${up} of ${total} services up`, `التطبيق يعمل — ${up} من ${total} خدمات تعمل`);
    const head = `<div class="phead"><div><h1>${A('Runtime & Services', 'التشغيل والخدمات')}</h1><p class="sub">${A('Local services for this checkout', 'الخدمات المحلية لهذه النسخة')} · ${m(D.project.root)}${C.mode === 'expert' ? ` · Linux: ${A('lifecycle, compose, graceful stop', 'التشغيل، compose، الإيقاف اللطيف')}` : ''}</p></div>
      <div class="acts"><div class="seg rvseg" role="group" aria-label="${A('View', 'طريقة العرض')}"><button data-rv="canvas" aria-pressed="${ui.rv === 'canvas'}">${A('Canvas', 'اللوحة')}</button><button data-rv="list" aria-pressed="${ui.rv === 'list'}">${A('List', 'القائمة')}</button></div>${btn(A('Discover services', 'اكتشف الخدمات'), A('Discover services', 'اكتشاف الخدمات'), { icon: 'search', cap: 'run.discover' })}</div></div>`;
    const health = total ? `<section class="health"><div class="big"><span class="pip" aria-hidden="true">${sv.map((s) => `<i class="${s.state}"></i>`).join('')}</span><div><b>${sentence}</b><div class="small muted">${appr.length ? A(`${appr.length} needs your trust before it runs`, `${appr.length} تحتاج ثقتك قبل التشغيل`) + ' · ' : ''}${sv.filter((s) => s.shared).length} ${A('shared (kept running on Stop project)', 'مشتركة (تبقى عند إيقاف المشروع)')}</div></div></div>
      ${btn(A('Open app', 'افتح التطبيق'), `${A('Open', 'فتح')} ${web?.open}`, { cls: 'pri', icon: 'ext', disabled: !(web && web.state === 'running'), cap: 'run.open' })}${btn(A('Start all', 'شغّل الكل'), A('Start all', 'تشغيل الكل'), { icon: 'play' })}${btn(A('Stop project', 'أوقف المشروع'), A('Stop project (shared services stay up)', 'إيقاف المشروع (المشتركة تبقى)'), { icon: 'stop', cap: 'run.lifecycle' })}</section>` : '';
    const guide = `<p class="guide">${A('Arrows point from a service to what it needs; starting one starts its dependencies first. Select a service for its logs, trust and settings.', 'الأسهم تشير من الخدمة إلى ما تحتاجه؛ تشغيل خدمة يشغّل ما تعتمد عليه أولًا. اختر خدمة لترى سجلها والثقة والإعدادات.')}</p>`;
    if (!total) {
      return head + `<section class="empty-s"><h2>${A('Start the app from here', 'شغّل التطبيق من هنا')}</h2><p>${A('YallaFlow read the project and suggests these services. Saved services start untrusted: you see the exact command, folder and environment names before anything runs.', 'قرأ YallaFlow المشروع ويقترح هذه الخدمات. الخدمات المحفوظة تبدأ غير موثوقة: ترى الأمر والمجلد وأسماء متغيرات البيئة قبل تشغيل أي شيء.')}</p></section>
        <div class="stage noinsp"><div class="cv"><div class="zones" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${D.discovered.map((d) => `<div class="node ghost"><div class="nh">${ico('plus')}<b>${esc(d.name)}</b>${mk('run.discover')}</div><div class="nl">${m(d.cmd)}</div><div class="nl tiny">${A('found in', 'وُجد في')} ${m(d.from)}</div></div>`).join('')}</div></div></div>
        <div class="rowb">${btn(A('Review & save 4 services', 'راجع واحفظ 4 خدمات'), A('Save selection', 'حفظ الاختيار'), { cls: 'pri', cap: 'run.discover' })}${btn(A('Ask the agent to propose', 'اطلب من الوكيل اقتراحًا'), A('Agent proposal', 'اقتراح الوكيل'))}</div>`;
    }
    const zone = (key, label, ids) => `<section class="zone"><h2 class="ch">${label}</h2>${ids.map((id) => sv.find((s) => s.id === id)).filter(Boolean).map(svcNode).join('')}${key === 'tools' ? D.discovered.map((d) => `<div class="node ghost"><div class="nh">${ico('plus')}<b>${esc(d.name)}</b></div><div class="nl">${A('suggested', 'مقترحة')} · ${m(d.cmd)}</div></div>`).join('') : ''}</section>`;
    const canvas = `<div class="cv" id="cv"><div class="zones">${zone('compose', `${A('Compose stack', 'مجموعة Compose')} <span class="zf">${m('docker-compose.yml')}</span>`, ['db', 'redis'])}${zone('app', A('App', 'التطبيق'), ['api', 'web', 'worker'])}${zone('tools', A('Tools & suggestions', 'أدوات واقتراحات'), ['mail'])}</div><svg class="links" aria-hidden="true"></svg></div>`;
    const list = `<div style="padding:12px;overflow:auto"><table class="tbl"><thead><tr><th>${A('Service', 'الخدمة')}</th><th>${A('State', 'الحالة')}</th><th class="x-hide">${A('Port', 'المنفذ')}</th><th class="x-exp">${A('Command', 'الأمر')}</th><th class="x-hide">${A('Needs', 'يحتاج')}</th><th></th></tr></thead><tbody>${[['compose', A('Compose stack', 'مجموعة Compose'), ['db', 'redis']], ['app', A('App', 'التطبيق'), ['api', 'web', 'worker']], ['tools', A('Tools', 'أدوات'), ['mail']]].map(([, l, ids]) => `<tr class="grp"><td colspan="6">${l}</td></tr>` + ids.map((id) => sv.find((s) => s.id === id)).map((s) => `<tr class="click" data-svc="${s.id}"><td><b>${esc(s.name)}</b>${s.shared ? ` <span class="tag">${A('shared', 'مشتركة')}</span>` : ''}</td><td>${svst(s)}</td><td class="x-hide">${s.port ? m(':' + s.port) : '—'}</td><td class="x-exp">${m(s.cmd)}</td><td class="x-hide small muted">${(s.dependsOn || []).join(', ') || '—'}</td><td>${s.open && s.state === 'running' ? `<button class="ib" data-act="${A('Open', 'فتح')} ${esc(s.open)}">${ico('ext')}</button>` : ''}</td></tr>`).join('')).join('')}</tbody></table></div>`;
    return head + (D.state !== 'default' ? nextAction('rt') : '') + health + guide + `<div class="stage">${ui.rv === 'canvas' && !matchMedia('(max-width: 640px)').matches ? canvas : list}${svcInspector()}</div>`;
  }
  function svcInspector() {
    const sv = D.services;
    if (!ui.svc || !sv.find((s) => s.id === ui.svc)) ui.svc = (sv.find((s) => ['failed', 'approval'].includes(s.state)) || sv.find((s) => s.state === 'blocked') || sv.find((s) => s.id === 'api')).id;
    const s = sv.find((z) => z.id === ui.svc);
    if (!ui.stab) ui.stab = 'overview';
    const tab = ui.stab;
    const tabs = [['overview', A('Overview', 'نظرة')], ['logs', A('Logs', 'السجل')], ['trust', A('Trust', 'الثقة') + (s.trust === 'changed' ? ' ◆' : '')], ['config', A('Config', 'الإعدادات')]];
    let body = '';
    if (tab === 'overview') {
      body = `${s.state === 'failed' ? `<div class="box fail"><b>${A('Exited with code', 'انتهى بالرمز')} ${m(String(s.exit))}</b><p>${A('Port 5173 is already in use. Another process holds it.', 'المنفذ 5173 مستخدم. عملية أخرى تحجزه.')}</p><div class="rowb">${btn(A('Change port…', 'غيّر المنفذ…'), A('Change port', 'تغيير المنفذ'), { cls: 'sm' })}${btn(A('Show logs', 'اعرض السجل'), 'stab:logs', { cls: 'sm' })}</div></div>` : ''}
        ${s.state === 'blocked' ? `<div class="box warn"><b>${A('Waiting for', 'ينتظر')} ${esc(sv.find((z) => z.id === s.blockedBy).name)}</b><p>${A('Starting this service starts what it needs first, waiting until each is ready.', 'تشغيل هذه الخدمة يشغّل ما تحتاجه أولًا وينتظر جاهزيته.')}</p></div>` : ''}
        ${s.state === 'outside' ? `<div class="box info"><b>${A('Running outside YallaFlow', 'تعمل خارج YallaFlow')}</b><p>${A('Something already listens on :8025. YallaFlow will not stop a process it did not start.', 'شيء ما يستمع على ‎:8025. لن يوقف YallaFlow عملية لم يبدأها.')}</p></div>` : ''}
        <dl class="kv"><dt>${A('State', 'الحالة')}</dt><dd>${svst(s)}</dd><dt>${A('Port', 'المنفذ')}</dt><dd>${s.port ? `${m(':' + s.port)} ${s.listening ? `<span class="tag ok">${A('listening', 'يستمع')}</span>` : `<span class="tag">${A('not listening', 'لا يستمع')}</span>`}` : '—'}</dd><dt>${A('Open', 'الرابط')}</dt><dd>${s.open ? `<a href="#" data-act="${A('Open', 'فتح')} ${esc(s.open)}">${m(s.open)}</a> ${mk('run.open')}` : '—'}</dd><dt>${A('Command', 'الأمر')}</dt><dd>${m(s.cmd)}</dd><dt>${A('Folder', 'المجلد')}</dt><dd>${m(s.cwd)}</dd><dt>${A('Environment', 'متغيرات البيئة')}</dt><dd>${s.env.length ? s.env.map((e) => m(e)).join(' ') + ` <span class="tiny muted">${A('(names only)', '(الأسماء فقط)')}</span>` : '—'}</dd><dt>${A('Needs', 'يحتاج')}</dt><dd>${(s.dependsOn || []).map((d) => esc(sv.find((z) => z.id === d).name)).join(', ') || '—'}</dd></dl>
        <div class="rowb">${s.state === 'running' ? btn(A('Restart', 'أعد التشغيل'), `${A('Restart', 'إعادة تشغيل')} ${s.name}`, { cls: 'sm', icon: 'restart' }) + btn(A('Stop', 'أوقف'), `${A('Stop', 'إيقاف')} ${s.name}`, { cls: 'sm', icon: 'stop' }) : s.state === 'outside' ? '' : btn(A('Start', 'شغّل'), `${A('Start', 'تشغيل')} ${s.name}`, { cls: 'sm pri', icon: 'play', disabled: s.trust === 'changed' })}${mk('run.lifecycle')}</div>
        ${s.shared ? `<p class="tiny muted">${A('Shared service: “Stop project” keeps it running; stopping it here asks first.', 'خدمة مشتركة: «أوقف المشروع» يبقيها تعمل؛ إيقافها من هنا يسأل أولًا.')} ${mk('run.shared')}</p>` : ''}`;
    } else if (tab === 'logs') {
      const lines = D.logs[s.id] || [A('No output yet.', 'لا مخرجات بعد.')];
      body = `<div class="rowb"><span class="small muted grow">${A('Last 200 lines, loaded on demand', 'آخر 200 سطر، تُحمّل عند الطلب')}</span>${btn(A('Refresh', 'حدّث'), A('Refresh logs', 'تحديث السجل'), { cls: 'sm', icon: 'refresh', cap: 'run.logs' })}</div>
        <pre class="logs">${lines.map((l) => `<span class="${/error|ERR|in use|stopped/i.test(l) ? 'err' : ''}">${esc(l)}</span>`).join('\n')}</pre>
        <label class="rowb small muted"><input type="checkbox" disabled> ${A('Follow live (stream)', 'تتبع مباشر (بث)')} ${mk('run.liveLogs')}</label>
        <label class="rowb small muted"><input type="checkbox" disabled> ${A('Merge logs of all services, filter by source', 'دمج سجلات كل الخدمات مع فلترة المصدر')} ${mk('run.liveLogs')}</label>`;
    } else if (tab === 'trust') {
      body = s.trust === 'changed'
        ? `<div class="box you"><b>${A('Will run', 'سيتم تشغيل')}</b><p>${t(s.changed)}</p><pre class="cmd">${esc(s.cmd)}</pre><dl class="kv"><dt>${A('Folder', 'المجلد')}</dt><dd>${m(s.cwd)}</dd><dt>${A('Environment', 'متغيرات البيئة')}</dt><dd>${s.env.map((e) => m(e)).join(' ')} <span class="tiny muted">${A('(names only, never values)', '(الأسماء فقط، لا القيم)')}</span></dd></dl>
            ${C.mode === 'expert' ? `<div class="diff"><div class="d">- php artisan queue:work</div><div class="a">+ php artisan queue:work --tries=3</div></div>` : ''}
            <div class="rowb">${btn(A('Trust and start', 'ثق وشغّل'), A('Trust and start', 'الثقة والتشغيل'), { cls: 'pri sm' })}${btn(A('Not now', 'ليس الآن'), A('Not now', 'ليس الآن'), { cls: 'sm' })}</div></div><p class="tiny muted">${A('Trust is personal, for this checkout, and bound to the definition. Any change asks again.', 'الثقة شخصية لهذه النسخة ومرتبطة بتعريف الخدمة. أي تغيير يطلبها مجددًا.')} ${mk('run.trust')}</p>`
        : s.trust === 'never' ? `<p class="small">${A('Not defined in YallaFlow; it was found running.', 'غير معرّفة في YallaFlow؛ وُجدت تعمل.')}</p>${btn(A('Add as a service…', 'أضفها كخدمة…'), A('Add service', 'إضافة خدمة'), { cls: 'sm' })}`
        : `<div class="box"><b>${st('ok', A('Trusted', 'موثوقة'))}</b><p>${A('You trusted this exact definition on this checkout.', 'وثقت بهذا التعريف بالضبط على هذه النسخة.')}</p></div>${btn(A('Revoke trust', 'اسحب الثقة'), A('Revoke trust', 'سحب الثقة'), { cls: 'sm' })} ${mk('run.trust')}`;
    } else {
      body = `<dl class="kv"><dt>${A('Kind', 'النوع')}</dt><dd>${m(s.kind)}</dd><dt>${A('Ready when', 'جاهزة عندما')}</dt><dd>${s.port ? A(`port ${s.port} listens`, `يستمع المنفذ ${s.port}`) : A('log line appears', 'يظهر سطر في السجل')}</dd></dl>
        <details class="adv"><summary>${A('Advanced', 'متقدم')}</summary><div>
          <label class="field">${A('Command (argv)', 'الأمر')}<input dir="ltr" value="${esc(s.cmd)}"></label>
          <label class="field">${A('Folder', 'المجلد')}<input dir="ltr" value="${esc(s.cwd)}"></label>
          <label class="field">${A('Port', 'المنفذ')}<input dir="ltr" value="${s.port ?? ''}"></label>
          <label class="field">${A('Stop signal / timeout', 'إشارة الإيقاف / المهلة')}<input dir="ltr" value="SIGTERM · 10s"></label>
          <p class="tiny muted">${A('Edits are a local override; a changed definition needs your trust again.', 'التعديلات تجاوز محلي؛ التعريف المعدّل يحتاج ثقتك مجددًا.')}</p>
        </div></details>
        <div class="box info"><div class="rowb"><b class="grow">${A('1 staged change', 'تغيير واحد مُجهّز')}</b>${mk('run.staged')}</div><div class="diff"><div class="d">- port: ${s.port ?? '—'}</div><div class="a">+ port: ${s.port ? s.port + 1 : 8080}</div></div><div class="rowb">${btn(A('Apply', 'طبّق'), A('Apply staged changes', 'تطبيق التغييرات'), { cls: 'sm pri' })}${btn(A('Discard', 'تجاهل'), A('Discard', 'التجاهل'), { cls: 'sm' })}</div></div>`;
    }
    return `<aside class="insp"><div class="insp-h"><span class="k">${A('Service', 'خدمة')}${C.mode === 'expert' ? ` · ${m(s.id)}` : ''}</span><h2><span class="ring ${s.state}">${esc(s.name[0])}</span>${esc(s.name)}</h2></div>
      <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-stab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div><div class="insp-b">${body}</div></aside>`;
  }

  // ---------- Work item (full page) ----------
  function viewItem() {
    if (!D.items.length) return `<div class="phead"><div><h1>${A('Work item', 'المهمة')}</h1></div></div><section class="empty-s"><h2>${A('No work items yet', 'لا مهام بعد')}</h2><p>${A('A work item page shows its stations, the agent working on it, its branch and folder, approvals, verification and changes — with the controls that apply right now.', 'صفحة المهمة تعرض محطاتها والوكيل الذي يعمل عليها وفرعها ومجلدها والموافقات والتحقق والتغييرات — مع الأدوات المتاحة الآن.')}</p>${btn(A('New work item', 'مهمة جديدة'), A('Create work', 'إنشاء مهمة'), { cls: 'pri', icon: 'plus' })}</section>`;
    const x = item(ui.itemId) || item('PF-0042');
    const det = D.detail[x.id] || { request: x.title, criteria: [], trace: [{ st: x.station, t: '—', text: { en: 'Recorded history', ar: 'السجل المحفوظ' } }], files: [], questions: [] };
    const s = D.sessions.find((z) => z.item === x.id);
    const order = YF.STATIONS.map((z) => z.k);
    const cur = order.indexOf(x.station);
    const rail = `<aside class="rail" aria-label="${A('Lifecycle', 'دورة الحياة')}"><ol>${YF.STATIONS.map((z, i) => { const cls = x.state === 'done' || i < cur ? 'done' : i === cur ? (x.state === 'fail' ? 'fail now' : 'now') : 'todo'; const cps = det.trace.filter((e) => e.st === z.k); return `<li class="sta ${cls}" style="--hue:${z.hue}"><span class="bul">${cls === 'done' ? '✓' : ''}</span><div class="sn">${t(z.name)}${i === cur && x.state !== 'done' ? ` <span class="tag ${x.state === 'fail' ? 'fail' : x.state === 'you' ? 'you' : 'acc'}">${A('now', 'الآن')}</span>` : ''}</div>${cps.length ? `<ul class="cp">${cps.map((e) => `<li><span class="t">${e.t}</span><span>${t(e.text)}</span></li>`).join('')}</ul>` : ''}</li>`; }).join('')}</ol></aside>`;
    let nowB;
    if (D.permission && D.permission.item === x.id) nowB = `<div class="now-b you"><div class="tx"><b>${A('Codex is waiting for your permission', 'Codex ينتظر إذنك')}</b><span>${m(D.permission.cmd)} · ${A(`auto-deny in ${D.permission.left}`, `رفض تلقائي بعد ${D.permission.left}`)}</span></div>${btn(A('Allow once', 'اسمح مرة'), A('Allow once', 'السماح مرة'), { cls: 'ok' })}${btn(A('Allow for session', 'لهذه الجلسة'), A('Allow for session', 'السماح للجلسة'))}${btn(A('Deny', 'ارفض'), A('Deny', 'الرفض'), { cls: 'danger' })}</div>`;
    else if (x.state === 'fail') nowB = `<div class="now-b fail"><div class="tx"><b>${A('Verification failed', 'فشل التحقق')} · ${m(x.verify.id)}</b><span>${D.state === 'failed' ? A('The session crashed after the run. Resume it so the agent fixes AC-003.', 'تعطلت الجلسة بعد التشغيل. استأنفها ليصلح الوكيل AC-003.') : A('Send it back to the agent with the failing output.', 'أعدها إلى الوكيل مع مخرجات الفشل.')}</span></div>${btn(A('Resume session', 'استأنف الجلسة'), A('Resume session', 'استئناف الجلسة'), { cls: 'pri', cap: 'session.resume' })}</div>`;
    else if (x.state === 'blocked') nowB = `<div class="now-b warn"><div class="tx"><b>${A('Stopped: usage limit reached', 'توقف: وصل حد الاستخدام')}</b><span>${A('The work so far stays in the folder. Resume when the limit resets, or switch the rest of the queue to Claude Code.', 'ما أُنجز يبقى في المجلد. استأنف عند تجدد الحد، أو حوّل باقي الطابور إلى Claude Code.')}</span></div>${btn(A('Resume', 'استأنف'), A('Resume session', 'استئناف الجلسة'), { cls: 'pri', cap: 'session.resume' })}${btn(A('Switch to Claude', 'حوّل إلى Claude'), A('Switch provider', 'تبديل الوكيل'))}</div>`;
    else if (x.state === 'you') nowB = `<div class="now-b you"><div class="tx"><b>${t(x.gate)}</b><span>${A('Read the specification, then approve or request changes. Approval is your decision only.', 'اقرأ المواصفات ثم وافق أو اطلب تعديلات. الموافقة قرارك أنت فقط.')}</span></div>${btn(A('Review', 'راجع'), A('Open review', 'فتح المراجعة'), { cls: 'pri', cap: 'item.gate' })}</div>`;
    else nowB = `<div class="now-b"><div class="tx"><b>${s ? t(s.now) : A('Nobody is working on this now', 'لا أحد يعمل عليها الآن')}</b><span>${s ? A(`Codex · ${t(s.where)} · for ${ago(s.since)}`, `Codex · ${t(s.where)} · منذ ${ago(s.since)}`) : A('Start a session or add it to a queue.', 'ابدأ جلسة أو أضفها إلى طابور.')}</span></div>${btn(A('Open conversation', 'افتح المحادثة'), A('Open conversation', 'فتح المحادثة'), { icon: 'chat' })}</div>`;
    const tabsDef = [['overview', A('Request', 'الطلب')], ['criteria', A('Criteria', 'المعايير') + ` ${det.criteria.length}`], ['activity', A('Activity', 'النشاط')], ['verification', A('Verification', 'التحقق')], ['changes', A('Changes', 'التغييرات') + ` ${det.files.length}`]];
    let body = '';
    if (ui.itab === 'overview') body = `<p style="margin:0">${t(det.request)}</p><dl class="kv"><dt>${A('Type', 'النوع')}</dt><dd>${t(YF.TYPE[x.type])} · ${x.scope}</dd><dt>${A('Created', 'أُنشئت')}</dt><dd>${A('today 10:02 from the console', 'اليوم 10:02 من الكونسول')}</dd></dl>`;
    else if (ui.itab === 'criteria') body = `<div class="crit">${det.criteria.map((c) => `<div><span class="mono muted small" dir="ltr">${c.id}</span><span class="grow">${t(c.text)}</span>${D.state === 'failed' && c.id === 'AC-003' ? `<span class="tag fail">${A('contradicts', 'يتعارض')}</span>` : `<span class="tag">${A('not assessed yet', 'لم يُقيّم بعد')}</span>`}</div>`).join('') || `<p class="muted small">${A('No criteria recorded.', 'لا معايير مسجلة.')}</p>`}</div>`;
    else if (ui.itab === 'activity') body = s ? `<ol class="tl">${s.activity.slice().reverse().map((e) => `<li class="${e.k}"><span class="t">${e.t}</span><span class="e"><span class="g">${e.k === 'perm' ? '◆' : e.k === 'turn' ? '▸' : '·'}</span><span>${t(e.text)}</span></span></li>`).join('')}</ol>` : `<p class="muted small">${A('No agent activity in this console run.', 'لا نشاط للوكيل في هذا التشغيل.')}</p>`;
    else if (ui.itab === 'verification') { const runs = D.verification.filter((v) => v.item === x.id); body = runs.length ? `<table class="tbl"><tbody>${runs.map((v) => `<tr><td>${st(v.ok ? 'ok' : 'fail', m(v.id))}</td><td>${m(v.cmd)}</td><td class="muted small">${v.summary ? t(v.summary) : ''}</td><td class="muted small">${ago(v.at)}</td></tr>`).join('')}</tbody></table><p class="tiny muted">${A('Run duration is not shown: the console does not receive it.', 'مدة التشغيل غير معروضة: لا تصل إلى الكونسول.')} ${mk('metric.duration')}</p>` : `<p class="muted small">${A('No run yet — verification starts after Change.', 'لا تشغيل بعد — يبدأ التحقق بعد «نفّذ».')}</p>`; }
    else body = `<ul class="files">${det.files.map((f) => `<li>${m(f)}<span class="grow"></span><button class="btn sm" disabled title="${esc(YF.cap('item.diff').note)}">${A('Diff', 'الفروق')}</button>${mk('item.diff')}</li>`).join('') || `<li class="muted">${A('No changes yet.', 'لا تغييرات بعد.')}</li>`}</ul><p class="tiny muted">${A('Paths only today; a diff view needs engineering.', 'المسارات فقط اليوم؛ عرض الفروق يحتاج تطويرًا.')}</p>`;
    const qi = D.queue?.tasks.findIndex((tk) => tk.item === x.id) ?? -1;
    const ctl = `<aside class="ctl" aria-label="${A('Controls', 'الأدوات')}">
      <section class="panel"><h3>${A('Agent', 'الوكيل')}</h3>${s ? `<div class="rowb">${av(s.agent)}<b>${agentOf(s.agent).name}</b>${sst(s)}</div><p class="small muted" style="margin:0">${t(s.now)}</p><div class="acts-g">${btn(A('Stop turn', 'أوقف الدور'), A('Stop turn', 'إيقاف الدور'), { cls: 'sm', disabled: s.status !== 'working' && s.status !== 'needs-you', cap: 'session.stop' })}${btn(A('Open in Agent Center', 'افتح في مركز الوكلاء'), 'go:agents', { cls: 'sm' })}</div>` : `<p class="small muted" style="margin:0">${A('No session on this item.', 'لا جلسة على هذه المهمة.')}</p>`}<div class="rowb">${btn(A('Assign agent…', 'عيّن وكيلًا…'), '', { cls: 'sm', cap: 'item.assign' })}</div></section>
      <section class="panel"><h3>${A('Execution', 'التنفيذ')} ${mk('queue.run')}</h3><dl class="kv"><dt>${A('Mode', 'الوضع')}</dt><dd>${qi >= 0 ? A(`Queue ${D.queue.id} · ${qi + 1} of ${D.queue.tasks.length}`, `طابور ${D.queue.id} · ${qi + 1} من ${D.queue.tasks.length}`) : A('Single session', 'جلسة واحدة')}</dd><dt>${A('Branch', 'الفرع')}</dt><dd>${m(D.project.branch)} ${mk('item.branch')}</dd><dt>${A('Folder', 'المجلد')}</dt><dd>${m(D.project.root)}</dd></dl></section>
      <section class="panel"><h3>${A('Approvals', 'الموافقات')} ${mk('item.gate')}</h3>${x.state === 'you' ? `<label class="rowb small"><input type="checkbox"> ${A('I read the specification', 'قرأت المواصفات')}</label><textarea class="steer" placeholder="${A('Note (required)', 'ملاحظة (مطلوبة)')}"></textarea><div class="rowb">${btn(A('Approve', 'وافق'), A('Approve', 'الموافقة'), { cls: 'ok sm', disabled: true, title: A('Tick and write a note first', 'ضع العلامة واكتب ملاحظة أولًا') })}${btn(A('Request changes', 'اطلب تعديلات'), A('Request changes', 'طلب تعديلات'), { cls: 'sm' })}</div>` : `<p class="small muted" style="margin:0">${x.scope === 'bounded' ? A('Bounded work: no specification or plan review in the adaptive mode.', 'عمل محدود: لا مراجعة مواصفات أو خطة في الوضع التكيفي.') : A('No gate waiting.', 'لا بوابة بانتظارك.')}</p>`}</section>
      <section class="panel"><h3>${A('Actions', 'إجراءات')} ${mk('item.actions')}</h3><div class="acts-g">${btn(A('Revise request', 'عدّل الطلب'), A('Revise request', 'تعديل الطلب'), { cls: 'sm' })}${btn(A('Hold…', 'إيقاف مؤقت…'), A('Hold', 'الإيقاف المؤقت'), { cls: 'sm' })}${btn(A('Close…', 'إغلاق…'), A('Close without delivery', 'الإغلاق دون تسليم'), { cls: 'sm' })}${btn(A('Advance', 'تقدّم'), '', { cls: 'sm', disabled: true, title: A('The implementation checkpoint is still open', 'نقطة التنفيذ لم تكتمل بعد') })}</div>${C.mode === 'beginner' ? `<p class="tiny muted" style="margin:0">${A('Advance is enabled when the current station’s checkpoint is complete.', 'يُتاح «تقدّم» عندما تكتمل نقطة المحطة الحالية.')}</p>` : ''}</section></aside>`;
    return `<div class="phead"><div><h1 style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${t(x.title)}</h1><p class="sub">${m(x.id)} · ${t(YF.TYPE[x.type])} · ${x.scope} · ${stationName(x.station)} · ${st(x.state === 'blocked' ? 'blocked' : x.state)}</p></div><div class="acts">${btn(A('Open conversation', 'افتح المحادثة'), A('Open conversation', 'فتح المحادثة'), { icon: 'chat' })}</div></div>
      <div class="itemg">${rail}<div class="ctr">${nowB}<section class="panel"><div class="tabs" role="tablist">${tabsDef.map(([k, l]) => `<button role="tab" data-itab="${k}" aria-selected="${ui.itab === k}">${l}</button>`).join('')}</div><div class="pb">${body}</div></section></div>${ctl}</div>`;
  }

  // ---------- connectors ----------
  function drawLinks() {
    const cv = document.getElementById('cv'); if (!cv) return;
    const svg = cv.querySelector('svg.links'); if (!svg) return;
    if (getComputedStyle(svg).display === 'none') return;
    const base = cv.getBoundingClientRect();
    const rect = (el) => { const r = el.getBoundingClientRect(); return { l: r.left - base.left, r: r.right - base.left, t: r.top - base.top, b: r.bottom - base.top, cx: (r.left + r.right) / 2 - base.left, cy: (r.top + r.bottom) / 2 - base.top }; };
    const node = (id) => cv.querySelector(`[data-node="${id}"]`);
    const paths = [];
    const path = (a, b, cls, label) => {
      const A1 = rect(a); const B = rect(b);
      let d;
      if (Math.abs(A1.cx - B.cx) < 40) { // same column: vertical
        const [p, q] = A1.cy < B.cy ? [A1, B] : [B, A1];
        const x = Math.min(p.l, q.l) - 10; // loop out on the start side
        d = `M${p.l} ${p.cy} C${x - 18} ${p.cy} ${x - 18} ${q.cy} ${q.l} ${q.cy}`;
        if (document.documentElement.dir === 'rtl') { const xr = Math.max(p.r, q.r) + 28; d = `M${p.r} ${p.cy} C${xr} ${p.cy} ${xr} ${q.cy} ${q.r} ${q.cy}`; }
      } else {
        const fwd = B.cx > A1.cx;
        const x1 = fwd ? A1.r : A1.l; const x2 = fwd ? B.l : B.r; const y1 = A1.cy; const y2 = B.cy;
        const mx = (x1 + x2) / 2;
        d = `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
      }
      paths.push(`<path class="${cls}" d="${d}" marker-end="url(#ah${cls.includes('on') ? 'on' : cls.includes('bad') ? 'bad' : ''})"/>`);
    };
    cv.querySelectorAll('[data-links]').forEach((a) => a.dataset.links.split(',').filter(Boolean).forEach((id) => { const b = node(id); if (b) { const on = ui.sel && (a.dataset.node === ui.sel || id === ui.sel); const dash = id.startsWith('wt-'); path(a, b, `${on ? 'on' : ''} ${dash ? 'dash' : ''} ${a.classList.contains('s-crashed') ? 'bad' : ''}`); } }));
    cv.querySelectorAll('[data-dep]').forEach((a) => a.dataset.dep.split(',').forEach((id) => { const b = node(id); if (!b) return; const sa = D.services.find((s) => `sv-${s.id}` === a.dataset.node); const bad = sa && (sa.state === 'blocked'); const on = ui.svc && (a.dataset.node === `sv-${ui.svc}` || id === `sv-${ui.svc}`); path(a, b, `${on ? 'on' : ''} ${bad ? 'warn' : ''}`); }));
    const mk2 = (id, color) => `<marker id="ah${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${color}"/></marker>`;
    const cs = getComputedStyle(document.documentElement);
    svg.innerHTML = `<defs>${mk2('', cs.getPropertyValue('--link'))}${mk2('on', cs.getPropertyValue('--accent'))}${mk2('bad', cs.getPropertyValue('--fail'))}</defs>${paths.join('')}`;
  }

  // ---------- render ----------
  function render(ctx) {
    C = ctx;
    const key = `${ctx.state}`;
    if (key !== lastKey) { ui.sel = null; ui.svc = null; ui.tab = ctx.state === 'approval' ? 'rules' : 'activity'; ui.stab = ctx.state === 'approval' ? 'trust' : ctx.state === 'failed' ? 'logs' : 'overview'; ui.menu = null; lastKey = key; }
    D = YF.scenario(ctx.state);
    const sc = ctx.screen;
    let crumbs; let body;
    if (sc === 'workspace') { crumbs = crumb(`<b>${A('Workspace', 'مساحة العمل')}</b>`); body = viewWorkspace(); }
    else if (sc === 'agents') { crumbs = crumb(`<b>${A('Agent Control Center', 'مركز الوكلاء')}</b>`); body = viewAgents(); }
    else if (sc === 'runtime') { crumbs = crumb(`<b>${A('Runtime & Services', 'التشغيل والخدمات')}</b>`); body = viewRuntime(); }
    else { crumbs = crumb(`<a href="#" data-go="workspace">${A('Workspace', 'مساحة العمل')}</a>`, `<b dir="ltr">${esc(ui.itemId)}</b>`); body = viewItem(); }
    document.getElementById('app').innerHTML = `<div class="shell">${sidebar(sc)}<main class="main" id="main">${topbar(crumbs)}<div class="page">${body}</div></main>${btabs(sc)}</div>`;
    document.title = `YallaFlow Canvas — ${{ workspace: 'Workspace', agents: 'Agent Control Center', item: 'Work item', runtime: 'Runtime & Services' }[sc]}`;
    requestAnimationFrame(drawLinks);
    setTimeout(drawLinks, 120); // after fonts settle
  }
  const rerender = () => render(C);

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-go],[data-soon],[data-act],[data-ws],[data-f],[data-node],[data-tab],[data-svc],[data-stab],[data-rv],[data-itab],[data-open],[data-menu],[data-sel]');
    if (!el || el.closest('#yfp-bar')) { if (ui.menu && !e.target.closest('.menu')) { ui.menu = null; rerender(); } return; }
    if (el.closest('[data-stop]') && !el.dataset.act) return;
    e.preventDefault();
    const d = el.dataset;
    if (d.menu) { e.stopPropagation(); ui.menu = ui.menu === d.menu ? null : d.menu; return rerender(); }
    if (d.go) { if (d.go !== 'item') ui.menu = null; return C.go(d.go, C.state); }
    if (d.soon) return toast(A('Not part of this prototype', 'ليست ضمن هذا النموذج'));
    if (d.act !== undefined) {
      if (d.act.startsWith('item:')) { ui.itemId = d.act.slice(5); ui.itab = 'overview'; return C.go('item', C.state); }
      if (d.act.startsWith('go:')) { if (d.act === 'go:item') ui.itemId = 'PF-0042'; return C.go(d.act.slice(3), C.state); }
      if (d.act.startsWith('stab:')) { ui.stab = d.act.slice(5); return rerender(); }
      if (!d.act) return;
      ui.menu = null;
      return toast(A(`Prototype: would ${d.act}`, `نموذج: سيتم ${d.act}`));
    }
    if (d.ws) { ui.ws = d.ws; return rerender(); }
    if (d.f) { ui.filter = d.f; return rerender(); }
    if (d.tab) { ui.tab = d.tab; return rerender(); }
    if (d.stab) { ui.stab = d.stab; return rerender(); }
    if (d.itab) { ui.itab = d.itab; return rerender(); }
    if (d.rv) { ui.rv = d.rv; return rerender(); }
    if (d.sel) { ui.sel = d.sel; ui.tab = 'activity'; return rerender(); }
    if (d.svc) { ui.svc = d.svc; return rerender(); }
    if (d.node) { if (d.node.startsWith('sv-')) { ui.svc = d.node.slice(3); } else { ui.sel = d.node; if (d.node.startsWith('se-')) ui.tab = ui.tab || 'activity'; } return rerender(); }
    if (d.open) { ui.itemId = d.open; ui.itab = 'overview'; return C.go('item', C.state); }
  });
  document.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { ui.q = e.target.value; const pos = e.target.selectionStart; rerender(); const n = document.querySelector('[data-q]'); n.focus(); n.setSelectionRange(pos, pos); } });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea, select')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return toast(A('Prototype: would open search', 'نموذج: سيُفتح البحث')); }
    if (e.key === 'Enter' && e.target.matches('[data-open],[data-node]')) { e.target.click(); return; }
    if (C?.mode === 'expert' && (e.key === 'j' || e.key === 'k')) {
      const list = [...document.querySelectorAll('.cv [data-node], .card[data-open]')]; if (!list.length) return;
      const i = list.indexOf(document.activeElement); const n = list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'j' ? 1 : -1)))]; n.focus();
    }
  });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawLinks, 60); });

  YFProto.init({
    concept: 'B', name: 'Canvas',
    screens: [{ id: 'workspace', label: 'Workspace' }, { id: 'agents', label: 'Agent Control Center' }, { id: 'item', label: 'Work item' }, { id: 'runtime', label: 'Runtime & Services' }],
    states: [{ id: 'empty', label: 'Empty' }, { id: 'blocked', label: 'Blocked' }, { id: 'failed', label: 'Failed' }, { id: 'approval', label: 'Waiting for approval' }],
    render
  });
})();
