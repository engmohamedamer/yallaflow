/* Prototype shell (research only). Copied from research/ui-ux-next (PF-0189) for PF-0197 and extended with
 * ?mode=beginner|expert and ?marks=1|0 (show which controls exist today and which are proposed).
 * - URL state: ?screen=&state=&lang=en|ar&theme=light|dark&device=desktop|tablet|mobile&chrome=0
 * - A floating "Prototype" bar (not part of any design) switches screen, state, language, theme, device.
 * - tablet/mobile render the same page inside a device-sized iframe so real media queries apply.
 * Usage: YFProto.init({ concept, name, screens:[{id,label}], states:[{id,label,screen}], render(ctx) })
 *   ctx = { screen, state, lang, theme, device, embedded, t(obj), go(screen, state), set(patch) } */
(function () {
  'use strict';
  const DEVICES = { desktop: null, tablet: [834, 1112], mobile: [390, 844] };
  const q = new URLSearchParams(location.search);
  const embedded = q.get('embed') === '1';
  const state = {
    screen: q.get('screen') || null,
    state: q.get('state') || 'default',
    lang: q.get('lang') === 'ar' ? 'ar' : q.get('lang') === 'en' ? 'en' : 'en',
    theme: q.get('theme') === 'dark' ? 'dark' : 'light',
    device: DEVICES[q.get('device')] !== undefined ? q.get('device') : 'desktop',
    chrome: q.get('chrome') !== '0',
    mode: q.get('mode') === 'expert' ? 'expert' : 'beginner',
    marks: q.get('marks') !== '0'
  };
  let cfg = null;

  function url(patch = {}, extra = {}) {
    const s = { ...state, ...patch };
    const p = new URLSearchParams();
    p.set('screen', s.screen); if (s.state && s.state !== 'default') p.set('state', s.state);
    p.set('lang', s.lang); p.set('theme', s.theme); p.set('device', s.device);
    if (!s.chrome) p.set('chrome', '0');
    p.set('mode', s.mode); if (!s.marks) p.set('marks', '0');
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    return location.pathname + '?' + p.toString();
  }
  function applyDoc() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.dataset.mode = state.mode;
    document.documentElement.dataset.marks = state.marks ? 'on' : 'off';
  }
  const ctx = {
    get screen() { return state.screen; }, get state() { return state.state; }, get lang() { return state.lang; },
    get theme() { return state.theme; }, get device() { return state.device; }, get mode() { return state.mode; }, get marks() { return state.marks; }, embedded,
    t: (o) => (o == null ? '' : typeof o === 'string' ? o : (o[state.lang] ?? o.en)),
    go(screen, st = 'default') { set({ screen, state: st }); },
    set
  };
  function set(patch) {
    const reframe = 'device' in patch && patch.device !== state.device;
    Object.assign(state, patch);
    history.replaceState(null, '', url());
    if (embedded && parent !== window) parent.postMessage({ yfproto: true, screen: state.screen, state: state.state, lang: state.lang, theme: state.theme, mode: state.mode }, '*');
    draw(reframe);
  }
  function draw(reframe = false) {
    applyDoc();
    const frameMode = !embedded && state.device !== 'desktop';
    document.body.classList.toggle('yfp-framed', frameMode);
    const app = document.getElementById('app');
    if (frameMode) {
      app.hidden = true;
      let wrap = document.getElementById('yfp-frame');
      const [w, h] = DEVICES[state.device];
      if (!wrap) { wrap = document.createElement('div'); wrap.id = 'yfp-frame'; document.body.appendChild(wrap); }
      const src = url({}, { embed: '1', chrome: '0' });
      const fr = wrap.querySelector('iframe');
      if (!fr || reframe || fr.dataset.src !== src) {
        wrap.innerHTML = `<div class="yfp-device" style="width:${w}px;height:${h}px"><iframe title="device preview" src="${src}" data-src="${src}" style="width:${w}px;height:${h}px"></iframe></div>`;
      }
    } else {
      document.getElementById('yfp-frame')?.remove();
      app.hidden = false;
      cfg.render(ctx);
    }
    bar();
  }
  window.addEventListener('message', (e) => {
    if (!e.data?.yfproto || embedded) return;
    Object.assign(state, { screen: e.data.screen, state: e.data.state });
    history.replaceState(null, '', url());
    bar();
  });

  function bar() {
    if (embedded || !state.chrome) { document.getElementById('yfp-bar')?.remove(); return; }
    let el = document.getElementById('yfp-bar');
    if (!el) { el = document.createElement('div'); el.id = 'yfp-bar'; el.setAttribute('dir', 'ltr'); el.setAttribute('role', 'toolbar'); el.setAttribute('aria-label', 'Prototype controls'); document.body.appendChild(el); }
    const min = sessionStorage.getItem('yfp-min') === '1';
    const states = cfg.states.filter((s) => !s.screen || s.screen === state.screen);
    const opt = (v, l, cur) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`;
    el.className = min ? 'min' : '';
    el.innerHTML = min
      ? `<button data-yfp="max" title="Show prototype controls">◧ ${cfg.concept}</button>`
      : `<a class="yfp-home" href="../index.html" title="Back to the review gallery">◀ Gallery</a>
        <span class="yfp-name"><b>${cfg.concept}</b> ${cfg.name}</span>
        <label>Screen <select data-yfp="screen">${cfg.screens.map((s) => opt(s.id, s.label, state.screen)).join('')}</select></label>
        <label>State <select data-yfp="state">${opt('default', 'Default', state.state)}${states.map((s) => opt(s.id, s.label, state.state)).join('')}</select></label>
        <span class="yfp-seg">${['en', 'ar'].map((l) => `<button data-yfp-lang="${l}" aria-pressed="${state.lang === l}">${l === 'en' ? 'EN' : 'عربي'}</button>`).join('')}</span>
        <span class="yfp-seg">${['light', 'dark'].map((t) => `<button data-yfp-theme="${t}" aria-pressed="${state.theme === t}">${t === 'light' ? '☀' : '☾'}</button>`).join('')}</span>
        <span class="yfp-seg">${['beginner', 'expert'].map((m) => `<button data-yfp-mode="${m}" aria-pressed="${state.mode === m}" title="${m} experience">${m === 'beginner' ? 'Guided' : 'Expert'}</button>`).join('')}</span>
        <button data-yfp-marks aria-pressed="${state.marks}" title="Mark controls as Exists today / Proposed / Needs engineering">Marks</button>
        <span class="yfp-seg">${Object.keys(DEVICES).map((d) => `<button data-yfp-device="${d}" aria-pressed="${state.device === d}" title="${d}">${d === 'desktop' ? '▭' : d === 'tablet' ? '▯' : '▮'}</button>`).join('')}</span>
        <button data-yfp="min" title="Hide prototype controls" aria-label="Hide prototype controls">–</button>`;
  }
  document.addEventListener('change', (e) => {
    const k = e.target.dataset?.yfp; if (!k) return;
    if (k === 'screen') set({ screen: e.target.value, state: 'default' });
    if (k === 'state') { const s = cfg.states.find((x) => x.id === e.target.value); set({ state: e.target.value, ...(s?.screen ? { screen: s.screen } : {}) }); }
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#yfp-bar button'); if (!b) return;
    if (b.dataset.yfp === 'min') { sessionStorage.setItem('yfp-min', '1'); bar(); }
    else if (b.dataset.yfp === 'max') { sessionStorage.setItem('yfp-min', '0'); bar(); }
    else if (b.dataset.yfpLang) set({ lang: b.dataset.yfpLang });
    else if (b.dataset.yfpTheme) set({ theme: b.dataset.yfpTheme });
    else if (b.dataset.yfpDevice) set({ device: b.dataset.yfpDevice });
    else if (b.dataset.yfpMode) set({ mode: b.dataset.yfpMode });
    else if ('yfpMarks' in b.dataset) set({ marks: !state.marks });
  });

  const css = `#yfp-bar{position:fixed;z-index:2147483000;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 24px);
    padding:7px 10px;border-radius:12px;background:rgba(16,18,24,.92);color:#e9ecf3;font:12px/1.2 ui-sans-serif,system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);backdrop-filter:blur(8px)}
  #yfp-bar.min{padding:4px}#yfp-bar label{display:flex;gap:6px;align-items:center;color:#9aa3b5}
  #yfp-bar select{background:#232733;color:#fff;border:1px solid #3a4052;border-radius:7px;padding:4px 6px;font:inherit;max-width:190px}
  #yfp-bar button{background:#232733;color:#e9ecf3;border:1px solid #3a4052;border-radius:7px;padding:4px 8px;font:inherit;cursor:pointer}
  #yfp-bar button[aria-pressed=true]{background:#e9ecf3;color:#111;border-color:#e9ecf3}
  #yfp-bar .yfp-seg{display:inline-flex;gap:2px}#yfp-bar .yfp-name{color:#c7cede}#yfp-bar .yfp-home{color:#9aa3b5;text-decoration:none}
  body.yfp-framed{background:#d9dce3 !important;min-height:100vh}html[data-theme=dark] body.yfp-framed{background:#0d0f14 !important}
  #yfp-frame{display:flex;justify-content:center;padding:28px 12px 90px}
  .yfp-device{border-radius:34px;overflow:hidden;box-shadow:0 0 0 10px #15171d,0 30px 60px rgba(0,0,0,.35);background:#000}
  .yfp-device iframe{border:0;display:block;background:#fff}
  @media print{#yfp-bar{display:none}}`;
  function init(c) {
    cfg = c;
    if (!state.screen || !cfg.screens.some((s) => s.id === state.screen)) state.screen = cfg.screens[0].id;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    history.replaceState(null, '', url());
    draw(true);
  }
  window.YFProto = { init, ctx };
})();
