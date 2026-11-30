/* Design review gallery (research only, PF-0189). Static data; no network. */
(function () {
  'use strict';
  const SCREENS = [['home', 'All projects / Home'], ['workspace', 'Project workspace'], ['board', 'Workflow board & list'], ['item', 'Work item'], ['chat', 'AI agent chat'], ['agents', 'Agent execution center'], ['queue', 'Queue & parallel'], ['memory', 'Overview & memory'], ['services', 'Services & runtime'], ['verify', 'Testing & verification'], ['merge', 'Review & merge'], ['onboarding', 'Onboarding'], ['settings', 'Settings']];
  const C = {
    mix: { key: 'mix', letter: 'Mix', name: 'Control Room+', kind: 'The combined direction (owner-chosen base: B)', k: '#2456c7',
      pitch: 'Control Room’s look and agent visibility, Ledger’s simple sidebar, list + detail and ⌘K palette, and Companion’s next-step card, “only you can decide” cards and guided first run. Simple by default; the timeline and event log are one click away.',
      bullets: ['B: IBM Plex look, 3-instrument status bar, checkpoint trace, full Agents screen', 'A: labelled sidebar (collapses to rail), list + detail, ⌘K palette', 'C: next-best-action card, decision cards, work receipts, guided welcome', 'Theme follows the system; comfortable density by default'],
      light: (s) => `${s}-ar-light.png`, dark: (s) => `${s}-en-dark.png`, lightLbl: 'AR · light', darkLbl: 'EN · dark', hero: 'home-en-light.png',
      mobile: ['home-en-dark-mobile.png', 'workspace-ar-dark-mobile.png', 'item-en-light-mobile.png', 'drawer-needs-en-light-mobile.png', 'state-first-ar-light-mobile.png'],
      states: { first: 'state-first-en-dark.png', approval: 'state-approval-en-dark.png', conflict: 'state-conflict-ar-dark.png', failed: 'state-failed-en-light.png', interrupted: 'state-interrupted-en-dark.png', empty: 'state-empty-ar-light.png', working: 'state-working-en-light.png', services: 'state-services-ar-light.png', verified: 'state-verified-en-dark.png' },
      palette: { light: ['#f2f4f7', '#ffffff', '#12161d', '#5a6373', '#2456c7', '#8a5600', '#b4232b', '#006a80', '#17703e'], dark: ['#0b0d10', '#12151b', '#e6e9ef', '#8690a2', '#7aa7ff', '#f2b33d', '#ff7a7a', '#46cde8', '#56d68f'] },
      type: { latin: ['IBM Plex Sans', '"IBM Plex Sans", sans-serif'], arabic: ['Noto Naskh Arabic (titles) · IBM Plex Sans Arabic (UI)', '"Noto Naskh Arabic", serif'], mono: 'IBM Plex Mono' } },
    a: { key: 'a', letter: 'A', name: 'Ledger', kind: 'Minimal productivity workspace', k: '#0f766e',
      pitch: 'Calm, precise and keyboard-first. A sidebar, dense lists with hairlines, and a split view where the agent conversation lives inside the work item. One accent colour.',
      bullets: ['Sidebar + list + detail split view', '⌘K command palette for everything', 'Agent = an assignee; chat is the item’s activity thread', 'Inter + Vazirmatn, 6 px radius, near-black dark theme'],
      light: (s) => `${s}-en-light.png`, dark: (s) => `${s}-ar-dark.png`, lightLbl: 'EN · light', darkLbl: 'AR · dark', hero: 'workspace-en-light.png',
      mobile: ['home-en-light-mobile.png', 'workspace-ar-light-mobile.png', 'item-en-dark-mobile.png', 'chat-ar-dark-mobile.png'],
      states: { first: 'state-first-en-light.png', approval: 'state-approval-en-light.png', conflict: 'state-conflict-ar-light.png', failed: 'state-failed-en-dark.png', interrupted: 'state-interrupted-en-light.png', empty: 'state-empty-ar-dark.png', working: 'chat-en-light.png', services: 'services-en-light.png', verified: 'verify-en-light.png' },
      palette: { light: ['#ffffff', '#f4f5f7', '#16181d', '#636978', '#0f766e', '#9a5800', '#b42318', '#3a54b4', '#1f7a45'], dark: ['#0d0e10', '#111214', '#e9eaed', '#8d929c', '#2dd4bf', '#f2b35a', '#ff8a80', '#9db0ff', '#6bd69f'] },
      type: { latin: ['Inter', 'Inter, sans-serif'], arabic: ['Vazirmatn', 'Vazirmatn, sans-serif'], mono: 'JetBrains Mono' } },
    b: { key: 'b', letter: 'B', name: 'Control Room', kind: 'AI engineering command center', k: '#0891b2',
      pitch: 'An instrument panel for AI engineering. A live status bar, a station pipeline, an agents timeline like a tracing waterfall, a services health matrix and an event log. Dark-first, with a polished light “paper” theme.',
      bullets: ['Icon rail + live status bar of instruments', 'Agents and checkpoints on a time axis', 'Approvals tray: one place for everything waiting on you', 'IBM Plex Sans / Arabic / Mono, 4 px radius, density toggle'],
      light: (s) => `${s}-ar-light.png`, dark: (s) => `${s}-en-dark.png`, lightLbl: 'AR · light', darkLbl: 'EN · dark', hero: 'workspace-en-dark.png',
      mobile: ['home-en-dark-mobile.png', 'workspace-ar-dark-mobile.png', 'item-en-light-mobile.png', 'chat-ar-light-mobile.png'],
      states: { first: 'state-first-en-dark.png', approval: 'state-approval-en-dark.png', conflict: 'state-conflict-ar-dark.png', failed: 'state-failed-en-light.png', interrupted: 'state-interrupted-en-dark.png', empty: 'state-empty-ar-light.png', working: 'chat-en-dark.png', services: 'services-en-dark.png', verified: 'verify-en-dark.png' },
      palette: { light: ['#f4f5f7', '#ffffff', '#12161d', '#5d6676', '#2456c7', '#8a5600', '#b4232b', '#006a80', '#17703e'], dark: ['#0b0d10', '#11141a', '#e6e9ef', '#808a9c', '#7aa7ff', '#f2b33d', '#ff7a7a', '#46cde8', '#56d68f'] },
      type: { latin: ['IBM Plex Sans', '"IBM Plex Sans", sans-serif'], arabic: ['IBM Plex Sans Arabic', '"IBM Plex Sans Arabic", sans-serif'], mono: 'IBM Plex Mono' } },
    c: { key: 'c', letter: 'C', name: 'Companion', kind: 'Intelligent project workspace', k: '#c2562f',
      pitch: 'AI-native and guided. The project is a conversation: a thread of messages and actionable cards (next best action, decisions, verification, services, merges), with a context rail showing what the agent knows. Board and List are one click away.',
      bullets: ['Project rail · thread · context rail', 'Every capability appears as a card you can act on', '“Only you can approve this” made visible', 'Fraunces / Noto Naskh display + Readex Pro UI, warm paper'],
      light: (s) => `${s}-ar-light.png`, dark: (s) => `${s}-en-dark.png`, lightLbl: 'AR · light', darkLbl: 'EN · dark', hero: 'workspace-ar-light.png',
      mobile: ['home-ar-light-mobile.png', 'workspace-en-light-mobile.png', 'item-ar-dark-mobile.png', 'chat-en-dark-mobile.png'],
      states: { first: 'state-first-ar-light.png', approval: 'state-approval-en-light.png', conflict: 'state-conflict-en-dark.png', failed: 'state-failed-ar-light.png', interrupted: 'state-interrupted-en-light.png', empty: 'state-empty-ar-dark.png', working: 'chat-en-dark.png', services: 'services-ar-light.png', verified: 'verify-ar-light.png' },
      palette: { light: ['#fbf8f3', '#ffffff', '#1e1b18', '#675e55', '#a9461f', '#8a5600', '#b42318', '#1d6964', '#2c6636'], dark: ['#16131a', '#1f1b24', '#f2ece6', '#b7adbb', '#f08a5e', '#f2c46b', '#ff8f80', '#67c8c0', '#8fd39a'] },
      type: { latin: ['Fraunces (display) · Readex Pro (UI)', 'Fraunces, serif'], arabic: ['Noto Naskh Arabic (display) · Readex Pro (UI)', '"Noto Naskh Arabic", serif'], mono: 'JetBrains Mono' } }
  };
  const PAL_LBL = ['bg', 'surface', 'text', 'muted', 'accent', 'needs you', 'failed', 'working', 'done'];
  const STATES = [['first', 'First-time user'], ['empty', 'Empty project'], ['working', 'Agent working'], ['approval', 'Waiting for your approval'], ['failed', 'Failed execution'], ['interrupted', 'Interrupted session'], ['verified', 'Successful verification'], ['conflict', 'Merge conflict'], ['services', 'Running services']];
  const STATE_SCREEN = { first: 'home', empty: 'workspace', working: 'chat', approval: 'item', failed: 'verify', interrupted: 'agents', verified: 'verify', conflict: 'merge', services: 'services' };
  const shot = (c, f) => `screenshots/concept-${c.key}/${f}`;
  const proto = (c, q = '') => `concept-${c.key}/index.html${q ? '?' + q : ''}`;
  const $ = (s) => document.querySelector(s);
  const img = (src, alt) => `<img loading="lazy" src="${src}" alt="${alt}" data-zoom onerror="this.outerHTML='<div class=missing>Screenshot not available</div>'">`;

  // Concept cards
  $('#concept-cards').innerHTML = Object.values(C).map((c) => `<article class="ccard${c.key === 'mix' ? ' rec-card' : ''}" style="--k:${c.k}">
    <div class="shot">${img(shot(c, c.hero), `Concept ${c.letter} ${c.name}: project workspace`)}</div>
    <div class="body"><span class="tag"><i></i>${c.key === 'mix' ? 'Recommended · ' : 'Concept '}${c.letter} · ${c.kind}</span><h3>${c.name}</h3><p>${c.pitch}</p>
      <ul>${c.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>
      <div class="acts"><a class="btn pri" href="${proto(c, 'screen=workspace&lang=en&theme=light')}">Open prototype →</a><a class="btn" href="${proto(c, 'screen=workspace&lang=ar&theme=dark')}">عربي · dark</a><a class="btn" href="${proto(c, 'screen=home&state=first&lang=en&theme=light')}">First run</a></div></div></article>`).join('');

  // Screen comparison
  let theme = 'light';
  const sel = $('#cmp-screen');
  sel.innerHTML = SCREENS.map(([id, l]) => `<option value="${id}">${l}</option>`).join('');
  function drawCmp() {
    const s = sel.value;
    $('#cmp-note').textContent = theme === 'light' ? 'Light theme. Each concept was captured in a different language so both are represented: A in English; B, C and the Mix in Arabic.' : 'Dark theme. A in Arabic; B, C and the Mix in English.';
    $('#cmp').innerHTML = Object.values(C).map((c) => { const f = theme === 'light' ? c.light(s) : c.dark(s); const lbl = theme === 'light' ? c.lightLbl : c.darkLbl;
      return `<figure>${img(shot(c, f), `Concept ${c.letter}, ${s}, ${lbl}`)}<figcaption><span><b>${c.letter} · ${c.name}</b> <span style="color:var(--muted)">${lbl}</span></span><a href="${proto(c, `screen=${s}&lang=${lbl.startsWith('AR') ? 'ar' : 'en'}&theme=${theme}`)}">Open →</a></figcaption></figure>`; }).join('');
  }
  sel.addEventListener('change', drawCmp);
  document.querySelectorAll('[data-cmp-theme]').forEach((b) => b.addEventListener('click', () => { theme = b.dataset.cmpTheme; document.querySelectorAll('[data-cmp-theme]').forEach((x) => x.setAttribute('aria-pressed', x === b)); drawCmp(); }));
  drawCmp();

  // States
  const sp = $('#st-pick');
  sp.innerHTML = STATES.map(([id, l]) => `<option value="${id}">${l}</option>`).join('');
  function drawStates() {
    const st = sp.value;
    $('#st-cmp').innerHTML = Object.values(C).map((c) => { const f = c.states[st]; const m = /-(en|ar)-(light|dark)/.exec(f) || [];
      return `<figure>${img(shot(c, f), `Concept ${c.letter}, state ${st}`)}<figcaption><span><b>${c.letter} · ${c.name}</b> <span style="color:var(--muted)">${(m[1] || '').toUpperCase()} · ${m[2] || ''}</span></span><a href="${proto(c, `screen=${STATE_SCREEN[st]}&state=${st}&lang=${m[1] || 'en'}&theme=${m[2] || 'light'}`)}">Open →</a></figcaption></figure>`; }).join('');
  }
  sp.addEventListener('change', drawStates); drawStates();

  // Mobile
  $('#mob').innerHTML = Object.values(C).map((c) => `<div class="col"><h3>${c.letter} · ${c.name}</h3><div class="row">${c.mobile.map((f) => img(shot(c, f), `Concept ${c.letter} on a phone: ${f}`)).join('')}</div><a class="btn" href="${proto(c, 'screen=workspace&lang=en&theme=light&device=mobile')}">Open in phone frame →</a></div>`).join('');

  // Identity
  $('#ident').innerHTML = Object.values(C).map((c) => `<div class="icard"><h3>${c.letter} · ${c.name}</h3>
    ${['light', 'dark'].map((t) => `<div style="font-size:12.5px;color:var(--muted);margin:4px 0 6px">${t}</div><div class="sw-row" style="margin-bottom:22px">${c.palette[t].map((h, i) => `<span style="background:${h}" title="${PAL_LBL[i]} ${h}"><b>${i === 0 || i === 4 ? h : ''}</b></span>`).join('')}</div>`).join('')}
    <div class="spec"><small>Latin · ${c.type.latin[0]}</small><div class="big" style="font-family:${c.type.latin[1]}">Review the specification</div>
      <small>Arabic · ${c.type.arabic[0]}</small><div class="big ar" style="font-family:${c.type.arabic[1]}">راجع مواصفات المهمة</div>
      <small>Mono · ${c.type.mono}</small><div style="font-family:'${c.type.mono}',monospace;font-size:14px">PF-0241 · V-014 · php artisan test</div></div></div>`).join('');

  // Strengths / weaknesses / scores / recommendation are filled from window.REVIEW (review.js).
  const R = window.REVIEW;
  if (R) {
    $('#sw').innerHTML = Object.values(C).map((c) => { const r = R.concepts[c.key]; return `<div class="swc"><h3>${c.letter} · ${c.name}</h3><h4>Strengths</h4><ul>${r.plus.map((x) => `<li>${x}</li>`).join('')}</ul><h4>Weaknesses</h4><ul>${r.minus.map((x) => `<li>${x}</li>`).join('')}</ul><h4>Best for</h4><ul><li>${r.best}</li></ul></div>`; }).join('') +
      `<table class="scores" style="grid-column:1/-1"><thead><tr><th>Criterion (1–5)</th><th>Mix</th><th>A</th><th>B</th><th>C</th></tr></thead><tbody>${R.scores.map(([k, a, b, c2, x]) => { const m = Math.max(x, a, b, c2); return `<tr><td>${k}</td>${[x, a, b, c2].map((v) => `<td class="n ${v === m ? 'win' : ''}">${v}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`;
    $('#rec').innerHTML = R.rec;
  }

  // Zoom
  const dlg = $('#zoom');
  document.addEventListener('click', (e) => { const z = e.target.closest('[data-zoom]'); if (!z) return; dlg.querySelector('img').src = z.src; dlg.querySelector('img').alt = z.alt; dlg.querySelector('.cap').textContent = z.alt; dlg.showModal(); });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  // Theme
  const tt = $('[data-theme-toggle]');
  tt.addEventListener('click', () => { const d = document.documentElement; d.dataset.theme = d.dataset.theme === 'dark' ? 'light' : 'dark'; tt.textContent = d.dataset.theme === 'dark' ? '☀' : '☾'; });
})();
