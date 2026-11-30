/* Direction A — Operator (PF-0197, research only). Fixture data from ../assets/data.js; nothing here talks to
 * a server. Screens: Workspace (the existing flow page, refined), Agent Control Center, Work item (drawer and
 * full page), Runtime & Services. */
(function () {
  'use strict';
  const { STATIONS, STATE, TYPE, scenario, cap } = window.YF;
  let ctx = null;
  let D = null;
  const ui = { wsView: 'board', filter: 'all', q: '', menu: null, drawer: null, itemId: 'PF-0042', itab: 'activity', session: null, logTab: 'api', adv: {}, expandLog: false, type: 'all' };

  /* ---------- helpers ---------- */
  const t = (o) => ctx.t(o);
  const A = (en, ar) => t({ en, ar });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mono = (s) => `<bdi dir="ltr" class="mono">${esc(s)}</bdi>`;
  const expert = () => ctx.mode === 'expert';
  // Relative times in the fixtures are English short forms ('25 min', '3 h', '1 d', 'now'); localise them.
  function tm(x) {
    if (!x) return '';
    if (ctx.lang !== 'ar') return esc(x);
    if (x === 'now') return 'الآن';
    const m = String(x).match(/^(\d+)\s*(min|h|d)$/); if (!m) return esc(x);
    return `${m[1]} ${{ min: 'د', h: 'س', d: 'ي' }[m[2]]}`;
  }

  const MK = { exists: ['Exists', 'موجود'], proposed: ['Proposed', 'مقترح'], engineering: ['Needs engineering', 'يحتاج تطويرًا'] };
  function mark(key) { const c = cap(key); return `<span class="mk ${c.level}" title="${esc(c.note)}">${A(...MK[c.level])}</span>`; }
  // A control button. Unsupported (needs engineering) controls are always disabled.
  function btn(label, act, o = {}) {
    const c = o.cap ? cap(o.cap) : null;
    const dis = o.disabled || (c && c.level === 'engineering');
    const title = o.title || (c && c.level === 'engineering' ? c.note : '');
    return `<button type="button" class="btn ${o.cls || 'sm'}" data-act="${esc(act)}" ${dis ? 'disabled' : ''} ${title ? `title="${esc(title)}"` : ''}>${o.icon ? ic(o.icon) : ''}${label}</button>${o.cap ? mark(o.cap) : ''}`;
  }
  const P = {
    work: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z', agents: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
    run: 'M4 5h16v14H4zM8 10l3 2-3 2M13 14h3', bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20h4', verify: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5',
    know: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', gear: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2L10 4 7 5l.3 2L6 8.2 4 8 3 11l2 1-2 1 1 3 2-.2 1.2 1.2L7 20l3 1 1-2h2l1 2 3-1-.3-2 1.3-1.3 2 .3 1-3z',
    plus: 'M12 5v14M5 12h14', play: 'M7 5l12 7-12 7z', stop: 'M6 6h12v12H6z', redo: 'M20 11a8 8 0 10-2.3 5.7M20 4v7h-7', open: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
    menu: 'M4 7h16M4 12h16M4 17h16', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', x: 'M6 6l12 12M18 6L6 18', more: 'M5 12h.01M12 12h.01M19 12h.01',
    send: 'M4 12l16-8-6 16-2-7z', refresh: 'M20 11a8 8 0 10-2.3 5.7M20 4v7h-7', pause: 'M8 5v14M16 5v14', expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
  };
  const ic = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
  const nic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;
  const item = (id) => D.items.find((i) => i.id === id);
  const stIdx = (k) => STATIONS.findIndex((s) => s.k === k);
  const station = (k) => STATIONS[stIdx(k)] || STATIONS[0];
  const agentName = (id) => (id === 'codex' ? 'Codex' : id === 'claude' ? 'Claude Code' : '');
  const avt = (id) => (id ? `<span class="avt ${id}" title="${agentName(id)}">${id === 'codex' ? 'Cx' : 'Cl'}</span>` : '');
  // item state -> [tone, word]
  function itemSt(it) {
    const m = { working: ['work', STATE.working], you: ['you', STATE.you], fail: ['fail', STATE.fail], agent: ['idle', STATE.agent], held: ['off', STATE.held], new: ['off', STATE.new], done: ['ok', STATE.done], queued: ['info', STATE.queued], blocked: ['idle', STATE.blocked] };
    const [tone, w] = m[it.state] || ['idle', { en: it.state, ar: it.state }];
    return `<span class="st ${tone}"><i></i>${t(w)}</span>`;
  }
  function toast(msg) {
    const box = document.getElementById('toasts'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; box.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  /* ---------- pending (Needs you) ---------- */
  function pending() {
    const out = [];
    if (D.permission) { const p = D.permission; out.push({ tone: 'you', kind: A('Permission', 'إذن'), title: A(`Codex asks to run ${p.cmd}`, `يطلب Codex تشغيل ${p.cmd}`), sub: A(`${p.item} · auto-deny in ${p.left}`, `${p.item} · رفض تلقائي بعد ${p.left}`), act: 'goto:agents', label: A('Review request', 'راجع الطلب') }); }
    const crashed = D.sessions.find((s) => s.status === 'crashed');
    if (crashed) out.push({ tone: 'fail', kind: A('Session crashed', 'تعطلت جلسة'), title: t(crashed.now), sub: `${crashed.item} · ${A('queue Q-3 paused', 'الطابور Q-3 متوقف')}`, act: 'goto:agents', label: A('Open session', 'افتح الجلسة') });
    const limited = D.sessions.find((s) => s.stopReason === 'usage_limit');
    if (limited) out.push({ tone: 'you', kind: A('Agent stopped', 'توقف الوكيل'), title: t(limited.now), sub: `${limited.item} · ${A('queue Q-3 paused', 'الطابور Q-3 متوقف')}`, act: 'goto:agents', label: A('See session', 'اعرض الجلسة') });
    for (const it of D.items.filter((i) => i.state === 'you' && i.gate)) out.push({ tone: 'you', kind: A('Review gate', 'بوابة مراجعة'), title: A(`${t(it.gate)}: ${t(it.title)}`, `${t(it.gate)}: ${t(it.title)}`), sub: `${it.id} · ${A('only you can approve', 'الموافقة قرارك أنت فقط')}`, act: `item:${it.id}`, label: A('Review', 'راجع') });
    for (const it of D.items.filter((i) => i.state === 'fail')) if (it.verify) out.push({ tone: 'fail', kind: A('Check failed', 'فشل التحقق'), title: `${it.verify.id} · ${t(it.title)}`, sub: `${it.id} · ${it.verify.cmd}`, act: `item:${it.id}`, label: A('Open', 'افتح') });
    const tr = D.services.filter((s) => s.trust === 'changed' || s.state === 'approval');
    for (const s of tr) out.push({ tone: 'you', kind: A('Trust a command', 'ثقة بأمر'), title: A(`${s.name}: the command changed`, `${s.name}: تغيّر الأمر`), sub: s.cmd, act: 'goto:runtime', label: A('Review', 'راجع') });
    const failedSvc = D.services.filter((s) => s.state === 'failed');
    for (const s of failedSvc) out.push({ tone: 'fail', kind: A('Service failed', 'خدمة فشلت'), title: A(`${s.name} exited (code ${s.exit})`, `${s.name} انتهت (الرمز ${s.exit})`), sub: A('Port 5173 is already in use', 'المنفذ 5173 مستخدم بالفعل'), act: 'goto:runtime', label: A('Open runtime', 'افتح التشغيل') });
    const blocked = D.services.filter((s) => s.state === 'stopped' && s.shared);
    for (const s of blocked) out.push({ tone: 'you', kind: A('Service stopped', 'خدمة متوقفة'), title: A(`${s.name} is stopped; API and Web wait for it`, `${s.name} متوقفة؛ API وWeb بانتظارها`), sub: s.cmd, act: 'goto:runtime', label: A('Open runtime', 'افتح التشغيل') });
    return out;
  }

  /* ---------- shell ---------- */
  function sidebar(cur) {
    const n = pending().length;
    const running = D.sessions.filter((s) => s.status === 'working').length;
    const svcBad = D.services.filter((s) => ['failed', 'blocked', 'approval'].includes(s.state)).length;
    const link = (id, icon, label, badge = '', dot = false) => `<li><button type="button" class="nv" data-nav="${id}" ${cur === id ? 'aria-current="page"' : ''} title="${esc(label)}">${nic(icon)}<span class="l">${label}</span>${badge}${dot ? '<span class="dotn"></span>' : ''}</button></li>`;
    const sup = (id, icon, label, badge = '', dot = false) => `<li><button type="button" class="nv" data-sup="${id}" title="${esc(label)}">${nic(icon)}<span class="l">${label}</span>${badge}${dot ? '<span class="dotn"></span>' : ''}</button></li>`;
    const open = D.items.filter((i) => !['done'].includes(i.state)).length;
    return `<aside class="side" aria-label="${A('Main navigation', 'التنقل الرئيسي')}">
      <div class="brand">${logo()}<span>YallaFlow</span><span class="ver">1.6</span></div>
      ${projCard()}
      <nav class="nav">
        <div><ul>
          ${link('workspace', 'work', A('Workspace', 'مساحة العمل'), open ? `<span class="n">${open}</span>` : '')}
          ${link('agents', 'agents', A('Agent Control Center', 'مركز الوكلاء'), running ? `<span class="n work">● ${running}</span>` : '')}
          ${link('runtime', 'run', A('Runtime & Services', 'التشغيل والخدمات'), svcBad ? `<span class="n fail">${svcBad}</span>` : D.services.length ? `<span class="n">${D.services.filter((s) => s.state === 'running').length}/${D.services.length}</span>` : '', svcBad > 0)}
        </ul></div>
        <div class="grpsep"></div>
        <div><h6>${A('Supporting', 'مساندة')}</h6><ul>
          ${sup('pending', 'bell', A('Pending actions', 'بانتظارك'), n ? `<span class="n you">◆ ${n}</span>` : '', n > 0)}
          ${sup('verification', 'verify', A('Verification', 'التحقق'))}
          ${sup('knowledge', 'know', A('Project knowledge', 'معرفة المشروع'), D.project.memory.care ? `<span class="n">${D.project.memory.care}</span>` : '')}
          ${sup('analytics', 'chart', A('Analytics', 'التحليلات'))}
          ${sup('settings', 'gear', A('Settings', 'الإعدادات'))}
        </ul></div>
      </nav>
      <div class="side-foot"><i></i><span>${A('Live · local console', 'مباشر · كونسول محلي')}</span></div>
    </aside>`;
  }
  const logo = () => `<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" ${ctx.lang === 'ar' ? '' : 'transform="matrix(-1 0 0 1 64 0)"'}><path d="M28.5 15.5 12.5 32 28.5 48.5" stroke="#0fae9d"/><path d="M50.5 15.5 34.5 32 50.5 48.5" stroke="#5961e8"/></g></svg>`;
  function projCard() {
    return `<button type="button" class="proj" data-act="${A('switch project', 'تبديل المشروع')}" aria-label="${A('Project', 'المشروع')}: ${esc(D.project.name)}"><span class="av">N<i></i></span><span class="pt"><b>${esc(D.project.name)}</b><small>${mono(D.project.branch)}<span>·</span><span>${A(`${D.items.filter((i) => i.state !== 'done').length} open`, `${D.items.filter((i) => i.state !== 'done').length} مفتوحة`)}</span></small></span><span class="chev">▾</span></button>`;
  }
  function phoneTabs(cur) {
    const n = pending().length;
    const b = (id, icon, label, extra = '') => `<button type="button" ${id.startsWith('sup:') ? `data-sup="${id.slice(4)}"` : `data-nav="${id}"`} ${cur === id ? 'aria-current="page"' : ''}>${nic(icon)}<span>${label}</span>${extra}</button>`;
    return `<nav class="btabs" aria-label="${A('Navigation', 'التنقل')}">${b('workspace', 'work', A('Workspace', 'مساحة العمل'))}${b('agents', 'agents', A('Agents', 'الوكلاء'))}${b('runtime', 'run', A('Runtime', 'التشغيل'))}${b('sup:pending', 'bell', A('Pending', 'بانتظارك'), n ? `<span class="b">${n}</span>` : '')}${b('sup:more', 'menu', A('More', 'المزيد'))}</nav>`;
  }
  function mtop() { return `<div class="mtop">${projCard()}<button class="btn sm ghost" data-act="search" aria-label="${A('Search', 'بحث')}">${ic('search')}</button></div>`; }
  function head(crumb, title, sub, actions = '') {
    return `<div class="phead"><div class="ph-l"><nav class="crumb" aria-label="${A('Breadcrumb', 'مسار التنقل')}">${crumb}</nav><h1 id="page-h">${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div><div class="ph-a">${actions}</div></div>`;
  }

  /* ---------- Workspace (the existing flow page, refined) ---------- */
  function nextBar() {
    const list = pending();
    if (!D.items.length) return `<div class="next calm"><span class="nx-k">${A('Next', 'التالي')}</span><div class="nx-t"><b>${A('Create the first work item', 'أنشئ أول مهمة')}</b><span>${A('Describe a change, a bug or a question. Your agent classifies it and takes it through the stations.', 'صِف تعديلًا أو مشكلة أو سؤالًا. يصنّفه وكيلك ويمر به على المحطات.')}</span></div>${btn(A('New work item', 'مهمة جديدة'), 'create a work item', { cls: 'pri', icon: 'plus', cap: 'item.actions' })}</div>`;
    if (!list.length) return `<div class="next calm"><span class="nx-k">${A('Next', 'التالي')}</span><div class="nx-t"><b>${A('Nothing needs you right now', 'لا شيء بانتظارك الآن')}</b><span>${A('Codex is working on PF-0042. You will be asked when a decision is needed.', 'يعمل Codex على PF-0042. ستُسأل عندما يلزم قرار.')}</span></div></div>`;
    const f = list[0];
    return `<div class="next ${f.tone === 'fail' ? 'fail' : ''}" role="region" aria-label="${A('Next action', 'الإجراء التالي')}"><span class="nx-k">${A('Next action', 'الإجراء التالي')} · ${f.kind}${mark('nav.pending')}</span><div class="nx-t"><b>${esc(f.title)}</b><span>${esc(f.sub)}</span></div><button class="btn pri" data-go="${esc(f.act)}">${f.label}</button>${list.length > 1 ? `<button class="nx-more" data-sup="pending">${A(`+${list.length - 1} more waiting`, `+${list.length - 1} أخرى بانتظارك`)}</button>` : ''}</div>`;
  }
  function summary() {
    const running = D.sessions.filter((s) => s.status === 'working').length;
    const up = D.services.filter((s) => s.state === 'running').length;
    const lv = D.verification[0];
    const cell = (attr, k, v, tone = '') => `<button type="button" ${attr}><span class="sv"><span class="k">${k}</span><span class="v">${v}</span></span></button>`;
    return `<div class="sum" role="group" aria-label="${A('Project status', 'حالة المشروع')}">
      ${cell('data-nav="agents"', A('Agents', 'الوكلاء'), running ? `<span class="st work"><i></i>${A(`${running} working`, `${running} يعمل`)}</span>` : D.sessions.some((s) => s.status === 'crashed') ? `<span class="st fail"><i></i>${A('1 crashed', '1 متعطلة')}</span>` : `<span class="st off"><i></i>${A('None working', 'لا أحد يعمل')}</span>`)}
      ${cell('data-nav="runtime"', A('Runtime', 'التشغيل'), D.services.length ? `<span class="st ${up === D.services.filter((s) => s.state !== 'outside').length ? 'ok' : D.services.some((s) => s.state === 'failed') ? 'fail' : 'you'}"><i></i>${A(`${up} of ${D.services.length} up`, `${up} من ${D.services.length} تعمل`)}</span>` : `<span class="st off"><i></i>${A('No services yet', 'لا خدمات بعد')}</span>`)}
      ${cell('data-sup="verification"', A('Last check', 'آخر تحقق'), lv ? `<span class="st ${lv.ok ? 'ok' : 'fail'}"><i></i>${mono(lv.id)} ${lv.ok ? A('passed', 'نجح') : A('failed', 'فشل')} · ${tm(lv.at)}</span>` : `<span class="muted">${A('None yet', 'لا يوجد بعد')}</span>`)}
      ${cell('data-sup="knowledge"', A('Project knowledge', 'معرفة المشروع'), `${D.project.memory.current} ${A('facts', 'حقيقة')}${D.project.memory.care ? ` · <span class="st you"><i></i>${A(`${D.project.memory.care} need care`, `${D.project.memory.care} تحتاج مراجعة`)}</span>` : ''}`)}
    </div>`;
  }
  function visible() {
    return D.items.filter((it) => (ui.filter === 'all' || it.state === ui.filter || (ui.filter === 'working' && it.state === 'working')) && (ui.type === 'all' || it.type === ui.type) && (!ui.q || (t(it.title) + it.id).toLowerCase().includes(ui.q.toLowerCase())));
  }
  function card(it) {
    const s = station(it.station);
    const v = it.verify ? `<span class="tag ${it.verify.ok ? 'ok' : 'fail'}">${it.verify.ok ? '✓' : '✕'} ${mono(it.verify.id)}</span>` : '';
    const now = it.state === 'working' && it.step ? `<div class="now">${avt(it.agent)}<span>${esc(t(it.step))}</span></div>` : '';
    const tone = it.state === 'fail' ? 'fail' : it.state === 'you' ? 'you' : it.state === 'done' ? 'ok' : '';
    if (it.state === 'done') return `<div class="card done" role="button" tabindex="0" data-open="${it.id}"><div class="c1">${mono(it.id)}${it.verify ? `<span class="tag ok" style="margin-inline-start:auto">✓ ${mono(it.verify.id)}</span>` : ''}</div><div class="tt one">${esc(t(it.title))}</div></div>`;
    return `<div class="card state-${it.state}" role="button" tabindex="0" data-open="${it.id}" aria-label="${it.id} ${esc(t(it.title))}">
      <div class="c1">${mono(it.id)}<span>·</span><span>${t(TYPE[it.type])}</span>${expert() ? `<span>·</span><span>${esc(it.scope)}</span>` : ''}<button class="btn xs ghost more" data-menu="${it.id}" aria-label="${A('Actions', 'إجراءات')}" aria-haspopup="menu">${ic('more')}</button></div>
      <div class="tt">${esc(t(it.title))}</div>
      ${now}
      <div class="c3">${it.agent && it.state !== 'working' ? avt(it.agent) : ''}${itemSt(it)}${v}<span class="faint" style="margin-inline-start:auto;font-size:11.5px">${tm(it.updated)}</span></div>
      ${it.state !== 'new' && it.state !== 'queued' ? `<div class="bar ${tone}"><i style="width:${it.pct}%"></i></div>` : ''}
      ${ui.menu === it.id ? cardMenu(it) : ''}
    </div>`;
  }
  function cardMenu(it) {
    const b = (label, act, o = {}) => `<button type="button" data-act="${esc(act)}" ${o.dis ? 'disabled' : ''} role="menuitem">${label}${o.cap ? mark(o.cap) : ''}</button>`;
    return `<div class="menu" role="menu">
      ${b(A('Quick look', 'نظرة سريعة'), `drawer:${it.id}`, { cap: 'item.drawer' })}
      ${b(A('Open full page', 'افتح الصفحة كاملة'), `page:${it.id}`)}
      <hr>
      ${it.state === 'working' ? b(A('Open the agent session', 'افتح جلسة الوكيل'), 'goto:agents', { cap: 'session.steer' }) : ''}
      ${it.state === 'agent' ? b(A('Continue (send “go on”)', 'تابع (أرسل «تابع»)'), 'continue', { cap: 'session.continue' }) : ''}
      ${b(A('Put on hold…', 'أوقفها مؤقتًا…'), 'hold', { cap: 'item.actions' })}
      ${b(A('Assign an agent…', 'اختر وكيلًا…'), 'assign', { dis: true, cap: 'item.assign' })}
      ${b(A('Close without delivery…', 'أغلقها دون تسليم…'), 'close', { cap: 'item.actions' })}
    </div>`;
  }
  function board() {
    const list = visible();
    const cols = STATIONS.map((s) => ({ s, items: list.filter((i) => i.station === s.k) }));
    const tpl = cols.map((c) => (!c.items.length ? (expert() ? '84px' : '100px') : c.s.k === 'done' ? 'minmax(140px, .8fr)' : 'minmax(150px, 1fr)')).join(' ');
    return `<div class="board-wrap"><div class="board" style="grid-template-columns:${tpl}">${cols.map(({ s, items }) => `<section class="col ${items.length ? '' : 'empty'}" style="--hue:${s.hue}" aria-label="${esc(t(s.name))}">
      <div class="col-h"><div><b>${t(s.name)}</b><small>${t(s.gives)}</small></div><span class="c">${items.length}</span></div>
      ${items.length ? `<div class="col-b">${items.map(card).join('')}</div>` : ''}
    </section>`).join('')}</div></div>`;
  }
  function listView() {
    const list = visible();
    if (!list.length) return `<div class="pane"><div class="empty-s"><b>${A('No matching work', 'لا توجد مهام مطابقة')}</b></div></div>`;
    return `<div class="pane"><table class="tbl"><thead><tr><th>${A('Item', 'المهمة')}</th><th>${A('Station', 'المحطة')}</th><th>${A('State', 'الحالة')}</th><th class="hide-s">${A('Agent', 'الوكيل')}</th><th class="hide-s">${A('Check', 'التحقق')}</th><th class="hide-s x-only">${A('Updated', 'آخر نشاط')}</th><th></th></tr></thead><tbody>
      ${list.map((it) => `<tr data-open="${it.id}" style="cursor:pointer"><td><div style="display:flex;gap:8px;align-items:baseline">${mono(it.id)}<b style="font-weight:600">${esc(t(it.title))}</b></div></td><td><span class="tag" style="box-shadow:inset 3px 0 0 ${station(it.station).hue}">${t(station(it.station).name)}</span></td><td>${itemSt(it)}</td><td class="hide-s">${it.agent ? `${avt(it.agent)} <span class="muted">${agentName(it.agent)}</span>` : '<span class="faint">—</span>'}</td><td class="hide-s">${it.verify ? `<span class="tag ${it.verify.ok ? 'ok' : 'fail'}">${it.verify.ok ? '✓' : '✕'} ${mono(it.verify.id)}</span>` : '<span class="faint">—</span>'}</td><td class="hide-s x-only muted">${tm(it.updated)}</td><td class="act"><button class="btn xs ghost" data-act="drawer:${it.id}">${A('Quick look', 'نظرة سريعة')}</button></td></tr>`).join('')}
    </tbody></table></div>`;
  }
  function viewWorkspace() {
    const open = D.items.filter((i) => i.state !== 'done').length;
    const f = (k, label) => `<button type="button" class="chip" data-filter="${k}" aria-pressed="${ui.filter === k}">${label}</button>`;
    const counts = (k) => D.items.filter((i) => i.state === k).length;
    let body = '';
    if (!D.items.length) {
      body = `<div class="first">
        <div><span class="n">1</span><b>${A('Create a work item', 'أنشئ مهمة')}</b><p>${A('Each request enters at New, then moves through Understand, Decide, Change, Verify and Remember.', 'كل طلب يدخل من «جديد» ثم يمر على افهم وقرّر ونفّذ وتحقّق وتذكّر.')}</p>${btn(A('New work item', 'مهمة جديدة'), 'create a work item', { icon: 'plus' })}</div>
        <div><span class="n">2</span><b>${A('Connect an agent', 'اربط وكيلًا')}</b><p>${A('Codex is ready on this machine. Claude Code is installed but not connected to this project.', 'Codex جاهز على هذا الجهاز. Claude Code مثبّت لكنه غير مربوط بهذا المشروع.')}</p><button class="btn sm" data-nav="agents">${A('Open Agent Control Center', 'افتح مركز الوكلاء')}</button></div>
        <div><span class="n">3</span><b>${A('Set up how the project runs', 'جهّز تشغيل المشروع')}</b><p>${A(`YallaFlow found ${D.discovered.length} services it can run for you. Nothing starts until you trust it.`, `وجد YallaFlow ${D.discovered.length} خدمات يمكنه تشغيلها. لا شيء يبدأ قبل أن تثق به.`)}</p><button class="btn sm" data-nav="runtime">${A('Review services', 'راجع الخدمات')}</button></div>
      </div>`;
    }
    return head(`<span>${esc(D.project.name)}</span>`, A('Workspace', 'مساحة العمل'),
      `${A('Existing codebase', 'مشروع قائم')} · ${mono(D.project.branch)} · ${A(`${open} open`, `${open} مفتوحة`)}${expert() ? ` · <span class="muted">${esc(D.project.stack)}</span>` : ''}`,
      `<button class="btn sm ghost x-only" data-act="search">${ic('search')}${A('Search', 'بحث')} <kbd>Ctrl K</kbd></button>${btn(A('New work item', 'مهمة جديدة'), 'create a work item', { cls: 'pri', icon: 'plus' })}`)
      + nextBar() + (D.items.length ? summary() : '') + body
      + `<div class="tools"><div class="seg" role="group" aria-label="${A('View', 'طريقة العرض')}"><button data-view="board" aria-pressed="${ui.wsView === 'board'}">${A('Board', 'اللوحة')}</button><button data-view="list" aria-pressed="${ui.wsView === 'list'}">${A('List', 'القائمة')}</button></div>
        <input class="inp" type="search" data-q value="${esc(ui.q)}" placeholder="${A('Search by title or ID…', 'ابحث بالعنوان أو الرقم…')}" aria-label="${A('Search', 'بحث')}">
        <div class="chips">${f('all', A('All', 'الكل'))}${f('you', `◆ ${t(STATE.you)} ${counts('you') ? counts('you') : ''}`)}${f('fail', `✕ ${t(STATE.fail)} ${counts('fail') ? counts('fail') : ''}`)}${f('working', `● ${t(STATE.working)}`)}${f('agent', t(STATE.agent))}</div>
        <span class="grow"></span>
        <select class="inp x-only" data-type aria-label="${A('Type', 'النوع')}" style="width:auto"><option value="all">${A('All types', 'كل الأنواع')}</option>${Object.keys(TYPE).map((k) => `<option value="${k}" ${ui.type === k ? 'selected' : ''}>${t(TYPE[k])}</option>`).join('')}</select>
        <span class="faint x-only" style="font-size:12px">${A('j / k to move · Enter to open', 'j / k للتنقل · Enter للفتح')}</span>
      </div>`
      + `<p class="hint g">${A('Empty stations fold to a narrow strip so the board shows the work, not blank columns. Click a card for a quick look; ⋯ opens its actions.', 'المحطات الفارغة تُطوى إلى شريط ضيق لتظهر المهام لا الأعمدة الفارغة. انقر بطاقة لنظرة سريعة؛ ⋯ يفتح إجراءاتها.')}</p>`
      + (ui.wsView === 'board' ? board() : listView());
  }

  /* ---------- Agent Control Center ---------- */
  function sessionRows() {
    const rows = [];
    for (const s of D.sessions) {
      const grp = s.status === 'needs-you' || s.status === 'crashed' || (s.agent === 'claude' && item(s.item)?.state === 'you') ? 'you' : s.status === 'working' ? 'run' : 'idle';
      rows.push({ ...s, grp });
    }
    if (D.queue) for (const [i, q] of D.queue.tasks.entries()) if (q.state === 'queued') rows.push({ id: `q-${q.item}`, agent: D.queue.provider, item: q.item, status: 'queued', grp: 'queued', where: { en: 'Main checkout', ar: 'النسخة الرئيسية' }, branch: 'main', now: { en: `Position ${i + 1} of ${D.queue.tasks.length} in queue ${D.queue.id}`, ar: `الترتيب ${i + 1} من ${D.queue.tasks.length} في الطابور ${D.queue.id}` }, since: '' });
    return rows;
  }
  function sStatus(s) {
    const m = { working: ['work', A('Working', 'يعمل')], 'needs-you': ['you', A('Needs you', 'بانتظارك')], crashed: ['fail', A('Crashed', 'متعطلة')], idle: ['idle', s.stopReason ? A('Stopped · usage limit', 'متوقفة · حد الاستخدام') : A('Idle', 'خاملة')], connected: ['ok', A('Connected', 'متصلة')], queued: ['info', A('Queued', 'في الطابور')] };
    const [tone, w] = m[s.status] || ['idle', s.status];
    if (s.agent === 'claude' && item(s.item)?.state === 'you') return `<span class="st you"><i></i>${A('Waiting for your review', 'بانتظار مراجعتك')}</span>`;
    return `<span class="st ${tone}"><i></i>${w}</span>`;
  }
  function srow(s) {
    const it = item(s.item);
    const nowTone = s.status === 'working' ? 'work' : s.status === 'crashed' ? 'fail' : s.grp === 'you' ? 'you' : '';
    return `<button type="button" class="srow" role="option" data-session="${s.id}" aria-selected="${ui.session === s.id}">
      <div class="r1">${avt(s.agent)}<b>${it ? `${mono(it.id)} ${esc(t(it.title))}` : A('Project chat', 'محادثة المشروع')}</b><span class="since">${tm(s.since)}</span></div>
      <div class="r2">${sStatus(s)}${it ? `<span>${t(station(it.station).name)}</span>` : ''}<span>${mono(s.branch)}</span><span>${esc(t(s.where))}</span></div>
      <div class="r3 ${nowTone}">${esc(t(s.now))}</div>
    </button>`;
  }
  function machineStrip() {
    const inst = D.agents.map((a) => `<div class="arow">${avt(a.id)}<div class="an"><b>${a.name} <span class="tag ${a.id === 'codex' ? 'ok' : 'info'}">${t(a.support)}</span></b><small>${expert() ? mono(a.version) + ' · ' : ''}${esc(t(a.account))}</small></div><div class="aa"><span class="st ok"><i></i>${A('Installed', 'مثبّت')}</span>${mark('agent.detect')}${expert() && a.id === 'codex' ? btn(A('Verify', 'تحقّق'), 'verify Codex', { cls: 'xs', cap: 'agent.install' }) : ''}</div></div>`).join('');
    const con = D.agents.map((a) => {
      const p = a.project;
      let st;
      if (!p.enabled) st = `<span class="st off"><i></i>${A('Not connected', 'غير مربوط')}</span>`;
      else if (a.id === 'claude') st = p.channel === 'connected' ? `<span class="st ok"><i></i>${A('Channel connected', 'القناة متصلة')}</span>` : p.channel === 'terminal' ? `<span class="st you"><i></i>${A('Terminal mode (copy and paste)', 'وضع نافذة الأوامر (نسخ ولصق)')}</span>` : `<span class="st off"><i></i>${A('Off', 'متوقف')}</span>`;
      else st = `<span class="st ok"><i></i>${A('Ready', 'جاهز')}</span>`;
      const sub = p.enabled ? `${mono(p.file)} · ${esc(t(p.block))}${a.id === 'codex' ? ` · ${esc(t(p.modeLabel))}` : ''}` : A('Connect to write its bootstrap block and open its session', 'اربطه لكتابة كتلة الإعداد وفتح جلسته');
      const action = !p.enabled ? btn(A('Connect', 'اربط'), `connect ${a.name}`, { cls: 'xs', cap: 'agent.connect' }) : a.id === 'claude' && p.channel === 'terminal' ? btn(A('Reconnect', 'أعد الربط'), 'reconnect Claude', { cls: 'xs', cap: 'agent.connect' }) : a.id === 'codex' ? btn(A('Start session', 'ابدأ جلسة'), 'start a Codex session', { cls: 'xs', cap: 'session.start' }) : '';
      return `<div class="arow">${avt(a.id)}<div class="an"><b>${a.name}</b><small>${sub}</small></div><div class="aa">${st}${action}</div></div>`;
    }).join('');
    return `<div class="machine"><section class="pane"><div class="pane-h"><h2>${A('Installed on this machine', 'مثبّت على هذا الجهاز')}</h2><span class="grow"></span><span class="hint g" style="font-size:11.5px">${A('Detected on PATH, with sign-in', 'مكتشف في PATH مع تسجيل الدخول')}</span></div>${inst}</section>
      <section class="pane"><div class="pane-h"><h2>${A('Connected to this project', 'مربوط بهذا المشروع')}</h2><span class="grow"></span><span class="hint g" style="font-size:11.5px">${A('One session per checkout today', 'جلسة واحدة لكل نسخة حاليًا')}</span>${mark('session.multi')}</div>${con}</section></div>`;
  }
  function logView(s) {
    const lines = s.activity || [];
    const out = []; let tools = [];
    const flush = () => {
      if (!tools.length) return;
      if (tools.length > 2 && !ui.expandLog) {
        out.push(`<div class="le grp"><span class="tm">${tools[0].t}</span><span class="k">⋯</span><span><button data-act="expandlog">${A(`${tools.length - 1} tool steps`, `${tools.length - 1} خطوات أدوات`)}</button></span></div>`);
        const l = tools[tools.length - 1]; out.push(`<div class="le"><span class="tm">${l.t}</span><span class="k">›</span><span>${esc(t(l.text))}</span></div>`);
      } else tools.forEach((l) => out.push(`<div class="le"><span class="tm">${l.t}</span><span class="k">${l.k === 'perm' ? '✓' : '›'}</span><span>${esc(t(l.text))}</span></div>`));
      tools = [];
    };
    for (const l of lines) {
      if (l.k === 'turn' || l.k === 'gate') { flush(); out.push(`<div class="le turn"><span class="tm">${l.t}</span><span class="k">${l.k === 'gate' ? '◆' : '▸'}</span><span>${esc(t(l.text))}</span></div>`); }
      else tools.push(l);
    }
    flush();
    if (s.status === 'crashed') out.push(`<div class="le turn" style="color:var(--fail)"><span class="tm">12:53</span><span class="k">✕</span><span>${esc(t(s.now))}</span></div>`);
    if (s.stopReason) out.push(`<div class="le turn"><span class="tm">12:52</span><span class="k">■</span><span>${A('Session stopped: usage limit', 'توقفت الجلسة: حد الاستخدام')}</span></div>`);
    return `<div class="log">${out.join('')}</div>`;
  }
  function permCard(p, compact = false) {
    return `<div class="perm" role="region" aria-label="${A('Permission request', 'طلب إذن')}">
      <div class="ph">${avt(p.agent)}<b>${A('Codex asks to run a command', 'يطلب Codex تشغيل أمر')}</b><span class="muted">${mono(p.item)} · ${esc(t(p.why))}</span><span class="left" title="${A('Unanswered requests are denied automatically', 'الطلبات بلا رد تُرفض تلقائيًا')}">${A('auto-deny in', 'رفض تلقائي بعد')} ${mono(p.left)}</span></div>
      <div class="cmd">${esc(p.cmd)}</div>
      ${compact ? '' : `<div class="muted" style="font-size:12px">${A('Folder', 'المجلد')}: ${mono(p.cwd)}</div>`}
      <div class="pa">${btn(A('Allow once', 'اسمح مرة واحدة'), 'allow once', { cls: 'sm pri', cap: 'perm.decide' })}${btn(A('Allow for this session', 'اسمح طوال هذه الجلسة'), 'allow for session')}${btn(A('Deny', 'ارفض'), 'deny', { cls: 'sm warn' })}${expert() ? btn(A('Make a rule…', 'أنشئ قاعدة…'), 'make a rule', { cls: 'sm ghost', cap: 'perm.rules' }) : ''}</div>
    </div>`;
  }
  function sessionDetail(s) {
    if (!s) return `<div class="sdet"><div class="empty-s" style="margin:auto"><b>${A('No agent sessions yet', 'لا جلسات وكلاء بعد')}</b>${A('Start a Codex session on a work item, or connect Claude Code and open it in your terminal.', 'ابدأ جلسة Codex على مهمة، أو اربط Claude Code وافتحه في نافذة الأوامر.')}<div style="margin-top:10px;display:flex;gap:6px;justify-content:center">${btn(A('Start a Codex session', 'ابدأ جلسة Codex'), 'start a Codex session', { cls: 'sm pri', cap: 'session.start' })}${btn(A('Connect Claude Code', 'اربط Claude Code'), 'connect Claude Code', { cap: 'agent.connect' })}</div></div></div>`;
    const it = item(s.item);
    if (s.status === 'queued') {
      return `<div class="sdet"><div class="sd-h"><div class="t1">${avt(s.agent)}<h2>${mono(it.id)} ${esc(t(it.title))}</h2>${sStatus(s)}</div><div class="facts"><span>${A('Queue', 'الطابور')} <b>${mono(D.queue.id)}</b></span><span>${A('Agent', 'الوكيل')} <b>${agentName(s.agent)}</b></span><span>${A('Branch', 'الفرع')} <b>${mono(s.branch)}</b></span></div></div>
        <div class="sd-b"><p class="hint">${esc(t(s.now))}. ${A('It starts in the same session when the item before it is done.', 'تبدأ في الجلسة نفسها عندما تنتهي المهمة التي قبلها.')}</p></div>
        <div class="sd-ctl">${btn('↑', 'move up', { cls: 'sm', cap: 'queue.run' })}${btn('↓', 'move down', { cls: 'sm' })}${btn(A('Skip', 'تخطَّ'), 'skip')}${btn(A('Open item', 'افتح المهمة'), `drawer:${it.id}`, { cls: 'sm ghost' })}</div></div>`;
    }
    const isCodex = s.agent === 'codex';
    const p = D.permission && D.permission.item === s.item ? D.permission : null;
    const nowTone = s.status === 'working' ? '' : s.status === 'crashed' ? 'fail' : s.status === 'needs-you' || (it && it.state === 'you') ? 'you' : 'idle';
    return `<div class="sdet">
      <div class="sd-h"><div class="t1">${avt(s.agent)}<h2>${it ? `${mono(it.id)} ${esc(t(it.title))}` : A('Project chat', 'محادثة المشروع')}</h2>${sStatus(s)}</div>
        <div class="facts"><span>${A('Agent', 'الوكيل')} <b>${agentName(s.agent)}</b></span>${it ? `<span>${A('Station', 'المحطة')} <b>${t(station(it.station).name)}</b></span>` : ''}<span>${A('Branch', 'الفرع')} <b>${mono(s.branch)}</b></span><span>${A('Worktree', 'نسخة العمل')} <b>${esc(t(s.where))}</b></span>${s.mode ? `<span>${A('Mode', 'الوضع')} <b>${mono(s.mode)}</b></span>` : ''}${D.queue && D.queue.tasks.some((q) => q.item === s.item) ? `<span>${A('Run', 'التشغيل')} <b>${A('queue', 'طابور')} ${mono(D.queue.id)} · 1/${D.queue.tasks.length}</b></span>` : ''}<span>${A('Since', 'منذ')} <b>${tm(s.since)}</b></span></div></div>
      <div class="sd-b">
        ${p ? permCard(p) : ''}
        <div class="nowline ${nowTone}">${s.status === 'working' ? '<span class="st work"><i></i></span>' : ''}<span>${esc(t(s.now))}</span>${mark('session.stale')}</div>
        ${s.stopReason ? `<p class="hint">${A('Codex reported its usage limit. The queue paused after this task; nothing was lost. Resume the session when the limit resets, or switch the rest of the queue to Claude Code.', 'أبلغ Codex عن حد الاستخدام. توقف الطابور بعد هذه المهمة ولم يضِع شيء. استأنف الجلسة عندما يتجدد الحد، أو انقل باقي الطابور إلى Claude Code.')}</p>` : ''}
        ${s.status === 'crashed' ? `<p class="hint">${A('The agent process exited. Changes already on disk stay. Resume continues the same conversation.', 'انتهت عملية الوكيل. التغييرات المحفوظة تبقى كما هي. الاستئناف يكمل المحادثة نفسها.')}</p>` : ''}
        <div><p class="sec-t">${A('Activity', 'النشاط')}${mark('session.steer')}</p>${logView(s)}</div>
        ${s.rules && s.rules.length ? `<div><p class="sec-t">${A('Session rules', 'قواعد الجلسة')} <span class="faint" style="font-weight:400">${A('· this session only, not saved', '· لهذه الجلسة فقط، لا تُحفظ')}</span>${mark('perm.rules')}</p><div class="rules">${s.rules.map((r) => `<div class="rule"><span class="tag ${r.kind === 'run-to-finish' ? 'work' : ''}">${esc(r.kind)}</span><span class="grow">${esc(t(r.text))}</span>${btn(A('Stop', 'أوقف'), `stop rule ${r.kind}`, { cls: 'xs' })}</div>`).join('')}</div></div>` : ''}
        ${!isCodex ? `<p class="hint">${A('Claude Code runs in your own terminal. The console can send it messages; stop and end happen there.', 'يعمل Claude Code في نافذة الأوامر لديك. الكونسول يرسل إليه الرسائل؛ الإيقاف والإنهاء يتمان هناك.')}</p>` : ''}
        <div class="steer"><input class="inp" placeholder="${A('Steer the agent: the message arrives after the current step…', 'وجّه الوكيل: تصل الرسالة بعد الخطوة الحالية…')}" aria-label="${A('Message to the agent', 'رسالة للوكيل')}" ${s.status === 'crashed' || s.stopReason ? 'disabled' : ''}>${btn(A('Send', 'أرسل'), 'send a message', { icon: 'send', disabled: s.status === 'crashed' || !!s.stopReason })}</div>
      </div>
      <div class="sd-ctl">
        ${isCodex && s.status === 'working' ? btn(A('Stop turn', 'أوقف الدور'), 'stop the turn', { icon: 'stop', cap: 'session.stop' }) : ''}
        ${isCodex && ['working', 'needs-you'].includes(s.status) ? btn(A('End session', 'أنهِ الجلسة'), 'end the session', { cls: 'sm warn' }) : ''}
        ${isCodex && (s.status === 'crashed' || s.stopReason) ? btn(A('Resume', 'استأنف'), 'resume the session', { cls: 'sm pri', icon: 'play', cap: 'session.resume' }) : ''}
        ${s.status === 'idle' && !s.stopReason ? btn(A('Continue', 'تابع'), 'continue', { cap: 'session.continue' }) : ''}
        ${it ? btn(A('Open item', 'افتح المهمة'), `drawer:${it.id}`, { cls: 'sm ghost' }) : ''}
        ${!isCodex ? btn(A('Copy launch command', 'انسخ أمر التشغيل'), 'copy the launch command', { cls: 'sm ghost' }) : ''}
        <span style="flex:1"></span>
        ${btn(A('New session for this agent', 'جلسة جديدة لهذا الوكيل'), 'new session', { cls: 'sm ghost', cap: 'session.multi' })}
      </div>
    </div>`;
  }
  function queuePane() {
    if (!D.queue) return `<section class="pane"><div class="pane-h"><h2>${A('Queue', 'الطابور')}</h2>${mark('queue.run')}</div><div class="empty-s"><b>${A('No queue', 'لا طابور')}</b>${A('Select several work items in the Workspace list to run them one after another.', 'اختر عدة مهام في قائمة مساحة العمل لتعمل واحدة بعد الأخرى.')}</div></section>`;
    const q = D.queue;
    const tst = (s) => ({ working: ['work', A('Working', 'يعمل')], queued: ['info', A('Queued', 'في الطابور')], 'needs-you': ['you', A('Needs you', 'بانتظارك')], interrupted: ['idle', A('Interrupted', 'توقفت')], failed: ['fail', A('Failed', 'فشلت')] }[s] || ['idle', s]);
    return `<section class="pane"><div class="pane-h"><h2>${A('Queue', 'الطابور')} ${mono(q.id)}</h2><span class="st ${q.state === 'running' ? 'work' : 'you'}"><i></i>${q.state === 'running' ? A('Running', 'يعمل') : A('Paused', 'متوقف')}</span><span class="muted" style="font-size:12px">· ${A('Codex · sequential', 'Codex · واحدة بعد الأخرى')}</span>${mark('queue.run')}<span class="grow"></span>
      ${q.state === 'running' ? btn(A('Pause after current', 'توقف بعد الحالية'), 'pause after current', { cls: 'xs', icon: 'pause' }) : btn(A('Continue queue', 'تابع الطابور'), 'continue the queue', { cls: 'xs pri', icon: 'play' })}
      ${btn(A('Cancel…', 'إلغاء…'), 'cancel the queue', { cls: 'xs' })}${expert() ? btn(A('Switch rest to Claude', 'انقل الباقي إلى Claude'), 'switch the rest to Claude Code', { cls: 'xs' }) : ''}</div>
      <table class="tbl qtbl"><tbody>${q.tasks.map((x, i) => { const it = item(x.item); const [tone, w] = tst(x.state); return `<tr><td class="pos">${i + 1}</td><td>${mono(it.id)} <span>${esc(t(it.title))}</span></td><td><span class="st ${tone}"><i></i>${w}</span>${x.attempt && expert() ? ` <span class="faint mono">#${x.attempt}</span>` : ''}</td><td class="act">${x.state === 'queued' ? `${btn('↑', 'move up', { cls: 'xs ghost', disabled: i === 1 })}${btn('↓', 'move down', { cls: 'xs ghost', disabled: i === q.tasks.length - 1 })}${btn(A('Skip', 'تخطَّ'), 'skip', { cls: 'xs ghost' })}` : ['failed', 'interrupted'].includes(x.state) ? `${btn(A('Retry', 'أعد المحاولة'), 'retry', { cls: 'xs' })}${btn(A('Resume', 'استأنف'), 'resume', { cls: 'xs' })}${btn(A('Skip', 'تخطَّ'), 'skip', { cls: 'xs ghost' })}` : ''}</td></tr>`; }).join('')}</tbody></table>
      <div class="pane-b" style="border-top:1px solid var(--line);display:flex;gap:10px;align-items:center;font-size:12.5px"><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" ${q.pauseAfterEach ? 'checked' : ''} data-act="toggle pause after each"> ${A('Pause after each task', 'توقف بعد كل مهمة')}</label><span class="grow" style="flex:1"></span>${btn(A('Run in parallel lanes', 'شغّل في مسارات متوازية'), 'parallel lanes', { cls: 'xs ghost', cap: 'queue.parallel' })}</div></section>`;
  }
  function worktreePane() {
    return `<section class="pane"><div class="pane-h"><h2>${A('Worktrees & lanes', 'نسخ العمل والمسارات')}</h2><span class="cnt">${D.worktrees.length}</span><span class="grow"></span>${mark('merge.auto')}</div>
      <table class="tbl"><thead><tr><th>${A('Where', 'المكان')}</th><th>${A('Branch', 'الفرع')}</th><th class="hide-s">${A('Changes', 'التغييرات')}</th><th></th></tr></thead><tbody>
      ${D.worktrees.map((w) => `<tr class="${w.disabled ? 'dis' : ''}"><td><div style="display:grid"><b style="font-weight:600">${esc(t(w.kind))}</b>${expert() ? `<small class="faint">${mono(w.path)}</small>` : ''}</div></td><td>${mono(w.branch)}</td><td class="hide-s">${w.disabled ? `<span class="tag you">${A('Off in this release', 'متوقف في هذا الإصدار')}</span>${mark('queue.parallel')}` : esc(t(w.note))}</td><td class="act">${w.disabled ? btn(A('Review & merge', 'راجع وادمج'), 'review and merge', { cls: 'xs', disabled: true, title: A('Lanes are off in this release', 'المسارات متوقفة في هذا الإصدار') }) : btn(A('Changed files', 'الملفات المتغيّرة'), 'show changed files', { cls: 'xs ghost' })}</td></tr>`).join('')}
      </tbody></table></section>`;
  }
  function viewAgents() {
    const rows = sessionRows();
    if (!ui.session || !rows.some((r) => r.id === ui.session)) ui.session = rows[0]?.id || null;
    const groups = [['you', A('Needs you', 'بانتظارك')], ['run', A('Running', 'تعمل')], ['queued', A('Queued', 'في الطابور')], ['idle', A('Idle and ended', 'خاملة ومنتهية')]];
    const sel = rows.find((r) => r.id === ui.session);
    const list = rows.length ? groups.map(([g, label]) => { const r = rows.filter((x) => x.grp === g); return r.length ? `<div class="sg ${g === 'you' ? 'you' : ''}">${label}<span class="c">${r.length}</span></div>${r.map(srow).join('')}` : ''; }).join('') : `<div class="empty-s"><b>${A('Nothing running', 'لا شيء يعمل')}</b>${A('Sessions appear here as soon as an agent starts.', 'تظهر الجلسات هنا بمجرد أن يبدأ وكيل.')}</div>`;
    const working = rows.filter((r) => r.status === 'working').length;
    return head(`<span>${esc(D.project.name)}</span>`, A('Agent Control Center', 'مركز الوكلاء'),
      rows.length ? A(`${working} working · ${rows.filter((r) => r.grp === 'you').length} need you · ${rows.filter((r) => r.grp === 'queued').length} queued`, `${working} يعمل · ${rows.filter((r) => r.grp === 'you').length} بانتظارك · ${rows.filter((r) => r.grp === 'queued').length} في الطابور`) : A('No sessions yet', 'لا جلسات بعد'),
      `${btn(A('Start session', 'ابدأ جلسة'), 'start a Codex session', { cls: 'sm pri', icon: 'play', cap: 'session.start' })}${btn(A('Event log', 'سجل الأحداث'), 'open the event log', { cls: 'sm ghost' })}`)
      + `<p class="hint g">${A('Who is working on what, right now. Pick a session to see its activity and controls. Decisions only you can make are listed first.', 'من يعمل على ماذا الآن. اختر جلسة لترى نشاطها وأدوات التحكم. القرارات التي لا يتخذها غيرك تظهر أولًا.')}</p>`
      + machineStrip()
      + (rows.length ? `<div class="split"><div class="slist" role="listbox" aria-label="${A('Sessions', 'الجلسات')}">${list}</div>${sessionDetail(sel)}</div>` : `<div class="pane">${sessionDetail(null)}</div>`)
      + `<div class="lower">${queuePane()}${worktreePane()}</div>`;
  }

  /* ---------- Work item (drawer + page) ---------- */
  function detailOf(it) {
    const d = D.detail[it.id];
    if (d) return d;
    const k = stIdx(it.station);
    return { request: it.title, criteria: [], files: [], questions: [], trace: STATIONS.slice(0, Math.max(1, k + 1)).map((s, i) => ({ st: s.k, t: `${9 + i}:0${i}`, text: i === 0 ? { en: 'Request created', ar: 'أُنشئ الطلب' } : { en: `${t(s.name)} started`, ar: `بدأت ${t(s.name)}` } })) };
  }
  function lifecycle(it) {
    const k = stIdx(it.station);
    return `<div class="life" aria-label="${A('Lifecycle', 'دورة الحياة')}">${STATIONS.map((s, i) => `<div class="s ${i < k || it.state === 'done' ? 'done' : ''} ${i === k && it.state !== 'done' ? `cur ${it.state === 'fail' ? 'fail' : it.state === 'you' ? 'you' : ''}` : ''}" style="--hue:${s.hue}"><i></i><span>${t(s.name)}</span></div>`).join('')}</div>`;
  }
  function itemNow(it) {
    const s = D.sessions.find((x) => x.item === it.id);
    if (D.permission && D.permission.item === it.id) return permCard(D.permission, true);
    if (it.gate && it.state === 'you') return `<div class="gate"><b>${t(it.gate)} — ${A('your decision', 'قرارك')}</b><span class="muted" style="font-size:12.5px">${A('Read the specification, then approve or ask for changes. A note is required.', 'اقرأ المواصفات ثم وافق أو اطلب تعديلات. الملاحظة مطلوبة.')}</span><textarea class="inp" rows="2" placeholder="${A('Your note…', 'ملاحظتك…')}"></textarea><label><input type="checkbox"> ${A('I reviewed the specification and decide on it myself', 'راجعت المواصفات وأتخذ القرار بنفسي')}</label><div class="ictl">${btn(A('Approve', 'وافق'), 'approve the gate', { cls: 'sm pri', cap: 'item.gate' })}${btn(A('Request changes', 'اطلب تعديلات'), 'request changes')}</div></div>`;
    if (it.state === 'fail' && it.verify) return `<div class="nowline fail"><b>${mono(it.verify.id)} ${A('failed', 'فشل')}</b><span>${mono(it.verify.cmd)}</span></div>`;
    if (s) return `<div class="nowline ${s.status === 'working' ? '' : s.status === 'crashed' ? 'fail' : 'idle'}">${avt(s.agent)}<span>${esc(t(s.now))}</span></div>`;
    if (it.state === 'agent') return `<div class="nowline idle"><span>${A("It's the agent's turn, but no session is working on it. Continue sends it a “go on” message.", 'الدور على الوكيل لكن لا جلسة تعمل عليها. «تابع» يرسل له رسالة للمتابعة.')}</span></div>`;
    return '';
  }
  function itemFacts(it) {
    const s = D.sessions.find((x) => x.item === it.id);
    const inQ = D.queue && D.queue.tasks.find((q) => q.item === it.id);
    const f = (k, v) => `<div><span class="k">${k}</span><span class="v">${v}</span></div>`;
    return `<div class="ifacts">
      ${f(A('Agent / session', 'الوكيل / الجلسة'), s ? `${avt(s.agent)} ${agentName(s.agent)} · ${sStatus(s)}` : `<span class="faint">${A('None', 'لا يوجد')}</span> ${mark('item.assign')}`)}
      ${f(A('Execution', 'طريقة التشغيل'), inQ ? `${A('Queue', 'طابور')} ${mono(D.queue.id)} · ${D.queue.tasks.indexOf(inQ) + 1}/${D.queue.tasks.length}` : s ? A('Single session', 'جلسة واحدة') : '<span class="faint">—</span>')}
      ${f(A('Type · size', 'النوع · الحجم'), `${t(TYPE[it.type])} · ${esc(it.scope)}`)}
      ${f(A('Branch', 'الفرع'), `${mono(D.project.branch)} ${mark('item.branch')}`)}
      ${f(A('Worktree', 'نسخة العمل'), `${A('Main checkout', 'النسخة الرئيسية')} ${mark('item.branch')}`)}
      ${f(A('Last check', 'آخر تحقق'), it.verify ? `<span class="tag ${it.verify.ok ? 'ok' : 'fail'}">${it.verify.ok ? '✓' : '✕'} ${mono(it.verify.id)}</span>` : `<span class="faint">${A('Not run yet', 'لم يُشغَّل بعد')}</span>`)}
    </div>`;
  }
  function itemControls(it) {
    const s = D.sessions.find((x) => x.item === it.id);
    return `<div class="ictl">
      ${it.state === 'agent' ? btn(A('Continue', 'تابع'), 'continue', { cls: 'sm pri', cap: 'session.continue' }) : ''}
      ${s ? btn(A('Open session', 'افتح الجلسة'), 'goto:agents', { cls: 'sm' }) : ''}
      ${btn(A('Advance', 'تقدّم'), 'advance', { cap: 'item.actions' })}
      ${btn(A('Revise request', 'عدّل الطلب'), 'revise the request')}
      ${btn(A('Hold…', 'أوقف مؤقتًا…'), 'hold')}
      ${btn(A('Close…', 'أغلق…'), 'close', { cls: 'sm ghost' })}
      ${btn(A('Assign agent', 'اختر وكيلًا'), 'assign', { cls: 'sm ghost', cap: 'item.assign' })}
    </div>`;
  }
  function itemTabs(it, d) {
    const tabs = [['activity', A('Activity', 'النشاط')], ['criteria', A('Criteria', 'المعايير')], ['verify', A('Verification', 'التحقق')], ['changes', A('Changes', 'التغييرات')], ['approvals', A('Approvals', 'الموافقات')], ['request', A('Request', 'الطلب')]];
    let body = '';
    if (ui.itab === 'activity') body = `<div class="trace">${d.trace.map((x) => `<div class="tr" style="--hue:${station(x.st).hue}"><span class="tm">${x.t}</span><i></i><span>${esc(t(x.text))}</span><span class="faint" style="font-size:11px">${t(station(x.st).name)}</span></div>`).join('')}</div>`;
    if (ui.itab === 'criteria') body = d.criteria.length ? `<div class="crit">${d.criteria.map((c) => `<div class="cr">${mono(c.id)}<span style="flex:1">${esc(t(c.text))}</span><span class="tag">${A('not assessed', 'لم يُقيَّم')}</span></div>`).join('')}</div>` : `<div class="empty-s">${A('No acceptance criteria recorded yet.', 'لم تُسجَّل معايير قبول بعد.')}</div>`;
    if (ui.itab === 'verify') { const runs = D.verification.filter((v) => v.item === it.id); body = runs.length ? `<table class="tbl">${runs.map((v) => `<tr><td>${mono(v.id)}</td><td><span class="st ${v.ok ? 'ok' : 'fail'}"><i></i>${v.ok ? A('Passed', 'نجح') : A('Failed', 'فشل')}</span></td><td>${mono(v.cmd)}${v.summary ? `<div class="muted" style="font-size:12px">${esc(t(v.summary))}</div>` : ''}</td><td class="muted">${tm(v.at)}</td></tr>`).join('')}</table>` : `<div class="empty-s">${A('No verification run yet. It is recorded in the Verify station.', 'لا تحقق بعد. يُسجَّل في محطة «تحقّق».')}</div>`; }
    if (ui.itab === 'changes') body = (d.files.length ? `<div class="files">${d.files.map((f) => `<div class="f"><span class="tag">M</span>${mono(f)}<span style="flex:1"></span>${btn(A('View diff', 'اعرض الفروق'), 'view the diff', { cls: 'xs ghost', cap: 'item.diff' })}</div>`).join('')}</div>` : `<div class="empty-s">${A('No changed files.', 'لا ملفات متغيّرة.')}</div>`) + `<p class="hint">${A('Today the console lists changed paths only; a diff view would need engineering.', 'يعرض الكونسول اليوم مسارات الملفات فقط؛ عرض الفروق يحتاج تطويرًا.')}</p>`;
    if (ui.itab === 'approvals') body = it.gate ? itemNow(it) : `<div class="empty-s">${A('Bounded work has no review gates in the adaptive mode. Approvals appear here when a gate asks for you.', 'العمل المحدود ليس له بوابات مراجعة في الوضع التكيفي. تظهر الموافقات هنا عندما تطلبك بوابة.')}</div>`;
    if (ui.itab === 'request') body = `<p style="margin:0">${esc(t(d.request))}</p>`;
    return `<div class="itabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-itab="${k}" aria-selected="${ui.itab === k}">${l}</button>`).join('')}</div><div>${body}</div>`;
  }
  function itemHead(it, tag = 'h2') {
    return `<div class="ih"><div class="i1">${mono(it.id)}<span>·</span><span>${t(TYPE[it.type])}</span><span>·</span><span>${esc(it.scope)}</span>${itemSt(it)}<span class="faint">${A('updated', 'آخر نشاط')} ${tm(it.updated)}</span></div><${tag} class="tt">${esc(t(it.title))}</${tag}></div>`;
  }
  function drawer() {
    const it = item(ui.drawer); if (!it) return '';
    const d = detailOf(it);
    return `<div class="scrim" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="${it.id}">
      <div class="dr-h"><span class="muted" style="font-size:12px">${A('Quick look', 'نظرة سريعة')}</span>${mark('item.drawer')}<span class="grow"></span><button class="btn sm" data-act="page:${it.id}">${ic('expand')}${A('Open full page', 'افتح الصفحة كاملة')}</button><button class="btn sm ghost" data-close aria-label="${A('Close', 'إغلاق')}">${ic('x')}</button></div>
      <div class="dr-b">${itemHead(it)}${lifecycle(it)}${itemNow(it)}${itemFacts(it)}${itemControls(it)}${itemTabs(it, d)}</div></aside>`;
  }
  function viewItem() {
    if (!D.items.length) return head(`<button class="btn xs ghost" data-nav="workspace">${A('Workspace', 'مساحة العمل')}</button>`, A('Work item', 'المهمة'), '') + `<div class="pane"><div class="empty-s"><b>${A('No work items yet', 'لا مهام بعد')}</b>${A('Create one in the Workspace; its control page opens here.', 'أنشئ واحدة في مساحة العمل؛ تفتح صفحة التحكم بها هنا.')}</div></div>`;
    const it = item(ui.itemId) || D.items[0];
    const d = detailOf(it);
    const s = D.sessions.find((x) => x.item === it.id);
    return `<div class="phead"><div class="ph-l"><nav class="crumb"><a href="#" data-nav="workspace">${A('Workspace', 'مساحة العمل')}</a><span>/</span>${mono(it.id)}</nav></div><div class="ph-a">${D.items.slice(0, 6).map((x) => `<button class="btn xs ${x.id === it.id ? '' : 'ghost'}" data-item="${x.id}">${mono(x.id)}</button>`).join('')}</div></div>
      <div class="ipage"><div style="display:grid;gap:12px;min-width:0">
        <section class="pane"><div class="pane-b" style="display:grid;gap:12px">${itemHead(it, 'h1')}${lifecycle(it)}${itemNow(it)}${itemFacts(it)}${itemControls(it)}</div></section>
        <section class="pane"><div class="pane-b">${itemTabs(it, d)}</div></section>
      </div>
      <div class="col-r">
        ${s ? `<section class="pane"><div class="pane-h"><h2>${A('Agent session', 'جلسة الوكيل')}</h2><span class="grow"></span>${btn(A('Open in Agent Control Center', 'افتح في مركز الوكلاء'), 'goto:agents', { cls: 'xs ghost' })}</div><div class="pane-b">${logView(s)}</div></section>` : ''}
        <section class="pane"><div class="pane-h"><h2>${A('Conversation', 'المحادثة')}</h2>${mark('session.steer')}</div><div class="pane-b"><div class="steer"><input class="inp" placeholder="${A('Message the agent about this item…', 'راسل الوكيل بخصوص هذه المهمة…')}" aria-label="${A('Message', 'رسالة')}">${btn(A('Send', 'أرسل'), 'send a message', { icon: 'send' })}</div></div></section>
      </div></div>`;
  }

  /* ---------- Runtime & Services ---------- */
  function svcSt(s) {
    const m = { running: ['ok', A('Running', 'تعمل')], stopped: ['off', A('Stopped', 'متوقفة')], failed: ['fail', A('Failed', 'فشلت')], blocked: ['idle', A('Waiting', 'تنتظر')], approval: ['you', A('Needs your trust', 'تحتاج ثقتك')], outside: ['info', A('Outside YallaFlow', 'خارج YallaFlow')] };
    const [tone, w] = m[s.state] || ['idle', s.state];
    return `<span class="st ${tone}"><i></i>${w}</span>`;
  }
  function trustTag(s) {
    const m = { trusted: ['ok', A('Trusted', 'موثوقة')], changed: ['you', A('Changed', 'تغيّرت')], never: ['', A('Not managed', 'غير مُدارة')] };
    const [tone, w] = m[s.trust] || ['', s.trust];
    return `<span class="tag ${tone}">${w}</span>`;
  }
  function svcActions(s) {
    const o = [];
    if (s.open && s.state === 'running') o.push(btn(A('Open', 'افتح'), `open ${s.open}`, { cls: 'xs', icon: 'open' }));
    if (s.state === 'running') { o.push(btn(A('Restart', 'أعد التشغيل'), `restart ${s.name}`, { cls: 'xs ghost', icon: 'redo' })); o.push(btn(A('Stop', 'أوقف'), `stop ${s.name}`, { cls: 'xs ghost', icon: 'stop' })); }
    if (['stopped', 'failed'].includes(s.state) && s.trust === 'trusted') o.push(btn(A('Start', 'شغّل'), `start ${s.name}`, { cls: 'xs', icon: 'play' }));
    if (s.trust === 'changed') o.push(btn(A('Review & trust', 'راجع وثِق'), `review ${s.name}`, { cls: 'xs pri' }));
    if (s.state === 'blocked') o.push(`<span class="faint" style="font-size:12px">${A(`waits for ${s.blockedBy}`, `تنتظر ${s.blockedBy}`)}</span>`);
    o.push(btn(A('Logs', 'السجل'), `logs:${s.id}`, { cls: 'xs ghost' }));
    o.push(`<button type="button" class="btn xs ghost" data-adv="${s.id}" aria-expanded="${!!ui.adv[s.id]}" aria-label="${A('Advanced', 'متقدم')}">${ui.adv[s.id] ? '▴' : '▾'}</button>`);
    return o.join('');
  }
  function svcRows() {
    const groups = [...new Set(D.services.map((s) => s.group))];
    const gname = (g) => (g.startsWith('compose') ? A(`Compose stack · ${g.split(': ')[1]}`, `حزمة Compose · ${g.split(': ')[1]}`) : g === 'app' ? A('Application', 'التطبيق') : A('Tools', 'أدوات'));
    return groups.map((g) => {
      const list = D.services.filter((s) => s.group === g);
      const head = `<tr class="grp"><td colspan="7"><div style="display:flex;align-items:center;gap:8px">${gname(g)} <span class="faint mono">${list.filter((s) => s.state === 'running').length}/${list.length}</span>${g.startsWith('compose') ? `<span class="tag">${A('shared · kept running by Stop project', 'مشتركة · لا يوقفها «أوقف المشروع»')}</span>${mark('run.shared')}` : ''}<span style="flex:1"></span>${g !== 'tools' ? btn(A('Start group', 'شغّل المجموعة'), `start ${g}`, { cls: 'xs ghost' }) : ''}</div></td></tr>`;
      return head + list.map((s) => `<tr><td><div class="svc-n"><b>${esc(s.name)}</b><small>${s.kind === 'docker-compose' ? 'compose' : A('process', 'عملية')}${s.dependsOn && expert() ? ` · ${A('needs', 'تحتاج')} ${s.dependsOn.map(mono).join(', ')}` : ''}</small></div></td><td>${svcSt(s)}</td><td>${s.port ? `<span class="port ${s.listening && ['running', 'outside'].includes(s.state) ? 'on' : ''}"><i></i>${s.port}</span>` : '<span class="faint">—</span>'}</td><td class="hide-s">${trustTag(s)}</td><td class="hide-s x-only">${mono(s.cmd)}</td><td class="hide-s g-only">${s.open && s.state === 'running' ? `<a href="#" data-act="open ${s.open}" class="mono" style="color:var(--accent)">${esc(s.open.replace('http://', ''))}</a>` : ''}</td><td class="act">${svcActions(s)}</td></tr>${ui.adv[s.id] ? advRow(s) : ''}`).join('');
    }).join('');
  }
  function advRow(s) {
    return `<tr class="adv"><td colspan="7"><dl>
      <dt>${A('Command', 'الأمر')}</dt><dd>${mono(s.cmd)}</dd><dt>${A('Folder', 'المجلد')}</dt><dd>${mono(s.cwd)}</dd>
      <dt>${A('Environment', 'متغيرات البيئة')}</dt><dd>${s.env.length ? s.env.map(mono).join(' ') + ` <span class="faint">${A('(names only)', '(الأسماء فقط)')}</span>` : '<span class="faint">—</span>'}</dd>
      <dt>${A('Depends on', 'تعتمد على')}</dt><dd>${s.dependsOn ? s.dependsOn.map(mono).join(', ') + ` <span class="faint">${A('started first, in order', 'تبدأ أولًا بالترتيب')}</span>` : '—'}</dd>
      <dt>${A('Ready when', 'جاهزة عندما')}</dt><dd>${s.port ? A(`port ${s.port} listens`, `يستمع المنفذ ${s.port}`) : A('the log says it is ready', 'يقول السجل إنها جاهزة')}</dd>
    </dl><div class="aa">${btn(A('Edit definition', 'عدّل التعريف'), `edit ${s.name}`, { cls: 'xs', cap: 'run.lifecycle' })}${btn(A('Change port', 'غيّر المنفذ'), 'change port', { cls: 'xs' })}${btn(A('Reset local override', 'ألغِ التعديل المحلي'), 'reset override', { cls: 'xs ghost' })}${btn(A('Stage changes and apply together', 'جهّز التعديلات وطبّقها معًا'), 'stage changes', { cls: 'xs ghost', cap: 'run.staged' })}</div></td></tr>`;
  }
  function attention() {
    const cards = [];
    for (const s of D.services.filter((x) => x.trust === 'changed' || x.state === 'approval')) cards.push(`<section class="acard you"><div class="ah">◆ ${A('Trust before it runs', 'ثِق قبل أن يعمل')}${mark('run.trust')}</div><div class="ab"><span>${A(`${s.name}: ${t(s.changed)}`, `${s.name}: ${t(s.changed)}`)}</span><dl class="kv"><dt>${A('Will run', 'سيشغّل')}</dt><dd>${mono(s.cmd)}</dd><dt>${A('Folder', 'المجلد')}</dt><dd>${mono(s.cwd)}</dd><dt>${A('Env', 'البيئة')}</dt><dd>${s.env.map(mono).join(' ')} <span class="faint">${A('names only', 'الأسماء فقط')}</span></dd></dl><div style="display:flex;gap:6px">${btn(A('Trust and start', 'ثِق وشغّل'), `trust ${s.name}`, { cls: 'xs pri' })}${btn(A('Not now', 'ليس الآن'), 'not now', { cls: 'xs ghost' })}</div></div></section>`);
    for (const s of D.services.filter((x) => x.state === 'failed')) cards.push(`<section class="acard fail"><div class="ah">✕ ${A(`${s.name} failed (exit ${s.exit})`, `${s.name} فشلت (الرمز ${s.exit})`)}</div><div class="ab"><span>${A('Port 5173 is already in use, probably by an earlier dev server.', 'المنفذ 5173 مستخدم بالفعل، غالبًا من خادم تطوير سابق.')}</span><div style="display:flex;gap:6px;flex-wrap:wrap">${btn(A('Change port', 'غيّر المنفذ'), 'change port', { cls: 'xs pri' })}${btn(A('Show log', 'اعرض السجل'), `logs:${s.id}`, { cls: 'xs ghost' })}</div></div></section>`);
    const stopped = D.services.filter((x) => x.state === 'stopped' && x.shared);
    for (const s of stopped) cards.push(`<section class="acard you"><div class="ah">■ ${A(`${s.name} is stopped`, `${s.name} متوقفة`)}</div><div class="ab"><span>${A('API and Web depend on it and wait. Starting the API starts it first.', 'تعتمد عليها API وWeb وتنتظرانها. تشغيل API يشغّلها أولًا.')}</span><div>${btn(A('Start PostgreSQL', 'شغّل PostgreSQL'), 'start PostgreSQL', { cls: 'xs pri', icon: 'play' })}</div></div></section>`);
    if (D.discovered.length) cards.push(`<section class="acard"><div class="ah">${A('Discovered', 'مكتشفة')} <span class="faint mono">${D.discovered.length}</span>${mark('run.discover')}</div><div class="ab">${D.discovered.map((x) => `<div class="disc"><div class="grow"><b>${esc(x.name)}</b><small>${mono(x.cmd)} · ${esc(x.from)}</small></div>${btn(A('Add', 'أضف'), `add ${x.name}`, { cls: 'xs' })}</div>`).join('')}<span class="faint" style="font-size:11.5px">${A('Added services start untrusted.', 'الخدمات المضافة تبدأ غير موثوقة.')}</span></div></section>`);
    return `<div class="attn"><h2 style="font-size:12px;color:var(--muted)">${A('Needs attention', 'يحتاج انتباهك')}</h2>${cards.join('')}</div>`;
  }
  function dock() {
    const tabs = D.services.filter((s) => D.logs[s.id]);
    if (!tabs.find((s) => s.id === ui.logTab)) ui.logTab = tabs[0]?.id;
    const lines = D.logs[ui.logTab] || [];
    return `<section class="dock" aria-label="${A('Logs', 'السجلات')}"><div class="dock-h" role="tablist">${tabs.map((s) => `<button class="tab" role="tab" data-logtab="${s.id}" aria-selected="${ui.logTab === s.id}"><span class="st ${s.state === 'running' ? 'ok' : s.state === 'failed' ? 'fail' : 'off'}"><i></i></span>${esc(s.name)}</button>`).join('')}<span class="grow"></span>${btn(A('Refresh', 'حدّث'), 'refresh the log', { cls: 'xs ghost', icon: 'refresh', cap: 'run.logs' })}${btn(A('Follow live', 'متابعة مباشرة'), 'follow live', { cls: 'xs ghost', cap: 'run.liveLogs' })}</div>
      <div class="dock-b">${lines.map((l, i) => `<span class="ln">${i + 1}</span><span class="${/error|ERR|already in use/i.test(l) ? 'err' : ''}">${esc(l)}</span>`).join('\n')}</div>
      <div class="dock-f"><span>${A('Last 200 lines, loaded on demand', 'آخر 200 سطر، تُحمَّل عند الطلب')}</span><span>·</span><span>${A('State refreshes every 3 s while this page is open', 'تتحدث الحالة كل 3 ث ما دامت الصفحة مفتوحة')}</span></div></section>`;
  }
  function viewRuntime() {
    const crumb = `<span>${esc(D.project.name)}</span>`;
    if (!D.services.length) {
      return head(crumb, A('Runtime & Services', 'التشغيل والخدمات'), A('Nothing set up yet', 'لا شيء مُعدّ بعد'), btn(A('Ask the agent to propose services', 'اطلب من الوكيل اقتراح الخدمات'), 'ask the agent', { cls: 'sm' }))
        + `<div class="health none"><div class="hl"><span class="big"></span><div><b>${A('No services yet', 'لا خدمات بعد')}</b><div class="muted" style="font-size:12.5px">${A(`YallaFlow read the project and found ${D.discovered.length} services it can run. Pick the ones you use; nothing runs until you trust it.`, `قرأ YallaFlow المشروع ووجد ${D.discovered.length} خدمات يمكنه تشغيلها. اختر ما تستخدمه؛ لا شيء يعمل قبل أن تثق به.`)}</div></div></div></div>`
        + `<section class="pane"><div class="pane-h"><h2>${A('Discovered in this project', 'مكتشفة في هذا المشروع')}</h2>${mark('run.discover')}<span class="grow"></span>${btn(A('Add selected', 'أضف المحدد'), 'add the selected services', { cls: 'xs pri' })}</div><table class="tbl"><thead><tr><th></th><th>${A('Service', 'الخدمة')}</th><th>${A('Command', 'الأمر')}</th><th class="hide-s">${A('Found in', 'وُجدت في')}</th></tr></thead><tbody>${D.discovered.map((x, i) => `<tr><td style="width:30px"><input type="checkbox" ${i > 1 ? 'checked' : ''} aria-label="${esc(x.name)}"></td><td><b style="font-weight:600">${esc(x.name)}</b></td><td>${mono(x.cmd)}</td><td class="hide-s muted">${esc(x.from)}</td></tr>`).join('')}</tbody></table></section>`;
    }
    const up = D.services.filter((s) => s.state === 'running').length;
    const web = D.services.find((s) => s.id === 'web');
    const bad = D.services.some((s) => s.state === 'failed');
    const warn = D.services.some((s) => ['blocked', 'stopped', 'approval'].includes(s.state) && s.trust !== 'never');
    const outside = D.services.filter((s) => s.state === 'outside').length;
    const waiting = D.services.filter((s) => s.trust === 'changed' || s.state === 'approval').length;
    const line = bad ? A('The app is not reachable: Web failed to start', 'التطبيق غير متاح: فشل تشغيل Web') : D.services.some((s) => s.state === 'blocked') ? A('The app is down: PostgreSQL is stopped', 'التطبيق متوقف: PostgreSQL متوقفة') : waiting ? A(`Your app is running · ${waiting} service waits for your trust`, `تطبيقك يعمل · ${waiting} خدمة تنتظر ثقتك`) : A('Your app is running', 'تطبيقك يعمل');
    const detail = `${A(`${up} of ${D.services.length} running`, `${up} من ${D.services.length} تعمل`)}${outside ? ` · ${A(`${outside} outside YallaFlow`, `${outside} خارج YallaFlow`)}` : ''}${web && web.state === 'running' ? ` · ${A('app at', 'التطبيق على')} ${mono(web.open.replace('http://', ''))}` : ''}`;
    return head(crumb, A('Runtime & Services', 'التشغيل والخدمات'), A('Local services YallaFlow runs for this project', 'الخدمات المحلية التي يشغّلها YallaFlow لهذا المشروع'),
      `${btn(A('Discover', 'اكتشف'), 'discover services', { cls: 'sm ghost', cap: 'run.discover' })}${btn(A('Add service', 'أضف خدمة'), 'add a service', { cls: 'sm ghost' })}`)
      + `<div class="health ${bad ? 'bad' : warn ? 'warn' : ''}" role="status"><div class="hl"><span class="big"></span><div><b>${line}</b><div class="muted" style="font-size:12.5px">${detail}</div></div></div>
        ${web && web.state === 'running' ? btn(A('Open app', 'افتح التطبيق'), `open ${web.open}`, { cls: 'sm pri', icon: 'open', cap: 'run.open' }) : ''}
        ${btn(A('Start all', 'شغّل الكل'), 'start all', { cls: 'sm', icon: 'play', cap: 'run.lifecycle' })}${btn(A('Stop project', 'أوقف المشروع'), 'stop the project (shared services keep running)', { cls: 'sm', icon: 'stop', title: A('Shared services keep running', 'الخدمات المشتركة تبقى تعمل') })}</div>`
      + `<p class="hint g">${A('Start one service and YallaFlow starts what it depends on first. A service runs only after you trust its exact command; if the command changes, it asks again.', 'شغّل خدمة واحدة وسيشغّل YallaFlow ما تعتمد عليه أولًا. لا تعمل خدمة إلا بعد أن تثق بأمرها بالضبط؛ وإذا تغيّر الأمر يسألك من جديد.')}</p>`
      + `<div class="rt"><div style="display:grid;gap:12px;min-width:0"><section class="pane"><table class="tbl"><thead><tr><th>${A('Service', 'الخدمة')}</th><th>${A('State', 'الحالة')}</th><th>${A('Port', 'المنفذ')}</th><th class="hide-s">${A('Trust', 'الثقة')}</th><th class="hide-s x-only">${A('Command', 'الأمر')}</th><th class="hide-s g-only">${A('Address', 'العنوان')}</th><th></th></tr></thead><tbody>${svcRows()}</tbody></table></section>${dock()}</div>${attention()}</div>`;
  }

  /* ---------- render ---------- */
  function render(c) {
    ctx = c; D = scenario(c.state);
    if (c.screen !== 'agents') ui.session = ui.session; // keep selection between visits
    const cur = c.screen === 'item' ? 'workspace' : c.screen;
    const view = { workspace: viewWorkspace, agents: viewAgents, item: viewItem, runtime: viewRuntime }[c.screen] || viewWorkspace;
    document.getElementById('app').innerHTML = `<div class="shell">${sidebar(cur)}<main class="main" id="main">${mtop()}<div class="page">${view()}</div></main></div>${phoneTabs(cur)}${ui.drawer ? drawer() : ''}`;
    document.title = `${{ workspace: A('Workspace', 'مساحة العمل'), agents: A('Agent Control Center', 'مركز الوكلاء'), item: A('Work item', 'المهمة'), runtime: A('Runtime & Services', 'التشغيل والخدمات') }[c.screen]} · YallaFlow Operator`;
  }
  const redraw = () => render(ctx);

  document.addEventListener('click', (e) => {
    const el = (s) => e.target.closest(s);
    let x;
    if ((x = el('[data-nav]'))) { e.preventDefault(); ui.drawer = null; ui.menu = null; ctx.go(x.dataset.nav, ctx.state); return; }
    if ((x = el('[data-sup]'))) { toast(A('Not part of this prototype: supporting page', 'ليست ضمن هذا النموذج: صفحة مساندة')); return; }
    if ((x = el('[data-menu]'))) { e.stopPropagation(); ui.menu = ui.menu === x.dataset.menu ? null : x.dataset.menu; redraw(); return; }
    if ((x = el('[data-go]'))) { const g = x.dataset.go; if (g.startsWith('goto:')) ctx.go(g.slice(5), ctx.state); else if (g.startsWith('item:')) { ui.drawer = g.slice(5); ui.itab = 'approvals'; redraw(); } return; }
    if ((x = el('[data-act]'))) {
      const a = x.dataset.act;
      if (x.tagName === 'INPUT') { toast(A(`Prototype: would ${a}`, `نموذج: سيتم ${a}`)); return; }
      e.preventDefault();
      if (a.startsWith('drawer:')) { ui.drawer = a.slice(7); ui.menu = null; ui.itab = 'activity'; redraw(); return; }
      if (a.startsWith('page:')) { ui.itemId = a.slice(5); ui.drawer = null; ui.menu = null; ui.itab = 'activity'; ctx.go('item', ctx.state); return; }
      if (a.startsWith('goto:')) { ui.drawer = null; ui.menu = null; ctx.go(a.slice(5), ctx.state); return; }
      if (a.startsWith('logs:')) { ui.logTab = a.slice(5); redraw(); document.querySelector('.dock')?.scrollIntoView({ block: 'nearest' }); return; }
      if (a === 'expandlog') { ui.expandLog = true; redraw(); return; }
      ui.menu = null;
      toast(A(`Prototype: would ${a}`, `نموذج: سيتم تنفيذ «${a}»`)); return;
    }
    if ((x = el('[data-open]'))) { ui.drawer = x.dataset.open; ui.itab = 'activity'; ui.menu = null; redraw(); return; }
    if ((x = el('[data-close]'))) { ui.drawer = null; redraw(); return; }
    if ((x = el('[data-view]'))) { ui.wsView = x.dataset.view; redraw(); return; }
    if ((x = el('[data-filter]'))) { ui.filter = x.dataset.filter; redraw(); return; }
    if ((x = el('[data-session]'))) { ui.session = x.dataset.session; ui.expandLog = false; redraw(); return; }
    if ((x = el('[data-itab]'))) { ui.itab = x.dataset.itab; redraw(); return; }
    if ((x = el('[data-item]'))) { ui.itemId = x.dataset.item; ui.itab = 'activity'; redraw(); return; }
    if ((x = el('[data-logtab]'))) { ui.logTab = x.dataset.logtab; redraw(); return; }
    if ((x = el('[data-adv]'))) { ui.adv[x.dataset.adv] = !ui.adv[x.dataset.adv]; redraw(); return; }
    if (ui.menu && !el('.menu')) { ui.menu = null; redraw(); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.matches('[data-q]')) { ui.q = e.target.value; const pos = e.target.selectionStart; redraw(); const i = document.querySelector('[data-q]'); i.focus(); i.setSelectionRange(pos, pos); }
  });
  document.addEventListener('change', (e) => { if (e.target.matches('[data-type]')) { ui.type = e.target.value; redraw(); } });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui.drawer) { ui.drawer = null; redraw(); return; }
    if (e.target.closest('input, textarea, select')) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-open]')) { e.preventDefault(); ui.drawer = e.target.dataset.open; redraw(); return; }
    if (ctx && ctx.screen === 'agents' && (e.key === 'j' || e.key === 'k')) {
      const rows = sessionRows(); const i = rows.findIndex((r) => r.id === ui.session);
      const n = rows[Math.max(0, Math.min(rows.length - 1, i + (e.key === 'j' ? 1 : -1)))]; if (n) { ui.session = n.id; redraw(); }
    }
  });

  window.YFProto.init({
    concept: 'A', name: 'Operator',
    screens: [{ id: 'workspace', label: 'Workspace' }, { id: 'agents', label: 'Agent Control Center' }, { id: 'item', label: 'Work item' }, { id: 'runtime', label: 'Runtime & Services' }],
    states: [{ id: 'empty', label: 'Empty' }, { id: 'blocked', label: 'Blocked' }, { id: 'failed', label: 'Failed' }, { id: 'approval', label: 'Waiting for approval' }],
    render
  });
})();
