/* Concept Mix — Control Room+ : screen renderers. Each returns the HTML of the main region.
 * Started from concept B's screens.js; Home/Workspace lead with Companion's next best action and decision cards,
 * the work item uses Ledger's list + detail split, Agents keeps the full Control Room view. */
(function () {
  'use strict';
  const YF = window.YF, B = window.YFB, U = window.YFM_UI;
  const { S, L, t, esc, code, ml, num, ic, chip, tchip, schip, provider, item, rich } = U;
  const C = () => U.ctx();

  const pnl = (title, body, opts = {}) => `<section class="pnl ${opts.cls || ''}" ${opts.id ? `id="${opts.id}"` : ''} ${opts.hid ? `aria-labelledby="${opts.hid}"` : ''}>
    <header class="pnl-h"><h2 ${opts.hid ? `id="${opts.hid}"` : ''}>${title}</h2>${opts.meta ? `<span class="pnl-meta">${opts.meta}</span>` : ''}${opts.act ? `<div class="pnl-act">${opts.act}</div>` : ''}</header>
    <div class="pnl-b ${opts.flush ? 'flush' : ''}">${body}</div></section>`;
  const phead = (crumb, title, act = '', sub = '') => `<div class="phead"><div class="ph-l">${crumb ? `<div class="crumb">${crumb}</div>` : ''}<h1 id="page-h" tabindex="-1">${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${act ? `<div class="ph-act">${act}</div>` : ''}</div>`;
  const crumbP = (x) => { const p = U.project(); return `<button class="lnk" data-go="home">${L('Home', 'الرئيسية')}</button><span class="cs" aria-hidden="true">/</span>${p ? `<button class="lnk" data-go="workspace">${esc(p.name)}</button><span class="cs" aria-hidden="true">/</span>` : ''}<span>${x}</span>`; };
  const meter = (pct, tone = 'work', label = '') => `<span class="meter t-${tone}" role="img" aria-label="${label || pct + '%'}"><span style="inline-size:${pct}%"></span></span>`;
  const stName = (i) => i >= 5 ? L('Done', 'مكتملة') : t(YF.stations[i].name);
  const secH = (id, title, meta = '', act = '') => `<div class="sec-h"><h2 id="${id}">${title}</h2>${meta}${act ? `<div class="sec-act">${act}</div>` : ''}</div>`;
  const STATE_ORDER = ['you', 'fail', 'active', 'paused', 'agent', 'queued', 'new', 'held', 'done'];

  /* ================= shared blocks ================= */

  /* Companion: a single next-best-action card */
  function nba(scope) {
    let k, title, body, chips, primary, why;
    if (C().state === 'empty') {
      k = L('Next', 'التالي');
      title = L('Describe the first piece of work', 'صِف أول مهمة');
      body = L('Nothing is recorded in Nawa yet. Your first work item starts the project memory too.', 'لا شيء مسجّل في Nawa بعد. أول مهمة تبدأ ذاكرة المشروع أيضًا.');
      chips = tchip('queue', '＋', L('New project', 'مشروع جديد'));
      primary = `<button class="btn primary" data-dialog="create">${ic('plus', 'sm')}${L('Create work', 'إنشاء مهمة')}</button>`;
      why = L('A new project has nothing to scan. Your agent plans the first work with you, and you approve the plan before code is written.', 'المشروع الجديد لا يحتوي ما يُفحص. يخطط الوكيل لأول مهمة معك، وتوافق على الخطة قبل كتابة الكود.');
    } else if (!S.gate.done) {
      k = L('Next · only you can do this', 'التالي · لا يقوم به غيرك');
      title = `${L('Review the specification of', 'راجع مواصفات')} ${code('PF-0238')}`;
      body = `${esc(t(item('PF-0238').title))} · ${scope === 'home' ? 'Mizan · ' : ''}${L('about 6 minutes to read', 'نحو 6 دقائق للقراءة')}`;
      chips = `${tchip('you', '◆', L('Waiting 18 min', 'ينتظرك منذ 18 دقيقة'))}<span class="tag">${L('Blocks', 'تؤخر')} ${code('PF-0242')}</span><span class="tag">${L('Large change', 'تغيير كبير')}</span>`;
      primary = `<button class="btn you" data-item="PF-0238">${L('Review and decide', 'راجع وقرّر')}</button>`;
      why = L('It is the oldest decision waiting for you, it blocks PF-0242 in the queue, and it touches the financial totals owners see — so Codex stopped and will not continue without you.', 'إنه أقدم قرار ينتظرك، ويؤخر PF-0242 في الطابور، ويمس الإجماليات المالية التي يراها المالكون — لذلك توقف Codex ولن يتابع دونك.');
    } else if (!S.perm) {
      k = L('Next · only you can do this', 'التالي · لا يقوم به غيرك');
      title = L('Answer Codex’s permission request', 'أجب على طلب الإذن من Codex');
      body = `${code('php artisan migrate --database=testing')} · ${code('PF-0241')}`;
      chips = tchip('you', '◆', L('Waiting 8 min', 'ينتظرك منذ 8 دقائق'));
      primary = `<button class="btn you" data-go="chat">${L('Open the request', 'افتح الطلب')}</button>`;
      why = L('Codex is paused on PF-0241 until you allow or deny this exact command.', 'Codex متوقف في PF-0241 حتى تسمح بهذا الأمر بالضبط أو ترفضه.');
    } else if (!S.svc.redis) {
      k = L('Next · only you can do this', 'التالي · لا يقوم به غيرك');
      title = L('Approve the Redis command', 'وافق على أمر Redis');
      body = `${code('docker compose up redis')} · ${L('the queue worker is down until Redis runs', 'عامل الطابور متوقف حتى يعمل Redis')}`;
      chips = tchip('fail', '✕', L('Queue worker down', 'عامل الطابور متوقف'));
      primary = `<button class="btn you" data-dialog="cmd" data-id="redis">${L('Review and approve…', 'راجع ووافق…')}</button>`;
      why = L('docker-compose.yml changed since your last approval, so the exact command needs your approval again.', 'تغيّر docker-compose.yml منذ آخر موافقة، لذلك يحتاج الأمر بالضبط إلى موافقتك مجددًا.');
    } else {
      k = L('Next', 'التالي');
      title = `${L('Fix the 2 failing tests in', 'أصلح الاختبارين الفاشلين في')} ${code('PF-0244')}`;
      body = L('VAT rounding for 3-decimal currencies. Codex can take it next.', 'تقريب الضريبة للعملات ذات 3 خانات. يمكن لـ Codex أن يتولاها تاليًا.');
      chips = tchip('fail', '✕', L('V-016 failed', 'فشل V-016'));
      primary = `<button class="btn primary" data-go="verify" data-state="failed">${L('Open the failed run', 'افتح التشغيل الفاشل')}</button>`;
      why = L('Every decision is made. The failed run is the next thing blocking delivery.', 'اتُّخذت كل القرارات. التشغيل الفاشل هو التالي الذي يؤخر التسليم.');
    }
    return `<section class="nba" aria-labelledby="nba-h"><div class="nba-k">${ic('compass', 'sm')}<span>${k}</span></div>
      <h2 class="nba-t" id="nba-h">${title}</h2><p class="nba-b">${body}</p><div class="nba-c">${chips}</div>
      <div class="nba-a">${primary}<button class="btn ghost" data-act="why" aria-expanded="${S.why}" aria-controls="nba-why">${L('Why this?', 'لماذا هذا؟')}</button></div>
      ${S.why ? `<p class="nba-why" id="nba-why">${rich(why)}</p>` : ''}</section>`;
  }

  /* Control Room: swimlane timeline */
  function swimlane(empty) {
    const tl = B.timeline, pct = (m) => (m / tl.span * 100).toFixed(3) + '%';
    const axis = `<div class="sl-axis" aria-hidden="true">${tl.ticks.map((x, i) => `<span style="inset-inline-start:${(i / (tl.ticks.length - 1) * 100).toFixed(2)}%">${x}</span>`).join('')}</div>`;
    if (empty) return `<div class="sl"><div class="sl-row head"><div class="sl-lab"></div><div class="sl-track">${axis}</div></div><div class="sl-empty">${L('No agent has run in this project yet. Sessions appear here as rows on a time axis.', 'لم يعمل أي وكيل في هذا المشروع بعد. تظهر الجلسات هنا كصفوف على محور زمني.')}</div></div>`;
    const rows = tl.rows.map((r) => {
      const segs = r.segs.map((s) => {
        const w = (s.b - s.a) / tl.span * 100;
        const lbl = s.label ? t(s.label) : stName(s.st);
        const cls = s.tone ? `tone t-${s.tone} ${s.hatch ? 'hatch' : ''}` : `st st-${s.st + 1}`;
        return `<span class="sg ${cls}" style="inset-inline-start:${pct(s.a)};inline-size:${w.toFixed(3)}%" title="${esc(lbl)}">${w > 7 ? `<span>${esc(lbl)}</span>` : ''}</span>`;
      }).join('');
      return `<div class="sl-row"><button class="sl-lab" data-go="${r.id.startsWith('L') ? 'queue' : r.state === 'interrupted' ? 'agents' : 'chat'}" ${r.state === 'interrupted' ? 'data-state="interrupted"' : ''}>${code(r.id)}<span class="sl-it">${code(r.item)}</span>${provider(r.provider)}<span class="sl-st">${schip(r.state)}</span></button><div class="sl-track">${segs}</div></div>`;
    }).join('');
    return `<div class="sl"><div class="sl-row head"><div class="sl-lab"><span class="ml">${L('Session · item', 'الجلسة · المهمة')}</span></div><div class="sl-track">${axis}</div></div>
      <div class="sl-body">${rows}<div class="sl-now" style="inset-inline-start:calc(var(--sl-lab) + (100% - var(--sl-lab)) * ${tl.now / tl.span})"><span>${L('now', 'الآن')} 10:42</span></div></div>
      <div class="legend">${YF.stations.map((s, i) => `<span><i class="sw st-${i + 1}"></i>${t(s.name)}</span>`).join('')}<span><i class="sw t-you"></i>${L('waiting for you', 'بانتظارك')}</span><span><i class="sw t-fail hatch"></i>${L('failed / blocked', 'فشل / متوقف')}</span><span><i class="sw t-mute hatch"></i>${L('stopped', 'متوقف')}</span></div></div>`;
  }

  /* simple one-line agent rows + "Show timeline" toggle (remembered) */
  function agentsSection(scope) {
    const empty = C().state === 'empty';
    const rows = B.live.filter((r) => scope === 'home' || r.project === 'Mizan').map((r0) => {
      const r = Object.assign({}, r0);
      if (r.id === 'S-31' && S.perm) { r.state = 'working'; r.status = { en: 'Writing the numbering tests', ar: 'يكتب اختبارات الترقيم' }; }
      if (r.id === 'S-29' && S.resumed) { r.state = 'working'; r.provider = 'codex'; r.status = { en: 'Continuing from the recorded handoff', ar: 'يتابع من آخر تسليم مسجّل' }; }
      if (S.sessions[r.id]) { r.state = S.sessions[r.id].state; r.status = S.sessions[r.id].step; }
      if (r.id === 'L-3' && S.sentBack['lane-3']) { r.state = 'working'; r.status = { en: 'Resolving the conflict in its lane', ar: 'يحل التعارض في مساره' }; }
      const it = item(r.item);
      const go = r.state === 'interrupted' ? 'data-go="agents" data-state="interrupted"' : r.state === 'blocked' ? 'data-go="merge" data-state="conflict"' : r.state === 'failed' ? 'data-go="agents"' : r.id.startsWith('L') ? 'data-go="queue"' : 'data-go="chat"';
      return `<li><button class="arow" ${go}><span class="ar-who">${provider(r.provider)}<span class="ar-id">${code(r.id)}</span></span>
        <span class="ar-it">${code(r.item)} <span class="ar-tt">${esc(t(it ? it.title : r.title))}</span>${scope === 'home' ? ` <span class="muted small">· ${esc(r.project)}</span>` : ''}</span>
        <span class="ar-st">${stName(r.st)}</span>
        <span class="ar-live">${schip(r.state)}<span class="ar-s">${esc(t(r.status))}</span></span></button></li>`;
    }).join('');
    const run = U.runningCount();
    const tg = `<button class="tg" data-act="tl" aria-pressed="${S.tl}" aria-expanded="${S.tl}" aria-controls="tl-panel">${ic('timeline', 'sm')}${S.tl ? L('Hide timeline', 'إخفاء الخط الزمني') : L('Show timeline', 'إظهار الخط الزمني')}</button><button class="lnk" data-go="agents">${L('Agents', 'الوكلاء')} ${U.arrow()}</button>`;
    return `<section class="sec" aria-labelledby="h-ag-${scope}">${secH('h-ag-' + scope, L('Agents', 'الوكلاء'), empty ? '' : tchip('work', '●', `${num(run)} ${L('running', 'تعمل')}`), empty ? '' : tg)}
      ${empty ? `<p class="card empty-s">${L('No agent has run here yet. Create work and your agent starts in a session you can watch.', 'لم يعمل أي وكيل هنا بعد. أنشئ مهمة وسيبدأ وكيلك في جلسة يمكنك متابعتها.')}</p>` : `<ul class="arows card" aria-live="polite">${rows}</ul>`}
      ${S.tl && !empty ? `<div class="card flush tl-panel" id="tl-panel">${swimlane(false)}</div>` : ''}</section>`;
  }

  /* Ledger: open work as a plain list */
  function workList(list, opts = {}) {
    const g = { you: '◆', fail: '✕', active: '●', paused: '‖', queued: '◷', new: '＋', agent: '○', held: '‖', done: '✓' };
    const tone = { you: 'you', fail: 'fail', active: 'work', paused: 'mute', queued: 'queue', new: 'queue', agent: 'mute', held: 'mute', done: 'ok' };
    return `<ul class="wlist card">${list.map((i) => `<li><button class="wrow" data-item="${i.id}" ${opts.cur === i.id ? 'aria-current="true"' : ''}>
      <span class="w-g t-${tone[i.state]}" aria-hidden="true">${g[i.state]}</span>
      <span class="w-main"><span class="w-t">${esc(t(i.title))}</span><span class="w-s">${code(i.id)} · ${t(YF.types[i.type])} · ${stName(i.station)}${opts.compact ? '' : ` · ${esc(t(i.next))}`}</span></span>
      ${opts.compact ? `<span class="w-st sr">${t(YF.states[i.state].label)}</span>` : `<span class="w-st">${chip(i.state)}</span><span class="w-age">${t(i.last)}</span>`}
    </button></li>`).join('')}</ul>`;
  }

  /* Companion: one-line expandable work receipt */
  const RK = { read: 'read', run: 'run', edit: 'edit', test: 'test' };
  function receipt(r, key) {
    const open = !!S.open[key];
    const diff = r.diff ? r.diff.map((d) => `<span class="${d.startsWith('+') ? 'add' : d.startsWith('−') ? 'del' : 'okn'}">${d}</span>`).join(' ') : '';
    return `<div class="rcpt k-${r.kind}"><button class="rc-s" data-act="rcpt" data-key="${key}" aria-expanded="${open}">${ic(RK[r.kind], 'sm')}<span class="rc-t">${t(r.title)}</span>${diff ? `<bdi class="rc-d" dir="ltr">${diff}</bdi>` : ''}<span class="rc-at code">${r.at}</span>${ic('chev', 'sm rc-chev')}</button>
      ${open ? `<ul class="rc-l" dir="ltr">${r.items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
  }
  function permInline(p) {
    if (S.perm) return receipt({ kind: 'run', title: S.perm === 'allowed' ? { en: 'Ran 1 command · allowed once by you', ar: 'شغّل أمرًا واحدًا · سمحت به مرة واحدة' } : { en: 'Command denied by you', ar: 'رفضت تشغيل الأمر' }, diff: S.perm === 'allowed' ? ['exit 0'] : null, at: '10:43', items: [p.tool] }, 'perm');
    return `<article class="dcard inline" aria-labelledby="perm-h"><div class="dc-k"><span class="t-you"><span class="g" aria-hidden="true">◆</span> ${L('Agent permission', 'إذن للوكيل')}</span><span class="dc-m code">${p.at}</span></div>
      <h3 class="dc-t" id="perm-h">${L('Codex wants to run this command on your machine', 'يريد Codex تشغيل هذا الأمر على جهازك')}</h3><pre class="cmdbox" dir="ltr">$ ${esc(p.tool)}</pre><p class="dc-sub">${esc(t(p.why))}</p>
      <p class="rule">${ic('lock', 'xs')}<span>${L('Only you can decide this. It allows this exact command, this time only.', 'أنت وحدك تقرر هذا. يسمح بهذا الأمر بالضبط، هذه المرة فقط.')}</span></p>
      <div class="dc-a"><button class="btn you" data-act="perm-allow">${L('Allow once', 'اسمح مرة واحدة')}</button><button class="btn" data-act="perm-deny">${L('Deny', 'ارفض')}</button></div></article>`;
  }
  function activityFeed(withLive) {
    const extra = S.chatExtra.map((m) => Object.assign({ type: m.who }, m));
    const feed = B.activity.concat(extra);
    const html = feed.map((m, k) => {
      if (m.type === 'user') return `<div class="msg user"><div class="m-h"><span class="m-who">${L('You', 'أنت')}</span><span class="m-at">${m.at}</span></div><p>${rich(t(m.text))}</p></div>`;
      if (m.type === 'agent') return `<div class="msg agent"><div class="m-h"><span class="m-who">${provider('codex')}</span><span class="m-at">${m.at}</span></div><p>${rich(t(m.text))}</p></div>`;
      if (m.type === 'receipt') return receipt(m, 'r' + k);
      if (m.type === 'check') return `<p class="cpline"><span class="t-ok" aria-hidden="true">✓</span> ${t(m.text)} <span class="m-at">${m.at}</span></p>`;
      if (m.type === 'perm') return permInline(m);
      return '';
    }).join('');
    const live = withLive && S.perm !== 'denied' ? `<div class="liveline"><span class="pulse" aria-hidden="true"></span><b>${S.perm === 'allowed' ? L('Working', 'يعمل') : L('Paused for you', 'متوقف لأجلك')}</b> <span class="code">32m 14s</span> · ${S.perm === 'allowed' ? L('writing', 'يكتب') : L('then writes', 'ثم يكتب')} <bdi dir="ltr" class="code">tests/Feature/CreditNoteNumberTest.php</bdi>${S.perm === 'allowed' ? '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}</div>` : '';
    return `<div class="feed">${html}${live}</div>`;
  }

  function digest() {
    return `<ul class="digest">${YF.digest.map((d) => `<li><span class="dg t-${{ done: 'ok', fail: 'fail', you: 'you', wait: 'mute' }[d.tone]}" aria-hidden="true">${{ done: '✓', fail: '✕', you: '◆', wait: '‖' }[d.tone]}</span><span class="sr">${{ done: L('done', 'تم'), fail: L('failed', 'فشل'), you: L('for you', 'لك'), wait: L('stopped', 'توقف') }[d.tone]}: </span><button class="lnk plain" data-item="${d.id}">${code(d.id)}</button> <span>${rich(t(d.text))}</span></li>`).join('')}</ul>`;
  }
  function checklist() {
    if (S.gsHidden) return '';
    const done = B.checklist.filter((c) => c.done).length + (S.svc.redis ? 1 : 0);
    const tot = B.checklist.length;
    return `<section class="card gs" aria-labelledby="h-gs"><div class="gs-h"><h2 id="h-gs">${L('Getting started', 'البداية')}</h2><span class="num small muted">${done}/${tot}</span><button class="ibtn sm" data-act="gs-hide" aria-label="${L('Dismiss getting started', 'إخفاء قائمة البداية')}">${ic('x', 'sm')}</button></div>
      <span class="gs-bar" role="img" aria-label="${done}/${tot}"><span style="inline-size:${done / tot * 100}%"></span></span>
      <ul>${B.checklist.map((c, i) => { const d = c.done || (i === 3 && S.svc.redis); return `<li class="${d ? 'done' : ''}"><span class="gs-c" aria-hidden="true">${d ? '✓' : ''}</span><span class="sr">${d ? L('done', 'تم') : L('to do', 'متبقٍ')}: </span><span class="gs-t"><b>${t(c.t)}</b><span class="small muted">${t(c.d)}</span></span>${!d && c.go ? `<button class="lnk small" data-go="${c.go}">${L('Open', 'فتح')}</button>` : ''}</li>`; }).join('')}</ul></section>`;
  }

  /* ================= HOME ================= */
  function home() {
    if (C().state === 'first') return homeFirst();
    const n = U.needsList();
    const run = U.runningCount();
    const projRows = YF.projects.map((p) => {
      const st = p.status === 'you' ? tchip('you', '◆', L(`${p.needsYou} waiting for you`, `${p.needsYou} بانتظارك`)) : p.status === 'fail' ? tchip('fail', '✕', L('Verification failed', 'فشل التحقق')) : p.status === 'setup' ? tchip('you', '◆', L('Draft to review', 'مسودة للمراجعة')) : p.status === 'empty' ? tchip('queue', '＋', L('Not started', 'لم يبدأ')) : tchip('ok', '✓', L('All clear', 'لا شيء معلّق'));
      const attrs = p.status === 'setup' ? `data-go="onboarding" data-onb="existing" data-onbstep="3"` : `data-project="${p.id}"`;
      return `<li><button class="prow" ${attrs}><span class="pav" aria-hidden="true">${esc(p.name.slice(0, 2))}</span><span class="p-main"><b>${esc(p.name)}</b><span class="small muted">${U.bidiParts(t(p.desc))}</span></span>
        <span class="p-st">${st}</span><span class="p-n small"><span class="num">${p.open}</span> ${L('open', 'مفتوحة')}</span><span class="p-ag small">${p.agent ? `${provider(p.agent.provider)} ${p.agent.state === 'working' ? `<span class="t-work">● ${L('working', 'يعمل')}</span>` : `<span class="muted">${L('idle', 'خامل')}</span>`}` : `<span class="muted">—</span>`}</span><span class="p-l small muted">${t(p.last)}</span></button></li>`;
    }).join('');
    return `<div class="page">${phead('', L('Good afternoon, Mariam', 'مساء الخير يا مريم'), `<button class="btn" data-go="onboarding" data-onb="existing">${ic('onboarding', 'sm')}${L('Set up existing folder', 'إعداد مجلد قائم')}</button><button class="btn" data-go="onboarding" data-onb="new">${ic('plus', 'sm')}${L('New project', 'مشروع جديد')}</button>`,
      L(`${n.length} decisions wait for you across 2 projects · ${run} agents running`, `${n.length} قرارات بانتظارك في مشروعين · ${run} وكلاء يعملون`))}
      <div class="g-main"><div class="col">
        ${nba('home')}
        <section class="sec" aria-labelledby="h-ny">${secH('h-ny', L('Needs you', 'بانتظارك'), n.length ? tchip('you', '◆', num(n.length)) : '', `<span class="small muted">${L('Only you can decide these', 'لا يقرر هذه غيرك')}</span>`)}
          ${n.length ? `<div class="dgrid">${n.map((a) => U.decisionCard(a, 'home')).join('')}</div>` : `<p class="card empty-s">✓ ${L('Nothing needs you right now.', 'لا شيء بانتظارك الآن.')}</p>`}</section>
        ${agentsSection('home')}
        <section class="sec" aria-labelledby="h-pr">${secH('h-pr', L('Projects', 'المشاريع'), `<span class="cnt num">${YF.projects.length}</span>`)}<ul class="plist card">${projRows}</ul></section>
      </div>
      <aside class="col-side" aria-label="${L('Overview', 'نظرة عامة')}">
        ${checklist()}
        <section class="card side-card" aria-labelledby="h-dg"><h2 class="sc-h" id="h-dg">${L('Since yesterday', 'منذ أمس')}</h2>${digest()}</section>
        <section class="card side-card" aria-labelledby="h-mc"><h2 class="sc-h" id="h-mc">${L('This machine', 'هذا الجهاز')}</h2>
          <ul class="mini"><li>${provider('codex')}<span class="small muted">${t(YF.machine.codex.signedIn)}</span></li><li>${provider('claude')}<span class="small muted">${t(YF.machine.claude.signedIn)}</span></li></ul>
          <p class="trust">${ic('key', 'xs')}${L('Agents run on your own subscriptions. YallaFlow never asks for an API key.', 'يعمل الوكلاء باشتراكاتك. لا يطلب YallaFlow مفتاح API أبدًا.')}</p></section>
      </aside></div></div>`;
  }

  /* first run: Companion's guided welcome (a short conversation with cards) */
  function homeFirst() {
    const m = YF.machine;
    const yf = (html) => `<div class="yfmsg"><span class="yf-av" aria-hidden="true">YF</span><div class="yf-b">${html}</div></div>`;
    const intent = (go, onb, icon, title, body, writes, attrs = '') => `<button class="intent" data-go="${go}" ${onb ? `data-onb="${onb}"` : ''} ${attrs}><span class="in-ic">${ic(icon)}</span><span class="in-t">${title}</span><span class="in-b">${body}</span><span class="in-w">${writes}</span><span class="in-go">${L('Start', 'ابدأ')} <span aria-hidden="true">${U.arrow()}</span></span></button>`;
    return `<div class="welcome">
      ${yf(`<p class="ml">${L('Welcome', 'أهلًا بك')}</p><h1 id="page-h" tabindex="-1">${L('Welcome, Mariam. Let’s get your first project in shape.', 'أهلًا مريم. لنجهّز مشروعك الأول.')}</h1>
        <p>${L('Your coding agents do the work. YallaFlow makes sure every change is understood, decided by you, verified and remembered. Nothing changes in your code without a work item, and only you approve the decisions that matter.', 'وكلاء البرمجة ينفّذون العمل، وYallaFlow يتأكد أن كل تغيير مفهوم، وأنك من يقرّره، وأنه مُتحقق منه ومحفوظ. لا يتغير شيء في الكود دون مهمة، وأنت وحدك توافق على القرارات المهمة.')}</p>
        <p><b>${L('What would you like to do first?', 'ماذا تريد أن تفعل أولًا؟')}</b></p>`)}
      <div class="intents">
        ${intent('onboarding', 'new', 'sparkle', L('Start a new project', 'ابدأ مشروعًا جديدًا'), L('Describe the idea. Your agent proposes the stack and the first pieces of work.', 'صِف الفكرة. يقترح الوكيل التقنيات وأولى المهام.'), L('Writes: a new folder you choose', 'يكتب: مجلدًا جديدًا تختاره'))}
        ${intent('onboarding', 'existing', 'onboarding', L('Set up an existing folder', 'جهّز مجلدًا قائمًا'), L('Your agent reads the code once and drafts what it understood. You review the draft first.', 'يقرأ وكيلك الكود مرة واحدة ويكتب مسودة بما فهمه. تراجع المسودة أولًا.'), `${L('Writes:', 'يكتب:')} ${code('.yallaflow/')} ${L('+ managed blocks, after your tick', 'وكتلًا مُدارة، بعد موافقتك')}`)}
        ${intent('onboarding', 'existing', 'workspace', L('Monitor a team project', 'تابع مشروعًا للفريق'), L('Read-only: progress, memory and verification. The console never writes to it.', 'قراءة فقط: التقدم والذاكرة والتحقق. لا تكتب الواجهة فيه أبدًا.'), L('Writes: nothing', 'يكتب: لا شيء'))}
      </div>
      ${yf(`<p>${L('I checked this machine while you read. Everything I need is here:', 'فحصت هذا الجهاز أثناء قراءتك. كل ما أحتاجه موجود:')}</p>`)}
      <div class="card checks">
        <div class="ck-row"><span class="ck t-ok" aria-hidden="true">✓</span><div class="grow">${provider('codex')} ${code(m.codex.installed)} · ${t(m.codex.signedIn)}<div class="small muted">${t(m.codex.tested)}</div></div>${tchip('ok', '✓', L('Ready', 'جاهز'))}</div>
        <div class="ck-row"><span class="ck t-ok" aria-hidden="true">✓</span><div class="grow">${provider('claude')} ${code(m.claude.installed)} · ${t(m.claude.signedIn)}<div class="small muted">${t(m.claude.tested)}</div></div>${tchip('mute', '◇', L('Experimental', 'تجريبي'))}</div>
        <div class="ck-row"><span class="ck t-ok" aria-hidden="true">✓</span><div class="grow">${m.tools.map((x) => code(x.n)).join(' · ')}</div></div>
        <p class="trust">${ic('key', 'xs')}${L('Agents run on your existing ChatGPT or Claude subscription. YallaFlow never asks for, stores or bills an API key.', 'يعمل الوكلاء باشتراكك الحالي في ChatGPT أو Claude. لا يطلب YallaFlow مفتاح API ولا يحفظه ولا يحاسبك عليه أبدًا.')}</p>
      </div>
      ${yf(`<p>${L('Every piece of work moves through five stations. You will see this journey on every item:', 'كل عمل يمر بخمس محطات. سترى هذه الرحلة في كل مهمة:')}</p>`)}
      <ol class="card stations">${YF.stations.map((s, i) => `<li><span class="bs-n" aria-hidden="true">${i + 1}</span><b>${t(s.name)}</b><span class="small muted">${L('gives', 'ينتج')} ${t(s.gives)}</span></li>`).join('')}</ol>
      ${yf(`<p>${L('Agents stop at the decisions that are yours — a specification, a command, a merge. You will find them under “Needs you”, always with the rule:', 'يتوقف الوكلاء عند القرارات التي تخصك — مواصفات أو أمر أو دمج. ستجدها تحت «بانتظارك»، ومعها دائمًا القاعدة:')}</p><p class="rule">${ic('lock', 'xs')}<span>${L('Only you can decide this.', 'أنت وحدك تقرر هذا.')}</span></p>`)}
    </div>`;
  }

  /* ================= WORKSPACE ================= */
  function pipeline(empty) {
    const cnt = [0, 0, 0, 0, 0, 0], you = [0, 0, 0, 0, 0, 0], fail = [0, 0, 0, 0, 0, 0], act = [0, 0, 0, 0, 0, 0];
    if (!empty) YF.items.forEach((i) => { cnt[i.station]++; if (i.state === 'you') you[i.station]++; if (i.state === 'fail') fail[i.station]++; if (i.state === 'active') act[i.station]++; });
    return `<ol class="pipeline" aria-label="${L('Work by station', 'العمل حسب المحطة')}">${[0, 1, 2, 3, 4, 5].map((i) => `<li class="stn ${!empty && i === 1 && !S.gate.done ? 'bottleneck' : ''}"><button class="stn-b" data-go="board" data-filter-st="${i}">
        <span class="stn-n">${stName(i)}</span><span class="stn-c num">${cnt[i]}</span>
        <span class="stn-s">${you[i] ? `<span class="t-you">◆ ${you[i]} ${L('you', 'لك')}</span>` : ''}${fail[i] ? `<span class="t-fail">✕ ${fail[i]} ${L('fix', 'إصلاح')}</span>` : ''}${act[i] ? `<span class="t-work">● ${act[i]} ${L('live', 'حي')}</span>` : ''}${!you[i] && !fail[i] && !act[i] ? `<span class="muted">${i < 5 ? t(YF.stations[i].gives) : L('delivered', 'مُسلَّمة')}</span>` : ''}</span></button></li>`).join('')}</ol>`;
  }
  function workspace() {
    const empty = C().state === 'empty';
    const p = U.project();
    const head = phead(crumbP(L('Workspace', 'مساحة العمل')), esc(p.name), `<button class="btn" data-go="board">${ic('board', 'sm')}${L('All work', 'كل العمل')}</button><button class="btn primary" data-dialog="create">${ic('plus', 'sm')}${L('Create work', 'إنشاء مهمة')}</button>`, U.bidiParts(t(p.desc)) + (empty ? '' : ` · ${code(p.branch)} · ${p.team ? L('Team', 'فريق') : L('Solo', 'فردي')}`));
    if (empty) {
      return `<div class="page">${head}<div class="g-main"><div class="col">${nba('ws')}
        <section class="sec" aria-labelledby="h-gs2">${secH('h-gs2', L('How it starts', 'كيف تبدأ'))}<ol class="card getgo">
          <li class="now"><span class="bs-n">1</span><div><b>${L('Describe the first piece of work', 'صِف أول مهمة')}</b><p>${L('In your own words: “Clients can book a 30-minute slot”. Your agent classifies it and plans it with you.', 'بكلماتك: «يحجز العميل موعدًا مدته 30 دقيقة». يصنّفها الوكيل ويخطط لها معك.')}</p></div></li>
          <li><span class="bs-n">2</span><div><b>${L('Your agent is ready', 'وكيلك جاهز')}</b><p>${provider('codex')} ${t(YF.machine.codex.signedIn)} · ${t(YF.machine.codex.tested)}</p></div></li>
          <li><span class="bs-n">3</span><div><b>${L('Understanding grows with each decision', 'ينمو الفهم مع كل قرار')}</b><p>${L('A new project has nothing to scan. Project memory starts with the intent and decisions you approve.', 'المشروع الجديد لا يحتوي ما يُفحص. تبدأ ذاكرة المشروع من الفكرة والقرارات التي توافق عليها.')}</p></div></li></ol></section>
        ${agentsSection('ws')}</div>
        <aside class="col-side"><section class="card side-card"><h2 class="sc-h">${L('Project memory', 'ذاكرة المشروع')}</h2><p class="small muted">${L('0 facts. Memory is recorded from approved work — never guessed.', '0 حقائق. تُسجَّل الذاكرة من العمل المعتمد — ولا تُخمَّن.')}</p></section>
        <section class="card side-card"><h2 class="sc-h">${L('Services', 'الخدمات')}</h2><p class="small muted">${L('No services yet. Once there is code, your agent proposes how to run it and you approve each exact command.', 'لا خدمات بعد. عندما يوجد كود، يقترح الوكيل طريقة التشغيل وتوافق على كل أمر بالضبط.')}</p></section></aside></div></div>`;
    }
    const n = U.needsList().filter((a) => a.project === 'Mizan');
    const open = YF.items.concat(S.created).filter((i) => i.state !== 'done' && !(i.id === 'PF-0238' && S.gate.done && false)).sort((a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state));
    const svc = U.svcList();
    const stt = (s) => s.state === 'running' ? tchip('ok', '▲', L('Up', 'تعمل')) : s.state === 'failed' ? tchip('fail', '✕', L('Failed', 'فشلت')) : s.state === 'outside' ? tchip('mute', '◇', L('Outside', 'خارجية')) : !s.approved ? tchip('you', '◆', L('Approve', 'موافقة')) : tchip('mute', '■', L('Stopped', 'متوقفة'));
    return `<div class="page">${head}${pipeline(false)}
      <div class="g-main"><div class="col">
        ${nba('ws')}
        ${n.length ? `<section class="sec" aria-labelledby="h-ny2">${secH('h-ny2', L('Needs you', 'بانتظارك'), tchip('you', '◆', num(n.length)), `<span class="small muted">${L('Only you can decide these', 'لا يقرر هذه غيرك')}</span>`)}<div class="dgrid">${n.map((a) => U.decisionCard(a, 'ws')).join('')}</div></section>` : ''}
        ${agentsSection('ws')}
        <section class="sec" aria-labelledby="h-ow">${secH('h-ow', L('Open work', 'العمل المفتوح'), `<span class="cnt num">${open.length}</span>`, `<button class="lnk" data-go="board">${L('Board & list', 'اللوحة والقائمة')} ${U.arrow()}</button>`)}${workList(open)}</section>
      </div>
      <aside class="col-side" aria-label="${L('Project health', 'صحة المشروع')}">
        <section class="card side-card" aria-labelledby="h-svc"><div class="sc-row"><h2 class="sc-h" id="h-svc">${L('Services', 'الخدمات')}</h2><button class="lnk small" data-go="services">${L('Open', 'فتح')}</button></div><ul class="mini">${svc.map((s) => `<li><button class="cellbtn row" data-go="services" data-svc="${s.id}"><span class="grow">${esc(s.name)}</span>${stt(s)}</button></li>`).join('')}</ul></section>
        <section class="card side-card" aria-labelledby="h-ver"><div class="sc-row"><h2 class="sc-h" id="h-ver">${L('Recent checks', 'آخر عمليات التحقق')}</h2><button class="lnk small" data-go="verify">${L('Open', 'فتح')}</button></div><ul class="mini">${YF.verification.slice(0, 4).map((v) => `<li><button class="cellbtn row" data-go="verify" data-v="${v.id}">${code(v.id)}<span class="grow small">${code(v.item)} ${num(v.passed)}/${num(v.passed + v.failed)}</span>${v.ok ? tchip('ok', '✓', L('Passed', 'ناجح')) : tchip('fail', '✕', L('Failed', 'فشل'))}</button></li>`).join('')}</ul></section>
        <section class="card side-card" aria-labelledby="h-mm"><div class="sc-row"><h2 class="sc-h" id="h-mm">${L('Memory', 'الذاكرة')}</h2><button class="lnk small" data-go="memory">${L('Open', 'فتح')}</button></div><p class="kpi-row"><span><b class="num">86</b> ${L('facts', 'حقيقة')}</span><span class="t-you"><b class="num">4</b> ◆ ${L('need care', 'تحتاج عناية')}</span></p><p class="small muted">${t(YF.memory.understanding.approvedBy)}</p></section>
        <section class="card side-card" aria-labelledby="h-dg2"><h2 class="sc-h" id="h-dg2">${L('Since yesterday', 'منذ أمس')}</h2>${digest()}</section>
      </aside></div></div>`;
  }

  /* ================= BOARD (Work) ================= */
  function board() {
    const filters = [['all', L('All', 'الكل'), '', ''], ['you', t(YF.states.you.label), 'you', '◆'], ['fail', t(YF.states.fail.label), 'fail', '✕'], ['active', t(YF.states.active.label), 'work', '●'], ['paused', t(YF.states.paused.label), 'mute', '‖'], ['queued', t(YF.states.queued.label), 'queue', '◷'], ['done', t(YF.states.done.label), 'ok', '✓']];
    const all = YF.items.concat(S.created);
    const list = all.filter((i) => (S.filter === 'all' || i.state === S.filter) && (S.filterSt == null || i.station === S.filterSt) && (!S.q || (i.id + t(i.title)).toLowerCase().includes(S.q.toLowerCase())));
    const bar = `<div class="toolbar">
      <div class="seg" role="group" aria-label="${L('View', 'العرض')}"><button aria-pressed="${S.view === 'list'}" data-view="list">${ic('menu', 'sm')}${L('List', 'قائمة')}</button><button aria-pressed="${S.view === 'board'}" data-view="board">${ic('board', 'sm')}${L('Board', 'لوحة')}</button></div>
      <div class="fchips" role="group" aria-label="${L('Filter by state', 'تصفية حسب الحالة')}">${filters.map(([k, l, tone, g]) => `<button class="fchip ${tone ? 't-' + tone : ''}" aria-pressed="${S.filter === k}" data-filter="${k}">${g ? `<span aria-hidden="true">${g}</span>` : ''}${l} <span class="num">${k === 'all' ? all.length : all.filter((i) => i.state === k).length}</span></button>`).join('')}</div>
      ${S.filterSt != null ? `<button class="fchip on" data-filter-st="clear">${stName(S.filterSt)} ✕</button>` : ''}
      <label class="search">${ic('search', 'sm')}<span class="sr">${L('Search work', 'ابحث في المهام')}</span><input id="q" type="search" value="${esc(S.q)}" placeholder="${L('Search ID or title', 'ابحث برقم أو عنوان')}"></label>
    </div>`;
    const card = (i) => `<li><button class="kcard ${i.state === 'you' ? 'c-you' : i.state === 'fail' ? 'c-fail' : i.state === 'active' ? 'c-work' : ''}" data-item="${i.id}">
      <span class="c-top">${code(i.id)}<span class="muted small">${t(YF.types[i.type])} · ${t(YF.scopes[i.scope])}</span></span>
      <span class="c-title">${esc(t(i.title))}</span>
      <span class="c-st">${chip(i.state)}${i.conflict ? tchip('fail', '⚠', L('conflict', 'تعارض')) : ''}</span>
      <span class="c-ft">${meter(i.completion, i.state === 'fail' ? 'fail' : i.state === 'done' ? 'ok' : 'work')}<span class="num small">${i.completion}%</span>${i.agent ? provider(i.agent) : `<span class="small muted">${L('no agent', 'بلا وكيل')}</span>`}</span></button></li>`;
    const boardV = `<div class="kanban">${[0, 1, 2, 3, 4, 5].map((s) => { const col = list.filter((i) => i.station === s); return `<section class="col" aria-labelledby="col-${s}"><header class="col-h"><h2 id="col-${s}">${stName(s)}</h2><span class="num">${col.length}</span></header><ul class="cards">${col.map(card).join('') || `<li class="col-empty">${L('Nothing here', 'لا شيء هنا')}</li>`}</ul></section>`; }).join('')}</div>`;
    const sorted = list.slice().sort((a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state));
    const listV = sorted.length ? workList(sorted) : `<p class="card empty-s">${L('No work matches this filter.', 'لا مهام تطابق هذا الفلتر.')}</p>`;
    return `<div class="page wide">${phead(crumbP(L('Work', 'العمل')), L('Work', 'العمل'), `<button class="btn primary" data-dialog="create">${ic('plus', 'sm')}${L('Create work', 'إنشاء مهمة')}</button>`, L('Every change, small or large, is a work item that moves through five stations.', 'كل تغيير، صغيرًا كان أو كبيرًا، هو مهمة تمر بخمس محطات.'))}${bar}${S.busy.board ? `<div class="skel-wrap" aria-busy="true">${'<div class="skel"></div>'.repeat(6)}</div>` : S.view === 'board' ? boardV : listV}</div>`;
  }

  /* ================= WORK ITEM (list + detail) ================= */
  function traceView(rows) {
    return `<div class="trace"><div class="tr-axis" aria-hidden="true"><span>${L('Mon', 'الإثنين')} 09:58</span><span>${L('Mon', 'الإثنين')} 18:00</span><span>${L('Tue', 'الثلاثاء')} 10:00</span><span>${L('now', 'الآن')}</span></div>
      ${rows.map((r) => `<div class="tr-row"><div class="tr-lab"><span class="tr-st">${t(YF.stations[r.st].name)}</span>${code(r.cp, 'dim')}</div><div class="tr-track"><span class="tr-bar st-${r.st + 1} ${r.live ? 'live' : ''} ${r.gate ? 'gate' : ''} ${r.waiting ? 'waiting' : ''}" style="inset-inline-start:${r.a}%;inline-size:${Math.max(r.b - r.a, 1.5)}%"></span><span class="tr-txt" style="${r.a > 50 ? `inset-inline-end:${100 - r.b}%;text-align:end` : `inset-inline-start:${r.a}%`}">${r.gate ? '<span class="t-you">◆</span> ' : ''}${r.ok ? '<span class="t-ok">✓</span> ' : ''}${r.live ? '<span class="t-work">●</span> ' : ''}${rich(t(r.label))} <span class="muted">· ${typeof r.at === 'string' ? (C().lang === 'ar' ? r.at.replace('Mon', 'الإثنين').replace('Tue', 'الثلاثاء') : r.at) : t(r.at)} · ${r.who === 'you' ? L('you', 'أنت') : r.who}</span></span></div></div>`).join('')}</div>`;
  }
  function chain(st) {
    return `<ol class="chain" aria-label="${L('Stations', 'المحطات')}">${YF.stations.map((s, i) => `<li class="${i < st ? 'done' : i === st ? 'cur' : ''}"><span class="ch-g" aria-hidden="true">${i < st ? '✓' : i === st ? '●' : '○'}</span>${t(s.name)}<span class="sr">${i < st ? L('done', 'تم') : i === st ? L('current', 'الحالية') : L('not started', 'لم تبدأ')}</span></li>`).join('')}</ol>`;
  }
  function gateRows() {
    return [{ st: 0, cp: 'INTAKE', label: { en: 'Request received', ar: 'استلام الطلب' }, a: 0, b: 8, at: 'Mon 14:10', who: 'you' }, { st: 0, cp: 'CURRENT_BEHAVIOR', label: { en: 'Dashboard totals read · 9 files', ar: 'قراءة إجماليات اللوحة · 9 ملفات' }, a: 8, b: 30, at: 'Tue 09:20', who: 'codex' }, { st: 1, cp: 'REQUESTED_DELTA', label: { en: 'REQ-001..003 recorded', ar: 'تسجيل REQ-001..003' }, a: 30, b: 52, at: 'Tue 09:58', who: 'codex' }, { st: 1, cp: 'SPECIFICATION', label: S.gate.done ? { en: 'Gate decided by you', ar: 'قررتَ في البوابة' } : { en: 'Specification gate — waiting for you', ar: 'بوابة المواصفات — بانتظارك' }, a: 52, b: S.gate.done ? 100 : 98, at: '10:24', who: 'you', gate: true, waiting: !S.gate.done }];
  }
  function gateInline() {
    const G = S.gate;
    if (G.done) return `<article class="dcard done" aria-labelledby="gd-h"><div class="dc-k"><span class="t-ok"><span class="g" aria-hidden="true">✓</span> ${L('Decision recorded', 'تم تسجيل القرار')}</span><span class="dc-m">${L('by Mariam at', 'من مريم الساعة')} ${code('10:43')}</span></div><h3 class="dc-t" id="gd-h">${G.done === 'approve' ? L('Specification approved', 'تمت الموافقة على المواصفات') : L('Changes requested', 'طُلبت تعديلات')}</h3><blockquote class="quote">${esc(G.note)}</blockquote><p class="small muted">${L('Recorded in the gate review ledger.', 'سُجّل في سجل مراجعات البوابة.')}</p></article>`;
    const ok = G.note.trim().length >= 3 && G.tick;
    return `<article class="dcard gate" id="gate" aria-labelledby="gate-h"><div class="dc-k"><span class="t-you"><span class="g" aria-hidden="true">◆</span> ${L('Review gate · specification', 'بوابة مراجعة · المواصفات')}</span><span class="dc-m">${L('waiting 18 min', 'منذ 18 دقيقة')}</span></div>
      <h3 class="dc-t" id="gate-h">${L('Your decision', 'قرارك')}</h3>
      <p class="dc-sub">${L('Codex stopped here because this change touches financial totals across branches (Large). Nothing continues until you decide.', 'توقف Codex هنا لأن هذا التغيير يمس الإجماليات المالية عبر الفروع (كبير). لا شيء يستمر حتى تقرر.')}</p>
      <fieldset class="radios two"><legend class="sr">${L('Decision', 'القرار')}</legend>
        <label class="rad ${G.decision === 'approve' ? 'on' : ''}"><input type="radio" name="gd" value="approve" data-act="gate-dec" ${G.decision === 'approve' ? 'checked' : ''}><span><b>${L('Approve', 'موافقة')}</b><span class="small muted">${L('Codex continues to the plan.', 'يتابع Codex إلى الخطة.')}</span></span></label>
        <label class="rad ${G.decision === 'changes' ? 'on' : ''}"><input type="radio" name="gd" value="changes" data-act="gate-dec" ${G.decision === 'changes' ? 'checked' : ''}><span><b>${L('Request changes', 'طلب تعديلات')}</b><span class="small muted">${L('Codex revises the specification.', 'يراجع Codex المواصفات.')}</span></span></label>
      </fieldset>
      <label class="fld"><span>${L('Note', 'ملاحظة')} <span class="req-m">${L('required', 'مطلوبة')}</span></span><textarea id="gate-note" class="gate-note" rows="3" aria-required="true" placeholder="${L('What did you check? What should the agent keep in mind?', 'ماذا راجعت؟ وما الذي يجب أن يتذكره الوكيل؟')}">${esc(G.note)}</textarea></label>
      <label class="tick"><input type="checkbox" id="gate-tick" class="gate-tick" data-act="gate-tick" ${G.tick ? 'checked' : ''}><span>${L('I reviewed the specification and its acceptance criteria.', 'راجعت المواصفات ومعايير القبول الخاصة بها.')}</span></label>
      <div class="dc-a"><button class="btn ${G.decision === 'approve' ? 'primary' : 'you'} gate-go" id="gate-go" data-act="gate-go" aria-disabled="${!ok}" aria-describedby="gate-why" ${G.busy ? 'aria-busy="true"' : ''}>${G.busy ? '<span class="spin" aria-hidden="true"></span>' + L('Recording…', 'جارٍ التسجيل…') : G.decision === 'approve' ? L('Approve specification', 'وافق على المواصفات') : L('Request changes', 'اطلب تعديلات')}</button><span class="why gate-why" id="gate-why">${!G.note.trim() ? L('Write a note to continue.', 'اكتب ملاحظة للمتابعة.') : !G.tick ? L('Tick “I reviewed…” to continue.', 'ضع علامة «راجعت…» للمتابعة.') : ''}</span></div>
      <p class="rule">${ic('lock', 'xs')}<span>${L('Only you can decide this. Agents propose, never approve. Approving this gate does not approve the plan.', 'أنت وحدك تقرر هذا. الوكلاء يقترحون ولا يوافقون. الموافقة على هذه البوابة لا تعني الموافقة على الخطة.')}</span></p></article>`;
  }
  function itemScreen() {
    const approval = C().state === 'approval';
    const id = approval ? 'PF-0238' : S.itemId;
    const it = item(id) || item('PF-0241');
    const D = YF.detail;
    const isMain = it.id === 'PF-0241', isGate = it.id === 'PF-0238';
    const tabs = isGate ? [['spec', L('Specification', 'المواصفات')], ['activity', L('Activity', 'النشاط')]] : isMain ? [['activity', L('Activity', 'النشاط')], ['plan', L('Plan & request', 'الخطة والطلب')], ['criteria', L('Criteria', 'المعايير')], ['files', L('Files', 'الملفات')], ['memory', L('Memory', 'الذاكرة')]] : [['activity', L('Summary', 'الملخص')]];
    const tab = tabs.some(([k]) => k === S.tab) ? S.tab : tabs[0][0];
    const nextTone = isGate && !S.gate.done ? 'you' : it.state === 'fail' ? 'fail' : it.state === 'active' ? 'work' : 'mute';
    const primary = isGate ? (S.gate.done ? `<button class="btn" data-go="chat">${L('Open the conversation', 'افتح المحادثة')}</button>` : `<button class="btn you" data-act="gate-focus">${L('Review and decide', 'راجع وقرّر')}</button>`) : it.state === 'fail' ? `<button class="btn primary" data-go="verify" data-state="failed">${L('See failures', 'عرض الإخفاقات')}</button>` : `<button class="btn primary" data-go="chat">${ic('chat', 'sm')}${L('Open the conversation', 'افتح المحادثة')}</button>`;
    let rows;
    if (isMain) rows = B.trace;
    else if (isGate) rows = gateRows();
    else rows = [0, 1, 2, 3, 4].filter((s) => s <= Math.min(it.station, 4)).map((s, k) => ({ st: s, cp: YF.stations[s].stages[YF.stations[s].stages.length - 1], label: YF.stations[s].name, a: k * 20, b: k * 20 + 18, at: t(it.last), who: it.agent || 'you', live: s === it.station && it.state === 'active' }));
    const acSt = { satisfied: ['ok', '✓', L('Satisfied', 'مُستوفى')], partial: ['you', '◐', L('Partial', 'جزئي')], 'not-assessed': ['mute', '○', L('Not assessed', 'لم يُقيَّم')] };
    let body = '';
    if (tab === 'spec') {
      const g = B.gate;
      body = `<p class="lead">${esc(t(g.summary))}</p><dl class="spec">${g.sections.map((s) => `<dt>${t(s.h)}</dt><dd>${rich(t(s.p))}</dd>`).join('')}</dl>
        <h3 class="h3">${L('Acceptance criteria', 'معايير القبول')}</h3><ul class="ac">${g.criteria.map((c) => `<li><div class="ac-h">${code(c.id)}</div><p>${esc(t(c.text))}</p></li>`).join('')}</ul>
        <p class="note-q">${ic('chat', 'xs')} ${rich(t(g.question))}</p>${gateInline()}`;
    } else if (tab === 'activity') {
      body = isMain ? activityFeed(true) : isGate ? `<div class="feed">${receipt({ kind: 'read', at: '09:20', title: { en: 'Read 9 files', ar: 'قرأ 9 ملفات' }, items: ['app/Http/Controllers/DashboardController.php', 'app/Services/Totals.php', 'resources/js/pages/Dashboard.vue', '…'] }, 'g1')}${receipt({ kind: 'edit', at: '10:20', title: { en: 'Wrote the specification (v2)', ar: 'كتب المواصفات (الإصدار 2)' }, diff: ['+3 REQ', '+3 AC'], items: ['.yallaflow/work/PF-0238/work.md  · Specification', '.yallaflow/work/PF-0238/requirements.yaml'] }, 'g2')}<p class="cpline"><span class="t-you" aria-hidden="true">◆</span> ${L('Specification gate opened — waiting for your decision', 'فُتحت بوابة المواصفات — بانتظار قرارك')} <span class="m-at">10:24</span></p></div>`
        : `<p>${rich(t(it.next))}</p><p class="small muted">${L('Activity, criteria and evidence appear as this item moves through its stations.', 'يظهر النشاط والمعايير والأدلة مع تقدم المهمة عبر محطاتها.')}</p>`;
    } else if (tab === 'plan') {
      body = `<div class="g-2"><div><h3 class="h3 first">${L('Plan · step 3 of 5', 'الخطة · الخطوة 3 من 5')}</h3><ol class="plan">${D.plan.map((p, i) => `<li class="${p.done ? 'done' : p.now ? 'now' : ''}"><span class="pl-g" aria-hidden="true">${p.done ? '✓' : p.now ? '●' : i + 1}</span>${rich(t(p.t))}${p.now ? `<span class="small t-work"> ${L('in progress', 'قيد التنفيذ')}</span>` : ''}</li>`).join('')}</ol></div>
        <div><h3 class="h3 first">${L('Request & sources', 'الطلب والمصادر')}</h3><p class="req">${esc(t(D.request))}</p><ul class="att">${D.attachments.map((a) => `<li>${ic('file', 'sm')}${code(a.name)}<span class="muted small">${a.size} · ${code(a.id)} · ${t(a.text)}</span></li>`).join('')}</ul>
        <div class="qa">${D.questions.map((q) => `<p><b>${code(q.id)}</b> ${esc(t(q.q))}<br><span class="t-ok">↳</span> ${esc(t(q.a))}</p>`).join('')}</div></div></div>`;
    } else if (tab === 'criteria') {
      body = `<p class="small muted">${L('DONE needs every criterion satisfied. Now: 2 of 4.', 'الاكتمال يتطلب استيفاء كل المعايير. الآن: 2 من 4.')}</p><ul class="ac">${D.criteria.map((c) => { const s = acSt[c.status]; return `<li><div class="ac-h">${code(c.id)}${tchip(s[0], s[1], s[2])}</div><p>${esc(t(c.text))}</p>${c.evidence ? `<span class="small muted">${L('evidence', 'الدليل')} ${code(c.evidence)}</span>` : ''}</li>`; }).join('')}</ul>`;
    } else if (tab === 'files') {
      body = `<ul class="files">${D.files.map((f) => `<li>${code(f.path)}<span class="diffn"><span class="add">+${f.add}</span> <span class="del">−${f.del}</span></span></li>`).join('')}</ul>`;
    } else {
      body = `<ul class="memu">${D.memoryUsed.map((mid) => { const f = YF.memory.areas.flatMap((a) => a.facts).find((x) => x.id === mid); return `<li><div class="ac-h">${code(mid)}${f.fresh === 'stale' ? tchip('you', '◆', L('May be stale', 'قد تكون قديمة')) : tchip('ok', '✓', L('Fresh', 'حديثة'))}</div><p>${rich(t(f.text))}</p></li>`; }).join('')}</ul>`;
    }
    const all = YF.items.concat(S.created).slice().sort((a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state));
    const shown = all.filter((i) => !S.iq || (i.id + t(i.title)).toLowerCase().includes(S.iq.toLowerCase()));
    return `<div class="split">
      <nav class="ilist" aria-label="${L('Work items', 'المهام')}"><div class="il-h"><span class="ml">${L('Work · Mizan', 'العمل · ميزان')}</span><label class="search sm">${ic('search', 'sm')}<span class="sr">${L('Filter work items', 'تصفية المهام')}</span><input id="iq" type="search" value="${esc(S.iq || '')}" placeholder="${L('Filter', 'تصفية')}"></label></div>${workList(shown, { compact: true, cur: it.id })}</nav>
      <div class="idetail">
        <div class="ihead"><div class="crumb"><button class="lnk" data-go="board">${C().lang === 'ar' ? '→' : '←'} ${L('Work', 'العمل')}</button><span class="cs" aria-hidden="true">/</span>${code(it.id)}</div>
          <div class="ih-row"><h1 id="page-h" tabindex="-1">${esc(t(it.title))}</h1>
          <div class="ih-tags"><span class="tag">${t(YF.types[it.type])}</span><span class="tag ${it.scope === 'architectural' ? 'big' : ''}">${t(YF.scopes[it.scope])}</span>${isGate && S.gate.done ? tchip('work', '●', L('Agent working', 'الوكيل يعمل')) : chip(it.state)}
          <button class="ibtn bordered" data-menu="item" aria-haspopup="menu" aria-expanded="${S.menu === 'item'}" aria-label="${L('More actions', 'إجراءات أخرى')}">${ic('more')}</button></div></div>
          <div class="nextbar t-${nextTone}"><span class="nb-who">${isGate && !S.gate.done ? `◆ ${L('Your turn', 'دورك')}` : it.agent ? `● ${it.agent === 'codex' ? 'Codex' : 'Claude Code'}` : L('Agent', 'الوكيل')}</span><span class="nb-t">${isGate && S.gate.done ? (S.gate.done === 'approve' ? L('Approved with your note. Codex continues to the plan.', 'تمت الموافقة مع ملاحظتك. يتابع Codex إلى الخطة.') : L('Changes requested. Codex revises the specification.', 'طُلبت تعديلات. يراجع Codex المواصفات.')) : rich(t(it.next))}</span>${primary}</div>
        </div>
        <section class="pnl trace-h" aria-labelledby="h-trace"><header class="pnl-h"><h2 id="h-trace">${L('Progress · checkpoint trace', 'التقدم · أثر نقاط التحقق')}</h2><span class="pnl-meta">${chain(Math.min(isGate && S.gate.done === 'approve' ? 1 : it.station, 4))}</span></header><div class="pnl-b flush">${traceView(rows)}</div></section>
        <div class="tabs" role="tablist" aria-label="${L('Item sections', 'أقسام المهمة')}">${tabs.map(([k, l]) => `<button role="tab" id="tab-${k}" aria-selected="${tab === k}" aria-controls="tabp" tabindex="${tab === k ? 0 : -1}" data-tab="${k}">${l}</button>`).join('')}</div>
        <div class="tabp" id="tabp" role="tabpanel" aria-labelledby="tab-${tab}">${body}</div>
      </div></div>`;
  }

  /* ================= CHAT (agent conversation) ================= */
  function chat() {
    const working = C().state === 'working';
    const sess = YF.sessions.filter((s) => s.project === 'Mizan');
    const sideL = `<nav class="sesslist" aria-label="${L('Sessions', 'الجلسات')}"><div class="ml pad">${L('Sessions · Mizan', 'الجلسات · ميزان')}</div>${sess.map((s) => `<button class="sess ${s.id === 'S-31' ? 'on' : ''}" ${s.id === 'S-31' ? 'aria-current="true"' : ''} data-go="${s.lane ? 'queue' : s.state === 'interrupted' ? 'agents' : 'chat'}" ${s.state === 'interrupted' ? 'data-state="interrupted"' : ''}><span class="ss-top">${code(s.id)}${schip(s.state)}</span><span class="ss-t">${esc(t(s.title))}</span><span class="small muted">${provider(s.provider)} · ${code(s.item)}</span></button>`).join('')}</nav>`;
    const D = YF.detail;
    const ctxPane = `<aside class="chatctx" aria-label="${L('Context', 'السياق')}">
      <div class="cc-sec"><div class="ml">${L('Work item', 'المهمة')}</div><button class="cellbtn" data-item="PF-0241">${code('PF-0241')} <b>${esc(t(item('PF-0241').title))}</b></button>${chain(2)}</div>
      <div class="cc-sec"><div class="ml">${L('Plan', 'الخطة')}</div><ol class="plan sm">${D.plan.map((p, i) => `<li class="${p.done ? 'done' : p.now ? 'now' : ''}"><span class="pl-g" aria-hidden="true">${p.done ? '✓' : p.now ? '●' : i + 1}</span>${rich(t(p.t))}</li>`).join('')}</ol></div>
      <div class="cc-sec"><div class="ml">${L('Changed files', 'الملفات المعدّلة')}</div><ul class="files sm">${D.files.slice(0, 4).map((f) => `<li>${code(f.path.split('/').pop())}<span class="diffn"><span class="add">+${f.add}</span> <span class="del">−${f.del}</span></span></li>`).join('')}</ul></div>
      <p class="trust cc-trust">${ic('key', 'xs')}${L('Runs on your ChatGPT subscription through Codex. No API key is used or stored.', 'يعمل باشتراك ChatGPT عبر Codex. لا يُستخدم مفتاح API ولا يُحفظ.')}</p></aside>`;
    return `<div class="g-chat">${sideL}<section class="console" aria-labelledby="page-h">
      <header class="con-h"><div><h1 id="page-h" tabindex="-1">${code('S-31')} ${L('Partial refunds', 'الاسترداد الجزئي')}</h1><span class="small muted">${provider('codex')} · ${code('PF-0241')} · ${L('asks before commands', 'يستأذن قبل الأوامر')}</span></div>
        <div class="con-a">${S.perm ? schip('working') : schip('you')}<button class="btn sm" data-act="toast-pause">${ic('pause', 'sm')}${L('Pause', 'إيقاف مؤقت')}</button><button class="btn sm danger" data-act="toast-stop">${ic('stop', 'sm')}${L('Stop', 'إيقاف')}</button></div></header>
      <div class="transcript" id="transcript">${activityFeed(working || true)}</div>
      <form class="composer" onsubmit="return false"><span class="prompt" aria-hidden="true">›</span><label class="sr" for="composer">${L('Message to Codex', 'رسالة إلى Codex')}</label><textarea id="composer" rows="2" placeholder="${working ? L('Codex is working — your message is delivered at its next turn', 'Codex يعمل — تصل رسالتك في دوره التالي') : L('Message Codex, or /verify  /status  /handoff', 'راسل Codex، أو ‎/verify  /status  /handoff')}">${esc(S.composer)}</textarea>
        <div class="comp-a"><span class="cmds">${['/verify', '/status', '/handoff', '@PF-0241'].map((c) => `<button type="button" class="tg sm" data-cmd="${c}">${code(c)}</button>`).join('')}</span><button type="button" class="btn primary sm" data-act="send">${L('Send', 'إرسال')} <kbd>↵</kbd></button></div></form>
    </section>${ctxPane}</div>`;
  }

  /* ================= AGENTS (power-user view: B in full) ================= */
  function eventLog(empty) {
    const ev = empty ? [{ at: '10:40:12', lvl: 'info', src: 'nawa', text: { en: 'project created in ~/work/nawa (new project, Solo)', ar: 'أُنشئ المشروع في ~/work/nawa (مشروع جديد، فردي)' } }] : B.events.concat(S.logExtra || []);
    const g = { ok: '✓', fail: '✕', you: '◆', work: '●', info: '·' };
    return `<section class="dock ${S.logOpen ? 'open' : ''}" aria-label="${L('Event log', 'سجل الأحداث')}">
      <header class="dock-h"><button class="dock-t" data-act="log" aria-expanded="${S.logOpen}">${ic('chev', 'sm rot')}<span class="ml">${L('Event log', 'سجل الأحداث')}</span><span class="dock-n num">${ev.length}</span></button>
      ${S.logOpen ? '' : (() => { const e = ev[ev.length - 1]; return `<button class="dock-last l-${e.lvl}" data-act="log" tabindex="-1" aria-hidden="true"><span class="l-at code">${e.at}</span><span class="l-g">${g[e.lvl]}</span><span class="l-src code">${e.src}</span><span class="l-tx">${esc(t(e.text))}</span></button>`; })()}
      <span class="dock-f">${(S.logOpen ? ['all', 'you', 'fail'] : []).map((f) => `<button class="tg sm" aria-pressed="${(S.logF || 'all') === f}" data-logf="${f}">${f === 'all' ? L('All', 'الكل') : f === 'you' ? '◆ ' + L('Needs you', 'بانتظارك') : '✕ ' + L('Failures', 'الإخفاقات')}</button>`).join('')}</span></header>
      ${S.logOpen ? `<ol class="log" aria-live="polite">${ev.filter((e) => !S.logF || S.logF === 'all' || e.lvl === S.logF).slice().reverse().map((e) => `<li class="l-${e.lvl}"><span class="l-at" dir="ltr">${e.at}</span><span class="l-g" aria-hidden="true">${g[e.lvl]}</span><span class="l-src" dir="ltr">${e.src}</span><span class="l-tx">${rich(t(e.text))}</span></li>`).join('')}</ol>` : ''}
    </section>`;
  }
  function agents() {
    const inter = C().state === 'interrupted';
    const H = B.handoff;
    const rows = YF.sessions.concat([{ id: 'L-4', provider: 'codex', item: 'PF-0242', state: 'working', title: { en: 'Arabic receipts', ar: 'الإيصالات بالعربية' }, since: { en: '1 min', ar: 'دقيقة' }, step: { en: 'Implementing in lane-4', ar: 'التنفيذ في lane-4' }, lane: true, project: 'Mizan' }]).map((s) => Object.assign({}, s, s.id === 'S-29' && S.resumed ? { state: 'working', provider: 'codex', step: { en: 'Continuing from the recorded handoff', ar: 'يتابع من آخر تسليم مسجّل' } } : {}, S.sessions[s.id] || {}));
    const ctl = (s) => {
      if (s.state === 'working') return `<button class="btn sm" data-sess="${s.id}" data-do="pause">${ic('pause', 'sm')}<span>${L('Pause', 'إيقاف مؤقت')}</span></button><button class="btn sm" data-sess="${s.id}" data-do="switch">${ic('swap', 'sm')}<span>${L('Switch agent', 'تبديل الوكيل')}</span></button><button class="btn sm danger" data-sess="${s.id}" data-do="stop">${ic('stop', 'sm')}<span>${L('Stop', 'إيقاف')}</span></button>`;
      if (s.state === 'interrupted' || s.state === 'paused') return `<button class="btn sm primary" data-act="resume">${ic('resume', 'sm')}<span>${L('Resume', 'استئناف')}</span></button>`;
      if (s.state === 'done') return `<button class="btn sm" data-go="merge">${L('Review & merge', 'مراجعة ودمج')}</button>`;
      if (s.state === 'blocked') return `<button class="btn sm" data-go="merge" data-state="conflict">${L('Resolve', 'معالجة')}</button>`;
      if (s.state === 'stopped') return `<span class="small muted">${L('Working tree kept', 'شجرة العمل محفوظة')}</span>`;
      return `<button class="btn sm" data-go="verify" data-state="failed">${L('See failure', 'عرض الفشل')}</button>`;
    };
    const roster = `<div class="tscroll"><table class="tbl roster"><thead><tr><th scope="col">${L('Agent', 'الوكيل')}</th><th scope="col">${L('Session · item', 'الجلسة · المهمة')}</th><th scope="col">${L('State', 'الحالة')}</th><th scope="col">${L('Current step', 'الخطوة الحالية')}</th><th scope="col">${L('Elapsed', 'المدة')}</th><th scope="col">${L('Controls', 'التحكم')}</th></tr></thead><tbody>${rows.map((s) => `<tr class="${s.id === 'S-29' && inter ? 'hl' : ''}"><td>${provider(s.provider)}<div class="small muted">${esc(s.project)}${s.lane ? ' · ' + L('parallel', 'موازٍ') : ''}</div></td><td>${code(s.id)} ${code(s.item)}<div class="small">${esc(t(s.title))}</div></td><td>${schip(s.state)}</td><td class="step">${rich(t(s.step))}</td><td class="small muted">${t(s.since)}</td><td class="ctl">${ctl(s)}</td></tr>`).join('')}</tbody></table></div>`;
    const resumed = S.resumed;
    const resume = `<section class="pnl resume ${inter ? 'focus' : ''}" aria-labelledby="rs-h"><header class="pnl-h"><h2 id="rs-h">${resumed ? '✓ ' + L('Resumed from the recorded handoff', 'تم الاستئناف من آخر تسليم مسجّل') : '‖ ' + L('Interrupted session · resume where it stopped', 'جلسة متوقفة · تابع من حيث توقفت')}</h2><span class="pnl-meta">${code('S-29')} · ${provider('claude')} · ${code('PF-0239')}</span></header><div class="pnl-b">
      <div class="rs-grid"><div><p>${L('Claude Code stopped at 08:42 in the middle of a step: the usage limit of your Claude subscription was reached. It is available again at 14:00.', 'توقف Claude Code الساعة 08:42 في منتصف خطوة: بلغ اشتراكك في Claude حد الاستخدام. يعود متاحًا الساعة 14:00.')}</p>
        <p class="small muted">${L('Nothing was lost. The working tree is kept as it is, and the next session starts from this recorded handoff — not from the chat history.', 'لم يضع شيء. تبقى شجرة العمل كما هي، وتبدأ الجلسة التالية من هذا التسليم المسجّل — وليس من سجل المحادثة.')}</p>
        <div class="rs-a">${resumed ? tchip('work', '●', L('Codex is continuing PF-0239', 'Codex يتابع PF-0239')) : `<button class="btn primary" data-act="resume" ${S.busy.resume ? 'aria-busy="true"' : ''}>${S.busy.resume ? '<span class="spin" aria-hidden="true"></span>' + L('Loading handoff…', 'جارٍ تحميل التسليم…') : ic('resume', 'sm') + L('Continue now with Codex', 'تابع الآن مع Codex')}</button><button class="btn" data-act="resume-later">${L('Resume with Claude Code at 14:00', 'استأنف مع Claude Code الساعة 14:00')}</button><button class="btn ghost" data-item="PF-0239">${L('Open PF-0239', 'فتح PF-0239')}</button>`}</div></div>
      <dl class="handoff" dir="ltr" aria-label="${L('Recorded handoff', 'التسليم المسجّل')}">${H.lines.map((l) => { const m = l.match(/^(\S.*?)\s{2,}(.*)$/); return `<dt>${esc(m[1])}</dt><dd>${esc(m[2])}</dd>`; }).join('')}</dl></div></div></section>`;
    const m = YF.machine;
    const mach = pnl(L('Agents on this machine', 'الوكلاء على هذا الجهاز'), `<ul class="machine"><li>${provider('codex')}<span class="grow">${code(m.codex.installed)} · ${code(m.codex.adapter)}<br><span class="small">${t(m.codex.signedIn)} · ${t(m.codex.tested)}</span></span>${tchip('ok', '✓', L('Ready', 'جاهز'))}</li><li>${provider('claude')}<span class="grow">${code(m.claude.installed)}<br><span class="small">${t(m.claude.signedIn)} · ${t(m.claude.tested)}</span></span>${tchip('ok', '✓', L('Ready', 'جاهز'))}</li></ul><p class="trust">${ic('key', 'xs')}${L('Subscriptions only. YallaFlow never asks for, stores or bills an API key.', 'الاشتراكات فقط. لا يطلب YallaFlow مفتاح API ولا يحفظه ولا يحاسب عليه.')}</p>`, { hid: 'h-mach' });
    return `<div class="with-dock"><div class="scroll">${phead(crumbP(L('Agents', 'الوكلاء')), L('Agents', 'الوكلاء'), `<button class="btn" data-go="queue">${ic('queue', 'sm')}${L('Queue & parallel', 'الطابور والتوازي')}</button><button class="btn primary" data-go="chat">${ic('chat', 'sm')}${L('New session', 'جلسة جديدة')}</button>`, L('Every agent run in this project, live — the full control-room view. Controls act on the session, never on your branch.', 'كل تشغيل للوكلاء في هذا المشروع، مباشرة — عرض غرفة التحكم الكامل. أدوات التحكم تعمل على الجلسة، ولا تمس فرعك أبدًا.'))}
      ${inter ? resume : ''}
      ${pnl(L('Timeline — today', 'الخط الزمني — اليوم'), swimlane(false), { hid: 'h-sl', flush: true, meta: tchip('work', '●', `${num(U.runningCount())} ${L('running', 'تعمل')}`) })}
      <div class="spacer"></div>
      ${pnl(L('Sessions', 'الجلسات'), roster, { hid: 'h-roster', flush: true })}
      ${inter ? '' : `<div class="spacer"></div>${resume}`}<div class="spacer"></div>${mach}</div>${eventLog(false)}</div>`;
  }

  /* ================= QUEUE ================= */
  function queue() {
    const qs = { running: tchip('work', '●', L('Running', 'تعمل')), waiting: tchip('queue', '◷', L('Waiting', 'تنتظر')) };
    const q = `<div class="q-h"><span>${code('Q-7')} · ${provider('codex')}</span>${S.queuePaused ? tchip('mute', '‖', L('Paused', 'موقوف')) : tchip('work', '●', L('Running', 'يعمل'))}</div>
      <ol class="qlist">${S.queueOrder.map((id, i) => { const it = item(id); const st = i === 0 ? 'running' : 'waiting'; return `<li><span class="q-n num">${i + 1}</span><div class="grow"><button class="cellbtn" data-item="${id}">${code(id)} <b>${esc(t(it.title))}</b></button><div class="small muted">${t(YF.types[it.type])} · ${t(YF.scopes[it.scope])}</div></div>${qs[st]}<span class="q-ord"><button class="ibtn sm" data-qmove="${i}:-1" aria-label="${L('Move up', 'تحريك لأعلى')}" ${i === 0 ? 'aria-disabled="true"' : ''}>${ic('up', 'sm')}</button><button class="ibtn sm" data-qmove="${i}:1" aria-label="${L('Move down', 'تحريك لأسفل')}" ${i === S.queueOrder.length - 1 ? 'aria-disabled="true"' : ''}>${ic('down', 'sm')}</button></span></li>`; }).join('')}</ol>
      <label class="switch"><input type="checkbox" data-act="qpause" ${S.queuePaused ? 'checked' : ''}><span>${L('Pause between items so I can check each one', 'توقف بين المهام لأراجع كل واحدة')}</span></label>
      <p class="small muted">${L('One agent works through the queue in order. Gates still stop it for your decision.', 'يعمل وكيل واحد على الطابور بالترتيب. البوابات توقفه لقرارك.')}</p>`;
    const lst = { ready: tchip('ok', '✓', L('Ready to merge', 'جاهزة للدمج')), conflict: tchip('fail', '⚠', L('Conflict', 'تعارض')), working: tchip('work', '●', L('Working', 'تعمل')) };
    const chk = { pass: tchip('ok', '✓', L('Checks pass', 'الفحوص ناجحة')), conflict: tchip('fail', '✕', L('Merge check', 'فحص الدمج')), running: tchip('work', '◌', L('Running', 'جارية')) };
    const lanes = YF.lanes.map((l) => { const it = item(l.item); const tot = l.add + l.del; return `<li class="lane"><div class="ln-h">${code(l.id)}${S.merged[l.id] ? tchip('ok', '✓', L('Merged', 'دُمجت')) : S.sentBack[l.id] ? tchip('work', '↺', L('Sent back', 'أُعيدت')) : lst[l.state]}<span class="grow"></span>${provider(l.provider)}</div>
      <button class="cellbtn" data-item="${l.item}">${code(l.item)} <b>${esc(t(it.title))}</b></button><div class="small">${ic('branch', 'xs')}${code(l.branch, 'dim')}</div>
      <div class="ln-stats"><span class="diffbar" role="img" aria-label="+${l.add} −${l.del}"><span class="a" style="inline-size:${l.add / tot * 100}%"></span><span class="d" style="inline-size:${l.del / tot * 100}%"></span></span><span class="small">${num(l.files)} ${L('files', 'ملفات')} · <span class="add">+${l.add}</span> <span class="del">−${l.del}</span></span></div>
      <div class="ln-c">${chk[l.checks]}<span class="small muted">${L('tests', 'الاختبارات')} ${code(l.tests)}</span></div>
      <div class="ln-a">${l.state === 'ready' ? `<button class="btn sm primary" data-go="merge" data-lane="lane-2">${L('Review & merge', 'مراجعة ودمج')}</button>` : l.state === 'conflict' ? `<button class="btn sm" data-go="merge" data-state="conflict">${L('Review conflict', 'مراجعة التعارض')}</button><button class="btn sm" data-dialog="sendback">${L('Send back', 'أعِدها')}</button>` : `<button class="btn sm" data-go="chat">${L('Watch', 'متابعة')}</button>`}</div></li>`; }).join('');
    return `<div class="page wide">${phead(crumbP(L('Queue & parallel', 'الطابور والتوازي')), L('Queue & parallel', 'الطابور والتوازي'), `<button class="btn" data-go="board" data-view="list">${L('Add from the work list', 'أضف من قائمة العمل')}</button>`, L('Run work one after another in a queue, or side by side in parallel workspaces (separate git worktrees). Nothing merges without your confirmation.', 'شغّل المهام واحدة تلو الأخرى في طابور، أو جنبًا إلى جنب في مساحات عمل موازية (git worktrees منفصلة). لا شيء يُدمج دون تأكيدك.'))}
      <div class="g-queue">${pnl(L('Queue', 'الطابور'), q, { hid: 'h-q' })}
      ${pnl(L('Parallel workspaces', 'مساحات العمل الموازية'), `<div class="overlap">${tchip('you', '◆', L('Overlap', 'تداخل'))} ${L('lane-2 and lane-3 both change', 'lane-2 وlane-3 كلاهما يغيّر')} ${code('app/Support/BillingCalendar.php')}</div><ul class="lanes">${lanes}</ul>`, { hid: 'h-lanes', meta: `${code('~/work/mizan.lanes/')} · ${num(3)}/${num(4)} ${L('slots', 'خانات')}` })}</div></div>`;
  }

  /* ================= MEMORY ================= */
  function memory() {
    const M = YF.memory;
    const conf = { confirmed: ['ok', '✓', L('Confirmed', 'مؤكدة')], inferred: ['queue', '≈', L('Inferred', 'مستنتجة')], disputed: ['fail', '⚠', L('Disputed', 'متنازع عليها')], unresolved: ['you', '?', L('Unresolved', 'غير محسومة')] };
    const fresh = { fresh: ['ok', '●', L('Fresh', 'حديثة')], stale: ['you', '◆', L('May be stale', 'قد تكون قديمة')], unknown: ['mute', '○', L('Unknown', 'غير معروف')] };
    const all = M.areas.flatMap((a) => a.facts.map((f) => Object.assign({ area: a }, f)));
    const care = all.filter((f) => f.fresh === 'stale' || f.conf === 'disputed' || f.conf === 'unresolved');
    const area = S.memArea || 'all';
    const shown = all.filter((f) => area === 'all' || f.area.key === area);
    return `<div class="page wide">${phead(crumbP(L('Memory', 'الذاكرة')), L('Project memory', 'ذاكرة المشروع'), `<button class="btn" data-act="revalidate">${L('Ask the agent to revalidate', 'اطلب من الوكيل إعادة التحقق')}</button>`, L('What your agents know about Mizan — only from approved work and evidence, never guessed.', 'ما يعرفه وكلاؤك عن ميزان — من العمل المعتمد والأدلة فقط، ولا يُخمَّن.'))}
      <div class="g-mem"><div class="stack">
        ${pnl(L('Project understanding', 'فهم المشروع'), `<div class="und">${tchip('ok', '✓', L('Established', 'مُعتمد'))}<span class="small muted">${t(M.understanding.approvedBy)}</span></div><p class="lead">${esc(t(M.brief))}</p>
          <div class="cov"><div class="cov-l"><span class="ml">${L('Coverage', 'التغطية')}</span><span class="small">${t(M.understanding.coverage)}</span></div>${meter(78, 'ok', '412 / 530')}</div>
          <div class="kpis"><div><span class="ml">${L('Facts', 'الحقائق')}</span><b class="num">86</b></div><div><span class="ml">${L('Need care', 'تحتاج عناية')}</span><b class="num t-you">4</b></div><div><span class="ml">${L('Decisions', 'القرارات')}</span><b class="num">12</b></div><div><span class="ml">${L('Sources', 'المصادر')}</span><b class="num">31</b></div></div>`, { hid: 'h-und' })}
        ${pnl(L('Facts', 'الحقائق'), `<div class="seg wrap" role="group" aria-label="${L('Area', 'المنطقة')}">${[['all', L('All', 'الكل')]].concat(M.areas.map((a) => [a.key, t(a.name)])).map(([k, l]) => `<button aria-pressed="${area === k}" data-memarea="${k}">${l}</button>`).join('')}</div>
          <div class="tscroll"><table class="tbl facts"><thead><tr><th scope="col">ID</th><th scope="col">${L('Fact', 'الحقيقة')}</th><th scope="col">${L('Confidence', 'الثقة')}</th><th scope="col">${L('Freshness', 'الحداثة')}</th></tr></thead><tbody>${shown.map((f) => `<tr><td>${code(f.id)}</td><td>${esc(t(f.text)).replace(/([\w./]+\.(php|json|env))/g, '<bdi dir="ltr" class="code">$1</bdi>')}<div class="small muted">${t(f.area.name)}</div></td><td>${tchip(...conf[f.conf])}</td><td>${tchip(...fresh[f.fresh])}</td></tr>`).join('')}</tbody></table></div>`, { hid: 'h-facts' })}
      </div><div class="stack">
        ${pnl(L('Needs care', 'تحتاج عناية'), `<ul class="care">${care.map((f) => `<li><div class="ac-h">${code(f.id)}${f.conf === 'disputed' ? tchip(...conf.disputed) : f.conf === 'unresolved' ? tchip(...conf.unresolved) : tchip(...fresh.stale)}</div><p>${esc(t(f.text))}</p><button class="lnk small" data-act="revalidate">${L('Ask the agent to revalidate', 'اطلب من الوكيل إعادة التحقق')}</button></li>`).join('')}</ul>`, { hid: 'h-care', cls: 'pnl-you', meta: tchip('you', '◆', num(care.length)) })}
        ${pnl(L('Stack — from repository evidence', 'التقنيات — من أدلة المستودع'), `<table class="tbl"><tbody>${M.stack.map((s) => `<tr><th scope="row">${esc(s.name)}</th><td>${code(s.from)}</td><td class="small muted">${s.basis === 'declared' ? L('declared', 'مُعلنة') : L('detected', 'مكتشفة')}</td></tr>`).join('')}</tbody></table>`, { hid: 'h-stack', flush: true })}
      </div></div></div>`;
  }

  /* ================= SERVICES ================= */
  function services() {
    const list = U.svcList();
    const sel = list.find((s) => s.id === S.svcSel) || list[2];
    const stt = (s) => s.state === 'running' ? tchip('ok', '▲', L('Running', 'تعمل')) : s.state === 'failed' ? tchip('fail', '✕', L('Failed', 'فشلت')) : s.state === 'outside' ? tchip('mute', '◇', L('Outside YallaFlow', 'خارج YallaFlow')) : tchip('mute', '■', L('Stopped', 'متوقفة'));
    const appr = (s) => s.approved ? `<span class="small t-ok">✓ ${L('approved', 'موافق عليه')}</span>` : `<span class="small t-you">◆ ${L('command changed', 'تغيّر الأمر')}</span>`;
    const act = (s) => {
      if (S.busy['svc-' + s.id]) return `<span class="spin" aria-hidden="true"></span><span class="small">${L('Restarting…', 'إعادة التشغيل…')}</span>`;
      if (!s.approved) return `<button class="btn sm you" data-dialog="cmd" data-id="${s.id}">${L('Approve exact command', 'وافق على الأمر بالضبط')}</button>`;
      if (s.state === 'outside') return `<span class="small muted">${L('Shared by', 'مشتركة بين')} ${s.users.join(L(', ', '، '))}</span>`;
      if (s.state === 'running') return `${s.url ? `<a class="btn sm" href="#" data-act="open-url">${ic('ext', 'sm')}${L('Open', 'فتح')}</a>` : ''}<button class="btn sm" data-svc-do="restart" data-id="${s.id}">${L('Restart', 'إعادة تشغيل')}</button><button class="btn sm danger" data-svc-do="stop" data-id="${s.id}">${L('Stop', 'إيقاف')}</button>`;
      return `<button class="btn sm" data-svc-do="restart" data-id="${s.id}">${L('Retry', 'إعادة المحاولة')}</button>`;
    };
    const rows = list.map((s) => `<tr class="${s.id === sel.id ? 'sel' : ''}"><th scope="row"><button class="cellbtn" data-svc="${s.id}"><b>${esc(s.name)}</b><span class="small muted">${s.scope === 'machine' ? L('this machine', 'هذا الجهاز') : L('this repository', 'هذا المستودع')}</span></button></th><td>${code(s.cmd, 'dim')}</td><td class="n">${s.port ? code(s.port) : '—'}</td><td>${stt(s)}</td><td>${appr(s)}</td><td class="ctl">${act(s)}</td></tr>`).join('');
    const logs = sel.log || (sel.state === 'running' ? [`[10:40:51] ${sel.id === 'web' ? 'GET /dashboard ........ 200 41ms' : sel.id === 'redis' ? 'Ready to accept connections tcp' : 'VITE v5.4.2 ready in 412 ms'}`, `[10:41:30] ${sel.id === 'web' ? 'GET /api/invoices?page=2 ........ 200 88ms' : 'hmr update /resources/js/pages/Invoice.vue'}`, `[10:42:02] ${sel.id === 'web' ? 'POST /api/refunds ........ 201 63ms' : 'page reload resources/js/app.js'}`] : sel.state === 'outside' ? ['Managed outside YallaFlow (~/infra/compose.yml). Health: reachable on 3306.'] : ['Not started. Approve the exact command to start it.']);
    return `<div class="with-dock"><div class="scroll">${phead(crumbP(L('Services', 'الخدمات')), L('Services', 'الخدمات'), `<button class="btn" data-act="find-svc">${ic('search', 'sm')}${L('Find services', 'اكتشف الخدمات')}</button><button class="btn primary" data-act="start-all">${ic('play', 'sm')}${L('Start all approved', 'شغّل كل الموافق عليها')}</button>`, L('Services run only after you approve their exact command. Shared infrastructure is watched, never stopped from here.', 'لا تعمل الخدمات إلا بعد موافقتك على أمرها بالضبط. البنية المشتركة تُراقب ولا تُوقف من هنا.'))}
      ${sel.id === 'queue' && sel.state === 'failed' ? `<div class="alert t-fail" role="alert"><span class="g" aria-hidden="true">✕</span><div><b>${L('Queue worker stopped', 'توقف عامل الطابور')}</b> — ${t(sel.why)} <button class="lnk" data-dialog="cmd" data-id="redis">${L('Approve and start Redis', 'وافق وشغّل Redis')}</button></div></div>` : ''}
      ${pnl(L('Health', 'الصحة'), `<div class="tscroll"><table class="tbl svc"><thead><tr><th scope="col">${L('Service', 'الخدمة')}</th><th scope="col">${L('Exact command', 'الأمر بالضبط')}</th><th scope="col" class="n">${L('Port', 'المنفذ')}</th><th scope="col">${L('State', 'الحالة')}</th><th scope="col">${L('Approval', 'الموافقة')}</th><th scope="col">${L('Actions', 'الإجراءات')}</th></tr></thead><tbody>${rows}</tbody></table></div>`, { hid: 'h-hm', flush: true, meta: `${num(list.filter((s) => s.state === 'running').length)}/${num(list.length)} ${L('up', 'تعمل')}` })}
      </div><section class="dock open svc-log" aria-label="${L('Service logs', 'سجلات الخدمة')}"><header class="dock-h"><span class="dock-t">${ml('Logs', 'السجلات')} <b>${esc(sel.name)}</b> ${code(sel.cmd, 'dim')}</span></header><ol class="log" dir="ltr">${logs.map((l) => `<li class="${/refused|stopped|exit code/i.test(l) ? 'l-fail' : ''}"><span class="l-tx">${esc(l)}</span></li>`).join('')}</ol></section></div>`;
  }

  /* ================= VERIFY ================= */
  function verify() {
    const st = C().state;
    const selId = st === 'verified' ? 'V-014' : st === 'failed' ? 'V-016' : S.verifySel;
    const v = YF.verification.find((x) => x.id === selId);
    const runs = `<ul class="runs">${YF.verification.map((r) => `<li><button class="run ${r.id === v.id ? 'on' : ''}" ${r.id === v.id ? 'aria-current="true"' : ''} data-v="${r.id}"><span class="rn-top">${code(r.id)}${r.ok ? tchip('ok', '✓', L('Passed', 'ناجح')) : tchip('fail', '✕', L('Failed', 'فشل'))}</span><span class="small">${code(r.item)} · ${num(r.passed)}/${num(r.passed + r.failed)}</span><span class="small muted">${t(r.at)} · ${r.dur}</span></button></li>`).join('')}</ul>`;
    const tot = v.passed + v.failed;
    const D = YF.detail;
    const acSt = { satisfied: ['ok', '✓', L('Satisfied', 'مُستوفى')], partial: ['you', '◐', L('Partial', 'جزئي')], 'not-assessed': ['mute', '○', L('Not assessed', 'لم يُقيَّم')] };
    const detail = `<div class="vhead"><div><div class="ml">${L('Verification run', 'تشغيل التحقق')}</div><h2 class="vh-t">${code(v.id)} ${v.ok ? tchip('ok', '✓', L('Passed', 'ناجح')) : tchip('fail', '✕', L('Failed', 'فشل'))}</h2><div class="small muted">${code(v.item)} ${esc(t(item(v.item).title))} · ${t(v.at)} · ${v.dur}</div></div>
      <div class="vh-a">${v.ok ? '' : `<button class="btn primary" data-act="send-fail">${L('Send failures to the agent', 'أرسل الإخفاقات إلى الوكيل')}</button>`}<button class="btn" data-act="rerun" ${S.busy.rerun ? 'aria-busy="true"' : ''}>${S.busy.rerun ? '<span class="spin" aria-hidden="true"></span>' + L('Running…', 'جارٍ التشغيل…') : ic('resume', 'sm') + L('Run again', 'شغّل مجددًا')}</button></div></div>
      <pre class="cmdbox" dir="ltr">$ ${esc(v.cmd)}</pre>
      <div class="vbar" role="img" aria-label="${v.passed} ${L('passed', 'ناجح')}, ${v.failed} ${L('failed', 'فاشل')}"><span class="vb-p" style="inline-size:${v.passed / tot * 100}%"></span><span class="vb-f" style="inline-size:${Math.max(v.failed / tot * 100, v.failed ? 1.5 : 0)}%"></span></div>
      <div class="vnums"><span class="t-ok">✓ ${num(v.passed)} ${L('passed', 'ناجح')}</span><span class="${v.failed ? 't-fail' : 'muted'}">✕ ${num(v.failed)} ${L('failed', 'فاشل')}</span><span class="muted">${num(tot)} ${L('total', 'المجموع')}</span></div>
      ${S.busy.rerun ? `<div class="skel-wrap" aria-busy="true"><div class="skel"></div><div class="skel"></div></div>` : ''}
      ${v.failures ? `<h3 class="h3">${L('Failures', 'الإخفاقات')}</h3><ol class="fails">${v.failures.map((f) => `<li><div class="f-t">✕ ${code(f.test)}</div><pre class="f-m" dir="ltr">${esc(f.msg)}\n  at tests/Unit/${f.test.split('::')[0]}.php:${f.test.includes('Vat') ? 48 : 112}</pre></li>`).join('')}</ol>
        <p class="small muted">${L('Related memory:', 'ذاكرة مرتبطة:')} ${code('CTX-0066')} ${tchip('fail', '⚠', L('Disputed', 'متنازع عليها'))} ${L('VAT rounding per line — this failure may settle it.', 'تقريب الضريبة لكل بند — قد يحسم هذا الفشل الأمر.')}</p>` : ''}
      ${v.id === 'V-014' ? `<h3 class="h3">${L('Acceptance criteria · convergence', 'معايير القبول · التطابق')}</h3><div class="tscroll"><table class="tbl conv"><thead><tr><th scope="col">ID</th><th scope="col">${L('Criterion', 'المعيار')}</th><th scope="col">${L('Finding', 'النتيجة')}</th><th scope="col">${L('Evidence', 'الدليل')}</th></tr></thead><tbody>${D.criteria.map((c) => `<tr><td>${code(c.id)}</td><td>${esc(t(c.text))}</td><td>${tchip(...acSt[c.status])}</td><td>${c.evidence ? code('verification:' + c.evidence) : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table></div><p class="small muted">${L('Tests pass, but DONE also needs every criterion satisfied: 2 of 4 now. AC-003 is assessed after step 4 of the plan.', 'الاختبارات ناجحة، لكن الاكتمال يتطلب استيفاء كل المعايير: 2 من 4 الآن. يُقيَّم AC-003 بعد الخطوة 4 من الخطة.')}</p>` : ''}`;
    return `<div class="page wide">${phead(crumbP(L('Verification', 'التحقق')), L('Verification', 'التحقق'), '', L('Fresh evidence for every claim. Failed runs stay in the ledger; they are fixed and run again, never hidden.', 'دليل حديث لكل ادعاء. تبقى التشغيلات الفاشلة في السجل؛ تُصلح وتُعاد، ولا تُخفى.'))}
      <div class="g-verify">${pnl(L('Runs', 'التشغيلات'), runs, { hid: 'h-runs', flush: true, meta: num(YF.verification.length) })}<section class="pnl ${v.ok ? '' : 'pnl-fail'}" aria-label="${v.id}"><div class="pnl-b">${detail}</div></section></div></div>`;
  }

  /* ================= MERGE ================= */
  function merge() {
    const conflictSt = C().state === 'conflict';
    const sel = conflictSt ? 'lane-3' : S.mergeSel;
    const ln = YF.lanes.find((l) => l.id === sel);
    const it = item(ln.item);
    const M = YF.merge;
    const merged = S.merged[sel];
    const lst = { ready: tchip('ok', '✓', L('Ready', 'جاهزة')), conflict: tchip('fail', '⚠', L('Conflict', 'تعارض')), working: tchip('work', '●', L('Working', 'تعمل')) };
    const side = `<ul class="runs">${YF.lanes.map((l) => `<li><button class="run ${l.id === sel ? 'on' : ''}" ${l.id === sel ? 'aria-current="true"' : ''} data-lane="${l.id}"><span class="rn-top">${code(l.id)}${S.merged[l.id] ? tchip('ok', '✓', L('Merged', 'دُمجت')) : S.sentBack[l.id] ? tchip('work', '↺', L('Sent back', 'أُعيدت')) : lst[l.state]}</span><span class="small">${code(l.item)} ${esc(t(item(l.item).title))}</span><span class="small muted">${num(l.files)} ${L('files', 'ملفات')} · <span class="add">+${l.add}</span> <span class="del">−${l.del}</span></span></button></li>`).join('')}</ul>`;
    let checks, files, extra = '', actions;
    if (sel === 'lane-3') {
      checks = M.checks; files = M.files;
      extra = `<h3 class="h3">${L('Conflict', 'التعارض')} · ${code('app/Support/BillingCalendar.php')}</h3><pre class="hunk" dir="ltr">${M.hunk.map((h) => `<span class="${h.startsWith('<<<<<<<') ? 'h-ours-m' : h.startsWith('>>>>>>>') ? 'h-theirs-m' : h.startsWith('=======') ? 'h-sep' : ''}">${esc(h) || ' '}</span>`).join('')}</pre>
        <p class="small muted">${rich(L('Ours (lane-3, PF-0237) keeps the end-of-month fix; theirs (main, PF-0230) adds startOfDay(). Both may be needed — the agent that made the change resolves it best.', 'نسختنا (lane-3، PF-0237) تحتفظ بإصلاح نهاية الشهر؛ ونسختهم (main، PF-0230) تضيف startOfDay()‎. قد يلزم الاثنان — والوكيل الذي أجرى التغيير هو الأقدر على الحل.'))}</p>
        <p class="rule">${ic('lock', 'xs')}<span>${L('Conflicts are never resolved automatically. Send it back to its agent, or resolve it yourself in Git.', 'لا تُحل التعارضات تلقائيًا أبدًا. أعِدها إلى وكيلها، أو حلّها بنفسك عبر Git.')}</span></p>`;
      actions = S.sentBack[sel] ? tchip('work', '↺', L('Sent back to Claude Code with your note', 'أُعيدت إلى Claude Code مع ملاحظتك')) : `<button class="btn primary" data-dialog="sendback">${L('Send back to its agent', 'أعِد إلى وكيلها')}</button><button class="btn" aria-disabled="true" aria-describedby="m-why">${L('Merge into main', 'ادمج في main')}</button><span class="why" id="m-why">${L('Resolve 2 conflicts first.', 'عالج التعارضين أولًا.')}</span>`;
    } else {
      checks = [{ t: { en: 'Work item is DONE and verified (V-013, 212 tests)', ar: 'المهمة مكتملة وتم التحقق منها (V-013، 212 اختبارًا)' }, ok: ln.state === 'ready' }, { t: { en: 'Knowledge review completed', ar: 'اكتملت مراجعة المعرفة' }, ok: ln.state === 'ready' }, { t: M.checks[2].t, ok: true }, { t: M.checks[3].t, ok: ln.state === 'ready' }];
      files = [{ path: 'app/Http/Middleware/ScopeTenant.php', add: 74, del: 0 }, { path: 'app/Reports/ReportQuery.php', add: 58, del: 31 }, { path: 'app/Support/BillingCalendar.php', add: 12, del: 9 }, { path: 'database/migrations/2026_11_25_add_tenant_id_to_reports.php', add: 44, del: 0 }, { path: 'tests/Feature/TenantIsolationTest.php', add: 96, del: 0 }];
      actions = merged ? tchip('ok', '✓', L('Merged into main · re-verified · nothing pushed', 'دُمجت في main · أُعيد التحقق · لم يُرفع شيء')) : ln.state === 'ready' ? `<button class="btn primary" data-dialog="merge" data-lane="${sel}">${L('Merge into main…', 'ادمج في main…')}</button><button class="btn" data-dialog="sendback">${L('Send back to its agent', 'أعِد إلى وكيلها')}</button>` : `<span class="why">${L('The agent is still working in this lane.', 'ما زال الوكيل يعمل في هذا المسار.')}</span>`;
    }
    const body = `<div class="vhead"><div><div class="ml">${L('Review & merge', 'المراجعة والدمج')}</div><h2 class="vh-t">${code(ln.id)} ${esc(t(it.title))}</h2><div class="small">${code(ln.branch, 'dim')} <span aria-hidden="true">${U.arrow()}</span> ${code('main')} @ ${code(M.base)} · ${provider(ln.provider)}</div></div></div>
      <h3 class="h3">${L('Checks', 'الفحوص')}</h3><ul class="checks">${checks.map((c) => `<li class="${c.ok ? 'ok' : 'no'}"><span class="g" aria-hidden="true">${c.ok ? '✓' : '✕'}</span><span>${rich(t(c.t))}</span><span class="sr">${c.ok ? L('passed', 'ناجح') : L('failed', 'فاشل')}</span></li>`).join('')}</ul>
      <h3 class="h3">${L('Files', 'الملفات')}</h3><div class="tscroll"><table class="tbl mfiles"><tbody>${files.map((f) => `<tr class="${f.conflict ? 'cf' : ''}"><td>${f.conflict ? '<span class="t-fail">⚠</span> ' : ''}${code(f.path)}${f.yf ? ` <span class="tag">${L('YallaFlow record', 'سجل YallaFlow')}</span>` : ''}</td><td class="n"><span class="add">+${f.add}</span> <span class="del">−${f.del}</span></td><td class="small">${f.conflict ? `<span class="t-fail">${L('conflicts with', 'يتعارض مع')}</span> ${U.bidiParts(f.other)}` : ''}</td></tr>`).join('')}</tbody></table></div>
      ${extra}<div class="m-actions">${actions}</div>
      <p class="rule">${ic('lock', 'xs')}<span>${L('The console never merges without your explicit confirmation, and never pushes.', 'لا تدمج وحدة التحكم دون تأكيدك الصريح، ولا ترفع أي شيء.')}</span></p>`;
    return `<div class="page wide">${phead(crumbP(L('Review & merge', 'المراجعة والدمج')), L('Review & merge', 'المراجعة والدمج'))}
      <div class="g-verify">${pnl(L('Parallel workspaces', 'مساحات العمل الموازية'), side, { hid: 'h-ml', flush: true })}<section class="pnl ${sel === 'lane-3' && !S.sentBack[sel] ? 'pnl-fail' : ''}" aria-label="${ln.id}"><div class="pnl-b">${body}</div></section></div></div>`;
  }

  /* ================= ONBOARDING (Companion: guided conversation with cards) ================= */
  function onboarding() {
    const O = S.onb, ob = YF.onboarding;
    const yf = (html) => `<div class="yfmsg"><span class="yf-av" aria-hidden="true">YF</span><div class="yf-b">${html}</div></div>`;
    const you = (html) => `<div class="youmsg"><div class="you-b">${html}</div></div>`;
    const stepsNew = [
      [L('What are you building?', 'ماذا تبني؟'), () => `Nawa — ${esc(t(ob.newProject.idea))}`],
      [L('Where should it live, and with what?', 'أين يكون، وبأي تقنيات؟'), () => `${code(ob.newProject.folder)} · ${t(ob.newProject.stacks.find((s) => s.id === (O.stack || 'agent')).t)}`],
      [L('Which agent works on it?', 'أي وكيل يعمل عليه؟'), () => `Codex · ${t(YF.machine.codex.signedIn)}`],
      [L('Ready to create. Here is everything that will be written.', 'جاهز للإنشاء. هذا كل ما سيُكتب.'), () => '']
    ];
    const stepsEx = [
      [L('Which folder should I set up?', 'أي مجلد أجهّز؟'), () => `${code(ob.existing.folder)} · ${ob.existing.detected.join(' · ')}`],
      [L('These files will change. Nothing in your application code is touched.', 'ستتغير هذه الملفات. لا يُمس أي شيء في كود تطبيقك.'), () => L('Reviewed and approved the file list', 'راجعت قائمة الملفات ووافقت عليها')],
      [L('I am reading the project once, deeply. Later work reuses this instead of rescanning.', 'أقرأ المشروع مرة واحدة بعمق. يعيد العمل اللاحق استخدام ذلك بدل إعادة الفحص.'), () => L('Discovery finished', 'انتهى الاكتشاف')],
      [L('Here is what I understood. Please review it — only you can approve it.', 'هذا ما فهمته. راجعه من فضلك — أنت وحدك توافق عليه.'), () => '']
    ];
    const steps = O.flow === 'new' ? stepsNew : stepsEx;
    let body = '', next = true, nextLabel = L('Continue', 'متابعة'), why = '';
    if (O.flow === 'new') {
      if (O.step === 0) body = `<label class="fld"><span>${L('Project name', 'اسم المشروع')}</span><input value="${ob.newProject.name}"></label><label class="fld"><span>${L('The idea, in your words', 'الفكرة بكلماتك')}</span><textarea rows="3">${esc(t(ob.newProject.idea))}</textarea></label><p class="hint">${L('This becomes the project’s first intent. Nothing is guessed: memory grows from what you approve.', 'تصبح هذه الفكرة نية المشروع الأولى. لا شيء يُخمَّن: تنمو الذاكرة مما توافق عليه.')}</p>`;
      if (O.step === 1) body = `<label class="fld"><span>${L('New folder', 'مجلد جديد')}</span><input dir="ltr" class="mono" value="${ob.newProject.folder}"></label><fieldset class="radios"><legend class="fld-l">${L('Stack', 'التقنيات')}</legend>${ob.newProject.stacks.map((s) => `<label class="rad ${(O.stack || 'agent') === s.id ? 'on' : ''}"><input type="radio" name="stk" value="${s.id}" data-act="onb-stack" ${(O.stack || 'agent') === s.id ? 'checked' : ''}><span><b>${t(s.t)}</b>${s.rec ? `<span class="small t-ok">${L('recommended', 'مُوصى به')}</span>` : ''}</span></label>`).join('')}</fieldset>`;
      if (O.step === 2) body = `<fieldset class="radios"><legend class="sr">${L('Agent', 'الوكيل')}</legend><label class="rad on"><input type="radio" name="ag" checked><span><b>Codex</b><span class="small muted">${t(YF.machine.codex.signedIn)} · ${t(YF.machine.codex.tested)}</span></span></label><label class="rad"><input type="radio" name="ag"><span><b>Claude Code <span class="exp">${L('experimental', 'تجريبي')}</span></b><span class="small muted">${t(YF.machine.claude.signedIn)}</span></span></label></fieldset><p class="trust">${ic('key', 'xs')}${L('Your subscription, never an API key.', 'باشتراكك، وليس بمفتاح API أبدًا.')}</p>`;
      if (O.step === 3) { body = `<dl class="kv"><dt>${L('Name', 'الاسم')}</dt><dd>Nawa</dd><dt>${L('Folder', 'المجلد')}</dt><dd>${code(ob.newProject.folder)}</dd><dt>${L('Stack', 'التقنيات')}</dt><dd>${t(ob.newProject.stacks.find((s) => s.id === (O.stack || 'agent')).t)}</dd><dt>${L('Agent', 'الوكيل')}</dt><dd>Codex</dd><dt>${L('Writes', 'يكتب')}</dt><dd>${code('~/Projects/nawa/')} · ${code('.yallaflow/')} · ${code('AGENTS.md')}</dd></dl>`; nextLabel = O.busy ? L('Creating…', 'جارٍ الإنشاء…') : L('Create project', 'أنشئ المشروع'); }
    } else {
      const E = ob.existing;
      if (O.step === 0) body = `<label class="fld"><span>${L('Repository folder', 'مجلد المستودع')}</span><input dir="ltr" class="mono" value="${E.folder}"></label><div class="detect"><span class="ml">${L('Detected — read-only inspection', 'مكتشف — فحص للقراءة فقط')}</span><div>${E.detected.map((d) => `<span class="tag">${d}</span>`).join('')}</div><span class="small muted">${num(E.files.toLocaleString('en'))} ${L('files · Git repository · branch main · nothing written yet', 'ملفًا · مستودع Git · الفرع main · لم يُكتب شيء بعد')}</span></div>`;
      if (O.step === 1) { body = `<div class="tscroll"><table class="tbl"><thead><tr><th scope="col">${L('Path', 'المسار')}</th><th scope="col">${L('What happens', 'ماذا يحدث')}</th></tr></thead><tbody>${E.changes.map((c) => `<tr><td>${code(c.path)}</td><td>${t(c.t)}</td></tr>`).join('')}</tbody></table></div><label class="tick"><input type="checkbox" id="onb-tick" data-act="onb-tick" ${O.tick ? 'checked' : ''}><span>${L('I reviewed these changes. Write them to', 'راجعت هذه التغييرات. اكتبها في')} ${code(E.folder)}.</span></label>`; next = O.tick; why = O.tick ? '' : L('Tick the box to continue.', 'ضع علامة للمتابعة.'); nextLabel = L('Write and start discovery', 'اكتب وابدأ الاكتشاف'); }
      if (O.step === 2) {
        const pct = O.discover;
        const reads = [['read', 'composer.json, package.json, docker-compose.yml'], ['read', 'routes/web.php, routes/api.php (64 routes)'], ['read', 'app/Models (23), app/Http/Controllers (31)'], ['read', 'tests/ (212 tests)'], ['skip', 'legacy/ — not inspected'], ['skip', 'vendor-custom/paygate — not inspected']].filter((x, i) => i < Math.ceil(pct / 17));
        body = `<div class="cov"><div class="cov-l"><span class="ml">${L('Discovery', 'الاكتشاف')}</span><span class="num">${pct}%</span></div>${meter(pct, pct >= 100 ? 'ok' : 'work')}</div><div class="feed tight" aria-live="polite">${reads.map(([k, x], i) => `<div class="rcpt k-${k === 'skip' ? 'skip' : 'read'}"><span class="rc-s static">${k === 'skip' ? '<span aria-hidden="true">⊘</span>' : ic('read', 'sm')}<span class="rc-t" dir="ltr">${x}</span>${i === reads.length - 1 && pct < 100 ? '<span class="spin" aria-hidden="true"></span>' : `<span class="okn">${k === 'skip' ? L('skipped', 'تُخطّي') : '✓'}</span>`}</span></div>`).join('')}</div>`;
        next = pct >= 100; why = pct >= 100 ? '' : L('Discovery is running…', 'الاكتشاف جارٍ…'); nextLabel = L('Review the draft', 'راجع المسودة');
      }
      if (O.step === 3) {
        const st = { confirmed: ['ok', '✓', L('Confirmed', 'مؤكدة')], inferred: ['queue', '≈', L('Inferred', 'مستنتجة')], unresolved: ['you', '?', L('Unresolved', 'غير محسومة')] };
        body = O.decided ? `<h3 class="h3 first">${O.decided === 'approve' ? '✓ ' + L('Understanding approved', 'تمت الموافقة على الفهم') : '↺ ' + L('Changes requested', 'طُلبت تعديلات')}</h3><p>${O.decided === 'approve' ? L('Souq Basket now has project memory: 34 facts, 3 unresolved, 2 areas recorded as not inspected. Your original request continues automatically.', 'أصبح لـ Souq Basket ذاكرة مشروع: 34 حقيقة، 3 غير محسومة، ومنطقتان مسجلتان كغير مفحوصتين. يستمر طلبك الأصلي تلقائيًا.') : L('The agent revises the draft with your note and asks you again.', 'يراجع الوكيل المسودة بملاحظتك ويسألك مجددًا.')}</p><blockquote class="quote">${esc(O.note)}</blockquote><div class="dc-a"><button class="btn primary" data-go="workspace">${L('Open the workspace', 'افتح مساحة العمل')}</button></div>`
          : `<div class="kpis"><div><span class="ml">${L('Facts', 'الحقائق')}</span><b class="num">34</b></div><div><span class="ml">${L('Unresolved', 'غير محسومة')}</span><b class="num t-you">3</b></div><div><span class="ml">${L('Not inspected', 'لم تُفحص')}</span><b class="num">2</b></div></div><p class="small">${tchip('you', '◆', L('Limits', 'حدود'))} ${rich(t(E.draft.notInspected))}</p>
          <div class="tscroll"><table class="tbl facts"><thead><tr><th scope="col">${L('Area', 'المنطقة')}</th><th scope="col">${L('Fact', 'الحقيقة')}</th><th scope="col">${L('Status', 'الحالة')}</th><th scope="col">${L('Evidence', 'الدليل')}</th></tr></thead><tbody>${B.draftFacts.map((f) => `<tr><td class="small">${t(f.area)}</td><td>${rich(t(f.text))}</td><td>${tchip(...st[f.st])}</td><td>${code(f.ev)}</td></tr>`).join('')}</tbody></table></div>
          <div class="dc-a"><button class="btn you" data-dialog="baseline">${L('Decide…', 'قرّر…')}</button></div><p class="rule">${ic('lock', 'xs')}<span>${L('Only you can approve it. Nothing becomes project memory until you do — a note and an explicit tick are required.', 'أنت وحدك توافق عليها. لا يصبح شيء ذاكرة للمشروع حتى تفعل — يلزم كتابة ملاحظة ووضع علامة صريحة.')}</span></p>`;
        next = null;
      }
    }
    const foot = next === null ? '' : `<div class="onb-f">${O.step > 0 ? `<button class="btn" data-act="onb-back">${L('Back', 'رجوع')}</button>` : '<span></span>'}<span class="why">${why}</span><button class="btn primary" data-act="onb-next" aria-disabled="${!next}" ${O.busy ? 'aria-busy="true"' : ''}>${O.busy ? '<span class="spin" aria-hidden="true"></span>' : ''}${nextLabel}</button></div>`;
    const past = steps.slice(0, O.step).map(([q, a], i) => `${yf(`<p>${q}</p>`)}${you(`<p>${a()}</p><button class="lnk small" data-act="onb-goto" data-step="${i}">${L('Change', 'تعديل')}</button>`)}`).join('');
    const intro = yf(`<p>${O.flow === 'new' ? L('Let’s set up a new project. Four short questions — you can change any answer before anything is written.', 'لنجهّز مشروعًا جديدًا. أربعة أسئلة قصيرة — يمكنك تعديل أي إجابة قبل كتابة أي شيء.') : L('Let’s set up YallaFlow in a folder you already have. You see every file that changes before anything is written.', 'لنجهّز YallaFlow في مجلد لديك بالفعل. ترى كل ملف سيتغير قبل كتابة أي شيء.')}</p>`);
    const progress = `<ol class="dots-steps" aria-label="${L('Progress', 'التقدم')}">${steps.map((s, i) => `<li class="${i < O.step ? 'done' : i === O.step ? 'cur' : ''}" ${i === O.step ? 'aria-current="step"' : ''}><span class="sr">${L('Step', 'الخطوة')} ${i + 1}</span></li>`).join('')}</ol><span class="small muted">${L('Step', 'الخطوة')} ${num(O.step + 1)} ${L('of', 'من')} ${num(steps.length)}</span>`;
    return `<div class="page onb">${phead(`<button class="lnk" data-go="home">${L('Home', 'الرئيسية')}</button>`, L('Add a project', 'إضافة مشروع'), `<div class="seg" role="group" aria-label="${L('Flow', 'المسار')}"><button aria-pressed="${O.flow === 'new'}" data-onbflow="new">${ic('plus', 'sm')}${L('New project', 'مشروع جديد')}</button><button aria-pressed="${O.flow === 'existing'}" data-onbflow="existing">${ic('onboarding', 'sm')}${L('Existing folder', 'مجلد قائم')}</button></div>`)}
      <div class="g-onb"><div class="convo">${intro}${past}${yf(`<p><b>${steps[O.step][0]}</b></p>`)}<section class="card onb-card" aria-label="${esc(steps[O.step][0])}"><div class="onb-prog">${progress}</div>${body}${foot}</section></div>
      <aside class="card side-card onb-side" aria-label="${L('What happens', 'ماذا يحدث')}"><h2 class="sc-h">${L('What happens', 'ماذا يحدث')}</h2><ol class="whats">${(O.flow === 'new' ? [
        [L('A new folder with a YallaFlow workspace', 'مجلد جديد مع مساحة عمل YallaFlow'), L('Nothing outside the folder you choose.', 'لا شيء خارج المجلد الذي تختاره.')],
        [L('Your agent proposes the first work', 'يقترح الوكيل أول مهمة'), L('You approve the plan before code is written.', 'توافق على الخطة قبل كتابة الكود.')],
        [L('Memory starts from your intent', 'تبدأ الذاكرة من فكرتك'), L('No scan: a new project has nothing to read yet.', 'لا فحص: المشروع الجديد لا يحتوي ما يُقرأ بعد.')]
      ] : [
        [L('Read-only inspection first', 'فحص للقراءة فقط أولًا'), L('Detects stack and files; writes nothing.', 'يكتشف التقنيات والملفات؛ لا يكتب شيئًا.')],
        [L('You tick the exact file list', 'تؤكد قائمة الملفات بالضبط'), `${L('Only', 'فقط')} ${code('.yallaflow/')} ${L('and managed blocks; your text is kept.', 'والكتل المُدارة؛ يبقى نصك.')}`],
        [L('One deep discovery, one approval', 'اكتشاف عميق واحد، موافقة واحدة'), L('The draft becomes project memory only when you approve it.', 'تصبح المسودة ذاكرة للمشروع فقط عند موافقتك.')]
      ]).map(([h, p], i) => `<li><span class="bs-n">${i + 1}</span><div><b>${h}</b><p class="small muted">${p}</p></div></li>`).join('')}</ol>
      <p class="trust">${ic('key', 'xs')}${L('Agents use your Codex or Claude subscription — never an API key.', 'يستخدم الوكلاء اشتراكك في Codex أو Claude — وليس مفتاح API أبدًا.')}</p></aside></div></div>`;
  }

  /* ================= SETTINGS ================= */
  function settings() {
    const m = YF.machine;
    const seg = (name, opts, cur) => `<div class="seg" role="group" aria-label="${name}">${opts.map(([v, l, a]) => `<button aria-pressed="${cur === v}" ${a}>${l}</button>`).join('')}</div>`;
    return `<div class="page">${phead(crumbP(L('Settings', 'الإعدادات')), L('Settings', 'الإعدادات'))}
      <div class="g-set"><nav class="setnav" aria-label="${L('Settings sections', 'أقسام الإعدادات')}">${[['s-look', L('Appearance', 'المظهر')], ['s-mach', L('This machine', 'هذا الجهاز')], ['s-proj', L('This project', 'هذا المشروع')], ['s-keys', L('Shortcuts', 'الاختصارات')]].map(([id, l]) => `<a href="#${id}" data-jump="${id}">${l}</a>`).join('')}</nav>
      <div class="stack">
        ${pnl(L('Appearance', 'المظهر'), `<div class="setrow"><div><b>${L('Theme', 'المظهر')}</b><p class="small muted">${L('Follows your system until you choose.', 'يتبع نظامك حتى تختار.')}</p></div>${seg(L('Theme', 'المظهر'), [['light', L('Paper', 'ورقي'), 'data-theme-set="light"'], ['dark', L('Graphite', 'جرافيت'), 'data-theme-set="dark"']], C().theme)}</div>
          <div class="setrow"><div><b>${L('Density', 'الكثافة')}</b><p class="small muted">${L('Comfortable adds space; compact fits more rows.', 'المريحة تضيف مساحة؛ والمضغوطة تعرض صفوفًا أكثر.')}</p></div>${seg(L('Density', 'الكثافة'), [['comfortable', L('Comfortable', 'مريحة'), 'data-density="comfortable"'], ['compact', L('Compact', 'مضغوطة'), 'data-density="compact"']], S.density)}</div>
          <div class="setrow"><div><b>${L('Sidebar', 'الشريط الجانبي')}</b><p class="small muted">${L('Labels, or icons only. Press [ to switch.', 'بعناوين، أو أيقونات فقط. اضغط [ للتبديل.')}</p></div>${seg(L('Sidebar', 'الشريط الجانبي'), [['open', L('Labels', 'عناوين'), 'data-act="side-open"'], ['rail', L('Icons', 'أيقونات'), 'data-act="side-rail"']], S.side)}</div>
          <div class="setrow"><div><b>${L('Language', 'اللغة')}</b></div>${seg(L('Language', 'اللغة'), [['ar', 'العربية', 'data-lang="ar"'], ['en', 'English', 'data-lang="en"']], C().lang)}</div>`, { id: 's-look', hid: 'h-look' })}
        ${pnl(L('This machine', 'هذا الجهاز'), `<ul class="machine"><li>${provider('codex')}<span class="grow">${code(m.codex.installed)} · ${t(m.codex.signedIn)}<br><span class="small muted">${t(m.codex.tested)}</span></span><button class="btn sm" data-act="test-conn">${S.busy.test ? '<span class="spin" aria-hidden="true"></span>' : ''}${L('Test connection', 'اختبر الاتصال')}</button></li><li>${provider('claude')}<span class="grow">${code(m.claude.installed)} · ${t(m.claude.signedIn)}<br><span class="small muted">${t(m.claude.tested)}</span></span><button class="btn sm" data-act="test-conn">${L('Test connection', 'اختبر الاتصال')}</button></li></ul>
          <div class="tools">${m.tools.map((x) => `<span class="tool">✓ ${code(x.n)}</span>`).join('')}</div><p class="trust">${ic('key', 'xs')}${L('Agents sign in with your own Codex or Claude subscription. There is no field for an API key, by design.', 'يسجّل الوكلاء الدخول باشتراكك في Codex أو Claude. لا يوجد حقل لمفتاح API، عن قصد.')}</p>`, { id: 's-mach', hid: 'h-mach2' })}
        ${pnl(L('This project — Mizan', 'هذا المشروع — ميزان'), `<div class="setrow"><div><b>${L('Default agent', 'الوكيل الافتراضي')}</b></div><select aria-label="${L('Default agent', 'الوكيل الافتراضي')}"><option>Codex</option><option>Claude Code (${L('experimental', 'تجريبي')})</option></select></div>
          <div class="setrow"><div><b>${L('Agent asks before', 'يستأذن الوكيل قبل')}</b><p class="small muted">${L('Commands that change files or databases always ask.', 'الأوامر التي تغيّر الملفات أو قواعد البيانات تستأذن دائمًا.')}</p></div><select aria-label="${L('Agent asks before', 'يستأذن الوكيل قبل')}"><option>${L('Every command', 'كل أمر')}</option><option>${L('Commands outside the test suite', 'الأوامر خارج الاختبارات')}</option></select></div>
          <div class="setrow"><div><b>${L('Team mode', 'وضع الفريق')}</b><p class="small muted">${L('Memory and work are shared through Git. Canonical memory is written only on', 'تُشارك الذاكرة والعمل عبر Git. تُكتب الذاكرة الأساسية فقط على')} ${code('main')}.</p></div>${tchip('ok', '✓', L('On', 'مفعّل'))}</div>
          <div class="setrow"><div><b>${L('Parallel workspaces', 'مساحات العمل الموازية')}</b></div><select aria-label="${L('Parallel workspaces', 'مساحات العمل الموازية')}"><option>4 ${L('slots', 'خانات')}</option><option>2</option><option>${L('Off', 'متوقف')}</option></select></div>`, { id: 's-proj', hid: 'h-proj2' })}
        ${pnl(L('Keyboard shortcuts', 'اختصارات لوحة المفاتيح'), `<table class="keys">${B.shortcuts.map(([k, l]) => `<tr><td>${k.split(' ').map((x) => `<kbd>${x}</kbd>`).join(' ')}</td><td>${t(l)}</td></tr>`).join('')}</table>`, { id: 's-keys', hid: 'h-keys' })}
      </div></div></div>`;
  }

  window.YFM_SCREENS = { home, workspace, board, item: itemScreen, chat, agents, queue, memory, services, verify, merge, onboarding, settings };
})();
