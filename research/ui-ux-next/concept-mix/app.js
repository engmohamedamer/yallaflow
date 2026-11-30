/* Concept Mix — Control Room+ : bootstrap, rendering and interaction.
 * Started from concept B's app.js; adds the sidebar toggle, ⌘K palette, Needs-you drawer, gate/baseline dialogs,
 * work receipts, remembered timeline toggle and focus return to the opener. */
(function () {
  'use strict';
  const YF = window.YF, U = window.YFM_UI, SC = window.YFM_SCREENS;
  const { S, L, toast, store, announce } = U;
  let C = null;
  const rerender = () => YFProto.ctx.set({});

  function presets() {
    const st = C.state;
    if (st === 'failed') S.verifySel = 'V-016';
    if (st === 'verified') S.verifySel = 'V-014';
    if (st === 'conflict') S.mergeSel = 'lane-3';
    if (st === 'services') S.svcSel = 'queue';
    if (st === 'interrupted') { S.resumed = false; delete S.sessions['S-29']; }
    if (st === 'approval') { S.itemId = 'PF-0238'; S.tab = 'spec'; }
    if (C.screen === 'onboarding' && S.onb.flow === 'existing' && S.onb.step === 2) startDiscovery();
  }

  /* ---------- focus return: remember how to find the opener after a re-render ---------- */
  const KEYS = ['data-dialog', 'data-menu', 'data-act', 'data-item', 'data-go'];
  function selFor(el) {
    if (!el || el === document.body) return null;
    const k = KEYS.find((a) => el.hasAttribute && el.hasAttribute(a));
    if (!k) return el.id ? { sel: '#' + el.id, idx: 0 } : null;
    const sel = `[${k}="${el.getAttribute(k)}"]`;
    const all = [...document.querySelectorAll(sel)];
    return { sel, idx: Math.max(0, all.indexOf(el)) };
  }
  function restoreFocus() {
    const o = S.opener; S.opener = null; if (!o) return;
    const all = document.querySelectorAll(o.sel);
    const el = all[o.idx] || all[0];
    if (el && el.offsetParent !== null) el.focus({ preventScroll: false }); else document.getElementById('main')?.focus({ preventScroll: true });
  }
  function openLayer(fn, opener) { if (!S.dialog && !S.menu) S.opener = selFor(opener || document.activeElement); fn(); }
  function closeLayers() { const had = S.dialog || (S.menu && S.menu !== 'project' ? S.menu : S.menu); S.dialog = null; S.menu = null; rerender(); if (had) restoreFocus(); }

  function render(ctx) {
    C = ctx; U.setCtx(ctx);
    const key = ctx.screen + '|' + ctx.state;
    const nav = key !== S.lastKey;
    if (nav) { S.lastKey = key; if (S.menu !== 'needs' || S.navByUser) S.menu = null; presets(); }
    document.documentElement.classList.toggle('density-compact', S.density === 'compact');
    const ae = document.activeElement;
    const keep = ae && ae.id ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
    const app = document.getElementById('app');
    const body = (SC[ctx.screen] || SC.home)();
    app.innerHTML = `<div class="shell s-${ctx.screen} side-${S.side}">${U.sidebar()}${U.statusbar()}<main id="main" class="main" tabindex="-1">${body}</main>${U.mobileNav()}</div>${U.menus()}${U.dialog()}`;
    scrollNow(); setTimeout(scrollNow, 60);
    if (S.menu && ['project', 'user', 'item'].includes(S.menu)) positionPop();
    const layer = S.dialog || (S.menu === 'needs' || S.menu === 'more' ? { menu: S.menu } : null);
    if (layer && !S.layerFocused) {
      S.layerFocused = true;
      const f = S.dialog?.type === 'palette' ? document.getElementById('pal-q')
        : S.dialog ? document.querySelector('.dlg textarea, .dlg input:not([type=radio]), .dlg-f .btn.primary')
        : document.querySelector('.drawer .dcard button, .drawer button, .sheet button');
      if (f) f.focus();
    } else if (keep && document.getElementById(keep.id)) {
      const el = document.getElementById(keep.id);
      el.focus({ preventScroll: true }); try { if (keep.s != null) el.setSelectionRange(keep.s, keep.e); } catch (e) { /* not a text field */ }
    } else if (nav && S.navByUser) {
      document.getElementById('page-h')?.focus({ preventScroll: true });
    }
    if (!layer) S.layerFocused = false;
    if (S.dialog?.type === 'palette') document.getElementById('pal-' + S.pal.i)?.scrollIntoView({ block: 'nearest' });
    if (nav && ctx.screen === 'chat') { const tr = document.getElementById('transcript'); if (tr) tr.scrollTop = tr.scrollHeight; }
    S.navByUser = false;
  }

  function scrollNow() {
    document.querySelectorAll('.sl').forEach((el) => { const max = el.scrollWidth - el.clientWidth; if (max > 0) el.scrollLeft = C.lang === 'ar' ? -max : max; });
  }
  function positionPop() {
    const pop = document.querySelector('.pop'); if (!pop) return;
    const anchor = document.querySelector(`[data-menu="${S.menu}"][aria-expanded="true"]`) || document.querySelector(`[data-menu="${S.menu}"]`);
    if (!anchor) return;
    const r = anchor.getBoundingClientRect(), rtl = C.lang === 'ar', vw = document.documentElement.clientWidth;
    pop.style.top = Math.min(r.bottom + 6, window.innerHeight - 80) + 'px';
    const w = pop.offsetWidth;
    let x = rtl ? r.right - w : r.left;
    if (S.menu === 'user' || S.menu === 'item') x = rtl ? r.left : r.right - w;
    x = Math.max(8, Math.min(x, vw - w - 8));
    pop.style.left = x + 'px';
    if (r.bottom > window.innerHeight - 160) { pop.style.top = 'auto'; pop.style.bottom = (window.innerHeight - r.top + 6) + 'px'; }
  }

  function go(screen, state = 'default') { S.navByUser = true; S.menu = null; S.dialog = null; C.go(screen, state); }
  function busy(key, ms, done) { S.busy[key] = true; rerender(); setTimeout(() => { delete S.busy[key]; done(); rerender(); }, ms); }
  function log(lvl, src, en, ar) { const d = new Date(); const at = [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join(':'); (S.logExtra = S.logExtra || []).push({ at, lvl, src, text: { en, ar } }); }

  let discT = null;
  function startDiscovery() {
    if (discT || S.onb.discover >= 100) return;
    discT = setInterval(() => {
      S.onb.discover = Math.min(100, S.onb.discover + 10);
      if (S.onb.discover >= 100) { clearInterval(discT); discT = null; toast(L('Draft ready: 34 facts, 3 unresolved', 'المسودة جاهزة: 34 حقيقة، 3 غير محسومة'), 'you'); }
      if (C.screen === 'onboarding') rerender();
    }, 260);
  }
  function setSide(v) { S.side = v; store.set('yfm-side', v); rerender(); announce(v === 'rail' ? L('Sidebar collapsed to icons', 'طُوي الشريط الجانبي إلى أيقونات') : L('Sidebar expanded', 'وُسّع الشريط الجانبي')); }

  /* ---------------- clicks ---------------- */
  document.addEventListener('click', (e) => {
    if (e.target.closest('#yfp-bar')) return;
    const el = e.target.closest('button, a, [data-close], .scrim[data-menu]');
    if (!el) { if (S.menu && ['project', 'user', 'item'].includes(S.menu)) { S.menu = null; rerender(); } return; }
    const d = el.dataset;
    if (el.tagName === 'A' && (el.getAttribute('href') || '').startsWith('#')) e.preventDefault();
    if (el.getAttribute('aria-disabled') === 'true' && !d.act) return;
    if (d.close) { closeLayers(); return; }
    // a palette choice closes the palette, then runs as a normal click
    if (d.pal != null && S.dialog?.type === 'palette') { S.dialog = null; S.layerFocused = false; }
    if (d.menu) {
      if (S.menu === d.menu) { closeLayers(); return; }
      openLayer(() => { S.menu = d.menu; S.layerFocused = false; }, el); rerender(); return;
    }
    const inLayer = el.closest('.pop, .sheet, .drawer');
    if (S.menu && !inLayer) S.menu = null;
    if (inLayer && (d.go || d.item || d.project) && S.menu) S.menu = null;
    if (d.dialog) {
      const prev = S.menu; S.menu = null;
      if (!S.dialog && !prev) S.opener = selFor(el);
      S.dialog = { type: d.dialog, id: d.id, lane: d.lane || S.mergeSel }; S.layerFocused = false;
      if (d.dialog === 'cmd') S.dialog.tick = false;
      rerender(); return;
    }
    if (d.project) S.projectId = d.project;
    if (d.onb) { if (S.onb.flow !== d.onb) S.onb = Object.assign(S.onb, { flow: d.onb, step: 0, tick: false, decided: null }); }
    if (d.onbstep) { S.onb.step = +d.onbstep; if (+d.onbstep === 3) S.onb.discover = 100; }
    if (d.svc) S.svcSel = d.svc;
    if (d.v) S.verifySel = d.v;
    if (d.lane) S.mergeSel = d.lane;
    if (d.view) S.view = d.view;
    if (d.filterSt) S.filterSt = d.filterSt === 'clear' ? null : +d.filterSt;
    if (d.item) { if (S.itemId !== d.item) S.tab = null; S.itemId = d.item; S.dialog = null; go('item', d.item === 'PF-0238' && !S.gate.done ? 'approval' : 'default'); return; }
    if (d.go) {
      let st = d.state || 'default';
      if (d.go === 'workspace' && d.project === 'nawa') st = 'empty';
      if (d.go === 'workspace' && !d.state && C.state === 'empty' && !d.project) st = 'empty';
      if (d.go === 'verify' && d.v) st = 'default';
      if (d.go === 'merge' && d.lane) st = 'default';
      if (d.go === 'item' && !d.state && S.itemId === 'PF-0238' && !S.gate.done) st = 'approval';
      go(d.go, st); return;
    }
    if (d.project) { go('workspace', d.project === 'nawa' ? 'empty' : 'default'); return; }
    if (d.svc || d.v || d.lane) { if (d.v && (C.state === 'failed' || C.state === 'verified')) { C.go('verify', 'default'); return; } if (d.lane && C.state === 'conflict') { C.go('merge', 'default'); return; } rerender(); return; }
    if (d.view || d.filterSt) { rerender(); return; }
    if (d.filter) { S.filter = d.filter; rerender(); return; }
    if (d.tab) { S.tab = d.tab; rerender(); document.getElementById('tab-' + d.tab)?.focus(); return; }
    if (d.memarea) { S.memArea = d.memarea; rerender(); return; }
    if (d.onbflow) { S.onb = Object.assign(S.onb, { flow: d.onbflow, step: 0, tick: false, decided: null }); rerender(); return; }
    if (d.logf) { S.logF = d.logf; rerender(); return; }
    if (d.lang) { S.menu = null; S.dialog = null; C.set({ lang: d.lang }); return; }
    if (d.themeSet) { S.menu = null; S.dialog = null; C.set({ theme: d.themeSet }); return; }
    if (d.density) { setDensity(d.density); return; }
    if (d.jump) { document.getElementById(d.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (d.cmd) { S.composer = (S.composer ? S.composer + ' ' : '') + d.cmd + ' '; rerender(); const c = document.getElementById('composer'); if (c) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); } return; }
    if (d.qmove) {
      const [i, dir] = d.qmove.split(':').map(Number), j = i + dir;
      if (i === 0 || j <= 0 || j >= S.queueOrder.length) { toast(L('The running item stays first. Reorder the waiting ones.', 'المهمة الجارية تبقى أولًا. رتّب المهام المنتظرة.'), 'you'); return; }
      [S.queueOrder[i], S.queueOrder[j]] = [S.queueOrder[j], S.queueOrder[i]]; rerender(); return;
    }
    if (d.sess) return sessAct(d.sess, d.do);
    if (d.svcDo) return svcAct(d.id, d.svcDo);
    if (d.act) return act(d.act, el);
    if (S.menu === null) rerender();
  });

  function setDensity(v) { S.density = v; store.set('yfm-density', v); S.menu = null; rerender(); toast(v === 'compact' ? L('Compact density', 'كثافة مضغوطة') : L('Comfortable density', 'كثافة مريحة')); }

  function sessAct(id, what) {
    if (what === 'pause') { S.sessions[id] = { state: 'paused', step: { en: 'Paused by you — resumes from the last checkpoint', ar: 'أوقفتها مؤقتًا — تُستأنف من آخر نقطة تحقق' } }; toast(L(`${id} paused after its current step`, `أُوقفت ${id} مؤقتًا بعد خطوتها الحالية`), 'you'); }
    if (what === 'stop') { S.opener = { sel: `[data-sess="${id}"][data-do="stop"]`, idx: 0 }; S.layerFocused = false; S.dialog = { type: 'confirm', title: L(`Stop ${id}?`, `إيقاف ${id}؟`), body: L('The agent stops now. The working tree is kept, and the work item keeps its recorded state so any agent can resume it.', 'يتوقف الوكيل الآن. تبقى شجرة العمل كما هي، وتحتفظ المهمة بحالتها المسجّلة ليستأنفها أي وكيل.'), cta: L('Stop session', 'أوقف الجلسة'), act: 'stop-' + id, danger: true }; }
    if (what === 'switch') toast(L(`${id} will continue with Claude Code from the recorded handoff`, `ستتابع ${id} مع Claude Code من آخر تسليم مسجّل`), 'work');
    rerender();
  }
  function svcAct(id, what) {
    if (what === 'stop') { S.svc[id] = Object.assign({}, S.svc[id], { state: 'stopped' }); toast(L('Service stopped', 'أُوقفت الخدمة')); rerender(); return; }
    busy('svc-' + id, 1100, () => { const fail = id === 'queue' && !S.svc.redis; S.svc[id] = Object.assign({}, S.svc[id], { state: fail ? 'failed' : 'running' }); toast(fail ? L('Queue worker failed again — Redis is still not running', 'فشل عامل الطابور مجددًا — Redis ما زال لا يعمل') : L('Restarted with the approved command', 'أُعيد التشغيل بالأمر الموافق عليه'), fail ? 'fail' : 'ok'); });
  }

  function syncGate() {
    const G = S.gate, ok = G.note.trim().length >= 3 && G.tick;
    const why = !G.note.trim() ? L('Write a note to continue.', 'اكتب ملاحظة للمتابعة.') : !G.tick ? L('Tick “I reviewed…” to continue.', 'ضع علامة «راجعت…» للمتابعة.') : '';
    document.querySelectorAll('.gate-go').forEach((b) => b.setAttribute('aria-disabled', String(!ok)));
    document.querySelectorAll('.gate-why').forEach((w) => { w.textContent = why; });
  }
  function syncBase() {
    const ok = S.onb.note.trim().length >= 3 && S.base.tick;
    const b = document.getElementById('base-go'), w = document.getElementById('base-why');
    if (b) b.setAttribute('aria-disabled', String(!ok));
    if (w) w.textContent = !S.onb.note.trim() ? L('Write a note to continue.', 'اكتب ملاحظة للمتابعة.') : !S.base.tick ? L('Tick the box to continue.', 'ضع علامة للمتابعة.') : '';
  }

  function act(a, el) {
    const D = S.dialog;
    switch (a) {
      case 'palette': openLayer(() => { S.dialog = { type: 'palette' }; S.pal = { q: '', i: 0 }; S.layerFocused = false; }, el); rerender(); return;
      case 'side': setSide(S.side === 'rail' ? 'open' : 'rail'); return;
      case 'side-open': setSide('open'); return;
      case 'side-rail': setSide('rail'); return;
      case 'tl': S.tl = !S.tl; store.set('yfm-tl', S.tl ? '1' : '0'); rerender(); return;
      case 'why': S.why = !S.why; rerender(); return;
      case 'gs-hide': S.gsHidden = true; store.set('yfm-gs', '1'); rerender(); toast(L('Getting started hidden. Find it again in Settings.', 'أُخفيت قائمة البداية. تجدها مجددًا في الإعدادات.')); document.getElementById('main')?.focus({ preventScroll: true }); return;
      case 'rcpt': { const k = el.dataset.key; S.open[k] = !S.open[k]; rerender(); document.querySelector(`[data-act="rcpt"][data-key="${k}"]`)?.focus(); return; }
      case 'create-go': {
        const txt = (S.cwText || '').trim() || L('Slow invoice export for large branches', 'بطء تصدير الفواتير للفروع الكبيرة');
        busy('create', 900, () => {
          S.created.push({ id: 'PF-0245', title: { en: txt, ar: txt }, type: 'change', scope: 'bounded', station: 0, stage: 'INTAKE', state: 'new', completion: 0, agent: 'codex', last: { en: 'now', ar: 'الآن' }, next: { en: 'Your agent classifies this request.', ar: 'سيصنّف الوكيل هذا الطلب.' } });
          S.dialog = null; S.cwText = ''; S.filter = 'all';
          toast(L('PF-0245 created and added to the queue', 'أُنشئت PF-0245 وأُضيفت إلى الطابور'));
          log('info', 'PF-0245', 'work created from the console', 'أُنشئت مهمة من وحدة التحكم');
          S.busy.board = true; setTimeout(() => { delete S.busy.board; rerender(); }, 800);
          if (C.screen !== 'board') go('board', 'default');
        }); return;
      }
      case 'cmd-go':
        if (!D.tick) { document.getElementById('cmd-tick')?.focus(); return; }
        busy('cmd', 1300, () => { S.svc.redis = { approved: true, state: 'running', since: { en: 'just now', ar: 'الآن' }, cpu: '1%' }; S.dialog = null; restoreFocus(); toast(L('Redis started with the approved command · Queue worker reconnected', 'بدأ Redis بالأمر الموافق عليه · أعاد عامل الطابور الاتصال')); log('ok', 'redis', 'service started after approval of the exact command', 'بدأت الخدمة بعد الموافقة على الأمر بالضبط'); }); return;
      case 'merge-go':
        if (!D.tick) { document.getElementById('merge-tick')?.focus(); return; }
        busy('merge', 1600, () => { S.merged[D.lane] = true; S.dialog = null; toast(L('Merged into main and re-verified. Nothing was pushed.', 'دُمجت في main وأُعيد التحقق. لم يُرفع شيء.')); }); return;
      case 'sendback-go':
        busy('sb', 900, () => { S.sentBack['lane-3'] = true; S.dialog = null; toast(L('Sent back to Claude Code with the conflict and your note', 'أُعيدت إلى Claude Code مع التعارض وملاحظتك'), 'work'); announce(L('lane-3: Claude Code is resolving the conflict', 'lane-3: يحل Claude Code التعارض')); }); return;
      case 'gate-go': {
        const G = S.gate;
        const inDlg = !!el.closest('.dlg');
        if (!G.note.trim()) { document.getElementById(inDlg ? 'gate-note-d' : 'gate-note')?.focus(); return; }
        if (!G.tick) { document.getElementById(inDlg ? 'gate-tick-d' : 'gate-tick')?.focus(); return; }
        G.busy = true; rerender();
        setTimeout(() => {
          G.busy = false; G.done = G.decision;
          if (S.dialog?.type === 'gate') S.dialog = null;
          toast(G.decision === 'approve' ? L('Specification approved — Codex continues to the plan', 'تمت الموافقة على المواصفات — يتابع Codex إلى الخطة') : L('Changes requested — Codex revises the specification', 'طُلبت تعديلات — يراجع Codex المواصفات'), G.decision === 'approve' ? 'ok' : 'you');
          log('you', 'PF-0238', 'specification gate decided by Mariam with a note', 'قررت مريم في بوابة المواصفات مع ملاحظة');
          rerender(); if (inDlg) restoreFocus();
        }, 1100);
        return;
      }
      case 'gate-focus': { S.tab = 'spec'; rerender(); const n = document.getElementById('gate-note'); n?.scrollIntoView({ block: 'center' }); n?.focus({ preventScroll: true }); return; }
      case 'base-go': {
        if (!S.onb.note.trim()) { document.getElementById('onb-note')?.focus(); return; }
        if (!S.base.tick) { document.getElementById('base-tick')?.focus(); return; }
        S.onb.decided = S.base.decision; S.dialog = null; rerender();
        toast(S.base.decision === 'approve' ? L('Project understanding approved — recorded with your note', 'تمت الموافقة على فهم المشروع — سُجّلت مع ملاحظتك') : L('Changes requested on the draft', 'طُلبت تعديلات على المسودة'), S.base.decision === 'approve' ? 'ok' : 'you');
        return;
      }
      case 'perm-allow': case 'perm-deny':
        S.perm = a === 'perm-allow' ? 'allowed' : 'denied';
        if (S.perm === 'allowed') S.chatExtra.push({ who: 'agent', at: '10:43', text: { en: 'Migration ran on the testing database (exit 0). Writing the numbering tests for step 3 now.', ar: 'نُفّذ الترحيل على قاعدة بيانات الاختبار (رمز الخروج 0). أكتب الآن اختبارات الترقيم للخطوة 3.' } });
        else S.chatExtra.push({ who: 'agent', at: '10:43', text: { en: 'Understood — I will not run the migration. I will write the tests against an in-memory schema instead and ask again before any database change.', ar: 'مفهوم — لن أشغّل الترحيل. سأكتب الاختبارات على مخطط في الذاكرة وأستأذن قبل أي تغيير في قاعدة البيانات.' } });
        toast(S.perm === 'allowed' ? `${L('Allowed once:', 'سُمح مرة واحدة:')} <bdi dir="ltr" class="code">php artisan migrate --database=testing</bdi>` : L('Denied. Codex was told why.', 'رُفض. أُبلغ Codex بالسبب.'), S.perm === 'allowed' ? 'ok' : 'you');
        announce(S.perm === 'allowed' ? L('S-31 is working again on PF-0241', 'عادت S-31 للعمل على PF-0241') : L('S-31 continues without the migration', 'تتابع S-31 دون الترحيل'));
        rerender(); return;
      case 'send': {
        const v = (S.composer || '').trim(); if (!v) { document.getElementById('composer')?.focus(); return; }
        const d = new Date(), at = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        S.chatExtra.push({ who: 'user', at, text: { en: v, ar: v } }); S.composer = ''; rerender();
        setTimeout(() => { S.chatExtra.push({ who: 'agent', at, text: { en: 'Noted. I will apply that after the current step and record it as a ruling on PF-0241.', ar: 'تم. سأطبّق ذلك بعد الخطوة الحالية وأسجّله كقرار في PF-0241.' } }); rerender(); announce(L('Codex replied', 'ردّ Codex')); const tr = document.getElementById('transcript'); if (tr) tr.scrollTop = tr.scrollHeight; }, 900);
        return;
      }
      case 'resume':
        busy('resume', 1300, () => { S.resumed = true; toast(L('PF-0239 resumed with Codex from the recorded handoff', 'استُؤنفت PF-0239 مع Codex من آخر تسليم مسجّل'), 'work'); announce(L('S-29 resumed', 'استُؤنفت S-29')); }); return;
      case 'resume-later': toast(L('Scheduled: Claude Code resumes PF-0239 at 14:00', 'مجدولة: يستأنف Claude Code المهمة PF-0239 الساعة 14:00'), 'work'); return;
      case 'rerun': busy('rerun', 1600, () => { const v = YF.verification.find((x) => x.id === S.verifySel) || {}; const bad = v.ok === false || C.state === 'failed'; toast(bad ? L('V-017 recorded — the same 2 tests still fail', 'سُجّل V-017 — الاختباران نفسهما ما زالا يفشلان') : L('V-017 recorded — all tests pass', 'سُجّل V-017 — كل الاختبارات ناجحة'), bad ? 'fail' : 'ok'); }); return;
      case 'send-fail': toast(L('Both failures sent to Codex on PF-0244', 'أُرسل الإخفاقان إلى Codex في PF-0244'), 'work'); return;
      case 'log': S.logOpen = !S.logOpen; rerender(); return;
      case 'density': setDensity(S.density === 'compact' ? 'comfortable' : 'compact'); return;
      case 'copy-id': S.menu = null; rerender(); toast(`${L('Copied', 'نُسخ')} <bdi dir="ltr" class="code">${S.itemId}</bdi>`); return;
      case 'devcmd': S.menu = null; rerender(); toast(`<bdi dir="ltr" class="code">yallaflow guide ${S.itemId}</bdi>`, 'work'); return;
      case 'hold': S.menu = null; S.layerFocused = false; S.dialog = { type: 'confirm', title: L('Put on hold?', 'تعليق المهمة؟'), body: L('The agent stops at a safe point and nothing progresses until you resume it.', 'يتوقف الوكيل عند نقطة آمنة ولا يتقدم شيء حتى تستأنفها.'), cta: L('Put on hold', 'علّقها'), act: 'confirm-hold' }; rerender(); return;
      case 'close-item': S.menu = null; S.layerFocused = false; S.dialog = { type: 'confirm', title: L('Close without delivery?', 'إغلاق دون تسليم؟'), body: L('Closed work is never counted as done or verified. You can reopen it later with a reason.', 'العمل المغلق لا يُحسب مكتملًا ولا متحققًا منه. يمكنك إعادة فتحه لاحقًا مع ذكر السبب.'), cta: L('Close work item', 'أغلق المهمة'), act: 'confirm-close', danger: true }; rerender(); return;
      case 'confirm-hold': closeLayers(); toast(L('On hold', 'معلّقة'), 'you'); return;
      case 'confirm-close': closeLayers(); toast(L('Closed without delivery', 'أُغلقت دون تسليم'), 'you'); return;
      case 'revalidate': toast(L('Sent to Codex: revalidate 4 facts that need care', 'أُرسل إلى Codex: إعادة التحقق من 4 حقائق تحتاج عناية'), 'work'); return;
      case 'find-svc': busy('find', 1000, () => toast(L('No new services found in docker-compose.yml or package.json', 'لم تُكتشف خدمات جديدة في docker-compose.yml أو package.json'))); return;
      case 'start-all': toast(S.svc.redis ? L('All approved services are running.', 'كل الخدمات الموافق عليها تعمل.') : L('All approved services are already running. Redis waits for your approval.', 'كل الخدمات الموافق عليها تعمل. Redis ينتظر موافقتك.'), 'you'); return;
      case 'open-url': toast(L('Opens http://mizan.localhost:8000 in your browser', 'يفتح http://mizan.localhost:8000 في متصفحك')); return;
      case 'test-conn': busy('test', 1000, () => toast(L('Codex connection OK · signed in with ChatGPT', 'اتصال Codex سليم · مسجّل عبر ChatGPT'))); return;
      case 'toast-pause': toast(L('S-31 pauses after the current step', 'تتوقف S-31 مؤقتًا بعد الخطوة الحالية'), 'you'); return;
      case 'toast-stop': sessAct('S-31', 'stop'); return;
      case 'onb-back': S.onb.step = Math.max(0, S.onb.step - 1); rerender(); return;
      case 'onb-goto': S.onb.step = +el.dataset.step; rerender(); return;
      case 'onb-next': {
        const O = S.onb;
        if (el.getAttribute('aria-disabled') === 'true') { if (O.flow === 'existing' && O.step === 1) document.getElementById('onb-tick')?.focus(); return; }
        if (O.flow === 'new' && O.step === 3) { O.busy = true; rerender(); setTimeout(() => { O.busy = false; O.step = 0; toast(L('Nawa created in ~/Projects/nawa', 'أُنشئ Nawa في ~/Projects/nawa')); S.projectId = 'nawa'; go('workspace', 'empty'); }, 1100); return; }
        O.step++; if (O.flow === 'existing' && O.step === 2) { O.discover = 0; startDiscovery(); }
        rerender(); return;
      }
      default:
        if (a.startsWith('stop-')) { const id = a.slice(5); S.sessions[id] = { state: 'stopped', step: { en: 'Stopped by you — working tree kept', ar: 'أوقفتها — شجرة العمل محفوظة' } }; closeLayers(); toast(L(`${id} stopped`, `أُوقفت ${id}`), 'you'); }
    }
  }

  /* ---------------- inputs ---------------- */
  document.addEventListener('input', (e) => {
    const id = e.target.id;
    if (id === 'gate-note' || id === 'gate-note-d') { S.gate.note = e.target.value; syncGate(); }
    else if (id === 'composer') S.composer = e.target.value;
    else if (id === 'cw-text') S.cwText = e.target.value;
    else if (id === 'sb-note') S.sbNote = e.target.value;
    else if (id === 'onb-note') { S.onb.note = e.target.value; syncBase(); }
    else if (id === 'q') { S.q = e.target.value; rerender(); }
    else if (id === 'iq') { S.iq = e.target.value; rerender(); }
    else if (id === 'pal-q') { S.pal.q = e.target.value; S.pal.i = 0; rerender(); }
  });
  document.addEventListener('change', (e) => {
    const a = e.target.dataset?.act; if (!a) return;
    if (a === 'gate-tick') { S.gate.tick = e.target.checked; syncGate(); }
    else if (a === 'gate-dec') { S.gate.decision = e.target.value; rerender(); }
    else if (a === 'base-tick') { S.base.tick = e.target.checked; syncBase(); }
    else if (a === 'base-dec') { S.base.decision = e.target.value; rerender(); }
    else if (a === 'cmd-tick' || a === 'merge-tick') { S.dialog.tick = e.target.checked; rerender(); }
    else if (a === 'onb-tick') { S.onb.tick = e.target.checked; rerender(); }
    else if (a === 'onb-stack') { S.onb.stack = e.target.value; rerender(); }
    else if (a === 'qpause') { S.queuePaused = e.target.checked; toast(S.queuePaused ? L('The queue pauses between items', 'يتوقف الطابور بين المهام') : L('The queue runs items back to back', 'يشغّل الطابور المهام متتالية'), 'you'); rerender(); }
  });

  /* ---------------- keyboard ---------------- */
  let gPending = false;
  const FOCUSABLE = 'button:not([tabindex="-1"]), a[href], input, textarea, select, [tabindex="0"]';
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (S.dialog?.type === 'palette') { closeLayers(); return; } openLayer(() => { S.menu = null; S.dialog = { type: 'palette' }; S.pal = { q: '', i: 0 }; S.layerFocused = false; }); rerender(); return; }
    if (e.key === 'Escape') { if (S.dialog || S.menu) { e.preventDefault(); closeLayers(); return; } }
    if (S.dialog?.type === 'palette' && e.target.id === 'pal-q') {
      const n = U.palItems().length;
      if (e.key === 'ArrowDown') { e.preventDefault(); S.pal.i = n ? (S.pal.i + 1) % n : 0; rerender(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); S.pal.i = n ? (S.pal.i - 1 + n) % n : 0; rerender(); return; }
      if (e.key === 'Enter') { e.preventDefault(); document.querySelector(`#pal-${S.pal.i} .pal-b`)?.click(); return; }
    }
    if (e.target.id === 'composer' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); act('send'); return; }
    const trap = document.querySelector('.dlg, .pal, .drawer, .sheet');
    if (trap && e.key === 'Tab') {
      const f = [...trap.querySelectorAll(FOCUSABLE)].filter((x) => !x.disabled && x.offsetParent !== null);
      if (f.length) { const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === f.length - 1 || i === -1)) { e.preventDefault(); f[0].focus(); } }
      return;
    }
    if (e.target.getAttribute && e.target.getAttribute('role') === 'tab' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const tabs = [...document.querySelectorAll('[role="tab"]')], i = tabs.indexOf(e.target);
      const fwd = (e.key === 'ArrowRight') !== (C.lang === 'ar');
      const nx = tabs[(i + (fwd ? 1 : -1) + tabs.length) % tabs.length]; if (nx) nx.click();
      return;
    }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || S.dialog) return;
    if (gPending) { gPending = false; const m = { h: 'home', w: 'workspace', b: 'board', a: 'agents', v: 'verify', m: 'merge', s: 'services', q: 'queue' }[e.key]; if (m) { go(m); } return; }
    if (e.key === 'g') { gPending = true; setTimeout(() => { gPending = false; }, 1200); return; }
    if (e.key === '?') { openLayer(() => { S.dialog = { type: 'keys' }; S.layerFocused = false; }); rerender(); }
    else if (e.key === '[') { setSide(S.side === 'rail' ? 'open' : 'rail'); }
    else if (e.key === 'c' && C.state !== 'first') { openLayer(() => { S.dialog = { type: 'create' }; S.layerFocused = false; }); rerender(); }
    else if (e.key === 'n') { openLayer(() => { S.menu = 'needs'; S.layerFocused = false; }); rerender(); }
    else if (e.key === '/') { e.preventDefault(); if (C.screen !== 'chat') go('chat'); setTimeout(() => document.getElementById('composer')?.focus(), 30); }
  });
  window.addEventListener('resize', () => { scrollNow(); if (S.menu && ['project', 'user', 'item'].includes(S.menu)) positionPop(); });

  YFProto.init({
    concept: 'Mix ·', name: 'Control Room+',
    screens: [
      { id: 'home', label: 'Home' }, { id: 'workspace', label: 'Project workspace' }, { id: 'board', label: 'Work (list & board)' },
      { id: 'item', label: 'Work item' }, { id: 'chat', label: 'Agent conversation' }, { id: 'agents', label: 'Agents (timeline, sessions, log)' },
      { id: 'queue', label: 'Queue & parallel' }, { id: 'memory', label: 'Memory' }, { id: 'services', label: 'Services' },
      { id: 'verify', label: 'Verification' }, { id: 'merge', label: 'Review & merge' }, { id: 'onboarding', label: 'Add a project (guided)' },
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
