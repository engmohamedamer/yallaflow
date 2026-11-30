/* Concept B — screen renderers. Each returns the HTML of the main region. */
(function () {
  'use strict';
  const YF = window.YF, B = window.YFB, U = window.YFB_UI;
  const { S, L, t, esc, code, ml, num, ic, chip, tchip, schip, provider, item } = U;
  const C = () => U.ctx();

  const pnl = (title, body, opts = {}) => `<section class="pnl ${opts.cls || ''}" ${opts.id ? `id="${opts.id}"` : ''} aria-labelledby="${opts.hid || ''}">
    <header class="pnl-h"><h2 ${opts.hid ? `id="${opts.hid}"` : ''}>${title}</h2>${opts.meta ? `<span class="pnl-meta">${opts.meta}</span>` : ''}${opts.act ? `<div class="pnl-act">${opts.act}</div>` : ''}</header>
    <div class="pnl-b ${opts.flush ? 'flush' : ''}">${body}</div></section>`;
  const phead = (crumb, title, act = '', sub = '') => `<div class="phead"><div class="ph-l">${crumb ? `<div class="crumb">${crumb}</div>` : ''}<h1 id="page-h" tabindex="-1">${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${act ? `<div class="ph-act">${act}</div>` : ''}</div>`;
  const crumbP = (x) => { const p = U.project(); return `<button class="lnk" data-go="home">${L('All projects', 'كل المشاريع')}</button><span class="cs" aria-hidden="true">/</span>${p ? `<button class="lnk" data-go="workspace">${esc(p.name)}</button><span class="cs" aria-hidden="true">/</span>` : ''}<span>${x}</span>`; };
  const meter = (pct, tone = 'work', label = '') => `<span class="meter t-${tone}" role="img" aria-label="${label || pct + '%'}"><span style="inline-size:${pct}%"></span></span>`;
  const stName = (i) => i >= 5 ? L('Done', 'مكتملة') : t(YF.stations[i].name);

  /* ================= HOME ================= */
  function home() {
    if (C().state === 'first') return homeFirst();
    const statusOf = (p) => p.status === 'you' ? tchip('you', '◆', L(`${p.needsYou} waiting for you`, `${p.needsYou} بانتظارك`)) : p.status === 'fail' ? tchip('fail', '✕', L('Verification failed', 'فشل التحقق')) : p.status === 'setup' ? tchip('you', '◆', L('Draft to review', 'مسودة للمراجعة')) : p.status === 'empty' ? tchip('queue', '＋', L('Not started', 'لم يبدأ')) : tchip('ok', '✓', L('All clear', 'لا شيء معلّق'));
    const rows = YF.projects.map((p) => `<tr>
      <th scope="row"><button class="cellbtn" data-project="${p.id}" data-go="${p.status === 'setup' ? 'onboarding' : 'workspace'}" ${p.status === 'setup' ? 'data-onb="existing" data-onbstep="3"' : ''} ${p.status === 'empty' ? 'data-state="empty"' : ''}><b>${esc(p.name)}</b><span class="muted small">${U.bidiParts(t(p.desc))}</span></button></th>
      <td>${code(p.path, 'dim')}<div class="small muted">${ic('branch', 'xs')}${code(p.branch)} · ${p.mode === 'monitor' ? L('Monitor', 'متابعة') : p.team ? L('Team', 'فريق') : L('Solo', 'فردي')}</div></td>
      <td>${statusOf(p)}</td>
      <td class="n">${num(p.open)}<span class="muted"> / ${num(p.done)}</span></td>
      <td>${p.agent ? `${provider(p.agent.provider)}<div class="small muted">${p.agent.state === 'working' ? `<span class="t-work">● ${L('working on', 'يعمل على')}</span> ${code(p.agent.item)}` : L('idle', 'خامل')}</div>` : `<span class="muted">—</span>`}</td>
      <td class="n">${num(p.memory.facts)}${p.memory.care ? `<div class="small t-you">◆ ${num(p.memory.care)} ${L('need care', 'تحتاج عناية')}</div>` : ''}</td>
      <td class="small muted">${t(p.last)}</td>
      <td class="next">${esc(t(p.next)).replace(/(PF-\d+)/, '<bdi dir="ltr" class="code">$1</bdi>')}</td></tr>`).join('');
    const appr = U.needsCount();
    return `${phead('', L('All projects', 'كل المشاريع'), `<button class="btn" data-go="onboarding" data-onb="existing">${ic('onboarding', 'sm')}${L('Set up existing folder', 'إعداد مجلد قائم')}</button><button class="btn primary" data-go="onboarding" data-onb="new">${ic('plus', 'sm')}${L('New project', 'مشروع جديد')}</button>`,
      L(`${YF.projects.length} projects on this machine · ${appr} decisions wait for you · 2 agents running`, `${YF.projects.length} مشاريع على هذا الجهاز · ${appr} قرارات بانتظارك · وكيلان يعملان`))}
      <div class="g-home">
        ${pnl(L('Projects', 'المشاريع'), `<div class="tscroll"><table class="tbl projects"><thead><tr><th scope="col">${L('Project', 'المشروع')}</th><th scope="col">${L('Folder · branch', 'المجلد · الفرع')}</th><th scope="col">${L('Status', 'الحالة')}</th><th scope="col" class="n">${L('Open / done', 'مفتوحة / مكتملة')}</th><th scope="col">${L('Agent', 'الوكيل')}</th><th scope="col" class="n">${L('Memory', 'الذاكرة')}</th><th scope="col">${L('Last', 'آخر نشاط')}</th><th scope="col">${L('Next', 'التالي')}</th></tr></thead><tbody>${rows}</tbody></table></div>`, { flush: true, hid: 'h-proj', meta: `${num(YF.projects.length)}` })}
        <div class="stack">
          ${pnl(L('Needs you', 'بانتظارك'), trayList(), { hid: 'h-ny', cls: 'pnl-you', meta: tchip('you', '◆', num(appr)), flush: true })}
          ${pnl(L('Since yesterday', 'منذ أمس'), `<ul class="digest">${YF.digest.map((d) => `<li><span class="dg t-${{ done: 'ok', fail: 'fail', you: 'you', wait: 'mute' }[d.tone]}" aria-hidden="true">${{ done: '✓', fail: '✕', you: '◆', wait: '‖' }[d.tone]}</span>${code(d.id)} <span>${t(d.text)}</span></li>`).join('')}</ul>`, { hid: 'h-dg' })}
          ${pnl(L('Agents across projects', 'الوكلاء في كل المشاريع'), `<ul class="mini-sess">${YF.sessions.map((s) => `<li><button class="cellbtn row" data-go="agents" ${s.state === 'interrupted' ? 'data-state="interrupted"' : ''}>${code(s.id)}<span class="grow">${provider(s.provider)} · ${esc(s.project)} · ${code(s.item)}</span>${schip(s.state)}</button></li>`).join('')}</ul>`, { hid: 'h-ag', flush: true })}
        </div>
      </div>`;
  }
  function trayList() {
    const kind = { gate: L('Review gate', 'بوابة مراجعة'), perm: L('Permission', 'إذن'), cmd: L('Command', 'أمر'), draft: L('Draft', 'مسودة') };
    const list = B.approvals.filter((a) => !(a.kind === 'gate' && S.gate.done) && !(a.kind === 'perm' && S.perm) && !(a.kind === 'cmd' && S.svc.redis));
    if (!list.length) return `<p class="empty-s">✓ ${L('Nothing needs you right now.', 'لا شيء بانتظارك الآن.')}</p>`;
    return `<ul class="ny">${list.map((a) => `<li><button class="ny-row" data-go="${a.go[0]}" data-state="${a.go[1]}" ${a.go[2] ? `data-onb="${a.go[2].flow}" data-onbstep="${a.go[2].step}"` : ''}><span class="ny-k">${kind[a.kind]}</span><span class="ny-t">${esc(t(a.text)).replace(/(php artisan[^—]*?testing)/, '<bdi dir="ltr" class="code">$1</bdi>')}</span><span class="ny-m">${code(a.id)} · <bdi>${esc(a.project)}</bdi> · <bdi>${t(a.age)}</bdi></span></button></li>`).join('')}</ul>`;
  }
  function homeFirst() {
    const m = YF.machine;
    const step = (n, st, title, detail) => `<li class="brief-step s-${st}"><span class="bs-n" aria-hidden="true">${st === 'ok' ? '✓' : st === 'now' ? '◆' : n}</span><div><div class="bs-t">${title} <span class="bs-st">${st === 'ok' ? `<span class="t-ok">${L('Done', 'تم')}</span>` : st === 'now' ? `<span class="t-you">${L('Next', 'التالي')}</span>` : `<span class="muted">${L('Later', 'لاحقًا')}</span>`}</span></div><div class="bs-d">${detail}</div></div></li>`;
    const intent = (go, onb, icon, title, body, writes) => `<button class="intent" data-go="${go}" ${onb ? `data-onb="${onb}"` : ''}><span class="in-ic">${ic(icon)}</span><span class="in-t">${title}</span><span class="in-b">${body}</span><span class="in-w">${writes}</span><span class="in-go">${L('Start', 'ابدأ')} <span aria-hidden="true">${C().lang === 'ar' ? '←' : '→'}</span></span></button>`;
    return `<div class="first">
      <div class="first-h"><div class="ml">${L('Mission briefing', 'إحاطة البداية')}</div><h1 id="page-h" tabindex="-1">${L('Welcome, Mariam. Let’s put your first project under control.', 'أهلًا مريم. لنضع مشروعك الأول تحت السيطرة.')}</h1>
      <p class="sub">${L('YallaFlow watches your AI coding agents, stops them at the decisions that are yours, and keeps proof of every change. Four checks, two are already green.', 'يتابع YallaFlow وكلاء البرمجة لديك، ويوقفهم عند القرارات التي تخصك، ويحتفظ بدليل لكل تغيير. أربعة فحوص، اثنان منها جاهزان.')}</p></div>
      <div class="g-first">
        ${S.briefing.open ? pnl(L('Briefing · 2 of 4 ready', 'الإحاطة · 2 من 4 جاهزة'), `<ol class="brief">
          ${step(1, 'ok', L('This machine', 'هذا الجهاز'), m.tools.map((x) => `<span class="tool">✓ ${code(x.n)}</span>`).join(''))}
          ${step(2, 'ok', L('Agent sign-in', 'تسجيل دخول الوكيل'), `${provider('codex')} ${t(m.codex.signedIn)} · ${code(m.codex.installed)}<br>${provider('claude')} ${t(m.claude.signedIn)}<div class="trust">${ic('verify', 'xs')}${L('Agents run on your own subscriptions. YallaFlow never asks for an API key.', 'يعمل الوكلاء باشتراكاتك. لا يطلب YallaFlow مفتاح API أبدًا.')}</div>`)}
          ${step(3, 'now', L('Your project', 'مشروعك'), L('Choose one of the three ways below.', 'اختر إحدى الطرق الثلاث أدناه.'))}
          ${step(4, 'later', L('Project understanding', 'فهم المشروع'), L('Your agent reads the project once and drafts what it learned. Nothing becomes project memory until you approve it.', 'يقرأ الوكيل المشروع مرة واحدة ويكتب مسودة بما تعلّمه. لا يصبح شيء ذاكرةً للمشروع حتى توافق عليه.'))}
        </ol>`, { hid: 'h-brief', cls: 'pnl-brief', act: `<button class="btn ghost sm" data-act="brief-hide">${L('Collapse to status bar', 'طيّ إلى شريط الحالة')}</button>` }) : `<p class="brief-min">${tchip('you', '◆', L('Setup 2/4 — the briefing lives in the status bar', 'الإعداد 2/4 — الإحاطة في شريط الحالة'))} <button class="lnk" data-act="brief-show">${L('Show again', 'إظهار مجددًا')}</button></p>`}
        <div class="intents">
          ${intent('onboarding', 'new', 'plus', L('Create a new project', 'إنشاء مشروع جديد'), L('Describe the idea. Your agent proposes the stack and the first pieces of work.', 'صِف الفكرة. يقترح الوكيل التقنيات وأولى المهام.'), L('Writes: a new folder you choose', 'يكتب: مجلدًا جديدًا تختاره'))}
          ${intent('onboarding', 'existing', 'onboarding', L('Set up YallaFlow in an existing folder', 'إعداد YallaFlow في مجلد قائم'), L('Point at a repository. You see every file that will change before anything is written.', 'اختر مستودعًا. ترى كل ملف سيتغير قبل كتابة أي شيء.'), L('Writes: .yallaflow/ + managed blocks, after your tick', 'يكتب: ‎.yallaflow/‎ وكتلًا مُدارة، بعد موافقتك'))}
          ${intent('onboarding', 'existing', 'workspace', L('Monitor a team project', 'متابعة مشروع للفريق'), L('Read-only view of a repository your team already runs with YallaFlow.', 'عرض للقراءة فقط لمستودع يديره فريقك بـ YallaFlow.'), L('Writes: nothing', 'يكتب: لا شيء'))}
        </div>
      </div></div>`;
  }

  /* ================= WORKSPACE ================= */
  function pipeline(empty) {
    const cnt = [0, 0, 0, 0, 0, 0], you = [0, 0, 0, 0, 0, 0], fail = [0, 0, 0, 0, 0, 0], act = [0, 0, 0, 0, 0, 0];
    if (!empty) YF.items.forEach((i) => { cnt[i.station]++; if (i.state === 'you') you[i.station]++; if (i.state === 'fail') fail[i.station]++; if (i.state === 'active') act[i.station]++; });
    const cells = [0, 1, 2, 3, 4, 5].map((i) => {
      const bn = !empty && i === 1;
      return `<li class="stn ${bn ? 'bottleneck' : ''}"><button class="stn-b" data-go="board" data-filter-st="${i}">
        <span class="stn-n"><span class="ml">${i < 5 ? '0' + (i + 1) : '✓'}</span> ${stName(i)}</span>
        <span class="stn-c num">${cnt[i]}</span>
        <span class="stn-s">${you[i] ? `<span class="t-you">◆ ${you[i]} ${L('you', 'لك')}</span>` : ''}${fail[i] ? `<span class="t-fail">✕ ${fail[i]} ${L('fix', 'إصلاح')}</span>` : ''}${act[i] ? `<span class="t-work">● ${act[i]} ${L('live', 'حي')}</span>` : ''}${!you[i] && !fail[i] && !act[i] ? `<span class="muted">${i < 5 ? t(YF.stations[i].gives) : L('delivered', 'مُسلَّمة')}</span>` : ''}</span>
        ${bn ? `<span class="bn-tag">${L('Bottleneck · waiting 18 min on you', 'عنق الزجاجة · ينتظرك منذ 18 دقيقة')}</span>` : ''}
      </button></li>`;
    }).join('');
    return `<ol class="pipeline" aria-label="${L('Stations', 'المحطات')}">${cells}</ol>`;
  }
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
  function svcMatrix(empty) {
    if (empty) return `<p class="empty-s">${L('No services yet. Once there is code, your agent proposes how to run it and you approve each exact command.', 'لا خدمات بعد. عندما يوجد كود، يقترح الوكيل طريقة التشغيل وتوافق على كل أمر بالضبط.')}</p>`;
    const stt = (s) => s.state === 'running' ? tchip('ok', '▲', L('Up', 'تعمل')) : s.state === 'failed' ? tchip('fail', '✕', L('Failed', 'فشلت')) : s.state === 'outside' ? tchip('mute', '◇', L('Outside', 'خارجية')) : !s.approved ? tchip('you', '◆', L('Approve', 'موافقة')) : tchip('mute', '■', L('Stopped', 'متوقفة'));
    return `<table class="tbl matrix"><thead><tr><th scope="col">${L('Service', 'الخدمة')}</th><th scope="col">${L('State', 'الحالة')}</th><th scope="col" class="n">${L('Port', 'المنفذ')}</th><th scope="col" class="n">CPU</th></tr></thead><tbody>${U.svcList().map((s) => `<tr><th scope="row"><button class="cellbtn" data-go="services" data-svc="${s.id}">${esc(s.name)}</button></th><td>${stt(s)}</td><td class="n">${s.port ? code(s.port) : '—'}</td><td class="n">${s.cpu ? num(s.cpu) : '—'}</td></tr>`).join('')}</tbody></table>`;
  }
  function eventLog(empty) {
    const ev = empty ? [{ at: '10:40:12', lvl: 'info', src: 'nawa', text: { en: 'project created in ~/work/nawa (new project, Solo)', ar: 'أُنشئ المشروع في ~/work/nawa (مشروع جديد، فردي)' } }] : B.events.concat(S.logExtra || []);
    const g = { ok: '✓', fail: '✕', you: '◆', work: '●', info: '·' };
    return `<section class="dock ${S.logOpen ? 'open' : ''}" aria-label="${L('Event log', 'سجل الأحداث')}">
      <header class="dock-h"><button class="dock-t" data-act="log" aria-expanded="${S.logOpen}" aria-label="${S.logOpen ? L('Collapse event log', 'طيّ سجل الأحداث') : L('Expand event log', 'توسيع سجل الأحداث')}">${ic('chev', 'sm rot')}<span class="ml">${L('Event log', 'سجل الأحداث')}</span><span class="dock-n num">${ev.length}</span></button>
      ${S.logOpen ? '' : (() => { const e = ev[ev.length - 1]; return `<button class="dock-last l-${e.lvl}" data-act="log" tabindex="-1" aria-hidden="true"><span class="l-at code" dir="ltr">${e.at}</span><span class="l-g">${g[e.lvl]}</span><span class="l-src code" dir="ltr">${e.src}</span><span class="l-tx">${esc(t(e.text))}</span></button>`; })()}
      <span class="dock-f">${S.logOpen ? '' : `<button class="tg sm" data-act="log">${L('Expand', 'توسيع')}</button>`}${(S.logOpen ? ['all', 'you', 'fail'] : []).map((f) => `<button class="tg sm" aria-pressed="${(S.logF || 'all') === f}" data-logf="${f}">${f === 'all' ? L('All', 'الكل') : f === 'you' ? '◆ ' + L('Needs you', 'بانتظارك') : '✕ ' + L('Failures', 'الإخفاقات')}</button>`).join('')}</span></header>
      ${S.logOpen ? `<ol class="log">${ev.filter((e) => !S.logF || S.logF === 'all' || e.lvl === S.logF).slice().reverse().map((e) => `<li class="l-${e.lvl}"><span class="l-at" dir="ltr">${e.at}</span><span class="l-g" aria-hidden="true">${g[e.lvl]}</span><span class="l-src" dir="ltr">${e.src}</span><span class="l-tx">${esc(t(e.text))}</span></li>`).join('')}</ol>` : ''}
    </section>`;
  }
  function workspace() {
    const empty = C().state === 'empty';
    const p = U.project();
    const head = phead(crumbP(L('Workspace', 'مساحة العمل')), empty ? `${esc(p.name)} <span class="h-sub">${L('— nothing recorded yet', '— لا شيء مسجّل بعد')}</span>` : L('Project workspace', 'مساحة عمل المشروع'),
      `<button class="btn" data-go="board">${ic('board', 'sm')}${L('Board & list', 'اللوحة والقائمة')}</button><button class="btn primary" data-dialog="create">${ic('plus', 'sm')}${L('Create work', 'إنشاء مهمة')}</button>`);
    const firstSteps = `<ol class="getgo">
      <li class="now"><span class="bs-n">1</span><div><b>${L('Describe the first piece of work', 'صِف أول مهمة')}</b><p>${L('In your own words: “Clients can book a 30-minute slot”. Your agent classifies it and plans it with you.', 'بكلماتك: «يحجز العميل موعدًا مدته 30 دقيقة». يصنّفها الوكيل ويخطط لها معك.')}</p><button class="btn primary sm" data-dialog="create">${ic('plus', 'sm')}${L('Create work', 'إنشاء مهمة')}</button></div></li>
      <li><span class="bs-n">2</span><div><b>${L('Your agent is ready', 'وكيلك جاهز')}</b><p>${provider('codex')} ${t(YF.machine.codex.signedIn)} · ${t(YF.machine.codex.tested)}</p></div></li>
      <li><span class="bs-n">3</span><div><b>${L('Understanding grows with each decision', 'ينمو الفهم مع كل قرار')}</b><p>${L('A new project has nothing to scan. Project memory starts with the intent and decisions you approve.', 'المشروع الجديد لا يحتوي ما يُفحص. تبدأ ذاكرة المشروع من الفكرة والقرارات التي توافق عليها.')}</p></div></li></ol>`;
    return `<div class="with-dock"><div class="scroll">${head}
      ${pipeline(empty)}
      <div class="g-ws">
        ${pnl(L('Agents — today', 'الوكلاء — اليوم'), swimlane(empty), { hid: 'h-sl', cls: 'span2', meta: empty ? '' : `${tchip('work', '●', L('2 live', '2 حية'))}`, act: empty ? '' : `<button class="btn ghost sm" data-go="agents">${L('Execution center', 'مركز التشغيل')}</button>`, flush: true })}
        ${empty ? pnl(L('Get started', 'ابدأ'), firstSteps, { hid: 'h-gs' }) : pnl(L('Needs you', 'بانتظارك'), trayList(), { hid: 'h-ny2', cls: 'pnl-you', flush: true, meta: tchip('you', '◆', num(U.needsCount())) })}
        ${pnl(L('Services health', 'صحة الخدمات'), svcMatrix(empty), { hid: 'h-svc', flush: true, act: empty ? '' : `<button class="btn ghost sm" data-go="services">${L('Runtime', 'التشغيل')}</button>` })}
        ${empty ? pnl(L('Project memory', 'ذاكرة المشروع'), `<p class="empty-s">${L('0 facts. Memory is recorded from approved work — never guessed.', '0 حقائق. تُسجَّل الذاكرة من العمل المعتمد — ولا تُخمَّن.')}</p>`, { hid: 'h-mem' })
        : pnl(L('Verification', 'التحقق'), `<ul class="vlist">${YF.verification.slice(0, 4).map((v) => `<li><button class="cellbtn row" data-go="verify" data-v="${v.id}">${code(v.id)}${v.ok ? tchip('ok', '✓', L('Passed', 'ناجح')) : tchip('fail', '✕', L('Failed', 'فشل'))}<span class="grow">${code(v.item)} <span class="muted small">${num(v.passed)}/${num(v.passed + v.failed)}</span></span><span class="muted small">${t(v.at)}</span></button></li>`).join('')}</ul>`, { hid: 'h-ver', flush: true })}
      </div></div>${eventLog(empty)}</div>`;
  }

  /* ================= BOARD ================= */
  function board() {
    const filters = [['all', L('All', 'الكل'), '', ''], ['you', t(YF.states.you.label), 'you', '◆'], ['fail', t(YF.states.fail.label), 'fail', '✕'], ['active', t(YF.states.active.label), 'work', '●'], ['paused', t(YF.states.paused.label), 'mute', '‖'], ['queued', t(YF.states.queued.label), 'queue', '◷'], ['done', t(YF.states.done.label), 'ok', '✓']];
    const all = YF.items.concat(S.created);
    const list = all.filter((i) => (S.filter === 'all' || i.state === S.filter) && (S.filterSt == null || i.station === S.filterSt) && (!S.q || (i.id + t(i.title)).toLowerCase().includes(S.q.toLowerCase())));
    const bar = `<div class="toolbar">
      <div class="seg" role="group" aria-label="${L('View', 'العرض')}"><button aria-pressed="${S.view === 'board'}" data-view="board">${ic('board', 'sm')}${L('Board', 'لوحة')}</button><button aria-pressed="${S.view === 'list'}" data-view="list">${ic('menu', 'sm')}${L('List', 'قائمة')}</button></div>
      <div class="fchips" role="group" aria-label="${L('Filter by state', 'تصفية حسب الحالة')}">${filters.map(([k, l, tone, g]) => `<button class="fchip ${tone ? 't-' + tone : ''}" aria-pressed="${S.filter === k}" data-filter="${k}">${g ? `<span aria-hidden="true">${g}</span>` : ''}${l} <span class="num">${k === 'all' ? all.length : all.filter((i) => i.state === k).length}</span></button>`).join('')}</div>
      ${S.filterSt != null ? `<button class="fchip on" data-filter-st="clear">${stName(S.filterSt)} ✕</button>` : ''}
      <label class="search">${ic('search', 'sm')}<span class="sr">${L('Search work', 'ابحث في المهام')}</span><input id="q" type="search" value="${esc(S.q)}" placeholder="${L('Search ID or title', 'ابحث برقم أو عنوان')}"></label>
    </div>`;
    const card = (i) => `<li><button class="card ${i.state === 'you' ? 'c-you' : i.state === 'fail' ? 'c-fail' : i.state === 'active' ? 'c-work' : ''}" data-item="${i.id}">
      <span class="c-top">${code(i.id)}<span class="muted small">${t(YF.types[i.type])} · ${t(YF.scopes[i.scope])}</span></span>
      <span class="c-title">${esc(t(i.title))}</span>
      <span class="c-st">${chip(i.state)}${i.conflict ? tchip('fail', '⚠', L('conflict', 'تعارض')) : ''}${i.lane ? `<span class="small muted">${code(i.lane)}</span>` : ''}</span>
      <span class="c-ft">${meter(i.completion, i.state === 'fail' ? 'fail' : i.state === 'done' ? 'ok' : 'work')}<span class="num small">${i.completion}%</span>${i.agent ? provider(i.agent) : `<span class="small muted">${L('no agent', 'بلا وكيل')}</span>`}</span></button></li>`;
    const boardV = `<div class="kanban">${[0, 1, 2, 3, 4, 5].map((s) => { const col = list.filter((i) => i.station === s); return `<section class="col" aria-labelledby="col-${s}"><header class="col-h"><h2 id="col-${s}"><span class="ml">${s < 5 ? '0' + (s + 1) : '✓'}</span> ${stName(s)}</h2><span class="num">${col.length}</span></header><ul class="cards">${col.map(card).join('') || `<li class="col-empty">${L('Nothing here', 'لا شيء هنا')}</li>`}</ul></section>`; }).join('')}</div>`;
    const listV = `<div class="pnl"><div class="tscroll"><table class="tbl worklist"><thead><tr><th scope="col">ID</th><th scope="col">${L('Title', 'العنوان')}</th><th scope="col">${L('Station · stage', 'المحطة · المرحلة')}</th><th scope="col">${L('State', 'الحالة')}</th><th scope="col">${L('Agent', 'الوكيل')}</th><th scope="col" class="n">${L('Progress', 'التقدم')}</th><th scope="col">${L('Last', 'آخر نشاط')}</th></tr></thead><tbody>${list.map((i) => `<tr><td>${code(i.id)}</td><th scope="row"><button class="cellbtn" data-item="${i.id}"><b>${esc(t(i.title))}</b><span class="small muted">${t(YF.types[i.type])} · ${t(YF.scopes[i.scope])}</span></button></th><td>${stName(i.station)} <span class="small muted">${code(i.stage)}</span></td><td>${chip(i.state)}</td><td>${i.agent ? provider(i.agent) : '—'}</td><td class="n">${meter(i.completion, i.state === 'fail' ? 'fail' : 'work')} ${num(i.completion + '%')}</td><td class="small muted">${t(i.last)}</td></tr>`).join('') || `<tr><td colspan="7" class="empty-s">${L('No work matches this filter.', 'لا مهام تطابق هذا الفلتر.')}</td></tr>`}</tbody></table></div></div>`;
    return `${phead(crumbP(L('Board & list', 'اللوحة والقائمة')), L('Workflow', 'سير العمل'), `<button class="btn primary" data-dialog="create">${ic('plus', 'sm')}${L('Create work', 'إنشاء مهمة')}</button>`)}${bar}${S.busy.board ? `<div class="skel-wrap" aria-busy="true">${'<div class="skel"></div>'.repeat(6)}</div>` : S.view === 'board' ? boardV : listV}`;
  }

  /* ================= WORK ITEM ================= */
  function chain(st) {
    return `<ol class="chain" aria-label="${L('Stations', 'المحطات')}">${YF.stations.map((s, i) => `<li class="${i < st ? 'done' : i === st ? 'cur' : ''}"><span class="ch-g" aria-hidden="true">${i < st ? '✓' : i === st ? '●' : '○'}</span>${t(s.name)}<span class="sr">${i < st ? L('done', 'تم') : i === st ? L('current', 'الحالية') : L('not started', 'لم تبدأ')}</span></li>`).join('')}</ol>`;
  }
  function traceView(rows) {
    return `<div class="trace"><div class="tr-axis" aria-hidden="true"><span>${L('Mon', 'الإثنين')} 09:58</span><span>${L('Mon', 'الإثنين')} 18:00</span><span>${L('Tue', 'الثلاثاء')} 10:00</span><span>${L('now', 'الآن')}</span></div>
      ${rows.map((r) => `<div class="tr-row"><div class="tr-lab"><span class="tr-st">${t(YF.stations[r.st].name)}</span>${code(r.cp, 'dim')}</div><div class="tr-track"><span class="tr-bar st-${r.st + 1} ${r.live ? 'live' : ''} ${r.gate ? 'gate' : ''} ${r.waiting ? 'waiting' : ''}" style="inset-inline-start:${r.a}%;inline-size:${Math.max(r.b - r.a, 1.5)}%"></span><span class="tr-txt" style="${r.a > 50 ? `inset-inline-end:${100 - r.b}%;text-align:end` : `inset-inline-start:${r.a}%`}">${r.gate ? '<span class="t-you">◆</span> ' : ''}${r.ok ? '<span class="t-ok">✓</span> ' : ''}${r.live ? '<span class="t-work">●</span> ' : ''}${esc(t(r.label))} <span class="muted">· ${typeof r.at === 'string' ? (C().lang === 'ar' ? r.at.replace('Mon', 'الإثنين').replace('Tue', 'الثلاثاء') : r.at) : t(r.at)} · ${r.who === 'you' ? L('you', 'أنت') : r.who}</span></span></div></div>`).join('')}</div>`;
  }
  function itemScreen() {
    const approval = C().state === 'approval';
    const id = approval ? 'PF-0238' : S.itemId;
    const it = item(id) || S.created.find((x) => x.id === id) || item('PF-0241');
    const D = YF.detail;
    const isMain = it.id === 'PF-0241';
    const isGate = it.id === 'PF-0238';
    const nextTone = isGate && !S.gate.done ? 'you' : it.state === 'fail' ? 'fail' : it.state === 'active' ? 'work' : 'mute';
    const primary = isGate ? (S.gate.done ? `<button class="btn" data-go="chat">${L('Open agent console', 'فتح وحدة الوكيل')}</button>` : `<button class="btn you" data-act="gate-focus">${L('Review and decide', 'راجع وقرّر')}</button>`) : it.state === 'fail' ? `<button class="btn primary" data-go="verify" data-state="failed">${L('See failures', 'عرض الإخفاقات')}</button>` : `<button class="btn primary" data-go="chat">${ic('chat', 'sm')}${L('Open agent console', 'فتح وحدة الوكيل')}</button>`;
    const head = `<div class="ihead">
      <div class="crumb"><button class="lnk" data-go="board">${C().lang === 'ar' ? '→' : '←'} ${L('Board', 'اللوحة')}</button><span class="cs">/</span>${code(it.id)}</div>
      <div class="ih-row"><h1 id="page-h" tabindex="-1">${esc(t(it.title))}</h1>
        <div class="ih-tags"><span class="tag">${t(YF.types[it.type])}</span><span class="tag ${it.scope === 'architectural' ? 'big' : ''}">${t(YF.scopes[it.scope])}</span>${isGate && S.gate.done ? tchip('work', '●', L('Agent working', 'الوكيل يعمل')) : chip(it.state)}
        <button class="ibtn" data-menu="item" aria-haspopup="menu" aria-expanded="${S.menu === 'item'}" aria-label="${L('More actions', 'إجراءات أخرى')}">${ic('more')}</button></div></div>
      <div class="nextbar t-${nextTone}"><span class="nb-k">${ml('Next', 'التالي')}</span><span class="nb-who">${isGate && !S.gate.done ? `◆ ${L('Your turn', 'دورك')}` : it.agent ? `● ${it.agent === 'codex' ? 'Codex' : 'Claude Code'}` : L('Agent', 'الوكيل')}</span><span class="nb-t">${isGate && S.gate.done ? (S.gate.done === 'approve' ? L('Approved with your note. Codex continues to the plan.', 'تمت الموافقة مع ملاحظتك. يتابع Codex إلى الخطة.') : L('Changes requested. Codex revises the specification.', 'طُلبت تعديلات. يراجع Codex المواصفات.')) : esc(t(it.next)).replace(/(PF-\d+)/, '<bdi dir="ltr" class="code">$1</bdi>')}</span>${primary}</div>
      ${chain(Math.min(isGate && S.gate.done === 'approve' ? 1 : it.station, 4))}
    </div>`;
    let rows;
    if (isMain) rows = B.trace;
    else if (isGate) rows = [{ st: 0, cp: 'INTAKE', label: { en: 'Request received', ar: 'استلام الطلب' }, a: 0, b: 8, at: 'Mon 14:10', who: 'you' }, { st: 0, cp: 'CURRENT_BEHAVIOR', label: { en: 'Dashboard totals read · 9 files', ar: 'قراءة إجماليات اللوحة · 9 ملفات' }, a: 8, b: 30, at: 'Tue 09:20', who: 'codex' }, { st: 1, cp: 'REQUESTED_DELTA', label: { en: 'REQ-001..003 recorded', ar: 'تسجيل REQ-001..003' }, a: 30, b: 52, at: 'Tue 09:58', who: 'codex' }, { st: 1, cp: 'SPECIFICATION', label: S.gate.done ? { en: 'Gate decided by you', ar: 'قررتَ في البوابة' } : { en: 'Specification gate — waiting for you', ar: 'بوابة المواصفات — بانتظارك' }, a: 52, b: S.gate.done ? 100 : 98, at: '10:24', who: 'you', gate: true, waiting: !S.gate.done }];
    else rows = [0, 1, 2, 3, 4].filter((s) => s <= Math.min(it.station, 4)).map((s, k) => ({ st: s, cp: YF.stations[s].stages[YF.stations[s].stages.length - 1], label: YF.stations[s].name, a: k * 20, b: k * 20 + 18, at: t(it.last), who: it.agent || 'you', live: s === it.station && it.state === 'active' }));
    const main = isGate ? gateMain() : `
      ${pnl(L('Checkpoint trace', 'أثر نقاط التحقق'), traceView(rows), { hid: 'h-trace', flush: true, meta: isMain ? `${num(7)} ${L('records', 'سجلات')}` : '' })}
      ${isMain ? `<div class="g-2">${pnl(L('Plan · step 3 of 5', 'الخطة · الخطوة 3 من 5'), `<ol class="plan">${D.plan.map((p, i) => `<li class="${p.done ? 'done' : p.now ? 'now' : ''}"><span class="pl-g" aria-hidden="true">${p.done ? '✓' : p.now ? '●' : i + 1}</span>${esc(t(p.t))}${p.now ? `<span class="small t-work"> ${L('in progress', 'قيد التنفيذ')}</span>` : ''}</li>`).join('')}</ol>`, { hid: 'h-plan' })}
        ${pnl(L('Request & sources', 'الطلب والمصادر'), `<p class="req">${esc(t(D.request))}</p><ul class="att">${D.attachments.map((a) => `<li>${ic('file', 'sm')}${code(a.name)}<span class="muted small">${a.size} · ${code(a.id)} · ${t(a.text)}</span></li>`).join('')}</ul>
          <div class="qa">${D.questions.map((q) => `<p><b>${code(q.id)}</b> ${esc(t(q.q))}<br><span class="t-ok">↳</span> ${esc(t(q.a))}</p>`).join('')}</div>`, { hid: 'h-req' })}</div>` : `${pnl(L('Summary', 'الملخص'), `<p>${esc(t(it.next))}</p>`, { hid: 'h-sum' })}`}`;
    const insp = isGate ? gatePanel() : inspector(isMain, it);
    return `${head}<div class="g-item"><div class="stack">${main}</div><aside class="inspector" aria-label="${L('Inspector', 'المفتّش')}">${insp}</aside></div>`;
  }
  function inspector(isMain, it) {
    const D = YF.detail;
    const tabs = [['criteria', L('Criteria', 'المعايير')], ['evidence', L('Evidence', 'الأدلة')], ['files', L('Files', 'الملفات')], ['memory', L('Memory', 'الذاكرة')]];
    const acSt = { satisfied: ['ok', '✓', L('Satisfied', 'مُستوفى')], partial: ['you', '◐', L('Partial', 'جزئي')], 'not-assessed': ['mute', '○', L('Not assessed', 'لم يُقيَّم')] };
    let body = '';
    if (!isMain) body = `<p class="empty-s">${L('Criteria and evidence appear once this item reaches the Decide station.', 'تظهر المعايير والأدلة عندما تصل المهمة إلى محطة القرار.')}</p>`;
    else if (S.inspector === 'criteria') body = `<p class="small muted">${L('DONE needs every criterion satisfied. Now: 2 of 4.', 'الاكتمال يتطلب استيفاء كل المعايير. الآن: 2 من 4.')}</p><ul class="ac">${D.criteria.map((c) => { const s = acSt[c.status]; return `<li><div class="ac-h">${code(c.id)}${tchip(s[0], s[1], s[2])}</div><p>${esc(t(c.text))}</p>${c.evidence ? `<span class="small muted">${L('evidence', 'الدليل')} ${code(c.evidence)}</span>` : ''}</li>`; }).join('')}</ul>`;
    else if (S.inspector === 'evidence') body = `<ul class="ev">${YF.verification.filter((v) => v.item === 'PF-0241').map((v) => `<li><button class="cellbtn row" data-go="verify" data-state="verified">${code(v.id)}${tchip('ok', '✓', L('Passed', 'ناجح'))}<span class="grow small">${num(v.passed)}/${num(v.passed)} · ${v.dur}</span></button><pre class="cmdbox" dir="ltr">$ ${esc(v.cmd)}</pre></li>`).join('')}</ul><p class="small muted">${L('Verification runs fresh against the working tree; failed attempts stay in the ledger.', 'يجري التحقق من جديد على شجرة العمل؛ وتبقى المحاولات الفاشلة في السجل.')}</p>`;
    else if (S.inspector === 'files') body = `<ul class="files">${D.files.map((f) => `<li>${code(f.path)}<span class="diffn"><span class="add">+${f.add}</span> <span class="del">−${f.del}</span></span></li>`).join('')}</ul>`;
    else body = `<ul class="memu">${D.memoryUsed.map((id) => { const f = YF.memory.areas.flatMap((a) => a.facts).find((x) => x.id === id); return `<li><div class="ac-h">${code(id)}${f.fresh === 'stale' ? tchip('you', '◆', L('May be stale', 'قد تكون قديمة')) : tchip('ok', '✓', L('Fresh', 'حديثة'))}</div><p>${esc(t(f.text))}</p></li>`; }).join('')}</ul>`;
    return `<div class="tabs" role="tablist" aria-label="${L('Inspector', 'المفتّش')}">${tabs.map(([k, l]) => `<button role="tab" id="tab-${k}" aria-selected="${S.inspector === k}" data-insp="${k}">${l}</button>`).join('')}</div><div class="tabp" role="tabpanel" aria-labelledby="tab-${S.inspector}">${body}</div>`;
  }
  function gateMain() {
    const g = B.gate;
    return pnl(L('Specification', 'المواصفات') + ` <span class="small muted">v2 · ${L('written by Codex', 'كتبها Codex')}</span>`, `<p class="lead">${esc(t(g.summary))}</p>
      <dl class="spec">${g.sections.map((s) => `<dt>${t(s.h)}</dt><dd>${esc(t(s.p)).replace(/(invoices\.exchange_rate|CTX-\d+)/g, '<bdi dir="ltr" class="code">$1</bdi>')}</dd>`).join('')}</dl>
      <h3 class="h3">${L('Acceptance criteria', 'معايير القبول')}</h3><ul class="ac">${g.criteria.map((c) => `<li><div class="ac-h">${code(c.id)}</div><p>${esc(t(c.text))}</p></li>`).join('')}</ul>
      <p class="note-q">${ic('chat', 'xs')} ${esc(t(g.question))}</p>`, { hid: 'h-spec' }) + pnl(L('Checkpoint trace', 'أثر نقاط التحقق'), traceView([{ st: 0, cp: 'INTAKE', label: { en: 'Request received', ar: 'استلام الطلب' }, a: 0, b: 8, at: 'Mon 14:10', who: 'you' }, { st: 0, cp: 'CURRENT_BEHAVIOR', label: { en: 'Dashboard totals read · 9 files', ar: 'قراءة إجماليات اللوحة · 9 ملفات' }, a: 8, b: 30, at: 'Tue 09:20', who: 'codex' }, { st: 1, cp: 'SPECIFICATION', label: { en: 'Gate — waiting for you', ar: 'البوابة — بانتظارك' }, a: 30, b: 70, at: '10:24', who: 'you', gate: true, waiting: !S.gate.done }]), { hid: 'h-trace2', flush: true });
  }
  function gatePanel() {
    const G = S.gate;
    if (G.done) return `<section class="pnl decided"><header class="pnl-h"><h2>${L('Decision recorded', 'تم تسجيل القرار')}</h2></header><div class="pnl-b">${G.done === 'approve' ? tchip('ok', '✓', L('Specification approved', 'تمت الموافقة على المواصفات')) : tchip('you', '↺', L('Changes requested', 'طُلبت تعديلات'))}<blockquote class="quote">${esc(G.note)}</blockquote><p class="small muted">${L('Recorded by Mariam at', 'سجّلته مريم الساعة')} ${code('10:43')} · ${L('in the gate review ledger', 'في سجل مراجعات البوابة')}</p></div></section>`;
    const ok = G.note.trim().length >= 3 && G.tick;
    const reason = !G.note.trim() ? L('Write a note to continue.', 'اكتب ملاحظة للمتابعة.') : !G.tick ? L('Tick “I reviewed…” to continue.', 'ضع علامة «راجعت…» للمتابعة.') : '';
    return `<section class="pnl gate" id="gate" aria-labelledby="gate-h"><header class="pnl-h"><h2 id="gate-h">◆ ${L('Your decision · specification gate', 'قرارك · بوابة المواصفات')}</h2></header><div class="pnl-b">
      <p class="small">${L('Codex stopped here because this change touches financial totals across branches (Large). Nothing continues until you decide.', 'توقف Codex هنا لأن هذا التغيير يمس الإجماليات المالية عبر الفروع (كبير). لا شيء يستمر حتى تقرر.')}</p>
      <fieldset class="radios"><legend class="sr">${L('Decision', 'القرار')}</legend>
        <label class="rad ${G.decision === 'approve' ? 'on' : ''}"><input type="radio" name="gd" value="approve" data-act="gate-dec" ${G.decision === 'approve' ? 'checked' : ''}><span><b>${L('Approve', 'موافقة')}</b><span class="small muted">${L('Codex continues to the plan.', 'يتابع Codex إلى الخطة.')}</span></span></label>
        <label class="rad ${G.decision === 'changes' ? 'on' : ''}"><input type="radio" name="gd" value="changes" data-act="gate-dec" ${G.decision === 'changes' ? 'checked' : ''}><span><b>${L('Request changes', 'طلب تعديلات')}</b><span class="small muted">${L('Codex revises the specification.', 'يراجع Codex المواصفات.')}</span></span></label>
      </fieldset>
      <label class="fld"><span>${L('Note', 'ملاحظة')} <span class="req-m">${L('required', 'مطلوبة')}</span></span><textarea id="gate-note" rows="4" aria-required="true" placeholder="${L('What did you check? What should the agent keep in mind?', 'ماذا راجعت؟ وما الذي يجب أن يتذكره الوكيل؟')}">${esc(G.note)}</textarea></label>
      <label class="tick"><input type="checkbox" id="gate-tick" data-act="gate-tick" ${G.tick ? 'checked' : ''}><span>${L('I reviewed the specification and its acceptance criteria.', 'راجعت المواصفات ومعايير القبول الخاصة بها.')}</span></label>
      <div class="gate-f"><button class="btn ${G.decision === 'approve' ? 'primary' : 'you'}" id="gate-go" data-act="gate-go" aria-disabled="${!ok}" aria-describedby="gate-why" ${G.busy ? 'aria-busy="true"' : ''}>${G.busy ? '<span class="spin" aria-hidden="true"></span>' + L('Recording…', 'جارٍ التسجيل…') : G.decision === 'approve' ? L('Approve specification', 'وافق على المواصفات') : L('Request changes', 'اطلب تعديلات')}</button><span class="why" id="gate-why">${reason}</span></div>
      <p class="small muted">${L('Approving this gate does not approve the plan. The plan has its own gate.', 'الموافقة على هذه البوابة لا تعني الموافقة على الخطة. للخطة بوابتها الخاصة.')}</p>
    </div></section>`;
  }

  /* ================= CHAT ================= */
  function chat() {
    const working = C().state === 'working';
    const sess = YF.sessions.filter((s) => s.project === 'Mizan');
    const sideL = `<nav class="sesslist" aria-label="${L('Sessions', 'الجلسات')}"><div class="ml pad">${L('Sessions · Mizan', 'الجلسات · ميزان')}</div>${sess.map((s) => `<button class="sess ${s.id === 'S-31' ? 'on' : ''}" ${s.id === 'S-31' ? 'aria-current="true"' : ''} data-go="${s.lane ? 'queue' : s.state === 'interrupted' ? 'agents' : 'chat'}" ${s.state === 'interrupted' ? 'data-state="interrupted"' : ''}><span class="ss-top">${code(s.id)}${schip(s.state)}</span><span class="ss-t">${esc(t(s.title))}</span><span class="small muted">${provider(s.provider)} · ${code(s.item)}</span></button>`).join('')}</nav>`;
    const line = (s) => { const g = { read: '✓', edit: '✎', run: '▶' }[s.kind]; const m = s.text.match(/^(\S+)\s+(\+\d+)?\s*(−\d+)?$/); return `<li class="tl tl-${s.kind}"><span class="tl-g" aria-hidden="true">${g}</span><span class="tl-k">${s.kind}</span><span class="tl-x">${m ? `${esc(m[1])} ${m[2] ? `<span class="add">${m[2]}</span>` : ''} ${m[3] ? `<span class="del">${m[3]}</span>` : ''}` : esc(s.text)}</span><span class="tl-ok">${s.ok ? 'ok' : ''}</span></li>`; };
    const msgs = YF.chat.concat(S.chatExtra).map((m) => {
      if (m.who === 'user') return `<div class="msg user"><div class="m-h"><span class="m-who">› ${L('you', 'أنت')}</span><span class="m-at">${m.at}</span></div><p>${esc(t(m.text)).replace(/(PF-\d+)/g, '<bdi dir="ltr" class="code">$1</bdi>')}</p></div>`;
      if (m.who === 'agent') return `<div class="msg agent"><div class="m-h"><span class="m-who">codex</span><span class="m-at">${m.at}</span></div><p>${esc(t(m.text)).replace(/(PF-\d+|CTX-\d+|LedgerPosting)/g, '<bdi dir="ltr" class="code">$1</bdi>')}</p></div>`;
      if (m.who === 'steps') return `<ol class="tlog" dir="ltr">${m.items.map(line).join('')}</ol>`;
      if (m.who === 'permission') {
        if (S.perm) return `<ol class="tlog" dir="ltr"><li class="tl tl-${S.perm === 'allowed' ? 'run' : 'deny'}"><span class="tl-g" aria-hidden="true">${S.perm === 'allowed' ? '▶' : '⊘'}</span><span class="tl-k">${S.perm === 'allowed' ? 'run' : 'deny'}</span><span class="tl-x">${esc(m.tool)}</span><span class="tl-ok">${S.perm === 'allowed' ? 'allowed once by you · exit 0' : 'denied by you'}</span></li></ol>`;
        return `<div class="interrupt" role="alert" aria-labelledby="perm-h"><div class="int-h" id="perm-h"><span class="g" aria-hidden="true">◆</span>${L('Permission requested', 'طلب إذن')} <span class="m-at">${m.at}</span></div>
          <p>${L('Codex wants to run this command on your machine:', 'يريد Codex تشغيل هذا الأمر على جهازك:')}</p><pre class="cmdbox" dir="ltr">$ ${esc(m.tool)}</pre><p class="small">${esc(t(m.why))}</p>
          <div class="int-a"><button class="btn you" data-act="perm-allow">${L('Allow once', 'اسمح مرة واحدة')}</button><button class="btn" data-act="perm-deny">${L('Deny', 'ارفض')}</button><span class="small muted">${L('Only this exact command, this time.', 'هذا الأمر بالضبط، هذه المرة فقط.')}</span></div></div>`;
      }
      return '';
    }).join('');
    const live = (working || S.perm === 'allowed') ? `<div class="liveline"><span class="pulse" aria-hidden="true"></span><b>${L('Working', 'يعمل')}</b> <span class="code" dir="ltr">32m 14s</span> · ${S.perm === 'allowed' ? L('writing', 'يكتب') : L('waiting for your permission, then', 'ينتظر إذنك، ثم')} <bdi dir="ltr" class="code">tests/Feature/CreditNoteNumberTest.php</bdi><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></div>` : '';
    const D = YF.detail;
    const ctxPane = `<aside class="chatctx" aria-label="${L('Context', 'السياق')}">
      <div class="cc-sec"><div class="ml">${L('Work item', 'المهمة')}</div><button class="cellbtn" data-item="PF-0241">${code('PF-0241')} <b>${esc(t(item('PF-0241').title))}</b></button>${chain(2)}</div>
      <div class="cc-sec"><div class="ml">${L('Plan', 'الخطة')}</div><ol class="plan sm">${D.plan.map((p, i) => `<li class="${p.done ? 'done' : p.now ? 'now' : ''}"><span class="pl-g" aria-hidden="true">${p.done ? '✓' : p.now ? '●' : i + 1}</span>${esc(t(p.t))}</li>`).join('')}</ol></div>
      <div class="cc-sec"><div class="ml">${L('Changed files', 'الملفات المعدّلة')}</div><ul class="files sm">${D.files.slice(0, 4).map((f) => `<li>${code(f.path.split('/').pop())}<span class="diffn"><span class="add">+${f.add}</span> <span class="del">−${f.del}</span></span></li>`).join('')}</ul></div>
      <div class="cc-sec trust">${ic('verify', 'xs')}${L('Runs on your ChatGPT subscription through Codex. No API key is used or stored.', 'يعمل باشتراك ChatGPT عبر Codex. لا يُستخدم مفتاح API ولا يُحفظ.')}</div></aside>`;
    return `<div class="g-chat">${sideL}<section class="console" aria-labelledby="page-h">
      <header class="con-h"><div><h1 id="page-h" tabindex="-1">${code('S-31')} ${L('Partial refunds', 'الاسترداد الجزئي')}</h1><span class="small muted">${provider('codex')} · ${code('PF-0241')} · ${L('asks before commands', 'يستأذن قبل الأوامر')}</span></div>
        <div class="con-a">${schip('working')}<button class="btn sm" data-act="toast-pause">${ic('pause', 'sm')}${L('Pause', 'إيقاف مؤقت')}</button><button class="btn sm danger" data-act="toast-stop">${ic('stop', 'sm')}${L('Stop', 'إيقاف')}</button></div></header>
      <div class="transcript" id="transcript">${msgs}${live}</div>
      <form class="composer" data-act="send" onsubmit="return false"><span class="prompt" aria-hidden="true">›</span><label class="sr" for="composer">${L('Message to Codex', 'رسالة إلى Codex')}</label><textarea id="composer" rows="2" placeholder="${working ? L('Codex is working — your message is delivered at its next turn', 'Codex يعمل — تصل رسالتك في دوره التالي') : L('Message Codex, or /verify  /status  /handoff', 'راسل Codex، أو ‎/verify  /status  /handoff')}">${esc(S.composer)}</textarea>
        <div class="comp-a"><span class="cmds">${['/verify', '/status', '/handoff', '@PF-0241'].map((c) => `<button type="button" class="tg sm" data-cmd="${c}">${code(c)}</button>`).join('')}</span><button type="button" class="btn primary sm" data-act="send">${L('Send', 'إرسال')} <kbd>↵</kbd></button></div></form>
    </section>${ctxPane}</div>`;
  }

  /* ================= AGENTS ================= */
  function agents() {
    const inter = C().state === 'interrupted';
    const H = B.handoff;
    const rows = YF.sessions.concat([{ id: 'L-4', provider: 'codex', item: 'PF-0242', state: 'working', title: { en: 'Arabic receipts', ar: 'الإيصالات بالعربية' }, since: { en: '1 min', ar: 'دقيقة' }, step: { en: 'Implementing in lane-4', ar: 'التنفيذ في lane-4' }, lane: true, project: 'Mizan' }]).map((s) => Object.assign({}, s, S.sessions[s.id] || {}));
    const ctl = (s) => {
      if (s.state === 'working') return `<button class="btn sm" data-sess="${s.id}" data-do="pause">${ic('pause', 'sm')}<span>${L('Pause', 'إيقاف مؤقت')}</span></button><button class="btn sm" data-sess="${s.id}" data-do="switch">${ic('swap', 'sm')}<span>${L('Switch agent', 'تبديل الوكيل')}</span></button><button class="btn sm danger" data-sess="${s.id}" data-do="stop">${ic('stop', 'sm')}<span>${L('Stop', 'إيقاف')}</span></button>`;
      if (s.state === 'interrupted' || s.state === 'paused') return `<button class="btn sm primary" data-act="resume">${ic('resume', 'sm')}<span>${L('Resume', 'استئناف')}</span></button>`;
      if (s.state === 'done') return `<button class="btn sm" data-go="merge">${L('Review & merge', 'مراجعة ودمج')}</button>`;
      if (s.state === 'blocked') return `<button class="btn sm" data-go="merge" data-state="conflict">${L('Resolve', 'معالجة')}</button>`;
      return `<button class="btn sm" data-go="verify" data-state="failed">${L('See failure', 'عرض الفشل')}</button>`;
    };
    const roster = `<div class="tscroll"><table class="tbl roster"><thead><tr><th scope="col">${L('Operator', 'المشغّل')}</th><th scope="col">${L('Session · item', 'الجلسة · المهمة')}</th><th scope="col">${L('State', 'الحالة')}</th><th scope="col">${L('Current step', 'الخطوة الحالية')}</th><th scope="col">${L('Elapsed', 'المدة')}</th><th scope="col">${L('Controls', 'التحكم')}</th></tr></thead><tbody>${rows.map((s) => `<tr class="${s.id === 'S-29' && inter ? 'hl' : ''}"><td>${provider(s.provider)}<div class="small muted">${esc(s.project)}${s.lane ? ' · ' + L('parallel', 'موازٍ') : ''}</div></td><td>${code(s.id)} ${code(s.item)}<div class="small">${esc(t(s.title))}</div></td><td>${schip(s.state)}</td><td class="step">${esc(t(s.step))}</td><td class="small muted">${t(s.since)}</td><td class="ctl">${ctl(s)}</td></tr>`).join('')}</tbody></table></div>`;
    const resumed = S.resumed;
    const resume = `<section class="pnl resume ${inter ? 'focus' : ''}" aria-labelledby="rs-h"><header class="pnl-h"><h2 id="rs-h">${resumed ? '✓ ' + L('Resumed from the recorded handoff', 'تم الاستئناف من آخر تسليم مسجّل') : '‖ ' + L('Interrupted session · resume where it stopped', 'جلسة متوقفة · تابع من حيث توقفت')}</h2><span class="pnl-meta">${code('S-29')} · ${provider('claude')} · ${code('PF-0239')}</span></header><div class="pnl-b">
      <div class="rs-grid"><div><p>${L('Claude Code stopped at 08:42 in the middle of a step: the usage limit of your Claude subscription was reached. It is available again at 14:00.', 'توقف Claude Code الساعة 08:42 في منتصف خطوة: بلغ اشتراكك في Claude حد الاستخدام. يعود متاحًا الساعة 14:00.')}</p>
        <p class="small muted">${L('Nothing was lost. The working tree is kept as it is, and the next session starts from this recorded handoff — not from the chat history.', 'لم يضع شيء. تبقى شجرة العمل كما هي، وتبدأ الجلسة التالية من هذا التسليم المسجّل — وليس من سجل المحادثة.')}</p>
        <div class="rs-a">${resumed ? tchip('work', '●', L('Codex is continuing PF-0239', 'Codex يتابع PF-0239')) : `<button class="btn primary" data-act="resume" ${S.busy.resume ? 'aria-busy="true"' : ''}>${S.busy.resume ? '<span class="spin" aria-hidden="true"></span>' + L('Loading handoff…', 'جارٍ تحميل التسليم…') : ic('resume', 'sm') + L('Continue now with Codex', 'تابع الآن مع Codex')}</button><button class="btn" data-act="resume-later">${L('Resume with Claude Code at 14:00', 'استأنف مع Claude Code الساعة 14:00')}</button><button class="btn ghost" data-item="PF-0239">${L('Open PF-0239', 'فتح PF-0239')}</button>`}</div></div>
      <dl class="handoff" dir="ltr" aria-label="${L('Recorded handoff', 'التسليم المسجّل')}">${H.lines.map((l) => { const m = l.match(/^(\S.*?)\s{2,}(.*)$/); return `<dt>${esc(m[1])}</dt><dd>${esc(m[2])}</dd>`; }).join('')}</dl></div></div></section>`;
    const m = YF.machine;
    const mach = pnl(L('Agents on this machine', 'الوكلاء على هذا الجهاز'), `<ul class="machine"><li>${provider('codex')}<span class="grow">${code(m.codex.installed)} · ${code(m.codex.adapter)}<br><span class="small">${t(m.codex.signedIn)} · ${t(m.codex.tested)}</span></span>${tchip('ok', '✓', L('Ready', 'جاهز'))}</li><li>${provider('claude')}<span class="grow">${code(m.claude.installed)}<br><span class="small">${t(m.claude.signedIn)} · ${t(m.claude.tested)}</span></span>${tchip('ok', '✓', L('Ready', 'جاهز'))}</li></ul><p class="trust">${ic('verify', 'xs')}${L('Subscriptions only. YallaFlow never asks for, stores or bills an API key.', 'الاشتراكات فقط. لا يطلب YallaFlow مفتاح API ولا يحفظه ولا يحاسب عليه.')}</p>`, { hid: 'h-mach' });
    return `<div class="with-dock"><div class="scroll">${phead(crumbP(L('Agents', 'الوكلاء')), L('Agent execution center', 'مركز تشغيل الوكلاء'), `<button class="btn" data-go="queue">${ic('queue', 'sm')}${L('Queue & parallel', 'الطابور والتوازي')}</button><button class="btn primary" data-go="chat">${ic('chat', 'sm')}${L('New session', 'جلسة جديدة')}</button>`, L('Every agent run in this project, live. Controls act on the session, never on your branch.', 'كل تشغيل للوكلاء في هذا المشروع، مباشرة. أدوات التحكم تعمل على الجلسة، ولا تمس فرعك أبدًا.'))}
      ${inter ? resume : ''}
      ${pnl(L('Roster', 'قائمة المشغّلين'), roster, { hid: 'h-roster', flush: true, meta: `${tchip('work', '●', L('2 working', '2 يعملان'))} ${tchip('mute', '‖', L('1 interrupted', '1 متوقفة'))}` })}
      ${inter ? '' : resume}<div class="spacer"></div>${mach}</div>${eventLog(false)}</div>`;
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
    const lanes = YF.lanes.map((l) => { const it = item(l.item); const tot = l.add + l.del; return `<li class="lane"><div class="ln-h">${code(l.id)}${lst[l.state]}<span class="grow"></span>${provider(l.provider)}</div>
      <button class="cellbtn" data-item="${l.item}">${code(l.item)} <b>${esc(t(it.title))}</b></button><div class="small">${ic('branch', 'xs')}${code(l.branch, 'dim')}</div>
      <div class="ln-stats"><span class="diffbar" role="img" aria-label="+${l.add} −${l.del}"><span class="a" style="inline-size:${l.add / tot * 100}%"></span><span class="d" style="inline-size:${l.del / tot * 100}%"></span></span><span class="small">${num(l.files)} ${L('files', 'ملفات')} · <span class="add">+${l.add}</span> <span class="del">−${l.del}</span></span></div>
      <div class="ln-c">${chk[l.checks]}<span class="small muted">${L('tests', 'الاختبارات')} ${code(l.tests)}</span></div>
      <div class="ln-a">${l.state === 'ready' ? `<button class="btn sm primary" data-go="merge" data-lane="lane-2">${L('Review & merge', 'مراجعة ودمج')}</button>` : l.state === 'conflict' ? `<button class="btn sm" data-go="merge" data-state="conflict">${L('Review conflict', 'مراجعة التعارض')}</button><button class="btn sm" data-dialog="sendback">${L('Send back', 'أعِدها')}</button>` : `<button class="btn sm" data-go="chat">${L('Watch', 'متابعة')}</button>`}</div></li>`; }).join('');
    return `${phead(crumbP(L('Queue & parallel', 'الطابور والتوازي')), L('Queue & parallel', 'الطابور والتوازي'), `<button class="btn" data-go="board" data-view="list">${L('Add from list', 'أضف من القائمة')}</button>`, L('Run work one after another in a queue, or side by side in parallel workspaces (separate git worktrees). Nothing merges without your confirmation.', 'شغّل المهام واحدة تلو الأخرى في طابور، أو جنبًا إلى جنب في مساحات عمل موازية (git worktrees منفصلة). لا شيء يُدمج دون تأكيدك.'))}
      <div class="g-queue">${pnl(L('Queue', 'الطابور'), q, { hid: 'h-q' })}
      ${pnl(L('Parallel workspaces', 'مساحات العمل الموازية'), `<div class="overlap">${tchip('you', '◆', L('Overlap', 'تداخل'))} ${L('lane-2 and lane-3 both change', 'lane-2 وlane-3 كلاهما يغيّر')} ${code('app/Support/BillingCalendar.php')}</div><ul class="lanes">${lanes}</ul>`, { hid: 'h-lanes', meta: `${code('~/work/mizan.lanes/')} · ${num(3)}/${num(4)} ${L('slots', 'خانات')}` })}</div>`;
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
    return `${phead(crumbP(L('Overview & memory', 'النظرة العامة والذاكرة')), L('Overview & memory', 'النظرة العامة والذاكرة'), `<button class="btn" data-act="revalidate">${L('Ask the agent to revalidate', 'اطلب من الوكيل إعادة التحقق')}</button>`)}
      <div class="g-mem"><div class="stack">
        ${pnl(L('Project understanding', 'فهم المشروع'), `<div class="und">${tchip('ok', '✓', L('Established', 'مُعتمد'))}<span class="small muted">${t(M.understanding.approvedBy)}</span></div><p class="lead">${esc(t(M.brief))}</p>
          <div class="cov"><div class="cov-l"><span class="ml">${L('Coverage', 'التغطية')}</span><span class="small">${t(M.understanding.coverage)}</span></div>${meter(78, 'ok', '412 / 530')}</div>
          <div class="kpis"><div><span class="ml">${L('Facts', 'الحقائق')}</span><b class="num">86</b></div><div><span class="ml">${L('Need care', 'تحتاج عناية')}</span><b class="num t-you">4</b></div><div><span class="ml">${L('Decisions', 'القرارات')}</span><b class="num">12</b></div><div><span class="ml">${L('Sources', 'المصادر')}</span><b class="num">31</b></div></div>`, { hid: 'h-und' })}
        ${pnl(L('Facts', 'الحقائق'), `<div class="seg wrap" role="group" aria-label="${L('Area', 'المنطقة')}">${[['all', L('All', 'الكل')]].concat(M.areas.map((a) => [a.key, t(a.name)])).map(([k, l]) => `<button aria-pressed="${area === k}" data-memarea="${k}">${l}</button>`).join('')}</div>
          <table class="tbl facts"><thead><tr><th scope="col">ID</th><th scope="col">${L('Fact', 'الحقيقة')}</th><th scope="col">${L('Confidence', 'الثقة')}</th><th scope="col">${L('Freshness', 'الحداثة')}</th></tr></thead><tbody>${shown.map((f) => `<tr><td>${code(f.id)}</td><td>${esc(t(f.text)).replace(/([\w./]+\.(php|json|env))/g, '<bdi dir="ltr" class="code">$1</bdi>')}<div class="small muted">${t(f.area.name)}</div></td><td>${tchip(...conf[f.conf])}</td><td>${tchip(...fresh[f.fresh])}</td></tr>`).join('')}</tbody></table>`, { hid: 'h-facts', flush: false })}
      </div><div class="stack">
        ${pnl(L('Needs care', 'تحتاج عناية'), `<ul class="care">${care.map((f) => `<li><div class="ac-h">${code(f.id)}${f.conf === 'disputed' ? tchip(...conf.disputed) : f.conf === 'unresolved' ? tchip(...conf.unresolved) : tchip(...fresh.stale)}</div><p>${esc(t(f.text))}</p><button class="lnk small" data-act="revalidate">${L('Ask the agent to revalidate', 'اطلب من الوكيل إعادة التحقق')}</button></li>`).join('')}</ul>`, { hid: 'h-care', cls: 'pnl-you', meta: num(care.length) })}
        ${pnl(L('Stack — from repository evidence', 'التقنيات — من أدلة المستودع'), `<table class="tbl"><tbody>${M.stack.map((s) => `<tr><th scope="row">${esc(s.name)}</th><td>${code(s.from)}</td><td class="small muted">${s.basis === 'declared' ? L('declared', 'مُعلنة') : L('detected', 'مكتشفة')}</td></tr>`).join('')}</tbody></table>`, { hid: 'h-stack', flush: true })}
      </div></div>`;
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
    const rows = list.map((s) => `<tr class="${s.id === sel.id ? 'sel' : ''}"><th scope="row"><button class="cellbtn" data-svc="${s.id}"><b>${esc(s.name)}</b><span class="small muted">${s.scope === 'machine' ? L('this machine', 'هذا الجهاز') : L('this repository', 'هذا المستودع')}</span></button></th><td>${code(s.cmd, 'dim')}</td><td class="n">${s.port ? code(s.port) : '—'}</td><td>${stt(s)}</td><td>${appr(s)}</td><td class="n small">${s.cpu || '—'}</td><td class="small muted">${s.since ? t(s.since) : '—'}</td><td class="ctl">${act(s)}</td></tr>`).join('');
    const logs = sel.log || (sel.state === 'running' ? [`[10:40:51] ${sel.id === 'web' ? 'GET /dashboard ........ 200 41ms' : 'VITE v5.4.2 ready in 412 ms'}`, `[10:41:30] ${sel.id === 'web' ? 'GET /api/invoices?page=2 ........ 200 88ms' : 'hmr update /resources/js/pages/Invoice.vue'}`, `[10:42:02] ${sel.id === 'web' ? 'POST /api/refunds ........ 201 63ms' : 'page reload resources/js/app.js'}`] : sel.state === 'outside' ? ['Managed outside YallaFlow (~/infra/compose.yml). Health: reachable on 3306.'] : ['Not started. Approve the exact command to start it.']);
    return `<div class="with-dock"><div class="scroll">${phead(crumbP(L('Services', 'الخدمات')), L('Services & runtime', 'الخدمات والتشغيل'), `<button class="btn" data-act="find-svc">${ic('search', 'sm')}${L('Find services', 'اكتشف الخدمات')}</button><button class="btn primary" data-act="start-all">${ic('play', 'sm')}${L('Start all approved', 'شغّل كل الموافق عليها')}</button>`, L('Services run only after you approve their exact command. Shared infrastructure is watched, never stopped from here.', 'لا تعمل الخدمات إلا بعد موافقتك على أمرها بالضبط. البنية المشتركة تُراقب ولا تُوقف من هنا.'))}
      ${sel.id === 'queue' && sel.state === 'failed' ? `<div class="alert t-fail" role="alert"><span class="g" aria-hidden="true">✕</span><div><b>${L('Queue worker stopped', 'توقف عامل الطابور')}</b> — ${t(sel.why)} <button class="lnk" data-dialog="cmd" data-id="redis">${L('Approve and start Redis', 'وافق وشغّل Redis')}</button></div></div>` : ''}
      ${pnl(L('Health matrix', 'مصفوفة الصحة'), `<div class="tscroll"><table class="tbl svc"><thead><tr><th scope="col">${L('Service', 'الخدمة')}</th><th scope="col">${L('Exact command', 'الأمر بالضبط')}</th><th scope="col" class="n">${L('Port', 'المنفذ')}</th><th scope="col">${L('State', 'الحالة')}</th><th scope="col">${L('Approval', 'الموافقة')}</th><th scope="col" class="n">CPU</th><th scope="col">${L('Up for', 'مدة التشغيل')}</th><th scope="col">${L('Actions', 'الإجراءات')}</th></tr></thead><tbody>${rows}</tbody></table></div>`, { hid: 'h-hm', flush: true, meta: `${num(list.filter((s) => s.state === 'running').length)}/${num(list.length)} ${L('up', 'تعمل')}` })}
      </div><section class="dock open" aria-label="${L('Service logs', 'سجلات الخدمة')}"><header class="dock-h"><span class="dock-t">${ml('Logs', 'السجلات')} <b>${esc(sel.name)}</b> ${code(sel.cmd, 'dim')}</span></header><ol class="log" dir="ltr">${logs.map((l) => `<li class="${/refused|stopped|exit code/i.test(l) ? 'l-fail' : ''}"><span class="l-tx">${esc(l)}</span></li>`).join('')}</ol></section></div>`;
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
      <div class="vbar"><span class="vb-p" style="inline-size:${v.passed / tot * 100}%"></span><span class="vb-f" style="inline-size:${Math.max(v.failed / tot * 100, v.failed ? 1.5 : 0)}%"></span></div>
      <div class="vnums"><span class="t-ok">✓ ${num(v.passed)} ${L('passed', 'ناجح')}</span><span class="${v.failed ? 't-fail' : 'muted'}">✕ ${num(v.failed)} ${L('failed', 'فاشل')}</span><span class="muted">${num(tot)} ${L('total', 'المجموع')}</span></div>
      ${S.busy.rerun ? `<div class="skel-wrap" aria-busy="true"><div class="skel"></div><div class="skel"></div></div>` : ''}
      ${v.failures ? `<h3 class="h3">${L('Failures', 'الإخفاقات')}</h3><ol class="fails">${v.failures.map((f) => `<li><div class="f-t">✕ ${code(f.test)}</div><pre class="f-m" dir="ltr">${esc(f.msg)}\n  at tests/Unit/${f.test.split('::')[0]}.php:${f.test.includes('Vat') ? 48 : 112}</pre></li>`).join('')}</ol>
        <p class="small muted">${L('Related memory:', 'ذاكرة مرتبطة:')} ${code('CTX-0066')} ${tchip('fail', '⚠', L('Disputed', 'متنازع عليها'))} ${L('VAT rounding per line — this failure may settle it.', 'تقريب الضريبة لكل بند — قد يحسم هذا الفشل الأمر.')}</p>` : ''}
      ${v.id === 'V-014' ? `<h3 class="h3">${L('Acceptance criteria · convergence', 'معايير القبول · التطابق')}</h3><table class="tbl conv"><thead><tr><th scope="col">ID</th><th scope="col">${L('Criterion', 'المعيار')}</th><th scope="col">${L('Finding', 'النتيجة')}</th><th scope="col">${L('Evidence', 'الدليل')}</th></tr></thead><tbody>${D.criteria.map((c) => `<tr><td>${code(c.id)}</td><td>${esc(t(c.text))}</td><td>${tchip(...acSt[c.status])}</td><td>${c.evidence ? code('verification:' + c.evidence) : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table><p class="small muted">${L('Tests pass, but DONE also needs every criterion satisfied: 2 of 4 now. AC-003 is assessed after step 4 of the plan.', 'الاختبارات ناجحة، لكن الاكتمال يتطلب استيفاء كل المعايير: 2 من 4 الآن. يُقيَّم AC-003 بعد الخطوة 4 من الخطة.')}</p>` : ''}`;
    return `${phead(crumbP(L('Verification', 'التحقق')), L('Testing & verification', 'الاختبار والتحقق'), '', L('Fresh evidence for every claim. Failed runs stay in the ledger; they are fixed and run again, never hidden.', 'دليل حديث لكل ادعاء. تبقى التشغيلات الفاشلة في السجل؛ تُصلح وتُعاد، ولا تُخفى.'))}
      <div class="g-verify">${pnl(L('Runs', 'التشغيلات'), runs, { hid: 'h-runs', flush: true, meta: num(YF.verification.length) })}<section class="pnl ${v.ok ? '' : 'pnl-fail'}" aria-label="${v.id}"><div class="pnl-b">${detail}</div></section></div>`;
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
      checks = M.checks;
      files = M.files;
      extra = `<h3 class="h3">${L('Conflict', 'التعارض')} · ${code('app/Support/BillingCalendar.php')}</h3><pre class="hunk" dir="ltr">${M.hunk.map((h) => `<span class="${h.startsWith('<<<<<<<') ? 'h-ours-m' : h.startsWith('>>>>>>>') ? 'h-theirs-m' : h.startsWith('=======') ? 'h-sep' : ''}">${esc(h) || ' '}</span>`).join('')}</pre>
        <p class="small muted">${L('Ours (lane-3, PF-0237) keeps the end-of-month fix; theirs (main, PF-0230) adds startOfDay(). Both may be needed — the agent that made the change resolves it best.', 'نسختنا (lane-3، PF-0237) تحتفظ بإصلاح نهاية الشهر؛ ونسختهم (main، PF-0230) تضيف startOfDay()‎. قد يلزم الاثنان — والوكيل الذي أجرى التغيير هو الأقدر على الحل.')}</p>`;
      actions = S.sentBack[sel] ? tchip('work', '↺', L('Sent back to Claude Code with your note', 'أُعيدت إلى Claude Code مع ملاحظتك')) : `<button class="btn primary" data-dialog="sendback">${L('Send back to its agent', 'أعِد إلى وكيلها')}</button><button class="btn" aria-disabled="true" aria-describedby="m-why">${L('Merge into main', 'ادمج في main')}</button><span class="why" id="m-why">${L('Resolve 2 conflicts first.', 'عالج التعارضين أولًا.')}</span>`;
    } else {
      checks = [{ t: { en: 'Work item is DONE and verified (V-013, 212 tests)', ar: 'المهمة مكتملة وتم التحقق منها (V-013، 212 اختبارًا)' }, ok: ln.state === 'ready' }, { t: { en: 'Knowledge review completed', ar: 'اكتملت مراجعة المعرفة' }, ok: ln.state === 'ready' }, { t: M.checks[2].t, ok: true }, { t: M.checks[3].t, ok: ln.state === 'ready' }];
      files = [{ path: 'app/Http/Middleware/ScopeTenant.php', add: 74, del: 0 }, { path: 'app/Reports/ReportQuery.php', add: 58, del: 31 }, { path: 'app/Support/BillingCalendar.php', add: 12, del: 9 }, { path: 'database/migrations/2026_11_25_add_tenant_id_to_reports.php', add: 44, del: 0 }, { path: 'tests/Feature/TenantIsolationTest.php', add: 96, del: 0 }];
      actions = merged ? tchip('ok', '✓', L('Merged into main · re-verified · nothing pushed', 'دُمجت في main · أُعيد التحقق · لم يُرفع شيء')) : ln.state === 'ready' ? `<button class="btn primary" data-dialog="merge" data-lane="${sel}">${L('Merge into main…', 'ادمج في main…')}</button><button class="btn" data-dialog="sendback">${L('Send back to its agent', 'أعِد إلى وكيلها')}</button>` : `<span class="why">${L('The agent is still working in this lane.', 'ما زال الوكيل يعمل في هذا المسار.')}</span>`;
    }
    const body = `<div class="vhead"><div><div class="ml">${L('Review & merge', 'المراجعة والدمج')}</div><h2 class="vh-t">${code(ln.id)} ${esc(t(it.title))}</h2><div class="small">${code(ln.branch, 'dim')} <span aria-hidden="true">${C().lang === 'ar' ? '←' : '→'}</span> ${code('main')} @ ${code(M.base)} · ${provider(ln.provider)}</div></div></div>
      <h3 class="h3">${L('Checks', 'الفحوص')}</h3><ul class="checks">${checks.map((c) => `<li class="${c.ok ? 'ok' : 'no'}"><span class="g" aria-hidden="true">${c.ok ? '✓' : '✕'}</span><span>${esc(t(c.t)).replace(/(V-\d+)/, '<bdi dir="ltr" class="code">$1</bdi>')}</span><span class="sr">${c.ok ? L('passed', 'ناجح') : L('failed', 'فاشل')}</span></li>`).join('')}</ul>
      <h3 class="h3">${L('Files', 'الملفات')}</h3><div class="tscroll"><table class="tbl mfiles"><tbody>${files.map((f) => `<tr class="${f.conflict ? 'cf' : ''}"><td>${f.conflict ? '<span class="t-fail">⚠</span> ' : ''}${code(f.path)}${f.yf ? ` <span class="tag">${L('YallaFlow record', 'سجل YallaFlow')}</span>` : ''}</td><td class="n"><span class="add">+${f.add}</span> <span class="del">−${f.del}</span></td><td class="small">${f.conflict ? `<span class="t-fail">${L('conflicts with', 'يتعارض مع')}</span> ${code(f.other)}` : ''}</td></tr>`).join('')}</tbody></table></div>
      ${extra}<div class="m-actions">${actions}</div>
      <p class="small muted">${L('The console never merges without your explicit confirmation, and never pushes.', 'لا تدمج وحدة التحكم دون تأكيدك الصريح، ولا ترفع أي شيء.')}</p>`;
    return `${phead(crumbP(L('Review & merge', 'المراجعة والدمج')), L('Review & merge', 'المراجعة والدمج'))}
      <div class="g-verify">${pnl(L('Parallel workspaces', 'مساحات العمل الموازية'), side, { hid: 'h-ml', flush: true })}<section class="pnl ${sel === 'lane-3' && !S.sentBack[sel] ? 'pnl-fail' : ''}" aria-label="${ln.id}"><div class="pnl-b">${body}</div></section></div>`;
  }

  /* ================= ONBOARDING ================= */
  function onboarding() {
    const O = S.onb, ob = YF.onboarding;
    const stepsNew = [L('Idea', 'الفكرة'), L('Folder & stack', 'المجلد والتقنيات'), L('Agent', 'الوكيل'), L('Review & create', 'المراجعة والإنشاء')];
    const stepsEx = [L('Choose folder', 'اختر المجلد'), L('Files that will change', 'الملفات التي ستتغير'), L('Discovery', 'الاكتشاف'), L('Review the understanding', 'راجع الفهم')];
    const steps = O.flow === 'new' ? stepsNew : stepsEx;
    const rail = `<ol class="stepper">${steps.map((s, i) => `<li class="${i < O.step ? 'done' : i === O.step ? 'cur' : ''}" ${i === O.step ? 'aria-current="step"' : ''}><span class="sp-n" aria-hidden="true">${i < O.step ? '✓' : i + 1}</span><span>${s}</span></li>`).join('')}</ol>`;
    let body = '', next = true, nextLabel = L('Continue', 'متابعة'), why = '';
    if (O.flow === 'new') {
      if (O.step === 0) body = `<h2 class="h2">${L('What are you building?', 'ماذا تبني؟')}</h2><label class="fld"><span>${L('Project name', 'اسم المشروع')}</span><input value="${ob.newProject.name}"></label><label class="fld"><span>${L('The idea, in your words', 'الفكرة بكلماتك')}</span><textarea rows="4">${esc(t(ob.newProject.idea))}</textarea></label><p class="hint">${L('This becomes the project’s first intent. Nothing is guessed: memory grows from what you approve.', 'تصبح هذه الفكرة نية المشروع الأولى. لا شيء يُخمَّن: تنمو الذاكرة مما توافق عليه.')}</p>`;
      if (O.step === 1) body = `<h2 class="h2">${L('Where, and with what?', 'أين، وبأي تقنيات؟')}</h2><label class="fld"><span>${L('New folder', 'مجلد جديد')}</span><input dir="ltr" class="mono" value="${ob.newProject.folder}"></label><fieldset class="radios"><legend class="ml">${L('Stack', 'التقنيات')}</legend>${ob.newProject.stacks.map((s, i) => `<label class="rad ${(O.stack || 'agent') === s.id ? 'on' : ''}"><input type="radio" name="stk" value="${s.id}" data-act="onb-stack" ${(O.stack || 'agent') === s.id ? 'checked' : ''}><span><b>${t(s.t)}</b>${s.rec ? `<span class="small t-ok">${L('recommended', 'مُوصى به')}</span>` : ''}</span></label>`).join('')}</fieldset>`;
      if (O.step === 2) body = `<h2 class="h2">${L('Which agent works on it?', 'أي وكيل يعمل عليه؟')}</h2><fieldset class="radios"><legend class="sr">${L('Agent', 'الوكيل')}</legend><label class="rad on"><input type="radio" name="ag" checked><span><b>Codex</b><span class="small muted">${t(YF.machine.codex.signedIn)} · ${t(YF.machine.codex.tested)}</span></span></label><label class="rad"><input type="radio" name="ag"><span><b>Claude Code <span class="exp">${L('experimental', 'تجريبي')}</span></b><span class="small muted">${t(YF.machine.claude.signedIn)}</span></span></label></fieldset><p class="trust">${ic('verify', 'xs')}${L('Your subscription, never an API key.', 'باشتراكك، وليس بمفتاح API أبدًا.')}</p>`;
      if (O.step === 3) { body = `<h2 class="h2">${L('Ready to create', 'جاهز للإنشاء')}</h2><dl class="kv"><dt>${L('Name', 'الاسم')}</dt><dd>Nawa</dd><dt>${L('Folder', 'المجلد')}</dt><dd>${code(ob.newProject.folder)}</dd><dt>${L('Stack', 'التقنيات')}</dt><dd>${t(ob.newProject.stacks.find((s) => s.id === (O.stack || 'agent')).t)}</dd><dt>${L('Agent', 'الوكيل')}</dt><dd>Codex</dd><dt>${L('Writes', 'يكتب')}</dt><dd>${code('~/Projects/nawa/')} · ${code('.yallaflow/')} · ${code('AGENTS.md')}</dd></dl>`; nextLabel = O.busy ? L('Creating…', 'جارٍ الإنشاء…') : L('Create project', 'أنشئ المشروع'); }
    } else {
      const E = ob.existing;
      if (O.step === 0) body = `<h2 class="h2">${L('Which folder?', 'أي مجلد؟')}</h2><label class="fld"><span>${L('Repository folder', 'مجلد المستودع')}</span><input dir="ltr" class="mono" value="${E.folder}"></label><div class="detect"><span class="ml">${L('Detected — read-only inspection', 'مكتشف — فحص للقراءة فقط')}</span><div>${E.detected.map((d) => `<span class="tag">${d}</span>`).join('')}</div><span class="small muted">${num(E.files.toLocaleString('en'))} ${L('files · Git repository · branch main · nothing written yet', 'ملفًا · مستودع Git · الفرع main · لم يُكتب شيء بعد')}</span></div>`;
      if (O.step === 1) { body = `<h2 class="h2">${L('These files will change', 'ستتغير هذه الملفات')}</h2><p>${L('Nothing in your application code is touched. Review exactly what is written before you continue.', 'لا يُمس أي شيء في كود تطبيقك. راجع بالضبط ما سيُكتب قبل المتابعة.')}</p><table class="tbl"><thead><tr><th scope="col">${L('Path', 'المسار')}</th><th scope="col">${L('What happens', 'ماذا يحدث')}</th></tr></thead><tbody>${E.changes.map((c) => `<tr><td>${code(c.path)}</td><td>${t(c.t)}</td></tr>`).join('')}</tbody></table><label class="tick"><input type="checkbox" id="onb-tick" data-act="onb-tick" ${O.tick ? 'checked' : ''}><span>${L('I reviewed these changes. Write them to', 'راجعت هذه التغييرات. اكتبها في')} ${code(E.folder)}.</span></label>`; next = O.tick; why = O.tick ? '' : L('Tick the box to continue.', 'ضع علامة للمتابعة.'); nextLabel = L('Write and start discovery', 'اكتب وابدأ الاكتشاف'); }
      if (O.step === 2) { const pct = O.discover; body = `<h2 class="h2">${L('Your agent is reading the project', 'وكيلك يقرأ المشروع')}</h2><p>${L('One deep, evidence-backed read. Later work reuses it instead of rescanning.', 'قراءة واحدة عميقة مدعومة بالأدلة. يعيد العمل اللاحق استخدامها بدل إعادة الفحص.')}</p><div class="cov"><div class="cov-l"><span class="ml">${L('Discovery', 'الاكتشاف')}</span><span class="num">${pct}%</span></div>${meter(pct, pct >= 100 ? 'ok' : 'work')}</div><ol class="tlog" dir="ltr">${[['read', 'composer.json, package.json, docker-compose.yml'], ['read', 'routes/web.php, routes/api.php (64 routes)'], ['read', 'app/Models (23), app/Http/Controllers (31)'], ['read', 'tests/ (212 tests)'], ['skip', 'legacy/ — not inspected'], ['skip', 'vendor-custom/paygate — not inspected']].filter((x, i) => i < Math.ceil(pct / 17)).map(([k, x]) => `<li class="tl tl-${k === 'skip' ? 'deny' : 'read'}"><span class="tl-g">${k === 'skip' ? '⊘' : '✓'}</span><span class="tl-k">${k}</span><span class="tl-x">${x}</span></li>`).join('')}</ol>`; next = pct >= 100; why = pct >= 100 ? '' : L('Discovery is running…', 'الاكتشاف جارٍ…'); nextLabel = L('Review the draft', 'راجع المسودة'); }
      if (O.step === 3) {
        const st = { confirmed: ['ok', '✓', L('Confirmed', 'مؤكدة')], inferred: ['queue', '≈', L('Inferred', 'مستنتجة')], unresolved: ['you', '?', L('Unresolved', 'غير محسومة')] };
        body = O.decided ? `<h2 class="h2">${O.decided === 'approve' ? '✓ ' + L('Understanding approved', 'تمت الموافقة على الفهم') : '↺ ' + L('Changes requested', 'طُلبت تعديلات')}</h2><p>${O.decided === 'approve' ? L('Souq Basket now has project memory: 34 facts, 3 unresolved, 2 areas recorded as not inspected. Your original request continues automatically.', 'أصبح لـ Souq Basket ذاكرة مشروع: 34 حقيقة، 3 غير محسومة، ومنطقتان مسجلتان كغير مفحوصتين. يستمر طلبك الأصلي تلقائيًا.') : L('The agent revises the draft with your note and asks you again.', 'يراجع الوكيل المسودة بملاحظتك ويسألك مجددًا.')}</p><button class="btn primary" data-go="workspace">${L('Open the workspace', 'افتح مساحة العمل')}</button>`
          : `<h2 class="h2">${L('Project-understanding draft', 'مسودة فهم المشروع')}</h2><div class="kpis"><div><span class="ml">${L('Facts', 'الحقائق')}</span><b class="num">34</b></div><div><span class="ml">${L('Unresolved', 'غير محسومة')}</span><b class="num t-you">3</b></div><div><span class="ml">${L('Not inspected', 'لم تُفحص')}</span><b class="num">2</b></div></div><p class="small">${tchip('you', '◆', L('Limits', 'حدود'))} ${t(E.draft.notInspected)}</p>
          <table class="tbl facts"><thead><tr><th scope="col">${L('Area', 'المنطقة')}</th><th scope="col">${L('Fact', 'الحقيقة')}</th><th scope="col">${L('Status', 'الحالة')}</th><th scope="col">${L('Evidence', 'الدليل')}</th></tr></thead><tbody>${B.draftFacts.map((f) => `<tr><td class="small">${t(f.area)}</td><td>${esc(t(f.text))}</td><td>${tchip(...st[f.st])}</td><td>${code(f.ev)}</td></tr>`).join('')}</tbody></table>
          <label class="fld"><span>${L('Your note', 'ملاحظتك')}</span><textarea id="onb-note" rows="2" placeholder="${L('e.g. Free-delivery rule confirmed with the client.', 'مثال: قاعدة التوصيل المجاني مؤكدة مع العميل.')}">${esc(O.note)}</textarea></label>
          <div class="gate-f"><button class="btn primary" data-act="onb-approve">${L('Approve understanding', 'وافق على الفهم')}</button><button class="btn" data-act="onb-changes">${L('Request changes', 'اطلب تعديلات')}</button></div><p class="small muted">${L('Nothing becomes project memory until you approve. Approval is yours alone.', 'لا يصبح شيء ذاكرة للمشروع حتى توافق. الموافقة قرارك وحدك.')}</p>`;
        next = null;
      }
    }
    const foot = next === null ? '' : `<div class="onb-f">${O.step > 0 ? `<button class="btn" data-act="onb-back">${L('Back', 'رجوع')}</button>` : '<span></span>'}<span class="why">${why}</span><button class="btn primary" data-act="onb-next" aria-disabled="${!next}" ${O.busy ? 'aria-busy="true"' : ''}>${O.busy ? '<span class="spin" aria-hidden="true"></span>' : ''}${nextLabel}</button></div>`;
    return `${phead(`<button class="lnk" data-go="home">${L('All projects', 'كل المشاريع')}</button>`, L('Add a project', 'إضافة مشروع'))}
      <div class="seg big" role="group" aria-label="${L('Flow', 'المسار')}"><button aria-pressed="${O.flow === 'new'}" data-onbflow="new">${ic('plus', 'sm')}${L('Create a new project', 'إنشاء مشروع جديد')}</button><button aria-pressed="${O.flow === 'existing'}" data-onbflow="existing">${ic('onboarding', 'sm')}${L('Set up an existing folder', 'إعداد مجلد قائم')}</button></div>
      <div class="g-onb"><nav class="pnl" aria-label="${L('Steps', 'الخطوات')}"><div class="pnl-b">${rail}</div></nav><section class="pnl onb-main"><div class="pnl-b">${body}${foot}</div></section>
      <aside class="pnl onb-side" aria-label="${L('What happens', 'ماذا يحدث')}"><header class="pnl-h"><h2>${L('What happens', 'ماذا يحدث')}</h2></header><div class="pnl-b"><ol class="whats">${(O.flow === 'new' ? [
        [L('A new folder with a YallaFlow workspace', 'مجلد جديد مع مساحة عمل YallaFlow'), L('Nothing outside the folder you choose.', 'لا شيء خارج المجلد الذي تختاره.')],
        [L('Your agent proposes the first work', 'يقترح الوكيل أول مهمة'), L('You approve the plan before code is written.', 'توافق على الخطة قبل كتابة الكود.')],
        [L('Memory starts from your intent', 'تبدأ الذاكرة من فكرتك'), L('No scan: a new project has nothing to read yet.', 'لا فحص: المشروع الجديد لا يحتوي ما يُقرأ بعد.')]
      ] : [
        [L('Read-only inspection first', 'فحص للقراءة فقط أولًا'), L('Detects stack and files; writes nothing.', 'يكتشف التقنيات والملفات؛ لا يكتب شيئًا.')],
        [L('You tick the exact file list', 'تؤكد قائمة الملفات بالضبط'), L('Only .yallaflow/ and managed blocks; your text is kept.', 'فقط ‎.yallaflow/‎ والكتل المُدارة؛ يبقى نصك.')],
        [L('One deep discovery, one approval', 'اكتشاف عميق واحد، موافقة واحدة'), L('The draft becomes project memory only when you approve it.', 'تصبح المسودة ذاكرة للمشروع فقط عند موافقتك.')]
      ]).map(([h, p], i) => `<li><span class="bs-n">${i + 1}</span><div><b>${h}</b><p class="small muted">${p}</p></div></li>`).join('')}</ol>
      <p class="trust">${ic('verify', 'xs')}${L('Agents use your Codex or Claude subscription — never an API key.', 'يستخدم الوكلاء اشتراكك في Codex أو Claude — وليس مفتاح API أبدًا.')}</p></div></aside></div>`;
  }

  /* ================= SETTINGS ================= */
  function settings() {
    const m = YF.machine;
    const seg = (name, opts, cur) => `<div class="seg" role="group" aria-label="${name}">${opts.map(([v, l, a]) => `<button aria-pressed="${cur === v}" ${a}>${l}</button>`).join('')}</div>`;
    return `${phead(crumbP(L('Settings', 'الإعدادات')), L('Settings', 'الإعدادات'))}
      <div class="g-set"><nav class="setnav" aria-label="${L('Settings sections', 'أقسام الإعدادات')}">${[['s-look', L('Appearance', 'المظهر')], ['s-mach', L('This machine', 'هذا الجهاز')], ['s-proj', L('This project', 'هذا المشروع')], ['s-keys', L('Shortcuts', 'الاختصارات')]].map(([id, l]) => `<a href="#${id}" data-jump="${id}">${l}</a>`).join('')}</nav>
      <div class="stack">
        ${pnl(L('Appearance', 'المظهر'), `<div class="setrow"><div><b>${L('Density', 'الكثافة')}</b><p class="small muted">${L('Compact fits more rows; comfortable adds space.', 'المضغوطة تعرض صفوفًا أكثر؛ والمريحة تضيف مساحة.')}</p></div>${seg(L('Density', 'الكثافة'), [['compact', L('Compact', 'مضغوطة'), 'data-density="compact"'], ['comfortable', L('Comfortable', 'مريحة'), 'data-density="comfortable"']], S.density)}</div>
          <div class="setrow"><div><b>${L('Theme', 'المظهر')}</b></div>${seg(L('Theme', 'المظهر'), [['dark', L('Graphite', 'جرافيت'), 'data-theme-set="dark"'], ['light', L('Paper', 'ورقي'), 'data-theme-set="light"']], C().theme)}</div>
          <div class="setrow"><div><b>${L('Language', 'اللغة')}</b></div>${seg(L('Language', 'اللغة'), [['ar', 'العربية', 'data-lang="ar"'], ['en', 'English', 'data-lang="en"']], C().lang)}</div>`, { id: 's-look', hid: 'h-look' })}
        ${pnl(L('This machine', 'هذا الجهاز'), `<ul class="machine"><li>${provider('codex')}<span class="grow">${code(m.codex.installed)} · ${t(m.codex.signedIn)}<br><span class="small muted">${t(m.codex.tested)}</span></span><button class="btn sm" data-act="test-conn">${S.busy.test ? '<span class="spin" aria-hidden="true"></span>' : ''}${L('Test connection', 'اختبر الاتصال')}</button></li><li>${provider('claude')}<span class="grow">${code(m.claude.installed)} · ${t(m.claude.signedIn)}<br><span class="small muted">${t(m.claude.tested)}</span></span><button class="btn sm" data-act="test-conn">${L('Test connection', 'اختبر الاتصال')}</button></li></ul>
          <div class="tools">${m.tools.map((x) => `<span class="tool">✓ ${code(x.n)}</span>`).join('')}</div><p class="trust">${ic('verify', 'xs')}${L('Agents sign in with your own Codex or Claude subscription. There is no field for an API key, by design.', 'يسجّل الوكلاء الدخول باشتراكك في Codex أو Claude. لا يوجد حقل لمفتاح API، عن قصد.')}</p>`, { id: 's-mach', hid: 'h-mach2' })}
        ${pnl(L('This project — Mizan', 'هذا المشروع — ميزان'), `<div class="setrow"><div><b>${L('Default agent', 'الوكيل الافتراضي')}</b></div><select><option>Codex</option><option>Claude Code (${L('experimental', 'تجريبي')})</option></select></div>
          <div class="setrow"><div><b>${L('Agent asks before', 'يستأذن الوكيل قبل')}</b><p class="small muted">${L('Commands that change files or databases always ask.', 'الأوامر التي تغيّر الملفات أو قواعد البيانات تستأذن دائمًا.')}</p></div><select><option>${L('Every command', 'كل أمر')}</option><option>${L('Commands outside the test suite', 'الأوامر خارج الاختبارات')}</option></select></div>
          <div class="setrow"><div><b>${L('Team mode', 'وضع الفريق')}</b><p class="small muted">${L('Memory and work are shared through Git. Canonical memory is written only on', 'تُشارك الذاكرة والعمل عبر Git. تُكتب الذاكرة الأساسية فقط على')} ${code('main')}.</p></div>${tchip('ok', '✓', L('On', 'مفعّل'))}</div>
          <div class="setrow"><div><b>${L('Parallel workspaces', 'مساحات العمل الموازية')}</b></div><select><option>4 ${L('slots', 'خانات')}</option><option>2</option><option>${L('Off', 'متوقف')}</option></select></div>`, { id: 's-proj', hid: 'h-proj2' })}
        ${pnl(L('Keyboard shortcuts', 'اختصارات لوحة المفاتيح'), `<table class="keys">${B.shortcuts.map(([k, l]) => `<tr><td>${k.split(' ').map((x) => `<kbd>${x}</kbd>`).join(' ')}</td><td>${t(l)}</td></tr>`).join('')}</table>`, { id: 's-keys', hid: 'h-keys' })}
      </div></div>`;
  }

  window.YFB_SCREENS = { home, workspace, board, item: itemScreen, chat, agents, queue, memory, services, verify, merge, onboarding, settings };
})();
