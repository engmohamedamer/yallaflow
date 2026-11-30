/* Direction C · Ledger (research prototype, PF-0197). Fixture data only (../assets/data.js). */
(function () {
  'use strict';
  const { L, STATIONS, STATE, TYPE } = YF;
  let C = null; // proto ctx
  let D = null; // scenario
  const ui = { view: 'board', sel: null, item: 'PF-0042', sess: undefined, tab: 'logs', log: 'api', q: '', f: 'all', open: {} };

  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const t = (o) => C.t(o);
  const T = (en, ar) => C.t({ en, ar });
  const c = (s) => `<bdi class="c" dir="ltr">${esc(s)}</bdi>`;
  const expert = () => C.mode === 'expert';
  // '12 min' / '3 h' / '2 d' / 'now' from the fixtures, said in the current language.
  function ago(v) {
    const m = /^(\d+)\s*(min|h|d)$/.exec(String(v ?? ''));
    if (!m) return v === 'now' ? T('now', 'الآن') : esc(v ?? '');
    const n = m[1];
    if (C.lang !== 'ar') return `${n} ${m[2]} ago`;
    return m[2] === 'min' ? `قبل ${n} د` : m[2] === 'h' ? `قبل ${n} س` : n === '1' ? 'قبل يوم' : n === '2' ? 'قبل يومين' : `قبل ${n} أيام`;
  }

  // ---------- marks ----------
  const MKW = { exists: L('Exists', 'موجود'), proposed: L('Proposed', 'مقترح'), engineering: L('Needs engineering', 'يحتاج تطوير') };
  function mk(key) { const m = YF.cap(key); return `<span class="mk ${m.level}" title="${esc(m.note)}">${t(MKW[m.level])}</span>`; }
  const unsupported = (key) => YF.cap(key).level === 'engineering';
  // A control: supported -> working button (toast); engineering -> disabled + mark.
  function ctl(label, key, { cls = '', act = null } = {}) {
    const dis = key && unsupported(key);
    const tip = key ? esc(YF.cap(key).note) : '';
    return `<button type="button" class="btn ${cls}" ${dis ? 'disabled' : `data-toast="${esc(act ?? label)}"`} title="${tip}">${label}</button>${key ? mk(key) : ''}`;
  }

  // ---------- icons ----------
  const P = {
    ws: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z', agents: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
    run: 'M4 5h16v14H4zM8 10l3 2-3 2M13 14h3', bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20h4', verify: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5',
    know: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    set: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2L10 4 7 5l.3 2L6 8.2 4 8 3 11l2 1-2 1 1 3 2-.2 1.2 1.2L7 20l3 1 1-2h2l1 2 3-1-.3-2 1.3-1.3 2 .3 1-3z',
    menu: 'M4 7h16M4 12h16M4 17h16'
  };
  const ic = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`;

  // ---------- derived ----------
  const item = (id) => D.items.find((x) => x.id === id);
  const agentName = (id) => (id === 'claude' ? 'Claude Code' : id === 'codex' ? 'Codex' : '');
  const av = (id) => (id ? `<span class="av ${id}" title="${agentName(id)}">${id === 'claude' ? 'Cl' : 'Cx'}</span>` : '');
  const stName = (k) => t(STATIONS.find((s) => s.k === k)?.name ?? L(k, k));
  const stHue = (k) => STATIONS.find((s) => s.k === k)?.hue ?? 'var(--line)';
  const G = { working: '●', you: '◆', fail: '✕', agent: '◐', held: '‖', new: '○', done: '✓', queued: '…', idle: '○', blocked: '⏸', 'needs-you': '◆', connected: '●', crashed: '✕', interrupted: '⏸', failed: '✕', running: '●', stopped: '○', outside: '◌', approval: '◆', trusted: '✓', changed: '!', never: '–' };
  const SW = {
    'needs-you': L('Needs you', 'بانتظارك'), connected: L('Connected', 'متصل'), crashed: L('Crashed', 'تعطلت'), interrupted: L('Interrupted', 'توقفت'), failed: L('Failed', 'فشل'),
    running: L('Running', 'يعمل'), stopped: L('Stopped', 'متوقف'), outside: L('Outside YallaFlow', 'خارج YallaFlow'), approval: L('Needs your approval', 'يحتاج موافقتك'),
    trusted: L('Trusted', 'موثوق'), changed: L('Changed — approve again', 'تغيّر — وافق من جديد'), never: L('Not trusted', 'غير موثوق'), skipped: L('Skipped', 'تم التخطي')
  };
  function sw(k, label) { return `<span class="sw ${k}"><span class="g" aria-hidden="true">${G[k] ?? '•'}</span>${label ?? t(STATE[k] ?? SW[k] ?? L(k, k))}</span>`; }

  function pending() {
    const out = [];
    if (D.permission) out.push({ tone: 'you', kind: 'perm' });
    D.items.filter((i) => i.state === 'you' && i.gate).forEach((i) => out.push({ tone: 'you', kind: 'gate', i }));
    D.services.filter((s) => s.state === 'approval').forEach((s) => out.push({ tone: 'you', kind: 'cmd', s }));
    D.items.filter((i) => i.state === 'fail').forEach((i) => out.push({ tone: 'fail', kind: 'fail', i }));
    return out;
  }

  // ---------- shell ----------
  function shell(active, body) {
    const n = pending().length;
    const nav = (id, icon, label, extra = '') => `<button type="button" class="nv core" data-go="${id}" ${active === id ? 'aria-current="page"' : ''} title="${esc(label)}">${ic(icon)}<span class="l">${label}</span>${extra}</button>`;
    const sup = (icon, label, extra = '') => `<button type="button" class="nv" data-sup title="${esc(label)}">${ic(icon)}<span class="l">${label}</span>${extra}</button>`;
    const logo = `<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"${C.lang === 'ar' ? '' : ' transform="matrix(-1 0 0 1 64 0)"'}><path d="M28.5 15.5 12.5 32 28.5 48.5" stroke="#0fae9d"/><path d="M50.5 15.5 34.5 32 50.5 48.5" stroke="#5961e8"/></g></svg>`;
    const side = `<nav class="side" aria-label="${T('Main navigation', 'التنقل الرئيسي')}">
      <div class="brand">${logo}<span>YallaFlow</span></div>
      <button type="button" class="pcard" data-sup title="${T('Switch project', 'بدّل المشروع')}"><span class="pav">N<i></i></span><span class="pt"><b>${esc(D.project.name)}</b><span>${c(D.project.branch)} · ${T(`${D.items.filter((i) => i.state !== 'done').length} open`, `${D.items.filter((i) => i.state !== 'done').length} مفتوحة`)}</span></span><span class="chev muted">▾</span></button>
      <div>${nav('workspace', 'ws', T('Workspace', 'مساحة العمل'))}${nav('agents', 'agents', T('Agent Control Center', 'مركز الوكلاء'))}${nav('runtime', 'run', T('Runtime & Services', 'التشغيل والخدمات'))}</div>
      <div><div class="nvh">${T('Supporting', 'مساندة')}</div>
        ${sup('bell', T('Pending actions', 'بانتظارك'), n ? `<span class="n">${n}</span>` : '')}${sup('verify', T('Verification', 'التحقق'))}${sup('know', T('Project knowledge', 'معرفة المشروع'))}${sup('chart', T('Analytics', 'التحليلات'))}${sup('set', T('Settings', 'الإعدادات'))}</div>
      <div class="grow"></div>
      <div class="foot"><span class="kbrow"><span class="kb">Ctrl K</span>${T('Search or jump', 'ابحث أو انتقل')}</span></div></nav>`;
    const tab = (id, icon, label, on, extra = '') => `<button type="button" ${id ? `data-go="${id}"` : 'data-sup'} ${on ? 'aria-current="page"' : ''}>${ic(icon)}<span>${label}</span>${extra}</button>`;
    const tabs = `<nav class="btabs" aria-label="${T('Navigation', 'التنقل')}">${tab('workspace', 'ws', T('Workspace', 'مساحة العمل'), active === 'workspace')}${tab('agents', 'agents', T('Agents', 'الوكلاء'), active === 'agents')}${tab('runtime', 'run', T('Runtime', 'التشغيل'), active === 'runtime')}${tab(null, 'bell', T('Pending', 'بانتظارك'), false, n ? `<span class="n">${n}</span>` : '')}${tab(null, 'menu', T('More', 'المزيد'), false)}</nav>`;
    const mph = `<div class="mphead"><span class="pav">N<i></i></span><b>${esc(D.project.name)}</b><span class="muted small">${c(D.project.branch)}</span></div>`;
    return side + `<main class="main" id="main">${mph}${body}</main>` + tabs;
  }

  // ---------- next action ----------
  function nextAction(scope) {
    const s = D.state;
    if (s === 'empty') return { tone: 'calm', b: T('Start with your first request', 'ابدأ بطلبك الأول'), s: T('Describe what you want changed. Your agent classifies it and takes it through the stations.', 'اكتب ما تريد تغييره. يصنّفه وكيلك ويمرّ به على المحطات.'), btn: T('New work', 'مهمة جديدة') };
    if (D.permission) return { tone: 'you', b: T('Codex asks to run a command on PF-0042', 'يطلب Codex تشغيل أمر على PF-0042'), s: `${c(D.permission.cmd)} · ${T(`auto-denied in ${D.permission.left}`, `يُرفض تلقائيًا بعد ${D.permission.left}`)}`, btn: T('Review the request', 'راجع الطلب'), go: 'agents', key: 'perm.decide' };
    if (s === 'blocked') return { tone: 'you', b: T('Codex stopped at its usage limit', 'توقف Codex عند حد الاستخدام'), s: T('PF-0042 is paused in queue Q-3. Resume when the limit resets, or switch the rest of the queue to Claude Code.', 'PF-0042 متوقفة في الطابور Q-3. استأنف عندما يتجدد الحد، أو حوّل باقي الطابور إلى Claude Code.'), btn: T('Open Agent Control Center', 'افتح مركز الوكلاء'), go: 'agents' };
    if (s === 'failed') return { tone: 'fail', b: T('PF-0042 failed verification and its session crashed', 'فشل التحقق من PF-0042 وتعطلت جلستها'), s: `${c('V-005')} ${T('1 failed: AC-003 English totals moved', 'فشل 1: تغيّر موضع الإجماليات الإنجليزية')}`, btn: T('Open PF-0042', 'افتح PF-0042'), open: 'PF-0042' };
    return { tone: 'you', b: T('Review the specification for PF-0039', 'راجع مواصفات PF-0039'), s: T('Claude Code finished the refund rules specification and waits for your decision. Approval is yours only.', 'أنهى Claude Code مواصفات قواعد الاسترداد وينتظر قرارك. الموافقة قرارك أنت فقط.'), btn: T('Review specification', 'راجع المواصفات'), open: 'PF-0039', key: 'item.gate' };
  }
  function nextBar(scope) {
    const n = nextAction(scope);
    const btn = n.go ? `<button class="btn pri" data-go="${n.go}">${n.btn}</button>` : n.open ? `<button class="btn pri" data-open="${n.open}">${n.btn}</button>` : `<button class="btn pri" data-toast="${esc(n.btn)}">${n.btn}</button>`;
    return `<section class="next ${n.tone}" aria-label="${T('Next action', 'الخطوة التالية')}"><div class="nt"><b>${n.b}${n.key ? mk(n.key) : ''}</b><span>${n.s}</span></div>${btn}</section>`;
  }

  // ---------- workspace ----------
  function summaryRow() {
    const working = D.sessions.filter((s) => s.status === 'working').length;
    const up = D.services.filter((s) => s.state === 'running').length;
    const lv = D.verification[0];
    return `<nav class="sumrow" aria-label="${T('Project status', 'حالة المشروع')}">
      <button data-go="agents"><span class="k">${T('Agents', 'الوكلاء')}</span><span class="v">${D.sessions.length ? (working ? sw('working', T(`${working} working`, `${working} يعمل`)) : sw(D.state === 'failed' ? 'crashed' : 'idle', D.state === 'failed' ? T('Session crashed', 'جلسة متعطلة') : T('None working', 'لا أحد يعمل'))) : `<span class="muted">${T('No sessions', 'لا جلسات')}</span>`}</span></button>
      <button data-go="runtime"><span class="k">${T('Runtime', 'التشغيل')}</span><span class="v">${D.services.length ? `${up} / ${D.services.length} ${T('up', 'يعمل')}${D.services.some((s) => ['failed', 'blocked'].includes(s.state)) ? ` · <span class="sw fail">${T('attention', 'انتباه')}</span>` : ''}` : `<span class="muted">${T('No services yet', 'لا خدمات بعد')}</span>`}</span></button>
      <button data-sup><span class="k">${T('Last verification', 'آخر تحقق')}</span><span class="v">${lv ? `<span class="vb ${lv.ok ? 'ok' : 'no'}">${lv.id} ${lv.ok ? '✓' : '✕'}</span> <span class="muted small">${c(lv.item)} · ${ago(lv.at)}</span>` : `<span class="muted">${T('None yet', 'لا شيء بعد')}</span>`}</span></button>
      <button data-sup><span class="k">${T('Project knowledge', 'معرفة المشروع')}</span><span class="v">${D.project.memory.current} ${T('facts', 'حقيقة')} · <span class="sw you">${T(`${D.project.memory.care} need care`, `${D.project.memory.care} تحتاج مراجعة`)}</span></span></button></nav>`;
  }
  const visible = (i) => (ui.f === 'all' || i.state === ui.f) && (!ui.q || `${i.id} ${t(i.title)}`.toLowerCase().includes(ui.q.toLowerCase()));
  function card(i) {
    const vb = i.verify ? `<span class="vb ${i.verify.ok ? 'ok' : 'no'}">${i.verify.id} ${i.verify.ok ? '✓' : '✕'}</span>` : '';
    const sess = D.sessions.find((s) => s.item === i.id && s.status === 'working');
    return `<article class="card ${ui.sel === i.id ? 'sel' : ''}" data-open="${i.id}" tabindex="0">
      <div class="top"><bdi class="c">${i.id}</bdi><span>· ${t(TYPE[i.type])}</span><span class="grow"></span>${av(i.agent)}<button class="more" data-toast="${T('Open the item actions', 'فتح إجراءات المهمة')}" aria-label="${T('Actions', 'إجراءات')}">⋯</button></div>
      <div class="tt" dir="auto">${t(i.title)}</div>
      ${sess ? `<div class="now">${t(sess.now)}</div>` : ''}
      <div class="meta">${sw(i.state)}${vb}${i.gate ? `<span class="small muted">${t(i.gate)}</span>` : ''}</div>
      ${i.state !== 'done' && i.pct ? `<div class="bar"><i style="width:${i.pct}%"></i></div>` : ''}</article>`;
  }
  function board(list) {
    return `<div class="board">${STATIONS.map((s) => {
      const its = list.filter((i) => i.station === s.k);
      return `<section class="col ${its.length ? '' : 'empty'}" style="--hue:${s.hue}" aria-label="${stName(s.k)}"><div class="ch"><b>${t(s.name)}</b><span class="cnt">${its.length}</span><span class="gv">${t(s.gives)}</span></div><div class="cards">${its.map(card).join('')}</div></section>`;
    }).join('')}</div>`;
  }
  function listView(list) {
    const rows = list.map((i) => `<tr class="row ${ui.sel === i.id ? 'sel' : ''}" data-sel="${i.id}"><td><span class="id">${i.id}</span><span class="tt" dir="auto">${t(i.title)}</span></td><td>${sw(i.state)}</td><td class="hp">${stName(i.station)}</td><td class="hp xo">${t(TYPE[i.type])} · ${i.scope}</td><td class="hp">${av(i.agent)}</td><td class="hp xo muted small">${ago(i.updated)}</td></tr>`).join('');
    const tbl = `<div class="tblwrap"><table class="tbl"><thead><tr><th>${T('Work item', 'المهمة')}</th><th>${T('State', 'الحالة')}</th><th class="hp">${T('Station', 'المحطة')}</th><th class="hp xo">${T('Type', 'النوع')}</th><th class="hp">${T('Agent', 'الوكيل')}</th><th class="hp xo">${T('Updated', 'آخر نشاط')}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    if (!ui.sel) return tbl + `<p class="hint">${T('Select a row to manage it here, or open its full page.', 'اختر صفًا لإدارته هنا، أو افتح صفحتها الكاملة.')} ${mk('item.drawer')}</p>`;
    return `<div class="split"><div>${tbl}</div><aside class="pane" aria-label="${T('Work item', 'المهمة')}">${itemBody(ui.sel, true)}</aside></div>`;
  }
  function viewWorkspace() {
    const list = D.items.filter(visible);
    const head = `<div class="phead"><div class="ph"><h1>${T('Workspace', 'مساحة العمل')}</h1><p class="lede">${D.items.length ? T(`${esc(D.project.name)} · ${D.items.filter((i) => i.state !== 'done').length} open work items across the stations`, `${esc(D.project.name)} · ${D.items.filter((i) => i.state !== 'done').length} مهام مفتوحة على المحطات`) : T('No work yet. Requests enter at New and move through seven stations.', 'لا مهام بعد. تدخل الطلبات من «جديد» وتمر على سبع محطات.')}</p></div>
      <div class="acts"><span class="kbrow"><span class="kb">j</span><span class="kb">k</span>${T('move', 'تنقل')}</span><button class="btn pri" data-toast="${T('New work', 'مهمة جديدة')}">＋ ${T('New work', 'مهمة جديدة')}</button></div></div>`;
    if (!D.items.length) {
      return head + nextBar('ws') + summaryRow() + `<div class="empty-s"><b>${T('Your board is empty', 'لوحتك فارغة')}</b>${T('A request becomes a work item at New, then your agent takes it through Understand, Decide, Change, Verify and Remember to Done.', 'يصبح الطلب مهمة عند «جديد»، ثم يمرّ بها وكيلك على افهم وقرّر ونفّذ وتحقّق وتذكّر حتى «تم».')}<ol class="steps"><li>${T('Write the request in your own words.', 'اكتب الطلب بكلماتك.')}</li><li>${T('Connect an agent (Codex is ready on this machine).', 'اربط وكيلًا (Codex جاهز على هذا الجهاز).')} <button class="lnk" data-go="agents">${T('Agent Control Center', 'مركز الوكلاء')}</button></li><li>${T('Start your app’s services so the agent can check its work.', 'شغّل خدمات تطبيقك ليتحقق الوكيل من عمله.')} <button class="lnk" data-go="runtime">${T('Runtime & Services', 'التشغيل والخدمات')}</button></li></ol></div>` + board([]);
    }
    const chip = (f, label) => `<button class="chipf" data-f="${f}" aria-pressed="${ui.f === f}">${label}</button>`;
    const tools = `<div class="tools"><span class="seg" role="group" aria-label="${T('View', 'العرض')}"><button data-view="board" aria-pressed="${ui.view === 'board'}">${T('Board', 'اللوحة')}</button><button data-view="list" aria-pressed="${ui.view === 'list'}">${T('List', 'القائمة')}</button></span>
      <input type="search" data-q value="${esc(ui.q)}" placeholder="${T('Search by title or ID…', 'ابحث بالاسم أو الرقم…')}" aria-label="${T('Search', 'بحث')}">
      ${chip('all', T('All', 'الكل'))}${chip('you', '◆ ' + T('Waiting for you', 'بانتظارك'))}${chip('fail', '✕ ' + T('Failing', 'به مشكلة'))}${chip('working', '● ' + T('Working', 'يعمل'))}
      <select aria-label="${T('Type', 'النوع')}"><option>${T('All types', 'كل الأنواع')}</option>${Object.values(TYPE).map((x) => `<option>${t(x)}</option>`).join('')}</select>
      <span class="grow"></span><span class="muted small">${list.length} / ${D.items.length}</span></div>`;
    return head + nextBar('ws') + summaryRow() + tools + (ui.view === 'board' ? board(list) : listView(list));
  }

  // ---------- work item (shared by split pane and page) ----------
  function itemData(id) {
    const i = item(id) ?? D.items[0];
    const det = D.detail[i.id] ?? { request: i.title, criteria: [], trace: [{ st: i.station, t: '—', text: L(`At ${i.station}`, `عند ${i.station}`) }], files: [], questions: [] };
    return { i, det, sess: D.sessions.find((s) => s.item === i.id), qpos: D.queue ? D.queue.tasks.findIndex((x) => x.item === i.id) : -1 };
  }
  function nowBanner(i, sess) {
    if (i.id === 'PF-0042' && D.permission) return { tone: 'you', text: T('Codex is waiting for your permission to run the invoice tests.', 'Codex ينتظر إذنك لتشغيل اختبارات الفاتورة.'), btn: T('Allow once', 'اسمح مرة واحدة'), key: 'perm.decide' };
    if (i.state === 'blocked') return { tone: 'you', text: T('Stopped at Codex’s usage limit. Nothing was lost; resume when the limit resets.', 'توقفت عند حد استخدام Codex. لم يضِع شيء؛ استأنف عندما يتجدد الحد.'), btn: T('Resume session', 'استأنف الجلسة'), key: 'session.resume' };
    if (i.state === 'fail') return { tone: 'fail', text: i.verify ? T(`Verification ${i.verify.id} failed. The agent needs to fix it before Remember.`, `فشل التحقق ${i.verify.id}. على الوكيل إصلاحه قبل «تذكّر».`) : T('Failing.', 'به مشكلة.'), btn: sess ? T('Resume and fix', 'استأنف وأصلح') : T('Send back to the agent', 'أعدها للوكيل'), key: 'session.resume' };
    if (i.state === 'you') return { tone: 'you', text: T(`${t(i.gate ?? L('A decision', 'قرار'))} waits for you. Approval needs a note and an explicit tick.`, `${t(i.gate ?? L('A decision', 'قرار'))} بانتظارك. الموافقة تحتاج ملاحظة وتأكيدًا صريحًا.`), btn: T('Review and decide', 'راجع وقرّر'), key: 'item.gate' };
    if (i.state === 'working') return { tone: 'work', text: `${t(sess?.now ?? L('Working', 'يعمل'))}`, btn: T('Open the conversation', 'افتح المحادثة'), key: 'session.steer' };
    if (i.state === 'queued') return { tone: 'calm', text: T(`Queued in ${D.queue?.id ?? 'Q-3'}; it starts when the task before it ends.`, `في الطابور ${D.queue?.id ?? 'Q-3'}؛ تبدأ عندما تنتهي المهمة التي قبلها.`), btn: T('See the queue', 'اعرض الطابور'), go: 'agents', key: 'queue.run' };
    if (i.state === 'done') return { tone: 'calm', text: T('Done and verified.', 'تمت وتم التحقق منها.'), btn: T('Reopen', 'أعد فتحها'), key: 'item.actions' };
    return { tone: 'calm', text: T("The agent's turn. Continue when you're ready.", 'دور الوكيل. تابع عندما تكون جاهزًا.'), btn: T('Continue', 'تابع'), key: 'session.continue' };
  }
  function actionsMenu() {
    const a = (label, key) => { const dis = unsupported(key); return `<button type="button" ${dis ? 'disabled' : `data-toast="${esc(label)}"`} title="${esc(YF.cap(key).note)}">${label}${mk(key)}</button>`; };
    return `<details class="menu"><summary class="btn">${T('Actions', 'إجراءات')} ▾</summary><div class="mp" role="menu">
      <div class="mh">${T('Available today', 'متاحة اليوم')}</div>${a(T('Make active', 'اجعلها النشطة'), 'item.actions')}${a(T('Advance', 'تقدّم'), 'item.actions')}${a(T('Revise the request', 'عدّل الطلب'), 'item.actions')}${a(T('Put on hold', 'أوقف مؤقتًا'), 'item.actions')}${a(T('Close without delivery', 'أغلق دون تسليم'), 'item.actions')}${a(T('Reopen', 'أعد فتحها'), 'item.actions')}
      <hr><div class="mh">${T('Not available yet', 'غير متاحة بعد')}</div>${a(T('Assign to an agent', 'أسند إلى وكيل'), 'item.assign')}${a(T('View the diff', 'اعرض الفروق'), 'item.diff')}${a(T('Run in a parallel lane', 'شغّل في مسار متوازٍ'), 'queue.parallel')}</div></details>`;
  }
  function itemBody(id, compact) {
    const { i, det, sess, qpos } = itemData(id);
    const cur = STATIONS.findIndex((s) => s.k === i.station);
    const life = `<div class="life" aria-label="${T('Lifecycle', 'دورة الحياة')}">${STATIONS.map((s, k) => `<div class="s ${k < cur || i.state === 'done' ? 'done' : k === cur ? 'cur' : ''}" style="--hue:${s.hue}"><i></i><span>${t(s.name)}</span></div>`).join('')}</div>`;
    const trace = `<ul class="tl trace">${det.trace.map((x) => `<li><span class="tm">${x.t}</span><span class="ty" style="color:${stHue(x.st)}">◆</span><span>${t(x.text)} <span class="faint small">· ${stName(x.st)}</span></span></li>`).join('')}</ul>`;
    const nb = nowBanner(i, sess);
    const nbBtn = nb.go ? `<button class="btn pri" data-go="${nb.go}">${nb.btn}</button>` : `<button class="btn pri" data-toast="${esc(nb.btn)}">${nb.btn}</button>`;
    const now = `<section class="next ${nb.tone}"><div class="nt"><b>${T('Now', 'الآن')}</b><span>${nb.text}</span></div>${nbBtn}${mk(nb.key)}</section>`;
    const perm = i.id === 'PF-0042' && D.permission ? permCard() : '';
    const exec = `<dl class="dl">
      <dt>${T('Session', 'الجلسة')}</dt><dd>${sess ? `${av(sess.agent)} ${agentName(sess.agent)} · ${sw(sess.status)} <span class="muted small">· ${T('since', 'منذ')} ${ago(sess.since).replace(/^قبل /, '').replace(/ ago$/, '')}</span>` : `<span class="muted">${T('No session on this item', 'لا جلسة على هذه المهمة')}</span>`}</dd>
      <dt>${T('Agent', 'الوكيل')}</dt><dd>${T('Chosen per project or per run', 'يُختار لكل مشروع أو لكل تشغيل')} <button class="btn sm" disabled title="${esc(YF.cap('item.assign').note)}">${T('Assign', 'أسند')}</button>${mk('item.assign')}</dd>
      <dt>${T('Queue', 'الطابور')}</dt><dd>${qpos >= 0 ? `${c(D.queue.id)} · ${T(`${qpos + 1} of ${D.queue.tasks.length}`, `${qpos + 1} من ${D.queue.tasks.length}`)} ${sw(D.queue.tasks[qpos].state)}` : `<span class="muted">${T('Not in a queue', 'ليست في طابور')}</span>`}${mk('queue.run')}</dd>
      <dt>${T('Mode', 'الوضع')}</dt><dd>${sess?.mode ? `${c(sess.mode)} <span class="muted small">${T('can edit files in the project', 'يعدّل ملفات المشروع')}</span>` : '<span class="muted">—</span>'}</dd>
      <dt>${T('Branch · worktree', 'الفرع · نسخة العمل')}</dt><dd>${c(sess?.branch ?? D.project.branch)} · ${t(sess?.where ?? L('Main checkout', 'النسخة الرئيسية'))}${mk('item.branch')}</dd></dl>`;
    const appr = i.gate ? `<p>${sw('you')} ${t(i.gate)}</p>` : det.criteria.length ? `<ul class="flist">${det.criteria.map((a) => `<li><bdi class="c">${a.id}</bdi><span>${t(a.text)}</span><span class="grow"></span>${D.state === 'failed' && a.id === 'AC-003' ? sw('fail', T('contradicts', 'يتعارض')) : `<span class="muted small">${T('not assessed yet', 'لم يُقيّم بعد')}</span>`}</li>`).join('')}</ul>` : `<p class="muted">${T('No review gate on this bounded item.', 'لا بوابة مراجعة على هذه المهمة المحدودة.')}</p>`;
    const ver = D.verification.filter((v) => v.item === i.id);
    const verH = ver.length ? `<ul class="flist">${ver.map((v) => `<li><span class="vb ${v.ok ? 'ok' : 'no'}">${v.id} ${v.ok ? '✓' : '✕'}</span>${c(v.cmd)}<span class="grow"></span><span class="muted small">${ago(v.at)}</span></li>${v.summary ? `<li class="small" style="color:var(--fail)">${t(v.summary)}</li>` : ''}`).join('')}</ul>` : `<p class="muted">${T('No run yet. Verification runs after Change.', 'لا تشغيل بعد. يأتي التحقق بعد «نفّذ».')}</p>`;
    const files = det.files.length ? `<ul class="flist">${det.files.map((f) => `<li>${c(f)}</li>`).join('')}</ul><p class="small muted">${T('Paths only.', 'المسارات فقط.')} <button class="btn sm" disabled>${T('View diff', 'اعرض الفروق')}</button>${mk('item.diff')}</p>` : `<p class="muted">${T('No changed files yet.', 'لا ملفات تغيّرت بعد.')}</p>`;
    const act = sess ? `<ul class="tl">${sess.activity.map((x) => `<li class="${x.k}"><span class="tm">${x.t}</span><span class="ty">${{ turn: '▸', tool: '·', perm: '◆', gate: '◇' }[x.k] ?? '·'}</span><span>${t(x.text)}</span></li>`).join('')}</ul>` : `<p class="muted">${T('No agent activity recorded on this item.', 'لا نشاط للوكيل على هذه المهمة.')}</p>`;
    const head = `<div class="ihead"><div class="meta"><bdi class="c">${i.id}</bdi> · ${t(TYPE[i.type])} · ${i.scope} · ${sw(i.state)}</div>${compact ? `<h2 dir="auto">${t(i.title)}</h2>` : `<h1 dir="auto">${t(i.title)}</h1>`}</div>`;
    const sec = (title, body, key = '') => `<section class="sec"><div class="sech"><h2>${title}${key ? mk(key) : ''}</h2></div><div class="body">${body}</div></section>`;
    if (compact) {
      return `<div class="paneh"><div class="grow">${head}</div><button class="btn sm" data-open="${i.id}">${T('Full page', 'الصفحة الكاملة')} ↗</button><button class="btn sm ghost" data-close aria-label="${T('Close', 'إغلاق')}">✕</button></div>${life}${now}${perm}
        ${sec(T('Agent & execution', 'الوكيل والتنفيذ'), exec)}${sec(T('Approvals & criteria', 'الموافقات والمعايير'), appr, 'item.gate')}${sec(T('Verification', 'التحقق'), verH)}<div class="acts" style="margin-top:16px">${actionsMenu()}</div>`;
    }
    return `<div class="phead"><div class="ph"><div class="crumb"><button class="lnk" data-go="workspace">${T('Workspace', 'مساحة العمل')}</button> / ${i.id}</div>${head}</div><div class="acts">${actionsMenu()}</div></div>
      ${life}<div class="trace-wrap">${trace}</div>${now}${perm}
      <div class="cols2"><div>${sec(T('Request', 'الطلب'), `<p dir="auto">${t(det.request)}</p>`)}${sec(T('Approvals & criteria', 'الموافقات والمعايير'), appr, 'item.gate')}${sec(T('Verification', 'التحقق'), verH)}${sec(T('Changed files', 'الملفات المتغيرة'), files)}</div>
      <div>${sec(T('Agent & execution', 'الوكيل والتنفيذ'), exec)}${sec(T('Activity', 'النشاط'), act)}${sess ? sec(T('Steer the agent', 'وجّه الوكيل'), steerBox(sess), 'session.steer') : ''}</div></div>`;
  }
  function viewItem() {
    if (!D.items.length) return `<div class="phead"><div class="ph"><div class="crumb"><button class="lnk" data-go="workspace">${T('Workspace', 'مساحة العمل')}</button></div><h1>${T('No work item yet', 'لا مهمة بعد')}</h1><p class="lede">${T('Each work item gets this page: its lifecycle, the agent working on it, approvals, verification, changed files and the actions you can take.', 'تحصل كل مهمة على هذه الصفحة: دورة حياتها، والوكيل الذي يعمل عليها، والموافقات، والتحقق، والملفات المتغيرة، والإجراءات المتاحة لك.')}</p></div></div>${nextBar('item')}`;
    return itemBody(ui.item, false);
  }

  // ---------- agent control center ----------
  function permCard() {
    const p = D.permission;
    return `<div class="call you"><h3>${T('Codex asks to run a command', 'يطلب Codex تشغيل أمر')}${mk('perm.decide')}</h3><span class="small muted">${t(p.why)} · ${c(p.item)} · ${T('folder', 'المجلد')} ${c(p.cwd)}</span><code class="cmd">${esc(p.cmd)}</code>
      <span class="small" style="color:var(--you)">${T(`Auto-denied in ${p.left} if you do not answer.`, `يُرفض تلقائيًا بعد ${p.left} إن لم تجب.`)}</span>
      <div class="acts"><button class="btn pri" data-toast="${T('Allow once', 'اسمح مرة واحدة')}">${T('Allow once', 'اسمح مرة واحدة')}</button><button class="btn" data-toast="${T('Allow for this session', 'اسمح طوال الجلسة')}">${T('Allow for this session', 'اسمح طوال الجلسة')}</button><button class="btn danger" data-toast="${T('Deny', 'ارفض')}">${T('Deny', 'ارفض')}</button></div></div>`;
  }
  function steerBox(s) {
    if (s.agent === 'claude' && D.state === 'blocked') return `<p class="hint">${T('Claude Code is in Terminal mode: copy the message and paste it into your terminal.', 'Claude Code في وضع نافذة الأوامر: انسخ الرسالة والصقها في نافذة الأوامر.')}</p><button class="btn sm" data-toast="${T('Copy message', 'انسخ الرسالة')}">${T('Copy message', 'انسخ الرسالة')}</button>`;
    return `<textarea class="steer" placeholder="${T('Message the agent. It reads it after the current step.', 'اكتب للوكيل. يقرأ رسالتك بعد الخطوة الحالية.')}"></textarea><div class="acts" style="margin-top:6px"><button class="btn sm pri" data-toast="${T('Send', 'أرسل')}">${T('Send', 'أرسل')}</button><span class="muted small">${T('Sent to the open session', 'تُرسل إلى الجلسة المفتوحة')}</span></div>`;
  }
  function ledgerRows() {
    const rows = [];
    D.sessions.forEach((s) => {
      const i = item(s.item);
      const grp = s.status === 'needs-you' || (s.status === 'connected' && i?.state === 'you') ? 'you' : s.status === 'working' ? 'run' : 'idle';
      rows.push({ grp, s, i, key: s.id });
    });
    (D.queue?.tasks ?? []).filter((x) => x.state === 'queued').forEach((x) => rows.push({ grp: 'queue', s: { id: 'q-' + x.item, agent: D.queue.provider, status: 'queued', where: L('Main checkout', 'النسخة الرئيسية'), branch: 'main', since: '—', now: L(`Waits in ${D.queue.id}`, `ينتظر في ${D.queue.id}`), activity: [], rules: [] }, i: item(x.item), key: 'q-' + x.item }));
    return rows;
  }
  function sessionPane(r) {
    const { s, i } = r;
    const codex = s.agent === 'codex';
    const queued = s.status === 'queued';
    const ctrls = queued ? `${ctl(T('Move up', 'إلى الأعلى'), 'queue.run')} ${ctl(T('Skip', 'تخطَّ'), 'queue.run')}`
      : codex ? `${s.status === 'working' || s.status === 'needs-you' ? ctl(T('Stop turn', 'أوقف الدور'), 'session.stop') + ' ' + ctl(T('End session', 'أنهِ الجلسة'), 'session.stop', { cls: 'danger' }) : ctl(T('Resume', 'استأنف'), 'session.resume', { cls: 'pri' })} ${ctl(T('Continue', 'تابع'), 'session.continue')}`
        : `${ctl(T('Send message', 'أرسل رسالة'), 'session.steer')} <button class="btn" disabled title="${T('Claude Code runs in your terminal; the console cannot stop it.', 'يعمل Claude Code في نافذة الأوامر لديك؛ لا يستطيع الكونسول إيقافه.')}">${T('Stop', 'أوقف')}</button>`;
    const reason = s.stopReason === 'usage_limit' ? `<div class="call you"><h3>${T('Usage limit reached', 'وصل حد الاستخدام')}</h3><span class="small">${T('The session stopped cleanly. Queue Q-3 paused after this task. Resume when the limit resets, or switch the rest of the queue to Claude Code.', 'توقفت الجلسة بسلام. توقف الطابور Q-3 بعد هذه المهمة. استأنف عندما يتجدد الحد، أو حوّل باقي الطابور إلى Claude Code.')}</span><div class="acts">${ctl(T('Resume', 'استأنف'), 'session.resume', { cls: 'pri' })}${ctl(T('Switch the rest to Claude Code', 'حوّل الباقي إلى Claude Code'), 'queue.run')}</div></div>`
      : s.status === 'crashed' ? `<div class="call fail"><h3>${T('The session crashed', 'تعطلت الجلسة')}</h3><code class="cmd">codex-acp exited (code 1)</code><div class="acts">${ctl(T('Resume', 'استأنف'), 'session.resume', { cls: 'pri' })}${ctl(T('Retry the task', 'أعد المحاولة'), 'queue.run')}</div></div>` : '';
    const rules = s.rules.length ? `<ul class="flist">${s.rules.map((x) => `<li><span>${t(x.text)}</span><span class="grow"></span><button class="btn sm" data-toast="${T('Stop rule', 'أوقف القاعدة')}">${T('Stop', 'أوقف')}</button></li>`).join('')}</ul><p class="hint g">${T('Rules last for this session only and are never saved.', 'القواعد لهذه الجلسة فقط ولا تُحفظ.')}</p>` : `<p class="muted small">${T('No session rules. Every request asks you.', 'لا قواعد للجلسة. كل طلب يسألك.')}</p>`;
    const act = s.activity.length ? `<ul class="tl">${s.activity.map((x) => `<li class="${x.k}"><span class="tm">${x.t}</span><span class="ty">${{ turn: '▸', tool: '·', perm: '◆', gate: '◇' }[x.k] ?? '·'}</span><span>${t(x.text)}</span></li>`).join('')}${s.status === 'working' ? `<li class="turn"><span class="tm">${T('now', 'الآن')}</span><span class="ty">●</span><span class="now">${t(s.now)}</span></li>` : ''}</ul>` : `<p class="muted small">${T('No activity yet.', 'لا نشاط بعد.')}</p>`;
    return `<div class="paneh"><div class="grow"><div class="ihead"><div class="meta">${av(s.agent)} ${agentName(s.agent)} · ${sw(s.status)} · ${t(s.where)}</div><h2 dir="auto">${i ? `<bdi class="c">${i.id}</bdi> ${t(i.title)}` : T('Project conversation', 'محادثة المشروع')}</h2></div></div>${i ? `<button class="btn sm" data-open="${i.id}">${T('Work item', 'المهمة')} ↗</button>` : ''}<button class="btn sm ghost" data-closes aria-label="${T('Close', 'إغلاق')}">✕</button></div>
      <dl class="dl"><dt>${T('Station', 'المحطة')}</dt><dd>${i ? stName(i.station) : '—'}</dd><dt>${T('Branch · worktree', 'الفرع · نسخة العمل')}</dt><dd>${c(s.branch)} · ${t(s.where)}</dd><dt>${T('Mode', 'الوضع')}</dt><dd>${s.mode ? c(s.mode) : `<span class="muted">${T('set in your terminal', 'يُضبط في نافذة الأوامر')}</span>`}</dd><dt>${T('Last event', 'آخر حدث')}</dt><dd>${ago(s.since)} <span class="muted small">${T('stale after 30 min of silence', 'تُعدّ راكدة بعد 30 د صمت')}</span>${mk('session.stale')}</dd></dl>
      ${reason}${r.s.id === 's-codex-1' && D.permission ? permCard() : ''}
      ${reason ? '' : `<div class="acts" style="margin:12px 0">${ctrls}</div>`}
      <section class="sec"><div class="sech"><h2>${T('Activity', 'النشاط')}</h2></div><div class="body">${act}</div></section>
      ${queued ? '' : `<section class="sec"><div class="sech"><h2>${T('Session rules', 'قواعد الجلسة')}${mk('perm.rules')}</h2></div><div class="body">${rules}</div></section><section class="sec"><div class="sech"><h2>${T('Steer', 'وجّه')}${mk('session.steer')}</h2></div><div class="body">${steerBox(s)}</div></section>`}`;
  }
  function summarySentence() {
    if (!D.sessions.length) return T('No agent is working on this project. Codex is installed and ready; Claude Code is not connected to this project.', 'لا وكيل يعمل على هذا المشروع. Codex مثبّت وجاهز؛ Claude Code غير مربوط بهذا المشروع.');
    const parts = D.sessions.map((s) => {
      const n = `<b>${agentName(s.agent)}</b>`;
      const id = c(s.item);
      if (s.status === 'working') return T(`${n} is working on ${id}`, `${n} يعمل على ${id}`);
      if (s.status === 'needs-you') return T(`${n} waits for your permission on ${id}`, `${n} ينتظر إذنك على ${id}`);
      if (s.status === 'crashed') return T(`${n} crashed on ${id}`, `تعطل ${n} على ${id}`);
      if (s.stopReason) return T(`${n} stopped at its usage limit on ${id}`, `توقف ${n} عند حد الاستخدام على ${id}`);
      return T(`${n} waits for your review on ${id}`, `${n} ينتظر مراجعتك على ${id}`);
    });
    const q = D.queue?.tasks.filter((x) => x.state === 'queued').length;
    return parts.join(T('; ', '؛ ')) + (q ? T(`; ${q} more queued in ${c(D.queue.id)}.`, `؛ و${q === 2 ? 'مهمتان أخريان' : `${q} مهام أخرى`} في الطابور ${c(D.queue.id)}.`) : '.');
  }
  function viewAgents() {
    const rows = ledgerRows();
    if (ui.sess === undefined || (ui.sess && !rows.some((r) => r.key === ui.sess))) ui.sess = rows[0]?.key ?? null;
    const GR = [['you', T('Needs you', 'بانتظارك')], ['run', T('Running', 'يعمل')], ['queue', T('Queued', 'في الطابور')], ['idle', T('Idle or stopped', 'خامل أو متوقف')]];
    const cols = expert() ? 7 : 5;
    const body = GR.map(([g, label]) => { const rs = rows.filter((r) => r.grp === g); if (!rs.length) return ''; return `<tr class="grp"><td colspan="${cols}">${label}<span class="cnt">${rs.length}</span></td></tr>` + rs.map((r) => `<tr class="row ${ui.sess === r.key ? 'sel' : ''}" data-sess="${r.key}">
      <td class="agc">${av(r.s.agent)} <span class="hp">${agentName(r.s.agent)}</span></td><td>${sw(r.s.status)}</td>
      <td>${r.i ? `<span class="id">${r.i.id}</span><span class="tt" dir="auto">${t(r.i.title)}</span>` : '—'}<div class="small ${r.s.status === 'working' ? 'now' : 'muted'}">${t(r.s.now)}</div></td>
      <td class="hp">${r.i ? stName(r.i.station) : '—'}</td>
      ${expert() ? `<td class="hp">${c(r.s.branch)}<div class="small muted">${t(r.s.where)}</div></td><td class="hp muted small">${ago(r.s.since)}</td>` : ''}
      <td><div class="ra">${r.s.status === 'working' && r.s.agent === 'codex' ? `<button class="btn sm" data-toast="${T('Stop turn', 'أوقف الدور')}">${T('Stop', 'أوقف')}</button>` : ''}${r.s.status === 'needs-you' ? `<button class="btn sm pri" data-sess="${r.key}">${T('Decide', 'قرّر')}</button>` : ''}${r.s.stopReason || r.s.status === 'crashed' ? `<button class="btn sm pri" data-toast="${T('Resume', 'استأنف')}">${T('Resume', 'استأنف')}</button>` : ''}</div></td></tr>`).join(''); }).join('');
    const ledger = rows.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>${T('Agent', 'الوكيل')}</th><th>${T('Status', 'الحالة')}</th><th>${T('Work item · now doing', 'المهمة · يفعل الآن')}</th><th class="hp">${T('Station', 'المحطة')}</th>${expert() ? `<th class="hp">${T('Branch · worktree', 'الفرع · نسخة العمل')}</th><th class="hp">${T('Last event', 'آخر حدث')}</th>` : ''}<th></th></tr></thead><tbody>${body}</tbody></table></div>`
      : `<div class="empty-s"><b>${T('No sessions yet', 'لا جلسات بعد')}</b>${T('Start Codex on a work item from the Workspace, or connect Claude Code below. One session runs per checkout today.', 'ابدأ Codex على مهمة من مساحة العمل، أو اربط Claude Code بالأسفل. تعمل جلسة واحدة لكل نسخة اليوم.')}<div class="acts" style="margin-top:10px">${ctl(T('Start a Codex session', 'ابدأ جلسة Codex'), 'session.start', { cls: 'pri' })}${ctl(T('Connect Claude Code', 'اربط Claude Code'), 'agent.connect')}</div></div>`;
    const sel = rows.find((r) => r.key === ui.sess);
    const top = `<div class="phead"><div class="ph"><h1>${T('Agent Control Center', 'مركز الوكلاء')}</h1><p class="lede">${summarySentence()}</p></div><div class="acts"><span class="kbrow"><span class="kb">j</span><span class="kb">k</span>${T('move', 'تنقل')} <span class="kb">↵</span>${T('open', 'افتح')}</span>${ctl(T('New session', 'جلسة جديدة'), 'session.start')}</div></div>`;
    const hint = `<p class="hint g">${T('Who is doing what, right now. Select a row to see its activity and controls.', 'من يفعل ماذا الآن. اختر صفًا لترى نشاطه وأدوات التحكم.')}</p>`;
    const main = sel ? `<div class="split"><div>${hint}${ledger}</div><aside class="pane" aria-label="${T('Session', 'الجلسة')}">${sessionPane(sel)}</aside></div>` : hint + ledger;
    return top + (D.permission && !sel ? permCard() : '') + main + machineSections();
  }
  function machineSections() {
    const isOpen = (k, def) => (ui.open[k] ?? def) ? 'open' : '';
    const ag = D.agents.map((a) => `<tr><td><b>${a.name}</b> <span class="muted small">${t(a.support)}</span></td><td>${c(a.version)}</td><td>${sw(a.signedIn ? 'ok' : 'stopped', t(a.account))}</td><td class="hp small muted">${t(a.control)}</td><td><div class="ra">${a.id === 'codex' ? `${ctl(T('Verify', 'تحقّق'), 'agent.install', { cls: 'sm' })}` : `<span class="muted small">${T('Install in your terminal', 'ثبّته من نافذة الأوامر')}</span>`}</div></td></tr>`).join('');
    const pj = D.agents.map((a) => { const p = a.project; const ch = a.id === 'claude' ? (p.channel === 'connected' ? sw('connected', T(`Channel connected · last hook ${p.lastHook} ago`, `القناة متصلة · آخر إشارة قبل ${p.lastHook}`)) : p.channel === 'terminal' ? sw('changed', T('Terminal mode: no reply to the connection check — copy and paste', 'وضع نافذة الأوامر: لا رد على فحص الاتصال — انسخ والصق')) : sw('stopped', T('Not connected to this project', 'غير مربوط بهذا المشروع'))) : sw('ok', t(p.modeLabel));
      return `<tr><td><b>${a.name}</b></td><td>${p.enabled ? `${c(p.file)} <span class="muted small">${t(p.block)}</span>` : `<span class="muted">${T('Off for this project', 'متوقف لهذا المشروع')}</span>`}</td><td>${ch}</td><td><div class="ra">${a.id === 'claude' ? ctl(p.channel === 'connected' ? T('Disconnect', 'افصل') : T('Connect', 'اربط'), 'agent.connect', { cls: 'sm' }) : ''}</div></td></tr>`; }).join('');
    const q = D.queue;
    const qb = q ? `<p class="small">${c(q.id)} · ${agentName(q.provider)} · ${sw(q.state === 'running' ? 'working' : 'interrupted', q.state === 'running' ? T('Running', 'يعمل') : T('Paused', 'متوقف مؤقتًا'))}</p><table class="tbl"><tbody>${q.tasks.map((x, k) => `<tr><td class="muted c">${k + 1}</td><td><span class="id">${x.item}</span>${t(item(x.item)?.title ?? '')}</td><td>${sw(x.state)}</td><td><div class="ra"><button class="btn sm ghost" data-toast="↑" ${k === 0 ? 'disabled' : ''}>↑</button><button class="btn sm ghost" data-toast="↓" ${k === q.tasks.length - 1 ? 'disabled' : ''}>↓</button>${x.state === 'failed' || x.state === 'interrupted' ? `<button class="btn sm" data-toast="${T('Retry', 'أعد المحاولة')}">${T('Retry', 'أعد المحاولة')}</button>` : ''}<button class="btn sm ghost" data-toast="${T('Skip', 'تخطَّ')}">${T('Skip', 'تخطَّ')}</button></div></td></tr>`).join('')}</tbody></table>
      <div class="acts" style="margin-top:10px">${q.state === 'running' ? ctl(T('Pause after current', 'أوقف بعد الحالية'), 'queue.run') : ctl(T('Continue queue', 'تابع الطابور'), 'queue.run', { cls: 'pri' })}${ctl(T('Cancel after current', 'ألغِ بعد الحالية'), null)}${ctl(T('Switch the rest to Claude Code', 'حوّل الباقي إلى Claude Code'), null)}</div>`
      : `<p class="muted">${T('No queue. Select several items in the Workspace list to run them one after another.', 'لا طابور. اختر عدة مهام من قائمة مساحة العمل لتعمل واحدة بعد الأخرى.')}</p>${ctl(T('Run several in parallel', 'شغّل عدة مهام بالتوازي'), 'queue.parallel')}`;
    const wt = `<table class="tbl"><tbody>${D.worktrees.map((w) => `<tr><td>${c(w.path)}</td><td>${c(w.branch)}</td><td class="small ${w.disabled ? 'muted' : ''}">${t(w.kind)}</td><td class="small muted">${t(w.note)}</td><td>${w.disabled ? mk('queue.parallel') : ''}</td></tr>`).join('')}</tbody></table>
      <p class="hint">${T('One session per checkout today. Several sessions per agent need parallel lanes, which are off in this release.', 'جلسة واحدة لكل نسخة اليوم. تعدد الجلسات لكل وكيل يحتاج المسارات المتوازية، وهي متوقفة في هذا الإصدار.')}${mk('session.multi')}</p><div class="acts">${ctl(T('Review & merge', 'راجع وادمج'), null)}${ctl(T('Merge automatically', 'ادمج تلقائيًا'), 'merge.auto')}</div>`;
    const sec = (k, def, title, body, key) => `<details class="sec" data-sec="${k}" ${isOpen(k, def)}><summary><h2>${title}${key ? mk(key) : ''}</h2></summary><div class="body">${body}</div></details>`;
    return sec('queue', true, T('Queue', 'الطابور'), qb, 'queue.run')
      + sec('machine', D.state === 'empty', T('Agents on this machine', 'الوكلاء على هذا الجهاز'), `<p class="hint g">${T('What is installed here and signed in. Codex can be installed and checked from the console.', 'ما المثبّت هنا ومسجّل الدخول. يمكن تثبيت Codex وفحصه من الكونسول.')}</p><div class="tblwrap"><table class="tbl"><tbody>${ag}</tbody></table></div>`, 'agent.detect')
      + sec('project', D.state === 'empty' || D.state === 'blocked', T('Connected to this project', 'مربوط بهذا المشروع'), `<div class="tblwrap"><table class="tbl"><tbody>${pj}</tbody></table></div>`, 'agent.connect')
      + sec('wt', false, T('Worktrees & lanes', 'نسخ العمل والمسارات'), wt, 'queue.parallel');
  }

  // ---------- runtime ----------
  function svcState(s) {
    if (s.state === 'blocked') return sw('blocked', T(`Waiting for ${s.blockedBy}`, `ينتظر ${s.blockedBy}`));
    if (s.state === 'failed') return sw('failed', T(`Failed (exit ${s.exit})`, `فشل (الرمز ${s.exit})`));
    return sw(s.state);
  }
  function viewRuntime() {
    const S = D.services;
    const up = S.filter((s) => s.state === 'running').length;
    const web = S.find((s) => s.id === 'web');
    let sentence;
    if (!S.length) sentence = T('No services yet. YallaFlow found what your project can run; add the ones you want. New services start untrusted.', 'لا خدمات بعد. وجد YallaFlow ما يمكن لمشروعك تشغيله؛ أضف ما تريد. الخدمات الجديدة تبدأ غير موثوقة.');
    else if (D.state === 'blocked') sentence = T('<b>The app is down.</b> PostgreSQL is stopped, so API and Web wait for it.', '<b>التطبيق متوقف.</b> PostgreSQL متوقف، لذلك ينتظره API وWeb.');
    else if (D.state === 'failed') sentence = T('<b>Web failed to start:</b> port 5173 is already in use. API is up.', '<b>فشل تشغيل Web:</b> المنفذ 5173 مستخدم بالفعل. API يعمل.');
    else sentence = T(`<b>The app is up.</b> ${up} of ${S.length} services running; the queue worker waits for your approval because its command changed.`, `<b>التطبيق يعمل.</b> ${up} من ${S.length} خدمات تعمل؛ عامل الطابور ينتظر موافقتك لأن أمره تغيّر.`);
    const head = `<div class="phead"><div class="ph"><h1>${T('Runtime & Services', 'التشغيل والخدمات')}</h1><p class="lede">${sentence}</p></div>
      <div class="acts">${S.length ? `${web?.state === 'running' ? `<button class="btn pri" data-toast="${T('Open the app', 'افتح التطبيق')}">${T('Open app', 'افتح التطبيق')} ↗</button>` : `<button class="btn pri" disabled>${T('Open app', 'افتح التطبيق')}</button>`}${mk('run.open')}${ctl(T('Start all', 'شغّل الكل'), 'run.lifecycle')}${ctl(T('Stop project', 'أوقف المشروع'), null)}` : ctl(T('Analyze again', 'حلّل من جديد'), 'run.discover', { cls: 'pri' })}</div></div>`;
    const banner = D.state === 'blocked' ? `<section class="next you"><div class="nt"><b>${T('Start PostgreSQL first', 'شغّل PostgreSQL أولًا')}</b><span>${T('API depends on db and redis; Web depends on API. Starting API starts what it depends on, in order.', 'API يعتمد على db وredis؛ وWeb يعتمد على API. تشغيل API يشغّل ما يعتمد عليه بالترتيب.')}</span></div><button class="btn pri" data-toast="${T('Start PostgreSQL', 'شغّل PostgreSQL')}">${T('Start PostgreSQL', 'شغّل PostgreSQL')}</button></section>`
      : D.state === 'failed' ? `<section class="next fail"><div class="nt"><b>${T('Port 5173 is already in use', 'المنفذ 5173 مستخدم بالفعل')}</b><span>${T('Another program holds the port. Change Web’s port, or stop the other program and restart.', 'برنامج آخر يحجز المنفذ. غيّر منفذ Web، أو أوقف البرنامج الآخر وأعد التشغيل.')}</span></div><button class="btn pri" data-toast="${T('Change port', 'غيّر المنفذ')}">${T('Change port', 'غيّر المنفذ')}</button><button class="btn" data-toast="${T('Restart', 'أعد التشغيل')}">${T('Restart', 'أعد التشغيل')}</button></section>`
        : D.state === 'approval' ? `<section class="next you"><div class="nt"><b>${T('The queue worker needs your approval', 'عامل الطابور يحتاج موافقتك')}</b><span>${T('Its command changed since you trusted it. See exactly what will run before you approve.', 'تغيّر أمره منذ وثقت به. اطّلع على ما سيعمل بالضبط قبل الموافقة.')}</span></div><button class="btn pri" data-tab="trust">${T('Review', 'راجع')}</button></section>` : '';
    if (!S.length) return head + discoveryPanel(true);
    const groups = [...new Set(S.map((s) => s.group))];
    const gl = (g) => (g.startsWith('compose') ? `${T('Docker Compose', 'Docker Compose')} · ${c(g.replace('compose: ', ''))}` : g === 'app' ? T('App processes', 'عمليات التطبيق') : T('Tools', 'أدوات'));
    const cols = expert() ? 8 : 6;
    const rows = groups.map((g) => `<tr class="grp"><td colspan="${cols}">${gl(g)}${g.startsWith('compose') ? `<span class="cnt">${T('shared · never stopped by Stop project', 'مشتركة · لا يوقفها «أوقف المشروع»')}</span>${mk('run.shared')}` : ''}</td></tr>` + S.filter((s) => s.group === g).map((s) => {
      const acts = s.state === 'running' ? `${s.open ? `<button class="btn sm" data-toast="Open ${esc(s.open)}">${T('Open', 'افتح')} ↗</button>` : ''}<button class="btn sm" data-toast="${T('Restart', 'أعد التشغيل')}">${T('Restart', 'أعد التشغيل')}</button><button class="btn sm ghost" data-toast="${T('Stop', 'أوقف')}">${T('Stop', 'أوقف')}</button>`
        : s.state === 'outside' ? `${s.open ? `<button class="btn sm" data-toast="Open">${T('Open', 'افتح')} ↗</button>` : ''}<span class="muted small">${T('started elsewhere', 'بدأ من مكان آخر')}</span>`
          : s.trust === 'changed' ? `<button class="btn sm pri" data-tab="trust">${T('Review & trust', 'راجع ووثّق')}</button>` : `<button class="btn sm pri" data-toast="${T('Start', 'شغّل')}">${T('Start', 'شغّل')}</button>`;
      return `<tr class="row" data-log="${s.id}"><td><b>${esc(s.name)}</b>${expert() ? `<div class="small muted">${c(s.id)}</div>` : ''}</td><td>${svcState(s)}</td><td class="nw">${s.port ? `<span class="dot ${s.listening && ['running', 'outside'].includes(s.state) ? 'on' : 'off'}"></span>${c(':' + s.port)}` : '<span class="muted">—</span>'}</td>
        <td class="hp small">${s.dependsOn?.length ? s.dependsOn.map((x) => c(x)).join(' ') : '<span class="muted">—</span>'}</td><td class="hp">${sw(s.trust)}</td>${expert() ? `<td class="hp small muted">${s.kind}</td><td class="hp">${c(s.cmd)}</td>` : ''}<td><div class="ra">${acts}</div></td></tr>`;
    }).join('')).join('');
    const table = `<div class="tblwrap"><table class="tbl"><thead><tr><th>${T('Service', 'الخدمة')}</th><th>${T('State', 'الحالة')}</th><th>${T('Port', 'المنفذ')}</th><th class="hp">${T('Depends on', 'يعتمد على')}</th><th class="hp">${T('Trust', 'الثقة')}${mk('run.trust')}</th>${expert() ? `<th class="hp">${T('Kind', 'النوع')}</th><th class="hp">${T('Command', 'الأمر')}</th>` : ''}<th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
    const TB = [['logs', T('Logs', 'السجلات')], ['discovery', T('Discovery', 'الاكتشاف')], ['trust', T('Trust & approvals', 'الثقة والموافقات')], ['advanced', T('Advanced', 'متقدم')]];
    const tabs = `<div class="tabs" role="tablist">${TB.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${ui.tab === k}">${l}${k === 'trust' && S.some((s) => s.trust === 'changed') ? ' <span class="sw you">◆</span>' : ''}</button>`).join('')}</div>`;
    const panel = ui.tab === 'logs' ? logsPanel() : ui.tab === 'discovery' ? discoveryPanel(false) : ui.tab === 'trust' ? trustPanel() : advancedPanel();
    return head + banner + `<p class="hint g">${T('Every service YallaFlow knows for this project. Shared services (the database, Redis) keep running when you stop the project.', 'كل خدمة يعرفها YallaFlow لهذا المشروع. الخدمات المشتركة (قاعدة البيانات وRedis) تبقى تعمل عند إيقاف المشروع.')}</p>` + table + tabs + `<div class="tabp" role="tabpanel">${panel}</div>`;
  }
  function logsPanel() {
    const ids = Object.keys(D.logs).filter((k) => D.services.some((s) => s.id === k));
    if (!ids.includes(ui.log)) ui.log = ids[0];
    const lines = (D.logs[ui.log] ?? []).map((l) => `<div><span class="src">${esc(ui.log)}</span><span class="${/error|ERR|stopped/i.test(l) ? 'err' : ''}">${esc(l)}</span></div>`).join('');
    return `<div class="chips">${ids.map((k) => `<button class="chipf" data-logsel="${k}" aria-pressed="${ui.log === k}">${esc(k)}</button>`).join('')}<span class="grow" style="flex:1"></span><button class="btn sm" data-toast="${T('Refresh logs', 'حدّث السجلات')}">↻ ${T('Refresh', 'حدّث')}</button>${mk('run.logs')}<button class="btn sm" disabled>${T('Follow live', 'تابع مباشرة')}</button><button class="btn sm" disabled>${T('All services', 'كل الخدمات')}</button>${mk('run.liveLogs')}</div>
      <div class="logs" aria-label="${T('Logs', 'السجلات')}">${lines}</div><p class="hint">${T('The last 200 lines, loaded when you ask. Secret values are never shown.', 'آخر 200 سطر، تُحمّل عند الطلب. لا تظهر قيم الأسرار أبدًا.')}</p>`;
  }
  function discoveryPanel(first) {
    const list = D.discovered.map((x) => `<tr><td><b>${esc(x.name)}</b></td><td>${c(x.cmd)}</td><td class="hp small muted">${T('found in', 'وُجد في')} ${c(x.from)}</td><td><div class="ra">${ctl(T('Add (untrusted)', 'أضف (غير موثوقة)'), null, { cls: 'sm' })}</div></td></tr>`).join('');
    return `${first ? `<div class="empty-s"><b>${T('Found in your project', 'وُجد في مشروعك')}</b>${T('Pick what to add. Nothing runs until you trust it, after seeing the exact command, folder and environment names.', 'اختر ما تضيفه. لا يعمل شيء حتى تثق به، بعد رؤية الأمر والمجلد وأسماء متغيرات البيئة بالضبط.')}</div>` : `<p class="hint">${T('Suggestions from your project files and from the agent. Saved services start untrusted.', 'اقتراحات من ملفات مشروعك ومن الوكيل. الخدمات المحفوظة تبدأ غير موثوقة.')}${mk('run.discover')}</p>`}
      <div class="tblwrap"><table class="tbl"><tbody>${list}</tbody></table></div><div class="acts" style="margin-top:10px">${ctl(T('Analyze again', 'حلّل من جديد'), 'run.discover')}${ctl(T('Ask the agent to propose services', 'اطلب من الوكيل اقتراح خدمات'), null)}</div>`;
  }
  function trustPanel() {
    const w = D.services.find((s) => s.trust === 'changed');
    const card = w ? `<div class="call ${D.state === 'approval' ? 'you' : ''}"><h3>${T(`Trust “${w.name}” again`, `وثّق «${w.name}» من جديد`)}${mk('run.trust')}</h3><span class="small" style="color:var(--amber)">${t(w.changed)}</span>
      <dl class="dl" style="margin-top:10px"><dt>${T('Will run', 'سيعمل')}</dt><dd><code class="cmd">${esc(w.cmd)}</code></dd><dt>${T('Folder', 'المجلد')}</dt><dd>${c(w.cwd)}</dd><dt>${T('Environment', 'متغيرات البيئة')}</dt><dd>${w.env.map((e) => c(e)).join(' ')} <span class="muted small">${T('names only, never values', 'الأسماء فقط، لا القيم')}</span></dd><dt>${T('Starts first', 'يشغّل قبله')}</dt><dd>${w.dependsOn.map((x) => c(x)).join(' ')}</dd></dl>
      <div class="acts"><button class="btn pri" data-toast="${T('Trust and start', 'وثّق وشغّل')}">${T('Trust and start', 'وثّق وشغّل')}</button><button class="btn" data-toast="${T('Not now', 'ليس الآن')}">${T('Not now', 'ليس الآن')}</button></div></div>` : `<p class="muted">${T('Nothing waits for your approval.', 'لا شيء ينتظر موافقتك.')}</p>`;
    const list = `<table class="tbl" style="margin-top:12px"><tbody>${D.services.map((s) => `<tr><td>${esc(s.name)}</td><td>${sw(s.trust)}</td><td class="small muted">${s.trust === 'trusted' ? T('bound to this definition; a change asks again', 'مرتبطة بهذا التعريف؛ أي تغيير يسأل من جديد') : s.trust === 'never' ? T('not started by YallaFlow', 'لا يشغّلها YallaFlow') : ''}</td></tr>`).join('')}</tbody></table>`;
    return `<p class="hint g">${T('Trust is personal and per checkout. It is tied to the exact definition: any change to the command, folder or environment names asks you again.', 'الثقة شخصية ولكل نسخة. وهي مرتبطة بالتعريف بالضبط: أي تغيير في الأمر أو المجلد أو أسماء المتغيرات يسألك من جديد.')}</p>${card}${list}`;
  }
  function advancedPanel() {
    return `<p class="hint g">${T('Change how services are defined. Most projects never need this.', 'غيّر طريقة تعريف الخدمات. معظم المشاريع لا تحتاج هذا.')}</p>
      <details class="sec" open><summary><h2>${T('Definitions', 'التعريفات')}</h2></summary><div class="body"><table class="tbl"><tbody>${D.services.map((s) => `<tr><td>${esc(s.name)}</td><td>${c(s.cmd)}</td><td class="small muted">${T('folder', 'المجلد')} ${c(s.cwd)}</td><td><div class="ra">${ctl(T('Edit', 'عدّل'), null, { cls: 'sm' })}${s.port ? ctl(T('Change port', 'غيّر المنفذ'), null, { cls: 'sm' }) : ''}</div></td></tr>`).join('')}</tbody></table></div></details>
      <details class="sec"><summary><h2>${T('Local overrides', 'التعديلات المحلية')}</h2></summary><div class="body"><p class="muted">${T('Overrides apply on this machine only.', 'تنطبق التعديلات على هذا الجهاز فقط.')}</p>${ctl(T('Reset override', 'ألغِ التعديل'), null, { cls: 'sm' })}</div></details>
      <details class="sec"><summary><h2>${T('Prerequisites', 'المتطلبات المسبقة')}</h2></summary><div class="body">${ctl(T('Install prerequisites', 'ثبّت المتطلبات'), null, { cls: 'sm' })}</div></details>
      <details class="sec"><summary><h2>${T('Stage changes and apply together', 'جهّز التغييرات وطبّقها معًا')}${mk('run.staged')}</h2></summary><div class="body"><p class="muted">${T('Proposed: collect several edits, review one diff of old and new values, then apply once (each edit applies on its own today).', 'مقترح: اجمع عدة تعديلات، وراجع فرقًا واحدًا للقيم القديمة والجديدة، ثم طبّقها مرة واحدة (كل تعديل يُطبّق وحده اليوم).')}</p></div></details>`;
  }

  // ---------- render + events ----------
  function render(ctx) {
    C = ctx; D = YF.scenario(ctx.state);
    if (ui.lastState !== ctx.state) { ui.lastState = ctx.state; ui.log = { failed: 'web', blocked: 'db', approval: 'worker' }[ctx.state] ?? 'api'; ui.tab = ctx.state === 'approval' ? 'trust' : 'logs'; }
    if (ctx.state === 'empty') ui.sel = null;
    const screen = ctx.screen;
    const body = screen === 'agents' ? viewAgents() : screen === 'runtime' ? viewRuntime() : screen === 'item' ? viewItem() : viewWorkspace();
    document.getElementById('app').innerHTML = shell(screen === 'item' ? 'workspace' : screen, body);
    document.title = `YallaFlow Ledger — ${({ workspace: T('Workspace', 'مساحة العمل'), agents: T('Agent Control Center', 'مركز الوكلاء'), item: ui.item, runtime: T('Runtime & Services', 'التشغيل والخدمات') })[screen]}`;
  }
  const rr = () => render(YFProto.ctx);
  function toast(msg) {
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
    document.getElementById('toasts').appendChild(el); setTimeout(() => el.remove(), 2400);
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('#yfp-bar')) return;
    const b = e.target.closest('[data-go],[data-sup],[data-toast],[data-view],[data-f],[data-sel],[data-open],[data-close],[data-closes],[data-sess],[data-tab],[data-logsel],[data-log]');
    if (!b) return;
    const ds = b.dataset;
    if ('toast' in ds) { e.stopPropagation(); toast(T(`Prototype: would ${ds.toast}`, `نموذج: سيُنفَّذ «${ds.toast}»`)); b.closest('details.menu')?.removeAttribute('open'); return; }
    if ('sup' in ds) { toast(T('Not part of this prototype', 'ليست ضمن هذا النموذج')); return; }
    if (ds.go) { YFProto.ctx.set({ screen: ds.go }); scrollTo(0, 0); return; }
    if (ds.view) { ui.view = ds.view; if (ds.view === 'list' && !ui.sel && D.items.length) ui.sel = 'PF-0042'; rr(); return; }
    if (ds.f) { ui.f = ds.f; rr(); return; }
    if (ds.sel) { ui.sel = ui.sel === ds.sel ? null : ds.sel; rr(); return; }
    if ('close' in ds) { ui.sel = null; rr(); return; }
    if ('closes' in ds) { ui.sess = null; rr(); return; }
    if (ds.open) { ui.item = ds.open; YFProto.ctx.set({ screen: 'item' }); scrollTo(0, 0); return; }
    if (ds.sess) { ui.sess = ui.sess === ds.sess && !b.classList.contains('btn') ? null : ds.sess; rr(); return; }
    if (ds.tab) { ui.tab = ds.tab; rr(); return; }
    if (ds.logsel) { ui.log = ds.logsel; rr(); return; }
    if (ds.log && D.logs[ds.log]) { ui.log = ds.log; ui.tab = 'logs'; rr(); }
  });
  document.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset?.sec) ui.open[d.dataset.sec] = d.open; }, true);
  document.addEventListener('input', (e) => {
    if (!e.target.matches('[data-q]')) return;
    ui.q = e.target.value; rr();
    const n = document.querySelector('[data-q]'); n.focus(); n.setSelectionRange(n.value.length, n.value.length);
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input,textarea,select')) return;
    if (YFProto.ctx.screen === 'agents' && (e.key === 'j' || e.key === 'k')) {
      const keys = [...document.querySelectorAll('tr[data-sess]')].map((r) => r.dataset.sess);
      if (!keys.length) return;
      const i = keys.indexOf(ui.sess);
      ui.sess = keys[Math.max(0, Math.min(keys.length - 1, i + (e.key === 'j' ? 1 : -1)))] ?? keys[0]; rr();
    }
    if (e.key === 'Enter' && e.target.matches('.card[data-open]')) e.target.click();
  });

  YFProto.init({
    concept: 'C', name: 'Ledger',
    screens: [{ id: 'workspace', label: 'Workspace' }, { id: 'agents', label: 'Agent Control Center' }, { id: 'item', label: 'Work item' }, { id: 'runtime', label: 'Runtime & Services' }],
    states: [{ id: 'empty', label: 'Empty' }, { id: 'blocked', label: 'Blocked' }, { id: 'failed', label: 'Failed' }, { id: 'approval', label: 'Waiting for approval' }],
    render
  });
})();
