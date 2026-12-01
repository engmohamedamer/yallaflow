/* YallaFlow console (v1.2.0): a local view of the Flow with one write, Create Work.
 * Data: GET /api/p/<project>/snapshot (yallaflow snapshot --json) and /work/<id>
 * (yallaflow work show --json). Stations, states and completion come from Core; this file
 * only renders them. Create Work posts to the server, which runs Core's own start/route/
 * intake add; every other action shows the exact CLI command instead.
 * Live: a streamed /api/events tells the page to re-read; differences animate. */
(function () {
  'use strict';
  const store = {
    get(k, d) { try { const v = localStorage.getItem('yfc.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('yfc.' + k, JSON.stringify(v)); } catch { /* unavailable */ } }
  };
  // PF-0149: the first request typed when the project was added (this browser only). It is
  // given to the agent with the understanding ask and forgotten once understanding is under way.
  const firstRequestKey = (id) => `first-request:${id}`;
  const firstRequest = () => { const text = store.get(firstRequestKey(pid), null); return typeof text === 'string' && text.trim() ? text.trim().slice(0, 300) : null; };
  let lang = store.get('lang', 'ar');
  let theme = store.get('theme', null);
  // PF-0191: the theme in use — the developer's choice, else the system's (light or dark).
  const themeNow = () => theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  // PF-0159: the developer's preferences on this machine (the server's preferences.json). The
  // browser's own storage is only a fast first paint; the saved preferences decide once read.
  let prefs = null;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // POSIX single-quoted argument for a command shown to copy (spaces, quotes, Unicode).
  const shq = (v) => (/^[A-Za-z0-9_./:@%+=,-]+$/.test(String(v)) ? String(v) : `'${String(v).replace(/'/g, `'\\''`)}'`);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Ticket links come from the tracker: only http(s) links are rendered.
  const httpLink = (value) => (/^https?:\/\//i.test(String(value ?? '')) ? String(value) : null);
  // IDs such as AC-002 inside Arabic text: isolate as LTR, never break at the hyphen.
  const iso = (s) => esc(s).replace(/\b([A-Z][A-Za-z]*)-(\d+)\b/g, '⁦$1‑$2⁩');
  const A = (ar, en) => (lang === 'ar' ? ar : en);

  // Small, escaped Markdown subset. Never interpret raw HTML or image embeds.
  const fileRefPath = (target) => { const p = target.replace(/^file:\/\//i, ''); try { return decodeURIComponent(p); } catch { return p; } };
  function richInline(value) {
    const pattern = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\(([^\s)]+)\)/g;
    let html = '', at = 0;
    for (const m of String(value).matchAll(pattern)) {
      html += esc(value.slice(at, m.index));
      if (m[1] !== undefined) html += `<code dir="auto">${esc(m[1])}</code>`;
      else if (m[2] !== undefined) html += `<strong>${esc(m[2])}</strong>`;
      else if (/^https?:\/\//i.test(m[4])) html += `<a href="${esc(m[4])}" target="_blank" rel="noopener noreferrer">${esc(m[3])}</a>`;
      // PF-0194: a link to a local file (an agent's "[name](/abs/path:12)") cannot open from the
      // page; it shows its label, with the full path on hover.
      else if (/^file:\/\//i.test(m[4]) || /^[A-Za-z]:[\\/]/.test(m[4]) || !/^[A-Za-z][A-Za-z0-9+.-]*:|^#/.test(m[4])) html += `<code class="fileref" dir="ltr" title="${esc(fileRefPath(m[4]))}">${esc(m[3])}</code>`;
      else html += esc(m[0]);
      at = m.index + m[0].length;
    }
    return html + esc(value.slice(at));
  }
  function richText(value) {
    const lines = String(value ?? '').replace(/\r\n?/g, '\n').split('\n');
    const out = [], paragraph = [];
    const flush = () => { if (paragraph.length) out.push(`<p dir="auto">${paragraph.splice(0).map(richInline).join('<br>')}</p>`); };
    const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s*```/.test(line)) {
        flush(); const code = [];
        while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
        out.push(`<pre dir="ltr"><code>${esc(code.join('\n'))}</code></pre>`); continue;
      }
      const heading = /^(#{1,6})\s+(.+)$/.exec(line);
      if (heading) { flush(); out.push(`<h${Math.min(heading[1].length + 2, 6)} dir="auto">${richInline(heading[2])}</h${Math.min(heading[1].length + 2, 6)}>`); continue; }
      if (line.includes('|') && i + 1 < lines.length && cells(lines[i + 1]).every((c) => /^:?-{3,}:?$/.test(c))) {
        flush(); const headers = cells(line); i++;
        const rows = [];
        while (i + 1 < lines.length && lines[i + 1].includes('|') && lines[i + 1].trim()) rows.push(cells(lines[++i]));
        out.push(`<div class="tablewrap"><table><thead><tr>${headers.map((c) => `<th dir="auto">${richInline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td dir="auto">${richInline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue;
      }
      const list = /^\s*(?:([-*+])|\d+[.)])\s+(.+)$/.exec(line);
      if (list) {
        flush(); const tag = list[1] ? 'ul' : 'ol', items = [list[2]];
        while (i + 1 < lines.length) {
          const next = /^\s*(?:([-*+])|\d+[.)])\s+(.+)$/.exec(lines[i + 1]);
          if (!next || Boolean(next[1]) !== Boolean(list[1])) break;
          items.push(next[2]); i++;
        }
        out.push(`<${tag}>${items.map((item) => `<li dir="auto">${richInline(item)}</li>`).join('')}</${tag}>`); continue;
      }
      if (/^>\s?/.test(line)) { flush(); out.push(`<blockquote dir="auto">${richInline(line.replace(/^>\s?/, ''))}</blockquote>`); continue; }
      if (!line.trim()) flush(); else paragraph.push(line);
    }
    flush(); return out.join('');
  }
  // PF-0194: the New Project wizard's first request ends with context for the agent under this
  // exact marker (src/newproject/project.js). The developer reads their own words; the notes
  // stay available, collapsed.
  const SETUP_NOTES_MARKER = 'Setup notes for the agent (from the New Project wizard):';
  function splitSetupNotes(raw) {
    const text = String(raw ?? '');
    const at = text.indexOf(SETUP_NOTES_MARKER);
    if (at < 0) return { mine: text, notes: '' };
    return { mine: text.slice(0, at).trim(), notes: text.slice(at + SETUP_NOTES_MARKER.length).trim() };
  }
  // PF-0194: the generic titles Codex gives its tools, in the reader's language. A title that
  // names something specific (a command, a file) keeps that part as it is.
  function toolTitle(title) {
    const t = String(title ?? '');
    if (A('ar', 'en') !== 'ar') return t;
    const exact = { 'Editing files': 'يعدّل ملفات', 'Edit files': 'تعديل ملفات', 'Run command': 'تشغيل أمر', 'Running command': 'يشغّل أمرًا', 'Read file': 'قراءة ملف', 'Read files': 'قراءة ملفات', 'Search': 'بحث', 'Searching': 'يبحث', 'Tool call': 'أداة', 'Fetch': 'جلب', 'Thinking': 'يفكّر' };
    if (exact[t]) return exact[t];
    const read = /^Read file '(.+)'$/.exec(t);
    if (read) return `يقرأ الملف ${read[1].split(/[\\/]/).pop()}`;
    const edit = /^(?:Edit|Editing|Write|Writing) '(.+)'$/.exec(t);
    if (edit) return `يعدّل ${edit[1].split(/[\\/]/).pop()}`;
    return t;
  }
  // PF-0194: titles YallaFlow itself writes in English read in the page's language. A getter,
  // so a language switch applies at once and each item keeps its identity.
  const KNOWN_TITLES = { 'Repository Baseline': { ar: 'فهم المشروع', en: 'Repository Baseline' } };
  function localizeTitles(list) {
    for (const it of Array.isArray(list) ? list : []) {
      const known = KNOWN_TITLES[it?.title];
      if (known) Object.defineProperty(it, 'title', { get: () => (lang === 'ar' ? known.ar : known.en), enumerable: true, configurable: true });
    }
  }
  const planStackLabel = (b) => (b?.stack === 'empty' ? A('مشروع فارغ (بدون كود)', 'Empty project (no code)') : b?.stackLabel ?? '');
  const overviewExpanded = new Set();
  function disclosure(key, summary, body, className = '') {
    return `<details class="disclosure ${className}" data-overview="${esc(key)}" ${overviewExpanded.has(key) ? 'open' : ''}><summary>${summary}<span class="more-label">${A('عرض المزيد', 'View more')}</span><span class="less-label">${A('عرض أقل', 'View less')}</span></summary>${body}</details>`;
  }

  // ---------- token: from the link printed by `yallaflow console` ----------
  let token = null;
  try { token = sessionStorage.getItem('yfc.token'); } catch { /* unavailable */ }
  const hashToken = /^#token=([0-9a-f]+)/.exec(location.hash);
  if (hashToken) {
    token = hashToken[1];
    try { sessionStorage.setItem('yfc.token', token); } catch { /* unavailable */ }
    history.replaceState(null, '', location.pathname + '#/map');
  }

  // ---------- stations ----------
  const ICON = {
    understand: '<path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z"/><path d="m20 20-4.2-4.2"/>',
    decide: '<path d="M12 3v4M5.6 7.6l2.8 2.8M3 14h4M17 14h4M15.6 10.4l2.8-2.8"/><path d="M8 21h8M12 17v4M9 17a3 3 0 1 1 6 0"/>',
    change: '<path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14"/>',
    verify: '<path d="M12 3 5 6v5c0 4.5 3 8.2 7 10 4-1.8 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
    remember: '<path d="M12 3 4 7l8 4 8-4-8-4Z"/><path d="m4 12 8 4 8-4"/><path d="m4 17 8 4 8-4"/>'
  };
  const ST = [
    { k: 'understand', hue: 'var(--s1)', name: { ar: 'افهم', en: 'Understand' }, gives: { ar: 'الفهم والأدلة', en: 'understanding & evidence' } },
    { k: 'decide', hue: 'var(--s2)', name: { ar: 'قرّر', en: 'Decide' }, gives: { ar: 'القرار والمواصفات', en: 'decision & spec' } },
    { k: 'change', hue: 'var(--s3)', name: { ar: 'نفّذ', en: 'Change' }, gives: { ar: 'التغيير', en: 'the change' } },
    { k: 'verify', hue: 'var(--s4)', name: { ar: 'تحقّق', en: 'Verify' }, gives: { ar: 'الدليل', en: 'the proof' } },
    { k: 'remember', hue: 'var(--s5)', name: { ar: 'تذكّر', en: 'Remember' }, gives: { ar: 'المعرفة', en: 'knowledge' } }
  ];
  const stIndex = (key) => ST.findIndex((s) => s.k === key);
  // PF-0191 (stage 7): one name for #/team everywhere (sidebar, sheet, palette, page title):
  // it is named after what it shows, so "Worktrees" while agents are off in this console.
  // PF-0198: one name whether agents are on or off — the page also holds the worktrees and the agent setup.
  const teamLabel = () => A('مركز الوكلاء', 'Agent Control Center');
  const L = (o) => (o == null ? '' : typeof o === 'string' ? o : o[lang] ?? o.en);
  const stName = (i) => (i >= 5 ? A('تم', 'Done') : i < 0 ? A('جديد', 'New') : L(ST[i].name));
  const stHue = (i) => (i >= 5 ? 'var(--palm)' : i < 0 ? 'var(--ink-2)' : ST[i].hue);
  const STATE = {
    new: { ar: 'جديد', en: 'new' }, active: { ar: 'يعمل', en: 'working' }, you: { ar: 'بانتظارك', en: 'waiting for you' },
    fail: { ar: 'به مشكلة', en: 'failing' }, paused: { ar: 'دور الوكيل', en: "agent's turn" }, done: { ar: 'تم', en: 'done' },
    todo: { ar: 'لم يبدأ', en: 'not yet' }, na: { ar: 'غير مطلوبة هنا', en: 'not needed here' },
    held: { ar: 'متوقفة مؤقتًا', en: 'on hold' }, closed: { ar: 'مغلقة دون تسليم', en: 'closed, not delivered' }
  };
  const TYPE = { feature: { ar: 'ميزة', en: 'feature' }, bug: { ar: 'مشكلة', en: 'bug' }, investigation: { ar: 'بحث', en: 'investigation' }, change: { ar: 'تعديل', en: 'change' }, refactor: { ar: 'إعادة هيكلة', en: 'refactor' }, release: { ar: 'إصدار', en: 'release' } };
  const chip = (s) => `<span class="chip ${s === 'na' ? 'todo' : s === 'paused' ? 'idle' : s}">${s === 'na' ? '' : '<i></i>'}${L(STATE[s] ?? { ar: esc(s), en: esc(s) })}</span>`;
  const fwd = () => (lang === 'ar' ? '←' : '→');
  const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  const ago = (iso8601) => {
    if (!iso8601) return '';
    const m = Math.max(0, Math.round((Date.now() - Date.parse(iso8601)) / 60000));
    if (lang === 'en') return m < 1 ? 'now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`;
    if (m < 1) return 'الآن';
    if (m < 60) return `قبل ${m} د`;
    if (m < 1440) return `قبل ${Math.round(m / 60)} س`;
    const d = Math.round(m / 1440);
    return d === 1 ? 'قبل يوم' : d === 2 ? 'قبل يومين' : `قبل ${d} أيام`;
  };
  const minutesSince = (iso8601) => (iso8601 ? (Date.now() - Date.parse(iso8601)) / 60000 : 0);
  // Only work waiting on a person or failing is flagged as waiting long; idle work is not a problem.
  const isOld = (it) => ['you', 'fail'].includes(it.state) && minutesSince(it.lastActivityAt) >= 180;
  const formula = () => A('كل محطة = 20%. تُحسب المحطة الحالية بخطواتها المكتملة، والخطوة الجارية بنصفها.', 'Each station = 20%. The current station counts its finished steps, plus half of the one in progress.');
  const ring = (p, size = 120, stroke = 12) => { const r = (size - stroke) / 2, c = 2 * Math.PI * r; return `<div class="ring" style="width:${size}px;height:${size}px" title="${esc(formula())}" role="img" aria-label="${p}%"><svg width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="ringg" x1="0" x2="1"><stop offset="0" stop-color="#3d8bfd"/><stop offset=".5" stop-color="#0fae9d"/><stop offset="1" stop-color="#1d9a5a"/></linearGradient></defs><circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/><circle class="fill" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}"/></svg><span class="num" style="font-size:${size / 4.2}px">${p}%</span></div>`; };

  // ---------- data ----------
  let projects = [];
  let unavailable = [];
  let readOnly = true; // until the server says creation is allowed
  // PF-0161: `readOnly` is what the current view may do: the whole console started read-only,
  // or the open project is monitored only. The server enforces both; the page only follows.
  let consoleReadOnly = true;
  let modeAsk = null; // the switch being confirmed: 'manage' | 'monitor'
  let modeBusy = false;
  let modeError = null;
  const projectMode = (id = pid) => (projects.find((p) => p.id === id)?.mode === 'monitor' ? 'monitor' : 'manage');
  const monitorProject = () => !consoleReadOnly && projectMode() === 'monitor';
  const viewReadOnly = (view) => consoleReadOnly || (monitorProject() && !['projects', 'new'].includes(view));
  let pid = store.get('project', null);
  let snap = null;
  let detail = null; // work show of the open item
  let error = null;

  // PF-0148: no answer at all (the browser's "Failed to fetch") means the console process is
  // not reachable. It is said in plain words; with no status it is still the offline case.
  async function reach(send) {
    try { return await send(); } catch (cause) {
      throw Object.assign(new Error(A('الكونسول غير متاح: لم يصل أي رد. تأكد أن yallaflow console ما زال يعمل في نافذة الأوامر، ثم أعد تحميل الصفحة.', 'The console is not reachable: no answer arrived. Check that yallaflow console is still running in its terminal, then reload this page.')), { code: 'OFFLINE', cause });
    }
  }
  async function api(pathname, as = 'json') {
    const response = await reach(() => fetch(pathname, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' }));
    if (!response.ok) {
      let body = null;
      try { body = await response.json(); } catch { /* not json */ }
      const failure = new Error(body?.error?.message ?? `HTTP ${response.status}`);
      failure.messageAr = body?.error?.messageAr ?? null;
      failure.status = response.status;
      failure.code = body?.error?.code ?? null;
      failure.command = body?.error?.command;
      throw failure;
    }
    return as === 'blob' ? response.blob() : as === 'text' ? response.text() : response.json();
  }

  async function load() {
    try {
      if (!projects.length) {
        const listed = await api('/api/projects');
        projects = listed.projects;
        unavailable = listed.unavailable ?? [];
        consoleReadOnly = listed.readOnly !== false;
        readOnly = viewReadOnly(route().v);
        agentsOn = Boolean(listed.agents?.enabled);
        agentsCanEnable = Boolean(listed.agents?.canEnable);
        agentsClaudeAvailable = Boolean(listed.agents?.claudeAvailable);
        if (!projects.some((p) => p.id === pid)) pid = projects[0]?.id ?? null;
      }
      // No project yet: the console opens on the Projects page, whose welcome panel asks what
      // the developer wants to do (PF-0162).
      if (!projects.length) {
        error = null;
        snap = { project: { name: '' }, items: [], invalid: [], counts: { new: 0, active: 0, you: 0, fail: 0, paused: 0, done: 0, held: 0, closed: 0 } };
        detail = null;
        return snap;
      }
      const next = await api(`/api/p/${pid}/snapshot`);
      localizeTitles(next.items);
      const r = route();
      const nextDetail = r.v === 'item' ? await api(`/api/p/${pid}/work/${encodeURIComponent(r.id)}`).catch((e) => { if (e.status === 404 || e.status === 500) return null; throw e; }) : null;
      error = null;
      const previous = snap;
      snap = next;
      detail = nextDetail;
      return previous;
    } catch (e) {
      error = e;
      return snap;
    }
  }

  // ---------- views ----------
  const route = () => { const h = location.hash.replace(/^#\/?/, '').split('/'); return { v: h[0] || 'map', id: h[1] ? decodeURIComponent(h[1]) : null }; };
  // PF-0132: one Project destination with three tabs, and Agents inside Projects. Every old
  // route and in-page anchor still lands: #/agents on the Projects inbox, #/setup on Run, and
  // the Setup sections on the matching tab and section.
  const PROJECT_TABS = ['overview', 'run', 'settings'];
  const OLD_ROUTE = { agents: '#/projects/inbox', 'setup-run': '#/run', 'setup-agents': '#/settings/agents', 'setup-config': '#/settings/services', 'setup-plan': '#/settings/services', 'setup-stack': '#/settings/services' };
  function canonicalHash(r = route()) {
    if (r.v === 'setup') return r.id === 'agents' ? '#/settings/agents' : r.id === 'services' ? '#/settings/services' : '#/run';
    return OLD_ROUTE[r.v] ?? null;
  }
  function normalizeRoute() {
    const to = canonicalHash();
    if (to) history.replaceState(null, '', location.pathname + location.search + to);
  }
  // A deep link to a section (#/settings/team, #/projects/inbox) scrolls to it once the page is drawn.
  const SECTION_ID = { agents: 'setup-agents', team: 'set-team', services: 'set-services', project: 'set-project', inbox: 'inbox', appearance: 'set-appearance', machine: 'set-machine' };
  function landOnSection() {
    const r = route();
    const id = ['settings', 'projects'].includes(r.v) ? SECTION_ID[r.id] : null;
    const el = id ? document.getElementById(id) : null;
    if (el) el.scrollIntoView({ block: 'start', behavior: 'auto' });
  }
  const items = () => (snap?.items ?? []);
  const byId = (id) => items().find((it) => it.id === id);
  // The floating agent chat follows the page (PF-0067): a work item page is that item's chat;
  // the other project pages share one project chat, which is not tied to a work item.
  const PROJECT_CHAT_VIEWS = ['overview', 'run', 'settings', 'map', 'lines', 'setup', 'team', 'insights', 'verify', 'tickets'];
  const PROJECT_CHAT = Object.freeze({ id: null, project: true });
  function chatCtx(r = route()) {
    if (!snap) return null;
    if (r.v === 'item') return byId(r.id) ?? null;
    return PROJECT_CHAT_VIEWS.includes(r.v) ? PROJECT_CHAT : null;
  }
  const curIndex = (it) => (it.state === 'done' ? 5 : it.state === 'new' ? -1 : stIndex(it.currentStation));

  // PF-0191 (Control Room+): the shell — a labelled sidebar that folds to an icon rail, a slim
  // status bar with three instruments, phone bottom tabs, and the Ctrl/⌘K palette (drawn outside
  // #app, below). Every destination is an existing route or panel; nothing here adds a view.
  const SVG = {
    home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
    bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 20h4',
    workspace: 'M3 4h18v6H3zM3 14h8v6H3zM15 14h6v6h-6z',
    board: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
    overview: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7',
    run: 'M4 5h16v14H4zM8 10l3 2-3 2M13 14h3',
    agents: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
    insights: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    settings: 'M12 9a3 3 0 100 6 3 3 0 000-6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2L10 4 7 5l.3 2L6 8.2 4 8 3 11l2 1-2 1 1 3 2-.2 1.2 1.2L7 20l3 1 1-2h2l1 2 3-1-.3-2 1.3-1.3 2 .3 1-3z',
    add: 'M4 4h16v16H4zM12 8v8M8 12h8', plus: 'M12 5v14M5 12h14', side: 'M3 4h18v16H3zM9 4v16',
    search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', menu: 'M4 7h16M4 12h16M4 17h16', item: 'M6 3h9l4 4v14H6zM14 3v5h5',
    lang: 'M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M11 5c0 4-3 7-7 9M13 21l4-10 4 10M14.5 17h5', theme: 'M12 3a9 9 0 100 18 7 7 0 010-18z',
    density: 'M4 6h16M4 10h16M4 14h16M4 18h16', x: 'M6 6l12 12M18 6L6 18',
    lock: 'M6 11h12v9H6zM9 11V8a3 3 0 016 0v3', compass: 'M12 3a9 9 0 100 18 9 9 0 000-18zM15.5 8.5l-2 5-5 2 2-5z', timeline: 'M3 6h9M7 12h12M5 18h8',
    chat: 'M5 4h14a2 2 0 012 2v10a2 2 0 01-2 2H9l-6 4V6a2 2 0 012-2zM7 9h10M7 13h6',
    verify: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5',
    tickets: 'M4 6h16v3.5a2.5 2.5 0 000 5V18H4v-3.5a2.5 2.5 0 000-5zM14 6v12'
  };
  const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${SVG[n] ?? ''}"/></svg>`;
  let sideRail = store.get('sideRail', false) === true; // the sidebar folded to icons (this browser)
  let density = store.get('density', 'comfortable') === 'compact' ? 'compact' : 'comfortable';
  let sheetOpen = false; // the phone "More" sheet
  // Agent lanes working right now in the open project (from the execution view already loaded).
  const runningLanes = () => (agentsOn && execView ? lanesOf(pid).filter((lane) => ['working', 'starting'].includes(laneStatus(lane)?.key)).length : 0);
  // The latest verification run recorded on any work item of the open project.
  const lastCheck = () => items().map((it) => (it.latestVerification ? { it, v: it.latestVerification } : null)).filter((x) => x && x.v.at).sort((a, b) => String(b.v.at).localeCompare(String(a.v.at)))[0] ?? null;
  // Sidebar badge: [tone, glyph, text, words for screen readers]; the glyph and text are never colour alone.
  const navBadge = (b) => (b ? `<span class="nb ${b[0] ? `t-${b[0]}` : ''}" aria-hidden="true">${b[1] ? `<span class="g">${b[1]}</span>` : ''}${esc(b[2])}</span><span class="sr-only">, ${esc(b[3])}</span>` : '');
  function navLink(href, icon, label, on, badge = null) {
    return `<li><a class="nv" href="${href}" ${on ? 'aria-current="page"' : ''} data-railtip="${esc(label)}">${ic(icon)}<span class="nv-l">${label}</span>${navBadge(badge)}${badge && badge[0] ? `<span class="rdot t-${badge[0]}" aria-hidden="true"></span>` : ''}</a></li>`;
  }

  function topbar(r) {
    const logo = '<svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"' + (lang === 'ar' ? '' : ' transform="matrix(-1 0 0 1 64 0)"') + '><path d="M28.5 15.5 12.5 32 28.5 48.5" stroke="#0fae9d"/><path d="M50.5 15.5 34.5 32 50.5 48.5" stroke="#5961e8"/></g></svg>';
    // PF-0127: one project switcher — the current project with its readiness, a menu of every
    // project, and the project actions together (no separate small "All projects" link).
    const current = projects.find((p) => p.id === pid);
    const level = readiness?.pid === pid ? readiness.data?.level : null;
    const levelText = { ready: A('جاهز', 'Ready'), incomplete: A('بحاجة إلى إعداد', 'Needs setup'), attention: A('بحاجة إلى انتباه', 'Needs attention') };
    const dot = level ? `<span class="projdot ${level}" aria-hidden="true"></span>` : '';
    const folderTail = (root) => String(root ?? '').split(/[\\/]/).filter(Boolean).slice(-2).join('/');
    // PF-0196: one project menu, drawn twice: the sidebar's project card (tablets and wider) and the
    // status bar's picker (phones, where the sidebar is hidden). CSS shows exactly one of them.
    const projName = snap?.project?.name ?? current?.name ?? '';
    const projLabel = `${A('المشروع', 'Project')}: ${esc(current?.name ?? '')}${level ? ` — ${esc(levelText[level])}` : ''}`;
    const projPanel = `<div class="projmenu-panel" role="menu"><div class="projmenu-h tiny muted">${A('المشاريع', 'Projects')}</div>
        ${projects.map((p) => `<a role="menuitem" href="#/map" data-open-project="${esc(p.id)}" class="projmenu-item" ${p.id === pid ? 'aria-current="true"' : ''}><span class="projmenu-check" aria-hidden="true">${p.id === pid ? '✓' : ''}</span><span class="grow"><b>${esc(p.name)}</b><span class="tiny muted ltr projmenu-path">${esc(folderTail(p.root))}</span></span></a>`).join('')}
        <div class="projmenu-sep" role="separator"></div>
        ${consoleReadOnly ? '' : `<button type="button" role="menuitem" class="projmenu-item" data-folder-open="existing"><span class="projmenu-check" aria-hidden="true">＋</span>${A('أضف مشروعًا موجودًا', 'Add an existing project')}</button><a role="menuitem" class="projmenu-item" href="#/new"><span class="projmenu-check" aria-hidden="true">✦</span>${A('مشروع جديد', 'New project')}</a>`}
        <a role="menuitem" class="projmenu-item" href="#/projects"><span class="projmenu-check" aria-hidden="true">▤</span>${agentsOn ? A('كل المشاريع والوكلاء', 'All projects & agents') : A('كل المشاريع', 'All projects')}</a></div>`;
    const picker = !projects.length ? '' : `<details class="projmenu" data-popmenu><summary aria-haspopup="menu" aria-label="${projLabel}" title="${esc(current?.root ?? '')}">${dot}<span class="projmenu-name">${esc(projName)}</span><span class="projmenu-chev" aria-hidden="true">▾</span></summary>
      ${projPanel}</details>`;
    const count = snap ? needs().length : 0;
    const running = runningLanes();
    const check = snap ? lastCheck() : null;
    const open = snap ? openCount() : 0;
    const failing = snap?.counts?.fail ?? 0;
    const has = projects.length > 0;
    // PF-0196: the sidebar, by how often it is used — the project card (switch project, add or start
    // one), then Needs you and the daily places (Work: board and list in one place, Agents,
    // Verification, Run), then what describes the project (Project understanding, Insights), and
    // Settings and All projects at the foot. Without a project: Home, Needs you, add or start one.
    const needsBtn = `<li><button type="button" class="nv nv-you ${count ? 'has' : ''}" data-bell aria-haspopup="dialog" aria-expanded="${bellOpen}" data-railtip="${esc(A('بانتظارك', 'Pending actions'))}">${ic('bell')}<span class="nv-l">${A('بانتظارك', 'Pending actions')}</span>${navBadge(count ? ['you', '◆', count, A(`${count} بانتظار قرارك`, `${count} waiting for you`)] : null)}${count ? '<span class="rdot t-you" aria-hidden="true"></span>' : ''}</button></li>`;
    const g0 = has ? projectGit() : null;
    const projSub = [snap ? `<span class="sp-n">${A(`${open} مفتوحة`, `${open} open`)}</span>` : '', g0?.branch ? `<span class="sp-br" dir="ltr" title="${esc(g0.branch)}">${esc(g0.branch)}</span>` : ''].filter(Boolean).join('<span aria-hidden="true">·</span>');
    const initial = esc((Array.from(String(projName).trim())[0] ?? '·').toUpperCase());
    const sideProj = !has ? '' : `<div class="side-proj"><details class="projmenu" data-popmenu><summary aria-haspopup="menu" aria-label="${projLabel}" title="${esc(current?.root ?? '')}" data-railtip="${esc(projName)}"><span class="sp-av" aria-hidden="true">${initial}${level ? `<span class="projdot ${level}"></span>` : ''}</span><span class="sp-t"><span class="projmenu-name" dir="auto">${esc(projName)}</span>${projSub ? `<span class="sp-sub">${projSub}</span>` : ''}</span><span class="projmenu-chev" aria-hidden="true">▾</span></summary>
      ${projPanel}</details></div>`;
    const care = careCount(projectOverview?.pid === pid ? projectOverview.data?.memory : null);
    const setupLeft = !readOnly && setupInfo?.pid === pid && !setupInfo.error && setupPending(setupInfo.record);
    const rtSvc = runtime?.pid === pid ? runtime.data?.services ?? [] : [];
    const rtFailed = rtSvc.filter((sv) => sv.state === 'failed').length;
    const runBadge = rtFailed ? ['fail', '✕', rtFailed, A(`${rtFailed} خدمة فشلت`, `${rtFailed} failed`)] : null;
    const workBadge = failing ? ['fail', '✕', failing, A(`${failing} فشل آخر تحقق لها`, `${failing} with a failed check`)] : open ? ['', '', open, A(`${open} مفتوحة`, `${open} open`)] : null;
    // PF-0198 (direction B): three core places, then the supporting ones; nothing listed twice.
    const navMain = !has ? `<div class="nv-g"><ul>${navLink('#/projects', 'home', A('الرئيسية', 'Home'), r.v === 'projects' || r.v === 'agents')}${needsBtn}</ul></div>` : `<div class="nv-g nv-core"><ul>
        ${navLink('#/map', 'workspace', A('مساحة العمل', 'Workspace'), ['map', 'lines', 'item'].includes(r.v), workBadge)}
        ${navLink('#/team', 'agents', teamLabel(), r.v === 'team', running ? ['work', '●', running, A(`${running} يعملون`, `${running} running`)] : null)}
        ${navLink('#/run', 'run', A('التشغيل والخدمات', 'Runtime & services'), ['run', 'setup'].includes(r.v), runBadge)}</ul></div>
      <div class="nv-g"><div class="nv-h"><span class="nv-l">${A('صفحات مساندة', 'Supporting')}</span></div><ul>${needsBtn}
        ${navLink('#/tickets', 'tickets', A('التذاكر المعتمدة', 'Approved tickets'), r.v === 'tickets', ticketsBadge())}
        ${navLink('#/verify', 'verify', A('التحقق', 'Verification'), r.v === 'verify', check && !check.v.success ? ['fail', '✕', 1, A('آخر تحقق فشل', 'the latest check failed')] : null)}
        ${navLink('#/overview', 'overview', A('معرفة المشروع', 'Project knowledge'), r.v === 'overview', care ? ['you', '◆', care, A(`${care} تحتاج مراجعة`, `${care} need care`)] : null)}
        ${navLink('#/insights', 'insights', A('التحليلات', 'Analytics'), r.v === 'insights')}
        ${navLink('#/settings', 'settings', A('الإعدادات', 'Settings'), r.v === 'settings', setupLeft ? ['you', '!', '!', A('إعداد أول مرة لم يكتمل بعد', 'First-time setup is not finished')] : null)}</ul></div>`;
    const foot = has
      ? navLink('#/projects', 'home', A('كل المشاريع', 'All projects'), r.v === 'projects' || r.v === 'agents')
      : consoleReadOnly ? '' : `<li><button type="button" class="nv" data-folder-open="existing" data-railtip="${esc(A('أضف مشروعًا موجودًا', 'Add an existing project'))}">${ic('add')}<span class="nv-l">${A('أضف مشروعًا موجودًا', 'Add an existing project')}</span></button></li>${navLink('#/new', 'plus', A('مشروع جديد', 'New project'), r.v === 'new')}`;
    const side = `<nav class="side ${sideRail ? 'is-rail' : ''}" aria-label="${A('التنقل الرئيسي', 'Main navigation')}">
      <div class="side-top"><a class="brand" href="#/projects" aria-label="YallaFlow — ${A('كل المشاريع', 'All projects')}">${logo}<span class="brand-t">YallaFlow</span></a>
        <button type="button" class="ibtn side-tg" data-side-toggle aria-pressed="${sideRail}" aria-label="${sideRail ? A('توسيع الشريط الجانبي', 'Expand the sidebar') : A('طيّ الشريط الجانبي إلى أيقونات', 'Collapse the sidebar to icons')}" title="${sideRail ? A('توسيع', 'Expand') : A('طيّ', 'Collapse')} ( [ )">${ic('side')}</button></div>
      ${sideProj}<div class="side-scroll">${navMain}</div>
      <div class="side-foot"><ul>${foot}</ul></div></nav>`;
    // Status bar: the project, three instruments, then search, Create work, Live and the user menu.
    const inst = (cls, attrs, label, value, short, tip) => `<${attrs.startsWith('href') ? 'a' : 'button type="button"'} class="inst ${cls}" ${attrs} title="${esc(tip)}"><span class="i-l">${label}</span><span class="iv">${value}</span><span class="iv-m" aria-hidden="true">${short}</span></${attrs.startsWith('href') ? 'a' : 'button'}>`;
    const instruments = !has ? '' : `<div class="instruments" role="group" aria-label="${A('الحالة المباشرة', 'Live status')}">
      ${inst(count ? 't-you' : '', `data-bell aria-haspopup="dialog" aria-expanded="${bellOpen}"`, A('بانتظارك', 'Needs you'), count ? `<span class="g" aria-hidden="true">◆</span><span data-needs-count>${count}</span> ${A('قرارات', count === 1 ? 'decision' : 'decisions')}` : `<span class="g" aria-hidden="true">✓</span>${A('لا شيء', 'Nothing')}`, count ? `◆ ${count} ${A('قرارات', count === 1 ? 'decision' : 'decisions')}` : `✓ ${A('لا شيء', 'Nothing')}`, A('قرارات لا يتخذها غيرك: مراجعات وأسئلة وأذونات. يفتح القائمة.', 'Decisions only you can make: reviews, questions, permissions. Opens the list.'))}
      ${agentsOn ? inst(running ? 't-work' : '', 'href="#/team"', A('وكلاء يعملون', 'Agents running'), running ? `<span class="g" aria-hidden="true">●</span>${A(`${running} الآن`, `${running} now`)}` : A('لا أحد', 'None'), running ? `● ${A(`${running} يعملون`, `${running} running`)}` : A('لا وكلاء يعملون', 'No agents running'), A('جلسات الوكلاء التي تعمل الآن في هذا المشروع. يفتح الوكلاء ونسخ العمل.', 'Agent sessions working now in this project. Opens Agents & worktrees.')) : inst('', 'href="#/settings/agents"', A('وكلاء يعملون', 'Agents running'), A('الوكلاء متوقفون', 'Agents off'), A('الوكلاء متوقفون', 'Agents off'), A('مساحة الوكيل متوقفة. يفتح إعدادات الوكلاء.', 'The Agent Workspace is off. Opens the agent settings.'))}
      ${check ? inst(check.v.success ? 't-ok' : 't-fail', 'href="#/verify"', A('آخر تحقق', 'Last check'), `<span class="g" aria-hidden="true">${check.v.success ? '✓' : '✕'}</span><bdi class="ltr">${esc(check.v.id)}</bdi> ${check.v.success ? A('نجح', 'passed') : A('فشل', 'failed')}`, `${check.v.success ? '✓' : '✕'} <bdi class="ltr">${esc(check.v.id)}</bdi> ${check.v.success ? A('نجح', 'passed') : A('فشل', 'failed')}`, `${check.it.id} · ${ago(check.v.at)}`) : ''}</div>`;
    const userMenu = `<details class="usermenu" data-popmenu><summary aria-haspopup="menu" aria-label="${A('اللغة والمظهر', 'Language and appearance')}" title="${A('اللغة والمظهر', 'Language and appearance')}">${ic('menu')}</summary>
      <div class="usermenu-panel" role="menu">
        <button type="button" role="menuitem" class="projmenu-item" data-lang>${ic('lang')}<span class="grow">${lang === 'ar' ? 'English' : 'العربية'}</span></button>
        <button type="button" role="menuitem" class="projmenu-item" data-theme-toggle>${ic('theme')}<span class="grow">${themeNow() === 'dark' ? A('المظهر الفاتح', 'Light theme') : A('المظهر الداكن', 'Dark theme')}</span></button>
        <button type="button" role="menuitemcheckbox" class="projmenu-item" data-theme-system aria-checked="${!theme}"><span class="projmenu-check" aria-hidden="true">${theme ? '' : '✓'}</span><span class="grow">${A('اتباع مظهر الجهاز', 'Follow the system theme')}</span></button>
        <button type="button" role="menuitemcheckbox" class="projmenu-item" data-density-toggle aria-checked="${density === 'compact'}"><span class="projmenu-check" aria-hidden="true">${density === 'compact' ? '✓' : ''}</span><span class="grow">${A('كثافة مضغوطة', 'Compact density')}</span></button>
        <div class="projmenu-sep" role="separator"></div>
        <button type="button" role="menuitem" class="projmenu-item" data-palette-open>${ic('search')}<span class="grow">${A('ابحث أو انتقل إلى', 'Search or jump to')}</span><kbd>Ctrl K</kbd></button></div></details>`;
    const bar = `<header class="top"><div class="projpick">${picker}</div>${teamIndicator()}${instruments}
      <span class="grow"></span><button type="button" class="searchbtn" data-palette-open aria-haspopup="dialog" aria-label="${A('ابحث أو انتقل إلى (Ctrl K)', 'Search or jump to (Ctrl K)')}">${ic('search')}<span class="sb-t">${A('ابحث أو انتقل إلى…', 'Search or jump to…')}</span><kbd>Ctrl K</kbd></button>${!readOnly && projects.length ? `<button class="btn sm go create" data-create aria-label="${A('مهمة جديدة', 'Create work')}" ${createBlockedReason() ? `disabled title="${esc(createBlockedReason())}"` : ''}>＋<span class="lbl"> ${A('مهمة جديدة', 'Create work')}</span></button>` : ''}<span class="chip ${offline() ? 'fail' : 'active'}"><i></i>${offline() ? A('لا يوجد اتصال', 'offline') : A('مباشر', 'Live')}</span>
      ${userMenu}${bellOpen ? notesPanel() : ''}</header>`;
    // Phones: five bottom tabs; "More" opens every other destination plus language and theme.
    // PF-0198: phones — the three core places, Pending actions and More (everything else).
    const tab = ([href, icon, label, on]) => `<a class="mtab" href="${href}" ${on ? 'aria-current="page"' : ''}>${ic(icon)}<span>${label}</span></a>`;
    const tabs = `<nav class="btabs" aria-label="${A('التنقل', 'Navigation')}">${has ? tab(['#/map', 'workspace', A('مساحة العمل', 'Workspace'), ['lines', 'item', 'map'].includes(r.v)]) + tab(['#/team', 'agents', A('الوكلاء', 'Agents'), r.v === 'team']) + tab(['#/run', 'run', A('التشغيل', 'Runtime'), ['run', 'setup'].includes(r.v)]) : tab(['#/projects', 'home', A('الرئيسية', 'Home'), r.v === 'projects'])}<button type="button" class="mtab ${count ? 'has-you' : ''}" data-bell aria-haspopup="dialog" aria-expanded="${bellOpen}">${ic('bell')}<span>${A('بانتظارك', 'Pending')}${count ? ` <b>${count}</b>` : ''}</span></button><button type="button" class="mtab" data-sheet-toggle aria-haspopup="dialog" aria-expanded="${sheetOpen}">${ic('menu')}<span>${A('المزيد', 'More')}</span></button></nav>`;
    const sheetLink = (href, icon, label) => `<a class="sheet-btn" href="${href}">${ic(icon)}<span>${label}</span></a>`;
    const sheet = !sheetOpen ? '' : `<div class="sheet" role="dialog" aria-modal="false" aria-label="${A('كل الوجهات', 'All destinations')}"><div class="sheet-h"><b>${A('انتقل إلى', 'Go to')}</b><button type="button" class="ibtn" data-sheet-toggle aria-label="${A('إغلاق', 'Close')}">${ic('x')}</button></div>
      <div class="sheet-grid">${sheetLink('#/projects', 'home', A('كل المشاريع', 'All projects'))}${has ? sheetLink('#/verify', 'verify', A('التحقق', 'Verification')) + sheetLink('#/tickets', 'tickets', A('التذاكر المعتمدة', 'Approved tickets')) + sheetLink('#/overview', 'overview', A('معرفة المشروع', 'Project knowledge')) + sheetLink('#/insights', 'insights', A('التحليلات', 'Analytics')) + sheetLink('#/settings', 'settings', A('الإعدادات', 'Settings')) + sheetLink('#/lines', 'menu', A('كل المهام', 'All work')) : ''}${consoleReadOnly ? '' : sheetLink('#/new', 'plus', A('مشروع جديد', 'New project'))}</div>
      <div class="sheet-row"><button type="button" class="btn sm" data-lang>${lang === 'ar' ? 'English' : 'العربية'}</button><button type="button" class="btn sm" data-theme-toggle>${themeNow() === 'dark' ? A('المظهر الفاتح', 'Light theme') : A('المظهر الداكن', 'Dark theme')}</button>${consoleReadOnly ? '' : `<button type="button" class="btn sm" data-folder-open="existing">${A('أضف مشروعًا موجودًا', 'Add an existing project')}</button>`}</div></div>`;
    return side + bar + tabs + sheet;
  }

  // PF-0191: counts announced politely to screen readers (one region outside #app, so a redraw
  // never recreates it). The first paint sets the baseline without speaking.
  let shellCounts = null;
  function announceCounts() {
    const n = snap ? needs().length : 0, run = runningLanes();
    const next = `${n}/${run}`;
    if (shellCounts !== null && next !== shellCounts && snap) {
      const live = liveRegion();
      live.textContent = '';
      setTimeout(() => { live.textContent = `${A('بانتظارك', 'Needs you')}: ${n}. ${agentsOn ? `${A('وكلاء يعملون', 'Agents running')}: ${run}.` : ''}`; }, 30);
    }
    shellCounts = next;
  }
  function liveRegion() {
    let el = document.getElementById('yf-live');
    if (!el) { el = document.createElement('div'); el.id = 'yf-live'; el.className = 'sr-only'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    return el;
  }

  // ---------- PF-0191: the Ctrl/⌘K palette — screens, projects, work items and actions ----------
  // A dialog drawn outside #app (render() never touches it). Keyboard: ↑/↓ move, Enter opens,
  // Esc closes; Tab stays inside; focus returns to whatever opened it.
  let pal = null; // { q, i, opener }
  function palEntries() {
    const go = A('انتقل إلى', 'Go to'), wk = A('مهمة', 'Work item'), pr = A('مشروع', 'Project'), ac = A('إجراء', 'Action');
    const has = projects.length > 0;
    const list = [];
    const screen = (icon, label, href, k = '') => list.push({ g: go, icon, label, k, run: () => { location.hash = href; } });
    screen('home', A('الرئيسية: كل المشاريع', 'Home: all projects'), '#/projects', 'home projects');
    list.push({ g: go, icon: 'bell', label: A('بانتظارك', 'Pending actions'), k: 'pending needs inbox bell', run: () => { bellOpen = true; render(); } });
    if (has) {
      screen('workspace', A('مساحة العمل', 'Workspace'), '#/map', 'workspace work board map flow tasks');
      screen('menu', A('كل المهام', 'All work'), '#/lines', 'lines list all work');
      screen('agents', teamLabel(), '#/team', 'agents worktrees queue merge team');
      screen('overview', A('معرفة المشروع', 'Project knowledge'), '#/overview', 'overview project knowledge memory understanding');
      screen('run', A('التشغيل والخدمات', 'Runtime & services'), '#/run', 'run services runtime');
      screen('verify', A('التحقق', 'Verification'), '#/verify', 'verification checks runs tests');
      screen('insights', A('التحليلات', 'Analytics'), '#/insights', 'analytics insights numbers');
      screen('settings', A('الإعدادات', 'Settings'), '#/settings', 'settings');
      screen('settings', A('إعدادات الوكلاء', 'Agent settings'), '#/settings/agents', 'agents settings codex claude');
    }
    if (!consoleReadOnly) screen('plus', A('مشروع جديد', 'New project'), '#/new', 'new project');
    for (const it of items()) list.push({ g: wk, icon: 'item', id: it.id, label: it.title, hint: L(STATE[it.state] ?? { ar: it.state, en: it.state }), k: it.id, run: () => { location.hash = `#/item/${encodeURIComponent(it.id)}`; } });
    for (const p of projects) list.push({ g: pr, icon: 'workspace', label: p.name, hint: p.id === pid ? A('المفتوح الآن', 'open now') : '', k: `${p.name} ${p.root ?? ''}`, run: () => (p.id === pid ? (location.hash = '#/map') : switchProject(p.id, 'map')) });
    if (has && !readOnly && !createBlockedReason()) list.push({ g: ac, icon: 'plus', label: A('مهمة جديدة', 'Create work'), k: 'create new work', run: () => openCreate() });
    if (!consoleReadOnly) list.push({ g: ac, icon: 'add', label: A('أضف مشروعًا موجودًا', 'Add an existing project'), k: 'add existing folder project', run: () => openFolder('existing') });
    list.push({ g: ac, icon: 'lang', label: lang === 'ar' ? 'Switch to English' : 'التبديل للعربية', k: 'language arabic english', run: () => setLang(lang === 'ar' ? 'en' : 'ar') });
    list.push({ g: ac, icon: 'theme', label: themeNow() === 'dark' ? A('التبديل إلى المظهر الفاتح', 'Switch to the light theme') : A('التبديل إلى المظهر الداكن', 'Switch to the dark theme'), k: 'theme dark light', run: () => setTheme(themeNow() === 'dark' ? 'light' : 'dark') });
    if (theme) list.push({ g: ac, icon: 'theme', label: A('اتباع مظهر الجهاز', 'Follow the system theme'), k: 'theme system auto', run: () => setTheme(null) });
    list.push({ g: ac, icon: 'side', label: sideRail ? A('توسيع الشريط الجانبي', 'Expand the sidebar') : A('طيّ الشريط الجانبي', 'Collapse the sidebar'), kbd: '[', k: 'sidebar rail', run: () => toggleSide() });
    list.push({ g: ac, icon: 'density', label: density === 'compact' ? A('كثافة مريحة', 'Comfortable density') : A('كثافة مضغوطة', 'Compact density'), k: 'density compact comfortable', run: () => toggleDensity() });
    const q = (pal?.q ?? '').trim().toLowerCase();
    return q ? list.filter((x) => `${x.label} ${x.id ?? ''} ${x.k} ${x.hint ?? ''}`.toLowerCase().includes(q)) : list;
  }
  function palRoot() {
    let root = document.getElementById('yf-palette');
    if (root) return root;
    root = document.createElement('div');
    root.id = 'yf-palette';
    root.hidden = true;
    root.innerHTML = '<div class="pal-scrim" data-pal-close></div><div class="pal" role="dialog" aria-modal="true"><div class="pal-in"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5"/></svg><input id="yf-pal-q" role="combobox" aria-expanded="true" aria-controls="yf-pal-list" aria-autocomplete="list" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><ul class="pal-list" id="yf-pal-list" role="listbox"></ul><div class="pal-f"></div></div>';
    document.body.appendChild(root);
    const input = root.querySelector('input');
    input.addEventListener('input', () => { pal.q = input.value; pal.i = 0; drawPalette(); });
    input.addEventListener('keydown', palKey);
    root.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); input.focus(); } });
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-pal-close]')) { closePalette(); return; }
      const b = e.target.closest('[data-pal]');
      if (b) runPalette(+b.dataset.pal);
    });
    return root;
  }
  function drawPalette() {
    const root = palRoot();
    const entries = palEntries();
    pal.shown = entries; // run exactly what was drawn, even if data refreshes meanwhile
    pal.i = Math.min(pal.i, Math.max(entries.length - 1, 0));
    let lastG = '';
    root.querySelector('.pal-list').innerHTML = entries.map((x, k) => {
      const head = x.g !== lastG ? `<li class="pal-g" role="presentation">${esc(x.g)}</li>` : '';
      lastG = x.g;
      return `${head}<li role="option" id="yf-pal-${k}" class="pal-o" aria-selected="${k === pal.i}"><button type="button" class="pal-b" tabindex="-1" data-pal="${k}">${ic(x.icon)}<span class="pal-l">${x.id ? `<bdi class="ltr">${esc(x.id)}</bdi> ` : ''}${esc(x.label)}</span>${x.hint ? `<span class="pal-h">${esc(x.hint)}</span>` : ''}${x.kbd ? `<kbd>${x.kbd}</kbd>` : ''}</button></li>`;
    }).join('') || `<li class="pal-empty" role="presentation">${A('لا نتائج. جرّب رقم مهمة أو كلمة مثل «تشغيل».', 'No match. Try a work ID or a word like “run”.')}</li>`;
    const input = root.querySelector('input');
    input.setAttribute('aria-activedescendant', entries.length ? `yf-pal-${pal.i}` : '');
    root.querySelector(`#yf-pal-${pal.i}`)?.scrollIntoView({ block: 'nearest' });
    return entries;
  }
  function openPalette(opener = document.activeElement) {
    const root = palRoot();
    pal = { q: '', i: 0, opener };
    document.querySelectorAll('[data-popmenu][open]').forEach((m) => { m.open = false; });
    const dlg = root.querySelector('.pal');
    dlg.setAttribute('aria-label', A('البحث والانتقال', 'Search and jump'));
    const input = root.querySelector('input');
    input.value = '';
    input.placeholder = A('ابحث في الشاشات والمشاريع والمهام والإجراءات…', 'Search screens, projects, work and actions…');
    input.setAttribute('aria-label', A('ابحث', 'Search'));
    root.querySelector('.pal-list').setAttribute('aria-label', A('النتائج', 'Results'));
    root.querySelector('.pal-f').innerHTML = `<span><kbd>↑</kbd><kbd>↓</kbd> ${A('تنقّل', 'move')}</span><span><kbd>↵</kbd> ${A('فتح', 'open')}</span><span><kbd>Esc</kbd> ${A('إغلاق', 'close')}</span>`;
    root.dir = document.documentElement.dir;
    root.hidden = false;
    drawPalette();
    input.focus();
  }
  function closePalette(restore = true) {
    const root = document.getElementById('yf-palette');
    if (!root || root.hidden) return;
    root.hidden = true;
    const opener = pal?.opener;
    pal = null;
    if (restore && opener?.isConnected && opener.focus) opener.focus();
    else if (restore) document.querySelector('[data-palette-open]')?.focus();
  }
  function runPalette(k) {
    const entry = (pal?.shown ?? palEntries())[k];
    if (!entry) return;
    closePalette(false);
    entry.run();
  }
  function palKey(e) {
    if (!pal) return;
    const n = palEntries().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) { pal.i = (pal.i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; drawPalette(); } }
    else if (e.key === 'Home' && e.ctrlKey) { e.preventDefault(); pal.i = 0; drawPalette(); }
    else if (e.key === 'Enter') { e.preventDefault(); runPalette(pal.i); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePalette(); }
  }
  // Preferences the shell can change (also reached from the user menu and the phone sheet).
  function setLang(next) { lang = next; store.set('lang', lang); savePrefs({ language: lang }); render(); }
  function setTheme(next) { theme = next; store.set('theme', theme); savePrefs({ theme }); render(); }
  function toggleSide() { sideRail = !sideRail; store.set('sideRail', sideRail); render(); }
  function toggleDensity() { density = density === 'compact' ? 'comfortable' : 'compact'; store.set('density', density); render(); }

  // PF-0132: Team or Solo and the current branch, always beside the project switcher. Amber
  // when Solo and off the integration branch (only when that branch is known, never a guess).
  const projectGit = () => (projectOverview?.pid === pid ? projectOverview.data?.git ?? null : null);
  const offIntegration = (g) => Boolean(g && !g.lane && g.branch && g.integrationBranch && g.branch !== g.integrationBranch);
  function teamIndicator() {
    const g = projectGit();
    if (!g || !projects.length) return '';
    const team = Boolean(g.sharedMode);
    const warn = !team && offIntegration(g);
    const mode = team ? A('فريق', 'Team') : A('فردي', 'Solo');
    const tip = team
      ? A('وضع الفريق مفعّل: أرقام المهام لا تتكرر بين الفروع.', 'Team mode is on: work IDs never collide across branches.')
      : warn ? A(`فردي، ولست على فرع الدمج ${g.integrationBranch}: قد تتكرر الأرقام مع فرع زميلك.`, `Solo, and not on the integration branch ${g.integrationBranch}: IDs can collide with a teammate's branch.`)
        : A('فردي: كل نسخة ترقّم مهامها وحدها.', 'Solo: each checkout numbers its work on its own.');
    return `<a class="teamind ${team ? 'team' : 'solo'} ${warn ? 'off' : ''}" href="#/settings/team" data-team-indicator="${team ? 'team' : 'solo'}" title="${esc(tip)}" aria-label="${esc(`${A('وضع الفريق', 'Team mode')}: ${mode}${g.branch ? ` · ${g.branch}` : ''}${warn ? ` · ${A('ليس على فرع الدمج', 'not on the integration branch')}` : ''}`)}">${warn ? '<span class="teamind-dot" aria-hidden="true"></span>' : ''}<span aria-hidden="true">${team ? '👥' : '👤'}</span><span class="teamind-mode">${mode}</span>${g.branch ? `<span class="teamind-branch ltr" aria-hidden="true">⑂ ${esc(g.branch)}</span>` : ''}</a>`;
  }

  // Three different failures, never confused: the console itself is unreachable (offline),
  // the link lacks its token, or YallaFlow reported a problem in this project's records.
  const offline = () => Boolean(error) && !error.status;
  function banner() {
    if (!error) return '';
    if (error.status === 401) return `<section class="errbar" role="alert"><b>${A('هذا الرابط يحتاج إلى الرمز', 'This link needs its token')}</b><p class="small">${A('افتح الرابط الذي طبعه الأمر yallaflow console في نافذة الأوامر.', 'Open the link printed by yallaflow console in your terminal.')}</p></section>`;
    if (offline()) return `<section class="errbar" role="alert"><b>${A('الكونسول غير متاح', 'The console is not reachable')}</b><p class="small">${A('تأكد أن yallaflow console ما زال يعمل في نافذة الأوامر. ستعيد الصفحة المحاولة تلقائيًا.', 'Check that yallaflow console is still running in your terminal. This page retries on its own.')}</p></section>`;
    return `<section class="errbar data" role="alert"><b>${A('لا يستطيع YallaFlow قراءة سجلات هذا المشروع', 'YallaFlow cannot read this project\'s records')}</b><p class="small">${esc(error.message)}</p><p class="tiny muted">${A('الكونسول يعمل؛ المشكلة في بيانات المشروع. شغّل yallaflow doctor في مجلد المشروع للتفاصيل.', 'The console is running; the problem is in the project data. Run yallaflow doctor in the project folder for details.')}</p></section>`;
  }

  const openCount = () => items().filter((it) => it.state !== 'done').length;
  // No work recorded yet: a welcome, never an empty board with 0%.
  function onboarding() {
    // PF-0123: while the readiness card explains the next step, the empty state does not repeat it.
    const brownfieldNote = snap.project.kind === 'brownfield' && !createBlockedReason() ? `<p class="tiny muted" style="margin-top:6px">${A('في مشروع قائم، يطلب YallaFlow أولًا فهمًا معتمدًا للمشروع؛ ويبدأه وكيلك تلقائيًا.', 'In an existing codebase, YallaFlow first asks for an approved project understanding; your agent starts it for you.')}</p>` : '';
    return `<section class="hero calm"><span class="hico" aria-hidden="true">＋</span><div><h1>${A('لا يوجد عمل مسجّل بعد', 'No work recorded yet')}</h1>
      <p>${A('صف لوكيلك (Claude Code أو Codex) الميزة أو المشكلة أو التعديل. ستُسجَّل المهمة في YallaFlow وتظهر هنا في بوابة «جديد».', 'Describe a feature, bug or change to your agent (Claude Code or Codex). The work item is recorded in YallaFlow and appears here in the New gate.')}</p>${brownfieldNote}${createButton()}</div></section>`;
  }
  function hero() {
    const c = snap.counts;
    const you = c.you;
    const open = openCount();
    const h = new Date().getHours();
    const greet = `${A(h < 12 ? 'صباح الخير' : 'مساء الخير', h < 12 ? 'Good morning' : 'Good evening')} 👋`;
    // PF-0128: one slim row — the ring, the greeting with one sentence, and the counts as filters.
    // PF-0137: the all-done box uses the same slim row.
    const hs = (key, n, label, cls) => `<button type="button" class="hstat ${cls} ${flt.st === key ? 'on' : ''}" data-f="${key}" aria-pressed="${flt.st === key}" title="${esc(A('اعرض هذه فقط', 'Show only these'))}"><b>${n}</b><span>${label}</span></button>`;
    const chips = `<div class="hstats" role="group" aria-label="${A('فلترة سريعة', 'Quick filters')}">${hs('you', c.you, L(STATE.you), 'you')}${hs('active', c.active, L(STATE.active), 'active')}${hs('fail', c.fail, L(STATE.fail), 'fail')}${hs('done', c.done, L(STATE.done), 'done')}</div>`;
    // All recorded work is done: that is the recorded work, not the whole software project.
    if (!open) return `<section class="hero calm slim"><span class="hico done xs" aria-hidden="true">✓</span><div class="grow"><h2>${A(`اكتملت كل المهام المسجّلة (${c.done})`, `All ${c.done} recorded work item${c.done === 1 ? ' is' : 's are'} done`)}</h2>
      <p>${A('هذا هو العمل المسجّل في YallaFlow، وليس المشروع كله. يدخل العمل الجديد من بوابة «جديد».', 'This is the work recorded in YallaFlow, not the whole software project. New work enters through the New gate.')}</p></div>${createButton(true)}${chips}</section>`;
    const pct = snap.openCompletion ?? 0;
    return `<section class="hero slim">${ring(pct, 56, 6)}<div class="grow"><h2>${greet}</h2>
      <p>${A(`${open} ${open === 1 ? 'مهمة مفتوحة' : 'مهام مفتوحة'} وصلت في المتوسط إلى ${pct}%، و${you} ${you === 1 ? 'مهمة تنتظر' : 'مهام تنتظر'} قرارك.`, `${open} open work item${open === 1 ? ' is' : 's are'} on average ${pct}% along, and ${you} item${you === 1 ? '' : 's'} wait${you === 1 ? 's' : ''} for your decision.`)}</p></div>
      ${chips}</section>`;
  }
  // PF-0137: `more` is the small button beside a summary of work that already exists.
  const createButton = (more = false) => (readOnly || createBlockedReason() ? '' : more ? `<button class="btn go sm" data-create>＋ ${A('مهمة جديدة', 'New work')}</button>` : `<button class="btn go" data-create style="margin-top:12px">＋ ${A('ابدأ أول مهمة', 'Create work')}</button>`);
  // Work items YallaFlow cannot validate: visible, never counted as open, done or proven.
  function integrityPanel() {
    const bad = snap?.invalid ?? [];
    if (!bad.length) return '';
    return `<details class="panel integ"><summary><b>⚠ ${A(`${bad.length} ${bad.length === 1 ? 'مهمة تعذّر التحقق من سجلاتها' : 'مهام تعذّر التحقق من سجلاتها'}، وغير محسوبة`, `${bad.length} work item${bad.length === 1 ? ' has' : 's have'} records YallaFlow cannot validate — not counted`)}</b></summary>
      <p class="small" style="margin-top:8px">${A('معروضة للشفافية فقط: غير محسوبة كعمل مفتوح ولا مكتمل ولا متحقَّق منه، ولم تتغيّر سجلاتها. شغّل yallaflow doctor في مجلد المشروع للتشخيص.', 'Shown for transparency only: not counted as open, done or proven work, and their records were not changed. Run yallaflow doctor in the project folder for the diagnosis.')}</p>
      <ul class="aclist" style="margin-top:8px">${bad.map((b) => `<li><span class="ltr tag">${esc(b.id)}</span><span class="grow">${b.title ? `<b>${esc(b.title)}</b><br>` : ''}<span class="tiny muted" dir="ltr">${esc(b.message)}</span></span></li>`).join('')}</ul></details>`;
  }

  // filters
  const flt = { q: '', st: 'all', type: 'all' };
  const openSt = new Set();
  const CAP = 4;
  const vis = (it) => (!flt.q || (it.title + ' ' + it.id).toLowerCase().includes(flt.q.toLowerCase())) && (flt.st === 'all' || it.state === flt.st) && (flt.type === 'all' || it.type === flt.type);
  // PF-0123: project readiness (GET /api/p/<id>/readiness), derived by the server from Core state.
  let readiness = null; // { pid, data }
  function createBlockedReason() {
    const data = readiness?.pid === pid ? readiness.data : null;
    if (!data || data.allows?.createWork !== false) return null;
    const step = data.steps?.find((x) => x.blocks?.includes('createWork'));
    const text = step && readyPair(step);
    return text ? L({ ar: text[0], en: text[1] }) : A('المشروع ليس جاهزًا بعد لعمل جديد.', 'The project is not ready for new work yet.');
  }
  async function loadReadiness() {
    if (!pid) return;
    const forPid = pid;
    try { readiness = { pid: forPid, data: await api(`/api/p/${forPid}/readiness`) }; } catch { if (readiness?.pid !== forPid) readiness = null; }
  }
  // What the project still needs, one line per step with its single next action. Shown only
  // while something required is missing, so an established project looks exactly as before.
  const READY_TEXT = {
    initialized: { done: ['YallaFlow مُعدّ في المشروع', 'YallaFlow is set up in this project'], attention: ['لا يستطيع YallaFlow قراءة سجلات المشروع', 'YallaFlow cannot read this project\'s records'] },
    understanding: {
      done: ['فهم المشروع جاهز', 'Project understanding is in place'],
      required: ['هذا مشروع قائم: يجهّز الوكيل فهمًا للمشروع وتوافق عليه أنت قبل أي عمل جديد', 'This is an existing codebase: your agent prepares a project understanding and you approve it before new work'],
      'in-progress': ['الوكيل يجهّز فهم المشروع', 'Your agent is preparing the project understanding'],
      'awaiting-review': ['مسودة فهم المشروع بانتظار مراجعتك', 'The project-understanding draft is waiting for your review']
    },
    agent: { choose: ['اختر وكيل هذا المشروع', 'Choose this project\'s agent'], done: ['Codex جاهز', 'Codex is ready'], off: ['الوكلاء متوقفون في هذا الكونسول', 'Agents are off in this console'], missing: ['Codex غير جاهز على هذا الجهاز', 'Codex is not ready on this machine'] },
    runtime: { done: ['التطبيق يعمل', 'The app is running'], 'not-configured': ['تشغيل التطبيق من هنا', 'Run the app from here'], failed: ['إحدى خدمات التطبيق متوقفة', 'An app service has stopped'], stopped: ['التطبيق متوقف', 'The app is stopped'] }
  };
  // PF-0133: the agent step names the agent chosen for this project.
  const CLAUDE_READY_TEXT = { done: ['Claude Code جاهز', 'Claude Code is ready'], missing: ['Claude Code غير جاهز على هذا الجهاز', 'Claude Code is not ready on this machine'] };
  const readyPair = (st) => (st.id === 'agent' && st.provider === 'claude' && CLAUDE_READY_TEXT[st.status]) || READY_TEXT[st.id]?.[st.status];
  // PF-0161: Monitor and Manage. The banner names the mode and its limits; the switch is one
  // explicit, confirmed action that the server carries out (the mode is saved for this project
  // on this machine, never in the project).
  const roText = () => (monitorProject() ? A('هذا المشروع للمتابعة فقط.', 'This project is monitor only.') : A('هذا الكونسول للقراءة فقط.', 'This console is read-only.'));
  function modeConfirm(to) {
    const text = to === 'manage'
      ? A('الإدارة تسمح بإنشاء المهام والقرارات والتشغيل، وتحتاج وكيلًا تختاره لهذا المشروع. YallaFlow يحفظ إعداداتك الشخصية في ‎.yallaflow/local داخل المشروع (لا تدخل Git). لن تبدأ أي جلسة من تلقاء نفسها.', 'Manage allows creating work, decisions and running, and needs an agent you choose for this project. YallaFlow keeps your personal settings in .yallaflow/local inside the project (ignored by Git). No session starts on its own.')
      : A('في المتابعة فقط لا يغيّر YallaFlow شيئًا في المشروع: لا مهام جديدة ولا قرارات ولا وكيل ولا تشغيل. يجب إنهاء أي جلسة وكيل مفتوحة أولًا. ملفات المشروع وسجلاته تبقى كما هي.', 'In Monitor only YallaFlow changes nothing in the project: no new work, decisions, agent or running. Any open agent session must be ended first. The project\'s files and records stay as they are.');
    return `<div class="modeask" data-mode-ask="${to}"><p class="small">${text}</p>${modeError ? `<p class="small" role="alert" style="color:var(--clay)" dir="auto">${esc(modeError)}</p>` : ''}<div class="row"><button type="button" class="btn sm go" data-mode-confirm="${to}" ${modeBusy ? 'disabled' : ''}>${to === 'manage' ? A('نعم، أدِر هذا المشروع', 'Yes, manage this project') : A('نعم، متابعة فقط', 'Yes, monitor only')}</button><button type="button" class="btn sm ghost" data-mode-switch="" ${modeBusy ? 'disabled' : ''}>${A('إلغاء', 'Cancel')}</button></div></div>`;
  }
  function monitorBanner() {
    if (!monitorProject()) return '';
    return `<section class="wsbanner note monitorbar" data-monitor-banner role="status"><div class="row" style="flex-wrap:wrap"><b>👁 ${A('متابعة فقط', 'Monitor only')}</b><span class="small grow">${A('ترى سجلات هذا المشروع وتقدّمه مباشرة، ولا يتغيّر فيه شيء من هنا.', 'You see this project\'s records and progress live, and nothing in it changes from here.')}</span>${modeAsk === 'manage' ? '' : `<button type="button" class="btn sm" data-mode-switch="manage">${A('حوّله إلى إدارة…', 'Switch to Manage…')}</button>`}</div>
      <details class="small"><summary>${A('ما الذي لا تفعله المتابعة؟', 'What monitoring does not do')}</summary><ul class="small"><li>${A('لا تنشئ مهامًا ولا تسجّل قرارات ولا ترفع ملفات.', 'It creates no work, records no decisions and uploads no files.')}</li><li>${A('لا تشغّل وكيلًا ولا تفحص الوكلاء، ولا تشغّل خدمات المشروع أو أوامره.', 'It runs no agent and no agent checks, and starts none of the project\'s services or commands.')}</li><li>${A('تقرأ سجلات YallaFlow وحالة Git فقط؛ ما يفعله وكيلك في نافذة الأوامر يظهر هنا عندما يسجّله YallaFlow.', 'It reads YallaFlow records and Git status only; what your agent does in a terminal appears here once YallaFlow records it.')}</li></ul></details>
      ${modeAsk === 'manage' ? modeConfirm('manage') : ''}</section>`;
  }
  async function switchMode(to) {
    if (!['manage', 'monitor'].includes(to) || modeBusy) return;
    modeBusy = true; modeError = null; render();
    try {
      await post(`/api/p/${pid}/mode`, JSON.stringify({ mode: to, confirm: true }), { 'Content-Type': 'application/json' });
      modeAsk = null;
      await reloadProjects();
      toast(esc(to === 'manage' ? A('المشروع الآن في وضع الإدارة ✓', 'This project is now managed ✓') : A('المشروع الآن للمتابعة فقط ✓', 'This project is now monitor only ✓')));
      modeBusy = false;
      // Managing starts where the project's next step is shown (its agent first).
      await switchProject(pid, to === 'manage' ? 'overview' : 'map');
      return;
    } catch (err) { modeError = err.message; }
    modeBusy = false; render();
  }
  // PF-0160: the saved preferred agent, only while it can be offered in this console.
  const preferredAgentId = () => (prefs?.preferredAgent === 'codex' ? 'codex' : prefs?.preferredAgent === 'claude' && agentsClaudeAvailable ? 'claude' : null);
  // PF-0133: choose the project's agent in place (readiness card, chat panel) — no page change.
  function agentChooser() {
    if (readOnly) return '';
    const card = (id, name, sub, extra = '') => `<button type="button" class="agentpick-opt" data-agent-choose="${id}"><b>${name}</b><span class="tiny muted">${sub}</span>${extra}</button>`;
    // PF-0160: the usual agent (saved preference) comes first and is marked. It is never
    // enabled for a project without this click.
    const usual = preferredAgentId();
    const mark = (id) => (usual === id ? ` <span class="chip active tiny" data-usual-agent="${id}">${A('وكيلك المعتاد', 'your usual agent')}</span>` : '');
    const codexCard = card('codex', 'Codex', A('اشتراك ChatGPT الخاص بك · الموصى به', 'Your ChatGPT subscription · recommended'), mark('codex'));
    const claudeCard = agentsClaudeAvailable
      ? card('claude', `Claude Code <span class="chip wait tiny">${A('تجريبي', 'experimental')}</span>`, A('اشتراك Claude الخاص بك', 'Your Claude subscription'), mark('claude'))
      : '';
    return `<div class="agentpick" role="group" aria-label="${A('اختر وكيل المشروع', 'Choose the project\'s agent')}">${usual === 'claude' ? claudeCard + codexCard : codexCard + claudeCard}</div>${usual ? `<p class="tiny muted">${A('اختيارك المعتاد محدّد أولًا. لن يُفعَّل لهذا المشروع إلا عندما تضغط عليه.', 'Your usual choice is listed first. It is enabled for this project only when you click it.')}</p>` : ''}
      <p class="tiny muted agentpick-note">${A('يُحفظ الاختيار لهذا المشروع على هذا الجهاز فقط، ويمكنك تغييره من الإعدادات ← الوكلاء. يستخدم الوكيل اشتراكك، دون مفاتيح API.', 'The choice is saved for this project on this machine only; change it under Settings → Agents. The agent uses your subscription, never API keys.')}</p>`;
  }
  async function chooseAgent(provider, el) {
    if (el) el.disabled = true;
    try {
      await post(`/api/p/${pid}/agents/settings`, JSON.stringify({ agents: true, claude: provider === 'claude' }), { 'Content-Type': 'application/json' });
      await post(`/api/p/${pid}/setup/step`, JSON.stringify({ step: 'agents' }), { 'Content-Type': 'application/json' }).catch(() => {});
      agentsOn = true;
      savePrefs({ preferredAgent: provider }); // PF-0160: remembered as the usual agent
      if (provider === 'claude') agentProvider = 'claude';
      await reloadProjects().catch(() => {});
      await Promise.all([loadReadiness(), agentsOn ? loadAgent().catch(() => {}) : loadAgentInfo()]);
      toast(esc(provider === 'claude' ? A('أصبح Claude Code وكيل هذا المشروع ✓', 'Claude Code is now this project\'s agent ✓') : A('أصبح Codex وكيل هذا المشروع ✓', 'Codex is now this project\'s agent ✓')));
    } catch (err) { toast(esc(why(err))); }
    finally { if (el) el.disabled = false; render(); }
  }
  function readinessAction(st) {
    if (st.id === 'agent' && st.status === 'choose') return agentChooser();
    const btn = (attrs, label, go = false) => `<button type="button" class="btn sm ${go ? 'go' : ''}" ${attrs}>${label}</button>`;
    if (readOnly && st.status !== 'done') return st.next?.command ? `<code class="ltr tw:text-xs">${esc(st.next.command)}</code>` : '';
    if (st.id === 'initialized' && st.status === 'attention') return `<code class="ltr tw:text-xs">yallaflow doctor</code>`;
    if (st.id === 'understanding') {
      if (st.status === 'awaiting-review' && st.baselineId) return `<a class="btn sm go" href="#/item/${encodeURIComponent(st.baselineId)}">${A('راجع المسودة', 'Review the draft')}</a>`;
      if (st.status === 'required' || st.status === 'in-progress') {
        const first = st.status === 'required' ? firstRequest() : null;
        if (st.status !== 'required' && firstRequest()) store.set(firstRequestKey(pid), null);
        const ask = st.status === 'required' ? A('أنشئ فهمًا لهذا المشروع بأدلة من المستودع، ثم اعرضه عليّ لأوافق عليه.', 'Establish project understanding for this repository, then show it to me for approval.') + (first ? A(` أول طلب لي بعدها: «${first}».`, ` My first request after that: "${first}".`) : '') : A('تابع تجهيز فهم المشروع.', 'Continue the project-understanding discovery.');
        const ready = agentsOn && readiness?.data?.allows?.agentSessions;
        return ready ? btn(`data-ready-chat="${esc(ask)}"`, st.status === 'required' ? A('ابدأ مع الوكيل', 'Start with the agent') : A('تابع مع الوكيل', 'Continue with the agent'), true)
          : `<button type="button" class="btn sm" data-copy="${esc(ask)}" data-copy-what="text" title="${esc(ask)}">${A('انسخ الطلب لوكيلك', 'Copy the request for your agent')}</button>`;
      }
    }
    if (st.id === 'agent' && st.status === 'off' && agentsCanEnable) return btn('data-agents-enable', A('شغّل الوكلاء', 'Turn agents on'), true);
    if (st.id === 'agent' && st.status === 'missing') return `<a class="btn sm" href="#/settings/agents" data-setup-jump="agents">${A('جهّز Codex', 'Set up Codex')}</a>`;
    if (st.id === 'runtime' && st.status !== 'done') return `<a class="btn sm ghost" href="#/run" data-run-next="${esc(st.status)}">${st.status === 'not-configured' ? A('جهّز تشغيل التطبيق', 'Get the app running') : st.status === 'stopped' ? A('شغّل التطبيق', 'Start the app') : A('افتح التشغيل', 'Open Run')}</a>`;
    return '';
  }
  // PF-0150: where the understanding stands, from the baseline's own records: its step, the
  // facts recorded so far, the last activity, and whether an agent is working on it now.
  function understandingProgress(st) {
    const g = st.progress;
    if (!g || st.status === 'done') return '';
    const step = { discovery: A('الوكيل يقرأ المشروع', 'The agent is reading the project'), draft: A('القراءة انتهت، والمسودة تُكتب', 'Reading is finished; the draft is being written'), 'changes-requested': A('الوكيل يعدّل المسودة حسب ملاحظاتك', 'The agent is revising the draft after your changes'), 'awaiting-review': A('المسودة جاهزة لمراجعتك', 'The draft is ready for your review') }[g.step];
    if (!step) return '';
    const parts = [step];
    if (g.facts) parts.push(A(`${g.facts} معلومة مسجّلة`, `${g.facts} fact${g.facts === 1 ? '' : 's'} recorded`) + (g.unresolved ? A(`، منها ${g.unresolved} غير محسومة`, `, ${g.unresolved} not settled`) : ''));
    if (g.notInspected) parts.push(A(`${g.notInspected} جزء لم يُفحص`, `${g.notInspected} area${g.notInspected === 1 ? '' : 's'} not inspected`));
    if (g.lastActivityAt) parts.push(A(`آخر نشاط ${ago(g.lastActivityAt)}`, `last activity ${ago(g.lastActivityAt)}`));
    const session = agent?.pid === pid ? agent.session : null;
    const working = session?.status === 'working';
    const who = g.step === 'awaiting-review' ? '' : working ? A('الوكيل يعمل الآن.', 'An agent is working now.') : A('لا يعمل عليها أي وكيل الآن.', 'No agent is working on this right now.');
    return `<p class="tiny muted ready-progress" data-understanding-progress="${esc(g.step)}">${parts.map(esc).join(' · ')}${who ? ` · <span class="${working ? '' : 'warn'}">${who}</span>` : ''}</p>`;
  }
  function readinessCard({ always = false } = {}) {
    const data = readiness?.pid === pid ? readiness.data : null;
    if (!data || (!always && data.level === 'ready')) return '';
    // PF-0140: one open thing at a time — an optional step (running the app) is offered only
    // once nothing required is left, so it never competes with the step that blocks new work.
    const shown = data.steps.filter((st) => st.status !== 'unknown' && st.status !== 'unsupported' && readyPair(st) && !(st.id === 'agent' && st.status === 'done' && data.level === 'ready') && !(st.optional && st.status !== 'done' && data.level !== 'ready'));
    const icon = (st) => (st.status === 'done' ? '<span class="tw:text-palm" aria-hidden="true">✓</span>' : st.optional ? '<span class="tw:text-muted" aria-hidden="true">○</span>' : st.status === 'attention' || st.status === 'failed' ? '<span class="tw:text-clay" aria-hidden="true">✕</span>' : '<span class="tw:text-amber" aria-hidden="true">◐</span>');
    const left = data.steps.filter((st) => !st.optional && !['done', 'unknown'].includes(st.status) && (st.id !== 'agent' || st.status === 'choose' || data.steps.find((x) => x.id === 'understanding')?.status !== 'done')).length;
    const title = data.level === 'ready' ? A('المشروع جاهز', 'The project is ready') : A(`المتبقي ${left === 1 ? 'خطوة واحدة' : left === 2 ? 'خطوتين' : `${left} خطوات`} قبل العمل الجديد`, `${left} step${left === 1 ? '' : 's'} left before new work`);
    return `<section class="panel tw:mb-4 tw:px-5 tw:py-4" aria-labelledby="ready-h" data-readiness="${esc(data.level)}">
      <div class="row"><span class="chip ${data.level === 'ready' ? 'done' : data.level === 'attention' ? 'fail' : 'wait'}"><i></i>${data.level === 'ready' ? A('جاهز', 'Ready') : data.level === 'attention' ? A('بحاجة إلى انتباه', 'Needs attention') : A('قيد التجهيز', 'Getting ready')}</span><h2 id="ready-h" class="tw:text-lg tw:font-semibold">${title}</h2></div>
      <ol class="tw:mt-3 tw:grid tw:gap-1 tw:p-0 tw:list-none">${shown.map((st) => `<li class="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:rounded-field tw:px-3 tw:py-2 ${st.status === 'done' ? '' : 'tw:bg-bg-2'} ${st.status === 'choose' ? 'ready-choose' : ''}"><span class="tw:w-5 tw:text-center">${icon(st)}</span><span class="grow ${st.status === 'done' ? 'muted' : ''}">${L({ ar: readyPair(st)[0], en: readyPair(st)[1] })}${st.optional ? ` <span class="tiny muted">${A('· اختياري', '· optional')}</span>` : ''}</span>${st.status === 'done' ? '' : readinessAction(st)}${st.id === 'understanding' ? understandingProgress(st) : ''}</li>`).join('')}</ol>
      ${data.steps.some((st) => st.id === 'understanding' && st.status === 'awaiting-review') ? `<p class="tiny muted tw:mt-2">${A('راجعها ثم وافق عليها أو اطلب تعديلات من صفحتها، أو من المحادثة مع وكيلك. الموافقة قرارك أنت فقط.', 'Review it, then approve it or request changes on its page, or in the chat with your agent. Approval is only your decision.')}</p>` : ''}</section>`;
  }
  // PF-0123: the New gate's ＋ is the same Create work action as the header button (keyboard
  // reachable, named in both languages). While the project is not ready it stays visible but
  // disabled, with the reason; a read-only console shows the plain icon.
  function newGateButton() {
    if (readOnly) return '<span class="st-ico" aria-hidden="true">＋</span>';
    const blocked = createBlockedReason();
    const label = A('مهمة جديدة', 'Create work');
    return `<button type="button" class="st-ico st-add tw:cursor-pointer tw:border-0 tw:text-xl tw:transition-colors tw:hover:bg-nile-soft tw:hover:text-nile-2 tw:disabled:cursor-not-allowed tw:disabled:opacity-50" data-create aria-label="${label}" title="${esc(blocked ?? label)}" ${blocked ? `disabled aria-describedby="newgate-why"` : ''}>＋</button>${blocked ? `<span id="newgate-why" class="tw:sr-only">${esc(blocked)}</span>` : ''}`;
  }
  // PF-0123: the Workspace's two views. The last one chosen is where the Workspace tab returns.
  const workspaceHref = () => (store.get('wsView', 'map') === 'lines' ? '#/lines' : '#/map');
  function viewSwitch() {
    const v = route().v;
    const seg = (href, key, label, icon) => `<a href="${href}" class="tw:inline-flex tw:items-center tw:gap-1.5 tw:rounded-chip tw:px-3.5 tw:py-1 tw:text-sm tw:font-medium tw:no-underline ${v === key ? 'tw:bg-card tw:text-ink tw:shadow-card' : 'tw:text-muted tw:hover:text-ink'}" ${v === key ? 'aria-current="page"' : ''}><span aria-hidden="true">${icon}</span>${label}</a>`;
    return `<nav class="tw:inline-flex tw:gap-0.5 tw:rounded-chip tw:bg-bg-2 tw:p-1" aria-label="${A('طريقة العرض', 'View')}">${seg('#/map', 'map', A('مساحة العمل', 'Workspace'), '▦')}${seg('#/lines', 'lines', A('كل المهام', 'All work'), '☰')}</nav>`;
  }
  // PF-0191: the Workspace's Open work section has its own List/Board switch, so it leaves out the page switch.
  function filterBar({ switcher = true } = {}) {
    const c = (v, label) => `<button class="fchip ${flt.st === v ? 'on' : ''}" data-f="${v}">${label}</button>`;
    const shown = items().filter(vis).length;
    return `<section class="fbar" aria-label="${A('فلترة', 'Filter')}">${switcher ? viewSwitch() : ''}<input type="search" data-q value="${esc(flt.q)}" placeholder="${A('ابحث بالاسم أو الرقم…', 'Search by title or ID…')}" aria-label="${A('بحث', 'Search')}">
      ${c('all', A('الكل', 'All'))}${c('you', '◆ ' + L(STATE.you))}${c('fail', '✕ ' + L(STATE.fail))}${c('active', '● ' + L(STATE.active))}${c('paused', L(STATE.paused))}
      <select data-ftype aria-label="${A('النوع', 'Type')}"><option value="all">${A('كل الأنواع', 'All types')}</option>${Object.keys(TYPE).map((k) => `<option value="${k}" ${flt.type === k ? 'selected' : ''}>${L(TYPE[k])}</option>`).join('')}</select>
      <span class="grow"></span>${agentsOn && !readOnly && route().v === 'lines' ? `<button class="fchip ${selecting ? 'on' : ''}" data-select-toggle>${A('اختر لطابور', 'Select for a queue')}</button>` : ''}<span class="tiny muted">${A(`${shown} من ${items().length}`, `${shown} of ${items().length}`)}</span></section>`;
  }

  // PF-0198 (REQ-006): a card names its branch only when it is not the main checkout.
  const cardPlace = (it) => { const pl = it.state === 'done' ? null : workPlace(it.id); return pl && !pl.main ? placeTag(pl, true) : ''; };
  function pchip(it) {
    const old = isOld(it);
    const ag = agentOnItem(it);
    const stopped = ag === 'reply' ? agentAttention()?.stop : null;
    const agLine = ag ? `<div class="pagent ${ag}">${ag === 'approval' ? `✋ ${A('الوكيل ينتظر إذنك', 'The agent needs your approval')}` : stopped ? `⏸ ${esc(PROVIDER[stopped.provider] ?? stopped.provider)} ${esc(stopText(stopped.reason))}${stopped.retryAt ? ` · ${A('يرجع', 'back at')} <span class="ltr">${esc(stopped.retryAt)}</span>` : ''}` : ag === 'reply' ? `💬 ${A('انتهى الوكيل وينتظر ردّك', 'The agent finished; your turn')}` : ag === 'linked' ? `${A('ما زال Claude Code متصلًا بها — اكتب /exit في نافذة الأوامر عندما تنتهي', 'Claude Code is still linked to it — type /exit in its terminal when you are done')}` : `<i></i> ${A('الوكيل يعمل عليها', 'The agent is working on it')}`}</div>` : '';
    return `<article class="pchip ${it.state} ${old ? 'old' : ''} ${ag ? `agent-${ag}` : ''}" data-w="${esc(it.id)}" ${readOnly ? '' : 'draggable="true"'}><a class="pbody" href="#/item/${encodeURIComponent(it.id)}" draggable="false"><span class="pid ltr wid" title="${esc(it.id)}">${esc(it.id)}</span><div class="tt">${esc(it.title)}</div>${agLine}
      <div class="meta">${chip(it.state)}<span class="grow"></span><b>${it.completion}%</b></div><div class="mini"><i style="width:${it.completion}%"></i></div>
      <div class="badges">${it.lastActivityAt && it.state !== 'done' ? `<span class="bdg ${old ? 'old' : ''}">⏱ ${ago(it.lastActivityAt)}</span>` : ''}${it.sourceCount ? `<span class="bdg">📎 ${it.sourceCount}</span>` : ''}${it.latestVerification ? `<span class="bdg ${it.latestVerification.success ? 'vok' : 'vfail'}" title="${esc(A('آخر تحقق', 'Latest check'))}">${it.latestVerification.success ? '✓' : '✕'} <bdi class="ltr">${esc(it.latestVerification.id)}</bdi></span>` : ''}${cardPlace(it)}</div></a>
      <div class="pactions">${ag && !readOnly ? `<button type="button" class="pchat pstart ${ag}" data-chat-item="${esc(it.id)}" data-chat-draft=""><span>${ag === 'working' ? A('تابع', 'Watch') : A('افتح', 'Open')}</span></button>` : it.state === 'new' && !readOnly ? `<button type="button" class="pchat pstart" data-chat-item="${esc(it.id)}" aria-label="${A('ابدأ مع الوكيل على', 'Start with the agent on')} ${esc(it.id)}" title="${A('يفتح المحادثة بالرسالة التي تطلب العمل كله، وأنت من يرسلها.', 'Opens the chat with the whole-job message; you send it.')}"><span aria-hidden="true">▶</span><span>${A('ابدأ', 'Start')}</span></button>` : `<button type="button" class="pchat" data-chat-item="${esc(it.id)}" aria-label="${A('افتح المحادثة للطلب', 'Open chat for')} ${esc(it.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z"/><path d="M7 9h10M7 13h6"/></svg><span>${A('المحادثة', 'Chat')}</span></button>`}${readOnly || !itemActions(it).length ? '' : `<button type="button" class="pmenu" data-menu="${esc(it.id)}" aria-label="${A('أفعال', 'Actions')} ${esc(it.id)}" title="${A('أفعال الطلب', 'Work item actions')}">⋯</button>`}</div></article>`;
  }

  // PF-0191: the strips the Workspace shows (Codex setup, queue waits, usage limits, branch,
  // readiness or understanding, first tasks). List shows them first; the Workspace after its next step.
  const wsStrips = () => agentStrip() + queueStrip() + limitNotices() + branchBanner() + (readiness?.pid === pid ? readinessCard() : understandingStrip()) + firstTasksPanel();
  // The station board: every item at its station (drag and drop, the New gate, the bottleneck).
  function stationBoard() {
    const live = items().filter(vis);
    const recent = (x, y) => String(y.lastActivityAt ?? y.updatedAt ?? '').localeCompare(String(x.lastActivityAt ?? x.updatedAt ?? '')) || y.id.localeCompare(x.id);
    const at = (i) => live.filter((it) => curIndex(it) === i).sort(recent);
    // Bottleneck: the station where the most work waits on a person.
    const weight = ST.map((_, i) => at(i).filter((it) => it.state === 'you').length);
    const neck = Math.max(...weight) > 0 ? weight.indexOf(Math.max(...weight)) : -1;
    const entries = at(-1);
    const done = at(5);
    const empty = `<p class="tiny muted" style="text-align:center;margin-top:20px">—</p>`;
    const capped = (list, i) => `${(openSt.has(i) ? list : list.slice(0, CAP)).map(pchip).join('') || empty}${list.length > CAP ? `<button class="more" data-more-st="${i}">${openSt.has(i) ? A('أقل ↑', 'Less ↑') : A(`+${list.length - CAP} أخرى`, `+${list.length - CAP} more`)}</button>` : ''}`;
    // PF-0198 (REQ-002): an empty station folds to a narrow strip so the board shows the work.
    // PF-0198: every station keeps the same fixed width ratio (the owner's choice: a stable
    // board); an empty station is only shorter, with its name and count.
    const fold = (n) => (n ? '' : 'is-empty');
    return `<section class="map" id="map" aria-label="${A('التدفق', 'Flow')}">
      <div class="station gate start ${fold(entries.length)}" data-st="-1" style="--hue:var(--ink-2)" title="${esc(A('جديد', 'New'))}"><div class="st-head">${newGateButton()}<div class="st-name">${A('جديد', 'New')}</div><span class="st-n">${entries.length}</span></div><div class="st-out">${A('الطلبات تدخل من هنا', 'Requests enter here')}</div>
        ${capped(entries, -1)}</div>
      ${ST.map((st, i) => `<div class="station ${i === neck ? 'neck' : ''} ${fold(at(i).length)}" data-st="${i}" style="--hue:${st.hue}" title="${esc(L(st.name))}"><div class="st-head"><span class="st-ico">${icon(st.k)}</span><div class="st-name">${L(st.name)}</div><span class="st-n">${at(i).length}</span></div><div class="st-out">${A('يسلّم', 'hands off')} <b>${L(st.gives)}</b></div>
        ${i === neck ? `<span class="neckbadge">◆ ${A('عنق الزجاجة: هنا ينتظر العمل', 'Bottleneck: work waits here')}</span>` : ''}${capped(at(i), i)}</div>`).join('')}
      <div class="station gate finish ${fold(done.length)}" data-st="5" style="--hue:var(--palm)" title="${esc(A('تم', 'Done'))}"><div class="st-head"><span class="st-ico" aria-hidden="true">✓</span><div class="st-name">${A('تم', 'Done')}</div><span class="st-n">${done.length}</span></div><div class="st-out">${A('سُلّم وتم التحقق منه وحُفظ', 'Delivered, proven, remembered')}</div>${capped(done, 5)}</div>
      <div class="connectors" aria-hidden="true"></div></section>`;
  }
  // PF-0191 (Control Room+): the Workspace leads with the next step, then what needs you, the
  // agents and the open work (a list, or the station board), with the project's health beside it.
  // PF-0198 (REQ-002): agents, runtime, last check and project knowledge in one row — each cell
  // only when its data is loaded (never a guess), each a link to its page.
  // PF-0201: the next action is a notification: closed, it stays hidden until the next action
  // changes (its kind and first item), so a new decision always shows again.
  function wsNext() {
    const html = nextStep('ws');
    const key = `${html.match(/data-next="([^"]+)"/)?.[1] ?? ''}:${html.match(/>(PF-[\w-]+)</)?.[1] ?? ''}`;
    if (store.get('wsNextHidden', '') === key) return '';
    const x = `<button type="button" class="ws-x" data-ws-close="next" data-ws-key="${esc(key)}" aria-label="${A('إخفاء الخطوة التالية', 'Hide the next step')}" title="${A('إخفاء حتى تتغير الخطوة التالية', 'Hide until the next step changes')}">×</button>`;
    return html.replace(/<section class="nba ([^"]*)"([^>]*)>/, `<section class="nba ws-top $1"$2>${x}`);
  }
  function wsSummary() {
    const cells = [];
    if (agentsOn) { const n = runningLanes(); cells.push(['#/team', A('الوكلاء', 'Agents'), n ? `<span class="t-work">● ${A(`${n} يعمل`, `${n} working`)}</span>` : A('لا أحد يعمل', 'None working')]); }
    const rt = runtime?.pid === pid ? runtime.data?.services ?? null : null;
    if (rt) { const up = rt.filter((sv) => sv.state === 'running').length; const bad = rt.filter((sv) => sv.state === 'failed').length; cells.push(['#/run', A('التشغيل', 'Runtime'), rt.length ? `<span class="${bad ? 't-fail' : up ? 't-ok' : ''}">${bad ? '✕' : up ? '●' : '○'} ${A(`${up} من ${rt.length} تعمل`, `${up} of ${rt.length} up`)}</span>` : A('لا خدمات بعد', 'No services yet')]); }
    const c = lastCheck();
    cells.push(['#/verify', A('آخر تحقق', 'Last check'), c ? `<span class="${c.v.success ? 't-ok' : 't-fail'}">${c.v.success ? '✓' : '✕'} <bdi class="ltr">${esc(c.v.id)}</bdi> ${c.v.success ? A('نجح', 'passed') : A('فشل', 'failed')}</span> <span class="muted">${esc(ago(c.v.at))}</span>` : A('لا تحقق بعد', 'None yet')]);
    const o = projectOverview?.pid === pid ? projectOverview.data : null;
    if (o?.memory?.available) { const care = careCount(o.memory); cells.push(['#/overview', A('معرفة المشروع', 'Project knowledge'), `${A(`${o.memory.current ?? 0} حقيقة`, `${o.memory.current ?? 0} facts`)}${care ? ` · <span class="t-you">◆ ${A(`${care} تحتاج مراجعة`, `${care} need care`)}</span>` : ''}`]); }
    return `<nav class="wssum" aria-label="${A('ملخص المشروع', 'Project summary')}">${cells.map(([href, label, value]) => `<a class="wssum-c" href="${href}"><span class="wssum-l">${label}</span><span class="wssum-v">${value}</span></a>`).join('')}<button type="button" class="ws-x" data-ws-close="summary" aria-label="${A('إخفاء الملخص', 'Hide the summary')}" title="${A('إخفاء الملخص', 'Hide the summary')}">×</button></nav>`;
  }
  function viewMap() {
    const g = projectGit();
    const sub = [snap.project.kind === 'brownfield' ? A('مشروع قائم', 'Existing codebase') : snap.project.kind === 'greenfield' ? A('مشروع جديد', 'New project') : '', g?.branch ? `<bdi class="ltr">${esc(g.branch)}</bdi>` : '', A(`${openCount()} مفتوحة`, `${openCount()} open`)].filter(Boolean).join(' · ');
    const head = `<div class="phead"><div class="ph-l"><nav class="crumb" aria-label="${A('مسار التنقل', 'Breadcrumb')}"><a href="#/projects">${A('الرئيسية', 'Home')}</a><span aria-hidden="true">/</span><span>${A('مساحة العمل', 'Workspace')}</span></nav><h1 id="page-h" dir="auto">${esc(snap.project.name)}</h1><p class="sub">${sub}</p></div>
      <div class="ph-act"><a class="btn" href="#/lines">${ic('menu')}${A('كل المهام', 'All work')}</a>${readOnly || createBlockedReason() ? '' : `<button type="button" class="btn go" data-create>${ic('plus')}${A('مهمة جديدة', 'Create work')}</button>`}</div></div>`;
    const ny = decisions('ws').length ? needsSection('ws') : '';
    if (!items().length) { const next = nextStep('ws'); return head + (next.includes('data-next="none"') ? '' : next) + wsStrips() + onboarding() + integrityPanel() + ny + agentsSec('ws'); }
    const firstRun = items().every((it) => it.state === 'new') ? `<section class="panel firstrun" style="margin-bottom:14px"><b>${A('مهمتك ما زالت عند البوابة', 'Your work is at the gate')}</b><p class="small">${A('تنتظر كل مهمة جديدة قبل المحطات. عندما يصنّفها وكيلك (نوعها وحجمها) تدخل «افهم» وتمر على «قرّر» و«نفّذ» و«تحقّق» و«تذكّر» حسب ما تحتاجه. المحطات الفارغة ليست مشكلة.', 'Each new work item waits before the stations. Once your agent classifies it (type and size), it enters Understand and passes Decide, Change, Verify and Remember as needed. Empty stations are not a problem.')}</p>${items().slice(0, 3).map((it) => `<a class="btn sm" href="#/item/${encodeURIComponent(it.id)}">${esc(it.title)} ${fwd()}</a>`).join(' ')}</section>` : '';
    const order = { you: 0, fail: 1, active: 2, paused: 3, held: 4, new: 5, done: 6, closed: 7 };
    const list = items().filter(vis).filter((it) => flt.st === 'done' || !['done', 'closed'].includes(it.state)).sort((a, b) => order[a.state] - order[b.state] || String(b.lastActivityAt ?? '').localeCompare(String(a.lastActivityAt ?? '')));
    const seg = (mode, label, glyph) => `<button type="button" class="segb" data-ws-mode="${mode}" aria-pressed="${wsMode === mode}">${ic(glyph)}${label}</button>`;
    const open = `<section class="sec ws-open" aria-labelledby="h-ow"><div class="sec-h"><h2 id="h-ow">${A('العمل المفتوح', 'Open work')}</h2><span class="cnt">${openCount()}</span><div class="sec-act">${store.get('wsSumHidden', false) === true ? `<button type="button" class="btn sm ghost ws-restore" data-ws-restore>${A('أظهر الملخص', 'Show summary')}</button>` : ''}<div class="seg" role="group" aria-label="${A('طريقة العرض', 'View')}">${seg('list', A('قائمة', 'List'), 'menu')}${seg('board', A('لوحة المحطات', 'Board'), 'board')}</div></div></div>
      ${firstRun}${filterBar({ switcher: false })}${wsMode === 'board' ? stationBoard() : list.length ? workRows(list) : `<p class="card empty-s small muted">${A('لا يوجد عمل مطابق.', 'No matching work.')}</p>`}</section>`;
    // PF-0192: the Workspace opens on the board (the owner's focus); the station strip only helps the
    // list view, since the board columns carry the counts. Next step, Needs you, agents and the side
    // cards follow below the board.
    const strip = wsMode === 'board' ? '' : stationStrip('wide');
    // PF-0198 (REQ-002): the next action and one compact summary row lead; the board follows.
    return head + wsNext() + (store.get('wsSumHidden', false) === true ? '' : wsSummary()) + strip + open + `<div class="g-main ws-below"><div class="gcol">${wsStrips()}${ny}${agentsSec('ws')}</div>${wsSide()}</div>` + integrityPanel();
  }

  function relay(it) {
    return `<div class="relay">${it.stations.map((s0, i) => { const s = it.routing === 'pending' && s0.status === 'na' ? { ...s0, status: 'todo' } : s0; const steps = s.steps.length || 1; const fill = s.status === 'done' || s.status === 'na' ? 1 : s.status === 'todo' ? 0 : (s.steps.filter((x) => x.status === 'done').length + 0.5 * s.steps.filter((x) => x.status === 'now').length) / steps; return `<div class="leg ${s.status}" style="--hue:${ST[i].hue}" title="${esc(L(ST[i].name))}: ${Math.round(fill * 100)}%"><div class="bar"><i style="width:${fill * 100}%"></i></div><div class="lbl">${s.status === 'done' ? '✓' : s.status === 'na' ? '–' : s.status === 'you' ? '◆' : s.status === 'fail' ? '✕' : s.status === 'todo' ? '' : '●'} ${L(ST[i].name)}</div></div>`; }).join('')}</div>`;
  }

  function viewLines() {
    const order = { you: 0, fail: 1, active: 2, paused: 3, held: 4, new: 5, done: 6, closed: 7 };
    const list = items().filter(vis).sort((a, b) => order[a.state] - order[b.state] || b.id.localeCompare(a.id));
    // PF-0191 (stage 4): a page head like the other screens, then the strips, the summary row with
    // its filters, and the list (or the board through the view switch); selection is unchanged.
    const sub = [`<bdi>${esc(snap.project.name)}</bdi>`, A(`${openCount()} مفتوحة`, `${openCount()} open`), A(`${items().length} إجمالًا`, `${items().length} in all`)].join(' · ');
    const head = `<div class="phead"><div class="ph-l"><nav class="crumb" aria-label="${A('مسار التنقل', 'Breadcrumb')}"><a href="#/projects">${A('الرئيسية', 'Home')}</a><span aria-hidden="true">/</span><a href="#/map">${A('مساحة العمل', 'Workspace')}</a><span aria-hidden="true">/</span><span>${A('كل المهام', 'All work')}</span></nav><h1 id="page-h">${A('كل المهام', 'All work')}</h1><p class="sub">${sub}</p></div>
      <div class="ph-act">${readOnly || createBlockedReason() ? '' : `<button type="button" class="btn go" data-create>${ic('plus')}${A('مهمة جديدة', 'Create work')}</button>`}</div></div>`;
    if (!items().length) return head + wsStrips() + onboarding() + integrityPanel();
    return head + wsStrips() + hero() + integrityPanel() + filterBar() + `<section class="lines ${selecting ? 'selecting' : ''}">${list.map((it) => `<a class="line ${selecting && selected.includes(it.id) ? 'sel' : ''} ${selecting && !selectable(it) ? 'nosel' : ''}" href="#/item/${encodeURIComponent(it.id)}" data-w="${esc(it.id)}" ${selecting && selectable(it) ? `data-sel="${esc(it.id)}" aria-pressed="${selected.includes(it.id)}"` : ''}>${selecting && selectable(it) ? `<span class="selbox" aria-hidden="true">${selected.includes(it.id) ? '☑' : '☐'}</span>` : ''}<div><div class="row tiny muted">${wid(it.id)}${attentionBadge(it)}<span>· ${L(TYPE[it.type] ?? { ar: '—', en: '—' })}</span>${it.stage ? `<span class="ltr">· ${esc(it.stage)}</span>` : ''}</div><div class="tt">${esc(it.title)}</div><div class="nx">${iso(nowText(it))}</div></div>${relay(it)}<div class="row">${chip(it.state)}${ring(it.completion, 62, 7)}</div></a>`).join('') || `<p class="muted">${A('لا يوجد عمل.', 'No work.')}</p>`}</section>` + selectionBar();
  }

  // PF-0112: where this item stands in a queue, if it is in one.
  function queueLine(it) {
    const q = it ? queueOf(it.id) : null;
    if (!q) return '';
    return `<p class="qline small">${A(`في طابور · ${q.position} من ${q.total}`, `In a queue · ${q.position} of ${q.total}`)} · <a href="#/team">${A('اعرض الطابور', 'See the queue')}</a></p>`;
  }
  function nowText(it) {
    if (it.state === 'done') return A('تمت وتم التحقق منها.', 'Done and verified.');
    if (it.routing === 'pending') return A('سيصنّف الوكيل هذا الطلب (النوع والحجم) ويتابع.', 'Your agent classifies this request (type and size) and takes it from there.');
    // PF-0135: a project-understanding baseline follows its own steps, not workflow stages.
    if (it.waitingFor?.kind === 'baseline') return A('مسودة فهم المشروع جاهزة وبانتظار مراجعتك. راجعها، ثم قل للوكيل «موافق» أو ما تريد تغييره. الموافقة قرارك أنت فقط.', 'The project understanding draft is ready and waits for your review. Review it, then tell the agent “Approve” or what to change. Approval is your decision only.');
    if (it.baselineStep) return it.baselineStep === 'changes-requested' ? A('طلبت تعديلات على مسودة فهم المشروع. سيعدّلها الوكيل ويعرضها عليك مرة أخرى.', 'You asked for changes to the project understanding draft. The agent revises it and brings it back to you.') : it.baselineStep === 'draft' ? A('أنهى الوكيل قراءة المشروع، وبقي أن يسجّل مسودة الفهم ويعرضها عليك.', 'The agent finished reading the project; it still has to record the understanding draft and show it to you.') : A('الوكيل يقرأ المشروع لكي يكتب مسودة الفهم ويعرضها عليك.', 'The agent reads the project to write the understanding draft and show it to you.');
    if (it.waitingFor) return it.waitingFor.kind === 'review' ? A(`بانتظار مراجعتك (${it.waitingFor.gate}).`, `Waiting for your review (${it.waitingFor.gate}).`) : A(`بانتظار إجابتك على ${it.waitingFor.questions.join('، ')}.`, `Waiting for your answer to ${it.waitingFor.questions.join(', ')}.`);
    if (it.blocker) return blockerText(it.blocker);
    // PF-0100: the stage is finished and Core's next step is to move on.
    if (/^yallaflow advance\b/.test(it.nextAction ?? '')) return A('انتهت هذه المرحلة. قل للوكيل أن يتابع إلى المرحلة التالية.', 'This stage is finished. Tell the agent to continue to the next stage.');
    return it.nextAction ?? '';
  }
  // PF-0093: YallaFlow's blocker texts in plain Arabic (the English stays as it is).
  const SKILL_AR = { 'context-discovery': 'اكتشاف المشروع', 'requirement-clarification': 'توضيح المتطلبات', 'design-exploration': 'استكشاف التصميم', specification: 'المواصفات', 'implementation-planning': 'خطة التنفيذ', implementation: 'التنفيذ', verification: 'التحقق', 'delivery-convergence': 'مطابقة ما سُلّم بالمطلوب', 'code-review': 'مراجعة الكود', 'systematic-debugging': 'تتبّع سبب المشكلة' };
  function blockerText(text) {
    const t = String(text ?? '');
    if (lang !== 'ar' || !t) return t;
    let m = /^([a-z-]+) checkpoint is ([a-z_]+)/.exec(t);
    if (m) {
      const name = SKILL_AR[m[1]] ?? m[1];
      if (m[2] === 'pending') return `لم يسجّل الوكيل «${name}» بعد. أرسل له في المحادثة ليتابع.`;
      if (m[2] === 'in_progress') return `الوكيل يعمل على «${name}» ولم ينهها بعد.`;
      if (m[2] === 'blocked') return `«${name}» متعطّلة. اسأل الوكيل في المحادثة عمّا يوقفها.`;
      return `«${name}»: ${m[2]}`;
    }
    m = /^([a-z-]+) review is ([a-z_]+)/.exec(t);
    if (m) return m[2] === 'changes_requested' ? `طلبت تعديلات في مراجعة «${m[1]}». يعدّل الوكيل ثم يعود إليك.` : `بانتظار مراجعتك («${m[1]}»): من «راجع وقرّر».`;
    if (/knowledge review is pending|knowledge candidate/.test(t)) return 'بقيت مراجعة المعرفة التي تعلّمناها. ينفّذها الوكيل قبل أن يُغلق المهمة.';
    m = /impact (\S+) is pending/.exec(t);
    if (m) return `تغيّر المطلوب بعد تثبيته، ويجب أن يقيّم الوكيل أثر التغيير (${m[1]}) قبل أن يتابع.`;
    m = /^(Q-\d+): ([\s\S]+)$/.exec(t);
    if (m) return `يوجد سؤال مفتوح يحتاج إلى إجابة (${m[1]}): ${m[2]}`;
    if (/establish and approve project understanding/.test(t)) return 'يجب إنشاء فهم المشروع واعتماده أولًا.';
    return t;
  }

  // PF-0140: the project-understanding draft itself on the baseline's page, so "Review the
  // draft" shows what is being approved (facts by area, what stays unresolved, what was not
  // inspected) instead of a checkpoint summary. Read-only: approval stays with the developer.
  const BASELINE_AREA = { project: { ar: 'الغرض', en: 'Purpose' }, 'tech-stack': { ar: 'التقنيات', en: 'Stack' }, architecture: { ar: 'المعمارية', en: 'Architecture' }, database: { ar: 'البيانات', en: 'Data' }, integration: { ar: 'التكاملات', en: 'Integrations' }, environment: { ar: 'البيئات والإعدادات', en: 'Environments and configuration' }, convention: { ar: 'طريقة العمل في الكود', en: 'Conventions' }, 'business-rule': { ar: 'قواعد العمل', en: 'Business rules' } };
  const BASELINE_FACT = { confirmed: ['done', { ar: 'مؤكد', en: 'confirmed' }], inferred: ['wait', { ar: 'مستنتج', en: 'inferred' }], unresolved: ['you', { ar: 'غير محسوم', en: 'unresolved' }] };
  function baselineDraft(it, d) {
    const b = d?.baseline;
    if (!b?.facts?.length) return '';
    const approved = b.status === 'approved';
    const waiting = it.waitingFor?.kind === 'baseline';
    const count = (status) => b.facts.filter((f) => f.status === status).length;
    const areas = [...Object.keys(BASELINE_AREA), ...new Set(b.facts.map((f) => f.area).filter((a) => !BASELINE_AREA[a]))].map((area) => ({ area, facts: b.facts.filter((f) => f.area === area) })).filter((x) => x.facts.length);
    const fact = (f) => { const [tone, label] = BASELINE_FACT[f.status] ?? ['todo', { ar: f.status, en: f.status }]; return `<li data-baseline-fact="${esc(f.id)}"><span class="chip ${tone}">${L(label)}</span><span class="grow"><span dir="auto">${esc(f.summary)}</span>${f.note ? `<span class="tiny muted" dir="auto"> — ${esc(f.note)}</span>` : ''}${f.evidence?.length ? `<span class="bdev tiny muted">${A('الدليل:', 'Evidence:')} <span class="ltr">${f.evidence.slice(0, 6).map(esc).join(' · ')}${f.evidence.length > 6 ? ` · +${f.evidence.length - 6}` : ''}</span></span>` : ''}</span></li>`; };
    const chips = `<span class="chip done">${count('confirmed')} ${A('مؤكد', 'confirmed')}</span>${count('inferred') ? `<span class="chip wait">${count('inferred')} ${A('مستنتج', 'inferred')}</span>` : ''}${count('unresolved') ? `<span class="chip you">${count('unresolved')} ${A('غير محسوم', 'unresolved')}</span>` : ''}${b.limitations.length ? `<span class="chip todo">${b.limitations.length} ${A('لم يُفحص', 'not inspected')}</span>` : ''}`;
    const lead = approved ? A('هذه هي المعلومات التي اعتمدتها وأصبحت ذاكرة المشروع.', 'These are the facts you approved; they are now project memory.')
      : waiting ? A('هذه هي المسودة التي ستعتمدها: اقرأها قسمًا قسمًا. «مؤكد» عليه دليل من ملفات المشروع، و«مستنتج» استنتاج يحتاج إلى نظرتك، و«غير محسوم» سيبقى سؤالًا مفتوحًا. إذا كان هناك شيء خاطئ أو ناقص فاطلب تعديله قبل أن توافق.', 'This is the draft you are approving: read it section by section. "Confirmed" has evidence in the project files, "inferred" is a deduction worth your eye, and "unresolved" stays an open question. Ask for changes before you approve if something is wrong or missing.')
      : A('هذه آخر مسودة سجّلها الوكيل. ما زالت قيد التعديل.', 'This is the last draft the agent recorded. It is still being revised.');
    const decide = waiting && !readOnly ? baselineDecision(it, b) : '';
    const statusById = new Map(b.facts.map((f) => [f.id, f.status]));
    const briefHtml = b.brief ? briefBlock(b.brief, { statusOf: (id) => statusById.get(id), factAttr: (id) => `data-brief-fact="${esc(id)}"`, wrong: waiting && !readOnly, built: builtWith(), coverage: { declared: b.gaps ? b.gaps.coverageDeclared : Boolean(b.coverage), inspected: b.coverage?.inspected?.length ?? 0, sampled: b.coverage?.sampled?.length ?? 0, notInspected: b.limitations.length } }) : '';
    const areasHtml = `${areas.map(({ area, facts }) => `<details class="bdarea" data-sx="bd:${esc(it.id)}:${esc(area)}" ${sxOpen(`bd:${it.id}:${area}`, !approved)}><summary><b>${L(BASELINE_AREA[area] ?? { ar: area, en: area })}</b> <span class="tiny muted">${facts.length}</span></summary><ul class="aclist bdfacts">${facts.map(fact).join('')}</ul></details>`).join('')}`;
    const limitsHtml = `${b.limitations.length ? `<details class="bdarea" data-sx="bd:${esc(it.id)}:limits" ${sxOpen(`bd:${it.id}:limits`, !approved)}><summary><b>${A('ما لم يستطع الوكيل فحصه', 'What the agent could not inspect')}</b> <span class="tiny muted">${b.limitations.length}</span></summary><ul class="aclist bdfacts">${b.limitations.map((x) => `<li><span class="grow"><span dir="auto">${esc(x.summary)}</span>${x.reason ? `<span class="tiny muted" dir="auto"> — ${esc(x.reason)}</span>` : ''}</span></li>`).join('')}</ul><p class="tiny muted">${A('هذه حدود هذا الفحص فقط، ولا تُسجَّل أبدًا كمعلومات عن المشروع.', 'These are limits of this discovery only; they are never recorded as project facts.')}</p></details>` : ''}`;
    const allFacts = `${areasHtml}${limitsHtml}`;
    // PF-0153: what the agent proposes to start with is part of what is reviewed.
    const proposed = !approved && b.suggestions?.length ? `<div class="bdsugg" data-draft-suggestions><h4>${A('مهام أولى مقترحة (تظهر لك بعد الموافقة؛ لا يُنشأ منها شيء تلقائيًا)', 'Suggested first tasks (offered to you after approval; nothing is created automatically)')}</h4><ul class="brieflist">${b.suggestions.map((x) => `<li><span class="grow" dir="auto"><b>${esc(x.title)}</b> <span class="tiny muted">${A('السبب:', 'Why:')} ${esc(x.why)}</span></span><span class="briefrefs">${(x.facts ?? []).map((id) => `<button type="button" class="briefref ltr" data-brief-fact="${esc(id)}">${esc(id)}</button>`).join('')}${(x.limitations ?? []).map((id) => `<span class="briefref ltr off">${esc(id)}</span>`).join('')}</span></li>`).join('')}</ul></div>` : '';
    return `<section class="panel bdraft" id="baseline-draft" data-baseline-draft="${esc(b.status)}"><div class="row"><h2 class="grow">${approved ? A('فهم المشروع المعتمد', 'Approved project understanding') : A('مسودة فهم المشروع', 'Project understanding draft')} <span class="muted">(${b.facts.length})</span></h2>${chips}</div>
      <p class="small muted">${lead}</p>
      ${briefHtml ? `${briefHtml}${proposed}<details class="bdall" data-brief-all data-sx="bd:${esc(it.id)}:all" ${sxOpen(`bd:${it.id}:all`, false)}><summary><b>${A(`كل المعلومات مع أدلتها (${b.facts.length})`, `All ${b.facts.length} facts with their evidence`)}</b></summary>${allFacts}</details>` : `${proposed}${allFacts}`}${decide}</section>`;
  }

  // PF-0152: the Project Brief — what the developer reads first. It is a view of facts: every
  // line names the facts it rests on (opened with one click), a line resting only on inferred
  // facts says so, and a line whose facts need care in project memory is marked.
  const BRIEF_TITLE = { users: { ar: 'من يستخدمه', en: 'Who uses it' }, capabilities: { ar: 'ما يفعله اليوم', en: 'What it does today' }, components: { ar: 'أجزاؤه الرئيسية', en: 'Its major parts' }, worthKnowing: { ar: 'يستحق أن تعرفه', en: 'Worth knowing' } };
  // brief: { summary, users, capabilities, components, worthKnowing }; opts.statusOf(id) → the
  // cited fact's status in a draft; opts.factHref(id) → where a fact opens; opts.wrong: offer
  // "this is wrong" (while the draft waits for the developer's decision).
  function briefBlock(brief, { statusOf = null, factAttr = () => '', wrong = false, built = [], coverage = null, heading = null } = {}) {
    if (!brief?.summary && !Object.keys(BRIEF_TITLE).some((k) => brief?.[k]?.length)) return '';
    const cites = (line) => (line.facts ?? []).map((id) => `<button type="button" class="briefref ltr" ${factAttr(id)} title="${A('افتح المعلومة والدليل', 'Open the fact and its evidence')}">${esc(id)}</button>`).join('') + (Array.isArray(line.limitations) ? line.limitations.map((id) => `<span class="briefref ltr off">${esc(id)}</span>`).join('') : line.limitations ? `<span class="tiny muted">${A('من حدود الفحص', 'from the discovery limits')}</span>` : '');
    const tags = (line) => {
      const inferred = statusOf && (line.facts ?? []).length && line.facts.every((id) => statusOf(id) === 'inferred');
      return `${inferred ? `<span class="chip wait tiny" title="${A('مبني على استنتاج، وليس على دليل مباشر', 'Rests on a deduction, not on direct evidence')}">${A('مستنتج', 'inferred')}</span>` : ''}${line.care === 'disputed' ? `<span class="chip you tiny">${A('عليه خلاف', 'disputed')}</span>` : line.care === 'may-be-stale' ? `<span class="chip wait tiny" title="${A('الملفات التي تثبته تغيّرت؛ قد يحتاج مراجعة', 'The files that back it changed; it may need a second look')}">${A('قد يكون قديمًا', 'may be out of date')}</span>` : ''}`;
    };
    const line = (entry) => `<span class="grow" dir="auto">${esc(entry.text)}</span>${tags(entry)}<span class="briefrefs">${cites(entry)}</span>${wrong ? `<button type="button" class="linkbtn tiny" data-brief-wrong="${esc(entry.text)}">${A('غير صحيح؟', 'Not right?')}</button>` : ''}`;
    const list = (key) => (brief[key]?.length ? `<div class="briefsec"><h4>${L(BRIEF_TITLE[key])}</h4><ul class="brieflist">${brief[key].map((entry) => `<li>${line(entry)}</li>`).join('')}</ul></div>` : '');
    const cover = coverage ? `<p class="tiny muted briefcover" data-brief-coverage>${coverage.declared === false ? A('الوكيل لم يحدد ما قرأه من المشروع.', 'The agent did not declare what it read.') : A(`قُرئ ${coverage.inspected} جزء مباشرة · ${coverage.sampled} بالعيّنة`, `${coverage.inspected} area${coverage.inspected === 1 ? '' : 's'} read directly · ${coverage.sampled} sampled`)}${coverage.notInspected ? ` · <b>${A(`${coverage.notInspected} لم يُفحص`, `${coverage.notInspected} not inspected`)}</b>` : ''}</p>` : '';
    return `<div class="brief" data-brief>${heading ? `<h3 class="briefhead">${heading}</h3>` : ''}
      ${brief.summary ? `<p class="briefsum">${line(brief.summary)}</p>` : ''}
      <div class="briefgrid">${list('users')}${list('capabilities')}${list('components')}${list('worthKnowing')}</div>
      ${built.length ? `<p class="small briefbuilt"><span class="muted">${A('مبني بـ', 'Built with')}:</span> <span class="ltr">${built.map(esc).join(' · ')}</span> <span class="tiny muted">${A('(من ملفات المشروع)', '(from the project files)')}</span></p>` : ''}${cover}</div>`;
  }
  // The main stack names, from repository evidence (never written in the brief).
  const builtWith = () => (projectOverview?.pid === pid ? (projectOverview.data?.stack?.entries ?? []).filter((e) => ['framework', 'runtime', 'database', 'service'].includes(e.kind)).map((e) => `${e.component}${e.declared ? ` ${String(e.declared).replace(/^[\^~>=<\s]+/, '').split('.')[0]}` : ''}`).filter((v, i, all) => all.indexOf(v) === i).slice(0, 6) : []);

  // PF-0153: what to start with once the understanding is approved — the developer's own first
  // request, then up to three suggestions the agent recorded with the understanding, each with
  // its reason and the facts it rests on. A click only fills Create Work. A suggestion that
  // matches existing work is not shown; with nothing reliable to suggest it says so.
  const sameTask = (a, b) => { const norm = (v) => String(v ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); const x = norm(a); const y = norm(b); return Boolean(x) && (x === y || (x.length > 12 && (y.startsWith(x) || x.startsWith(y)))); };
  function firstTasksPanel({ always = false } = {}) {
    const ft = projectOverview?.pid === pid ? projectOverview.data?.firstTasks : null;
    if (!ft || readOnly) return '';
    const others = items().filter((it) => it.id !== ft.baselineId);
    // On the Workspace it is a first-hour help: it steps aside once other work exists.
    if (!always && others.length) return '';
    const taken = (text) => others.some((it) => sameTask(it.title, text));
    const request = ft.request && !taken(ft.request) ? ft.request : null;
    const list = (ft.suggestions ?? []).filter((x) => !taken(x.title) && !(request && sameTask(request, x.title)));
    const blocked = createBlockedReason();
    const go = (text, label) => `<button type="button" class="btn sm ${label ? '' : 'go'}" data-first-task="${esc(text)}" ${blocked ? `disabled title="${esc(blocked)}"` : ''}>${label ?? A('أنشئ', 'Create…')}</button>`;
    const care = (x) => (x.care === 'disputed' ? `<span class="chip you tiny">${A('عليه خلاف', 'disputed')}</span>` : x.care === 'may-be-stale' ? `<span class="chip wait tiny">${A('قد يكون قديمًا', 'may be out of date')}</span>` : '');
    const refs = (x) => `${(x.facts ?? []).map((id) => `<span class="briefref ltr">${esc(id)}</span>`).join('')}${x.limitations ? `<span class="tiny muted">${A('من حدود الفحص', 'from the discovery limits')}</span>` : ''}`;
    const rows = [
      request ? `<li data-first-request><span class="grow"><b dir="auto">${esc(request)}</b><span class="tiny muted ftwhy">${A('طلبك الأول عند إضافة المشروع.', 'Your own first request, from when you added the project.')}</span></span>${go(request)}</li>` : '',
      ...list.map((x) => `<li data-first-suggestion><span class="grow"><b dir="auto">${esc(x.title)}</b>${care(x)}<span class="tiny muted ftwhy" dir="auto">${A('السبب:', 'Why:')} ${esc(x.why)} <span class="briefrefs">${refs(x)}</span></span></span>${go(`${x.title}\n\n${x.why}`)}</li>`)
    ].filter(Boolean);
    const own = `<button type="button" class="btn sm ghost" data-first-task="" ${blocked ? `disabled title="${esc(blocked)}"` : ''}>${A('اكتب مهمتك أنت', 'Write your own task')}</button>`;
    return `<section class="panel firsttasks" data-first-tasks aria-labelledby="ft-h"><h2 id="ft-h">${A('ابدأ من هنا', 'Start here')}</h2>
      ${rows.length ? `<p class="small muted">${A('اقتراحات مبنية على ما وُجد في المشروع. الضغط يملأ نموذج «مهمة جديدة» فقط؛ لا يُنشأ شيء قبل أن تراجعه وتضغط إنشاء.', 'Suggestions based on what was found in the project. A click only fills the Create work form; nothing is created until you review it and press Create.')}</p><ol class="ftlist">${rows.join('')}</ol>`
        : `<p class="small muted" data-first-empty>${A('لا توجد اقتراحات موثوقة من فهم المشروع. ابدأ بالمهمة التي تريدها.', 'There are no reliable suggestions from the project understanding. Start with the task you have in mind.')}</p>`}
      <div class="row">${own}</div></section>`;
  }

  // PF-0147: approve the project understanding, or ask for changes, here. The decision is
  // Core's own `baseline approve|feedback`; the draft's digest travels with it, so a draft that
  // changed, or one already decided elsewhere, is refused with nothing recorded.
  let bdecide = null; // { id, note, confirmed, ack, error, stale, busy, requestId }
  const newDecision = (id) => ({ id, note: '', confirmed: false, ack: false, error: null, stale: false, busy: false, requestId: newRequestId() });
  function baselineGapText(b) {
    const g = b.gaps ?? {};
    const parts = [];
    if (g.notInspected) parts.push(A(`${g.notInspected} جزء لم يُفحص`, `${g.notInspected} area(s) were not inspected`));
    if (g.unresolved) parts.push(A(`${g.unresolved} معلومة غير محسومة`, `${g.unresolved} fact(s) are not settled`));
    if (g.coverageDeclared === false) parts.push(A('الوكيل لم يحدد ما قرأه من المشروع', 'the agent did not declare what it read'));
    return parts.join(A('، و', ', and '));
  }
  function baselineDecision(it, b) {
    if (!bdecide || bdecide.id !== it.id) bdecide = newDecision(it.id);
    const st = bdecide;
    const gaps = baselineGapText(b);
    const ready = st.note.trim() && st.confirmed && !st.busy;
    return `<form class="bdecide" data-baseline-form data-baseline-item="${esc(it.id)}" data-digest="${esc(b.digest ?? '')}" ${gaps ? 'data-gaps' : ''}>
      <h3>${A('قرارك', 'Your decision')}</h3>
      ${gaps ? `<p class="small bdgaps" role="note">${A('هذه المسودة غير مكتملة:', 'This draft is not complete:')} ${esc(gaps)}. ${A('يمكنك الموافقة عليها كما هي، أو طلب استكمالها.', 'You can approve it as it is, or ask for it to be completed.')}</p>` : ''}
      <label class="fld">${A('ملاحظة القرار (مطلوبة)', 'Decision note (required)')}<textarea name="note" rows="2" maxlength="10000" required dir="auto">${esc(st.note)}</textarea></label>
      <label class="small optin"><input type="checkbox" name="confirmed" ${st.confirmed ? 'checked' : ''}> <b>${A('راجعت فهم المشروع، وهذا قراري', 'I reviewed this project understanding, and this is my decision')}</b></label>
      ${gaps ? `<label class="small optin"><input type="checkbox" name="ack" ${st.ack ? 'checked' : ''}> ${A(`أوافق مع العلم بأن ${esc(gaps)}`, `I approve knowing that ${esc(gaps)}`)}</label>` : ''}
      <p class="tiny muted">${A('يُسجَّل كقرار من الكونسول: الهوية غير متحقق منها. الموافقة تجعل هذه المعلومات ذاكرة المشروع.', 'Recorded as a console decision: identity not verified. Approving makes these facts the project memory.')}</p>
      ${st.error ? `<div class="errbar small" role="alert"><pre>${esc(st.error)}</pre>${st.stale ? `<button type="button" class="btn sm" data-baseline-reload>${A('حمّل المسودة من جديد', 'Reload the draft')}</button>` : ''}</div>` : ''}
      <div class="row bdfoot"><button type="button" class="btn go" data-baseline-decide="approve" ${ready && (!gaps || st.ack) ? '' : 'disabled'}>${st.busy ? A('جارٍ التسجيل…', 'Recording…') : A('وافق على فهم المشروع', 'Approve understanding')}</button><button type="button" class="btn" data-baseline-decide="request_changes" ${ready ? '' : 'disabled'}>${A('اطلب تعديلات', 'Request changes')}</button><span class="grow"></span>${agentsOn ? `<button type="button" class="linkbtn" data-chat-item="${esc(it.id)}">${A('أو ناقشها مع الوكيل', 'Or discuss it with the agent')}</button>` : ''}</div></form>`;
  }
  // Typing and ticking keep their state across re-renders, and only the buttons are updated.
  function baselineInput(form) {
    if (!bdecide) return;
    bdecide.note = form.querySelector('[name="note"]').value;
    bdecide.confirmed = form.querySelector('[name="confirmed"]').checked;
    bdecide.ack = Boolean(form.querySelector('[name="ack"]')?.checked);
    const ready = bdecide.note.trim() && bdecide.confirmed && !bdecide.busy;
    form.querySelector('[data-baseline-decide="approve"]').disabled = !(ready && (!form.hasAttribute('data-gaps') || bdecide.ack));
    form.querySelector('[data-baseline-decide="request_changes"]').disabled = !ready;
  }
  async function submitBaseline(form, decision) {
    const st = bdecide;
    if (!st || st.busy) return;
    const id = form.dataset.baselineItem;
    st.busy = true; st.error = null; st.stale = false; render();
    try {
      await post(`/api/p/${pid}/work/${encodeURIComponent(id)}/gates/baseline/decision`, JSON.stringify({ decision, note: st.note, confirmed: true, acknowledgedGaps: st.ack, digest: form.dataset.digest, requestId: st.requestId }), { 'Content-Type': 'application/json' });
      const note = st.note.trim();
      bdecide = null;
      toast(`✓ ${decision === 'approve' ? A('تمت الموافقة على فهم المشروع، وأصبح ذاكرة المشروع.', 'Project understanding approved; it is now the project memory.') : A('تم تسجيل طلب التعديلات.', 'Changes requested.')} <span class="tiny">${A('(من الكونسول، الهوية غير متحقق منها)', '(console, identity not verified)')}</span>`);
      await refresh();
      // The agent ended its turn before this decision: a ready message tells it to revise.
      // Nothing is sent until the developer presses Send.
      if (decision === 'request_changes' && agentsOn && !readOnly) {
        agentDraft = A(`طلبت تعديلات على مسودة فهم المشروع: ${note}\nعدّلها واعرضها عليّ للمراجعة.`, `I requested changes to the project-understanding draft: ${note}\nRevise it and bring it back for review.`);
        toggleChat(true);
      }
    } catch (e) {
      st.busy = false; st.error = why(e); st.stale = e.code === 'STALE'; render();
    }
  }

  // ---------- PF-0191 (stage 4): Control Room+ work item — list pane, now banner, checkpoint trace ----------
  // Built only from what the console already reads: the snapshot's items, and the work detail's
  // checkpoints {skill, station, status, startedAt, completedAt, summary}, review gates {gate,
  // status, requestedAt, respondedAt, provenance}, verification runs {id, success, at} and its
  // history. The records keep no actor, so no row names one; a gate decided from the console says
  // so (its recorded provenance). Times come from the records; a row without one draws no bar.
  let ilq = ''; // the list pane's filter (this browser tab only)
  const ITEM_ORDER = { you: 0, fail: 1, active: 2, paused: 3, held: 4, new: 5, done: 6, closed: 7 };
  // The project's work beside the item: the open item is marked, ↑/↓ move between rows.
  function itemListPane(cur) {
    const q = ilq.trim().toLowerCase();
    // PF-0203: the side list is the open work (and the item on screen), most urgent first.
    const all = items().filter((it) => it.id === cur || !(['done', 'closed'].includes(it.state) || it.lifecycle?.state === 'closed')).slice().sort((a, b) => (ITEM_ORDER[a.state] ?? 9) - (ITEM_ORDER[b.state] ?? 9) || String(b.lastActivityAt ?? '').localeCompare(String(a.lastActivityAt ?? '')) || String(b.id).localeCompare(String(a.id)));
    const shown = all.filter((it) => !q || `${it.id} ${it.title}`.toLowerCase().includes(q));
    const row = (it) => `<li><a class="wrow ${it.id === cur ? 'on' : ''}" href="#/item/${encodeURIComponent(it.id)}" data-ilist-item="${esc(it.id)}" ${it.id === cur ? 'aria-current="page"' : ''}><span class="w-g s-${esc(it.state)}" aria-hidden="true">${ROW_GLYPH[it.state] ?? '·'}</span><span class="w-main"><span class="w-t" dir="auto">${esc(it.title)}</span><span class="w-s">${wcode(it.id)} · ${L(TYPE[it.type] ?? { ar: '—', en: '—' })} · ${esc(stName(curIndex(it)))}</span><span class="w-l s-${esc(it.state)}">${L(STATE[it.state] ?? { ar: esc(it.state), en: esc(it.state) })}</span></span></a></li>`;
    return `<nav class="ilist card" aria-label="${A('المهام', 'Work items')}" data-ilist><div class="il-h"><div class="il-t"><span>${A('العمل المفتوح', 'Open work')} · <bdi>${esc(snap?.project?.name ?? '')}</bdi></span><span class="cnt">${shown.length === all.length ? all.length : `${shown.length}/${all.length}`}</span></div><input type="search" data-ilq value="${esc(ilq)}" placeholder="${A('ابحث بالعنوان أو الرقم…', 'Filter by title or ID…')}" aria-label="${A('ابحث في المهام', 'Filter work items')}"></div>
      ${shown.length ? `<ul class="wlist">${shown.map(row).join('')}</ul>` : `<p class="small muted il-empty">${A('لا توجد مهمة مطابقة.', 'No matching work item.')}</p>`}<a class="il-all tiny" href="#/lines">${A('كل المهام، ومنها المنتهية', 'All work, including finished')} ${fwd()}</a></nav>`;
  }
  // The title, the type, scope and state, and the way back to the list.
  function itemHead(it) {
    return `<header class="ihd"><nav class="crumb" aria-label="${A('مسار التنقل', 'Breadcrumb')}"><a href="#/lines" class="ih-back">${lang === 'ar' ? '→' : '←'} ${A('العمل', 'Work')}</a><span aria-hidden="true">/</span>${wcode(it.id)}<button type="button" class="ibtn sm" data-copy="${esc(it.id)}" data-copy-what="id" title="${A('انسخ رقم المهمة', 'Copy the work item ID')}" aria-label="${A('انسخ رقم المهمة', 'Copy the work item ID')}">⧉</button>${it.stage ? `<span aria-hidden="true">·</span><code class="ltr ih-stage">${esc(it.stage)}</code>` : ''}</nav>
      <div class="ih-row"><h1 id="page-h" dir="auto">${esc(it.title)}</h1><div class="ih-tags"><span class="tag">${L(TYPE[it.type] ?? { ar: 'لم تُصنَّف بعد', en: 'unclassified' })}</span>${it.scope ? `<span class="tag ltr">${esc(it.scope)}</span>` : ''}${chip(it.state)}</div></div></header>`;
  }
  // One line: whose turn it is and what is happening (the recorded next step), with the main action.
  function nowBanner(it, d) {
    const ag = agentOnItem(it);
    const prov = agentsOn && agent?.pid === pid ? agent.session?.provider : null;
    const done = it.state === 'done';
    const tone = done ? 'ok' : it.lifecycle ? 'mute' : it.waitingFor || ag === 'approval' || ag === 'reply' ? 'you' : it.state === 'fail' ? 'fail' : 'work';
    const who = done ? `✓ ${A('تمت', 'Done')}` : it.lifecycle ? `‖ ${L(STATE[it.state] ?? STATE.held)}` : tone === 'you' ? `◆ ${A('دورك', 'Your turn')}` : tone === 'fail' ? `✕ ${A('تحتاج إصلاحًا', 'Needs a fix')}` : ag === 'working' && PROVIDER[prov] ? `● ${PROVIDER[prov]}` : `● ${A('دور الوكيل', 'Agent\'s turn')}`;
    const text = done ? `${A('تم التحقق منها وأُغلقت في YallaFlow.', 'Verified and closed in YallaFlow.')}${it.latestVerification ? ` ${wcode(it.latestVerification.id)}` : ''}`
      : !it.waitingFor && ag === 'approval' ? A('الوكيل ينتظر إذنك في المحادثة قبل أن يكمل.', 'The agent waits for your permission in the conversation before it continues.')
      : !it.waitingFor && ag === 'reply' ? A('أنهى الوكيل هذا الجزء وينتظر ردك.', 'The agent finished this part and waits for your reply.')
      : iso(nowText(it));
    const chatOk = agentsOn && !readOnly && !it.lifecycle && !done;
    const chatLabel = ag ? A('افتح المحادثة', 'Open the conversation') : A('تابع مع الوكيل', 'Continue with the agent');
    let primary = '';
    if (it.waitingFor?.kind === 'review' && !readOnly) primary = `<button type="button" class="btn you" data-gate="${esc(it.waitingFor.gate)}" data-gate-item="${esc(it.id)}">${A('راجع وقرّر…', 'Review and decide…')}</button>`;
    else if (it.waitingFor?.kind === 'question' && itemActions(it).includes('answer')) primary = `<button type="button" class="btn you" data-act="answer" data-act-item="${esc(it.id)}">${A('أجب…', 'Answer…')}</button>`;
    else if (it.waitingFor?.kind === 'baseline' && d?.baseline?.facts?.length) primary = `<button type="button" class="btn you" data-scroll-to="baseline-draft">${A('راجع المسودة', 'Review the draft')}</button>`;
    else if (it.state === 'fail' && d?.verification?.length) primary = `<button type="button" class="btn" data-dtab="ver" data-jump>${A('اعرض الفحص الفاشل', 'See the failed check')}</button>`;
    const chat = chatOk ? `<button type="button" class="btn ${primary ? 'ghost' : 'go'}" data-chat-item="${esc(it.id)}">${ic('chat')}${chatLabel}</button>` : '';
    const hint = done ? '' : chatOk ? `${A('أو من نافذة الأوامر:', 'or in a terminal:')} <b dir="ltr">continue ${esc(it.id)}</b>` : `${A('تابع من Claude Code أو Codex: قل للوكيل', 'Continue in Claude Code or Codex: ask your agent to')} <b dir="ltr">continue ${esc(it.id)}</b>`;
    const blocker = it.blocker && !it.waitingFor && !done && nowText(it) !== blockerText(it.blocker) ? `<p class="tiny muted nb-x">${A('العائق حسب YallaFlow:', 'Blocker per YallaFlow:')} ${iso(it.blocker)}</p>` : '';
    return `<section class="nowbar t-${tone}" aria-label="${A('الآن', 'Now')}" data-now="${tone}"><span class="nb-who">${who}</span><p class="nb-t" dir="auto">${text}</p><div class="nb-a">${primary}${chat}<button type="button" class="btn ghost sm" data-dev>${A('الأمر', 'Command')}</button></div>${hint ? `<p class="tiny muted nb-x">${hint}</p>` : ''}${blocker}</section>`;
  }
  // The stations with the current one marked (text, not colour alone).
  function stationChips(it) {
    const cur = it.state === 'done' ? 5 : curIndex(it);
    return `<ol class="stchips" aria-label="${A('المحطات', 'Stations')}">${ST.map((st, i) => {
      const s = it.stations?.[i]?.status;
      // PF-0194: before classification nothing is known to be skipped yet.
      const k = s === 'done' ? 'done' : i === cur ? 'cur' : s === 'na' && it.type ? 'na' : 'todo';
      return `<li class="${k}" ${k === 'cur' ? 'aria-current="step"' : ''}><span class="ch-g" aria-hidden="true">${{ done: '✓', cur: '●', na: '–', todo: '○' }[k]}</span>${L(st.name)}<span class="sr-only"> · ${{ done: A('تمت', 'done'), cur: A('الحالية', 'current'), na: A('غير مطلوبة', 'not needed'), todo: it.type ? A('لم تبدأ', 'not started') : A('لم تُحدَّد بعد', 'not decided yet') }[k]}</span></li>`;
    }).join('')}</ol>`;
  }
  const GATE_STATION = { discovery: 'understand', clarification: 'understand', design: 'decide', specification: 'decide', plan: 'decide', decomposition: 'decide', implementation: 'change', verification: 'verify' };
  // The trace's rows, grouped by station (0–4; -1 for lifecycle events), each from one record.
  function traceRows(d) {
    const T = (v) => { const t = Date.parse(v ?? ''); return Number.isFinite(t) ? t : null; };
    const cps = d?.checkpoints ?? [];
    const rows = [];
    cps.forEach((c, order) => {
      const start = T(c.startedAt) ?? T(c.completedAt);
      const end = c.status === 'completed' ? T(c.completedAt) ?? start : null;
      rows.push({ kind: 'checkpoint', station: stIndex(c.station), code: c.skill, status: c.status, start, end, live: c.status === 'in_progress' && start !== null, tone: c.status === 'completed' ? 'done' : c.status === 'in_progress' ? 'work' : c.status === 'blocked' ? 'fail' : 'todo', text: c.summary ?? '', at: T(c.completedAt) ?? T(c.startedAt), order });
    });
    for (const g of d?.gates ?? []) {
      const waiting = g.status === 'awaiting_review';
      const start = T(g.requestedAt) ?? T(g.respondedAt);
      rows.push({ kind: 'gate', station: stIndex(GATE_STATION[g.gate] ?? cps.find((c) => c.skill === g.gate)?.station ?? ''), code: g.gate, status: g.status, start, end: waiting ? null : T(g.respondedAt) ?? start, live: waiting && start !== null, waiting, tone: waiting ? 'you' : g.status === 'approved' ? 'done' : 'paused', console: g.provenance?.via === 'console', text: '', at: waiting ? start : T(g.respondedAt) ?? start, order: 1000 });
    }
    for (const v of d?.verification ?? []) { const at = T(v.at); rows.push({ kind: 'verification', station: stIndex('verify'), code: v.id, status: v.success ? 'passed' : 'failed', start: at, end: at, point: true, tone: v.success ? 'done' : 'fail', text: v.command ?? '', at, order: 2000 }); }
    for (const h of d?.history ?? []) {
      const at = T(h.at);
      if (at === null) continue;
      rows.push({ kind: 'history', sub: h.kind, station: h.kind === 'revision' ? stIndex(cps.find((c) => c.skill === h.skill)?.station ?? '') : -1, code: h.kind === 'revision' ? h.skill : h.kind, start: at, end: at, point: true, tone: 'paused', text: h.reason ?? '', from: h.from ?? null, to: h.to ?? null, at, order: 3000 });
    }
    const rank = (i) => (i < 0 ? 9 : i);
    return rows.sort((a, b) => rank(a.station) - rank(b.station) || (a.start ?? Infinity) - (b.start ?? Infinity) || a.order - b.order);
  }
  const traceClock = (t, long) => new Date(t).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', long ? { weekday: 'short', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });
  function traceRowText(r) {
    const cut = (s, n = 140) => (s.length > n ? `${s.slice(0, n)}…` : s);
    if (r.kind === 'checkpoint') return r.status === 'completed' ? `<span class="t-ok" aria-hidden="true">✓</span> ${r.text ? iso(cut(r.text)) : A('سُجّلت', 'recorded')}` : r.status === 'in_progress' ? `<span class="t-work" aria-hidden="true">●</span> ${r.text ? iso(cut(r.text)) : A('جارية', 'in progress')}` : r.status === 'blocked' ? `<span class="t-fail" aria-hidden="true">✕</span> ${A('متعطّلة', 'blocked')}${r.text ? ` · ${iso(cut(r.text))}` : ''}` : `<span class="muted">${A('لم تبدأ بعد', 'not started yet')}</span>`;
    if (r.kind === 'gate') {
      const g = L(GATE_AR[r.code] ?? { ar: esc(r.code), en: esc(r.code) });
      const via = r.console ? ` <span class="muted">· ${A('من الكونسول، الهوية غير متحقق منها', 'from the console, identity not verified')}</span>` : '';
      return r.waiting ? `<span class="t-you" aria-hidden="true">◆</span> ${A(`بوابة ${g} — بانتظار قرارك`, `${g} gate — waiting for your decision`)}` : r.status === 'approved' ? `<span class="t-ok" aria-hidden="true">✓</span> ${A(`تمت الموافقة على بوابة ${g}`, `${g} gate approved`)}${via}` : `<span class="t-you" aria-hidden="true">↩</span> ${A(`طُلبت تعديلات في بوابة ${g}`, `Changes requested at the ${g} gate`)}${via}`;
    }
    if (r.kind === 'verification') return `<span class="${r.status === 'passed' ? 't-ok' : 't-fail'}" aria-hidden="true">${r.status === 'passed' ? '✓' : '✕'}</span> ${wcode(r.code)} ${r.status === 'passed' ? A('نجح', 'passed') : A('فشل', 'failed')}${r.text ? ` <span class="muted ltr">${esc(cut(r.text, 70))}</span>` : ''}`;
    if (r.sub === 'revision') return `↩ ${A('رجوع', 'Handed back')} <span class="ltr">${esc(r.from ?? '')} → ${esc(r.to ?? '')}</span>${r.text ? `: ${iso(cut(r.text))}` : ''}`;
    return `${esc(r.code)}${r.text ? `: ${iso(cut(r.text))}` : ''}`;
  }
  // Recorded rows on one time axis (inline-start is the start, so Arabic mirrors it). Phones get
  // the same rows stacked, with the text under a short bar.
  function traceView(it, d) {
    const rows = traceRows(d);
    if (!rows.length) return `<p class="tr-empty small muted">${it.routing === 'pending' ? A('الطلب لم يُصنَّف بعد؛ نقاط التحقق تظهر بعد تصنيفه.', 'This request is not classified yet; its checkpoints appear once it is.') : A('لا توجد نقاط تحقق مسجّلة بعد.', 'No checkpoint is recorded yet.')}</p>`;
    const now = Date.now();
    const times = rows.flatMap((r) => [r.start, r.end]).filter((t) => t !== null);
    const open = it.state !== 'done' && !it.lifecycle;
    let end = times.length ? Math.max(...times, open ? now : -Infinity) : now;
    let begin = times.length ? Math.min(...times) : now;
    if (end - begin < 30 * 60e3) begin = end - 30 * 60e3;
    const span = end - begin;
    const long = span > 20 * 3600e3;
    const pos = (t) => (Math.min(Math.max(t - begin, 0), span) / span) * 100;
    const ticks = [0, 1 / 3, 2 / 3, 1].map((f, i) => `<span>${i === 3 && open ? A('الآن', 'now') : esc(traceClock(begin + f * span, long))}</span>`).join('');
    const seen = new Set();
    const body = rows.map((r) => {
      const first = !seen.has(r.station);
      seen.add(r.station);
      const name = r.station >= 0 ? `<button type="button" class="tr-st" data-art="${r.station}" title="${A('افتح ما سُلِّم في هذه المحطة', 'Open what this station handed off')}">${L(ST[r.station].name)}</button>` : `<span class="tr-st">${r.kind === 'history' ? A('دورة الحياة', 'Lifecycle') : A('أخرى', 'Other')}</span>`;
      let bar = '';
      let txtPos = 'inset-inline-start:0%';
      if (r.start !== null) {
        const a = pos(r.start);
        const b = pos(r.live || r.end === null ? now : r.end);
        bar = `<span class="tr-bar t-${r.tone} ${r.point ? 'pt' : ''} ${r.live ? 'live' : ''} ${r.waiting ? 'waiting' : ''}" style="inset-inline-start:${a.toFixed(2)}%;inline-size:${Math.max(b - a, r.point ? 0 : 1.2).toFixed(2)}%"></span>`;
        txtPos = a > 55 ? `inset-inline-end:${(100 - Math.max(b, a)).toFixed(2)}%;text-align:end` : `inset-inline-start:${a.toFixed(2)}%`;
      }
      const when = r.at !== null ? ` <span class="muted tr-at">· ${esc(traceClock(r.at, long))}</span>` : '';
      return `<div class="tr-row k-${r.kind} ${first ? 'g1' : ''}" data-trace-kind="${r.kind}"><div class="tr-lab">${first ? name : ''}<code class="tr-code ltr" title="${esc(r.code)}">${esc(r.code)}</code></div><div class="tr-track">${bar}<span class="tr-txt" style="${txtPos}">${traceRowText(r)}${when}</span></div></div>`;
    }).join('');
    return `<div class="trace" role="group" aria-label="${A('أثر نقاط التحقق', 'Checkpoint trace')}"><div class="tr-axis" aria-hidden="true"><div></div><div class="tr-ticks">${ticks}</div></div>${body}</div>`;
  }
  function tracePanel(it, d) {
    const i0 = curIndex(it);
    const headline = it.state === 'new' ? A('الطلب يدخل التدفق الآن', 'The request is entering the flow') : it.state === 'done' ? A('اكتملت كل المحطات وحُفظت المعرفة', 'Every station finished and knowledge saved') : `${stName(i0)} · ${L(STATE[it.state])}`;
    return `<section class="card trace-p" aria-labelledby="h-trace" data-trace><header class="tr-h"><h2 id="h-trace">${A('التقدم · أثر نقاط التحقق', 'Progress · checkpoint trace')}</h2>${stationChips(it)}<span class="tr-pct" title="${esc(formula())}"><b>${it.completion}%</b><span class="tr-meter" aria-hidden="true"><i style="inline-size:${it.completion}%"></i></span><span class="tr-hl">${headline}</span><span class="sr-only"> · ${formula()}</span></span></header>
      ${d ? traceView(it, d) : `<p class="tr-empty small muted">${A('جارٍ تحميل التفاصيل…', 'Loading details…')}</p>`}
      <p class="tr-note tiny muted">${A('من نقاط التحقق والبوابات وعمليات التحقق المسجّلة فقط. السجلات لا تحفظ من نفّذ كل خطوة.', 'Only recorded checkpoints, gates and verification runs. The records do not say who did each step.')}</p></section>`;
  }

  // ---------- item ----------
  let dtab = null; // null: Request for unclassified work, Delivery otherwise
  function viewItem(id) {
    const it = byId(id);
    const broken = (snap?.invalid ?? []).find((b) => b.id === id);
    if (!it && broken) return `<section class="errbar data" role="alert" style="margin-top:20px"><b><span class="ltr">${esc(id)}</span> — ${A('تعذّر التحقق من صحة سجلات هذه المهمة', 'This work item\'s records cannot be validated')}</b><p class="small ltr">${esc(broken.message)}</p><p class="tiny muted">${A('غير محسوبة في التدفق، ولم تتغيّر سجلاتها. شغّل yallaflow doctor في مجلد المشروع للتشخيص.', 'It is not counted in the Flow and its records were not changed. Run yallaflow doctor in the project folder for the diagnosis.')}</p></section><a href="#/lines">${A('كل العمل', 'All work')}</a>`;
    if (!it) return `<p class="muted" style="margin-top:30px">${A('هذه المهمة غير موجودة.', 'This work item does not exist.')} <a href="#/lines">${A('كل العمل', 'All work')}</a></p>`;
    const d = detail && detail.item.id === id ? detail : null;
    const actionCmd = it.waitingFor?.action ?? it.nextAction;
    // PF-0191 (stage 4): the list of work beside the detail (hidden below 1100 px), a header with
    // the type, scope and state, the "now" banner with the one main action, the checkpoint trace,
    // then the detail tabs. Every existing hook (gate dialog, answer, actions, sources) is kept.
    const chatcue = agentsOn && !readOnly && it.state !== 'done' && !it.lifecycle ? '' : `<div class="row chatcue"><button class="btn sm" data-chat-toggle aria-controls="chatwin">${ic('chat')}${A('اعمل على هذه المهمة مع الوكيل', 'Work on this item with the agent')}</button></div>`;
    // PF-0198 (REQ-005, direction B): a lifecycle rail (stations, then the other work), the content
    // in the centre, and a control column with the agent, execution, place and the item's actions.
    return `<div class="isplit ib"><div class="irail"><section class="irail-life" aria-labelledby="h-life"><h2 id="h-life" class="tiny muted">${A('دورة حياة المهمة', 'Lifecycle')}</h2>${stationChips(it)}</section>${itemListPane(it.id)}</div>${itemControl(it)}<div class="idetail">${itemHead(it)}${nowBanner(it, d)}${d ? requestCard(it, d) : ''}
      ${baselineDraft(it, d)}${d?.baseline?.status === 'approved' ? firstTasksPanel({ always: true }) : ''}${chatcue}
      ${tracePanel(it, d)}
      ${d ? detailsSection(it, d) : `<p class="muted" style="margin-top:20px">${A('جارٍ تحميل التفاصيل…', 'Loading details…')}</p>`}
      ${devPanel(A('أوامر هذه المهمة', 'Commands for this item'), [...(actionCmd ? [actionCmd] : []), `yallaflow guide ${it.id}`, `yallaflow work show ${it.id} --json`])}</div></div>`;
  }
  // PF-0203: what was asked, in full view under the next step — the developer's words and, for a
  // ticket pulled from a tracker, the ticket itself (read once from its preserved source).
  const ticketSrc = {}; // source id -> { data } | { error } | { loading: true }
  function ticketOf(d) {
    const key = d.tracker?.ticket?.key;
    const s = (d.sources ?? []).find((x) => (key && x.name === `tracker-api-${key}.json`) || /^tracker-api-.+\.json$/.test(x.name ?? ''));
    if (!s) return null;
    const got = ticketSrc[s.id];
    if (!got) {
      ticketSrc[s.id] = { loading: true };
      api(`/api/p/${pid}/sources/${encodeURIComponent(s.id)}/original`, 'blob').then((b) => b.text()).then((t) => { ticketSrc[s.id] = { data: JSON.parse(t)?.task ?? null }; }).catch((e) => { ticketSrc[s.id] = { error: e.message }; }).finally(() => { if (route().v === 'item') render(); });
      return { loading: true };
    }
    return got;
  }
  function requestCard(it, d) {
    const { mine, notes } = splitSetupNotes(d.request?.raw ?? '');
    const text = (mine || (notes ? '' : d.request?.raw) || '').trim();
    const tr = d.tracker && !d.tracker.error ? d.tracker : null;
    const tk = tr ? ticketOf(d) : null;
    const t = tk?.data;
    const long = (str) => (str.length > 480 ? `<details class="rq-long"><summary><p class="rq-text" dir="auto">${esc(str.slice(0, 480))}…</p><span class="linkbtn tiny">${A('اعرض النص كاملًا', 'Show the full text')}</span></summary><p class="rq-text" dir="auto">${esc(str)}</p></details>` : `<p class="rq-text" dir="auto">${esc(str)}</p>`);
    const facts = t ? [t.priority ? [A('الأولوية', 'Priority'), esc(t.priority)] : null, t.request_type ? [A('النوع', 'Type'), `<span class="ltr">${esc(t.request_type)}</span>`] : null, t.column?.name ? [A('العمود', 'Column'), esc(t.column.name)] : null, t.assignee ? [A('المسؤول', 'Assignee'), esc(t.assignee)] : null, t.labels?.length ? [A('الوسوم', 'Labels'), t.labels.map((l) => `<span class="tag">${esc(typeof l === 'string' ? l : l?.name ?? '')}</span>`).join(' ')] : null].filter(Boolean) : [];
    const comments = (t?.comments ?? []).slice(-3).reverse().map((c) => `<li><span class="tiny muted">${esc(c.by ?? '')}${c.at ? ` · ${esc(ago(c.at))}` : ''}</span><p class="small" dir="auto">${esc(c.body ?? '')}</p></li>`).join('');
    const ticket = !tr ? '' : `<div class="rq-ticket"><div class="rq-th"><span class="tag ltr">#${esc(String(tr.ticket.id))}</span><b dir="auto">${esc(t?.title ?? tr.ticket.title ?? '')}</b>${httpLink(tr.ticket.url) ? `<a class="tiny" href="${esc(httpLink(tr.ticket.url))}" target="_blank" rel="noopener noreferrer">${A('افتح في أداة التتبع ↗', 'Open in the tracker ↗')}</a>` : ''}</div>
      ${tk?.loading ? `<p class="tiny muted">${A('يقرأ التذكرة…', 'Reading the ticket…')}</p>` : tk?.error ? `<p class="tiny muted">${A('تعذّرت قراءة نص التذكرة المحفوظ.', 'The saved ticket text could not be read.')}</p>` : ''}
      ${facts.length ? `<dl class="gkv rq-facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}
      ${t?.description ? long(String(t.description)) : t ? `<p class="small muted">${A('لا وصف في التذكرة.', 'The ticket has no description.')}</p>` : ''}
      ${comments ? `<details class="rq-comments"><summary class="tiny">${A(`آخر التعليقات (${Math.min(3, t.comments.length)})`, `Latest comments (${Math.min(3, t.comments.length)})`)}</summary><ul>${comments}</ul></details>` : ''}</div>`;
    // A request that only repeats the item's title adds nothing above it.
    const own = text && text !== (t?.title ?? '') && text !== String(it.title ?? '').trim() ? text : '';
    if (!own && !ticket) return '';
    return `<section class="panel rq" aria-labelledby="h-rq"><h2 id="h-rq" class="rq-h">${tr ? A('الطلب والتذكرة', 'Request & ticket') : A('الطلب', 'Request')}</h2>${own ? long(own) : ''}${ticket}</section>`;
  }
  // PF-0198 (REQ-005/006): the control column — who works on the item and how, where (branch and
  // worktree, only when known), its queue position, then the item's existing actions.
  function itemControl(it) {
    const prov = itemProvider(it.id);
    const st = agentsOn ? agentState(it) : null;
    const s = agentsOn && agent?.pid === pid && agent.session?.workId === it.id ? agent.session : null;
    const pl = workPlace(it.id);
    const rows = [
      prov ? [A('الوكيل', 'Agent'), `${provChip(prov)}${st ? ` <span class="chip ${chatTone(st.tone)}"><i></i>${esc(st.label)}</span>` : ''}`] : agentsOn ? [A('الوكيل', 'Agent'), `<span class="muted">${A('لا جلسة على هذه المهمة', 'No session on this item')}</span>`] : null,
      s?.mode && MODE_LABEL[s.mode] ? [A('الوضع', 'Mode'), esc(L(MODE_LABEL[s.mode]))] : null,
      pl ? [A('الفرع ونسخة العمل', 'Branch & worktree'), placeTag(pl)] : null,
      it.type ? [A('النوع والحجم', 'Type & size'), `${esc(L(TYPE[it.type] ?? { ar: it.type, en: it.type }))}${it.scope ? ` · ${esc(it.scope)}` : ''}`] : null
    ].filter(Boolean);
    return `<aside class="ictl" aria-label="${A('التحكم في المهمة', 'Item controls')}"><section class="panel ictl-sec"><h2 class="tiny muted">${A('الوكيل والتنفيذ', 'Agent & execution')}</h2>
      ${rows.length ? `<dl class="gkv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}${queueLine(it)}
      ${agentsOn && canAct(pid) && !readOnly && it.state !== 'done' ? `<button type="button" class="btn sm" data-chat-item="${esc(it.id)}">${ic('chat')}${A('المحادثة', 'Conversation')}</button>` : ''}</section>
      ${actionBar(it, { banner: true })}</aside>`;
  }

  // ---------- Agent Workspace (v1.3.0, opt-in): one panel for every provider ----------
  // Controls come only from the provider's capability record; the bridge never claims more.
  let agentsOn = false;
  let agent = null; // { pid, status, events: [] }
  let agentDraft = '';
  let agentBusy = false;
  let agentError = null;
  let agentProvider = null;
  let agentMode = 'workspace-write';
  let agentLaunch = null;
  let agentTerminal = null; // PF-0134: { opened, terminal } or { error } after Connect
  const PROVIDER = { codex: 'Codex', claude: 'Claude Code' };
  const MODE_LABEL = {
    'read-only': { ar: 'للقراءة فقط: كل تغيير يطلب الإذن أولًا', en: 'Read-only: every change asks first' },
    // PF-0194: Codex still asks for anything beyond the project folder, and sometimes for a
    // command it judges needs more; the label no longer promises "without asking".
    'workspace-write': { ar: 'يعدّل ملفات المشروع، ويسأل قبل أي شيء خارجها', en: 'Edits project files; asks before anything beyond them' },
    default: { ar: 'يدوي: يطلب الإذن قبل الأفعال', en: 'Manual: asks before actions' },
    manual: { ar: 'يدوي: يطلب الإذن قبل الأفعال', en: 'Manual: asks before actions' },
    auto: { ar: 'تلقائي: Claude Code يوافق على أغلب الأفعال بنفسه', en: 'Auto: Claude Code approves most actions itself' },
    acceptEdits: { ar: 'يقبل التعديلات دون أن يسأل', en: 'Accepts edits without asking' },
    plan: { ar: 'تخطيط فقط', en: 'Plan only' },
    dontAsk: { ar: 'يرفض أي شيء يحتاج إلى إذن', en: 'Denies anything that needs approval' },
    bypassPermissions: { ar: 'يتخطى كل الأذونات: لن يرسل YallaFlow رسائل إلى هذه الجلسة', en: 'Skips every permission: YallaFlow will not send messages to this session' }
  };
  const isForbidden = (mode) => /full-access|bypass|dangerous|yolo|skip/i.test(String(mode ?? ''));
  const autoApproves = (mode) => ['workspace-write', 'auto', 'acceptEdits'].includes(mode);
  async function agentPost(action, body) {
    return post(`/api/p/${pid}/agent/${action}`, JSON.stringify(body ?? {}), { 'Content-Type': 'application/json' });
  }
  // PF-0112: every lane of every project in this console (the Agents view and its inbox).
  let execView = null;
  let execError = null;
  async function loadExecution() {
    if (!agentsOn) { execView = null; return; }
    try { execView = await api('/api/execution'); execError = null; await loadMerges(); } catch (e) { execError = e.message; }
  }
  // PF-0112 M1: choosing work for a queue (Work page) and the run sheet.
  let selecting = false;
  let selected = [];
  const selectable = (it) => it && !['done', 'closed', 'held'].includes(it.state);
  function queueOf(workId) {
    for (const lane of execView?.lanes ?? []) {
      if (lane.project !== pid) continue;
      for (const run of lane.runs) {
        if (run.mode === 'now' || ['finished', 'cancelled'].includes(run.state)) continue;
        const list = run.lanes[0].tasks;
        const index = list.findIndex((task) => task.workId === workId && !['done', 'failed', 'skipped', 'cancelled'].includes(task.state));
        if (index !== -1) return { run, task: list[index], position: index + 1, total: list.length };
      }
    }
    return null;
  }
  function selectionBar() {
    if (!selecting) return '';
    const n = selected.length;
    return `<div class="selbar" role="region" aria-label="${A('المهام المختارة', 'Selected work')}"><b>${A(`${n} مختار`, `${n} selected`)}</b><span class="tiny muted">${A('اضغط على المهام لتختارها.', 'Click work items to select them.')}</span><span class="grow"></span>
      ${n >= 1 ? `<button class="btn sm go" data-queue-open>${n === 1 ? A('شغّلها في طابور', 'Run in a queue') : A(`طابور من ${n}`, `Queue ${n}`)}</button>` : ''}${n >= 1 && n <= 4 && projects.find((pr) => pr.id === pid)?.kind !== 'lane' ? `<button class="btn sm" data-parallel-open>${A(`توازي (${n})`, `Parallel (${n})`)}</button>` : ''}<button class="btn sm ghost" data-select-off>${A('إلغاء', 'Cancel')}</button></div>`;
  }
  function openQueueSheet() {
    let d = document.getElementById('queuedlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'queuedlg'; d.className = 'panel xsheet'; document.body.appendChild(d); }
    const list = selected.map(byId).filter(Boolean);
    d.innerHTML = `<form method="dialog" data-queue-form class="wizform"><header class="xs-h"><span class="xs-k">${A('طابور', 'Queue')}</span><h2>${A(`طابور من ${list.length}`, `Queue of ${list.length}`)}</h2></header>
      <p class="small">${A('سيعمل الوكيل عليها واحدة بعد الأخرى، كل واحدة في جلسة جديدة. لا تبدأ المهمة التالية إلا عندما تصبح السابقة DONE وتُغلق جلستها. أي موافقة أو مراجعة أو سؤال يوقف الطابور حتى ترد.', 'The agent works on them one after another, each in a new session. The next starts only when the previous one is DONE and its session has closed. Any approval, review or question stops the queue until you answer.')}</p>
      <ol class="qlist">${list.map((it, i) => `<li><span dir="auto">${esc(it.title)}</span> ${wid(it.id)}<span class="grow"></span><button type="button" class="ibtn" data-q-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="${A('لأعلى', 'Up')}">↑</button><button type="button" class="ibtn" data-q-down="${i}" ${i === list.length - 1 ? 'disabled' : ''} aria-label="${A('لأسفل', 'Down')}">↓</button></li>`).join('')}</ol>
      <fieldset class="xs-agent"><legend class="small">${A('الوكيل', 'Agent')}</legend>
        <label class="small"><input type="radio" name="provider" value="codex" checked> Codex</label>
        ${execView?.lanes?.find((lane) => lane.project === pid)?.userSessions ? `<label class="small"><input type="radio" name="provider" value="claude"> Claude Code <span class="tiny muted">(${A('بمساعدتك: لا يستطيع الكونسول تشغيل Claude Code، لذا تبدأ أنت كل مهمة فيه وتربطها. على حسابات Team/Enterprise قد تكون رسائل الكونسول متوقفة.', 'assisted: the console cannot start Claude Code, so you start and link each task there. On Team/Enterprise logins console messages may be off.')})</span></label>` : ''}</fieldset>
      <label class="small"><input type="checkbox" name="pauseBetween"> ${A('توقّف بعد كل مهمة حتى أقول تابع', 'Pause after each task until I say continue')}</label>
      <p class="tiny muted">${A(`تنتظر طلبات الموافقة ${approvalMinutes()} دقيقة ثم تُرفض تلقائيًا (يمكنك تغيير ذلك من «المشروع» ← «الإعدادات» ← الوكلاء).`, `Approval requests wait ${approvalMinutes()} minutes, then are denied automatically (change it in Project → Settings → Agents).`)}</p>
      <label class="small xs-confirm"><input type="checkbox" name="confirmed" data-queue-confirm> ${A('أفهم أن الوكيل سيعمل عليها بهذا الترتيب', 'I understand the agent works through them in this order')}</label>
      <div class="row xs-foot"><button type="button" class="btn ghost" data-queue-cancel>${A('إلغاء', 'Cancel')}</button><span class="grow"></span><button class="btn go" type="submit" data-queue-start disabled>${queueStartLabel('codex')}</button></div></form>`;
    if (!d.open) d.showModal();
  }
  // PF-0143 (B3): the Start button names the agent the queue will start with, so the choice sent is the one seen.
  const queueStartLabel = (provider) => (provider === 'claude' ? A('ابدأ الطابور بـ Claude Code', 'Start the queue with Claude Code') : A('ابدأ الطابور بـ Codex', 'Start the queue with Codex'));
  const approvalMinutes = () => (agentSetup?.pid === pid ? agentSetup.data?.approvalWait?.minutes : null) ?? Math.round((agent?.permissionTimeoutMs ?? 300000) / 60000);
  async function startQueue(form) {
    const body = { workIds: selected, provider: form.elements.provider?.value ?? 'codex', pauseBetween: form.elements.pauseBetween.checked, confirmed: form.elements.confirmed.checked, lang, mode: 'workspace-write' };
    try {
      await post(`/api/p/${pid}/execution/run`, JSON.stringify(body), { 'Content-Type': 'application/json' });
      document.getElementById('queuedlg')?.close();
      toast(esc(body.provider === 'claude' ? A('الطابور بدأ بـ Claude Code.', 'The queue started with Claude Code.') : A('الطابور بدأ بـ Codex.', 'The queue started with Codex.')));
      selecting = false; selected = [];
      location.hash = '#/team';
      await loadExecution();
      render();
    } catch (err) { toast(esc(why(err))); }
  }
  // PF-0112 M2: parallel lanes (S4), Shared Project Mode from the console, and Clean up.
  async function openParallelSheet() {
    let d = document.getElementById('paralleldlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'paralleldlg'; d.className = 'panel xsheet'; document.body.appendChild(d); }
    d.innerHTML = `<p class="small">${A('جارٍ التحميل…', 'Loading…')}</p>`;
    if (!d.open) d.showModal();
    let info;
    try { info = await api(`/api/p/${pid}/lanes`); } catch (err) { d.innerHTML = `<p class="small">${esc(why(err))}</p><button class="btn ghost" data-parallel-cancel>${A('إغلاق', 'Close')}</button>`; return; }
    const pre = info.preconditions ?? { blockers: [] };
    const needShared = pre.blockers.some((b) => b.code === 'SHARED_REQUIRED');
    let preview = null;
    if (needShared) { try { preview = await api(`/api/p/${pid}/shared/preview`); } catch { preview = null; } }
    const list = selected.map(byId).filter(Boolean);
    const ok = (good, text) => `<li class="${good ? 'ok' : 'block'}">${good ? '✓' : '✗'} ${text}</li>`;
    d.innerHTML = `<form method="dialog" data-parallel-form class="wizform"><header class="xs-h"><span class="xs-k">${A('توازي', 'Parallel')}</span><h2>${A(`عمل بالتوازي: ${list.length} مسار`, `Parallel work: ${list.length} lane${list.length === 1 ? '' : 's'}`)}</h2></header>
      <p class="small">${A('لكل مهمة مجلد وفرع خاصان بها (Git worktree)، ووكيل خاص بها. ملفاتك في المشروع الأساسي لا تُمسّ.', 'Each task gets its own folder and branch (a Git worktree) and its own agent. Your files in the main project are not touched.')}</p>
      <h3 class="xs-sh">${A('الشروط', 'Preconditions')}</h3><ul class="checklist small xs-checks">
        ${ok(!pre.blockers.some((b) => b.code === 'GIT_UNVERIFIED_PLATFORM'), A(`تم التحقق من Git على هذا الجهاز${pre.platform ? ` (${esc(pre.platform)})` : ''}`, `Git verified on this machine${pre.platform ? ` (${esc(pre.platform)})` : ''}`))}
        ${ok(!needShared, A('Shared Project Mode مفعّل وتم عمل commit له', 'Shared Project Mode enabled and committed'))}
        ${ok(!pre.blockers.some((b) => b.code === 'NOT_ON_INTEGRATION_BRANCH'), A(`على فرع الدمج${pre.integrationBranch ? ` (${esc(pre.integrationBranch)})` : ''}${pre.base ? ` @ ${esc(pre.base.slice(0, 7))}` : ''}`, `On the integration branch${pre.integrationBranch ? ` (${esc(pre.integrationBranch)})` : ''}${pre.base ? ` @ ${esc(pre.base.slice(0, 7))}` : ''}`))}
        ${ok(!pre.blockers.some((b) => b.code === 'GIT_EXTERNAL_DRIVERS'), A('لا توجد filters أو merge drivers خارجية في المستودع', 'No external Git filters or merge drivers'))}
      </ul>
      ${pre.blockers.filter((b) => b.code !== 'SHARED_REQUIRED').map((b) => `<p class="tiny fail"${trDir(b, 'message')}>${trHtml(b, 'message')}</p>`).join('')}
      ${needShared ? sharedPanel(preview, A('Shared Project Mode مطلوب', 'Shared Project Mode is needed'), A('لكي لا تتكرر أرقام المهام بين المسارات.', 'So work ids never collide between lanes.')) : ''}
      <p class="tiny muted">${A('مجلد المسارات', 'Lanes folder')}: <span class="ltr">${esc(pre.lanesRoot ?? '')}</span></p>
      <ol class="qlist">${list.map((it) => `<li><span dir="auto">${esc(it.title)}</span> ${wid(it.id)}</li>`).join('')}</ol>
      <label class="small">${A('أقصى عدد وكلاء في نفس الوقت', 'Most agents at once')} <select name="maxLanes"><option value="2">2</option><option value="3">3 (${A('تجريبي', 'experimental')})</option><option value="4">4 (${A('تجريبي', 'experimental')})</option></select></label>
      <p class="tiny muted">${A('كل مسار يستخدم اشتراكك. يجب أن تكون كل مهمة ضمن commit على الفرع الأساسي.', 'Each lane uses your subscription. Each work item must already be committed on the integration branch.')}</p>
      <label class="small xs-confirm"><input type="checkbox" name="confirmed" data-parallel-confirm> ${A('أنشئ لي المجلدات والفروع yf/… وابدأ الوكلاء', 'Create the folders and yf/… branches for me and start the agents')}</label>
      <div class="row xs-foot"><button type="button" class="btn ghost" data-parallel-cancel>${A('إلغاء', 'Cancel')}</button><span class="grow"></span><button class="btn go" type="submit" data-parallel-start disabled ${pre.ok || (needShared && pre.blockers.length === 1) ? '' : 'data-blocked'}>${A('ابدأ', 'Start')}</button></div></form>`;
  }
  async function startParallelRun(form) {
    try {
      await post(`/api/p/${pid}/execution/parallel`, JSON.stringify({ workIds: selected, maxLanes: Number(form.elements.maxLanes.value), confirmed: form.elements.confirmed.checked, lang }), { 'Content-Type': 'application/json' });
      document.getElementById('paralleldlg')?.close();
      selecting = false; selected = [];
      await reloadProjects().catch(() => {});
      location.hash = '#/team';
      await loadExecution();
      render();
    } catch (err) { toast(esc(why(err))); }
  }
  // PF-0113: the one Shared Project Mode panel — the CLI's own dry-run preview, a confirmation, and
  // the existing enable endpoint (its guards stay on the server). Used by Parallel lanes and Overview.
  function sharedPanel(preview, title, reason) {
    return `<div class="panel sub" data-shared-panel><b class="small">${title}</b><p class="tiny muted">${reason} ${A('سيشغّل هذا yallaflow shared enable؛ بعدها نفّذ commit لـ .yallaflow/. أرقام المهام والمصادر الموجودة لا تتغيّر؛ الجديدة فقط تأخذ شكل PF-<tag>-####.', 'This runs yallaflow shared enable; then commit .yallaflow/. Existing work and source IDs never change; only new ones take the PF-<tag>-#### form.')}</p>${preview?.text ? `<pre class="pdetail" dir="ltr">${esc(preview.text)}</pre>` : preview?.error ? `<p class="tiny fail" dir="ltr">${esc(preview.error)}</p>` : ''}
        <label class="small"><input type="checkbox" data-shared-confirm> ${A('أفهم هذا التغيير وأوافق عليه', 'I understand and accept this change')}</label> <button type="button" class="btn sm" data-shared-enable disabled>${A('فعّل Shared Project Mode', 'Enable Shared Project Mode')}</button></div>`;
  }
  // PF-0132: the same flow for the selected project or, from the New Project success step, the new one.
  let sharedFor = null;
  async function openSharedSheet(projectId = pid) {
    sharedFor = projectId;
    let d = document.getElementById('shareddlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'shareddlg'; d.className = 'panel'; document.body.appendChild(d); }
    d.innerHTML = `<p class="small">${A('جارٍ التحميل…', 'Loading…')}</p>`;
    if (!d.open) d.showModal();
    let preview = null;
    try { preview = await api(`/api/p/${projectId}/shared/preview`); } catch (err) { preview = { error: why(err) }; }
    d.innerHTML = `<div class="wizform"><h2 style="font-size:18px">Shared Project Mode</h2>${sharedPanel(preview, A('شغّل Shared Project Mode', 'Turn on Shared Project Mode'), A('لكي لا تأخذ المهام التي تُنشأ على فروع مختلفة الرقم نفسه.', 'So work created on different branches never gets the same ID.'))}<div class="row"><span class="grow"></span><button type="button" class="btn ghost" data-shared-cancel>${A('إلغاء', 'Cancel')}</button></div></div>`;
  }
  async function enableSharedNow() {
    try {
      const target = document.getElementById('paralleldlg')?.open ? pid : sharedFor ?? pid;
      await post(`/api/p/${target}/execution/shared-enable`, JSON.stringify({ confirmed: true }), { 'Content-Type': 'application/json' });
      if (wiz.ready?.id === target && wiz.ready.git) wiz.ready.git = { ...wiz.ready.git, sharedMode: true, canEnableShared: false };
      const fromLanes = document.getElementById('paralleldlg')?.open;
      toast(fromLanes ? A('تم تفعيل Shared Project Mode. نفّذ commit لـ .yallaflow/ ثم ابدأ المسارات.', 'Shared Project Mode is on. Commit .yallaflow/, then start the lanes.') : A('تم تفعيل Shared Project Mode. نفّذ commit لـ .yallaflow/ ليصل إلى الفريق.', 'Shared Project Mode is on. Commit .yallaflow/ to share it with the team.'));
      if (fromLanes) { openParallelSheet(); return; }
      document.getElementById('shareddlg')?.close();
      document.querySelector('dialog.create [data-shared-hint]')?.replaceChildren();
      await loadProjectOverview();
      render();
    } catch (err) { toast(esc(why(err))); }
  }
  async function openCleanup(homePid, laneId) {
    let d = document.getElementById('cleanupdlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'cleanupdlg'; d.className = 'panel xsheet'; document.body.appendChild(d); }
    let info;
    try { info = await api(`/api/p/${homePid}/lanes`); } catch (err) { toast(esc(why(err))); return; }
    const lane = info.lanes.find((l) => l.id === laneId);
    if (!lane) { toast(A('هذا المسار لم يعد موجودًا.', 'This lane no longer exists.')); return; }
    const c = lane.cleanup;
    d.innerHTML = `<form method="dialog" data-cleanup-form data-home="${esc(homePid)}" data-lane="${esc(laneId)}" class="wizform"><header class="xs-h"><span class="xs-k">${A('نسخ العمل', 'Worktrees')}</span><h2>${A('تنظيف المسار', 'Clean up lane')} <span class="ltr">${esc(lane.slug)}</span></h2></header>
      <p class="tiny muted ltr">${esc(lane.path)} · ${esc(lane.branch)}</p>
      ${c.ok ? `<p class="small">${A('سيُزال المجلد. الفرع', 'The folder will be removed. The branch')} <span class="ltr">${esc(lane.branch)}</span> ${A('سيبقى موجودًا. ستُنسخ سجلات YallaFlow الخاصة بالمسار إلى المشروع الأساسي أولًا.', 'stays. The lane’s YallaFlow records are copied into the main project first.')}</p>
        <p class="small"><b>${A('ما سيُحذف', 'What will be deleted')}:</b> ${c.deletions.length ? c.deletions.map((f) => `<code class="ltr">${esc(f)}</code>`).join(' ') : A('لا توجد ملفات متجاهلة', 'no ignored files')}</p>
        <label class="small xs-confirm"><input type="checkbox" name="confirmed" data-cleanup-confirm> ${A('تأكدت من هذه القائمة', 'I checked this list')}</label>`
      : `<p class="small fail">${A('لا يمكن تنظيفه الآن', 'It cannot be cleaned up now')}:</p><ul class="small">${c.blockers.map((b) => `<li${trDir(b, 'message')}>${trHtml(b, 'message')}</li>`).join('')}</ul>`}
      <input type="hidden" name="deletions" value="${esc(JSON.stringify(c.deletions))}">
      <div class="row xs-foot"><button type="button" class="btn ghost" data-cleanup-cancel>${A('إلغاء', 'Cancel')}</button><span class="grow"></span>${c.ok ? `<button class="btn go" type="submit" data-cleanup-start disabled>${A('نظّف', 'Clean up')}</button>` : ''}</div></form>`;
    if (!d.open) d.showModal();
  }
  async function runCleanup(form) {
    try {
      const result = await post(`/api/p/${form.dataset.home}/execution/lane-cleanup`, JSON.stringify({ laneId: form.dataset.lane, deletions: JSON.parse(form.elements.deletions.value), confirmed: form.elements.confirmed.checked }), { 'Content-Type': 'application/json' });
      document.getElementById('cleanupdlg')?.close();
      toast(A(`أُزيل المسار. الفرع ${result.branch} ما زال موجودًا.`, `Lane removed. The branch ${result.branch} stays.`));
      await reloadProjects().catch(() => {});
      await loadExecution();
      render();
    } catch (err) { toast(esc(why(err))); }
  }
  // PF-0112 M3: Review & Merge (S6 review, S9 progress, S10 outcomes) per lane.
  let mergesByHome = {};
  async function loadMerges() {
    const homes = [...new Set((execView?.lanes ?? []).filter((lane) => lane.kind === 'lane' && lane.parent).map((lane) => lane.parent))];
    const next = {};
    for (const home of homes) { try { next[home] = (await api(`/api/p/${home}/merges`)).merges; } catch { next[home] = []; } }
    mergesByHome = next;
  }
  const latestMerge = (lane) => (mergesByHome[lane.parent] ?? []).find((m) => m.lane?.id === lane.laneId) ?? null;
  const STEP_LABEL = {
    revalidate: { ar: 'إعادة فحص ما وافقت عليه', en: 'Re-check what you approved' }, 'lane-commit': { ar: 'commit في المسار', en: 'Commit in the lane' },
    'merge-commit': { ar: 'تجهيز commit الدمج (في الذاكرة)', en: 'Prepare the merge commit (in memory)' }, 'lane-ff': { ar: 'نقل المسار للدمج', en: 'Move the lane to the merge' },
    checks: { ar: 'تشغيل الفحوص على النتيجة', en: 'Run the checks on the result' }, 'integration-preview': { ar: 'معاينة دمج المعرفة', en: 'Preview knowledge integration' },
    'target-ff': { ar: 'نقل الفرع الأساسي', en: 'Move the main branch' }, 'post-merge': { ar: 'فحص بعد الدمج', en: 'Check after the merge' },
    knowledge: { ar: 'دمج المعرفة', en: 'Integrate knowledge' }, record: { ar: 'تسجيل الدمج', en: 'Record the integration' }, 'knowledge-commit': { ar: 'commit المعرفة', en: 'Knowledge commit' }
  };
  const MERGE_STATE = {
    queued: { ar: 'في الدور', en: 'queued' }, merging: { ar: 'جارٍ الدمج…', en: 'merging…' }, merged: { ar: 'تم الدمج، جارٍ التحقق', en: 'merged, verifying' },
    verified: { ar: 'MERGED & VERIFIED', en: 'MERGED & VERIFIED' }, blocked: { ar: 'متوقف', en: 'blocked' }, failed: { ar: 'فشل', en: 'failed' },
    'needs-approval': { ar: 'يحتاج إلى موافقة جديدة', en: 'needs a fresh approval' }, 'merged-not-verified': { ar: 'تم الدمج دون تحقق', en: 'merged, not verified' },
    'knowledge-needs-approval': { ar: 'تم الدمج · المعرفة تحتاج إلى مراجعة', en: 'merged · knowledge needs review' }, interrupted: { ar: 'انقطع', en: 'interrupted' }, abandoned: { ar: 'متروك', en: 'abandoned' }
  };
  function mergeBlock(lane) {
    const m = latestMerge(lane);
    const btn = (attr, label, cls = 'ghost') => `<button class="btn sm ${cls}" ${attr}>${label}</button>`;
    const review = readOnly ? '' : btn(`data-review-open="${esc(lane.laneId)}" data-home="${esc(lane.parent)}"`, A('راجع وادمج', 'Review & merge'), 'go');
    if (!m || m.state === 'abandoned') return lane.session ? '' : `<div class="xmerge"><span class="chip"><i></i>${A('لم يُدمج', 'Not merged')}</span>${review}</div>`;
    const tone = { verified: 'done', merging: 'active', queued: 'active', merged: 'active', blocked: 'fail', failed: 'fail', 'merged-not-verified': 'fail', 'knowledge-needs-approval': 'you', 'needs-approval': 'you', interrupted: 'paused' }[m.state] ?? '';
    const steps = ['merging', 'queued', 'merged', 'interrupted', 'failed', 'blocked', 'merged-not-verified', 'needs-approval', 'knowledge-needs-approval'].includes(m.state)
      ? `<ol class="xsteps">${m.steps.map((s) => `<li class="${s.state}">${{ done: '✓', running: '●', stopped: '⛔', todo: '○' }[s.state] ?? '○'} ${L(STEP_LABEL[s.name] ?? { ar: esc(s.name), en: esc(s.name) })}</li>`).join('')}</ol>` : '';
    const acts = readOnly ? '' : [
      ['interrupted', 'failed', 'merged-not-verified'].includes(m.state) ? btn(`data-merge-act="continue" data-merge="${esc(m.id)}" data-home="${esc(lane.parent)}"`, A('تابع الدمج', 'Continue merge'), 'go') : '',
      ['needs-approval', 'blocked'].includes(m.state) ? review : '',
      ['interrupted', 'failed', 'blocked', 'needs-approval', 'merged-not-verified', 'knowledge-needs-approval'].includes(m.state) ? btn(`data-merge-act="abandon" data-merge="${esc(m.id)}" data-home="${esc(lane.parent)}"`, A('اتركه كما هو', 'Abandon (change nothing)')) : ''
    ].join('');
    return `<div class="xmerge"><div class="row"><span class="chip ${tone}"><i></i>${L(MERGE_STATE[m.state] ?? { ar: esc(m.state), en: esc(m.state) })}</span>${m.state === 'verified' && m.merge ? `<span class="tiny muted ltr">${esc(m.target ?? '')} @ ${esc(m.merge.slice(0, 7))}</span>` : ''}</div>${steps}${m.reason ? `<p class="tiny"${trDir(m, 'reason')}>${trHtml(m, 'reason')}</p>` : ''}${m.undo ? `<p class="tiny muted ltr">${esc(m.undo)}</p>` : ''}${acts ? `<div class="row">${acts}</div>` : ''}</div>`;
  }
  // Arabic headings for the server's readiness checks (the detail stays as YallaFlow wrote it).
  const READY_AR = { task: 'المهمة', session: 'الوكيل', platform: 'المنصة', signing: 'التوقيع', drivers: 'filters وmerge drivers', config: 'إعدادات Git', busy: 'Git مشغول', target: 'الفرع الأساسي', changes: 'التغييرات', secrets: 'ملفات تبدو كأسرار', conflicts: 'التعارضات', unticked: 'ملفات غير محددة', ignored: 'ملفات يتجاهلها Git', 'checks-safety': 'الدمج الآلي', home: 'ملفاتك في المشروع الأساسي', checks: 'الفحوص' };
  const READY_EN = { task: 'the task', session: 'the agent session', platform: 'the platform', signing: 'commit signing', drivers: 'Git filters and merge drivers', config: 'Git settings', busy: 'Git is busy', target: 'the main branch', changes: 'the changes', secrets: 'files that look like secrets', conflicts: 'conflicts', unticked: 'unticked files', ignored: 'files Git ignores', 'checks-safety': 'the automated merge', home: 'your files in the main project', checks: 'the checks' };
  let reviewState = null;
  async function openReview(home, laneId, { exclude = [], include = [], checks = [] } = {}) {
    let d = document.getElementById('reviewdlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'reviewdlg'; d.className = 'panel wide xsheet'; document.body.appendChild(d); }
    if (!d.open) { d.innerHTML = `<p class="small">${A('جارٍ تجهيز المراجعة… (يحسب الدمج في الذاكرة دون أن يمس ملفاتك)', 'Preparing the review… (computing the merge in memory, without touching your files)')}</p>`; d.showModal(); }
    let r;
    try { r = await api(`/api/p/${home}/lanes/${laneId}/review?exclude=${encodeURIComponent(exclude.join('\n'))}&include=${encodeURIComponent(include.join('\n'))}&checks=${encodeURIComponent(checks.join('\n'))}`); } catch (err) { d.innerHTML = `<p class="small fail">${esc(why(err))}</p><button class="btn ghost" data-review-cancel>${A('إغلاق', 'Close')}</button>`; return; }
    reviewState = { home, laneId, exclude, include, checks, planHash: r.planHash, ok: r.ok };
    const mark = { ok: '✓', warn: '⚠', block: '✗' };
    // For a non-technical reader: the code first; YallaFlow's own records of the task folded into one line.
    const isRecord = (c) => c.path.startsWith('.yallaflow/');
    const uncommitted = r.changes.filter((c) => !c.committed && !isRecord(c));
    const records = r.changes.filter((c) => !c.committed && isRecord(c));
    // Review H1: a check is shown in full (program path and every argument), never shortened.
    const shown = (argv) => argv.map((part) => (/^[A-Za-z0-9_./=:@%+,-]+$/.test(part) ? part : JSON.stringify(part))).join(' ');
    const agentChecks = r.agentChecks ?? [];
    const committedList = r.changes.filter((c) => c.committed);
    const laneName = r.plan.lane.branch.replace(/^yf\//, '');
    // PF-0191 (stage 5): the review as Control Room+ sections — the lane and its target, the checks,
    // any conflict (resolved by a person or the lane's agent, never automatically), the files with
    // their include ticks, the plan, then the gated confirmation. When the merge cannot run, the
    // reason is said in words beside the disabled button.
    const blocks = r.readiness.filter((x) => x.level === 'block');
    const blockNames = blocks.map((x) => (lang === 'ar' ? READY_AR[x.id] : READY_EN[x.id]) ?? esc(x.id)).join(A('، ', ', '));
    const blockedWhy = r.ok ? '' : r.conflicts?.length
      ? A(`الدمج متوقف: يوجد تعارض في ${r.conflicts.length} ملف. حلّه في محررك أو أعِد المهمة إلى وكيلها، ثم راجع من جديد.`, `Merge is disabled: ${r.conflicts.length} file(s) conflict. Resolve them in your editor or send the task back to its agent, then review again.`)
      : A(`الدمج متوقف حتى يُحل: ${blockNames || 'الجاهزية'}. راجع «الفحوص» أعلاه.`, `Merge is disabled until this is resolved: ${blockNames || 'readiness'}. See Checks above.`);
    const conflictSet = new Set(r.conflicts ?? []);
    d.innerHTML = `<form method="dialog" data-review-form class="wizform"><header class="xs-h"><span class="xs-k">${A('مراجعة ودمج', 'Review & merge')}</span><h2>${A('مراجعة ودمج', 'Review & merge')}: <span dir="auto" class="xs-mono">${esc(laneName)}</span> ${lang === 'ar' ? '←' : '→'} <span class="ltr xs-mono">${esc(r.plan.target.branch ?? '')}</span></h2>
      <p class="small xs-meta"><b>${A('المهمة', 'Task')}:</b> ${r.plan.workIds.map((id) => `<span class="ltr">${esc(id)}</span>`).join(', ')} · ${A('DONE ✓ · التغييرات لم تُدمج بعد', 'DONE ✓ · changes NOT MERGED yet')} · <span class="chip ${r.ok ? 'done' : r.conflicts?.length ? 'fail' : 'you'}"><i></i>${r.ok ? A('جاهز للدمج', 'Ready to merge') : r.conflicts?.length ? A('تعارض', 'Conflict') : A('متوقف', 'Blocked')}</span></p></header>
      <h3 class="small xs-sh">${A('الجاهزية', 'Readiness')}</h3><ul class="checklist small xs-checks">${r.readiness.map((x) => `<li class="${x.level}">${mark[x.level]} ${lang === 'ar' && READY_AR[x.id] ? `<b>${READY_AR[x.id]}</b> <span class="tiny muted"${trDir(x)}>${trHtml(x)}</span>` : trHtml(x)}</li>`).join('')}</ul>
      ${r.conflicts?.length ? `<div class="panel sub conflictbox" data-review-conflicts><p class="small"><b>${A('يوجد تعارض', 'There is a conflict')}:</b> ${r.conflicts.map((f) => `<code class="ltr">${esc(f)}</code>`).join(' ')}</p><p class="small xs-rule">${A('حلّ التعارض في محررك (داخل مجلد المسار)، أو أعِد المهمة إلى وكيلها. YallaFlow لا يحل أي تعارض تلقائيًا أبدًا.', 'Resolve it in your editor (in the lane folder), or send the task back to its agent. YallaFlow never resolves a conflict automatically.')}</p><p class="tiny muted">${A('YallaFlow لا يحل التعارض بنفسه. أعِد المهمة إلى وكيلها: سيدمج الفرع الأساسي في المسار ويحل التعارض ويتحقق مرة أخرى، وبعدها تراجع وتوافق من جديد.', 'YallaFlow never resolves a conflict itself. Send the task back to its agent: it brings the main branch into the lane, resolves, and verifies again; then you review and approve afresh.')}</p><button type="button" class="btn sm go" data-sendback="${esc(laneId)}" data-home="${esc(home)}">${A('أعِدها إلى وكيلها', 'Send back to its agent')}</button></div>` : ''}
      <h3 class="small xs-sh">${A('التغييرات', 'Changes')}</h3>
      <ul class="xfiles small">${uncommitted.map((c) => `<li class="${conflictSet.has(c.path) ? 'conf' : ''}"><label><input type="checkbox" data-review-file="${esc(c.path)}" data-secret="${c.secret ? '1' : ''}" ${c.approved ? 'checked' : ''}> <code class="ltr">${esc(c.path)}</code></label>${c.secret ? ` <span class="tiny fail">⚠ ${A('يبدو أنه سر؛ لا يُضاف إلا إذا حددته', 'looks like a secret; not included unless ticked')}</span>` : ''}${c.large ? ` <span class="tiny muted">${A('كبير', 'large')}</span>` : ''}${c.binary ? ` <span class="tiny muted">${A('ثنائي', 'binary')}</span>` : ''}${c.status === 'deleted' ? ` <span class="tiny muted">${A('حُذف', 'deleted')}</span>` : ''}</li>`).join('') || `<li class="tiny muted">${A('لا توجد تغييرات في الكود لم تُحفظ بعد', 'No unsaved code changes')}</li>`}${records.length ? `<li class="tiny muted">✓ ${A(`سجلات YallaFlow للمهمة (${records.length} ملف) — تُحفظ مع الكود`, `YallaFlow’s records of the task (${records.length} files) — saved with the code`)}</li>` : ''}</ul>
      ${committedList.length ? `<p class="tiny muted">${A('لها commit في المسار بالفعل', 'Already committed in the lane')}: ${committedList.filter((c) => !c.secret).map((c) => `<code class="ltr">${esc(c.path)}</code>`).join(' ')}</p>` : ''}
      ${committedList.filter((c) => c.secret).map((c) => `<p class="small"><label><input type="checkbox" data-review-file="${esc(c.path)}" data-secret="1" ${c.secretAccepted ? 'checked' : ''}> <code class="ltr">${esc(c.path)}</code></label> <span class="tiny fail">⚠ ${A('نفّذ الوكيل commit له ويبدو أنه سر؛ لن يُدمج إلا إذا حددته', 'the agent committed it and it looks like a secret; it is not merged unless you tick it')}</span></p>`).join('')}
      ${(r.historySecrets ?? []).map((c) => `<p class="small"><label><input type="checkbox" data-review-file="${esc(c.path)}" data-secret="1" ${c.accepted ? 'checked' : ''}> <code class="ltr">${esc(c.path)}</code></label> <span class="tiny fail">⚠ ${A('أضاف commit في المسار شيئًا يبدو أنه سر ثم أُزيل لاحقًا، لكنه سيبقى في تاريخ الفرع؛ لن يُدمج إلا إذا حددته', 'a lane commit added something that looks like a secret and later removed it, but it stays in the branch history; it is not merged unless you tick it')}</span></p>`).join('')}
      ${agentChecks.length ? `<details class="small"><summary>${A('أوامر شغّلها الوكيل في جلسته (YallaFlow لا يشغّلها)', 'Commands the agent ran in its own session (YallaFlow does not run them)')}</summary><ul class="xfiles small">${agentChecks.map((c) => `<li><code class="ltr" style="white-space:pre-wrap;word-break:break-all">${esc(c.shown)}</code></li>`).join('')}</ul></details>` : ''}
      ${!r.ok && r.manual?.length ? `<details class="small"${r.readiness.some((x) => x.id === 'checks-safety' && !x.ok) ? ' open' : ''}><summary>${A('ادمج يدويًا', 'Merge by hand')}</summary><p class="tiny muted">${A('أوامر Git عادية تشغّلها أنت وتراجع كل خطوة. YallaFlow لا يشغّل أيًا منها.', 'Ordinary Git commands you run, reviewing each step. YallaFlow runs none of them.')}</p><pre class="pdetail" dir="ltr">${r.manual.map(esc).join('\n')}</pre></details>` : ''}
      <h3 class="small xs-sh">${A('الخطة', 'Plan')}</h3><ol class="small xs-plan">
        <li>${A('commit في المسار', 'Commit in the lane')}: <code class="ltr">${esc(r.plan.laneMessage.split('\n')[0])}</code></li>
        <li>${A('commit دمج واحد في الذاكرة (دون أن يمس أي ملفات)', 'One merge commit, made in memory (no files touched)')}</li>
        <li>${A('تشغيل الفحوص على النتيجة في المسار', 'Run the checks on the result in the lane')}: ${r.plan.checks.map((c) => `<code class="ltr" style="white-space:pre-wrap;word-break:break-all">${esc(shown(c.argv))}</code>`).join(' ') || '—'}</li>
        <li>${A('نقل', 'Fast-forward')} <span class="ltr">${esc(r.plan.target.branch ?? '')}</span> · ${A('فحص · دمج المعرفة · تسجيل · commit المعرفة', 'verify · integrate knowledge · record · knowledge commit')}${r.plan.expectedKnowledge.length ? ` (${r.plan.expectedKnowledge.length})` : ''}</li>
        <li>${A('المسار يبقى موجودًا؛ التنظيف خطوة منفصلة', 'The lane stays; Clean up is a separate step')}</li></ol>
      ${r.plan.hooks.length ? `<p class="tiny muted">${A('لن تعمل hooks/CI الخاصة بالمشروع مع الـ commit والدمج؛ الفحوص المذكورة أعلاه هي التي ستعمل.', 'The project’s hooks/CI will not run during the commit and merge; the checks above run instead.')} (${r.plan.hooks.map(esc).join(', ')})</p>` : ''}
      <label class="small xs-confirm"><input type="checkbox" name="confirmed" data-review-confirm ${r.ok ? '' : 'disabled'}> ${A(`أوافق على commit لـ ${r.plan.approved.length} ملف في ${esc(r.plan.lane.branch)}، والدمج في ${esc(r.plan.target.branch ?? '')}، وتشغيل هذه الفحوص، وتسجيل الدمج (سيتطلب المشروع YallaFlow 1.5.0 أو أحدث)`, `I approve committing ${r.plan.approved.length} file(s) to ${esc(r.plan.lane.branch)}, merging into ${esc(r.plan.target.branch ?? '')}, running these checks, and recording the integration (this project will require YallaFlow 1.5.0 or newer)`)}</label>
      ${blockedWhy ? `<p class="xs-why" id="rv-why" role="note" data-review-blocked>${ic('lock')}<span>${blockedWhy}</span></p>` : ''}
      <div class="row xs-foot"><button type="button" class="btn ghost" data-review-cancel>${A('إلغاء', 'Cancel')}</button><span class="grow"></span><button class="btn go" type="submit" data-review-start disabled${blockedWhy ? ' aria-describedby="rv-why"' : ''}>${A('وافق وادمج', 'Approve & merge')}</button></div>
      ${lockRule(A('الكونسول لا يدمج إلا بموافقتك الصريحة، ولا ينفّذ push أبدًا.', 'The console never merges without your explicit confirmation, and never pushes.'))}</form>`;
  }
  async function approveMerge() {
    const s = reviewState;
    try {
      await post(`/api/p/${s.home}/execution/merge-approve`, JSON.stringify({ laneId: s.laneId, planHash: s.planHash, exclude: s.exclude, include: s.include, checksInclude: s.checks, confirmed: true, acceptMinimumVersion: '1.5.0' }), { 'Content-Type': 'application/json' });
      document.getElementById('reviewdlg')?.close();
      await loadExecution(); await loadMerges(); render();
    } catch (err) {
      toast(esc(why(err)));
      if (err.code === 'PLAN_CHANGED') openReview(s.home, s.laneId, { exclude: s.exclude, include: s.include, checks: s.checks });
    }
  }
  async function execAct(projectId, action, body) {
    try {
      await post(`/api/p/${projectId}/execution/${action}`, JSON.stringify(body), { 'Content-Type': 'application/json' });
      scheduleExecution();
    } catch (err) { toast(esc(why(err))); }
  }
  let execTimer = null;
  function scheduleExecution() {
    if (!agentsOn) return;
    clearTimeout(execTimer);
    execTimer = setTimeout(async () => { await loadExecution(); if (['projects', 'team'].includes(route().v) || bellOpen) render(); else renderBellCount(); }, 250);
  }
  // PF-0191: the shell's live counts (Needs you, Agents running) redraw only when they change.
  function renderBellCount() {
    if (`${snap ? needs().length : 0}/${runningLanes()}` !== shellCounts) render();
  }
  // PF-0165: the chat keeps what it already shows. A reload of the agent state brings the
  // server's newest events; older ones the page already loaded stay, and events that arrived
  // while the request was on its way are kept after them. `n` (the event number) decides, so
  // nothing is shown twice and nothing disappears.
  async function loadAgent() {
    if (!agentsOn || !chatCtx()) return;
    const forPid = pid;
    try {
      const next = await api(`/api/p/${forPid}/agent`);
      if (forPid !== pid) return;
      const prev = agent?.pid === forPid ? agent.events ?? [] : [];
      const events = adoptAgentEvents(prev, next.events ?? []);
      // Older events are still loadable when the server says so, or when the page holds them.
      const heldOlder = events.length && next.events?.length && events[0].n < next.events[0].n; // the page already reaches further back
      const hasOlder = heldOlder ? Boolean(agent?.transcript?.hasOlder) : Boolean(next.transcript?.hasOlder);
      agent = { pid: forPid, ...next, events, transcript: { ...(next.transcript ?? {}), hasOlder } };
      agentError = null;
    } catch (e) { agentError = e.message; }
  }
  // Older messages, a page at a time. The reader stays on the line they were reading.
  async function loadOlderChat() {
    if (!agent || chatOlder.busy || !agent.events.length) return;
    chatOlder = { busy: true, error: null }; renderAgent();
    const forPid = pid;
    try {
      const page = await api(`/api/p/${forPid}/agent/transcript?before=${agent.events[0].n}&limit=100`);
      if (forPid !== pid || !agent) return;
      const body = document.querySelector('#chatwin .chatbody');
      const before = body ? body.scrollHeight - body.scrollTop : null;
      agent.events = [...page.events.filter((ev) => evLast(ev) < agent.events[0].n), ...agent.events];
      agent.transcript = { ...(agent.transcript ?? {}), hasOlder: Boolean(page.hasOlder) };
      chatOlder = { busy: false, error: null };
      chatHold = true; renderAgent(); chatHold = false;
      const after = document.querySelector('#chatwin .chatbody');
      if (after && before !== null) after.scrollTop = after.scrollHeight - before;
    } catch (e) { chatOlder = { busy: false, error: e.message }; renderAgent(); }
  }
  const evLast = (ev) => ev.endN ?? ev.n ?? 0;
  const CHAT_KEEP = 5000; // events held by the page; older ones are loaded again on demand
  function adoptAgentEvents(prev, next) {
    const first = next[0]?.n ?? Infinity;
    const last = next.length ? evLast(next.at(-1)) : 0;
    const older = prev.filter((ev) => ev.n && evLast(ev) < first);
    const newer = prev.filter((ev) => ev.n && ev.n > last);
    return [...older, ...next, ...newer];
  }
  function onAgentEvent(projectId, event) {
    if (projectId === pid && route().v === 'settings' && ['session.connected', 'session.disconnected', 'session.started', 'session.ended', 'mode.changed', 'channel.state'].includes(event.type)) refreshAgentSetup();
    if (!agent || agent.pid !== projectId) return;
    // PF-0165: this project's saved chat was deleted (here or in another open page).
    // PF-0195: rules are said to open pages only (never saved in the chat).
    if (event.type === 'rules.changed') { agent.rules = Array.isArray(event.rules) ? event.rules : []; renderAgent(); return; }
    if (event.type === 'chat.cleared') { agent.events = []; agent.transcript = { ...(agent.transcript ?? {}), hasOlder: false }; chatOlder = { busy: false, error: null }; renderAgent(); return; }
    // PF-0165: an event the page already holds (it came with a state reload) is not added again.
    if (event.n && agent.events.length && event.n <= evLast(agent.events.at(-1))) return;
    agent.events.push(event);
    if (agent.events.length > CHAT_KEEP) { agent.events.splice(0, agent.events.length - CHAT_KEEP); agent.transcript = { ...(agent.transcript ?? {}), hasOlder: true }; }
    if (event.type === 'permission.requested') agent.pending.push(event);
    if (event.type === 'permission.resolved') agent.pending = agent.pending.filter((p) => p.requestId !== event.requestId);
    if (event.type === 'session.disconnected' && switchWanted) {
      // PF-0103: Claude Code closed; the chat continues with Codex and a prepared message.
      const it = byId(switchWanted);
      if (it && !agentDraft.trim()) agentDraft = suggestions(it).at(-1) ?? '';
      agentProvider = 'codex';
      switchWanted = null;
    }
    if (['session.started', 'session.ended', 'session.stopped', 'session.connected', 'session.disconnected', 'turn.started', 'turn.ended', 'mode.changed', 'channel.state', 'work.activated', 'error'].includes(event.type)) {
      // PF-0106: the board and work list show the agent's call on the item's card.
      loadAgent().then(() => (['map', 'lines', 'team'].includes(route().v) ? render() : renderAgent()));
      return;
    }
    if (['permission.requested', 'permission.resolved'].includes(event.type) && ['map', 'lines', 'team'].includes(route().v)) { render(); return; }
    renderAgent(event.type === 'message.delta');
  }
  // The chat window body is what scrolls (PF-0070). It follows the newest message unless the
  // reader has scrolled up to read older ones; opening the chat or sending always goes to the end.
  let chatForceEnd = false;
  let chatHold = false; // older messages were added above: the view must not move
  let chatUnseen = false; // something new arrived while the reader was reading older messages
  function syncChatJump() {
    const btn = document.querySelector('#chatwin [data-chat-jump]');
    if (!btn) return;
    const away = !chatAtEnd();
    if (!away) chatUnseen = false;
    btn.hidden = !away;
    btn.textContent = chatUnseen ? A('رسائل جديدة ↓', 'New messages ↓') : A('انتقل لآخر المحادثة ↓', 'Jump to latest ↓');
    btn.classList.toggle('fresh', chatUnseen);
  }
  function chatAtEnd() {
    const body = document.querySelector('#chatwin .chatbody');
    return !body || body.scrollHeight - body.scrollTop - body.clientHeight < 80;
  }
  function toChatEnd() {
    const body = document.querySelector('#chatwin .chatbody');
    if (body) body.scrollTop = body.scrollHeight;
  }
  // Re-render only the panel, keeping the composer text and focus.
  function renderAgent(streamOnly = false) {
    const host = document.getElementById('agent');
    const it = chatCtx();
    if (!host || !it) return;
    const focused = document.activeElement?.matches?.('[data-agent-input]');
    const stick = !chatHold && (chatForceEnd || chatAtEnd());
    chatForceEnd = false;
    // PF-0165: the reader is above the end: stay there, and say that something new arrived.
    if (!stick && !chatHold) chatUnseen = true;
    const streamHost = streamOnly && host.querySelector('.astream');
    if (streamHost) {
      // Keep Stop/End and the composer in the DOM while message chunks arrive.
      // Replacing them every chunk can discard a pointer or keyboard interaction.
      const template = document.createElement('template');
      template.innerHTML = agentPanel(it);
      const nextStream = template.content.querySelector('.astream');
      if (nextStream) streamHost.innerHTML = nextStream.innerHTML;
      else host.outerHTML = agentPanel(it);
    } else host.outerHTML = agentPanel(it);
    // The floating button follows the session state (working, needs approval, ready).
    const fab = document.querySelector('.chatfab');
    if (fab && !streamOnly) { const t = document.createElement('template'); t.innerHTML = agentDock(it); const next = t.content.querySelector('.chatfab'); if (next) fab.replaceWith(next); }
    // PF-0095: the window's header status follows the session too (it stayed 'working' before).
    const head = document.querySelector('#chatwin .chatstate');
    if (head && !streamOnly) { const st = agentState(it); head.textContent = st.label; const c = head.closest('[data-chat-chip]'); if (c) c.className = `chip ${chatTone(st.tone)} ch-st`; }
    if (stick) toChatEnd();
    syncChatJump();
    if (focused && !streamHost) { const box = document.querySelector('[data-agent-input]'); if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); } }
  }
  // PF-0096: while the agent is silent, the working line's minutes still move.
  setInterval(() => {
    const line = document.querySelector('#chatwin [data-working]');
    if (line && agent?.events) { const t = line.querySelector('[data-working-t]'); if (t) t.textContent = workingText(workingInfo(agent.events)); } // PF-0204: the dots stay
  }, 30000);
  // Turn the event list into readable entries: message deltas join into one bubble.
  // PF-0195: session rules. What each one allows, in the words the card, the strip and the
  // Run-to-finish confirmation use.
  const RULE_TEXT = {
    exact: { ar: 'هذا الأمر بالضبط', en: 'This exact command' },
    yallaflow: { ar: 'أوامر yallaflow للعمل (بلا موافقات ولا إجابات)', en: 'YallaFlow work commands (no approvals or answers)' },
    'read-only': { ar: 'أوامر القراءة داخل المشروع', en: 'Read-only commands inside the project' },
    'run-to-finish': { ar: 'تشغيل حتى النهاية', en: 'Run to finish' }
  };
  const RULE_BUTTON = {
    exact: { ar: 'اسمح بهذا الأمر طوال الجلسة', en: 'Allow this command for this session' },
    yallaflow: { ar: 'اسمح بأوامر yallaflow طوال الجلسة', en: 'Allow YallaFlow commands for this session' },
    'read-only': { ar: 'اسمح بأوامر القراءة طوال الجلسة', en: 'Allow read-only commands for this session' }
  };
  function ruleButtons(p) {
    const kinds = (p.rules ?? []).filter((kind) => RULE_BUTTON[kind]);
    if (readOnly || !kinds.length) return '';
    return `<div class="dc-rules" data-rule-offer><span class="tiny muted">${A('أو قاعدة لهذه الجلسة فقط (يسمح بهذا الطلب الآن، وبما يشبهه حتى تنتهي الجلسة):', 'Or a rule for this session only (allows this request now, and the same kind until the session ends):')}</span>${kinds.map((kind) => `<button type="button" class="btn sm ghost" data-agent-rule="${esc(p.requestId)}" data-rule-kind="${kind}">${L(RULE_BUTTON[kind])}</button>`).join('')}</div>`;
  }
  // PF-0195: the active rules of this session (each with Stop), and Run to finish for a bounded
  // work item: one confirmation that says exactly what it allows. Nothing here is saved.
  let runAsk = null; // the work item whose Run-to-finish confirmation is open
  function sessionRules(it, s) {
    if (readOnly || !agent) return '';
    const rules = agent.rules ?? [];
    const live = s && (s.provider === 'codex' ? s.status !== 'starting' : s.connected);
    // PF-0204: the rules fold into one chip; open it to see each rule and its Stop.
    const strip = rules.length ? `<details class="arules-d" data-sx="rules" ${sxOpen('rules', false)}><summary class="tiny">${A(`قواعد هذه الجلسة (${rules.length})`, `Session rules (${rules.length})`)}</summary>${`<div class="arules" data-rules><b class="tiny">${A('قواعد هذه الجلسة:', 'This session\'s rules:')}</b>${rules.map((r) => `<span class="arule"><span dir="auto">${L(RULE_TEXT[r.kind] ?? { ar: esc(r.kind), en: esc(r.kind) })}${r.kind === 'exact' && r.label ? ` <code dir="ltr">${esc(r.label.slice(0, 80))}</code>` : ''}${r.kind === 'yallaflow' && r.label === 'default' ? A(' (مفعّلة تلقائيًا)', ' (on by default)') : ''}${r.workId ? ` · <bdi dir="ltr">${esc(r.workId)}</bdi>` : ''}</span><button type="button" class="linkbtn" data-rule-stop="${esc(r.id)}">${A('أوقف', 'Stop')}</button></span>`).join('')}<span class="tiny muted">${A('تنتهي كلها مع نهاية الجلسة.', 'They all end with the session.')}</span></div>`}</details>` : '';
    const running = rules.some((r) => r.kind === 'run-to-finish' && r.workId === it.id);
    // Bounded work, or an item not routed yet (Run to finish ends if it is routed to another scope).
    const canRun = live && !it.project && (it.scope === 'bounded' || !it.type) && it.state !== 'done' && !running;
    if (!canRun) return strip;
    if (runAsk !== it.id) return `${strip}<div class="arun"><button type="button" class="btn sm" data-run-ask="${esc(it.id)}">${A('شغّل حتى النهاية…', 'Run to finish…')}</button><span class="tiny muted">${A('تأكيد واحد بدل طلبات الإذن المتكررة في هذه المهمة.', 'One confirmation instead of repeated permission requests for this item.')}</span></div>`;
    return `${strip}<div class="arun ask" role="group" aria-label="${A('تشغيل حتى النهاية', 'Run to finish')}" data-run-confirm><b class="small">${A(`تشغيل ${it.id} حتى النهاية`, `Run ${it.id} to finish`)}</b>
      <p class="tiny">${A('حتى تصل المهمة إلى «تم» أو تنتهي الجلسة أو توقفه، يسمح الكونسول تلقائيًا بـ:', 'Until the item is done, the session ends, or you stop it, the console allows on its own:')}</p>
      <ul class="tiny"><li>${A('تعديل الملفات داخل مجلد المشروع والمجلد المؤقت، ما عدا إعدادات Git وYallaFlow والوكلاء', 'File edits inside the project folder and the temporary folder, except Git, YallaFlow and agent configuration')}</li><li>${A('أوامر yallaflow للعمل (بلا موافقات ولا إجابات)، ومنها <code dir="ltr">yallaflow verify &lt;id&gt; -- …</code> التي تشغّل اختبارات المشروع، أي كود المشروع نفسه (وليس بصيغة --shell أبدًا)', 'YallaFlow work commands (no approvals or answers), including <code dir="ltr">yallaflow verify &lt;id&gt; -- …</code>, which runs the project\'s tests, that is the project\'s own code (never the --shell form)')}</li><li>${A('أوامر القراءة داخل المشروع والمجلد المؤقت', 'Read-only commands inside the project and the temporary folder')}</li></ul>
      ${it.type ? '' : `<p class="tiny">${A('المهمة لم تُصنَّف بعد: إذا صنّفها الوكيل بحجم غير «bounded» يتوقف التشغيل حتى النهاية فورًا.', 'The item is not routed yet: if the agent routes it as anything but bounded, Run to finish stops at once.')}</p>`}
      <p class="tiny muted">${A('أي طلب غير ذلك يصلك كالعادة. لا يوافق على أي بوابة مراجعة أو سؤال: هذه قراراتك دائمًا.', 'Anything else still comes to you. It never answers a review gate or a question: those stay your decisions.')}</p>
      <div class="row"><button type="button" class="btn sm you" data-run-go="${esc(it.id)}">${A('ابدأ التشغيل حتى النهاية', 'Start running to finish')}</button><button type="button" class="btn sm ghost" data-run-cancel>${A('إلغاء', 'Cancel')}</button></div></div>`;
  }
  function agentEntries(events) {
    const out = [];
    let bubble = null;
    let repliedThisTurn = false;
    for (const ev of events) {
      if (ev.type === 'message.delta') { if (!bubble) { bubble = { kind: 'agent', text: '' }; out.push(bubble); } bubble.text += ev.text; continue; }
      bubble = null;
      if (ev.type === 'message.sent') { out.push({ kind: 'user', text: ev.text, chatId: ev.chatId, state: ev.state }); repliedThisTurn = false; }
      // PF-0145: a Claude Code message's state follows evidence that names it (never a guess).
      else if (ev.type === 'message.state') { const m = out.find((x) => x.kind === 'user' && x.chatId === ev.chatId); if (m) m.state = ev.state; }
      else if (ev.type === 'message.done') { out.push({ kind: 'agent', text: ev.text }); repliedThisTurn = true; }
      // PF-0191 (stage 4): a step keeps its recorded kind and time for its receipt.
      else if (ev.type === 'tool.started') out.push({ kind: 'tool', id: ev.toolCallId, title: ev.title, status: ev.status, toolKind: ev.kind ?? 'other', at: ev.at ?? null });
      else if (ev.type === 'tool.updated') { const t = [...out].reverse().find((x) => x.kind === 'tool' && x.id === ev.toolCallId); if (t) { t.status = ev.status ?? t.status; if (ev.title) t.title = ev.title; if (ev.reason) t.reason = ev.reason; } }
      else if (ev.type === 'permission.requested') out.push({ ...ev, toolKind: ev.kind, kind: 'perm' });
      // PF-0165: what the bridge has to tell the developer (for example an answer that was not delivered).
      else if (ev.type === 'notice' && ev.text) out.push({ kind: 'note', warn: true, text: ev.text });
      else if (ev.type === 'permission.resolved') {
        const p = out.find((x) => x.kind === 'perm' && x.requestId === ev.requestId);
        if (p) { p.decision = ev.decision; p.by = ev.by; }
        // PF-0143 (G3): the request scrolled out of the kept history; its outcome is still said.
        else if (ev.title) out.push({ kind: 'note', warn: ev.decision === 'deny', text: permOutcome(ev) });
      }
      else if (ev.type === 'permission.overridden') { const p = out.find((x) => x.kind === 'perm' && x.requestId === ev.requestId); out.push({ kind: 'note', warn: true, text: ev.detail }); if (p) p.overridden = true; }
      else if (ev.type === 'turn.ended') { if (ev.finalMessage && !repliedThisTurn) out.push({ kind: 'agent', text: ev.finalMessage }); if (ev.stopReason === 'cancelled') out.push({ kind: 'note', text: A('توقّف.', 'Stopped.') }); }
      else if (ev.type === 'session.started') out.push({ kind: 'note', session: true, text: ev.resumed ? A('استُؤنفت الجلسة.', 'Session resumed.') : A('الجلسة بدأت.', 'Session started.') });
      else if (ev.type === 'session.ended') {
        // Never a plain "ended" when processes the agent started could not be stopped.
        const left = ev.cleanup && ev.cleanup.complete === false ? ev.cleanup.survivors ?? [] : null;
        const base = ev.reason === 'crashed' ? A('توقفت الجلسة فجأة. يمكنك استئنافها.', 'The session stopped unexpectedly. You can resume it.') : A('انتهت الجلسة.', 'Session ended.');
        const c = ev.cleanup;
        const tail = left && left.length ? A(`لكن توجد عمليات بدأها الوكيل ما زالت تعمل ولم يستطع YallaFlow إيقافها: ${left.join('، ')}. تأكد منها بنفسك.`, `But processes the agent started are still running and YallaFlow could not stop them: ${left.join(', ')}. Check them yourself.`)
          : c && c.verified === false ? A('أوقف YallaFlow الوكيل فقط، ولم يستطع التأكد من توقف العمليات التي بدأها. تأكد بنفسك.', 'YallaFlow stopped the agent itself but could not check the processes it started. Check them yourself.')
          : c && (c.coverage === 'group' || ev.reason === 'crashed') ? A('العمليات التي فصلت نفسها عن الجلسة لا تُتتبَّع.', 'Processes that detached themselves from the session are not tracked.')
          : '';
        out.push({ kind: 'note', session: !tail && ev.reason !== 'crashed', warn: ev.reason === 'crashed' || Boolean(left), text: tail ? `${base} ${tail}` : base });
      }
      else if (ev.type === 'session.connected') out.push({ kind: 'note', text: A('Claude Code متصل.', 'Claude Code connected.') });
      else if (ev.type === 'session.disconnected') out.push({ kind: 'note', warn: true, text: A('انقطع الاتصال بـ Claude Code.', 'Claude Code disconnected.') });
      else if (ev.type === 'work.activated') out.push({ kind: 'note', text: A(`${ev.workId} أصبحت المهمة النشطة.`, `${ev.workId} is now the active work item.`) });
      else if (ev.type === 'error') {
        // Plain words first; the provider's own text stays as a detail (PF-0059).
        const said = out.slice(-4).some((x) => x.kind === 'agent' && /usage limit|rate limit|try again at/i.test(x.text ?? ''));
        const text = said
          ? A('أوقف الوكيل هذا الرد: وصل اشتراكك إلى حد الاستخدام. حاول مرة أخرى في الموعد الظاهر أعلاه، أو أنهِ الجلسة.', 'The agent stopped this reply: your subscription reached its usage limit. Try again at the time shown above, or end the session.')
          : A('أوقف الوكيل هذا الرد بسبب خطأ. يمكنك إرسال رسالة أخرى أو إنهاء الجلسة.', 'The agent stopped this reply because of an error. You can send another message or end the session.');
        out.push({ kind: 'note', warn: true, text: `${text} \u2068(${ev.message})\u2069` });
      }
    }
    // PF-0134: a run of plain "session started/ended" lines shows only its last one.
    // PF-0165: every loaded entry is shown; older ones are loaded with «Load earlier messages».
    const shown = out.filter((x, i) => !(x.session && out[i + 1]?.session));
    // PF-0143 (G3): an open request stays answerable even when a busy stream pushed its event out
    // of the kept history (the page holds the newest events; older ones load on demand).
    if (events === agent?.events) for (const p of agent.pending ?? []) if (!shown.some((x) => x.kind === 'perm' && x.requestId === p.requestId)) shown.push({ ...p, toolKind: p.kind, kind: 'perm' });
    return shown;
  }
  // PF-0112: what the request touches, when the provider names it (files, the command).
  function permScope(p) {
    const cmd = p.command ? `<pre class="pdetail" dir="ltr" style="white-space:pre-wrap;word-break:break-all">$ ${esc(p.command)}</pre>${p.commandCut ? `<p class="tiny fail">${A(`⚠ الأمر أطول من ذلك بـ ${Number(p.commandCut)} حرف غير ظاهر. ارفض إن لم تكن متأكدًا.`, `⚠ The command continues for ${Number(p.commandCut)} more characters not shown. Deny if unsure.`)}</p>` : ''}` : '';
    const files = p.paths?.length ? `<div class="tiny pfiles" dir="ltr">${p.paths.map((f) => `<code>${esc(f)}</code>`).join(' ')}${p.morePaths ? ` <b>+${Number(p.morePaths)}</b>` : ''}</div>` : '';
    return cmd + files;
  }
  // PF-0143 (G3): one line for a request whose card is no longer in the chat.
  function permOutcome(ev) {
    const what = `«${toolTitle(ev.title)}»`;
    // Plain text (chat notes are escaped); the command is isolated left-to-right.
    if (ev.by === 'rule') { const rule = L(RULE_TEXT[ev.rule?.kind] ?? { ar: '—', en: '—' }); const cmd = ev.command ? ` \u2066${ev.command}\u2069` : ''; return A(`سُمح تلقائيًا بـ ${what} بقاعدة جلستك «${rule}».${cmd}`, `Allowed ${what} by your session rule “${rule}”.${cmd}`); }
    if (ev.by === 'timeout') return A(`رُفض طلب الإذن ${what} تلقائيًا لأن أحدًا لم يرد في الوقت المحدد.`, `The permission request ${what} was denied automatically: no answer in time.`);
    if (ev.decision === 'elsewhere') return A(`تمت الإجابة على طلب الإذن ${what} في Claude Code.`, `The permission request ${what} was answered in Claude Code.`);
    if (ev.by && ev.by !== 'user') return A(`أُغلق طلب الإذن ${what} دون رد (${ev.by}).`, `The permission request ${what} was closed without an answer (${ev.by}).`);
    return ev.decision === 'deny' ? A(`رُفض طلب الإذن ${what}.`, `The permission request ${what} was denied.`) : A(`سُمح بطلب الإذن ${what}.`, `The permission request ${what} was allowed.`);
  }
  // PF-0191 (stage 4): an open request is an inline decision card (the stage 3 card): who asks, the
  // exact command or files, the rule that only the developer decides, and the existing allow/deny
  // hooks. An answered or restored request is one line with its outcome.
  function permCard(p) {
    // PF-0165: a request restored from the saved history is history: it cannot be answered now.
    const open = !p.decision && !p.restored;
    const label = { allow: A('مسموح', 'Allowed'), allow_session: A('مسموح لهذه الجلسة', 'Allowed for this session'), deny: A('مرفوض', 'Denied'), elsewhere: A('تمت الإجابة في Claude Code', 'Answered in Claude Code') }[p.decision] ?? '';
    const by = p.by === 'rule' ? A('(بقاعدة الجلسة)', '(by your session rule)') : p.by === 'timeout' ? A('(لم يرد أحد، فرُفض تلقائيًا)', '(no answer, denied automatically)') : p.by && p.by !== 'user' && p.decision !== 'elsewhere' ? `(${esc(p.by)})` : '';
    const sentNote = p.provider === 'claude' && p.decision ? `<span class="tiny muted">${A('Claude Code يطبّق أول رد يصله (الكونسول أو نافذة الأوامر).', 'Claude Code applies the first answer it receives (console or terminal).')}</span>` : '';
    const who = (typeof PROVIDER === 'object' && PROVIDER[p.provider]) || A('الوكيل', 'The agent');
    const at = typeof receiptClock === 'function' ? receiptClock(p.at) : '';
    const lock = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 11h12v9H6zM9 11V8a3 3 0 016 0v3"/></svg>';
    if (!open) return `<div class="aperm done dcard inline k-perm" data-perm-state="${p.decision ? esc(p.decision) : 'closed'}"><div class="dc-k"><span class="dc-kind"><span class="g" aria-hidden="true">◆</span> ${A('إذن للوكيل', 'Agent permission')}</span>${at ? `<span class="dc-m ltr">${at}</span>` : ''}</div><b class="dc-t" dir="auto">${esc(toolTitle(p.title))}</b>${permScope(p)}${p.detail && !p.command ? `<pre class="pdetail" dir="ltr">${esc(p.detail)}</pre>` : ''}
      ${!p.decision ? `<p class="tiny muted">${A('طلب من جلسة سابقة؛ لم يعد مفتوحًا.', 'A request from an earlier session; it is no longer open.')}</p>` : `<div class="tiny ${p.overridden ? 'warn' : 'muted'}">${label} ${by}</div>${sentNote}`}</div>`;
    return `<article class="aperm open dcard inline k-perm" data-perm-state="open" aria-label="${A('طلب إذن من الوكيل', 'Agent permission request')}"><div class="dc-k"><span class="dc-kind"><span class="g" aria-hidden="true">◆</span> ${A('إذن للوكيل', 'Agent permission')}</span>${at ? `<span class="dc-m ltr">${at}</span>` : ''}</div>
      <h3 class="dc-t" dir="auto">${A(`${who} يطلب إذنك: ${esc(toolTitle(p.title))}`, `${who} asks for your permission: ${esc(p.title)}`)}</h3>${permScope(p)}${p.detail ? `<pre class="pdetail" dir="ltr">${esc(p.detail)}</pre>` : ''}
      <p class="rule">${lock}<span>${A('القرار لك وحدك. «اسمح مرة» يسمح بهذا الطلب بالضبط هذه المرة فقط، وأي طلب بلا رد يُرفض تلقائيًا.', 'Only you can decide this. Allow once allows this exact request, this time only; an unanswered request is denied automatically.')}</span></p>
      <div class="dc-a">${(p.decisions ?? []).map((d) => `<button type="button" class="btn ${d === 'deny' ? '' : 'you'}" data-agent-perm="${esc(p.requestId)}" data-decision="${d}">${{ allow: A('اسمح مرة', 'Allow once'), allow_session: A('اسمح للجلسة', 'Allow for this session'), deny: A('ارفض', 'Deny') }[d] ?? esc(d)}</button>`).join('')}</div>${ruleButtons(p)}</article>`;
  }
  // The agent chat as a floating window (owner choice, PF-0059): a corner button shows the
  // session state and opens the chat over the page. Open/closed is remembered per browser.
  let chatOpen = store.get('chatOpen', false);
  // PF-0116: an enlarged chat window for following long conversations (remembered per browser).
  let chatWide = store.get('chatWide', false);
  // PF-0106: what the agent waits for from the developer on a work item, seen from any page.
  function agentAttention() {
    if (!agentsOn || agent?.pid !== pid) return null;
    const s = agent.session;
    if (!s?.workId) return null;
    // PF-0110: a finished item asks nothing more, even if its session is still open.
    const held = byId(s.workId);
    if (held && (held.state === 'done' || held.lifecycle?.state === 'closed') && !(agent.pending ?? []).length) return null;
    if ((agent.pending ?? []).length) return { workId: s.workId, kind: 'approval', label: A(`${s.workId}: الوكيل بانتظار إذنك`, `${s.workId}: the agent needs your approval`) };
    // PF-0143 (B4): an agent that stopped (usage limit, error) waits for the developer, seen from any page.
    if (held) { const stop = itemStop(held); if (stop?.live && ['usage_limit', 'error'].includes(stop.reason)) return { workId: s.workId, kind: 'reply', stop, label: A(`${s.workId}: ${PROVIDER[stop.provider] ?? stop.provider} ${stopText(stop.reason)}`, `${s.workId}: ${PROVIDER[stop.provider] ?? stop.provider} ${stopText(stop.reason)}`) }; }
    const idle = s.provider === 'codex' ? s.status === 'idle' : s.connected && s.status !== 'working';
    if (idle && agentEntries(agent.events).at(-1)?.kind === 'agent') return { workId: s.workId, kind: 'reply', label: A(`${s.workId}: أنهى الوكيل عمله وينتظر ردك`, `${s.workId}: the agent finished and waits for you`) };
    return null;
  }
  // PF-0108: the agent's relation to one item: working on it, or waiting for the developer.
  function agentOnItem(it) {
    const a = agentAttention();
    if (a && a.workId === it.id) return a.kind;
    const s = agentsOn && agent?.pid === pid ? agent.session : null;
    // PF-0143 (I7, B5): a finished item's still-connected Claude Code session is linked, not working.
    if (s?.workId === it.id && s.provider === 'claude' && s.connected && s.status !== 'working' && (it.state === 'done' || it.lifecycle?.state === 'closed')) return 'linked';
    if (s?.workId === it.id && (s.status === 'working' || (s.provider === 'claude' && s.connected))) return 'working';
    return null;
  }
  const attentionBadge = (it) => { const a = agentAttention(); return a && a.workId === it.id ? `<span class="bdg att ${a.kind}">${a.kind === 'approval' ? '✋' : '💬'} ${a.kind === 'approval' ? A('الوكيل بانتظار إذنك', 'agent needs approval') : A('الوكيل بانتظار ردك', 'agent waits for you')}</span>` : ''; };
  function agentState(it) {
    if (!agentsOn) return { tone: 'off', label: A('الوكيل متوقف', 'Agent off') };
    const s = agent?.pid === pid ? agent.session : null;
    const waiting = agent?.pid === pid ? (agent.pending ?? []).length : 0;
    if (waiting) return { tone: 'you', label: A(`الوكيل بانتظار إذنك (${waiting})`, `The agent needs your approval (${waiting})`), badge: waiting };
    if (!s) return { tone: 'idle', label: A('لا توجد جلسة', 'No session') };
    if (s.workId && s.workId !== it.id) return { tone: 'idle', label: A(`جلسة على ${s.workId}`, `Session on ${s.workId}`) };
    if (s.status === 'working') return { tone: 'active', label: A('الوكيل يعمل…', 'The agent is working…') };
    // PF-0174: what the item waits for, named with the item (never "ready" while it waits for you).
    if (it.waitingFor?.kind === 'question') return { tone: 'you', label: A(`بانتظار إجابتك — ${it.id}`, `Waiting for your input — ${it.id}`) };
    if (it.waitingFor?.kind === 'review' || it.waitingFor?.kind === 'baseline') return { tone: 'you', label: A(`بانتظار مراجعتك — ${it.id}`, `Waiting for your review — ${it.id}`) };
    return { tone: 'done', label: A('الوكيل جاهز', 'The agent is ready') };
  }
  // PF-0191 (stage 5): the conversation window's header names the provider, the item and its title.
  const chatTone = (t) => (t === 'off' ? 'idle' : t);
  function chatWho(it) {
    const p = agentsOn && agent?.pid === pid ? agent.session?.provider ?? null : null;
    const what = it.project ? `<span class="ch-tt">${A('محادثة المشروع', 'Project chat')}</span>` : `<span class="ltr">${esc(it.id)}</span><span class="ch-tt" dir="auto">${esc(it.title ?? '')}</span>`;
    return `<div class="grow ch-who"><b class="ch-k">${A('الوكيل', 'Agent')}${p ? ` · <span class="ch-p">${esc(PROVIDER[p] ?? p)}</span>` : ''}</b><span class="ch-it">${what}</span></div>`;
  }
  function agentDock(it) {
    const st = agentState(it);
    return `<div class="chatdock ${chatOpen ? 'open' : ''}">
      <section class="chatwin${chatWide ? ' wide' : ''}" id="chatwin" role="dialog" aria-modal="false" aria-label="${A('الوكيل', 'Agent')}" ${chatOpen ? '' : 'hidden'}>
        <div class="chathead">${chatWho(it)}<span class="chip ${chatTone(st.tone)} ch-st" data-chat-chip><i></i><span class="chatstate">${esc(st.label)}</span></span><button type="button" class="ibtn sm" data-chat-wide aria-pressed="${chatWide}" aria-label="${chatWide ? A('أعِدها لحجمها', 'Restore size') : A('كبّر المحادثة', 'Enlarge the chat')}" title="${chatWide ? A('أعِدها لحجمها', 'Restore size') : A('كبّر المحادثة', 'Enlarge the chat')}">${chatWide ? '⤡' : '⤢'}</button><button type="button" class="ibtn sm" data-chat-toggle aria-label="${A('صغّر', 'Minimize')}">—</button></div>
        ${!it.project && Array.isArray(it.stations) ? `<div class="ch-prog" data-chat-progress>${stationChips(it)}</div>` : ''}
        <div class="chatbody">${chatOpen ? agentPanel(it) : ''}</div>
      </section>
      ${(() => { const a = agentAttention(); return a && a.workId !== it.id ? `<button type="button" class="chatcall" data-chat-item="${esc(a.workId)}" data-chat-draft="">${a.kind === 'approval' ? '✋' : '💬'} ${esc(a.label)}</button>` : ''; })()}
      <button type="button" class="chatfab ${st.tone}" ${(() => { const a = agentAttention(); return a && a.workId !== it.id ? `data-chat-item="${esc(a.workId)}" data-chat-draft=""` : 'data-chat-toggle'; })()} aria-controls="chatwin" aria-expanded="${chatOpen}" aria-label="${esc((() => { const a = agentAttention(); return a && a.workId !== it.id ? a.label : st.label; })())}" title="${esc(st.label)}"><span aria-hidden="true">${chatOpen ? '✕' : '💬'}</span><i class="dot"></i>${st.badge ? `<b class="badge">${st.badge}</b>` : ''}</button>
    </div>`;
  }
  // Suggested requests for the item's current place in the flow (PF-0059). A suggestion only
  // fills the message box: the developer reads it and sends it, nothing runs on a click.
  function suggestions(it) {
    if (it.project) return [
      A('إلى أين وصل المشروع، وما الخطوة التالية؟', 'Where does the project stand, and what is next?'),
      A('ما الذي ينتظر قراري الآن؟', 'What is waiting for a decision from me right now?'),
      A('ما المهام المتوقفة أو المتأخرة، ولماذا؟', 'Which work items are stuck or slow, and why?')
    ];
    const id = it.id;
    const list = [A(`إلى أين وصلت ${id}، وما الخطوة التالية؟`, `Where is ${id} now, and what is the next step?`)];
    const st = it.currentStation;
    if (it.state === 'held') list.push(A(`لماذا ${id} متوقفة مؤقتًا، وما المطلوب لكي نتابع؟`, `Why is ${id} on hold, and what is needed to resume it?`));
    else if (it.state === 'closed') list.push(A(`لخّص لي لماذا أُغلقت ${id} دون تسليم.`, `Summarize why ${id} was closed without delivery.`));
    else if (it.state === 'done') list.push(A(`لخّص لي ماذا سلّمت ${id} وكيف تم التحقق منها.`, `Summarize what ${id} delivered and how it was verified.`));
    else if (it.state === 'new' || it.routing === 'pending') list.push(A(`صنّف ${id} (النوع والحجم) وقل لي السبب، قبل أن تبدأ.`, `Classify ${id} (type and size) and tell me why before you start.`));
    else if (it.waitingFor) list.push(A(`ما القرار الذي تنتظره ${id} مني؟ لخّص لي ما أحتاج إلى مراجعته.`, `What decision is ${id} waiting for from me? Summarize what I need to review.`));
    else if (it.state === 'fail') list.push(A(`فشل التحقق في ${id}: اشرح لي السبب واقترح الإصلاح.`, `Verification failed on ${id}: explain why and propose a fix.`));
    else if (st === 'understand') list.push(A(`تابع اكتشاف ${id} وقل لي ماذا وجدت.`, `Continue discovery on ${id} and tell me what you found.`));
    // PF-0100: follow the real stage. When Core's next action is to move on and nothing blocks,
    // the suggestion is to move on and keep working.
    else if (!it.blocker && /\badvance\b/.test(it.nextAction ?? '')) list.push(it.stage === 'SPECIFICATION' ? A(`تابع: انقل ${id} إلى مرحلة الخطة وجهّز خطة التنفيذ للمراجعة.`, `Continue: move ${id} to the plan stage and prepare the implementation plan for my review.`) : it.stage === 'PLAN' ? A(`تابع: ابدأ تنفيذ ${id} حسب الخطة التي اعتمدتها.`, `Continue: start implementing ${id} following the approved plan.`) : A(`تابع: انقل ${id} إلى المرحلة التالية واعمل عليها.`, `Continue: move ${id} to the next stage and work on it.`));
    else if (st === 'decide') list.push(it.stage === 'DESIGN' ? A(`تابع تصميم ${id} وجهّز المواصفات لكي أراجعها.`, `Continue the design of ${id} and prepare the specification for my review.`) : it.stage === 'PLAN' ? A(`جهّز خطة تنفيذ ${id} لكي أراجعها.`, `Prepare the implementation plan of ${id} for my review.`) : A(`جهّز لي مواصفات ${id} لكي أراجعها.`, `Prepare the specification of ${id} for my review.`));
    else if (st === 'change') list.push(A(`تابع تنفيذ ${id} وقل لي ما المتبقي.`, `Continue implementing ${id} and tell me what is left.`));
    else if (st === 'verify') list.push(A(`شغّل التحقق لـ ${id} واشرح لي النتيجة.`, `Run the verification for ${id} and explain the result.`));
    else if (st === 'remember') list.push(A(`راجع المعرفة التي تعلّمناها من ${id} وأنهِها.`, `Review what we learned from ${id} and finish it.`));
    return list;
  }
  // PF-0093: the chips read as suggestions (they fill the box; nothing is sent), and after the
  // agent's reply a line says it is the developer's turn.
  // PF-0095: one plain line in the chat says whose turn it is: working, waiting for an
  // approval, or waiting for the developer's reply.
  // PF-0096: how long the agent has worked on this turn, and its last step and when.
  function agoMin(iso) { const t = Date.parse(iso ?? ''); return Number.isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 60000)) : null; }
  const mins = (m) => (m < 1 ? A('أقل من دقيقة', 'under a minute') : A(`${m} د`, `${m} min`));
  function workingInfo(events = []) {
    let start = null;
    let last = null;
    for (const ev of events) {
      if (ev.type === 'message.sent' && !ev.chatId) start = ev.at;
      else if (ev.type === 'turn.started' && !start) start = ev.at;
      if (ev.type === 'tool.started' || ev.type === 'tool.updated') last = { at: ev.at, what: toolTitle(ev.title) || A('أداة', 'a tool') };
      else if (ev.type === 'message.delta') last = { at: ev.at, what: A('يكتب الرد', 'writing the reply') };
      else if (ev.type === 'permission.resolved') last = { at: ev.at, what: A('تم الرد على طلب إذن', 'a permission answered') };
      else if ((ev.type === 'message.sent' && !ev.chatId) || (ev.type === 'message.state' && ev.state === 'received')) last = { at: ev.at, what: A('استلم رسالتك', 'received your message') };
    }
    return { since: agoMin(start), lastWhat: last?.what ?? null, lastAgo: agoMin(last?.at) };
  }
  // PF-0204: short — the animated dots say "working"; the text adds how long and the last step.
  function workingText(info) {
    const parts = [A('يعمل', 'Working')];
    if (info?.since !== null && info?.since !== undefined) parts.push(A(`منذ ${mins(info.since)}`, `for ${mins(info.since)}`));
    if (info?.lastWhat) parts.push(`${info.lastWhat}${info.lastAgo >= 1 ? A(` (قبل ${info.lastAgo} د)`, ` (${info.lastAgo} min ago)`) : ''}`);
    return parts.join(' · ');
  }
  function turnLine(state, info = null) {
    if (state === 'working') return `<p class="aturn working" role="status" data-working title="${esc(A('لا يحتاج منك شيئًا؛ انتظر حتى يرد.', 'Nothing is needed from you; wait for its reply.'))}"><span class="wdots" aria-hidden="true"><i></i><i></i><i></i></span><span data-working-t>${esc(workingText(info))}</span><span class="sr-only">. ${A('لا يحتاج منك شيئًا؛ انتظر حتى يرد.', 'Nothing is needed from you; wait for its reply.')}</span></p>`;
    if (state === 'approval') return `<p class="aturn approval" role="status">✋ ${A('الوكيل بانتظار إذنك أعلاه قبل أن يتابع.', 'The agent is waiting for your approval above before it continues.')}</p>`;
    if (state === 'reply') return `<p class="aturn" role="status">✓ ${A('أنهى الوكيل هذا الجزء وينتظر ردك.', 'The agent finished this part and is waiting for your reply.')}</p>`;
    return '';
  }
  // PF-0105: consecutive agent steps read as one line that opens to the details.
  function groupSteps(entries) {
    const out = [];
    for (const e of entries) {
      const last = out.at(-1);
      if (e.kind === 'tool' && last?.kind === 'steps' && last.toolKind === receiptKind(e)) last.steps.push(e);
      else if (e.kind === 'tool' && last?.kind === 'tool' && receiptKind(last) === receiptKind(e)) out[out.length - 1] = { kind: 'steps', toolKind: receiptKind(e), steps: [last, e] };
      else out.push(e);
    }
    return out;
  }
  // PF-0191 (stage 4): a work receipt — consecutive steps of the same recorded kind (read, edit,
  // execute, other) fold into one line with the kind's icon, a count, the time and the state; it
  // opens to every full title. The events carry no line counts or file lists, so none are shown.
  const RECEIPT_KIND = { read: 'read', search: 'read', fetch: 'read', edit: 'edit', delete: 'edit', move: 'edit', execute: 'execute' };
  // PF-0194: a failed step says why, when the agent's tool reported it (short, redacted).
  const failWhy = (e) => (e.status === 'failed' && e.reason ? `<div class="tiny fail rc-why" dir="ltr">${A('السبب:', 'Reason:')} ${esc(e.reason)}</div>` : '');
  const receiptKind = (e) => RECEIPT_KIND[e?.toolKind] ?? 'other';
  const RECEIPT_ICON = { read: 'M4 5h6a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v12a2 2 0 012-2h6z', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', execute: 'M4 5h16v14H4zM8 10l3 2-3 2M13 14h3', other: 'M12 8v4l3 2M12 3a9 9 0 100 18 9 9 0 000-18z' };
  const receiptIcon = (k) => `<span class="rc-ic k-${k}" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" focusable="false"><path d="${RECEIPT_ICON[k]}"/></svg></span>`;
  const receiptClock = (at) => { const t = Date.parse(at ?? ''); if (!Number.isFinite(t)) return ''; const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const chatStepsOpen = new Set(); // PF-0165: step groups the reader opened stay open while the chat updates
  const RECEIPT_COUNT = { read: (n) => A(`${n} قراءات`, `${n} reads`), edit: (n) => A(`${n} تعديلات`, `${n} edits`), execute: (n) => A(`${n} أوامر`, `${n} commands`), other: (n) => A(`${n} خطوات`, `${n} steps`) };
  const receiptState = (running, failed) => `<span class="rc-st ${running ? 't-work' : failed ? 't-fail' : 't-ok'}"><span aria-hidden="true">${running ? '●' : failed ? '✕' : '✓'}</span><span class="sr-only">${running ? A('جارية', 'running') : failed ? A('فشلت', 'failed') : A('تمت', 'done')}</span></span>`;
  const receiptChev = '<svg class="ic rc-chev" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6"/></svg>';
  function stepsLine(steps, line) {
    const running = steps.some((x) => x.status !== 'completed' && x.status !== 'failed');
    const failed = steps.filter((x) => x.status === 'failed').length;
    const names = [...new Set(steps.map((x) => String(x.title ?? '').split(/[:\s]/)[0]).filter(Boolean))].slice(0, 3).join(A('، ', ', '));
    const key = String(steps[0]?.id ?? '');
    const k = receiptKind(steps[0]);
    const at = receiptClock(steps.at(-1)?.at ?? steps[0]?.at);
    return `<details class="atools" data-steps="${esc(key)}" ${chatStepsOpen.has(key) ? 'open' : ''}><summary>${receiptIcon(k)}<span class="rc-t">${RECEIPT_COUNT[k](steps.length)}${failed ? ` · ${A(`${failed} فشلت`, `${failed} failed`)}` : ''}</span> <span class="tiny muted ltr rc-n">${esc(names)}</span>${at ? `<span class="rc-at ltr">${at}</span>` : ''}${receiptState(running, failed)}${receiptChev}</summary><div class="rc-l">${steps.map(line).join('')}</div></details>`;
  }
  // One step alone: the same receipt, its title shortened on the line and whole when opened.
  function stepReceipt(e) {
    const key = `t:${String(e.id ?? '')}`;
    const running = e.status !== 'completed' && e.status !== 'failed';
    const at = receiptClock(e.at);
    return `<details class="atools one" data-steps="${esc(key)}" ${chatStepsOpen.has(key) ? 'open' : ''}><summary>${receiptIcon(receiptKind(e))}<span class="rc-t" dir="auto">${esc(toolTitle(e.title))}</span>${at ? `<span class="rc-at ltr">${at}</span>` : ''}${receiptState(running, e.status === 'failed')}${receiptChev}</summary><div class="rc-l"><div class="atool ${e.status === 'failed' ? 'fail' : e.status === 'completed' ? 'done' : ''}" dir="auto">${esc(toolTitle(e.title))}</div>${failWhy(e)}</div></details>`;
  }
  // PF-0105: the message that starts or continues an item asks for the whole job, stopping only
  // for a decision the developer alone can make.
  function goText(it) {
    // PF-0135: a baseline is not classified, planned or implemented; a drafted one waits for the developer.
    if (it.waitingFor?.kind === 'baseline') return '';
    if (it.baselineStep) return A(`تابع فهم المشروع (${it.id}): اقرأ المشروع، وسجّل مسودة الفهم، واعرضها عليّ للمراجعة. الموافقة عليها قراري أنا.`, `Continue the project understanding (${it.id}): read the project, record the understanding draft and show it to me for review. Approving it is my decision.`);
    return A(`اعمل على ${it.id} حتى النهاية: صنّفها، افهمها، خطّط، نفّذ، تحقّق، وأغلقها بـ yallaflow finish. لا تتوقف لتعطيني تقريرًا عن الحالة. توقّف فقط عندما تحتاج إلى قرار لا يستطيع غيري اتخاذه (موافقة على مراجعة، أو سؤال في منطق العمل لا يجيب عنه المشروع)، واسألني حينها.`,
      `Work on ${it.id} to the end: classify it, understand it, plan, implement, verify, and close it with yallaflow finish. Do not stop to give me a status update. Stop only when you need a decision only I can make (approving a review, or a business question the project does not answer), and ask me then.`);
  }
  // PF-0135: the developer's own decision on the baseline draft, in words the agent records.
  const baselineApproveText = (it) => A(`أوافق على مسودة فهم المشروع (${it.id}). اعتمدها وتابع.`, `I approve the project understanding draft (${it.id}). Record my approval and continue.`);
  const baselineChangesText = (it) => A(`أريد تعديلات في مسودة فهم المشروع (${it.id}): `, `I want changes to the project understanding draft (${it.id}): `);
  const goOnText = (it) => A(`تابع ${it.id} حتى النهاية، وتوقّف فقط إذا احتجت إلى قرار مني.`, `Continue ${it.id} to the end; stop only if you need a decision from me.`);
  // PF-0105: one action for what is needed from the developer now; other suggestions folded.
  function chatAction(it, turnState) {
    if (it.project || turnState === 'working' || turnState === 'approval') return '';
    const gateName = (g) => (typeof GATE_AR === 'object' && GATE_AR[g] ? L(GATE_AR[g]) : g);
    if (it.waitingFor?.kind === 'review') return `<div class="aaction"><p class="aturn approval" role="status">✋ ${A(`بانتظار مراجعتك: ${gateName(it.waitingFor.gate)}.`, `Waiting for your review: ${gateName(it.waitingFor.gate)}.`)}</p><button class="btn go" data-gate="${esc(it.waitingFor.gate)}" data-gate-item="${esc(it.id)}">${A(`راجع وقرّر: ${gateName(it.waitingFor.gate)}`, `Review and decide: ${gateName(it.waitingFor.gate)}`)}</button></div>`;
    if (it.waitingFor?.kind === 'baseline') return `<div class="aaction"><p class="aturn approval" role="status">✋ ${A('الوكيل ينتظر قرارك في مسودة فهم المشروع. «تابع» ليس موافقة.', 'The agent waits for your decision on the project understanding draft. “Continue” is not an approval.')}</p><div class="row"><button class="btn go" data-agent-say="${esc(baselineApproveText(it))}">${A('موافق، اعتمد المسودة', 'Approve the draft')}</button><button class="btn" data-suggest="${esc(baselineChangesText(it))}">${A('أريد تعديلات', 'Request changes')}</button></div><span class="tiny muted">${A('«موافق» يرسل: «', '“Approve” sends: “')}${esc(baselineApproveText(it))}${A('». «أريد تعديلات» يكتب بداية الرسالة في الخانة، وأنت تكملها وترسلها.', '”. “Request changes” starts the message in the box; you finish and send it.')}</span></div>`;
    if (it.waitingFor?.kind === 'question') return `<div class="aaction"><p class="aturn approval" role="status">✋ ${A('سألك الوكيل سؤالًا وينتظر إجابتك.', 'The agent asked you a question and waits for your answer.')}</p><button class="btn go" data-act="answer" data-act-item="${esc(it.id)}">${A('أجب عن السؤال', 'Answer the question')}</button></div>`;
    if (turnState === 'reply' && it.state !== 'done') return `<div class="aaction"><button class="btn go" data-agent-continue>${A('تابع', 'Continue')}</button><span class="tiny muted">${A('يرسل: «', 'Sends: “')}${esc(goOnText(it))}${A('»', '”')}</span></div>`;
    return '';
  }
  function suggestionChips(it, turnState = null) {
    const action = chatAction(it, turnState === true ? 'reply' : turnState);
    // With an action shown, its own line replaces the generic "waiting for your reply".
    const turn = action && (it.waitingFor || turnState === 'reply') ? '' : turnLine(turnState === true ? 'reply' : turnState || null, turnState === 'working' ? workingInfo(agent?.events) : null);
    return `${turn}${action}<details class="asugg-more"><summary class="tiny muted">${A('اقتراحات أخرى', 'Other suggestions')}</summary><div class="asugg" role="group" aria-label="${A('اقتراحات', 'Suggestions')}"><span class="tiny muted">${A('اقتراحات (تُكتب في الخانة، وأنت من يرسل):', 'Suggestions (they fill the box; you send):')}</span>${suggestions(it).map((text) => `<button type="button" class="sugg" data-suggest="${esc(text)}"><span aria-hidden="true">↳</span> ${esc(text)}</button>`).join('')}</div></details>`;
  }
  function useSuggestion(text) {
    agentDraft = text;
    const box = document.querySelector('[data-agent-input]');
    if (box) { box.value = text; box.focus(); box.setSelectionRange(text.length, text.length); }
  }
  // PF-0145: on Claude Team/Enterprise accounts the organization may not allow sending from the
  // console. Said once, calmly, in Settings; the connection check decides when Claude Code connects.
  function claudeWarnings(p) {
    if (!p?.warnings?.length) return '';
    const team = /Team|Enterprise/.exec(p.warnings.join(' '))?.[0] ?? 'Team';
    return `<p class="tiny muted" role="note">${A(`حساب Claude ${team}: قد لا تسمح مؤسستك بالإرسال من الكونسول. YallaFlow يتحقق من ذلك عند اتصال Claude Code؛ وإن لم يكن الإرسال متاحًا، تكتب رسالتك هنا وتنسخها وتلصقها في نافذة أوامر Claude Code، ويستمر الكونسول في عرض العمل.`, `Claude ${team} account: your organization may not allow sending from the console. YallaFlow checks this when Claude Code connects; when sending is not available you write here, copy, and paste in the Claude Code terminal, and the console still shows the work.`)}</p>`;
  }
  // PF-0145: a message copied for the terminal carries a short marker, so Claude Code's hooks can
  // tie the work to it (and the same message is never done twice).
  const terminalText = (text, chatId) => `${text}\n\n[yallaflow ${chatId}]`;
  const newChatId = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
  function messageState(e) {
    if (!e.chatId || !e.state) return '';
    const again = (label) => `<button type="button" class="linkbtn" data-copy="${esc(terminalText(e.text, e.chatId))}" data-copy-what="terminal">${label}</button>`;
    const line = e.state === 'sending' ? A('جارٍ الإرسال…', 'Sending…')
      : e.state === 'received' ? A('تم الاستلام ✓', 'Received ✓')
      : e.state === 'answered' ? A('تم الرد ✓', 'Answered ✓')
      : e.state === 'copied' ? `${A('تم النسخ. الصقها في نافذة أوامر Claude Code.', 'Copied. Paste it in the Claude Code terminal.')} ${again(A('انسخ مرة أخرى', 'Copy again'))}`
      : `${A('لم يتأكد وصولها، ولم تُرسل مرة أخرى. قد يكون Claude Code مشغولًا.', 'Delivery unconfirmed, and it was not sent again. Claude Code may be busy.')} ${again(A('انسخ لنافذة الأوامر', 'Copy for terminal'))}`;
    return `<span class="amsg-state tiny ${e.state === 'unconfirmed' ? 'warn' : 'muted'}" data-msg-state="${esc(e.state)}">${line}</span>`;
  }
  // PF-0103: one agent per checkout, switched from the item that needs it. An idle Codex
  // session is ended here; Claude Code closes only in its terminal (unlinking would leave it
  // able to edit files), and the chat continues with Codex once it has disconnected.
  let switchWanted = null; // work item id waiting for Claude Code to close
  function switchHere(it, s) {
    if (readOnly || it.project) return '';
    const codexReady = (agent?.providers ?? []).some((p) => p.id === 'codex' && p.ready);
    // PF-0109: when the other item waits for the developer, say so and lead there.
    const other = s.workId && s.workId !== it.id ? agentAttention() : null;
    if (other && other.workId === s.workId) return `<div class="aswitch"><p class="small"><b>${other.kind === 'approval' ? '✋' : '💬'} ${esc(other.label)}.</b> ${A(`لكي تبدأ ${it.id}، أنهِ أولًا ما تنتظره ${s.workId}.`, `To start ${it.id}, first handle what ${s.workId} is waiting for.`)}</p><button class="btn sm go" data-chat-item="${esc(s.workId)}" data-chat-draft="">${A(`افتح ${s.workId}`, `Open ${s.workId}`)}</button></div>`;
    // PF-0110: the session's item is finished: one click ends it, starts Codex here and sends
    // the whole-job message shown on the button.
    const heldItem = s.workId && s.workId !== it.id ? byId(s.workId) : null;
    const heldDone = heldItem && (heldItem.state === 'done' || heldItem.lifecycle?.state === 'closed');
    if (heldDone && s.provider === 'codex' && s.status !== 'working' && !(agent.pending ?? []).length) {
      return `<div class="aswitch"><p class="small">✓ ${A(`${s.workId} انتهت، وجلستها ما زالت مفتوحة.`, `${s.workId} is finished; its session is still open.`)}</p><button class="btn go" data-agent-switch-start="${esc(it.id)}">${A(`ابدأ ${it.id} بـ Codex`, `Start ${it.id} with Codex`)}</button><span class="tiny muted">${A('يُنهي جلسة', 'Ends the')} ${esc(s.workId)} ${A('، ويبدأ جلسة جديدة هنا، ويرسل:', ' session, starts a new one here and sends:')} «${esc(goText(it))}»</span></div>`;
    }
    if (s.provider === 'codex') {
      if (s.status === 'working') return `<div class="aswitch"><p class="small">⏳ ${A(`Codex يعمل الآن على ${s.workId}. انتظر حتى ينتهي، وبعدها يمكنك بدء ${it.id}.`, `Codex is working on ${s.workId}. Wait for it to finish, then you can start ${it.id}.`)}</p><button class="btn sm ghost" data-chat-item="${esc(s.workId)}" data-chat-draft="">${A(`تابع ${s.workId}`, `Watch ${s.workId}`)}</button></div>`;
      return `<div class="aswitch"><p class="small">${A(`Codex متوقف على ${s.workId}. يمكنك إنهاء جلسته (تبقى في «الجلسات السابقة» وتعود إليها لاحقًا) والعمل على ${it.id} هنا.`, `Codex is idle on ${s.workId}. You can end its session (it stays under earlier sessions to resume later) and work on ${it.id} here.`)}</p><button class="btn sm go" data-agent-switch-end>${A(`أنهِ جلسة ${s.workId} واعمل هنا`, `End the ${s.workId} session and work here`)}</button></div>`;
    }
    if (s.provider === 'claude' && codexReady) {
      if (s.status === 'working') return `<p class="tiny muted">⏳ ${A('Claude Code يعمل الآن. انتظر حتى ينتهي إذا أردت التبديل إلى Codex.', 'Claude Code is working. Wait for it to finish if you want to switch to Codex.')}</p>`;
      if (switchWanted === it.id) return `<div class="aswitch" role="status"><p class="small"><b>${A('بانتظار إغلاق Claude Code…', 'Waiting for Claude Code to close…')}</b> ${A('اكتب /exit في نافذة أوامر Claude Code. بمجرد إغلاقه، ستتحول المحادثة هنا إلى Codex ومعها رسالة أولى جاهزة.', 'Type /exit in the Claude Code terminal. As soon as it closes, this chat switches to Codex with a prepared first message.')}</p><button class="btn sm ghost" data-agent-switch-cancel>${A('إلغاء', 'Cancel')}</button></div>`;
      return `<div class="aswitch"><p class="small">${A(`تريد العمل على ${it.id} بـ Codex؟ يعمل وكيل واحد فقط في المشروع، لذا يجب إغلاق Claude Code أولًا.`, `Want Codex on ${it.id}? Only one agent works in the project at a time, so Claude Code closes first.`)}</p><button class="btn sm" data-agent-switch-codex="${esc(it.id)}">${A('استخدم Codex لهذه المهمة', 'Use Codex for this item')}</button></div>`;
    }
    return '';
  }
  function toggleChat(force) {
    chatOpen = force ?? !chatOpen;
    store.set('chatOpen', chatOpen);
    chatForceEnd = chatOpen;
    render();
    if (chatOpen) { if (agentsOn && (!agent || agent.pid !== pid)) loadAgent().then(render); else if (!agentsOn && !agentInfo) loadAgentInfo().then(render); document.querySelector('#chatwin [data-agent-input], #chatwin button')?.focus(); }
    else document.querySelector('.chatfab')?.focus();
  }
  // ---------- continuing a stopped work item with another agent (PF-0066) ----------
  // The stop comes from Core's session records and this run's events; the console never
  // switches on its own, and the continue message is prepared, never sent for the developer.
  const STOP_LABEL = {
    usage_limit: { ar: 'وصل إلى حد الاستخدام في الاشتراك', en: 'reached its subscription usage limit' },
    error: { ar: 'توقف بسبب خطأ', en: 'stopped on an error' },
    crashed: { ar: 'توقف فجأة', en: 'stopped unexpectedly' },
    ended: { ar: 'أُنهيت جلسته', en: 'had its session ended' },
    disconnected: { ar: 'انفصل', en: 'disconnected' },
    unlinked: { ar: 'فُصل عن YallaFlow', en: 'was unlinked from YallaFlow' }
  };
  const stopText = (reason) => L(STOP_LABEL[reason] ?? STOP_LABEL.error);
  function itemStop(it) {
    const s = agent?.session;
    if (s && s.workId === it.id) {
      // The latest stop of this run counts only if nothing was sent or started after it.
      const last = [...(agent.events ?? [])].reverse().find((e) => ['session.stopped', 'session.started', 'message.sent', 'turn.started', 'session.connected'].includes(e.type));
      if (last?.type === 'session.stopped' && last.stop && (s.provider === 'codex' ? s.status !== 'working' : !s.connected || ['usage_limit', 'error'].includes(last.stop.reason))) return { provider: last.provider ?? s.provider, ...last.stop, live: true };
      return null;
    }
    if (s) return null; // another item's session owns the checkout
    const rec = (agent?.history ?? []).find((h) => h.workId === it.id);
    return rec?.lastStop ? { provider: rec.provider, ...rec.lastStop, live: false } : null;
  }
  function continueText(it, stop) {
    const who = PROVIDER[stop.provider] ?? stop.provider;
    return A(`تابع ${it.id}. الوكيل الذي سبقك (${who}) ${stopText(stop.reason)}. ابدأ بـ yallaflow handoff ${it.id} وتابع من حالة المهمة المسجّلة.`,
      `Continue ${it.id}. The previous agent (${who}) ${stopText(stop.reason)}. Start with yallaflow handoff ${it.id} and continue from the recorded state of the work item.`);
  }
  function stopCard(it) {
    if (it.project) return '';
    const stop = itemStop(it);
    if (!stop || readOnly) return '';
    const who = PROVIDER[stop.provider] ?? esc(stop.provider);
    const others = (agent?.providers ?? []).filter((p) => p.ready && !(p.id === stop.provider && stop.live && stop.reason === 'usage_limit'));
    const retry = stop.reason === 'usage_limit' ? (stop.retryAt ? A(` يمكنك المتابعة معه مرة أخرى بعد ${esc(stop.retryAt)}.`, ` You can continue with it again after ${esc(stop.retryAt)}.`) : A(' يمكنك المتابعة معه مرة أخرى عندما يُعاد ضبط الحد.', ' You can continue with it again once the limit resets.')) : '';
    const text = continueText(it, stop);
    return `<div class="astop" role="status"><p class="small"><b>${who} ${esc(stopText(stop.reason))}.</b>${retry} ${A('العمل محفوظ في المهمة، فيمكن لأي وكيل أن يتابعه.', 'The work is saved in the work item, so any agent can continue it.')}</p>
      ${stop.detail && stop.reason !== 'ended' ? `<p class="tiny muted" dir="auto">${esc(stop.detail)}</p>` : ''}
      <div class="row">${others.map((p) => `<button class="btn sm go" data-agent-switch="${esc(p.id)}" ${agentBusy ? 'disabled' : ''}>${A(`تابع بـ ${PROVIDER[p.id]}`, `Continue with ${PROVIDER[p.id]}`)}</button>`).join('')}<button class="btn sm ghost" data-copy="${esc(text)}">${A('انسخ رسالة المتابعة لنافذة الأوامر', 'Copy the continue message for a terminal')}</button></div>
      <p class="tiny muted">${A('تُجهَّز الرسالة في خانة الكتابة ولا تُرسل إلا عندما تضغط «أرسل».', 'The message is prepared in the message box and is sent only when you press Send.')}</p></div>`;
  }
  function sessionHistory(it) {
    if (it.project) return '';
    const rows = (agent?.history ?? []).filter((h) => h.workId === it.id).slice(0, 6);
    if (!rows.length) return '';
    const state = (h) => h.lastStop ? stopText(h.lastStop.reason) : h.status === 'running' ? A('تعمل', 'running') : A('انتهت', 'ended');
    return `<details class="ahist"><summary class="tiny muted">${A('الجلسات على هذه المهمة', 'Agent sessions on this item')} (${rows.length})</summary><ul class="tiny">${rows.map((h) => `<li><b>${esc(PROVIDER[h.provider] ?? h.provider)}</b> · ${ago(h.startedAt)}${h.endedAt ? ` → ${ago(h.endedAt)}` : ''} · ${esc(state(h))}</li>`).join('')}</ul></details>`;
  }
  // PF-0134: Connect also opens Claude Code in a terminal in the project folder.
  async function openClaudeTerminal(r) {
    agentLaunch = r?.launch?.command ?? null;
    agentTerminal = null;
    if (!agentLaunch || readOnly) return;
    try { agentTerminal = await post(`/api/p/${pid}/agents/open-terminal`, '{}', { 'Content-Type': 'application/json' }); } catch (err) { agentTerminal = { error: why(err) }; }
  }
  async function switchAgent(to, it) {
    const stop = itemStop(it);
    if (!stop) return;
    const s = agent?.session;
    // The old session is ended (Codex) or unlinked (Claude) first: one session per checkout.
    if (s?.provider === 'codex' && !(await agentAction('end', {}))) return;
    if (s?.provider === 'claude' && !(await agentAction('disconnect', {}, () => { agentLaunch = null; agentTerminal = null; }))) return;
    agentProvider = to;
    const ok = to === 'codex'
      ? await agentAction('start', { provider: 'codex', workId: it.id, mode: agentMode })
      : await agentAction('connect', { provider: 'claude', workId: it.id }, openClaudeTerminal);
    if (ok) { agentDraft = continueText(it, stop); renderAgent(); }
  }

  // PF-0069: the picker points to Setup → Agents when an agent is off or not ready here.
  function setupHint() {
    const claudeOff = agentsClaudeAvailable && !(agent?.providers ?? []).some((p) => p.id === 'claude');
    const notReady = (agent?.providers ?? []).some((p) => !p.ready);
    if (!claudeOff && !notReady) return '';
    if (claudeOff && !readOnly) return `<p class="tiny muted">${A('Claude Code (تجريبي) غير مفعّل لهذا المشروع.', 'Claude Code (experimental) is off for this project.')} <button type="button" class="linkbtn" data-agent-choose="claude">${A('استخدمه لهذا المشروع', 'Use it for this project')}</button></p>`;
    return `<p class="tiny muted">${claudeOff ? A('Claude Code (تجريبي) غير مفعّل لهذا المشروع.', 'Claude Code (experimental) is off for this project.') : A('يوجد وكيل غير جاهز.', 'An agent is not ready.')} <a href="#/settings/agents" data-setup-agents>${A('افتح الإعدادات ← الوكلاء', 'Open Settings → Agents')}</a></p>`;
  }

  // PF-0133: the readiness agent step (status 'choose' until this project's agent is chosen).
  const agentStep = () => (readiness?.pid === pid ? readiness.data?.steps?.find((st) => st.id === 'agent') : null);
  // PF-0165: the conversation itself: the control that loads older messages, then every loaded
  // entry. User messages and replies are always shown whole; only tool steps fold.
  let chatOlder = { busy: false, error: null }; // loading older messages
  function chatOlderBar() {
    const t = agent?.transcript ?? {};
    if (chatOlder.error) return `<div class="chatolder" data-chat-older="error" role="alert"><span class="small">${A('تعذّر تحميل الرسائل الأقدم؛ هي محفوظة ولم تُحذف.', 'Older messages could not be loaded; they are saved, not deleted.')}</span> <button type="button" class="btn sm" data-chat-older-load>${A('حاول مرة أخرى', 'Try again')}</button></div>`;
    if (chatOlder.busy) return `<div class="chatolder" data-chat-older="busy" role="status"><span class="small muted">${A('جارٍ تحميل الرسائل الأقدم…', 'Loading earlier messages…')}</span></div>`;
    if (t.hasOlder) return `<div class="chatolder" data-chat-older="more"><button type="button" class="btn sm ghost" data-chat-older-load>↑ ${A('حمّل الرسائل الأقدم', 'Load earlier messages')}</button><span class="tiny muted">${A('توجد رسائل أقدم محفوظة لم تُحمَّل بعد.', 'There are older saved messages that are not loaded yet.')}</span></div>`;
    if (!agent?.events?.length) return '';
    return `<p class="tiny muted chatolder" data-chat-older="start">${t.saved === false ? A('هذه بداية ما يحتفظ به الكونسول في هذه الجلسة.', 'This is the start of what the console holds for this run.') : A('هذه بداية المحادثة المحفوظة على هذا الجهاز. يُحتفظ بآخر ما يقارب 16 ميجابايت من المحادثة؛ الأقدم من ذلك لا يُحفظ.', 'This is the start of the conversation saved on this machine. About the last 16 MB of conversation is kept; anything older is not saved.')}</p>`;
  }
  function chatEntriesHtml() {
    const toolLine = (e) => `<div class="atool ${e.status === 'failed' ? 'fail' : e.status === 'completed' ? 'done' : ''}"><span>${e.status === 'completed' ? '✓' : e.status === 'failed' ? '✕' : '●'}</span> <span dir="auto">${esc(toolTitle(e.title))}</span>${receiptClock(e.at) ? ` <span class="rc-at ltr">${receiptClock(e.at)}</span>` : ''}</div>${failWhy(e)}`;
    return groupSteps(agentEntries(agent.events)).map((e) => e.kind === 'user' ? `<div class="amsg me"><p>${esc(e.text)}</p>${messageState(e)}</div>` : e.kind === 'agent' ? `<div class="amsg richtext">${richText(e.text)}</div>` : e.kind === 'steps' ? stepsLine(e.steps, toolLine) : e.kind === 'tool' ? stepReceipt(e) : e.kind === 'perm' ? permCard(e) : `<div class="anote ${e.warn ? 'warn' : ''}">${esc(e.text)}</div>`).join('');
  }
  const chatJump = () => `<button type="button" class="chatjump" data-chat-jump hidden></button>`;
  // Where the conversation is kept, the choice to keep saving it (all projects on this
  // machine), and deleting what this project saved. Turning saving off deletes nothing.
  function chatSaveNote() {
    const t = agent?.transcript ?? {};
    const failed = t.saveError ? `<p class="tiny warn" role="alert" data-chat-save-error>${A('تعذّر حفظ المحادثة على القرص؛ ستبقى ظاهرة حتى إغلاق الكونسول فقط.', 'The conversation could not be saved to disk; it stays visible only until the console is closed.')} <span dir="auto">(${esc(t.saveError)})</span></p>` : '';
    const unread = t.readError ? `<p class="tiny warn" role="alert" data-chat-read-error>${A('جزء من المحادثة المحفوظة لم يُقرأ:', 'Part of the saved conversation was not read:')} <span dir="ltr">${esc(t.readError)}</span></p>` : '';
    const on = t.saved !== false;
    const keep = `<details class="chatkeep" data-steps="chat-keep" data-chat-keep ${chatStepsOpen.has('chat-keep') ? 'open' : ''}><summary class="tiny muted">${on ? A('المحادثة تُحفظ على هذا الجهاز', 'This chat is saved on this machine') : A('حفظ المحادثة متوقف', 'Saving the chat is off')}</summary><div class="tiny"><p class="muted">${A('تُحفظ داخل هذا المشروع في <span dir="ltr">.yallaflow/local/agent-chat</span>: خارج Git، ولا يقرؤها غيرك على هذا الجهاز. القيم التي تشبه كلمات السر والمفاتيح تُخفى قبل الحفظ، لكن هذا لا يضمن إخفاء كل سر.', 'It is kept inside this project in <span dir="ltr">.yallaflow/local/agent-chat</span>: outside Git and readable only by you on this machine. Values that look like passwords or keys are hidden before saving, but that does not guarantee every secret is caught.')}</p><label class="optin"><input type="checkbox" data-chat-save-toggle ${on ? 'checked' : ''}> ${A('احفظ الرسائل الجديدة على هذا الجهاز (لكل المشاريع)', 'Save new messages on this machine (all projects)')}</label>${on ? '' : `<p class="muted" data-chat-save-off>${A('الرسائل الجديدة تبقى حتى إغلاق الكونسول فقط. ما حُفظ من قبل باقٍ كما هو؛ امسحه بالزر أدناه إن أردت.', 'New messages stay only until the console is closed. What was saved before is kept as it is; delete it with the button below if you want.')}</p>`}<button type="button" class="btn sm ghost danger" data-chat-clear>${A('امسح المحادثة المحفوظة لهذا المشروع…', 'Delete this project\'s saved chat…')}</button></div></details>`;
    return `${failed}${unread}${keep}`;
  }
  function agentPanel(it) {
    // PF-0133: no agent chosen for this project yet — choose it here, first.
    if (!readOnly && agentStep()?.status === 'choose') return `<section class="panel agent" id="agent"><div class="ahead"><h2>${A('اختر وكيل المشروع', 'Choose the project\'s agent')}</h2></div><p class="small muted">${A('أول خطوة: اختر الوكيل الذي سيعمل على هذا المشروع.', 'First step: choose the agent that works on this project.')}</p>${agentChooser()}</section>`;
    if (!agentsOn) return agentOffPanel(it);
    // PF-0165: a failed first load is said, with a way to try again (it used to read "Loading" forever).
    if ((!agent || agent.pid !== pid) && agentError) return `<section class="panel agent" id="agent"><div class="errbar data small" role="alert"><b>${A('تعذّر تحميل المحادثة', 'The chat could not be loaded')}</b><p class="small" dir="auto">${esc(agentError)}</p><button type="button" class="btn sm" data-agent-retry>${A('حاول مرة أخرى', 'Try again')}</button></div><p class="tiny muted">${A('الرسائل المحفوظة لم تُحذف؛ التحميل فقط هو الذي فشل.', 'Saved messages were not deleted; only loading them failed.')}</p></section>`;
    if (!agent || agent.pid !== pid) return `<section class="panel agent" id="agent"><p class="muted">${A('جارٍ تحميل مساحة الوكيل…', 'Loading the agent workspace…')}</p></section>`;
    const s = agent.session;
    const provider = (id) => agent.providers.find((p) => p.id === id);
    const isActive = !it.project && snap?.project?.activeWork === it.id;
    const activation = it.project ? `<span class="tiny muted">${A('محادثة المشروع: غير مربوطة بمهمة. أي تعديل سيفتح له الوكيل مهمة أولًا.', 'Project chat: not tied to a work item. The agent routes any change to a work item first.')}</span>` : isActive ? `<span class="chip done"><i></i>${A('المهمة النشطة', 'Active work item')}</span>` : `<span class="tiny muted">${A('ليست المهمة النشطة.', 'Not the active work item.')}</span> <button class="btn sm ghost" data-agent-activate="${esc(it.id)}">${A('اجعلها النشطة', 'Make it active')}</button>`;
    const head = `<div class="ahead"><h2>${A('الوكيل', 'Agent')}</h2><span class="grow"></span>${activation}</div>`;
    const err = agentError ? `<div class="errbar data small">${esc(agentError)}</div>` : '';
    if (!s && agent.lockedBy) return `<section class="panel agent" id="agent">${head}${err}<div class="awarn" role="status">${A('جلسات الوكيل في هذه النسخة من المشروع تتبع كونسول YallaFlow آخر يعمل الآن. استخدمه، أو أغلقه أولًا.', 'Agent sessions in this checkout belong to another running YallaFlow console. Use that console, or stop it first.')}</div><p class="tiny muted" dir="ltr">${esc(agent.lockedBy.message)}</p></section>`;
    if (!s || (s.workId && s.workId !== it.id && (s.provider === 'codex' || it.project))) {
      if (s) return `<section class="panel agent" id="agent">${head}${err}<p class="small">${A(`توجد جلسة ${PROVIDER[s.provider]} تعمل على`, `A ${PROVIDER[s.provider]} session is active for`)} <a href="#/item/${encodeURIComponent(s.workId)}" class="ltr">${esc(s.workId)}</a>. ${A('جلسة واحدة فقط في كل نسخة من المشروع.', 'Only one agent session runs per checkout.')}</p>${planAwaitAgent?.pid === pid && planAwaitAgent.sentTo ? `<p class="small" role="status">${A(`أُرسل طلب تجهيز التشغيل إلى هذه الجلسة على ${esc(s.workId)}. سيظهر الاقتراح في صفحة «التشغيل» تلقائيًا، والرد في محادثة ${esc(s.workId)}.`, `The run setup request was sent to this session on ${esc(s.workId)}. The proposal appears on the Run page by itself; the reply is in ${esc(s.workId)}'s chat.`)}</p>` : ''}${switchHere(it, s)}</section>`;
      // PF-0134: the chat opens on the agent chosen for this project and lists only it.
      const chosenHere = agentStep()?.status && agentStep().status !== 'choose' ? agentStep().provider : null;
      const choice = agentProvider ?? (chosenHere && provider(chosenHere) ? chosenHere : null) ?? agent.providers.find((p) => p.ready)?.id ?? 'codex';
      const p = provider(choice);
      const listed = chosenHere && provider(chosenHere) && !agentProvider ? agent.providers.filter((x) => x.id === chosenHere) : agent.providers;
      const other = chosenHere && !agentProvider && !readOnly ? (chosenHere === 'claude' ? 'codex' : agentsClaudeAvailable ? 'claude' : null) : null;
      const otherLink = other ? `<p class="tiny muted">${A('وكيل هذا المشروع', 'This project\'s agent')}: <b>${PROVIDER[chosenHere]}</b> · <button type="button" class="linkbtn" data-agent-choose="${other}">${A(`استخدم ${PROVIDER[other]} بدلًا منه`, `Use ${PROVIDER[other]} instead`)}</button></p>` : '';
      const picks = listed.map((x) => `<label class="apick ${x.ready ? '' : 'off'}"><input type="radio" name="agentProvider" value="${x.id}" ${x.id === choice ? 'checked' : ''}><span><b>${PROVIDER[x.id]}</b>${x.experimental ? ` <i class="exp">${A('تجريبي', 'experimental')}</i>` : ''}<small>${x.ready ? (x.id === 'codex' ? A('اشتراك ChatGPT الخاص بك', 'Your ChatGPT subscription') : A(`اشتراك Claude الخاص بك${x.auth?.plan ? ` (${x.auth.plan})` : ''}`, `Your Claude subscription${x.auth?.plan ? ` (${x.auth.plan})` : ''}`)) : A('غير جاهز', 'Not ready')}</small></span></label>`).join('');
      const problems = (p && !p.ready ? `<ul class="aprob">${p.problems.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
      let action = '';
      if (p?.ready && p.capabilities.start) action = `<div class="row"><label class="small">${A('الصلاحيات', 'Permissions')} <select data-agent-mode>${p.capabilities.modes.map((m) => `<option value="${m}" ${m === agentMode ? 'selected' : ''}>${L(MODE_LABEL[m])}</option>`).join('')}</select></label><span class="grow"></span><button class="btn go" data-agent-start ${agentBusy ? 'disabled' : ''}>${A('ابدأ جلسة Codex', 'Start Codex session')}</button></div>${agent.resumable.length ? `<div class="tiny muted">${A('جلسات سابقة:', 'Earlier sessions:')} ${agent.resumable.map((r) => `<button class="linkbtn" data-agent-resume="${esc(r.id)}">${esc(r.workId ?? '—')} · ${ago(r.startedAt)}</button>`).join(' ')}</div>` : ''}`;
      else if (p?.ready && p.id === 'claude') action = `<div class="row"><span class="small grow">${A('Claude Code يعمل في نافذة الأوامر لديك باشتراكك. YallaFlow يتصل به فقط، ولا يشغّله.', 'Claude Code runs in your terminal with your subscription. YallaFlow connects to it; it never runs it.')}</span><button class="btn go" data-agent-connect ${agentBusy ? 'disabled' : ''}>${A('وصّل Claude Code', 'Connect Claude Code')}</button></div>`;
      // PF-0072: a prepared message (for example the runtime plan request) waits for a session.
      const waiting = agentDraft.trim() ? `<div class="anote" role="status" data-draft-waiting><b class="small">${A('توجد رسالة جاهزة بانتظارك', 'A prepared message is waiting')}</b><p class="tiny">${A('ابدأ جلسة أو وصّل Claude Code، وستجدها في خانة الكتابة لتراجعها وترسلها بنفسك. لم يُرسل أي شيء.', 'Start a session or connect Claude Code and it will be in the message box for you to review and send. Nothing was sent.')}</p><details><summary class="tiny">${A('اعرض الرسالة', 'Show the message')}</summary><pre class="cli small" dir="ltr" style="white-space:pre-wrap">${esc(agentDraft)}</pre></details></div>` : '';
      // PF-0165: the conversation stays readable after its session ended (it used to vanish here).
      const past = chatEntriesHtml();
      const earlier = past ? `<div class="apast" data-chat-past><p class="tiny muted">${A('المحادثة السابقة في هذا المشروع (للقراءة؛ ابدأ جلسة لتكمل):', 'The earlier conversation in this project (to read; start a session to continue):')}</p><div class="astream" aria-label="${A('المحادثة السابقة', 'Earlier conversation')}">${chatOlderBar()}${past}</div>${chatSaveNote()}</div>` : '';
      return `<section class="panel agent" id="agent">${head}${err}${earlier}${stopCard(it)}${waiting}${chatJump()}<div class="apicks">${picks}</div>${otherLink}${problems}${action}${otherLink ? '' : setupHint()}<p class="tiny muted">${A('يستخدم الوكيل اشتراكك الموجود فقط، دون مفاتيح API. أذونات الأدوات ليست موافقات YallaFlow.', 'Agents use only your existing subscription, never API keys. Tool permissions are not YallaFlow approvals.')}</p></section>`;
    }
    const cap = provider(s.provider)?.capabilities ?? {};
    const modeChip = s.mode ? `<span class="chip ${autoApproves(s.mode) ? 'wait' : 'todo'}" title="${esc(L(MODE_LABEL[s.mode] ?? { ar: esc(s.mode), en: esc(s.mode) }))}">${esc(s.mode)}</span>` : '';
    const warn = isForbidden(s.mode) ? `<div class="awarn" role="alert">⛔ ${esc(L(MODE_LABEL.bypassPermissions))}. ${A('غيّر الوضع من Claude Code.', 'Change the mode in Claude Code.')}</div>` : autoApproves(s.mode) ? `<div class="awarn">⚠ ${esc(L(MODE_LABEL[s.mode]))}. ${A('ليس كل فعل سيظهر هنا كطلب إذن.', 'Not every action will appear here as a permission request.')}</div>` : '';
    // PF-0145: one connection state. The console sends to Claude Code itself only after the
    // connection check was acknowledged; otherwise it is Terminal mode, a normal way to work.
    const claude = s.provider === 'claude';
    const terminal = claude && s.connected && s.channel !== 'verified';
    const checking = terminal && s.channel === 'checking';
    const working = s.status === 'working';
    const state = claude && !s.connected ? A('في انتظار Claude Code', 'Waiting for Claude Code')
      : checking ? A('جارٍ التحقق من الاتصال…', 'Checking the connection…')
      : terminal ? (working ? A('وضع نافذة الأوامر · يعمل…', 'Terminal mode · working…') : A('وضع نافذة الأوامر', 'Terminal mode'))
      : working ? A('يعمل…', 'Working…') : s.status === 'starting' ? A('جارٍ البدء…', 'Starting…') : A('جاهز', 'Ready');
    const controls = [
      cap.stop && s.status === 'working' ? `<button class="btn sm ghost" data-agent-cancel>${A('أوقف', 'Stop')}</button>` : '',
      cap.end ? `<button class="btn sm ghost" data-agent-end>${A('أنهِ الجلسة', 'End session')}</button>` : '',
      s.provider === 'claude' ? `<button class="btn sm ghost" data-agent-disconnect>${A('افصل من YallaFlow', 'Unlink')}</button>` : ''
    ].join('');
    const copyBlock = (text) => `<pre class="cli" dir="ltr">${esc(text)}</pre><button class="btn sm ghost" data-copy="${esc(text)}">${A('انسخ', 'Copy')}</button>`;
    // PF-0134: Connect opens Claude Code in a terminal; the developer only confirms its prompt there.
    const launch = s.provider === 'claude' && !s.connected && agentLaunch && agentTerminal?.opened
      ? `<div class="alaunch"><p class="small">${A('فُتح Claude Code في نافذة أوامر في مجلد المشروع. وافق على تحذير القناة التجريبية هناك، وستتصل المحادثة هنا تلقائيًا.', 'Claude Code opened in a terminal in the project folder. Accept its development-channel prompt there; this chat connects by itself.')}</p><details class="tiny"><summary class="muted">${A('لم يُفتح؟ شغّل الأمر بنفسك', 'Did not open? Run the command yourself')}</summary>${copyBlock(agentLaunch)}</details></div>`
      : s.provider === 'claude' && !s.connected && agentLaunch ? `<div class="alaunch">${agentTerminal?.error ? `<p class="tiny muted">${esc(agentTerminal.error)}</p>` : ''}<p class="small">${A('شغّل Claude Code بنفسك في مجلد المشروع بهذا الأمر. سيعرض Claude Code تحذير القناة التجريبية، والقرار لك.', 'Start Claude Code yourself in the project folder with this command. Claude Code shows its own development-channel warning; the decision is yours.')}</p><pre class="cli" dir="ltr">${esc(agentLaunch)}</pre><button class="btn sm ghost" data-copy="${esc(agentLaunch)}">${A('انسخ', 'Copy')}</button></div>` : '';
    const entries = chatEntriesHtml();
    const canSend = cap.send && (s.provider === 'codex' ? s.status === 'idle' : s.connected);
    // PF-0105: before the first message on an item, the box holds the whole-job instruction.
    // PF-0154: an item waiting for the developer's answer or review is not started again:
    // no whole-job draft is seeded, and one seeded earlier and left untouched is dropped.
    if (it.waitingFor && !it.project && agentDraft === goText(it)) agentDraft = '';
    if (canSend && !it.project && !it.waitingFor && it.state !== 'done' && !agentDraft && !agentEntries(agent.events).some((e) => e.kind === 'user')) agentDraft = goText(it);
    const how = !claude || !s.connected ? ''
      : checking ? A('جارٍ التحقق من إمكانية الإرسال من الكونسول. إلى أن ينتهي، اكتب رسالتك وانسخها والصقها في نافذة أوامر Claude Code.', 'Checking whether the console can send to Claude Code. Until then, write your message, copy it, and paste it in the Claude Code terminal.')
      : terminal ? `${A('اكتب رسالتك هنا، انسخها، ثم الصقها في نافذة أوامر Claude Code.', 'Write your message here, copy it, then paste it in the Claude Code terminal.')} ${s.monitoring ? A('الكونسول يعرض العمل أولًا بأول.', 'The console shows the work as it happens.') : A('سيظهر العمل هنا عندما يبدأ Claude Code.', 'The work appears here once Claude Code starts.')}`
      : A('الإيقاف والإنهاء يتمّان من Claude Code نفسه (Esc). تصل الردود كرسائل كاملة.', 'Stop and end happen in Claude Code itself (Esc). Replies arrive as whole messages.');
    return `<section class="panel agent" id="agent">${head}${err}
      <div class="abar"><b>${PROVIDER[s.provider]}</b>${s.provider === 'claude' ? ` <i class="exp">${A('تجريبي', 'experimental')}</i>` : ''}<span class="chip active"><i></i>${esc(state)}</span>${s.auth ? `<span class="chip todo">${esc(s.auth)}</span>` : ''}${modeChip}<span class="grow"></span>${controls}</div>
      ${!it.project && !s.workId ? `<p class="tiny muted">${A('هذه جلسة محادثة المشروع، وليست مربوطة بهذه المهمة.', 'This is the project chat session; it is not tied to this work item.')}</p>` : ''}${s.provider === 'claude' && !it.project ? switchHere(it, s) : ''}${warn}${stopCard(it)}${launch}
      <div class="astream" aria-live="polite">${chatOlderBar()}${entries || `<p class="tiny muted">${it.project ? A('اسأل الوكيل عن المشروع، مثلًا: «ما الذي ينتظرني؟».', 'Ask the agent about the project, for example: "What is waiting for me?".') : A(`اكتب للوكيل، مثلًا: «تابع ${it.id}».`, `Message the agent, for example: "Continue ${it.id}".`)}</p>`}</div>
      ${chatSaveNote()}${chatJump()}${sessionHistory(it)}${suggestionChips(it, (agent.pending ?? []).length ? 'approval' : s.status === 'working' ? 'working' : canSend && agentEntries(agent.events).at(-1)?.kind === 'agent' ? 'reply' : null)}${sessionRules(it, s)}<form class="acompose" data-agent-form ${terminal ? 'data-terminal' : ''}><textarea data-agent-input rows="2" maxlength="20000" placeholder="${A(`اكتب لـ ${PROVIDER[s.provider]}…`, `Message ${PROVIDER[s.provider]}…`)}" ${canSend ? '' : 'disabled'}>${esc(agentDraft)}</textarea><button class="btn go" type="submit" ${canSend && !agentBusy ? '' : 'disabled'}>${terminal ? A('انسخ لنافذة الأوامر', 'Copy for terminal') : A('أرسل', 'Send')}</button></form>
      ${how ? `<p class="tiny muted" data-agent-how>${how}</p>` : ''}</section>`;
  }
  // Returns false when the action failed. Its error survives the state reload that follows
  // (loadAgent clears agentError on success), so a refused send is never silent (PF-0065).
  async function agentAction(action, body, after) {
    agentBusy = true; agentError = null; renderAgent();
    let failed = null;
    try { const result = await agentPost(action, body); await after?.(result); } catch (e) { failed = e.message; }
    agentBusy = false;
    await loadAgent();
    if (failed) agentError = failed;
    renderAgent();
    return !failed;
  }

  // The one thing to do next, in plain words, from Core's verdict (never computed here).
  // ---------- work management (1.4.0): every action is Core's own command ----------
  // The console never decides a move: it asks Core (through the server) and shows Core's answer.
  const ACTION_LABEL = {
    activate: { ar: 'اجعلها النشطة', en: 'Make it active' }, advance: { ar: 'انقلها إلى المرحلة التالية', en: 'Move to the next stage' },
    hold: { ar: 'أوقفها مؤقتًا…', en: 'Put on hold…' }, resume: { ar: 'استأنف العمل عليها', en: 'Resume' },
    close: { ar: 'أغلقها دون تسليم…', en: 'Close without delivery…' }, reopen: { ar: 'أعِد فتحها…', en: 'Reopen…' },
    revise: { ar: 'عدّل الطلب…', en: 'Edit request…' }, answer: { ar: 'أجب…', en: 'Answer…' }
  };
  function itemActions(it) {
    if (readOnly) return [];
    const lifecycle = it.lifecycle?.state;
    if (lifecycle === 'on_hold') return ['resume', 'close'];
    if (lifecycle === 'closed') return ['reopen'];
    if (it.state === 'done') return ['reopen'];
    const list = [];
    if (snap?.project?.activeWork !== it.id) list.push('activate');
    if (it.requestEditable) list.push('revise');
    if (it.routing !== 'pending' && !it.baselineStep) list.push('advance');
    if (it.waitingFor?.kind === 'question') list.push('answer');
    list.push('hold', 'close');
    return list;
  }
  // PF-0191 (stage 4): on the item page the now banner carries the review and answer buttons, so
  // the bar leaves them out there (`banner`); the card menu keeps the whole bar.
  function actionBar(it, { banner = false } = {}) {
    const acts = itemActions(it).filter((a) => !(banner && a === 'answer' && it.waitingFor?.kind === 'question'));
    if (!acts.length && !(it.waitingFor?.kind === 'review' && !readOnly && !banner)) return '';
    const blocked = it.blocker && it.state !== 'done' && !it.lifecycle;
    const gate = it.waitingFor?.kind === 'review' && !readOnly && !banner ? `<button class="btn sm go" data-gate="${esc(it.waitingFor.gate)}" data-gate-item="${esc(it.id)}">${A(`راجع وقرّر (${it.waitingFor.gate})`, `Review and decide (${it.waitingFor.gate})`)}</button>` : '';
    // PF-0092: the main actions stay visible; editing, holding and closing sit under «More».
    const SECONDARY = ['revise', 'hold', 'close'];
    const button = (a) => {
      const off = a === 'advance' && blocked;
      return `<button class="btn sm ${a === 'close' ? 'ghost danger' : 'ghost'}" data-act="${a}" data-act-item="${esc(it.id)}" ${off ? `aria-disabled="true" title="${esc(it.blocker)}"` : ''}>${L(ACTION_LABEL[a])}</button>`;
    };
    // PF-0093: moving the stage only works once the current stage's work is recorded, so the
    // button is hidden until then; the why line says, in words, whose turn it is.
    const main = acts.filter((a) => (!SECONDARY.includes(a) || it.lifecycle) && !(a === 'advance' && blocked));
    const more = acts.filter((a) => SECONDARY.includes(a) && !it.lifecycle);
    return `<section class="actbar" aria-label="${A('إجراءات المهمة', 'Work item actions')}">${gate}${main.map(button).join('')}${more.length ? `<details class="actmore"><summary class="btn sm ghost">⋯ ${A('المزيد', 'More')}</summary><div class="actmenu">${more.map(button).join('')}</div></details>` : ''}${blocked && blockerText(it.blocker) !== nowText(it) ? `<p class="tiny muted why">${A('لماذا ما زالت في هذه المرحلة:', 'Why it is still at this stage:')} ${iso(blockerText(it.blocker))}${lang === 'ar' ? '' : it.nextAction ? ` · <span class="ltr">${esc(it.nextAction)}</span>` : ''}</p>` : ''}${it.lifecycle ? `<p class="tiny muted why">${esc(it.blocker ?? '')}</p>` : ''}</section>`;
  }

  // One dialog for every action; fields follow the action. Core's refusal is shown as-is.
  function actionFields(kind, it, request = '') {
    const area = (name, label, required = true) => `<label class="fld">${label}<textarea name="${name}" rows="3" maxlength="10000" ${required ? 'required' : ''}></textarea></label>`;
    if (kind === 'hold') return area('reason', A('السبب', 'Reason'));
    if (kind === 'resume') return area('note', A('ملاحظة (اختياري)', 'Note (optional)'), false);
    if (kind === 'revise') return `<p class="small muted">${A('يمكنك تعديل الطلب ما دام العمل لم يبدأ. ستبقى النسخة القديمة والمرفقات محفوظة.', 'You can edit the request until work starts. Previous versions and attachments are kept.')}</p><label class="fld">${A('الطلب بعد التعديل', 'Revised request')}<textarea name="text" rows="6" maxlength="20000" required>${esc(request)}</textarea></label>${area('reason', A('السبب', 'Reason'))}${attachmentFields()}`;
    if (kind === 'answer') {
      // PF-0143 (G4): each question is shown with its text, not only its id.
      const known = detail?.item?.id === it.id ? detail.questions ?? [] : [];
      const text = (q) => known.find((x) => x.id === q)?.question ?? '';
      const ids = it.waitingFor?.questions ?? [];
      return `<label class="fld">${A('السؤال', 'Question')}<select name="question" data-answer-pick>${ids.map((q) => `<option value="${esc(q)}">${esc(q)}${text(q) ? ` — ${esc(text(q).length > 90 ? `${text(q).slice(0, 89)}…` : text(q))}` : ''}</option>`).join('')}</select></label><div class="brief small" data-answer-text dir="auto">${esc(text(ids[0]) || A('جارٍ تحميل نص السؤال…', 'Loading the question…'))}</div>${area('answer', A('الإجابة', 'Answer'))}`;
    }
    if (kind === 'close') return `<label class="fld">${A('النتيجة', 'Outcome')}<select name="outcome"><option value="cancelled">${A('أُلغيت', 'Cancelled')}</option><option value="superseded">${A('استُبدلت بمهمة أخرى', 'Superseded by another item')}</option><option value="duplicate">${A('مكررة', 'Duplicate of another item')}</option></select></label><label class="fld">${A('المهمة البديلة (للمستبدلة أو المكررة)', 'The other item (for superseded or duplicate)')}<input name="by" class="ltr" placeholder="PF-0000" pattern="PF-[A-Za-z0-9-]+"></label>${area('reason', A('السبب', 'Reason'))}<p class="tiny muted">${A('العمل المغلق لا يُحسب أبدًا كمُسلَّم أو مُتحقَّق منه.', 'Closed work is never counted as delivered or verified.')}</p>`;
    if (kind === 'reopen') return `${it.state === 'done' ? `<label class="fld">${A('أعِد فتحها على', 'Reopen to')}<select name="to"><option value="implementation">${A('التنفيذ', 'Implementation')}</option><option value="verification">${A('التحقق', 'Verification')}</option><option value="review">${A('المراجعة', 'Review')}</option></select></label>` : ''}${area('reason', A('السبب', 'Reason'))}`;
    return `<p>${A('سيشغّل YallaFlow هذا الأمر الآن.', 'YallaFlow runs this command now.')}</p>`;
  }
  function openAction(kind, id, preset = {}) {
    const it = byId(id);
    if (!it || readOnly) return;
    document.querySelector('dialog.act')?.remove();
    const d = document.createElement('dialog');
    d.className = 'create act';
    d.setAttribute('aria-labelledby', 'act-h');
    d.innerHTML = `<form data-act-form="${esc(kind)}" data-act-item="${esc(id)}" novalidate><div class="row"><h2 id="act-h" class="grow">${L(ACTION_LABEL[kind])}</h2><button type="button" class="btn ghost sm" data-act-cancel>${A('إلغاء', 'Cancel')}</button></div><p class="tiny muted ltr">${esc(id)} — ${esc(it.title)}</p>${actionFields(kind, it)}<div class="confirm" hidden></div><div class="errbar small" role="alert" hidden></div><div class="row"><span class="grow"></span><button class="btn go" type="submit">${L(ACTION_LABEL[kind]).replace('…', '')}</button></div></form>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    if (kind === 'answer') {
      // PF-0143 (G4): the question texts come from the item's own record (work show).
      const pick = d.querySelector('[data-answer-pick]');
      const box = d.querySelector('[data-answer-text]');
      let questions = detail?.item?.id === id ? detail.questions ?? [] : null;
      const show = () => { const q = (questions ?? []).find((x) => x.id === pick.value); box.textContent = q?.question ?? (questions ? A('النص غير متاح؛ اقرأه في تبويب «الأسئلة والقرارات».', 'The text is not available; read it in the Questions & decisions tab.') : A('جارٍ تحميل نص السؤال…', 'Loading the question…')); };
      pick.addEventListener('change', show);
      if (!questions) {
        const projectId = pid;
        api(`/api/p/${projectId}/work/${encodeURIComponent(id)}`).then((current) => {
          if (!d.isConnected || pid !== projectId) return;
          questions = current.questions ?? [];
          for (const option of pick.options) { const q = questions.find((x) => x.id === option.value); if (q?.question) option.textContent = `${q.id} — ${q.question.length > 90 ? `${q.question.slice(0, 89)}…` : q.question}`; }
          show();
        }).catch(() => { questions = []; if (d.isConnected) show(); });
      }
    }
    if (kind === 'revise') {
      initRequestFiles(d.querySelector('form'));
      const field = d.querySelector('[name="text"]');
      const submit = d.querySelector('button[type="submit"]');
      field.disabled = true;
      submit.disabled = true;
      field.placeholder = A('جارٍ تحميل الطلب كاملًا…', 'Loading the full request…');
      const projectId = pid;
      api(`/api/p/${projectId}/work/${encodeURIComponent(id)}`).then((current) => {
        if (!d.isConnected) return;
        if (pid !== projectId) { d.close(); return; }
        if (!current.item.requestEditable) throw new Error(A('بدأ العمل أو أصبح الطلب غير متاح للتعديل الآن. حدّث الصفحة.', 'Work has started or this request is no longer editable. Refresh the page.'));
        field.value = current.request.raw ?? '';
        field.placeholder = '';
        field.disabled = false;
        submit.disabled = false;
        field.focus();
      }).catch((e) => {
        if (!d.isConnected) return;
        const err = d.querySelector('.errbar');
        err.hidden = false;
        err.textContent = why(e);
      });
    }
    for (const [name, value] of Object.entries(preset)) { const field = d.querySelector(`[name="${name}"]`); if (field) field.value = value; }
    d.showModal();
    d.querySelector('textarea, select, button[type="submit"]')?.focus();
  }
  const answerDeliverText = (id, q, answer) => A(`أجبت عن ${q} في ${id}: «${answer}». الإجابة مسجّلة في YallaFlow. تابع ${id} حتى النهاية، وتوقّف فقط إذا احتجت إلى قرار مني.`, `I answered ${q} for ${id}: "${answer}". It is recorded in YallaFlow. Continue ${id} to the end; stop only if you need a decision from me.`);
  // What really happened to an answer (PF-0174): success only when the agent took it and works again.
  function answerToast(id, delivery) {
    const tag = `<span class="ltr">${esc(id)}</span>`;
    switch (delivery?.state) {
      case 'sent': return `✓ ${A('سُجّلت الإجابة ووصلت إلى الوكيل — يتابع العمل على', 'Answer saved and delivered — the agent is working again on')} ${tag}`;
      case 'busy': return `✓ ${A('سُجّلت الإجابة. الوكيل ما زال مشغولًا؛ عندما يتوقف اضغط «تابع» في المحادثة لكي يقرأها.', 'Answer saved. The agent is still busy; when it stops, press Continue in the chat so it reads it.')} · ${tag}`;
      case 'other-item': return `✓ ${A('تم تسجيل الإجابة. جلسة الوكيل تعمل على مهمة أخرى', 'Answer saved. The agent session works on another item')}${delivery.workId ? ` (<span class="ltr">${esc(delivery.workId)}</span>)` : ''}${A('؛ ستصله الإجابة عندما يعمل على', '; it gets the answer when it works on')} ${tag}.`;
      case 'manual': return `✓ ${A('تم تسجيل الإجابة. اطلب من Claude Code في المحادثة أن يتابع.', 'Answer saved. Tell Claude Code in the chat to continue.')} · ${tag}`;
      case 'failed': return `⚠ ${A('تم تسجيل الإجابة، لكنها لم تصل إلى الوكيل:', 'Answer saved, but it did not reach the agent:')} ${esc(delivery.message ?? '')}`;
      default: return `✓ ${A('تم تسجيل الإجابة. لا توجد جلسة وكيل تعمل على', 'Answer saved. No agent session is running for')} ${tag}${A('؛ ابدأ الوكيل لكي يتابع.', '; start the agent to continue.')}`;
    }
  }
  // PF-0174: an empty verification list says why, from the item's own state (never fake progress).
  function verifyEmptyText(it) {
    if (it.state === 'done') return A('لا يوجد تحقق مسجّل.', 'No verification recorded.');
    if (it.lifecycle?.state === 'on_hold' || it.lifecycle?.state === 'closed') return A('لا يوجد تحقق مسجّل؛ المهمة ليست قيد التنفيذ الآن.', 'No verification recorded; the item is not in progress.');
    if (it.waitingFor?.kind === 'question') return A('لم يبدأ بعد — بانتظار إجابتك على سؤال الوكيل.', 'Not started — waiting for your answer to the agent’s question.');
    if (it.waitingFor?.kind === 'review' || it.waitingFor?.kind === 'baseline') return A('لم يبدأ بعد — بانتظار مراجعتك.', 'Not started — waiting for your review.');
    if (/VERIF/i.test(String(it.stage ?? ''))) return A('التحقق هو الخطوة الحالية؛ لا يوجد تشغيل مسجّل بعد.', 'Verification is the current step; no run is recorded yet.');
    return A(`لم يبدأ بعد — التحقق يأتي بعد التنفيذ. المرحلة الحالية: ${it.stage ?? '—'}.`, `Not started — verification comes after implementation. Current stage: ${it.stage ?? '—'}.`);
  }
  async function submitAction(form) {
    if (form.dataset.busy) return;
    const projectId = pid;
    const kind = form.dataset.actForm;
    const id = form.dataset.actItem;
    const body = {};
    for (const field of form.querySelectorAll('[name]')) if (field.value.trim()) body[field.name] = field.value.trim();
    if (form.querySelector('[name="confirmMinimumVersion"]')?.checked) body.confirmMinimumVersion = true;
    const err = form.querySelector('.errbar');
    err.hidden = true;
    requestBusy(form, true);
    // PF-0174: the answer also goes to the item's own idle agent session, in the page's language.
    if (kind === 'answer' && body.question && body.answer) body.deliverText = answerDeliverText(id, body.question, body.answer);
    let actionResult = null;
    try {
      const serialized = JSON.stringify(body);
      if (kind !== 'revise' || form._savedRevision !== serialized) {
        actionResult = await post(`/api/p/${projectId}/work/${encodeURIComponent(id)}/actions/${kind}`, serialized, { 'Content-Type': 'application/json' });
        if (kind === 'revise') form._savedRevision = serialized;
      }
      if (kind === 'revise' && !await uploadRevisionFiles(form, projectId, id)) {
        err.hidden = false;
        err.textContent = A('حُفظ نص الطلب، لكن بعض المرفقات لم تُرفع. جرّب الحفظ مرة أخرى لإعادة رفعها، أو احذفها.', 'The request text was saved, but some attachments failed. Save again to retry them, or remove them.');
        return;
      }
      form.closest('dialog').close();
      toast(kind === 'answer' ? answerToast(id, actionResult?.delivery) : `✓ ${esc(L(ACTION_LABEL[kind]).replace('…', ''))} · <span class="ltr">${esc(id)}</span>`);
      await refresh();
      if (kind === 'answer' && actionResult?.delivery?.state === 'sent') await loadAgent().then(() => renderAgent()).catch(() => {});
    } catch (e) {
      if (e.code === 'CONFIRM_MINIMUM_VERSION') {
        const box = form.querySelector('.confirm');
        box.hidden = false;
        // PF-0143 (G6): said in the console's words; the CLI's own text stays in the CLI.
        box.innerHTML = `<p class="warn small">${A('هذه أول مرة تُوقَف فيها مهمة في هذا المشروع أو تُغلق. سجل الإيقاف أو الإغلاق يجعل المشروع يحتاج YallaFlow 1.4.0 أو أحدث، فسيُطلب من أي شخص لديه نسخة أقدم أن يحدّثها. ضع علامة على الموافقة أدناه واضغط الزر مرة أخرى.', 'This is the first time work in this project is held or closed. Its record makes the project require YallaFlow 1.4.0 or newer, so anyone on an older version is asked to update. Tick the confirmation below and press the button again.')}</p><label class="small"><input type="checkbox" name="confirmMinimumVersion"> ${A('أوافق: سيحتاج المشروع YallaFlow 1.4.0 أو أحدث.', 'I confirm: this project will require YallaFlow 1.4.0 or newer.')}</label>`;
      } else {
        err.hidden = false;
        err.innerHTML = `<pre>${esc(why(e))}</pre>`;
      }
    } finally {
      requestBusy(form, false);
      if (kind === 'revise' && fileQueues.has(form)) renderPendingFiles(form);
    }
  }

  // ---------- review-gate decisions (Option B): a local-user decision, identity not verified ----------
  // PF-0097: gate names and the delivery status of criteria in plain words.
  const GATE_AR = { specification: { ar: 'المواصفات', en: 'specification' }, plan: { ar: 'خطة التنفيذ', en: 'plan' }, decomposition: { ar: 'تقسيم العمل', en: 'decomposition' }, design: { ar: 'التصميم', en: 'design' }, discovery: { ar: 'الاكتشاف', en: 'discovery' }, clarification: { ar: 'توضيح المتطلبات', en: 'clarification' }, implementation: { ar: 'التنفيذ', en: 'implementation' }, verification: { ar: 'التحقق', en: 'verification' } };
  const CONV_AR = { satisfied: { ar: 'متحقق', en: 'satisfied', tone: 'done' }, partial: { ar: 'جزئي', en: 'partial', tone: 'wait' }, missing: { ar: 'ناقص', en: 'missing', tone: 'fail' }, contradicts: { ar: 'يعارض المطلوب', en: 'contradicts', tone: 'fail' } };
  // PF-0097: the standard section headings of YallaFlow's work.md template, in Arabic.
  const HEADING_AR = { 'Specification': 'المواصفات', 'Design': 'التصميم', 'Implementation Plan': 'خطة التنفيذ', 'Goal and Scope': 'الهدف والنطاق', 'Actors and Permissions': 'المستخدمين والصلاحيات', 'Functional Requirements and Business Rules': 'المتطلبات وقواعد العمل', 'Workflows and Lifecycle': 'سير العمل', 'Data and Integrations': 'البيانات والتكاملات', 'Validation and Error Behavior': 'التحقق والأخطاء', 'Security and Privacy': 'الأمان والخصوصية', 'UI / Screens': 'الشاشات', 'Acceptance Criteria': 'معايير القبول', 'Unresolved Items': 'نقاط ما زالت مفتوحة', 'Architecture / Technical Decisions': 'المعمارية والقرارات التقنية', 'Discovery': 'الاكتشاف', 'Decisions / Rulings': 'القرارات', 'Verification Evidence': 'أدلة التحقق' };
  const headingAr = (h) => (lang === 'ar' && HEADING_AR[String(h).trim()]) || h;
  const gateMaterial = (text) => (lang === 'ar' ? String(text ?? '').replace(/^(#{1,6})\s+(.+)$/gm, (all, hashes, h) => `${hashes} ${headingAr(h)}`) : text);
  async function openGate(id, gate) {
    if (readOnly) return;
    document.querySelector('dialog.act')?.remove();
    const d = document.createElement('dialog');
    d.className = 'create act gate';
    if (store.get('gateWide', false)) d.classList.add('full');
    d.setAttribute('aria-labelledby', 'gate-h');
    d.innerHTML = `<p class="muted">${A('جارٍ تحميل المراجعة…', 'Loading the review…')}</p>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    d.showModal();
    let m;
    try {
      m = await api(`/api/p/${pid}/work/${encodeURIComponent(id)}/gates/${encodeURIComponent(gate)}`);
    } catch (e) {
      d.innerHTML = `<div class="errbar" role="alert">${esc(why(e))}</div><button class="btn" data-act-cancel>${A('أغلق', 'Close')}</button>`;
      return;
    }
    d.innerHTML = `<form data-gate-form data-gate-item="${esc(id)}" data-gate-name="${esc(gate)}" data-requested="${esc(m.requestedAt ?? '')}" data-digest="${esc(m.digest)}" data-request="${esc(newRequestId())}" novalidate>
      <div class="row gatehead"><h2 id="gate-h" class="grow">${A('راجع وقرّر', 'Review and decide')}: ${esc(L(GATE_AR[gate] ?? { ar: esc(gate), en: esc(gate) }))} <span class="ltr tiny muted">${esc(gate)}</span></h2><button type="button" class="btn ghost sm" data-gate-wide aria-pressed="${d.classList.contains('full')}">${d.classList.contains('full') ? A('⤡ صغّر', '⤡ Smaller') : A('⤢ كبّر', '⤢ Expand')}</button><button type="button" class="btn ghost sm" data-act-cancel>${A('إلغاء', 'Cancel')}</button></div>
      <p class="tiny muted"><span class="ltr">${esc(id)}</span> — ${esc(m.title)}</p>
      ${m.warnings.length ? `<div class="awarn small">${m.warnings.map((w) => `⚠ ${esc(w)}`).join('<br>')}</div>` : ''}
      <div class="gbody"><div class="gmain">
      ${m.sections.length > 1 ? `<nav class="gtoc small" aria-label="${A('المحتوى', 'Contents')}">${m.sections.map((s, i) => `<a href="#gsec-${i}" data-gate-jump="gsec-${i}">${esc(headingAr(s.heading))}</a>`).join('')}${m.criteria.length ? `<a href="#gsec-ac" data-gate-jump="gsec-ac">${A('معايير القبول', 'Acceptance criteria')}</a>` : ''}</nav>` : ''}
      ${m.sections.map((s, i) => `<section class="gsec" id="gsec-${i}"><h3>${esc(headingAr(s.heading))}</h3><div class="richtext gtext">${richText(gateMaterial(s.text))}</div></section>`).join('') || `<p class="muted small">${A('لا يوجد نص مكتوب لهذه المرحلة في المهمة.', 'No written material for this gate in the work item.')}</p>`}
      ${m.criteria.length ? `<section class="gsec" id="gsec-ac"><h3>${A('معايير القبول', 'Acceptance criteria')} <span class="tiny muted">(${m.criteria.length})</span></h3><ol class="gcrit small">${m.criteria.map((c) => `<li><b class="ltr">${esc(c.id)}</b> <span dir="auto">${esc(c.statement)}</span>${CONV_AR[c.convergence] ? ` <span class="chip ${CONV_AR[c.convergence].tone}">${L(CONV_AR[c.convergence])}</span>` : ''}</li>`).join('')}</ol></section>` : ''}
      ${m.verification ? `<p class="small">${A('آخر تحقق', 'Latest verification')}: <span class="ltr">${esc(m.verification.id)}</span> ${m.verification.success ? A('نجح', 'passed') : A('فشل', 'failed')}</p>` : ''}
      </div><aside class="gside" aria-label="${A('القرار', 'Decision')}">
      <fieldset class="fld"><legend>${A('القرار', 'Decision')}</legend><label class="small"><input type="radio" name="decision" value="approve" checked> ${A('موافقة', 'Approve')}</label> <label class="small"><input type="radio" name="decision" value="request_changes"> ${A('اطلب تعديلات', 'Request changes')}</label></fieldset>
      <label class="fld">${A('ملاحظة القرار (مطلوبة)', 'Decision note (required)')}<textarea name="note" rows="3" maxlength="10000" required dir="auto"></textarea></label>
      <div class="row gnotes"><span class="tiny muted">${A('ملاحظة سريعة:', 'Quick note:')}</span><button type="button" class="sugg" data-gate-note="${esc(A(`موافق على ${L(GATE_AR[gate] ?? { ar: esc(gate), en: esc(gate) })} كما هي.`, `I approve the ${gate} as written.`))}">${A('موافق كما هي', 'Approve as written')}</button><button type="button" class="sugg" data-gate-note="${esc(A('مطلوب تعديل: ', 'Changes needed: '))}" data-gate-changes>${A('مطلوب تعديل…', 'Changes needed…')}</button></div>
      <label class="small optin"><input type="checkbox" name="confirmed"> <b>${A(`راجعت ${L(GATE_AR[gate] ?? { ar: esc(gate), en: esc(gate) })}، وهذا القرار قراري أنا`, `I reviewed the ${gate}, and this is my decision`)}</b></label>
      <p class="tiny muted">${A('سيُسجَّل كقرار من الكونسول: الهوية غير متحقق منها. هذا قرار مستخدم محلي، وليس توقيعًا موثّقًا.', 'Recorded as a console decision: identity not verified. This is a local-user decision, not a verified signature.')}</p>
      <div class="errbar small" role="alert" hidden></div>
      <div class="row"><span class="grow"></span><button class="btn go" type="submit" disabled>${A('سجّل القرار', 'Record decision')}</button></div></aside></div></form>`;
    // PF-0097: open at the top, on the material, not on the note at the bottom.
    d.scrollTop = 0;
    d.querySelector('#gate-h')?.setAttribute('tabindex', '-1');
    d.querySelector('#gate-h')?.focus({ preventScroll: true });
  }
  function gateReady(form) {
    const ok = form.querySelector('[name="confirmed"]').checked && form.querySelector('[name="note"]').value.trim();
    form.querySelector('button[type="submit"]').disabled = !ok;
  }
  async function submitGate(form) {
    const err = form.querySelector('.errbar');
    err.hidden = true;
    const body = { gate: form.dataset.gateName, decision: form.querySelector('[name="decision"]:checked').value, note: form.querySelector('[name="note"]').value, confirmed: form.querySelector('[name="confirmed"]').checked, requestedAt: form.dataset.requested || null, digest: form.dataset.digest, requestId: form.dataset.request };
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await post(`/api/p/${pid}/work/${encodeURIComponent(form.dataset.gateItem)}/gates/${encodeURIComponent(form.dataset.gateName)}/decision`, JSON.stringify(body), { 'Content-Type': 'application/json' });
      form.closest('dialog').close();
      toast(`✓ ${A('سُجّل القرار (من الكونسول، الهوية غير متحقق منها)', 'Decision recorded (console, identity not verified)')}`);
      await refresh();
      // PF-0100: the agent ended its turn before this decision; open the chat with a ready
      // message so the developer tells it to go on. Nothing is sent until they press Send.
      if (agentsOn && !readOnly) {
        const gateName = L(GATE_AR[body.gate] ?? { ar: esc(body.gate), en: esc(body.gate) });
        agentDraft = body.decision === 'approve'
          ? A(`وافقت على ${gateName}. تابع حتى النهاية، وتوقف فقط إذا احتجت قرارًا مني.`, `I approved the ${body.gate}. Continue to the end; stop only if you need a decision from me.`)
          : A(`طلبت تعديلات في ${gateName}: ${body.note.trim()}\nعدّلها وأعدها إليّ للمراجعة.`, `I requested changes to the ${body.gate}: ${body.note.trim()}\nRevise it and bring it back for review.`);
        toggleChat(true);
        const box = document.querySelector('[data-agent-input]');
        if (box) { box.value = agentDraft; box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
      }
    } catch (e) {
      err.hidden = false;
      err.innerHTML = `<pre>${esc(why(e))}</pre>${e.code === 'STALE' ? `<button type="button" class="btn sm" data-gate="${esc(form.dataset.gateName)}" data-gate-item="${esc(form.dataset.gateItem)}">${A('حمّل المراجعة مرة أخرى', 'Reload the review')}</button>` : ''}`;
      gateReady(form);
    }
  }

  // ---------- board: drag proposes, Core decides ----------
  const REOPEN_AT = { 2: 'implementation', 3: 'verification', 4: 'review' };
  function dropVerdict(it, target) {
    if (!it || readOnly) return { ok: false };
    if (it.lifecycle) return { ok: false, why: it.blocker ?? '' };
    const from = curIndex(it);
    if (it.state === 'done' && REOPEN_AT[target]) return { ok: true, kind: 'reopen', to: REOPEN_AT[target] };
    if (it.baselineStep) return { ok: false, why: A('فهم المشروع لا ينتقل بين المحطات: يكتمل عندما توافق على المسودة.', 'Project understanding does not move between stations: it finishes when you approve the draft.') };
    if (it.state !== 'done' && it.routing !== 'pending' && target === from + 1) return { ok: true, kind: 'advance' };
    return { ok: false, why: it.state === 'done' ? A('العمل المُسلَّم يُعاد فتحه فقط على التنفيذ أو التحقق أو المراجعة.', 'Delivered work reopens only to implementation, verification or review.') : A('ينتقل العمل محطة واحدة للأمام في كل مرة، وYallaFlow هو الذي يقرّر.', 'Work moves one station forward at a time, and YallaFlow decides.') };
  }
  let dragged = null;
  async function dropOn(target) {
    const it = byId(dragged);
    dragged = null;
    document.querySelectorAll('.station').forEach((s) => s.classList.remove('drop-ok', 'drop-no'));
    const verdict = dropVerdict(it, target);
    if (!verdict.ok) { if (it && verdict.why) toast(`⛔ ${esc(verdict.why)}`); return; }
    if (verdict.kind === 'reopen') return openAction('reopen', it.id, { to: verdict.to });
    try {
      await post(`/api/p/${pid}/work/${encodeURIComponent(it.id)}/actions/advance`, '{}', { 'Content-Type': 'application/json' });
      toast(`✓ ${A('انتقلت', 'Moved')} · <span class="ltr">${esc(it.id)}</span>`);
      await refresh();
    } catch (e) {
      toast(`⛔ ${esc(why(e))}`);
    }
  }

  function stationFill(s) {
    const steps = s.steps.length || 1;
    return (s.steps.filter((x) => x.status === 'done').length + 0.5 * s.steps.filter((x) => x.status === 'now').length) / steps;
  }

  function historyItems(d) {
    if (!d) return [];
    const rows = [];
    for (const c of d.checkpoints) if (c.completedAt) rows.push({ at: c.completedAt, hue: c.station ? ST[stIndex(c.station)].hue : 'var(--nile)', html: `<b>${c.station ? L(ST[stIndex(c.station)].name) : esc(c.skill)}</b> · <span class="ltr">${esc(c.skill)}</span>${c.summary ? ` — ${iso(c.summary.length > 220 ? c.summary.slice(0, 220) + '…' : c.summary)}` : ''}` });
    for (const h of d.history) if (h.kind === 'revision' && h.at) rows.push({ at: h.at, hue: 'var(--clay)', html: `↩ <b>${A('رجوع', 'Handed back')}</b> · <span class="ltr">${esc(h.skill)}</span> ${esc(h.from)} → ${esc(h.to)}: ${iso(h.reason)}` });
    for (const h of d.history) if (h.kind === 'reopen' && h.at) rows.push({ at: h.at, hue: 'var(--clay)', html: `↩ <b>${A('أُعيد فتحها', 'Reopened')}</b>: ${iso(h.reason)}` });
    for (const v of d.verification) if (v.at) rows.push({ at: v.at, hue: v.success ? 'var(--palm)' : 'var(--clay)', html: `${v.success ? '✓' : '✕'} <span class="ltr">${esc(v.id)}</span> ${v.success ? A('نجح', 'passed') : A('فشل', 'failed')}${v.command ? ` · <span class="ltr">${esc(v.command.length > 80 ? v.command.slice(0, 80) + '…' : v.command)}</span>` : ''}` });
    rows.sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return rows.slice(0, 40).map((row) => `<li style="--hue:${row.hue}"><span class="d"></span><div class="when">${ago(row.at)}</div><div>${row.html}</div></li>`);
  }

  function fileIcon(s) {
    const f = (s.format ?? '').toLowerCase();
    return f === 'pdf' ? '📄' : ['png', 'jpg', 'jpeg', 'gif', 'webp', 'image'].includes(f) ? '🖼️' : ['xlsx', 'xls', 'csv'].includes(f) ? '📊' : ['ticket', 'json'].includes(f) ? '🎫' : ['docx', 'doc', 'md', 'txt'].includes(f) ? '📝' : '📎';
  }
  const size = (b) => (b == null ? '' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');

  const KN_STATUS = { promoted: ['done', { ar: 'حُفظت في الذاكرة', en: 'promoted' }], staged: ['wait', { ar: 'جاهزة للدمج', en: 'staged' }], proposed: ['wait', { ar: 'مقترحة', en: 'proposed' }], rejected: ['todo', { ar: 'مرفوضة', en: 'rejected' }] };
  function detailsSection(it, d) {
    const conv = { satisfied: ['done', A('متحقق', 'satisfied')], partial: ['paused', A('جزئي', 'partial')], missing: ['fail', A('ناقص', 'missing')], contradicts: ['fail', A('يعارض', 'contradicts')], 'not-assessed': ['todo', A('لم يبدأ', 'not yet')] };
    const satisfied = d.criteria.filter((c) => c.convergence === 'satisfied' && !c.stale).length;
    // PF-0191 (stage 4): every section is a tab — criteria, request, verification, attachments,
    // questions, memory (the knowledge review) and history; QC when the item has runs.
    const kn = d.knowledge?.candidates ?? [];
    const hist = historyItems(d);
    const tabs = [['delivery', `${A('المعايير', 'Criteria')} <b>${satisfied}/${d.criteria.length}</b>`], ['req', A('الطلب', 'Request')], ['ver', `${A('التحقق', 'Verification')} <b>${d.verification.length}</b>`], ['files', `${A('المرفقات', 'Attachments')} <b>${d.sources.length}</b>`], ['q', `${A('الأسئلة والقرارات', 'Questions & decisions')} <b>${d.questions.length}</b>`], ['mem', `${A('الذاكرة', 'Memory')} <b>${kn.length}</b>`], ['hist', `${A('السجل', 'History')} <b>${hist.length}</b>`]];
    // PF-0143 (G5): optional AI QC runs, with the local report, on the item page.
    if (d.quality) tabs.push(['qc', `${A('فحص الجودة', 'QC')} <b>${d.quality.qc.runs.length}</b>`]);
    // 1.6.0 (PF-0199): the tracker ticket this item was pulled from.
    if (d.tracker) tabs.push(['tracker', `${A('التذكرة', 'Ticket')} <b>#${esc(String(d.tracker.ticket?.id ?? '?'))}</b>`]);
    const evidence = (c) => (c.evidence ?? []).filter((e) => e && e.ref).map((e) => `<span class="ltr tag" title="${esc(e.text)}">${esc(e.ref.split('/').pop())}</span>`).join(' ');
    const qcTone = { passed: ['done', A('نجح', 'passed')], failed: ['fail', A('فشل', 'failed')], blocked: ['paused', A('متعطّل', 'blocked')], 'not-run': ['todo', A('لم يُشغَّل', 'not run')] };
    const qcPanel = () => {
      const q = d.quality;
      if (!q) return '';
      const runs = q.qc.runs.slice(-5).reverse().map((run) => `<li><div class="row"><span class="ltr tag">${esc(run.id)}</span><span class="grow small">${A(`${run.passed} نجح · ${run.failed} فشل · ${run.blocked} متعطّل · ${run.notRun} لم يُشغَّل`, `${run.passed} passed · ${run.failed} failed · ${run.blocked} blocked · ${run.notRun} not run`)}</span><span class="tiny muted">${run.at ? ago(run.at) : ''}</span></div>${run.summary ? `<p class="small" dir="auto">${esc(run.summary)}</p>` : ''}<details class="small"><summary>${A('السيناريوهات', 'Scenarios')}</summary><ul class="aclist">${run.scenarios.map((sc) => `<li><span class="ltr tag">${esc(sc.id)}</span><span class="grow" dir="auto">${esc(sc.title ?? '')}${sc.note ? `<br><span class="tiny muted">${esc(sc.note)}</span>` : ''}</span><span class="chip ${(qcTone[sc.status] ?? qcTone['not-run'])[0]}"><i></i>${(qcTone[sc.status] ?? qcTone['not-run'])[1]}</span></li>`).join('')}</ul></details></li>`).join('');
      return `<p class="tiny muted">${A('فحص الجودة اختياري واستشاري: منفصل عن التحقق، ونتائجه لا تمنع التسليم.', 'QC is optional and advisory: separate from verification, and its results do not block delivery.')}</p>${q.qc.error ? `<p class="small warn">${esc(q.qc.error)}</p>` : ''}<ul class="aclist" style="margin-top:8px">${runs}</ul>
        <div class="row" style="margin-top:10px">${q.report ? `${readOnly ? '' : `<button class="btn sm" data-qc-report="${esc(it.id)}">${A('افتح التقرير', 'Open the report')}</button>`}<span class="tiny muted ltr">${esc(q.report)}</span>` : `<span class="tiny muted">${A('لا يوجد تقرير مُنشأ على هذا الجهاز.', 'No report has been generated on this machine.')}</span>`}</div>`;
    };
    const trackerPanel = () => {
      const tr = d.tracker;
      if (!tr) return '';
      if (tr.error) return `<p class="small warn">${esc(tr.error)}</p>`;
      const evName = { claim: A('أخذ التذكرة', 'picked up'), comment: A('تعليق', 'comment'), transition: A('نقل', 'moved'), release: A('أعاد التذكرة', 'released') };
      const events = (tr.events ?? []).slice(-10).reverse().map((ev) => `<li><span class="ltr tag">${esc(ev.id)}</span><span class="grow small">${evName[ev.type] ?? esc(ev.type)}${ev.state ? ` → <span class="ltr">${esc(ev.state)}</span>` : ''}${ev.ok ? '' : ` <span class="tiny muted" dir="auto">${esc(ev.error ?? '')}</span>`}</span><span class="tiny muted">${ago(ev.at)}</span><span class="chip ${ev.ok ? 'done' : 'fail'}"><i></i>${ev.ok ? A('تم', 'ok') : A('فشل', 'failed')}</span></li>`).join('');
      const can = !readOnly && tr.writeBack && tr.claim;
      return `<div class="kv"><span>${A('التذكرة', 'Ticket')}</span><b><span class="ltr">#${esc(String(tr.ticket.id))}</span> <span dir="auto">${esc(tr.ticket.title ?? '')}</span></b><span>${A('أداة التتبع', 'Tracker')}</span><b class="ltr">${esc(tr.tracker?.name ?? '')} · ${esc(tr.tracker?.origin ?? '')}</b><span>${A('مأخوذة', 'Picked up')}</span><b>${tr.claim ? A('نعم', 'yes') : A('لا', 'no')}</b><span>${A('آخر تحديث للتذكرة', 'Ticket last updated')}</span><b>${tr.lastSync ? ago(tr.lastSync.at) : A('لم يحدث', 'never')}</b></div>
        ${httpLink(tr.ticket.url) ? `<p class="small"><a href="${esc(httpLink(tr.ticket.url))}" target="_blank" rel="noopener noreferrer">${A('افتح التذكرة في أداة التتبع ↗', 'Open the ticket in the tracker ↗')}</a></p>` : ''}
        ${!tr.writeBack ? `<p class="tiny muted">${A('الكتابة إلى أداة التتبع متوقفة لهذا المشروع.', 'Writing to the tracker is off for this project.')}</p>` : ''}
        ${can ? `<div class="row" style="margin-top:10px;gap:8px"><button type="button" class="btn sm go" data-tracker-sync="${esc(it.id)}">${A('حدّث التذكرة الآن', 'Update the ticket now')}</button><button type="button" class="btn sm ghost" data-tracker-release="${esc(it.id)}">${A('أعد التذكرة إلى «جاهز»', 'Release the ticket to Ready')}</button></div><p class="tiny muted">${A('التحديث يضيف تعليقًا بالنتيجة، وينقل التذكرة عند اكتمال المهمة. كل محاولة تُسجَّل.', 'Updating adds a comment with the outcome and moves the ticket when the work is done. Every attempt is recorded.')}</p>` : ''}
        <h3 class="dp-h" style="margin-top:12px">${A('تحديثات التذكرة', 'Ticket updates')}</h3>${events ? `<ul class="aclist">${events}</ul>` : `<p class="muted small">${A('لا توجد تحديثات بعد.', 'No updates yet.')}</p>`}`;
    };
    const panel = {
      tracker: trackerPanel(),
      qc: qcPanel(),
      delivery: `${d.criteria.length ? `<ul class="aclist">${d.criteria.map((c) => `<li><span class="ltr tag">${esc(c.id)}</span><span class="grow">${esc(c.statement)} <span class="tiny muted">· <span class="ltr">${esc(c.requirement)}</span></span></span>${evidence(c)}${c.stale ? `<span class="chip paused">${A('يحتاج إعادة تقييم', 'stale')}</span>` : ''}<span class="chip ${(conv[c.convergence] ?? conv['not-assessed'])[0]}"><i></i>${(conv[c.convergence] ?? conv['not-assessed'])[1]}</span></li>`).join('')}</ul>` : `<p class="muted">${A('لا توجد معايير قبول بعد.', 'No acceptance criteria yet.')}</p>`}`,
      ver: `<h3 class="dp-h">${A('تشغيلات التحقق', 'Verification runs')}</h3>${d.verification.length ? `<ul class="aclist" style="margin-top:8px">${d.verification.slice(-8).reverse().map((v) => `<li><span class="ltr tag">${esc(v.id)}</span><span class="grow ltr small">${esc(v.command ?? '')}</span><span class="tiny muted">${ago(v.at)}</span><span class="chip ${v.success ? 'done' : 'fail'}"><i></i>${v.success ? A('نجح', 'passed') : A('فشل', 'failed')}</span></li>`).join('')}</ul>` : `<p class="muted small" data-verify-empty>${verifyEmptyText(it)}</p>`}`,
      req: `${(() => { const { mine, notes } = splitSetupNotes(d.request.raw); const text = mine || (notes ? it.title : d.request.raw ?? it.title); return `${text.length > 600 ? `<div class="brief clamp"><p dir="auto">${esc(text)}</p></div><button class="btn ghost sm" data-more>${A('اقرأ الطلب كله ↓', 'Read the whole request ↓')}</button>` : `<div class="brief"><p dir="auto">${esc(text)}</p></div>`}${notes ? `<details class="small setupnotes" data-setup-notes><summary>${A('ملاحظات الإعداد للوكيل', 'Setup notes for the agent')}</summary><p class="tiny muted">${A('يضيفها معالج المشروع الجديد ليعرف الوكيل ما اخترته. ليست جزءًا من طلبك.', 'Added by the New Project wizard so the agent knows what you chose. Not part of your request.')}</p><pre class="ltr" dir="ltr">${esc(notes)}</pre></details>` : ''}`; })()}
        ${d.requirements.length ? `<h3 style="font-size:16px;margin-top:14px">${A('المتطلبات', 'Requirements')}</h3><ul class="aclist" style="margin-top:8px">${d.requirements.map((r) => `<li><span class="ltr tag">${esc(r.id)}</span><span class="grow">${esc(r.statement)}</span></li>`).join('')}</ul>` : ''}
        <div class="kv"><span>${A('النوع', 'Type')}</span><b>${L(TYPE[it.type] ?? { ar: '—', en: '—' })}</b><span>${A('الحجم', 'Scope')}</span><b class="ltr">${esc(it.scope ?? '—')}</b><span>${A('أُنشئت', 'Created')}</span><b>${ago(it.createdAt)}</b></div>`,
      files: d.sources.length ? `<div class="files">${d.sources.map((s) => `<button class="fcard" data-file="${esc(s.id)}"><span class="fic">${fileIcon(s)}</span><span class="grow"><b class="ltr fname">${esc(s.name)}</b><span class="tiny muted"><span class="ltr">${size(s.sizeBytes)}</span> · <span class="ltr">${esc(s.id)}</span>${s.capturedAt ? ` · ${ago(s.capturedAt)}` : ''}</span>${availChip(s.contentAvailability, s.availabilityNote)}${s.availabilityNote && s.contentAvailability === 'original-only' ? `<span class="tiny muted">${esc(s.availabilityNote)}</span>` : ''}</span><span class="tiny open">${A('افتح ↗', 'Open ↗')}</span></button>`).join('')}</div><p class="tiny muted" style="margin-top:10px">${A('الأصل محفوظ في المشروع ولا يُعدَّل.', 'Originals are preserved and never edited.')}</p>` : `<p class="muted">${A('لا توجد مرفقات.', 'No attachments.')}</p>`,
      mem: `<p class="small muted">${d.knowledge?.reviewStatus === 'reviewed' ? A('مراجعة المعرفة لهذه المهمة تمت.', 'The knowledge review for this item is done.') : A('مراجعة المعرفة لهذه المهمة لم تتم بعد.', 'The knowledge review for this item is not done yet.')}</p>${kn.length ? `<ul class="aclist" style="margin-top:8px">${kn.map((c) => `<li><span class="ltr tag">${esc(c.id)}</span><span class="grow" dir="auto">${esc(c.summary ?? '')}${c.promotedAs ? ` <span class="tiny muted">→ ${wcode(c.promotedAs)}</span>` : ''}</span><span class="chip ${KN_STATUS[c.status]?.[0] ?? 'todo'}"><i></i>${KN_STATUS[c.status] ? L(KN_STATUS[c.status][1]) : esc(c.status)}</span></li>`).join('')}</ul>` : `<p class="muted small">${A('لم تُقترح معرفة من هذه المهمة.', 'No knowledge was proposed from this item.')}</p>`}`,
      hist: `<ul class="tl">${hist.join('') || `<li><span class="d"></span>${A('لا توجد تسليمات بعد.', 'No handoffs yet.')}</li>`}</ul>`,
      q: d.questions.length ? `<ul class="qlist">${d.questions.map((q) => `<li><div class="row"><span class="ltr tag">${esc(q.id)}</span><b class="grow">${esc(q.question)}</b>${q.answer ? `<span class="chip done"><i></i>${A('أُجيب', 'answered')}</span>` : `<span class="chip you"><i></i>${L(STATE.you)}</span>`}</div>${q.answer ? `<p class="small" style="margin-top:4px">↳ ${esc(q.answer)}</p>` : ''}</li>`).join('')}</ul>` : `<p class="muted">${A('لا توجد أسئلة.', 'No questions.')}</p>`
    };
    // 1.4.0 (PF-0057): unclassified work opens on its request, with the Request tab first.
    const unrouted = it.routing === 'pending';
    const tab = dtab ?? (unrouted ? 'req' : 'delivery');
    const ordered = unrouted ? [...tabs.filter(([k]) => k === 'req'), ...tabs.filter(([k]) => k !== 'req')] : tabs;
    const shownTab = panel[tab] !== undefined ? tab : 'delivery';
    return `<section class="panel details" id="details"><div class="dtabs" role="tablist" aria-label="${A('أقسام المهمة', 'Item sections')}">${ordered.map(([k, l]) => `<button type="button" role="tab" id="dt-${k}" aria-selected="${shownTab === k}" aria-controls="dpanel" tabindex="${shownTab === k ? 0 : -1}" data-dtab="${k}">${l}</button>`).join('')}</div><div class="dpanel" id="dpanel" role="tabpanel" aria-labelledby="dt-${shownTab}">${panel[shownTab]}${unrouted && shownTab === 'delivery' && !d.criteria.length ? `<p class="small muted">${A('لا توجد معايير قبول بعد: تُسجَّل عندما يصنّف وكيلك المهمة ويتفق معك على المطلوب.', 'No acceptance criteria yet: they are recorded once your agent classifies this work and agrees the scope with you.')}</p>` : ''}</div></section>`;
  }

  // ---------- drawer: attachment previews and handoffs ----------
  let blobUrl = null;
  function drawer(html) {
    closeDrawer();
    const el = document.createElement('aside');
    el.className = 'drawer';
    el.setAttribute('role', 'dialog');
    el.innerHTML = `<div class="hd"><span class="grow"></span><button class="ibtn" data-dclose aria-label="close">✕</button></div><div class="bd">${html}</div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('open'));
    el.querySelector('[data-dclose]').onclick = closeDrawer;
    el.onkeydown = (e) => { if (e.key === 'Escape') closeDrawer(); };
    el.querySelector('[data-dclose]').focus();
    return el;
  }
  function closeDrawer() {
    const had = document.querySelector('.drawer');
    had?.remove();
    if (had && drawerOpener?.isConnected) drawerOpener.focus();
    drawerOpener = null;
    if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
  }
  async function openFile(sourceId) {
    const s = detail?.sources.find((x) => x.id === sourceId);
    if (!s) return;
    const el = drawer(`<div class="row"><span class="fic big">${fileIcon(s)}</span><div class="grow"><h2 class="ltr fname" style="font-size:18px">${esc(s.name)}</h2><div class="tiny muted"><span class="ltr">${size(s.sizeBytes)}</span> · <span class="ltr">${esc(s.id)}</span></div></div></div><div class="pv"><p class="muted">${A('جارٍ التحميل…', 'Loading…')}</p></div>`);
    const pv = el.querySelector('.pv');
    try {
      const blob = await api(`/api/p/${pid}/sources/${encodeURIComponent(s.id)}/original`, 'blob');
      blobUrl = URL.createObjectURL(blob);
      if (blob.type.startsWith('image/')) pv.innerHTML = `<img class="shot" src="${blobUrl}" alt="${esc(s.name)}">`;
      else if (blob.type === 'application/pdf') pv.innerHTML = `<iframe class="pdf" src="${blobUrl}" title="${esc(s.name)}"></iframe>`;
      else pv.innerHTML = `<pre class="cli logpre" dir="auto">${esc(await blob.text())}</pre>`;
    } catch (e) {
      try {
        const text = await api(`/api/p/${pid}/sources/${encodeURIComponent(s.id)}/text`, 'text');
        pv.innerHTML = `<p class="tiny muted">${A('النص المستخرج من الملف:', 'Extracted text:')}</p><pre class="cli logpre" dir="auto">${esc(text)}</pre>`;
      } catch {
        pv.innerHTML = `<p class="muted">${A('هذا الملف محفوظ كما هو دون معاينة.', 'This file is preserved as-is, without a preview.')} ${esc(e.message)}</p>`;
      }
    }
  }
  function openArtifact(index) {
    const it = byId(route().id);
    if (!it || !detail) return;
    const key = ST[index].k;
    const list = index === 4
      ? (detail.knowledge?.candidates ?? []).map((c) => ({ title: `${c.id} · ${c.status}`, body: c.summary ?? '', at: null }))
      : detail.checkpoints.filter((c) => c.station === key && c.status === 'completed').map((c) => ({ title: c.skill, body: c.summary ?? '', at: c.completedAt, evidence: c.evidence }));
    drawer(`<div class="row"><span class="st-ico" style="--hue:${ST[index].hue}">${icon(key)}</span><div class="grow"><div class="tiny muted">${L(ST[index].name)} ${fwd()} ${stName(index + 1)}</div><h2 style="font-size:19px">${A('ما تم تسليمه', 'What was handed off')}</h2></div></div>
      <ul class="aclist" style="margin-top:14px">${list.map((x) => `<li style="display:block"><div class="row"><span class="ltr tag">${esc(x.title)}</span>${x.at ? `<span class="tiny muted">${ago(x.at)}</span>` : ''}</div><p class="small" style="margin-top:6px">${iso(x.body)}</p>${x.evidence?.length ? `<div class="tiny muted">${x.evidence.map((e) => `<span class="ltr tag">${esc(e)}</span>`).join(' ')}</div>` : ''}</li>`).join('') || `<li>${A('لا شيء بعد.', 'Nothing yet.')}</li>`}</ul>
      <p class="tiny muted" style="margin-top:10px">${A('من ملخصات الـ checkpoints والأدلة المسجلة.', 'From checkpoint summaries and recorded evidence.')}</p>`);
  }

  // PF-0113: a work ID beside its title. The title leads; the canonical ID is shown whole and
  // never shortened into a second identifier — only clipped by width, with the full ID on hover.
  function wid(id) { return `<span class="ltr wid" title="${esc(id)}">${esc(id)}</span>`; }
  // PF-0123: copying says "copied" only after the browser confirms it. Order: the Clipboard API
  // (called inside the click, as Safari requires), then a selection copy, then a dialog with the
  // text selected so the developer copies it with the keyboard. `what` picks the message.
  function selectionCopy(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;inset-block-start:0;inset-inline-start:0;opacity:0;pointer-events:none';
    document.body.appendChild(area);
    const focused = document.activeElement;
    area.select();
    area.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    focused?.focus?.({ preventScroll: true });
    return ok;
  }
  function manualCopy(text) {
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    document.getElementById('copydlg')?.remove();
    const d = document.createElement('dialog');
    d.id = 'copydlg';
    d.className = 'panel copydlg';
    d.setAttribute('aria-labelledby', 'copydlg-h');
    d.innerHTML = `<h2 id="copydlg-h" class="tw:text-lg tw:font-semibold">${A('تعذّر النسخ تلقائيًا', 'Could not copy automatically')}</h2>
      <p class="small muted tw:mt-1">${A(`النص محدد أدناه — اضغط ${mac ? '⌘C' : 'Ctrl+C'} لنسخه.`, `The text is selected below — press ${mac ? '⌘C' : 'Ctrl+C'} to copy it.`)}</p>
      <textarea class="ltr copyarea" readonly rows="${Math.min(6, Math.max(2, text.split('\n').length))}">${esc(text)}</textarea>
      <div class="row end tw:mt-3"><button type="button" class="btn sm go" data-copydlg-close>${A('حسنًا', 'Done')}</button></div>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    d.querySelector('[data-copydlg-close]').addEventListener('click', () => d.close());
    d.showModal();
    const area = d.querySelector('textarea');
    area.focus();
    area.select();
  }
  function copy(text, what = 'command') {
    const done = () => toast(what === 'id' ? A('تم نسخ رقم المهمة ✓', 'Work ID copied ✓') : what === 'path' ? A('تم نسخ المسار ✓', 'Path copied ✓') : what === 'text' ? A('تم النسخ ✓', 'Copied ✓') : what === 'terminal' ? A('تم النسخ ✓ الصقه في نافذة أوامر Claude Code.', 'Copied ✓ Paste it in the Claude Code terminal.') : A('تم نسخ الأمر ✓ شغّله في نافذة الأوامر أو أعطه للوكيل.', 'Command copied ✓ Run it in your terminal or give it to your agent.'));
    const fallback = () => { if (selectionCopy(text)) done(); else manualCopy(text); };
    if (window.isSecureContext && navigator.clipboard?.writeText) {
      let promise;
      try { promise = navigator.clipboard.writeText(text); } catch { promise = Promise.reject(); }
      promise.then(done, fallback);
    } else fallback();
  }
  function toast(html) { document.querySelector('.toast')?.remove(); const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.innerHTML = html; document.body.appendChild(el); setTimeout(() => el.remove(), 4200); }
  function celebrate() { if (reduced) return; const c = document.createElement('div'); c.className = 'celebrate'; const cols = ['#3d8bfd', '#8a63e8', '#0fae9d', '#f1a131', '#1d9a5a']; c.innerHTML = Array.from({ length: 40 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${cols[k % 5]};animation-delay:${Math.random() * 0.4}s"></i>`).join(''); document.body.appendChild(c); setTimeout(() => c.remove(), 2200); }

  // ---------- attention: what needs a person (from Core's state; nothing is inferred) ----------
  // PF-0143 (B4): a stopped agent (usage limit, error) counts in the bell, like an open request.
  const stopNeed = () => { const a = agentAttention(); return a?.stop ? [{ it: byId(a.workId) ?? { id: a.workId, title: '' }, agentStop: true, reason: a.label }] : []; };
  const needs = () => [...stopNeed(), ...(agent?.pid === pid ? agent.pending.map((p) => ({ it: byId(route().id) ?? { id: '', title: '' }, agentPerm: true, reason: A(`إذن للوكيل: ${p.title}`, `Agent permission: ${p.title}`) })) : []), ...(execView?.inbox ?? []).filter((p) => p.project !== pid || agent?.pid !== pid).map((p) => ({ it: { id: p.workId ?? '', title: p.name ?? '' }, agentPerm: true, elsewhere: true, reason: A(`إذن للوكيل: ${p.title}`, `Agent permission: ${p.title}`) })), ...items().filter((it) => it.state === 'you' || it.state === 'fail').map((it) => ({
    it,
    reason: it.state === 'fail'
      ? A('آخر تحقق فشل', 'the latest verification failed')
      : it.waitingFor?.kind === 'baseline'
        ? A('مسودة فهم المشروع بانتظار موافقتك', 'the project understanding draft waits for your approval')
      : it.waitingFor?.kind === 'review'
        ? A(`بانتظار مراجعتك (${it.waitingFor.gate})`, `waiting for your review (${it.waitingFor.gate})`)
        : A(`بانتظار إجابتك على ${(it.waitingFor?.questions ?? []).join('، ')}`, `waiting for your answer to ${(it.waitingFor?.questions ?? []).join(', ')}`)
  })), ...runtimeWaiting().map((sv) => ({ it: { id: sv.id, title: sv.name }, runtimeCmd: true, reason: A('أمر الخدمة ينتظر موافقتك', 'its command waits for your approval') }))]; // PF-0191: runtime commands awaiting approval (open project)
  let bellOpen = false;
  let browserAlerts = store.get('alerts', false);
  function notesPanel() {
    const list = needs();
    return `<div class="notes" role="dialog" aria-label="${A('يحتاج انتباهك', 'Needs your attention')}"><b>${A('يحتاج انتباهك', 'Needs your attention')}</b>
      <ul>${list.map(({ it, reason, elsewhere, runtimeCmd }) => `<li class="unread"><span class="dg-ic">${it.state === 'fail' ? '✕' : '◆'}</span><a href="${elsewhere ? '#/projects/inbox' : runtimeCmd ? '#/run' : `#/item/${encodeURIComponent(it.id)}`}"><span class="ltr">${esc(it.id)}</span> ${esc(it.title)}<br><span class="tiny muted">${esc(reason)}</span></a></li>`).join('') || `<li class="muted">${A('لا شيء بانتظارك الآن.', 'Nothing needs you right now.')}</li>`}</ul>
      <a class="tiny notes-all" href="#/projects/inbox">${agentsOn ? A('كل المشاريع والوكلاء ←', 'All projects & agents →') : A('كل المشاريع ←', 'All projects →')}</a>
      <label class="tiny"><input type="checkbox" data-alerts ${browserAlerts ? 'checked' : ''}> ${A('نبّهني من المتصفح عندما يكون هناك شيء جديد بانتظاري', 'Alert me in the browser when something new needs me')}</label></div>`;
  }
  function alertNew(previous) {
    if (!previous || !browserAlerts || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const before = new Set(previous.items.filter((it) => it.state === 'you' || it.state === 'fail').map((it) => it.id));
    for (const { it, reason, agentStop, runtimeCmd } of needs()) {
      if (before.has(it.id) || agentStop || runtimeCmd) continue;
      const note = new Notification(`YallaFlow · ${it.id}`, { body: `${it.title}\n${reason}`, tag: `yf-${it.id}` });
      note.onclick = () => { window.focus(); location.hash = `#/item/${encodeURIComponent(it.id)}`; note.close(); };
    }
  }

  // ---------- since you were away (each line from a recorded entry) ----------
  let digest = null; // { since, lines }
  const seenKey = () => `seen.${pid}`;
  async function buildDigest() {
    const since = store.get(seenKey(), null);
    if (!since) { store.set(seenKey(), new Date().toISOString()); digest = null; return; }
    const changed = items().filter((it) => it.lastActivityAt && it.lastActivityAt > since).sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt)).slice(0, 6);
    const lines = [];
    for (const it of changed) {
      if (!it.lastActivityAt) continue;
      let d = null;
      try { d = await api(`/api/p/${pid}/work/${encodeURIComponent(it.id)}`); } catch { continue; }
      const events = [];
      if (it.completedAt && it.completedAt > since) events.push({ at: it.completedAt, ic: '✓', text: A('وصل إلى «تم»', 'reached Done'), ref: 'DONE' });
      for (const c of d.checkpoints) if (c.completedAt && c.completedAt > since) events.push({ at: c.completedAt, ic: '●', text: A(`أنهى ${c.station ? `«${L(ST[stIndex(c.station)].name)}»` : ''}`, `completed ${c.station ? L(ST[stIndex(c.station)].name) : ''}`), ref: c.skill });
      for (const v of d.verification) if (v.at && v.at > since) events.push({ at: v.at, ic: v.success ? '✓' : '✕', text: v.success ? A('نجح التحقق', 'verification passed') : A('فشل التحقق', 'verification failed'), ref: v.id });
      for (const h of d.history) if (h.at && h.at > since && (h.kind === 'revision' || h.kind === 'reopen')) events.push({ at: h.at, ic: '↩', text: A('عاد خطوة للخلف', 'went back a step'), ref: h.skill ?? h.kind });
      events.sort((a, b) => b.at.localeCompare(a.at));
      if (events.length) lines.push({ it, events: events.slice(0, 3) });
    }
    digest = lines.length ? { since, lines } : null;
  }
  function digestCard() {
    if (!digest) return '';
    return `<section class="digest"><div class="grow"><b>🌙 ${A('منذ آخر زيارة لك', 'Since you were last here')}</b> <span class="tiny muted">${ago(digest.since)}</span>
      <ul class="digest-chips">${digest.lines.map(({ it, events }) => {
        // PF-0130: one compact link per item — its ID and latest outcome; the title and every event in the tooltip.
        const full = `${it.id} — ${it.title}\n${events.map((e) => `${e.ic} ${e.text} (${e.ref})`).join('\n')}`;
        const latest = events[0];
        return `<li><a class="digest-chip ${latest.ic === '✕' ? 'bad' : latest.ic === '↩' ? 'back' : ''}" href="#/item/${encodeURIComponent(it.id)}" title="${esc(full)}" aria-label="${esc(full)}"><b class="ltr">${esc(it.id)}</b><span>${latest.ic} ${esc(latest.text)}</span></a></li>`;
      }).join('')}</ul>
      <div class="tiny muted">${A('كل سطر من سجل مسجّل في المشروع.', 'Every line comes from a recorded entry.')}</div></div><button class="btn sm" data-digest-ack>${A('حسنًا', 'Got it')}</button></section>`;
  }

  // ---------- overview (1.4.0): the project itself — read-only ----------
  // Data: GET /api/p/<project>/overview (yallaflow overview --json). Stack entries are
  // repository evidence with a basis (declared / detected / inferred); facts come from
  // approved project memory with mechanical freshness. Nothing here starts, drafts or
  // approves project understanding: the developer asks the agent, and approval stays a
  // human decision recorded through YallaFlow.
  let projectOverview = null; // { pid, data | error }
  async function loadProjectOverview() {
    const forPid = pid;
    try { projectOverview = { pid: forPid, data: await api(`/api/p/${forPid}/overview`) }; } catch (e) { projectOverview = { pid: forPid, error: e.message }; }
  }
  const UNDERSTANDING_TEXT = {
    PROJECT_UNDERSTANDING_REQUIRED: { tone: 'wait', title: { ar: 'فهم المشروع مطلوب', en: 'Project understanding needed' }, body: { ar: 'هذا مشروع قائم. قبل أي عمل هندسي، يكتشف الوكيل المشروع بأدلة، ثم تراجع أنت المسودة وتوافق عليها.', en: 'This is an existing project. Before engineering work, your agent discovers it with evidence, then you review and approve the draft.' } },
    PROJECT_UNDERSTANDING_IN_PROGRESS: { tone: 'active', title: { ar: 'اكتشاف المشروع جارٍ', en: 'Project discovery in progress' }, body: { ar: 'الوكيل يجمع فهم المشروع وأدلته. ستحتاج المسودة إلى مراجعتك قبل الموافقة عليها.', en: 'Your agent is collecting project understanding and evidence. The draft will need your review before it is approved.' } },
    PROJECT_UNDERSTANDING_AWAITING_REVIEW: { tone: 'you', title: { ar: 'فهم المشروع بانتظار مراجعتك', en: 'Project understanding awaits your review' }, body: { ar: 'راجع الحقائق والأدلة والأمور غير المعروفة مع وكيلك، ثم وافق عليها أو اطلب تعديلًا. عرضها هنا ليس موافقة.', en: 'Review the facts, evidence and unknowns with your agent, then approve or request changes. Viewing it here is not an approval.' } },
    PROJECT_UNDERSTANDING_ESTABLISHED: { tone: 'done', title: { ar: 'فهم المشروع معتمد', en: 'Project understanding established' }, body: { ar: 'الوكيل يقرأ الذاكرة المعتمدة ويراجع فقط الأدلة التي تغيّرت والمتعلقة بكل مهمة.', en: 'Your agent reads the approved memory and rechecks only changed evidence relevant to each task.' } },
    GREENFIELD_UNDERSTANDING_FROM_INTENT: { tone: 'active', title: { ar: 'مشروع جديد: الفهم من هدفك', en: 'New project: understanding from your intent' }, body: { ar: 'لا يوجد كود قديم لفحصه. صِف هدف المنتج ومتطلباته، والفهم يتكوّن من قراراتك والعمل.', en: 'There is no existing code to scan. Describe the product goal and requirements; understanding grows from your decisions and the work.' } },
    PROJECT_UNDERSTANDING_UNAVAILABLE: { tone: 'fail', title: { ar: 'حالة فهم المشروع غير متاحة', en: 'Project understanding unavailable' }, body: { ar: 'لم يستطع YallaFlow قراءة هذه السجلات. شغّل yallaflow doctor في مجلد المشروع.', en: 'YallaFlow could not read these records. Run yallaflow doctor in the project folder.' } }
  };
  const ASK_AR = {
    PROJECT_UNDERSTANDING_REQUIRED: 'أنشئ فهمًا لهذا المشروع بأدلة من المستودع.',
    PROJECT_UNDERSTANDING_IN_PROGRESS: 'تابع اكتشاف فهم المشروع.',
    PROJECT_UNDERSTANDING_AWAITING_REVIEW: 'اعرض لي مسودة فهم المشروع لكي أراجعها.',
    GREENFIELD_UNDERSTANDING_FROM_INTENT: 'هذا ما سنبنيه: <هدف المنتج وأول المتطلبات>.',
    PROJECT_UNDERSTANDING_UNAVAILABLE: 'افحص سجلات المشروع بـ yallaflow doctor.'
  };
  const FRESH_TEXT = { fresh: { ar: 'حديث', en: 'fresh' }, 'may-be-stale': { ar: 'قد يكون قديمًا', en: 'may be stale' }, 'stale-evidence': { ar: 'دليله مفقود', en: 'evidence missing' }, unknown: { ar: 'غير معروف', en: 'unknown' }, historical: { ar: 'تاريخي', en: 'historical' } };
  const BASIS_TEXT = { declared: { ar: 'مُعلن في ملف', en: 'declared in a file' }, detected: { ar: 'موجود كملف', en: 'detected (file present)' }, inferred: { ar: 'مستنتج من العدد', en: 'inferred from counts' } };
  function understandingCard(u, compact = false) {
    const t = UNDERSTANDING_TEXT[u.state] ?? UNDERSTANDING_TEXT.PROJECT_UNDERSTANDING_UNAVAILABLE;
    const baseline = u.baselineId && byId(u.baselineId);
    const askText = u.ask ? (lang === 'ar' && ASK_AR[u.state] ? ASK_AR[u.state] : u.ask) : '';
    const ask = askText ? `<p class="small" style="margin-top:8px"><b>${A('اطلب من وكيلك:', 'Ask your agent:')}</b> <q>${esc(askText)}</q></p>` : '';
    return `<section class="panel understanding" data-understanding="${esc(u.state)}" style="margin-bottom:16px"><div class="row"><span class="chip ${t.tone}"><i></i>${L(t.title)}</span>${u.facts ? `<span class="tiny muted">${A(`${u.facts} حقيقة حالية`, `${u.facts} current facts`)}</span>` : ''}${compact ? `<a class="tiny" href="#/overview" style="margin-inline-start:auto">${A('نظرة على المشروع', 'Project overview')}</a>` : ''}</div>
      <p class="small muted" style="margin-top:6px">${L(t.body)}</p>${compact ? '' : ask}${baseline ? `<a class="btn ghost sm" style="margin-top:8px" href="#/item/${encodeURIComponent(baseline.id)}">${A('افتح سجل فهم المشروع', 'Open the project-understanding record')} <span class="ltr">${esc(baseline.id)}</span></a>` : ''}</section>`;
  }
  // Flow and Work: only when onboarding needs attention; an established project shows nothing extra.
  function understandingStrip() {
    const u = projectOverview?.pid === pid ? projectOverview.data?.understanding : null;
    if (!u || u.state === 'PROJECT_UNDERSTANDING_ESTABLISHED') return '';
    return understandingCard(u, true);
  }
  // PF-0113: where this checkout stands — branch, Shared Project Mode, integration branch.
  // PF-0118: shown as a card that says, in plain words, what team mode means and what to do.
  function gitLine(g) {
    if (!g) return '';
    const branch = g.branch ? `<span class="ltr" data-git-branch>⑂ ${esc(g.branch)}</span>` : `<span class="muted">${A('لست على فرع (detached HEAD أو لا يوجد Git)', 'Not on a branch (detached HEAD or no Git)')}</span>`;
    const mode = `<span class="chip ${g.sharedMode ? 'done' : ''}" data-shared-mode="${g.sharedMode ? 'on' : 'off'}"><i></i>${g.sharedMode ? A('مفعّل', 'On') : A('غير مفعّل', 'Off')}</span>`;
    const integration = g.integrationBranch ? `<span>${A('فرع الدمج', 'Integration branch')}: <span class="ltr">${esc(g.integrationBranch)}</span>${g.integrationBranchSource === 'detected' ? ` <span class="tiny muted">(${A('من إعدادات Git', 'from Git settings')})</span>` : ''}</span>` : '';
    const what = g.sharedMode
      ? A('أرقام المهام لا تتكرر بين الفروع، ومعرفة المشروع تُجمع على فرع الدمج عندما تُدمج المهام.', 'Work IDs never collide across branches, and project knowledge is combined on the integration branch when work is merged.')
      : A('كل نسخة من المشروع ترقّم مهامها وحدها. إذا كان زملاؤك يعملون على فروع أخرى، قد تتكرر الأرقام ولا تُجمع معرفة المشروع.', 'Each checkout numbers its work on its own. When teammates work on other branches, work IDs can collide and project knowledge is not combined.');
    const action = g.canEnableShared && !readOnly
      ? `<div class="row teamact"><button type="button" class="btn sm go" data-shared-open>${A('فعّل وضع الفريق…', 'Turn on team mode…')}</button><span class="tiny muted">${A('سترى ما سيتغيّر وتؤكد قبل أي شيء.', 'You see what changes and confirm before anything happens.')}</span></div>`
      : !g.sharedMode && !g.lane ? `<p class="tiny muted teamact">${A('فعّله بـ', 'Turn it on with')} <code class="ltr">yallaflow shared enable</code></p>` : '';
    return `<section class="teamcard ${g.sharedMode ? 'on' : ''}" data-git-line>
      <div class="teamhead"><span class="teamicon" aria-hidden="true">👥</span><div class="grow"><b>${A('وضع الفريق', 'Team mode')} <span class="tiny muted ltr">Shared Project Mode</span></b><p class="small muted">${what}</p></div>${mode}</div>
      <div class="teamfacts small"><span>${A('الفرع الحالي', 'Current branch')}: ${branch}</span>${integration}</div>
      ${action}
    </section>`;
  }
  // New work on a feature branch without Shared Project Mode: recommend it. Only when the
  // integration branch is known — never a comparison against a guessed "main".
  function sharedHint() {
    const g = projectOverview?.pid === pid ? projectOverview.data?.git : null;
    if (!g || g.sharedMode || g.lane || !g.branch || !g.integrationBranch || g.branch === g.integrationBranch) return '';
    return `<div class="awarn" role="note"><p class="small">${A(`أنت على <span class="ltr">${esc(g.branch)}</span> وليس على فرع الدمج <span class="ltr">${esc(g.integrationBranch)}</span>. دون Shared Project Mode، المهمة التي تُنشأ هنا قد تأخذ نفس رقم مهمة زميلك على فرع آخر.`, `You are on <span class="ltr">${esc(g.branch)}</span>, not the integration branch <span class="ltr">${esc(g.integrationBranch)}</span>. Without Shared Project Mode, work created here can get the same ID as a teammate's on another branch.`)}</p>${g.canEnableShared && !readOnly ? `<button type="button" class="btn sm ghost" data-shared-open>${A('فعّل Shared Project Mode…', 'Turn on Shared Project Mode…')}</button>` : `<p class="tiny">${A('فعّله بـ', 'Turn it on with')} <code class="ltr">yallaflow shared enable</code></p>`}</div>`;
  }
  function viewOverview() {
    if (!projectOverview || projectOverview.pid !== pid) return projectPage('overview', `<p class="muted" style="margin-top:30px">${A('جارٍ قراءة المشروع…', 'Reading the project…')}</p>`);
    if (projectOverview.error) return projectPage('overview', `<section class="errbar data" role="alert"><b>${A('تعذّرت قراءة نظرة المشروع', 'The project overview could not be read')}</b><p class="small">${esc(projectOverview.error)}</p></section>`);
    const o = projectOverview.data;
    // PF-0132: team mode lives in Settings and in the header, no longer on the Overview.
    if (o.project.kind === 'greenfield' && !(o.memory?.current > 0)) return projectPage('overview', readinessCard() + greenfieldOverview(o));
    const m = o.memory;
    const facts = (area) => (o.areas[area]?.facts ?? []);
    const factList = (area, empty) => {
      const list = facts(area);
      if (!list.length) return `<p class="small muted">${empty}</p>`;
      const more = (o.areas[area].total ?? 0) - list.length;
      const item = (f) => {
        const summary = String(f.summary ?? '');
        const preview = summary.replace(/\s+/g, ' ').slice(0, 180);
        const text = `<div class="richtext small">${richText(summary)}</div>`;
        return `<li>${summary.length > 220 ? disclosure(`${pid}:${f.id}`, `<span class="fact-preview" dir="auto">${esc(preview)}…</span>`, text, 'fact-detail') : text}<div class="fact-meta tiny muted"><span class="ltr">${esc(f.id)}</span> · ${esc(f.confidence ?? '')} · <span class="fresh-${esc(f.freshness)}">${L(FRESH_TEXT[f.freshness] ?? FRESH_TEXT.unknown)}</span>${f.state === 'disputed' ? ` · <b>${A('عليه خلاف', 'disputed')}</b>` : ''}</div></li>`;
      };
      return `<ul class="facts">${list.slice(0, 3).map(item).join('')}</ul>${list.length > 3 ? disclosure(`${pid}:${area}`, `<span>${A(`${list.length - 3} حقائق إضافية`, `${list.length - 3} more facts`)}</span>`, `<ul class="facts">${list.slice(3).map(item).join('')}</ul>`, 'area-more') : ''}${more > 0 ? `<p class="tiny muted">${A(`و ${more} أخرى في ذاكرة المشروع.`, `+${more} more in project memory.`)}</p>` : ''}`;
    };
    const main = o.stack.entries.filter((e) => e.kind !== 'language' && e.kind !== 'lockfile' && e.kind !== 'ecosystem' && e.kind !== 'ci');
    const langs = o.stack.entries.filter((e) => e.kind === 'language');
    const row = (e) => `<tr><td>${esc(e.component)}</td><td class="ltr">${esc(e.declared ?? '—')}</td><td>${esc(e.kind)}</td><td><span class="tag basis-${esc(e.basis)}">${L(BASIS_TEXT[e.basis])}</span></td><td class="ltr tiny">${esc(e.path ?? '')}${e.locator ? ` · ${esc(e.locator)}` : ''}</td></tr>`;
    const stackTable = main.length
      ? `<div class="tablewrap"><table class="stack"><thead><tr><th>${A('المكوّن', 'Component')}</th><th>${A('الإصدار المُعلن', 'Declared')}</th><th>${A('النوع', 'Kind')}</th><th>${A('الأساس', 'Basis')}</th><th>${A('الدليل', 'Evidence')}</th></tr></thead><tbody>${main.map(row).join('')}</tbody></table></div>`
      : `<p class="small muted">${A('لا يوجد إطار عمل أو خدمة معلنة في الملفات التي قُرئت.', 'No framework or service is declared in the files that were read.')}</p>`;
    const memLine = m.available
      ? `<div class="row tiny" style="margin-top:6px"><span class="chip done"><i></i>${m.fresh} ${A('حديث', 'fresh')}</span><span class="chip wait">${m.mayBeStale + m.staleEvidence} ${A('يحتاج مراجعة', 'to revalidate')}</span><span class="chip todo">${m.unknown} ${A('بلا نقطة تحقق', 'no check point')}</span>${m.disputed ? `<span class="chip fail"><i></i>${m.disputed} ${A('عليه خلاف', 'disputed')}</span>` : ''}${m.unresolved ? `<span class="chip you">${m.unresolved} ${A('غير محسوم', 'unresolved')}</span>` : ''}</div><p class="tiny muted" style="margin-top:6px">${A('«قد يكون قديمًا» يعني أن ملف الدليل تغيّر، وليس أن الحقيقة خاطئة.', '"May be stale" means an evidence file changed, not that the fact is wrong.')}</p>`
      : `<p class="small" style="color:var(--clay)">${A('ذاكرة المشروع غير متاحة:', 'Project memory unavailable:')} ${esc(m.error ?? '')}</p>`;
    const modules = o.modules.length
      ? `<ul class="modules">${o.modules.map((mod) => `<li><b class="ltr">${mod.path === '.' ? A('(الجذر)', '(root)') : esc(mod.path)}</b> <span class="small">${esc(mod.ecosystems.join(', ') || '—')}${mod.frameworks.length ? ` · ${esc(mod.frameworks.join(', '))}` : ''}</span>${mod.lockfiles.length ? `<span class="tiny muted ltr"> · ${esc(mod.lockfiles.join(', '))}</span>` : ''}${mod.conflicts.map((c) => `<p class="tiny" style="color:var(--clay)">⚠ ${esc(c)}</p>`).join('')}</li>`).join('')}</ul>`
      : `<p class="small muted">${A('لا توجد ملفات تعريف (manifests) معروفة.', 'No recognized manifests.')}</p>`;
    const cov = o.coverage;
    const coverage = cov.available
      ? `${A(`قُرئ ${cov.scannedEntries} عنصر · ${cov.sourceFiles} ملف كود · ${cov.manifests} ملف تعريف`, `${cov.scannedEntries} entries scanned · ${cov.sourceFiles} source files · ${cov.manifests} manifests`)}${cov.truncated ? ` · <b>${A('توقف الفحص عند الحد', 'scan truncated at its limit')}</b>` : ''}`
      : `${A('الجرد غير متاح:', 'Inventory unavailable:')} ${esc(cov.error ?? '')}`;
    const unread = o.stack.unread.length ? `<p class="tiny" style="margin-top:6px">${A('لم يُقرأ:', 'Not read:')} ${o.stack.unread.map((u) => `<span class="ltr">${esc(u.path)}</span> (${esc(u.reason)})`).join(' · ')}</p>` : '';
    const cmds = [o.understanding.command, 'yallaflow overview', 'yallaflow context status', 'yallaflow inspect'].filter(Boolean);
    // Summary and key numbers.
    const areaKeys = Object.keys(o.areas ?? {});
    const care = areaKeys.flatMap((area) => facts(area).filter(needsCareFact).map((f) => ({ ...f, area })));
    const careTotal = careCount(m);
    const purpose = String(facts('project')[0]?.summary ?? '').replace(/\s+/g, ' ').trim();
    const u = o.understanding;
    const ut = UNDERSTANDING_TEXT[u.state] ?? UNDERSTANDING_TEXT.PROJECT_UNDERSTANDING_UNAVAILABLE;
    const keyN = (n, label) => `<div class="keynum"><span class="tiny muted">${label}</span><b>${n}</b></div>`;
    const summary = `<section class="panel ovsum" aria-labelledby="h-ov-u"><div class="row ov-h"><h2 id="h-ov-u" class="grow">${A('فهم المشروع', 'Project understanding')}</h2><span class="chip ${ut.tone}"><i></i>${L(ut.title)}</span></div><span class="tiny muted ov-k">${A('الغرض', 'Purpose')}</span>
      <p class="ovpurpose" dir="auto">${purpose ? `${esc(purpose.slice(0, 320))}${purpose.length > 320 ? '…' : ''}` : `<span class="muted">${A('لا يوجد وصف معتمد للمشروع بعد.', 'No approved project description yet.')}</span>`}</p>
      <div class="keynums">${keyN(m.available ? m.current : '—', A('معلومة في الذاكرة', 'Facts in memory'))}${keyN(o.modules.length, A('وحدات', 'Modules'))}${keyN(main.length, A('مكوّنات', 'Components'))}${keyN(careTotal, A('تحتاج مراجعة', 'Need care'))}</div></section>`;
    const careChip = (f) => (f.state === 'disputed' ? `<span class="chip fail"><i></i>${A('عليه خلاف', 'disputed')}</span>` : f.confidence === 'unresolved' && !['may-be-stale', 'stale-evidence'].includes(f.freshness) ? `<span class="chip you">${A('غير محسوم', 'unresolved')}</span>` : `<span class="chip wait"><i></i>${L(FRESH_TEXT[f.freshness] ?? FRESH_TEXT.unknown)}</span>`);
    const careRow = (f) => { const s = String(f.summary ?? '').replace(/\s+/g, ' '); return `<tr><td><div class="small" dir="auto">${esc(s.slice(0, 160))}${s.length > 160 ? '…' : ''}</div><span class="tiny muted ltr">${esc(f.id)}</span></td><td class="small">${L(AREA_TEXT[f.area] ?? { ar: f.area, en: f.area })}</td><td>${careChip(f)}</td></tr>`; };
    const careSec = `<section class="ovsec" id="ov-care"><div class="ovsec-h"><h2>${A('تحتاج مراجعة', 'Needs care')}</h2><p class="tiny muted">${A('معلومات تغيّر دليلها أو ما زالت غير محسومة. يراجعها الوكيل عندما يلمسها العمل، قبل أن يعتمد عليها.', 'Facts whose evidence changed or that are not settled. The agent rechecks them when work touches them, before relying on them.')}</p></div>
      ${care.length ? `<div class="tablewrap panel flush"><table class="caretable"><thead><tr><th>${A('المعلومة', 'Fact')}</th><th>${A('المنطقة', 'Area')}</th><th>${A('الحالة', 'State')}</th></tr></thead><tbody>${care.slice(0, 5).map(careRow).join('')}</tbody></table></div>${care.length > 5 ? disclosure(`${pid}:care`, `<span>${A(`${care.length - 5} أخرى`, `${care.length - 5} more`)}</span>`, `<div class="tablewrap panel flush"><table class="caretable"><tbody>${care.slice(5).map(careRow).join('')}</tbody></table></div>`, 'area-more') : ''}` : `<p class="small muted panel">${careTotal ? A('المعلومات التي تحتاج مراجعة خارج المناطق الظاهرة هنا؛ انظر الأرقام أدناه.', 'The facts that need care are outside the areas shown here; see the counts below.') : A('لا شيء يحتاج مراجعة.', 'Nothing needs care.')}</p>`}${memLine}</section>`;
    const areaBox = (key, title, count, careN, body) => `<details class="panel area" data-overview="${esc(key)}" ${overviewExpanded.has(key) ? 'open' : ''}><summary><b class="grow">${title}</b>${careN ? `<span class="pbadge wait" title="${esc(A('تحتاج مراجعة', 'need care'))}">${careN}</span>` : ''}<span class="pbadge">${count}</span></summary><div class="area-body">${body}</div></details>`;
    const areasSec = `<section class="ovsec" id="ov-areas"><div class="ovsec-h"><h2>${A('المناطق', 'Areas')}</h2><p class="tiny muted">${A('ما تعرفه ذاكرة المشروع، منطقة بمنطقة. افتح أي منطقة للتفاصيل.', 'What project memory knows, area by area. Open one for details.')}</p></div>
      <div class="areas">${areaKeys.map((area) => areaBox(`${pid}:area:${area}`, L(AREA_TEXT[area] ?? { ar: area, en: area }), o.areas[area].total ?? 0, facts(area).filter(needsCareFact).length, factList(area, A('لا توجد معلومات معتمدة هنا بعد.', 'No approved facts here yet.')))).join('')}${areaBox(`${pid}:area:modules`, A('الوحدات', 'Modules'), o.modules.length, 0, modules)}</div></section>`;
    const stackSec = `<section class="ovsec" id="ov-stack"><div class="ovsec-h"><h2>${A('التقنيات', 'Stack')}</h2><p class="tiny muted">${A('من أدلة المستودع. «مُعلن» يعني أن ملفًا يذكر ذلك، وليس إثباتًا أن الكود يستخدمه. ملفات .env لا تُقرأ أبدًا.', 'From repository evidence. "Declared" means a file says so, not proof the code uses it. .env files are never read.')}</p></div><div class="panel flush">${stackTable}</div>${langs.length ? `<p class="small" style="margin-top:8px">${A('اللغات (مستنتجة من عدد الملفات):', 'Languages (inferred from file counts):')} ${langs.map((l) => `${esc(l.component)} <span class="muted">(${l.count})</span>`).join(' · ')}</p>` : ''}${unread}</section>`;
    const freshPct = m.available && m.current ? Math.round((m.fresh / m.current) * 100) : 0;
    const memCard = `<section class="panel sidecard"><h2>${A('ذاكرة المشروع', 'Project memory')}</h2><p class="tiny muted">${m.available ? A(`${m.current} معلومة · ${careTotal} تحتاج مراجعة`, `${m.current} facts · ${careTotal} need care`) : esc(m.error ?? '')}</p>${m.available && m.current ? `<div class="membar" role="img" aria-label="${esc(A(`${freshPct}% حديثة`, `${freshPct}% fresh`))}"><i style="width:${freshPct}%"></i></div><p class="tiny muted">${A(`${freshPct}% حديثة`, `${freshPct}% fresh`)}</p>` : ''}</section>`;
    const side = memCard + readinessCard({ always: true });
    const notEstablished = u.state !== 'PROJECT_UNDERSTANDING_ESTABLISHED' ? understandingCard(u) : '';
    // PF-0152: the approved brief, read through project memory; its facts open the record.
    const ob = o.brief;
    const briefCard = ob ? `<section class="panel ovbrief" data-overview-brief><div class="row"><h2 class="grow" style="font-size:18px">${A('ملخص المشروع', 'Project brief')}</h2><a class="tiny" href="#/item/${encodeURIComponent(ob.baselineId)}">${A('الفهم المعتمد وكل أدلته', 'The approved understanding and all its evidence')}</a></div>${briefBlock(ob, { factAttr: (id) => `data-overview-fact="${esc(id)}"`, built: builtWith(), coverage: ob.coverage })}<p class="tiny muted">${A('ملخص مبني على معلومات ذاكرة المشروع أدناه؛ إذا تغيّرت معلومة، يُعلَّم سطرها.', 'A summary built on the project-memory facts below; when a fact changes, its line is marked.')}</p></section>` : '';
    return projectPage('overview', `<div class="pcols"><div class="pmain">${notEstablished}${briefCard}${summary}${careSec}${areasSec}${stackSec}
      <p class="tiny muted" style="margin-top:12px">${coverage} · ${A('للقراءة فقط — لا شيء يتغيّر من هنا.', 'Read-only — nothing changes from here.')}</p>
      ${devPanel(A('أوامر نظرة المشروع', 'Overview commands'), cmds)}</div><aside class="pside" aria-label="${A('ملخص', 'Summary')}">${side}</aside></div>`);
  }

  // ---------- the Project destination (PF-0132): one page head and three tabs ----------
  // Overview (project memory), Run (services) and Settings (agents, team mode, service
  // definitions, the project folder). #/overview, #/run and #/settings; #/setup lands on Run.
  const AREA_TEXT = { project: { ar: 'الغرض', en: 'Purpose' }, architecture: { ar: 'المعمارية', en: 'Architecture' }, 'tech-stack': { ar: 'التقنيات', en: 'Stack' }, database: { ar: 'البيانات', en: 'Data' }, integration: { ar: 'التكاملات', en: 'Integrations' }, environment: { ar: 'البيئات والإعدادات', en: 'Environments and configuration' } };
  const needsCareFact = (f) => f.freshness === 'may-be-stale' || f.freshness === 'stale-evidence' || f.state === 'disputed' || f.confidence === 'unresolved';
  const careCount = (m) => (m?.available ? (m.mayBeStale ?? 0) + (m.staleEvidence ?? 0) + (m.disputed ?? 0) + (m.unresolved ?? 0) : 0);
  function projHead(tab) {
    const current = projects.find((p) => p.id === pid);
    const level = readiness?.pid === pid ? readiness.data?.level : null;
    const levelChip = level ? `<span class="chip ${level === 'ready' ? 'done' : level === 'attention' ? 'fail' : 'wait'}"><i></i>${level === 'ready' ? A('جاهز', 'Ready') : level === 'attention' ? A('يحتاج انتباهًا', 'Needs attention') : A('جارٍ التجهيز', 'Getting ready')}</span>` : '';
    const root = String(current?.root ?? '');
    const short = root.split(/[\\/]/).filter(Boolean).slice(-2).join('/');
    const name = (projectOverview?.pid === pid ? projectOverview.data?.project?.name : null) ?? snap?.project?.name ?? current?.name ?? '';
    // PF-0191 (stage 6): the Control Room+ page head — breadcrumb, the page's title and what it is
    // for; the project's readiness and folder stay beside it.
    const [title, sub] = PROJ_PAGE[tab] ? PROJ_PAGE[tab]() : [esc(name), ''];
    return `<div class="phead projhead"><div class="ph-l"><nav class="crumb" aria-label="${A('مسار التنقل', 'Breadcrumb')}"><a href="#/projects">${A('الرئيسية', 'Home')}</a><span aria-hidden="true">/</span><a href="#/map"><bdi>${esc(name)}</bdi></a><span aria-hidden="true">/</span><span>${title}</span></nav><h1 id="page-h">${title}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>
      <div class="ph-act projhead-meta">${levelChip}${short ? `<span class="tiny muted ltr projhead-path" title="${esc(root)}">…/${esc(short)}</span>` : ''}</div></div>`;
  }
  const PROJ_PAGE = {
    overview: () => [A('معرفة المشروع', 'Project knowledge'), A('ما يعرفه وكلاؤك عن المشروع — من العمل المعتمد والأدلة فقط، بلا تخمين.', 'What your agents know about this project — only from approved work and evidence, never guessed.')],
    run: () => [A('التشغيل والخدمات', 'Runtime & services'), A('الخدمة لا تعمل إلا بعد موافقتك على أمرها بالضبط. «أوقف المشروع» لا يوقف الخدمات المشتركة أبدًا.', 'A service runs only after you approve its exact command. Stop project never stops shared services.')],
    settings: () => [A('الإعدادات', 'Settings'), A('المظهر، والوكلاء، وهذا المشروع، وهذا الجهاز.', 'Appearance, agents, this project and this machine.')]
  };
  // PF-0132: on the Workspace, a banner when this checkout is not on the integration branch — a
  // warning in Solo (the New Work hint, sharedHint), a short note in Team mode.
  function branchBanner() {
    const g = projectGit();
    if (!offIntegration(g)) return '';
    if (!g.sharedMode) return `<div class="wsbanner" data-branch-banner="solo">${sharedHint()}</div>`;
    return `<div class="wsbanner note" data-branch-banner="team" role="note"><p class="small">👥 ${A(`أنت على <span class="ltr">${esc(g.branch)}</span>. في وضع الفريق تأخذ المهام هنا أرقامًا لا تتكرر، ومعرفة المشروع تُجمع على <span class="ltr">${esc(g.integrationBranch)}</span> عندما تُدمج المهام.`, `You are on <span class="ltr">${esc(g.branch)}</span>. In team mode, work here gets IDs that never collide, and project knowledge is combined on <span class="ltr">${esc(g.integrationBranch)}</span> when the work merges.`)}</p></div>`;
  }
  function projectPage(tab, body) {
    // PF-0198: no Project tab bar — the sidebar already lists these pages (no duplicated navigation).
    return `${projHead(tab)}<div class="ppanel" id="ptab-panel">${body}</div>`;
  }

  // ---------- new-project Overview (1.4.0, PF-0057): a setup checklist from canonical data ----------
  // Every line is read from records (snapshot, overview, runtime, agent state); nothing is
  // computed as done that YallaFlow did not record. A project with approved memory gets the
  // evidence-based Overview instead.
  function greenfieldOverview(o) {
    const origin = o.project.origin ?? {};
    const all = items();
    const first = [...all].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))[0] ?? null;
    const goalSet = first && !/^Set up \S+$/.test(first.title);
    const services = runtime?.pid === pid && runtime.data ? runtime.data.services ?? [] : null;
    const gitOn = Boolean(o.coverage?.git);
    const envName = { docker: 'Docker', local: A('أدوات محلية', 'local tools'), later: null }[origin.environment] ?? null;
    const row = (state, title, body, action = '') => `<li class="ck ${state}"><span class="ckmark" aria-hidden="true">${state === 'done' ? '✓' : state === 'now' ? '●' : '○'}</span><div class="grow"><b>${title}</b>${body ? `<p class="small muted">${body}</p>` : ''}</div>${action}</li>`;
    const firstLink = first ? `<a class="btn sm" href="#/item/${encodeURIComponent(first.id)}">${A('افتح أول مهمة', 'Open the first work item')}</a>` : '';
    const checklist = [
      row('done', A('أُنشئ المشروع', 'Project created'), origin.createdAt ? A(`بمعالج المشروع الجديد ${ago(origin.createdAt)}.`, `By the New Project Wizard ${ago(origin.createdAt)}.`) : A('مشروع جديد (Greenfield).', 'A new (Greenfield) project.')),
      row(goalSet ? 'done' : 'now', A('الهدف', 'Goal'), goalSet ? esc(first.title.replace(/^[^:]+:\s*/, '')) : A('لم يُوصف بعد. صِف ما ستبنيه في أول مهمة.', 'Not described yet. Describe what you are building in the first work item.'), goalSet ? '' : firstLink),
      row(first && first.state !== 'new' ? 'done' : 'now', A('المتطلبات', 'Requirements'), first && first.state !== 'new' ? A('صنّف وكيلك المهمة وبدأ العمل عليها.', 'Your agent classified the work and started on it.') : A('اتفق مع وكيلك على أول المتطلبات. المتطلبات والمرفقات التي كتبتها محفوظة في أول مهمة.', 'Agree the first requirements with your agent. The requirements and attachments you gave are kept on the first work item.'), firstLink),
      row(origin.stack?.length ? 'done' : 'todo', A('التقنية', 'Stack'), origin.stack?.length ? esc(origin.stack.join(' · ')) : A('لا توجد تقنية بعد (مشروع فارغ). اخترها مع وكيلك.', 'No stack yet (an empty project). Choose it with your agent.')),
      row(services?.length ? 'done' : envName ? 'now' : 'todo', A('بيئة التطوير', 'Development environment'), services?.length ? A(`${services.length} خدمة معرّفة.`, `${services.length} service(s) defined.`) : envName ? A(`${envName} — مخطّطة، لا توجد خدمات معرّفة بعد.`, `${envName} — planned; no services defined yet.`) : A('لم تُحدَّد بعد.', 'Not decided yet.'), readOnly ? '' : `<a class="btn sm" href="#/settings/services">${A('اضبط التشغيل', 'Configure runtime')}</a>`),
      row(gitOn ? 'done' : 'todo', 'Git', gitOn ? A('يوجد مستودع Git.', 'A Git repository exists.') : A('لا يوجد مستودع Git بعد.', 'No Git repository yet.'), gitOn || readOnly ? '' : `<button class="btn sm" data-git-init>${A('أنشئ مستودع Git', 'Initialize Git')}</button>`),
      row(agentsOn ? 'done' : 'todo', A('الوكيل', 'Agent'), agentsOn ? A('مساحة الوكيل مفعّلة: افتح أي مهمة وابدأ جلسة Codex.', 'The Agent Workspace is on: open a work item and start a Codex session.') : agentInfo?.codex && !agentInfo.codex.ready ? A('Codex غير جاهز على هذا الجهاز.', 'Codex is not ready on this machine.') : A('مساحة الوكيل غير مفعّلة. يمكنك أيضًا العمل من الوكيل في نافذة الأوامر.', 'The Agent Workspace is off. You can also work from your agent in a terminal.'), !agentsOn && agentsCanEnable ? `<button class="btn sm" data-agents-enable>${A('فعّل الوكلاء لهذه الجلسة', 'Enable agents for this session')}</button>` : '')
    ].join('');
    const firstCard = first ? `<section class="panel"><h2>${A('أول مهمة', 'First work item')}</h2><p><a href="#/item/${encodeURIComponent(first.id)}"><span class="ltr tag">${esc(first.id)}</span> ${esc(first.title)}</a></p><p class="small">${chip(first.state === 'new' ? 'todo' : first.state)} ${iso(nowText(first))}</p></section>` : '';
    const main = o.stack.entries.filter((e) => !['language', 'lockfile', 'ecosystem', 'ci'].includes(e.kind));
    const start = startHere(first, services);
    const stack = main.length ? `<section class="panel wide"><h2>${A('ما يعلنه الكود الآن', 'What the code declares now')}</h2><p class="small">${main.map((e) => `<span class="tag">${esc(e.component)}${e.declared ? ` <span class="ltr">${esc(e.declared)}</span>` : ''}</span>`).join(' ')}</p><p class="tiny muted">${A('من ملفات المشروع؛ الكود المُولَّد لم يُراجَع بعد.', 'From the project files; generated code is not reviewed yet.')}</p></section>` : '';
    return `<section class="pagehead"><p class="muted">${A('مشروع جديد. هذا ما أُنشئ وهذا ما تبقّى — لا شيء ناقص هنا يُعتبر خطأ.', 'A new project. This is what was created and what remains — nothing missing here is an error.')}</p></section>
      ${start}<section class="panel"><h2>${A('تجهيز المشروع', 'Project setup')}</h2><ol class="checklist">${checklist}</ol></section>
      <div class="ovgrid" style="margin-top:16px">${firstCard}${stack}</div>
      <p class="tiny muted" style="margin-top:12px">${A('المعمارية والوحدات وذاكرة المشروع تظهر هنا عندما تُسجَّل بأدلة.', 'Architecture, modules and project memory appear here once they are recorded with evidence.')}</p>`;
  }
  // PF-0091: one clear next step for a new project, with one primary button.
  function startHere(first, services) {
    if (readOnly || !first || first.state === 'done') return '';
    const begun = first.state !== 'new';
    const draft = first.waitingFor ? '' : goText(first); // PF-0154
    const primary = agentsOn
      ? `<button class="btn go" data-chat-item="${esc(first.id)}" data-chat-draft="${esc(draft)}">${begun ? A('تابع مع الوكيل', 'Continue with the agent') : A('ابدأ مع الوكيل', 'Start with the agent')}</button><span class="tiny muted">${A('يفتح أول مهمة والمحادثة، وأنت الذي تبدأ الجلسة.', 'Opens the first work item with the chat; you start the session.')}</span>`
      : `<a class="btn go" href="#/settings/agents">${A('اختر وكيلًا', 'Choose an agent')}</a><span class="tiny muted">${A('من «المشروع» ← «الإعدادات» ← الوكلاء. أو تابع من Claude Code أو Codex في نافذة الأوامر:', 'In Project → Settings → Agents. Or continue from Claude Code or Codex in a terminal:')} <b dir="ltr">continue ${esc(first.id)}</b></span>`;
    const steps = [
      `<li class="ck done"><span class="ckmark" aria-hidden="true">✓</span><div class="grow"><b>${A('أُنشئ المشروع', 'Project created')}</b></div></li>`,
      `<li class="ck now"><span class="ckmark" aria-hidden="true">▶</span><div class="grow"><b>${begun ? A('تابع أول مهمة', 'Continue the first work item') : A('ابدأ أول مهمة مع الوكيل', 'Start the first work item with the agent')}</b><p class="small muted">${esc(first.title)}</p><div class="row" style="margin-top:6px">${primary}</div></div></li>`,
      `<li class="ck todo"><span class="ckmark" aria-hidden="true">○</span><div class="grow"><b>${A('جهّز التشغيل', 'Set up running it')}</b> <span class="tiny muted">${services?.length ? A('توجد خدمات معرّفة.', 'Services are defined.') : A('اختياري، لاحقًا.', 'Optional, later.')}</span></div></li>`
    ].join('');
    return `<section class="panel starthere" style="margin-bottom:16px"><h2>${A('ابدأ من هنا', 'Start here')}</h2><ol class="checklist">${steps}</ol></section>`;
  }
  async function gitInitAction() {
    if (readOnly || !confirm(A('هل تريد إنشاء مستودع Git محلي في هذا المشروع؟ دون remote ودون commit.', 'Initialize a local Git repository in this project? No remote and no commit.'))) return;
    try {
      await post(`/api/p/${pid}/git/init`, JSON.stringify({ confirm: true }), { 'Content-Type': 'application/json' });
      toast(A('تم إنشاء مستودع Git.', 'Git repository initialized.'));
    } catch (e) { toast(esc(e.message)); }
    team = null; await loadProjectOverview(); await loadForView(); render();
  }

  // ---------- setup (1.4.0): reviewed, trusted local development services ----------
  // Data: GET /api/p/<project>/runtime (yallaflow runtime status --json), logs on demand.
  // Opening this view never starts anything. Trust requires typing the service id after
  // reviewing the exact command; Start/Stop/Restart run the reviewed profile, never a
  // command from the page. Only processes YallaFlow can positively identify are stopped.
  let runtime = null; // { pid, data | error }
  let runtimeBusy = {}; // service id -> action
  let runtimeErr = {}; // service id -> message
  let runtimeLogs = {}; // service id -> lines
  let runtimeTimer = null;
  async function loadRuntime() {
    const forPid = pid;
    try { runtime = { pid: forPid, data: await api(`/api/p/${forPid}/runtime`) }; } catch (e) { runtime = { pid: forPid, error: e.message }; }
    // PF-0123: a failed service shows why without a click — its last log lines, read once per failure.
    for (const sv of runtime.data?.services ?? []) {
      if (sv.state === 'failed' && !failedTail[sv.id]) {
        try { failedTail[sv.id] = (await api(`/api/p/${forPid}/runtime/${encodeURIComponent(sv.id)}/logs?lines=12`)).lines ?? []; } catch { failedTail[sv.id] = []; }
      } else if (sv.state !== 'failed') delete failedTail[sv.id];
    }
  }
  const failedTail = {}; // service id -> last log lines while it is failed
  const RT_STATE = {
    stopped: { tone: 'todo', t: { ar: 'متوقف', en: 'stopped' } },
    starting: { tone: 'active', t: { ar: 'جارٍ البدء', en: 'starting' } },
    running: { tone: 'done', t: { ar: 'يعمل', en: 'running' } },
    failed: { tone: 'fail', t: { ar: 'فشل', en: 'failed' } },
    unknown: { tone: 'wait', t: { ar: 'ليس تحت إدارة YallaFlow', en: 'unmanaged' } },
    outside: { tone: 'done', t: { ar: 'يعمل خارج YallaFlow', en: 'running outside YallaFlow' } }
  };
  // One compact row per saved service: state, ports and actions up front; the exact
  // definition, the trust review, confirmations and logs open beneath it.
  // ---------- PF-0166: fix what a service needs, where it fails ----------
  const rtFix = {}; // service id -> { port, owner, ownerService, declaredBy, suggestion, error, cannot }
  const svcEdit = {}; // service id -> { error } while its edit form is open
  const rtInstallAck = new Set(); // services whose install command the developer ticked as reviewed
  // Where a change is saved, said before saving. Saving never uploads anything.
  function scopeChoice(sv, name) {
    if (sv.source === 'local') return `<p class="small scopenote" data-scope-only="local">💻 ${A('هذه الخدمة معرّفة على جهازك فقط، فالتغيير يُحفظ على جهازك فقط', 'This service is defined on this machine only, so the change is saved on this machine only')} <span class="ltr tiny muted">.yallaflow/local/runtime.yaml</span><input type="hidden" name="${name}" value="local"></p>`;
    return `<fieldset class="scopepick" data-scope-pick><legend class="small">${A('أين يُحفظ هذا التغيير؟', 'Where is this change saved?')}</legend>
      <label class="small"><input type="radio" name="${name}" value="local" checked> <b>${A('على جهازي فقط', 'This machine only')}</b> <span class="muted">${A('— لا يتأثر الفريق. يُحفظ في ملف محلي خارج Git:', '— teammates are not affected. Saved in a local file ignored by Git:')}</span> <span class="ltr tiny muted">.yallaflow/local/runtime.yaml</span></label>
      <label class="small"><input type="radio" name="${name}" value="shared"> <b>${A('مشترك للفريق', 'Shared with the team')}</b> <span class="muted">${A('— يُحفظ في ملف داخل المستودع، ويصل للفريق فقط بعد أن تعمل commit و push بنفسك. الحفظ لا يرفع شيئًا:', '— saved in a file in the repository; teammates get it only after you commit and push it yourself. Saving uploads nothing:')}</span> <span class="ltr tiny muted">.yallaflow/runtime.yaml</span></label></fieldset>`;
  }
  const savedWhere = (result) => (result?.savedTo === 'shared'
    ? A(`حُفظ في الملف المشترك ${result.file}. يصل للفريق بعد commit و push؛ لم يُرفع شيء.`, `Saved in the shared file ${result.file}. Teammates get it after you commit and push; nothing was uploaded.`)
    : A(`حُفظ على جهازك فقط (${result?.file ?? '.yallaflow/local/runtime.yaml'}).`, `Saved for this machine only (${result?.file ?? '.yallaflow/local/runtime.yaml'}).`)) + (result?.masked?.length ? ` ${A('تعديلك المحلي ما زال يغلب على هذا الجهاز في:', 'Your local override still wins on this machine for:')} ${result.masked.join(', ')}.` : '');
  // What the service is missing before it can start, with the exact command that installs it.
  function needsBlock(sv) {
    const pr = sv.prerequisites?.problems?.[0];
    if (!pr || ['running', 'starting'].includes(sv.state) || runsOutside(sv)) return '';
    const fx = pr.fix;
    const where = pr.dir === '.' ? A('مجلد المشروع', 'the project folder') : pr.dir;
    const why = pr.code === 'LOCAL_TOOL_MISSING'
      ? A(`أمر التشغيل يبدأ ${pr.tool} (من الحزمة ${pr.package})، وهو غير مثبّت في ${where}.`, `The start script runs ${pr.tool} (from the package ${pr.package}), and it is not installed in ${where}.`)
      : A(`اعتماديات ${where} غير مثبّتة (لا يوجد مجلد node_modules)، فلن تعمل الخدمة قبل تثبيتها.`, `The dependencies of ${where} are not installed (there is no node_modules folder), so the service cannot start until they are.`);
    const lock = fx.changesLockfile
      ? A('لا يوجد ملف قفل، فالتثبيت سينشئ واحدًا (تغيير في المستودع تقرّر أنت رفعه).', 'There is no lockfile, so the install creates one (a repository change you decide whether to commit).')
      : A(`يتبع ${fx.lockfile} كما هو: لن يتغيّر package.json ولا ملف القفل.`, `It follows ${fx.lockfile} as it is: package.json and the lockfile are not changed.`);
    const busy = runtimeBusy[sv.id] === 'install';
    const anyway = tryAnywayBlock(sv);
    const run = readOnly ? '' : !sv.trust.trusted
      ? `<p class="tiny muted">${A('التثبيت من هنا متاح بعد مراجعة الخدمة وتوثيقها (لأنه يشغّل سكريبتات الحزم). أو شغّل الأمر بنفسك في نافذة الأوامر ثم اضغط «شغّل».', 'Installing from here is available once the service is reviewed and trusted (an install runs the packages\' own scripts). Or run the command yourself in a terminal, then press Start.')}</p>`
      : `<label class="small optin"><input type="checkbox" data-rt-install-ack="${esc(sv.id)}" ${rtInstallAck.has(sv.id) ? 'checked' : ''} ${busy ? 'disabled' : ''}> ${A('راجعت هذا الأمر وأريد تشغيله على جهازي', 'I reviewed this command and want to run it on this machine')}</label><div class="row"><button type="button" class="btn sm go" data-rt-install="${esc(sv.id)}" data-hash="${esc(fx.hash)}" ${busy || !rtInstallAck.has(sv.id) ? 'disabled' : ''}>${busy ? A('جارٍ التثبيت… قد يستغرق دقائق', 'Installing… this can take a few minutes') : A('ثبّت الآن', 'Install now')}</button><span class="tiny muted">${A('لا شيء يُثبَّت قبل أن تضغط. المخرجات تُكتب في سجل الخدمة.', 'Nothing is installed until you press this. The output goes to the service log.')}</span></div>`;
    return `<div class="svcneed" role="status" data-svc-need="${esc(pr.code)}"><p class="small"><b>⚠ ${A('ينقصها شيء قبل التشغيل', 'Something is missing before it can start')}</b> ${esc(why)}</p>
      <p class="small">${A('أمر الإصلاح', 'The fix')} <span class="tiny muted">(${esc(fx.manager)}${fx.lockfile ? ` · ${esc(fx.lockfile)}` : ''})</span>:</p>
      <div class="row"><code class="cli grow" dir="ltr">${esc(fx.display)}</code><button type="button" class="btn sm ghost" data-copy="${esc(fx.display)}" data-copy-what="text">${A('نسخ', 'Copy')}</button></div>
      <ul class="tiny muted svcneed-notes"><li>${esc(lock)}</li><li>💻 ${A('الملفات المثبّتة تبقى على جهازك فقط (ليست جزءًا من المستودع)؛ كل زميل يثبّتها على جهازه.', 'Installed files stay on this machine only (they are not part of the repository); each teammate installs them on their own machine.')}</li></ul>${run}${anyway}</div>`;
  }
  // Owner review (2026-11-17): the check can be wrong for a custom setup. "Try anyway" starts
  // the service without this one check; trust, folders and ports are still checked by Core.
  function tryAnywayBlock(sv) {
    if (readOnly || !sv.trust?.trusted) return '';
    const busy = Boolean(runtimeBusy[sv.id]);
    return `<details class="small svcanyway" data-svc-anyway="${esc(sv.id)}" data-sx="anyway:${esc(sv.id)}" ${sxOpen(`anyway:${sv.id}`)}><summary>${A('متقدم: شغّلها رغم ذلك', 'Advanced: start it anyway')}</summary><p class="tiny muted">${A('إن كانت الاعتماديات موفَّرة بطريقة لا يعرفها هذا الفحص (مجلد آخر، حاوية، إعداد خاص)، يمكنك التشغيل دون هذا الفحص وحده. التوثيق والمجلدات والمنافذ ما زالت تُفحص. إن فشلت، يعرض السجل السبب.', 'If the dependencies are provided in a way this check does not know (another folder, a container, a custom setup), you can start without this one check. Trust, folders and ports are still checked. If it fails, the log shows why.')}</p><button type="button" class="btn sm ghost" data-rt="start-anyway" data-id="${esc(sv.id)}" ${busy ? 'disabled' : ''}>${runtimeBusy[sv.id] === 'start' ? A('جارٍ البدء…', 'Starting…') : A('جرّب التشغيل دون فحص الاعتماديات', 'Try starting without the dependency check')}</button></details>`;
  }
  // UNKNOWN: the check could not tell. Said in words, never a block; nothing for a command
  // the check does not apply to (Compose, a script), so most cards stay quiet.
  const UNKNOWN_WHY = {
    'no-package-json': { ar: 'أمر التشغيل يستخدم مدير حزم، لكن لا يوجد package.json مقروء في مجلد الخدمة.', en: 'The command uses a package manager, but there is no readable package.json in the service folder.' },
    'yarn-pnp': { ar: 'المشروع يستخدم Yarn Plug\'n\'Play (بلا node_modules)، فلا يمكن فحص الحزم المثبّتة.', en: 'The project uses Yarn Plug\'n\'Play (no node_modules), so installed packages cannot be checked.' },
    'custom-module-path': { ar: 'الخدمة تمرّر NODE_PATH، أي أن الحزم قد تكون في مكان لا يفحصه YallaFlow.', en: 'The service passes NODE_PATH, so its packages may be somewhere YallaFlow does not look.' },
    'outside-project': { ar: 'مجلد الحزمة خارج المشروع، وYallaFlow لا يفحص خارجه.', en: 'The package folder is outside the project, and YallaFlow does not look outside it.' },
    'folder-missing': { ar: 'مجلد الخدمة غير موجود أو لا يمكن قراءته.', en: 'The service folder does not exist or cannot be read.' }
  };
  function unknownNote(sv) {
    const pr = sv.prerequisites;
    if (pr?.state !== 'UNKNOWN' || !UNKNOWN_WHY[pr.reason] || ['running', 'starting'].includes(sv.state) || runsOutside(sv)) return '';
    return `<p class="tiny muted" data-svc-unknown="${esc(pr.reason)}">ℹ ${A('لم يتمكن YallaFlow من التأكد من الاعتماديات:', 'YallaFlow could not tell whether the dependencies are installed:')} ${L(UNKNOWN_WHY[pr.reason])} ${A('التشغيل غير ممنوع؛ إن فشل، يعرض السجل السبب.', 'Starting is not blocked; if it fails, the log shows why.')}</p>`;
  }
  // A port that is taken: who holds it, a free one, and one action that moves everything together.
  function portBlock(sv) {
    const fx = rtFix[sv.id];
    if (!fx) return '';
    const who = fx.ownerService ? A(`الخدمة «${fx.ownerService.name}» في هذا المشروع`, `the service "${fx.ownerService.name}" of this project`)
      : fx.owner ? fx.owner : A('برنامج لم يشغّله YallaFlow', 'a process YallaFlow did not start');
    const also = !fx.ownerService && fx.declaredBy ? ` ${A(`(المنفذ معرّف أيضًا للخدمة «${fx.declaredBy.name}» في هذا المشروع.)`, `(The port is also defined for the service "${fx.declaredBy.name}" of this project.)`)}` : '';
    const busy = runtimeBusy[sv.id] === 'port';
    return `<form class="svcport" data-svc-portform="${esc(sv.id)}" data-keep="port-${esc(sv.id)}"><p class="small"><b>⚠ ${A(`المنفذ ${fx.port} مستخدم`, `Port ${fx.port} is in use`)}</b> ${A('من', 'by')} <span dir="auto">${esc(who)}</span>.${esc(also)} ${A('لم يتوقف أي شيء، ولن يوقف YallaFlow الخدمة الأخرى.', 'Nothing was stopped, and YallaFlow will not stop the other one.')}</p>
      <label class="small">${A('شغّل هذه الخدمة على منفذ آخر', 'Run this service on another port')} <input class="ltr" type="number" name="to" min="1" max="65535" required value="${fx.suggestion ?? ''}" style="width:8em"> ${fx.suggestion ? `<span class="tiny muted">${A(`(${fx.suggestion} متاح الآن)`, `(${fx.suggestion} is free now)`)}</span>` : ''}</label>
      <p class="tiny muted">${A('يتغيّر معًا: أمر التشغيل، المنفذ، فحص الجاهزية، وروابط الفتح. إن لم يستطع YallaFlow تغيير الأمر بيقين فلن يغيّر شيئًا وسيخبرك.', 'Changed together: the start command, the port, the readiness check and the open links. If YallaFlow cannot change the command with certainty it changes nothing and tells you.')}</p>
      ${scopeChoice(sv, 'scope')}
      ${fx.error ? `<p class="small" role="alert" style="color:var(--clay)" dir="auto">${esc(fx.error)}</p>${fx.cannot ? `<button type="button" class="btn sm" data-svc-edit="${esc(sv.id)}">${A('عدّل الأمر بنفسك', 'Edit the command yourself')}</button>` : ''}` : ''}
      <div class="row"><button class="btn sm go" type="submit" ${busy ? 'disabled' : ''}>${busy ? A('جارٍ الحفظ…', 'Saving…') : A('استخدم هذا المنفذ', 'Use this port')}</button><button type="button" class="btn sm ghost" data-rt-port-cancel="${esc(sv.id)}">${A('إلغاء', 'Cancel')}</button></div></form>`;
  }
  // Edit a service from its card. Only the fields that changed are sent, so everything else
  // (its links, what it depends on) stays exactly as it is.
  function editForm(sv) {
    const state = svcEdit[sv.id];
    if (!state) return '';
    const cmd = sv.command.map(shq).join(' ');
    const ready = sv.ready?.port ? 'port' : sv.ready?.log ? 'log' : 'none';
    const busy = runtimeBusy[sv.id] === 'edit';
    // Owner review (2026-11-17): a local change to a shared service can be undone here.
    // Owner decision: the undo removes every local change of this service, and says so first.
    const undo = sv.source === 'shared' && sv.overridden?.length ? `<div class="tiny" data-svc-local-change><p>${A('لك تعديلات محلية على هذا الجهاز في:', 'You have local changes on this machine to:')} <span class="ltr">${esc(sv.overridden.join(', '))}</span></p><p class="muted" data-svc-reset-scope>${A('الرجوع للتعريف المشترك يحذف <b>كل</b> تعديلاتك المحلية على هذه الخدمة (المذكورة أعلاه)، وليس المنفذ فقط. الملف المشترك لا يتغيّر.', 'Returning to the shared definition removes <b>all</b> of your local changes to this service (listed above), not only the port. The shared file is not changed.')}</p><button type="button" class="btn sm ghost" data-rt-reset="${esc(sv.id)}" data-fields="${esc(sv.overridden.join(', '))}" ${busy ? 'disabled' : ''}>${A('احذف كل التعديلات المحلية وارجع للتعريف المشترك', 'Remove all local changes and return to the shared definition')}</button></div>` : '';
    return `<form class="svcedit" data-svc-editform="${esc(sv.id)}" data-keep="edit-${esc(sv.id)}"><h3 class="small"><b>${A('تعديل الخدمة', 'Edit the service')}</b></h3>${undo}
      <label class="small">${A('الاسم', 'Name')}<input name="name" maxlength="80" required value="${esc(sv.name)}"></label>
      <label class="small">${A('أمر التشغيل', 'Start command')} <span class="tiny muted">${A('(كل كلمة وسيط منفصل؛ استخدم علامات التنصيص للمسافات؛ بدون shell)', '(each word is one argument; quote spaces; no shell)')}</span><input class="ltr mono" name="command" required value="${esc(cmd)}"></label>
      <label class="small">${A('المنافذ', 'Ports')} <span class="tiny muted">${A('(أرقام تفصلها فواصل)', '(numbers, comma-separated)')}</span><input class="ltr" name="ports" value="${esc(sv.ports.map((x) => x.port).join(', '))}" inputmode="numeric"></label>
      <details class="small svcedit-adv" ${state.adv ? 'open' : ''}><summary>${A('خيارات متقدمة', 'Advanced options')}</summary>
        <label class="small">${A('المجلد', 'Folder')}<input class="ltr mono" name="cwd" value="${esc(sv.cwd)}"></label>
        <label class="small">${A('تعتبر جاهزة عندما', 'Ready when')} <select name="readyKind"><option value="port" ${ready === 'port' ? 'selected' : ''}>${A('منفذ يرد', 'a port answers')}</option><option value="log" ${ready === 'log' ? 'selected' : ''}>${A('نص يظهر في السجل', 'the log shows a text')}</option><option value="none" ${ready === 'none' ? 'selected' : ''}>${A('بدون فحص', 'no check')}</option></select></label>
        <label class="small">${A('منفذ الجاهزية', 'Readiness port')}<input class="ltr" type="number" name="readyPort" min="1" max="65535" value="${sv.ready?.port ?? ''}"></label>
        <label class="small">${A('نص الجاهزية في السجل', 'Readiness text in the log')}<input class="ltr" name="readyLog" maxlength="200" value="${esc(sv.ready?.log ?? '')}"></label>
        <label class="small">${A('صفحة الفتح', 'Page to open')}<input class="ltr" name="open" value="${esc(sv.open ?? '/')}"></label>
        <label class="small">${A('متغيرات البيئة (أسماء فقط، بلا قيم)', 'Environment variables (names only, never values)')}<input class="ltr mono" name="env" value="${esc(sv.env.join(', '))}"></label></details>
      <p class="tiny muted" data-edit-kept>${A('ما لا تغيّره يبقى كما هو، ومن ذلك الروابط', 'What you do not change stays as it is, including the links')}${sv.links?.length ? ` (${sv.links.length})` : ''}${A(' والاعتماد على خدمات أخرى', ' and the services it depends on')}${sv.dependsOn?.length ? ` (${esc(sv.dependsOn.join(', '))})` : ''}. ${A('تغيير الأمر أو المنفذ أو المجلد يحتاج مراجعة وتوثيقًا من جديد قبل التشغيل.', 'A changed command, port or folder needs a new review and trust before it starts.')}</p>
      ${scopeChoice(sv, 'scope')}
      ${state.error ? `<p class="small" role="alert" style="color:var(--clay)" dir="auto">${esc(state.error)}</p>` : ''}
      <div class="row"><button class="btn sm go" type="submit" ${busy ? 'disabled' : ''}>${busy ? A('جارٍ الحفظ…', 'Saving…') : A('احفظ التعديل', 'Save the change')}</button><button type="button" class="btn sm ghost" data-svc-edit-cancel="${esc(sv.id)}">${A('إلغاء', 'Cancel')}</button></div></form>`;
  }
  // Reads the edit form and keeps only what differs from the service as it is now.
  function editPatch(sv, form) {
    const get = (name) => String(form.querySelector(`[name="${name}"]`)?.value ?? '').trim();
    const list = (text) => text.split(/[\s,،]+/).filter(Boolean);
    const body = {};
    if (get('name') !== sv.name) body.name = get('name');
    const argv = argvOf(get('command'));
    if (JSON.stringify(argv) !== JSON.stringify(sv.command)) body.argv = argv;
    const ports = list(get('ports')).map(Number);
    if (JSON.stringify(ports) !== JSON.stringify(sv.ports.map((x) => x.port))) body.ports = ports;
    if (get('cwd') !== sv.cwd) body.cwd = get('cwd');
    if (get('open') !== (sv.open ?? '/')) body.open = get('open');
    const env = list(get('env'));
    if (JSON.stringify(env) !== JSON.stringify(sv.env)) body.env = env;
    const kind = get('readyKind');
    const was = sv.ready?.port ? `port:${sv.ready.port}` : sv.ready?.log ? `log:${sv.ready.log}` : 'none';
    const now = kind === 'port' ? `port:${get('readyPort')}` : kind === 'log' ? `log:${get('readyLog')}` : 'none';
    if (now !== was) { if (kind === 'port') body.readyPort = Number(get('readyPort')); else if (kind === 'log') body.readyLog = get('readyLog'); else body.noReady = true; }
    return body;
  }
  async function submitEdit(form) {
    const id = form.dataset.svcEditform;
    const sv = runtime?.data?.services.find((x) => x.id === id);
    if (!sv || readOnly) return;
    const body = editPatch(sv, form);
    svcEdit[id] = { adv: Boolean(form.querySelector('.svcedit-adv')?.open), error: null };
    if (!Object.keys(body).length) { svcEdit[id].error = A('لم تغيّر شيئًا.', 'You did not change anything.'); return render(); }
    if (body.argv && !body.argv.length) { svcEdit[id].error = A('اكتب أمر التشغيل.', 'Type the start command.'); return render(); }
    body.scope = form.querySelector('[name="scope"]:checked')?.value ?? form.querySelector('[name="scope"]')?.value ?? 'local';
    runtimeBusy[id] = 'edit'; render();
    try {
      const done = await post(`/api/p/${pid}/runtime/${encodeURIComponent(id)}/edit`, JSON.stringify(body), { 'Content-Type': 'application/json' });
      delete svcEdit[id]; delete runtimeReview[id];
      toast(esc(`${A('تم تعديل الخدمة.', 'The service was changed.')} ${savedWhere(done)}`));
    } catch (e) { svcEdit[id].error = e.message; }
    runtimeBusy[id] = null;
    await loadRuntime(); render();
  }
  async function submitPort(form) {
    const id = form.dataset.svcPortform;
    const fx = rtFix[id];
    if (!fx || readOnly) return;
    const to = Number(form.querySelector('[name="to"]')?.value);
    const scope = form.querySelector('[name="scope"]:checked')?.value ?? form.querySelector('[name="scope"]')?.value ?? 'local';
    fx.error = null; fx.cannot = false; fx.suggestion = to || fx.suggestion;
    runtimeBusy[id] = 'port'; render();
    try {
      const done = await post(`/api/p/${pid}/runtime/${encodeURIComponent(id)}/port`, JSON.stringify({ from: fx.port, to, scope }), { 'Content-Type': 'application/json' });
      delete rtFix[id]; delete runtimeReview[id]; runtimeErr[id] = null;
      // Other services that still mention the old port were not changed: said, so the developer decides.
      const refs = (done?.references ?? []).map((r) => `${r.id} (${r.where.join(', ')})`).join('، ');
      toast(esc(`${A(`المنفذ أصبح ${to}.`, `The port is now ${to}.`)} ${savedWhere(done)} ${refs ? A(`خدمات أخرى ما زالت تذكر المنفذ ${fx.port} ولم تُغيَّر: ${refs}. راجعها، وكذلك إعدادات البروكسي أو .env إن وُجدت.`, `Other services still mention port ${fx.port} and were not changed: ${refs}. Check them, and any proxy config or .env too.`) : ''} ${done?.savedTo === 'local' ? A('للتراجع: «تعديل» ← «ارجع للتعريف المشترك».', 'To undo: Edit → Return to the shared definition.') : ''} ${A('راجع الخدمة ووثّقها ثم شغّلها.', 'Review and trust the service, then start it.')}`));
    } catch (e) { fx.error = e.message; fx.cannot = e.code === 'RUNTIME_PORT_COMMAND'; }
    runtimeBusy[id] = null;
    await loadRuntime(); render();
  }
  async function installNeeds(id, hash) {
    if (readOnly || runtimeBusy[id] || !rtInstallAck.has(id)) return;
    runtimeBusy[id] = 'install'; runtimeErr[id] = null; render();
    try {
      const done = await post(`/api/p/${pid}/runtime/${encodeURIComponent(id)}/install`, JSON.stringify({ confirmed: true, commandHash: hash }), { 'Content-Type': 'application/json' });
      rtInstallAck.delete(id);
      toast(esc(done.ready ? A('تم التثبيت على جهازك. الخدمة جاهزة للتشغيل.', 'Installed on this machine. The service is ready to start.') : A('تم التثبيت، لكن ما زال ينقصها شيء.', 'Installed, but something is still missing.')));
    } catch (e) { runtimeErr[id] = e.message; }
    runtimeBusy[id] = null;
    await loadRuntime();
    if (runtimeLogs[id]) await loadServiceLogs(id);
    render();
  }
  // PF-0123: what failed and how to recover, shown on the failed service itself.
  function failureBlock(sv) {
    const tail = (failedTail[sv.id] ?? []).slice(-6);
    // The log lines come from Core already redacted; the cause line leads so the agent starts from it.
    const cause = sv.failure?.line ? A(`السبب الظاهر في السجل: ${sv.failure.line}\n`, `The cause stated in the log: ${sv.failure.line}\n`) : '';
    const ask = A(`الخدمة «${sv.name}» (${sv.id}) فشلت في التشغيل. ${cause}هذه آخر سطور السجل:\n${tail.join('\n')}\nابحث عن السبب واقترح إصلاحًا.`, `The service "${sv.name}" (${sv.id}) failed. ${cause}These are its last log lines:\n${tail.join('\n')}\nFind the cause and propose a fix.`);
    // PF-0132: one short line instead of a large log; the log itself opens on demand.
    const clean = (x) => String(x ?? '').replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
    // PF-0166: the line that explains the failure (found by Core in the redacted log), not the
    // last line of a stack trace; without one, the last line as before.
    const line = clean(sv.failure?.line ?? [...tail].reverse().find((x) => clean(x)) ?? '');
    const why = failureWhy(sv);
    return `<div class="svcfail" role="status"><p class="small grow"><b>✕ ${A('توقفت.', 'It stopped.')}</b> ${why ? `<span data-fail-why>${esc(why)}</span> ` : ''}${line ? `<span class="ltr svcfail-line" title="${esc(line)}"${sv.failure ? ` data-fail-cause="${esc(sv.failure.kind)}"` : ''}>${esc(line.length > 300 ? `${line.slice(0, 300)}…` : line)}</span>` : `<span class="muted">${A('لا يوجد سجل بعد.', 'No log yet.')}</span>`}</p>
      <div class="row svcfail-acts"><button class="btn sm ghost" data-rt-logs="${esc(sv.id)}">${runtimeLogs[sv.id] ? A('حدّث السجل', 'Refresh log') : A('اعرض السجل', 'View log')}</button>${readOnly ? '' : `${agentsOn ? `<button class="btn sm go" data-ready-chat="${esc(ask)}">${A('اطلب من الوكيل إصلاحها', 'Ask the agent to fix it')}</button>` : `<button class="btn sm ghost" data-copy="${esc(ask)}" data-copy-what="text">${A('انسخ للوكيل', 'Copy for your agent')}</button>`}<button class="btn sm" data-rt="restart" data-id="${esc(sv.id)}" ${runtimeBusy[sv.id] ? 'disabled' : ''}>${A('شغّلها مرة أخرى', 'Start again')}</button>`}</div></div>`;
  }
  // The cause of a failure in the reader's words, from the line of the log that states it.
  function failureWhy(sv) {
    const f = sv.failure;
    if (!f) return '';
    const needs = Boolean(sv.prerequisites?.problems?.length);
    if (f.kind === 'missing-module') return f.module === 'project-file'
      ? A('الأمر يشير إلى ملف غير موجود في المشروع. راجع المسار في أمر التشغيل أو مجلد الخدمة (هذا ليس نقص اعتماديات).', 'The command points to a file that does not exist in the project. Check the path in the start command or the service folder (this is not a missing dependency).')
      : needs ? A('حزمة مطلوبة غير مثبّتة. الإصلاح بالأعلى.', 'A required package is not installed. The fix is above.') : A('حزمة مطلوبة غير موجودة. تأكد من تثبيت الاعتماديات في المجلد الصحيح.', 'A required package was not found. Check that the dependencies are installed in the right folder.');
    if (f.kind === 'port-in-use') return A(`المنفذ ${f.detail ?? ''} مستخدم من برنامج آخر.`, `Port ${f.detail ?? ''} is used by another program.`);
    if (f.kind === 'command-not-found') return A(`البرنامج ${f.detail ?? ''} غير موجود على هذا الجهاز أو غير مثبّت في المشروع.`, `The program ${f.detail ?? ''} is not on this machine or not installed in the project.`);
    if (f.kind === 'missing-script') return A(`السكريبت ${f.detail ?? ''} غير معرّف في package.json.`, `The script ${f.detail ?? ''} is not defined in package.json.`);
    if (f.kind === 'missing-file') return A('ملف أو مجلد مطلوب غير موجود.', 'A required file or folder does not exist.');
    if (f.kind === 'permission') return A('لا توجد صلاحية للوصول إلى ملف أو منفذ.', 'Permission was denied for a file or a port.');
    if (f.kind === 'out-of-memory') return A('انتهت الذاكرة المتاحة للعملية.', 'The process ran out of memory.');
    if (f.kind === 'syntax') return A('خطأ صياغة في الكود أو الإعداد.', 'A syntax error in the code or configuration.');
    return '';
  }
  // PF-0166: where this service's definition lives, on the card.
  function savedChip(sv) {
    if (sv.source === 'local') return `<span class="chip todo" data-saved="local" title="${esc(A('معرّفة على هذا الجهاز فقط (.yallaflow/local/runtime.yaml، خارج Git).', 'Defined on this machine only (.yallaflow/local/runtime.yaml, ignored by Git).'))}">💻 ${A('على جهازي فقط', 'this machine only')}</span>`;
    if (sv.overridden?.length) return `<span class="chip wait" data-saved="shared-local" title="${esc(A(`التعريف مشترك في المستودع، ولك تعديل محلي على: ${sv.overridden.join(', ')}. التعديل المحلي لا يصل للفريق.`, `The definition is shared in the repository, with your local change to: ${sv.overridden.join(', ')}. The local change does not reach teammates.`))}">👥 ${A('مشترك + تعديل محلي', 'shared + local change')}</span>`;
    return `<span class="chip todo" data-saved="shared" title="${esc(A('معرّفة في ملف داخل المستودع (.yallaflow/runtime.yaml)؛ يتشاركها الفريق عبر Git.', 'Defined in a file in the repository (.yallaflow/runtime.yaml); the team shares it through Git.'))}">👥 ${A('مشترك في المستودع', 'shared in the repository')}</span>`;
  }
  function serviceCard(sv) {
    const busy = runtimeBusy[sv.id];
    const running = ['running', 'starting'].includes(sv.state);
    // PF-0140: a stack already up outside YallaFlow is running, not "stopped": it gets its own
    // state, and Start is off (Core never starts it again), with the reason in words.
    const outside = runsOutside(sv);
    const st = outside ? RT_STATE.outside : RT_STATE[sv.state] ?? RT_STATE.unknown;
    // One approval control per service: while it waits in the approval card above, its row
    // points there instead of offering a second "Review and trust".
    const inCard = !readOnly && route().v === 'run' && bulkable(runtime?.pid === pid ? runtime.data : null).some((x) => x.id === sv.id);
    const outsideWhy = A('تعمل بالفعل من خارج YallaFlow، فلا يوجد ما يُشغَّل.', 'Already running outside YallaFlow, so there is nothing to start.');
    const trusted = sv.trust.trusted;
    const dis = (cond) => (readOnly || busy || cond ? 'disabled' : '');
    const trustLine = trusted ? '' : `<span class="chip wait">${sv.trust.reason === 'changed' ? A('تغيّر بعد التوثيق — راجعه مرة أخرى', 'changed since you trusted it — review again') : sv.trust.reason === 'blocked' ? A('متوقف حتى يُحل', 'blocked until resolved') : sv.trust.reason === 'moved' ? A('نُقل المجلد — راجعه مرة أخرى', 'folder moved — review again') : inCard ? A('بانتظار موافقتك', 'waits for your approval') : A('يحتاج مراجعتك', 'needs your review')}</span>`;
    const changed = sv.trust.reason === 'changed' && sv.trust.changed ? `<p class="small">${A('ما تغيّر:', 'What changed:')} ${[...(sv.trust.changed.fields ? [A('التعريف نفسه', 'the definition itself')] : []), ...sv.trust.changed.inputs.map((x) => `<span class="ltr">${esc(x)}</span>`)].join(' · ')}</p>` : '';
    const ports = sv.ports.map((p) => `<span class="tag ltr" title="${esc(p.listening ? A('يستجيب', 'listening') : A('لا يستجيب', 'not listening'))}">:${p.port}${p.listening ? ' ●' : ''}</span>`).join(' ');
    const logs = runtimeLogs[sv.id];
    // PF-0177: an action this system cannot perform is not offered; the card says why instead.
    const caps = runtimeCaps();
    const cannotRun = sv.unsupported === 'compose-windows' ? 'compose' : !caps.lifecycle ? 'lifecycle' : null;
    const actions = readOnly ? '' : cannotRun && trusted
      ? `<span class="chip closed" data-svc-unsupported="${cannotRun}"><i></i>${cannotRun === 'compose' ? A('غير متاح على Windows بعد', 'Not on Windows yet') : A('غير متاح على هذا النظام', 'Not available on this system')}</span>`
      : trusted
      ? (() => {
        // PF-0144: one Start/Stop per service that follows its state, never filled: the state chip
        // carries the colour. Restart exists only while it runs; a failed or unmanaged record
        // keeps a quiet Stop beside Start, since stopping is how its record is cleared.
        const start = `<button class="btn sm" data-rt="start" data-id="${esc(sv.id)}" ${dis(outside)} ${outside ? `title="${esc(outsideWhy)}"` : ''}>${busy === 'start' ? A('جارٍ البدء…', 'Starting…') : A('شغّل', 'Start')}</button>`;
        const stop = (cls) => `<button class="btn sm ${cls}" data-rt="stop" data-id="${esc(sv.id)}" ${dis(false)}>${busy === 'stop' ? A('جارٍ الإيقاف…', 'Stopping…') : A('أوقف', 'Stop')}</button>`;
        if (running) return `${stop('')}<button class="btn sm ghost" data-rt="restart" data-id="${esc(sv.id)}" ${dis(false)}>${busy === 'restart' ? A('جارٍ إعادة التشغيل…', 'Restarting…') : A('إعادة تشغيل', 'Restart')}</button>`;
        return sv.state === 'stopped' || outside ? start : `${start}${stop('ghost')}`;
      })()
      : inCard ? `<span class="tiny muted" data-in-approve-card>${A('وافق عليها من البطاقة بالأعلى', 'Approve it in the card above')}</span>`
      : `<button class="btn sm go" data-rt-review="${esc(sv.id)}" ${dis(false)}>${runtimeReview[sv.id] ? A('حدّث المراجعة', 'Refresh review') : A('راجع ووثّق', 'Review and trust')}</button>${sv.state !== 'stopped' ? `<button class="btn sm ghost" data-rt="stop" data-id="${esc(sv.id)}" ${dis(false)}>${busy === 'stop' ? A('جارٍ الإيقاف…', 'Stopping…') : A('أوقف', 'Stop')}</button>` : ''}`;
    const links = openLinks(sv);
    // PF-0191 (stage 6): one health-table row — service, state, port, the exact command, actions.
    // Shared infrastructure and a stack running outside YallaFlow are labelled in words on the row.
    const exact = (sv.command ?? []).map((a) => (/[\s"']/.test(a) ? JSON.stringify(a) : a)).join(' ');
    const where = `${sv.sharedMarker ? `<span class="chip fail svc-shared" title="${esc(A('تخدم مشاريع أخرى أيضًا؛ «أوقف المشروع» لا يوقفها أبدًا.', 'Also serves other projects; Stop project never stops it.'))}"><i></i>${A('مشتركة مع مشاريع أخرى', 'Shared with other projects')}</span>` : ''}${outside ? `<span class="tag svc-outside">${A('خارج YallaFlow', 'Outside YallaFlow')}</span>` : ''}${savedChip(sv)}`;
    return `<article class="svcrow svc ${trusted ? '' : 'untrusted'} ${sv.sharedMarker ? 'is-shared' : ''} ${outside ? 'is-outside' : ''}" data-service="${esc(sv.id)}" data-definition-hash="${esc(sv.definitionHash)}">
      <div class="svchead"><span class="sdot ${st.tone}" aria-hidden="true"></span>
        <div class="svcname svc-c"><b>${esc(sv.name)}</b> <span class="tiny muted ltr">${esc(sv.id)}</span><div class="svc-where">${where}</div></div>
        <div class="svcmeta svc-c" data-l="${esc(A('الحالة', 'State'))}"><span class="chip ${st.tone}" data-svc-state="${esc(outside ? 'outside' : sv.state)}"><i></i>${L(st.t)}</span>${trustLine}${sv.stale ? `<span class="chip wait">${A('يعمل بتعريف أقدم', 'running an older definition')}</span>` : ''}</div>
        <div class="svc-port svc-c" data-l="${esc(A('المنفذ', 'Port'))}">${ports || '<span class="muted">—</span>'}</div>
        <div class="svc-cmd svc-c" data-l="${esc(A('الأمر بالضبط', 'Exact command'))}"><code class="ltr mono" dir="ltr" title="${esc(exact)}">${esc(exact)}</code></div>
        <div class="svcacts">${actions}${sv.state === 'failed' ? '' : `<button class="btn sm ghost" data-rt-logs="${esc(sv.id)}">${logs ? A('حدّث السجل', 'Refresh logs') : A('السجل', 'Logs')}</button>`}${readOnly || running ? '' : `<button class="btn sm ghost" data-svc-edit="${esc(sv.id)}" ${busy ? 'disabled' : ''}>${A('تعديل', 'Edit')}</button>`}</div></div>
      ${cannotRun === 'compose' ? `<p class="small" data-compose-windows>${A('هذه خدمة Docker Compose. لا يشغّل YallaFlow خدمات Docker Compose ولا يوقفها على Windows بعد. شغّلها من Docker Desktop أو بـ <span class="ltr">docker compose up</span> بنفسك؛ باقي الخدمات تعمل من هنا كالمعتاد.', 'This is a Docker Compose service. YallaFlow does not start or stop Docker Compose services on Windows yet. Start it from Docker Desktop or with <span class="ltr">docker compose up</span> yourself; the other services work here as usual.')}</p>` : ''}${running && !caps.gracefulStop && !cannotRun ? `<p class="tiny muted" data-forced-stop>${A('على Windows، «أوقف» ينهي هذه الخدمة والبرامج التي شغّلتها فورًا.', 'On Windows, Stop ends this service and the programs it started at once.')}</p>` : ''}
      ${changed}${needsBlock(sv)}${unknownNote(sv)}${portBlock(sv)}${editForm(sv)}${sv.state === 'failed' ? failureBlock(sv) : ''}
      ${sv.runningOutside?.length ? `<p class="small" data-outside>${A('تعمل بالفعل من خارج YallaFlow:', 'Already running outside YallaFlow:')} <span class="ltr">${esc(sv.runningOutside.join(', '))}</span>. ${A('افتح التطبيق من الروابط. لن يشغّلها YallaFlow مرة أخرى ولن يوقفها؛ إن أردت أن يديرها، أوقفها من خارجه أولًا ثم اضغط «شغّل».', 'Open the app from its links. YallaFlow will not start it again or stop it; to let YallaFlow manage it, stop it outside first, then press Start.')}</p>` : ''}
      ${sv.reason ? `<p class="small">${esc(sv.reason)}</p>` : ''}
      ${sv.unmanagedPorts.length && !outside ? `<p class="small" style="color:var(--clay)">${A('هذا المنفذ يستخدمه برنامج لم يشغّله YallaFlow، ولن يُمَس:', 'This port is held by a process YallaFlow did not start; it will not be touched:')} <span class="ltr">${sv.unmanagedPorts.join(', ')}</span>${readOnly || rtFix[sv.id] ? '' : ` <button type="button" class="btn sm ghost" data-rt-port-open="${esc(sv.id)}" data-port="${sv.unmanagedPorts[0]}">${A('استخدم منفذًا آخر…', 'Use another port…')}</button>`}</p>` : ''}
      ${!trusted ? reviewPanel(sv) : ''}${sharedConfirm(sv)}
      ${runtimeErr[sv.id] ? `<p class="small" role="alert" style="color:var(--clay);white-space:pre-wrap">${esc(runtimeErr[sv.id])}</p>` : ''}
      ${logs ? `<pre class="svclog ltr" tabindex="0" aria-label="${A('سجل الخدمة', 'Service log')}">${logs.length ? logs.map(esc).join('\n') : esc(A('لا توجد مخرجات بعد.', 'No output yet.'))}</pre><div class="row"><p class="tiny muted grow">${A('تُخفى الأسرار المعروفة من السجل، لكن هذا أفضل جهد ممكن وليس مضمونًا مع كل برنامج.', 'Recognizable secrets are hidden from the log, but this is best effort and cannot be guaranteed for every program.')}</p><button class="btn sm ghost" data-rt-logs-hide="${esc(sv.id)}">${A('أخفِ السجل', 'Hide log')}</button></div>` : ''}
      ${links ? `<details class="svcmore svclinks" data-sx="links:${esc(sv.id)}" ${sxOpen(`links:${sv.id}`)}><summary class="tiny">🔗 ${A(`الروابط (${(links.match(/<a /g) ?? []).length})`, `Links (${(links.match(/<a /g) ?? []).length})`)}</summary><div class="row">${links}</div></details>` : ''}
      <details class="svcmore" data-sx="svc:${esc(sv.id)}" ${sxOpen(`svc:${sv.id}`)}><summary class="tiny">${A('التعريف (الأمر، المجلد، البيئة)', 'Definition (command, folder, environment)')}</summary>
      <dl class="svcdef"><dt>${A('الأمر', 'Command')}</dt><dd class="ltr mono" title="${esc(A('كل عنصر بين علامتين وسيط منفصل؛ لا يُستخدم shell.', 'Each quoted item is one separate argument; no shell is used.'))}">${esc(JSON.stringify(sv.command))}</dd><dt>${A('المجلد', 'Folder')}</dt><dd class="ltr mono">${esc(sv.cwd)}</dd><dt>${A('متغيرات البيئة (أسماء فقط)', 'Environment (names only)')}</dt><dd class="ltr mono">${sv.env.length ? esc(sv.env.join(', ')) : '—'}</dd><dt>${A('يعتمد على', 'Depends on')}</dt><dd class="ltr">${sv.dependsOn?.length ? esc(sv.dependsOn.join(', ')) : '—'}</dd><dt>${A('جاهز عندما', 'Ready when')}</dt><dd class="small">${sv.ready?.port ? A(`المنفذ ${sv.ready.port} يرد`, `port ${sv.ready.port} answers`) : sv.ready?.log ? `${A('يظهر في السجل', 'the log shows')} <span class="ltr mono">${esc(sv.ready.log)}</span>` : A('بعد أن يبدأ', 'once started')}</dd><dt>${A('الإيقاف', 'Stop')}</dt><dd class="small ltr">${esc(sv.stopSignal)} · ${sv.stopTimeoutSeconds}s</dd>${sv.overridden.length ? `<dt>${A('معدّل محليًا', 'Overridden locally')}</dt><dd class="ltr">${esc(sv.overridden.join(', '))}</dd>` : ''}</dl>
      ${!trusted ? `<p class="tiny muted">${A('التوثيق يغطي هذا الأمر بالضبط، لا ما داخل السكريبتات التي يشغّلها (مثل package scripts). راجعها هي أيضًا.', 'Trust covers this exact definition, not what the scripts it runs do (for example package scripts). Review those too.')}</p>` : ''}</details></article>`;
  }
  // ---------- Analyze → Review and save → Trust → Start (PF-0072) ----------
  // The plan is data for review: nothing in it runs. Save writes untrusted definitions; each
  // service is then reviewed and trusted on its own; only trusted services start.
  const rtTicked = new Set(); // PF-0101: ticked trust/shared boxes survive the 3 s refresh
  let runtimePlan = null; // { pid, data: { scan, agent } } | { pid, error }
  let planChangesInfo = null; // what changed since the previous analysis
  let planView = null; // 'agent' | 'scan' (default: the agent's proposal when there is one)
  const planPick = new Set();
  let planReplaceAsk = null; // ids already in the profile, waiting for the developer's confirmation
  const runtimeReview = {}; // service id -> review (effective configuration, inputs, shared) | { error }
  const sharedAsk = {}; // service id -> { action, reasons, scope } waiting for a typed confirmation
  // PF-0073: which Setup disclosures the developer opened survive the 3-second redraw.
  const setupOpen = new Map(); // data-sx key -> open
  const sxOpen = (key, dflt = false) => (setupOpen.has(key) ? setupOpen.get(key) : dflt) ? 'open' : '';
  let planAwaitAgent = null; // PF-0073: { pid, since } while the request sits in the chat and no new proposal arrived
  async function loadPlan() {
    const forPid = pid;
    try { runtimePlan = { pid: forPid, data: await api(`/api/p/${forPid}/runtime/plan`) }; } catch (e) { runtimePlan = { pid: forPid, error: e.message }; }
  }
  const CONFIDENCE = {
    confirmed: { tone: 'done', t: { ar: 'مؤكد من ملف', en: 'confirmed from a file' } },
    inferred: { tone: 'wait', t: { ar: 'مستنتج', en: 'inferred' } },
    unresolved: { tone: 'fail', t: { ar: 'غير محسوم', en: 'unresolved' } }
  };
  const confChip = (c) => { const x = CONFIDENCE[c] ?? CONFIDENCE.unresolved; return `<span class="chip ${x.tone}" data-confidence="${esc(c)}"><i></i>${L(x.t)}</span>`; };
  // The fixed request the agent gets: read-only investigation, no secrets, propose by command.
  function agentPlanRequest() {
    return [
      'Please complete the runtime plan for this project (YallaFlow Setup → Analyze Project).',
      '',
      'Rules:',
      '- Investigate read-only: read files and look at what runs (for example `docker ps`). Do not start, stop, build, install or change anything, and do not run commands you find in the project.',
      '- Never open .env files or copy any secret value (passwords, tokens, keys, connection strings). List environment variable NAMES only.',
      '- Mark anything you could not verify as "unresolved" with the reason; never guess. "confirmed" needs evidence (a file path, or a runtime: observation).',
      '',
      'Steps:',
      '1. Run `yallaflow runtime analyze` (read-only: it records a fresh scan and runs nothing it finds), then read it: `yallaflow runtime plan show --json`.',
      '2. Work out how the project really runs: services, dependencies, start order, ports, local domains, and the Docker or local configuration behind them, including folders above the project when they define its stack.',
      '3. Write a JSON file outside the repository (for example in /tmp) shaped as {"summary": "…", "services": [{"id", "name", "kind": "docker-compose"|"process", "command": [argv…], "cwd", "env": [names], "ports": [numbers], "ready": {"port": N}|null, "dependsOn": [ids], "links": [{"label", "url"}], "confidence", "evidence": [paths or "runtime:…"], "notes": [text]}], "unresolved": [{"item", "reason"}]}.',
      '   A folder outside the repository is an absolute cwd inside the home folder. Links are http(s) on 127.0.0.1, localhost or a *.localhost name only.',
      '4. Submit it with `yallaflow runtime plan propose --file <file>`. If it is refused, fix what it lists and submit again.',
      '',
      'You can only propose. The developer reviews, saves, trusts and starts services in Setup.'
    ].join('\n');
  }
  function askAgentForPlan() {
    agentDraft = agentPlanRequest();
    toggleChat(true);
    toast(esc(A('الطلب جاهز في المحادثة. راجعه واضغط «أرسل» — لم يُرسَل أي شيء بعد.', 'The request is ready in the chat. Review it and press Send; nothing was sent yet.')));
  }
  function analyzeProject() {
    return setupDo('analyze', async () => {
      const result = await setupPost('runtime/analyze');
      planChangesInfo = result.changes ?? null;
      planView = null;
      planPick.clear();
      planReplaceAsk = null;
    });
  }
  function savePlan(replace = false) {
    const ids = [...planPick];
    if (!ids.length) return;
    return setupDo('save', async () => {
      try {
        const result = await setupPost('runtime/plan/save', { ids, from: currentPlanView(), ...(replace ? { replace: true } : {}) });
        planReplaceAsk = null;
        planPick.clear();
        setupMsg = { tone: 'done', html: () => esc(A(`حُفظت ${result.saved.length} خدمة — وهي غير موثوقة. راجع كل واحدة ووثّقها بالأسفل قبل التشغيل.`, `Saved ${result.saved.length} service(s), not trusted. Review and trust each one below before starting.`)) };
      } catch (e) {
        if (e.code === 'RUNTIME_PLAN_EXISTS') { planReplaceAsk = ids; return; }
        throw e;
      }
    });
  }
  function currentPlanView() {
    const p = runtimePlan?.pid === pid ? runtimePlan.data : null;
    return planView ?? (p?.agent ? 'agent' : 'scan');
  }
  // PF-0073: preselect what is new and not blocked, so saving a fresh plan is one click.
  // Selecting saves nothing; the developer still presses Save, then reviews and trusts each one.
  function autoPickPlan() {
    const p = runtimePlan?.pid === pid ? runtimePlan.data : null;
    const plan = p ? (currentPlanView() === 'agent' ? p.agent : p.scan) : null;
    const saved = new Set((runtime?.pid === pid ? runtime.data?.services ?? [] : []).map((x) => x.id));
    planPick.clear();
    for (const sv of plan?.services ?? []) if (!saved.has(sv.id) && !(sv.blocking ?? []).length) planPick.add(sv.id);
  }
  // PF-0136: one click. When a session can take a message now, the fixed read-only request is
  // sent as it is; otherwise it waits in the chat box for the developer to start a session.
  async function startAgentPlan() {
    planAwaitAgent = { pid, since: runtimePlan?.pid === pid ? runtimePlan.data?.agent?.proposedAt ?? null : null };
    const sess = agentsOn && agent?.pid === pid ? agent.session : null;
    const canSend = Boolean(sess) && (sess.provider === 'codex' ? sess.status === 'idle' : Boolean(sess.connected && sess.mode));
    if (canSend) {
      toggleChat(true); chatForceEnd = true;
      if (await agentAction('message', { text: agentPlanRequest() })) {
        // PF-0143 (G2): where the request went, said on the Run page while it waits.
        planAwaitAgent.sentTo = { provider: sess.provider, workId: sess.workId ?? null };
        toast(esc(A('تم إرسال الطلب للوكيل. سيظهر الاقتراح هنا تلقائيًا.', 'The request was sent to the agent. The proposal appears here by itself.')));
        render();
        return;
      }
    }
    askAgentForPlan();
    render();
  }
  // Polled while waiting: a new proposal switches the plan to it, preselected.
  async function checkAgentPlan() {
    if (!planAwaitAgent || planAwaitAgent.pid !== pid) return false;
    await loadPlan();
    const at = runtimePlan?.pid === pid ? runtimePlan.data?.agent?.proposedAt ?? null : null;
    if (!at || at === planAwaitAgent.since) return false;
    planAwaitAgent = null; planView = 'agent'; planReplaceAsk = null;
    autoPickPlan();
    toast(esc(A('وصل اقتراح الوكيل. راجع الخدمات المحددة.', 'The agent\'s proposal arrived. Check the selected services.')));
    return true;
  }
  function planCard(sv, savedIds) {
    const picked = planPick.has(sv.id);
    const shared = sv.shared;
    const blocking = sv.blocking ?? [];
    return `<article class="panel plancard" data-plan-service="${esc(sv.id)}">
      <div class="row"><label class="small grow"><input type="checkbox" data-plan-pick="${esc(sv.id)}" ${picked ? 'checked' : ''} ${readOnly ? 'disabled' : ''}> <b>${esc(sv.name)}</b> <span class="tiny muted ltr">${esc(sv.id)}</span></label>${confChip(sv.confidence)}${shared ? `<span class="chip fail" data-shared><i></i>${A('مشترك', 'Shared')}</span>` : ''}${savedIds.has(sv.id) ? `<span class="chip">${A('محفوظ مسبقًا', 'already saved')}</span>` : ''}</div>
      <dl class="svcdef"><dt>${A('الأمر', 'Command')}</dt><dd class="ltr mono">${esc(JSON.stringify(sv.command))}</dd><dt>${A('المجلد', 'Folder')}</dt><dd class="ltr mono">${esc(sv.cwd)}</dd><dt>${A('المنافذ', 'Ports')}</dt><dd class="ltr">${sv.ports?.length ? esc(sv.ports.join(', ')) : '—'}</dd><dt>${A('يعتمد على', 'Depends on')}</dt><dd class="ltr">${sv.dependsOn?.length ? esc(sv.dependsOn.join(', ')) : '—'}</dd>${sv.components?.length ? `<dt>${A('بداخله', 'Inside')}</dt><dd class="small ltr">${sv.components.map((c) => `${esc(c.id)}${c.ports.length ? ` :${esc(c.ports.join(','))}` : ''}${c.dependsOn.length ? ` → ${esc(c.dependsOn.join(', '))}` : ''}`).join(' · ')}</dd>` : ''}</dl>
      ${sv.links?.length ? `<p class="small" style="margin-top:6px">${A('الروابط:', 'Links:')} ${sv.links.slice(0, 16).map((l) => `<span class="tag ltr">${esc(l.url)}</span>`).join(' ')}${sv.links.length > 16 ? ` <span class="tiny muted">+${sv.links.length - 16}</span>` : ''}</p>` : ''}
      ${shared ? `<div class="awarn" role="note" style="margin-top:8px"><b>${A('خدمة مشتركة', 'Shared infrastructure')}</b><ul class="tiny">${(shared.reasons ?? []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${shared.scope?.length ? `<p class="tiny">${A('قد تخدم أيضًا:', 'May also serve:')} <span class="ltr">${esc(shared.scope.slice(0, 16).join(', '))}${shared.scope.length > 16 ? ', …' : ''}</span></p>` : ''}${shared.partial ? `<p class="tiny">${A('قد تخدم أشياء أخرى خارج نطاق الفحص.', 'May serve others outside the scanned scope.')}</p>` : ''}<p class="tiny">${A('«أوقف المشروع» لا يوقفها أبدًا؛ إيقافها خطوة مستقلة بتأكيد.', 'Stop project never stops it; stopping it is its own confirmed step.')}</p></div>` : ''}
      ${sv.runningOutside?.length ? `<p class="small" style="margin-top:6px">${A('تعمل الآن من خارج YallaFlow:', 'Running now outside YallaFlow:')} <span class="ltr">${esc(sv.runningOutside.join(', '))}</span> — ${A('لن تُشغَّل مرة أخرى ولن تُوقَف.', 'it will not be started again or stopped.')}</p>` : ''}
      ${(sv.conflicts ?? []).map((c) => `<p class="small warn" style="margin-top:6px">${A(`المنفذ ${c.port} مستخدم من`, `Port ${c.port} is held by`)} <span class="ltr">${esc(c.owner)}</span></p>`).join('')}
      ${blocking.length ? `<div class="errbar" role="note" style="margin-top:8px"><b>${A('يمنع التوثيق حتى يُحَل', 'Blocks trust until resolved')}</b><ul class="tiny">${blocking.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${sv.notes?.length ? `<ul class="tiny muted" style="margin-top:6px">${sv.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${sv.evidence?.length ? `<details style="margin-top:6px"><summary class="tiny">${A(`الدليل (${sv.evidence.length})`, `Evidence (${sv.evidence.length})`)}</summary><ul class="tiny ltr">${sv.evidence.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
    </article>`;
  }
  function planSection(r) {
    const p = runtimePlan?.pid === pid ? runtimePlan.data : null;
    const view = currentPlanView();
    const plan = p ? (view === 'agent' ? p.agent : p.scan) : null;
    const savedIds = new Set(r.services.map((x) => x.id));
    // An agent's service that is the same as a scanned one (same kind, folder and command) shows
    // what YallaFlow itself observed: shared scope, conflicts, running containers, blocking items.
    const sameAs = (x) => (p?.scan?.services ?? []).find((y) => y.kind === x.kind && y.cwd === x.cwd && JSON.stringify(y.command) === JSON.stringify(x.command));
    const withScan = (x) => { if (view !== 'agent') return x; const y = sameAs(x); return y ? { ...x, shared: x.shared ?? y.shared, conflicts: y.conflicts, runningOutside: y.runningOutside, blocking: y.blocking, components: y.components } : x; };
    const when = (iso) => (iso ? new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
    const ch = planChangesInfo;
    const waiting = planAwaitAgent?.pid === pid;
    const noAgents = !agentsOn && !readOnly ? `<p class="tiny muted">${A('الوكلاء متوقفون لهذا المشروع.', 'Agents are off for this project.')} <button type="button" class="linkbtn" data-goto-agents>${A('شغّلهم من «الوكلاء»', 'Turn them on under Agents')}</button></p>` : '';
    // PF-0073: the agent comes first: it runs the scan itself and proposes the whole plan,
    // which then arrives preselected. The quick scan is the fallback without an agent.
    const ways = readOnly ? '' : `<div class="ways">
        <div class="way primary"><div class="row"><b>${A('اسأل الوكيل', 'Ask the agent')}</b><span class="chip done">${A('مُقترح', 'Recommended')}</span></div><span class="tiny muted">${A('يحلّل الوكيل المشروع بنفسه، ويقرأ الإعدادات (Docker، vhosts، المجلدات الأعلى)، ويقترح الخطة كاملة: الخدمات، والترتيب، والمنافذ، والروابط. يصل اقتراحه هنا محددًا وجاهزًا للحفظ. للقراءة فقط، ومن دون أسرار.', 'The agent analyzes the project itself, reads the configuration (Docker, vhosts, folders above) and proposes the whole plan: services, order, ports and links. Its proposal arrives here preselected, ready to save. Read-only, no secrets.')}</span>
          <button class="btn sm go" data-rt-ask-agent ${setupBusy || !agentsOn || waiting ? 'disabled' : ''}>${A('اطلب من الوكيل أن يكمل الخطة', 'Ask the agent to complete the plan')}</button>${noAgents}</div>
        <div class="way"><b>${A('أو: فحص سريع بدون وكيل', 'Or: a quick scan without an agent')}</b><span class="tiny muted">${A('ثوانٍ. يقرأ ملفات المشروع والمجلدات الأعلى منه (حتى ٣ مستويات داخل مجلد home) وينظر إلى ما يعمل. لا يشغّل أي أمر يجده، ولا يفتح .env أبدًا.', 'Seconds. Reads the project and the folders above it (up to 3 levels, inside your home folder) and looks at what is running. It runs no command it finds and never opens .env.')}</span>
          <button class="btn sm ${agentsOn ? '' : 'go'}" data-rt-analyze ${setupBusy ? 'disabled' : ''}>${setupBusy === 'analyze' ? A('جارٍ التحليل…', 'Analyzing…') : p?.scan ? A('حلّل مرة أخرى', 'Analyze again') : A('حلّل المشروع', 'Analyze project')}</button></div></div>`;
    const waitLine = waiting ? `<div class="waitline" role="status"><span class="spin" aria-hidden="true"></span><span class="small grow">${A('بانتظار اقتراح الوكيل. أرسل الطلب من المحادثة؛ ستتحدّث الصفحة تلقائيًا فور وصوله.', 'Waiting for the agent\'s proposal. Send the request from the chat; this page updates by itself when it arrives.')}</span><button class="btn sm ghost" data-plan-wait-cancel>${A('إلغاء الانتظار', 'Stop waiting')}</button></div>` : '';
    const step1 = `<li class="rstep ${p?.scan || p?.agent ? 'done' : 'now'}"><h3>${A('١. اعرف كيف يعمل المشروع', '1. Find how the project runs')}</h3>${ways}${waitLine}
      <p class="tiny muted">${p?.scan ? A(`آخر تحليل: ${when(p.scan.analyzedAt)}`, `Last analyzed: ${when(p.scan.analyzedAt)}`) : A('لم يُحلَّل بعد.', 'Not analyzed yet.')}${p?.agent ? ` · ${A(`اقتراح الوكيل: ${when(p.agent.proposedAt)}`, `Agent proposal: ${when(p.agent.proposedAt)}`)}` : ''}</p>
      ${ch ? (ch.any ? `<p class="tiny" role="status">${A('تغيّر منذ آخر تحليل:', 'Changed since the last analysis:')} ${[...ch.added.map((x) => `+ ${esc(x)}`), ...ch.removed.map((x) => `− ${esc(x)}`), ...ch.changed.map((x) => `~ ${esc(x)}`)].join(' · ')}</p>` : `<p class="tiny muted" role="status">${A('لا تغيير منذ آخر تحليل.', 'Nothing changed since the last analysis.')}</p>`) : ''}
      ${p?.scan ? coverageBlock(p.scan) : ''}</li>`;
    const tabs = p?.agent && p?.scan ? `<div class="row seg" role="tablist">${['agent', 'scan'].map((k) => `<button class="btn sm ${view === k ? 'go' : 'ghost'}" role="tab" aria-selected="${view === k}" data-plan-view="${k}">${k === 'agent' ? A(`اقتراح الوكيل (${when(p.agent.proposedAt)})`, `Agent proposal (${when(p.agent.proposedAt)})`) : A('الفحص السريع', 'Quick scan')}</button>`).join('')}</div>` : '';
    const unresolved = plan?.unresolved?.length ? `<details class="panel" style="margin-top:8px" data-unresolved data-sx="unresolved" ${sxOpen('unresolved', true)}><summary><b class="small">${A(`غير محسوم (${plan.unresolved.length})`, `Unresolved (${plan.unresolved.length})`)}</b> <span class="tiny muted">${A('أشياء لم نتمكن من التأكد منها — وهذا لا يعني أنها غير موجودة.', 'Things that could not be verified — not proof they are absent.')}</span></summary><ul class="tiny">${plan.unresolved.map((x) => `<li><span class="ltr">${esc(x.item)}</span> — ${esc(x.reason)}${x.blocking ? ` <b>${A('(يمنع التوثيق)', '(blocks trust)')}</b>` : ''}</li>`).join('')}</ul></details>` : '';
    const replaceAsk = planReplaceAsk ? `<div class="awarn" role="alert" style="margin-top:8px"><p class="small">${A('هذه الخدمات محفوظة مسبقًا:', 'Already in the runtime profile:')} <span class="ltr">${esc(planReplaceAsk.join(', '))}</span>. ${A('استبدالها يلغي توثيقها حتى توثّقها مرة أخرى.', 'Replacing them ends their trust until you trust them again.')}</p><div class="row"><button class="btn sm" data-plan-replace>${A('استبدل', 'Replace')}</button><button class="btn sm ghost" data-plan-replace-cancel>${A('إلغاء', 'Cancel')}</button></div></div>` : '';
    const save = readOnly || !plan?.services.length ? '' : `<div class="row savebar"><button class="btn go" data-plan-save ${setupBusy || !planPick.size ? 'disabled' : ''}>${setupBusy === 'save' ? A('جارٍ الحفظ…', 'Saving…') : A(`احفظ المختار (${planPick.size})`, `Save selected (${planPick.size})`)}</button><span class="tiny muted">${A('الحفظ يكتب التعريف فقط — دون توثيق ودون تشغيل. ما هو خارج المشروع يُحفظ في ملفك الشخصي فقط.', 'Saving writes the definition only: no trust, nothing runs. Anything outside the project is saved to your personal file only.')}</span></div>`;
    const step2 = `<li class="rstep ${plan?.services.length ? 'now' : ''}"><h3>${A('٢. اختر الخدمات واحفظها', '2. Choose the services and save')}</h3>${tabs}
      ${view === 'agent' && plan?.summary ? `<p class="small plansum">${esc(plan.summary)}</p>` : ''}
      ${plan ? (plan.services.length ? plan.services.map((x) => planCard(withScan(x), savedIds)).join('') : `<p class="small">${esc(plan.nothingFound ?? A('لا توجد خدمات في الخطة.', 'No services in this plan.'))}</p>`) : `<p class="small muted">${A('حلّل المشروع أو اسأل الوكيل أولًا.', 'Analyze the project or ask the agent first.')}</p>`}
      ${unresolved}${replaceAsk}${save}</li>`;
    const step3 = `<li class="rstep"><h3>${A('٣. راجع ووثّق، ثم شغّل', '3. Review, trust, then start')}</h3><p class="tiny muted">${A('تظهر الخدمات المحفوظة بالأعلى في «تشغيل المشروع». تُوثَّق كل واحدة مرة واحدة بعد أن ترى أمرها بالضبط؛ بعدها «شغّل المشروع» يشغّلها كلها بالترتيب.', 'Saved services appear under Run the project. Each is trusted once, after you see its exact command; then Start project starts them all in order.')}</p></li>`;
    return `<section class="panel setupsec" id="setup-plan"><h2 style="font-size:18px">${A('اكتشف الخدمات وأضفها', 'Find and add services')}</h2><ol class="rsteps">${step1}${step2}${r.services.length ? '' : step3}</ol>${runtimePlan?.error ? `<p class="small warn">${esc(runtimePlan.error)}</p>` : ''}</section>`;
  }
  function coverageBlock(scan) {
    const c = scan.coverage ?? {};
    const obs = scan.observation ?? {};
    return `<details style="margin-top:6px" data-coverage><summary class="tiny">${A('نطاق الفحص وحدوده', 'What was scanned, and its limits')}</summary><ul class="tiny">
      <li>${A('تم فحصه:', 'Scanned:')} <span class="ltr">${esc((c.scanned ?? []).join(', '))}</span></li>
      ${(c.limits ?? []).map((x) => `<li>${A('لم يُفحص:', 'Not scanned:')} <span class="ltr">${esc(x.what)}</span> — ${esc(x.why)}</li>`).join('')}
      ${(c.skipped ?? []).map((x) => `<li>${A('لم يُقرأ:', 'Not read:')} <span class="ltr">${esc(x.path)}</span> — ${esc(x.why)}</li>`).join('')}
      <li>Docker: ${obs.docker?.available ? A(`يعمل (${obs.docker.running} حاوية)`, `available (${obs.docker.running} running)`) : esc(obs.docker?.reason ?? A('لم يُرصد', 'not observed'))}</li>
      <li>${A('المنافذ:', 'Ports:')} ${obs.ports?.available ? A('رُصدت', 'observed') : esc(obs.ports?.reason ?? A('لم تُرصد', 'not observed'))}</li></ul></details>`;
  }
  function reviewPanel(sv) {
    const rv = runtimeReview[sv.id];
    if (!rv) return '';
    if (rv.error) return `<p class="small warn" style="margin-top:8px">${esc(rv.error)}</p>`;
    const e = rv.effective;
    return `<div class="panel trustreview" style="margin-top:10px" data-review="${esc(sv.id)}" data-review-hash="${esc(rv.definitionHash ?? '')}"><b class="small">${A('ستوثّق هذا بالضبط:', 'You are trusting exactly this:')}</b>
      <dl class="svcdef"><dt>${A('الأمر', 'Command')}</dt><dd class="ltr mono">${esc(JSON.stringify(e.command))}</dd><dt>${A('المجلد الفعلي', 'Resolved folder')}</dt><dd class="ltr mono">${esc(e.folder ?? e.cwd)}</dd><dt>${A('محفوظ في', 'Saved in')}</dt><dd class="ltr mono">${esc(e.profile)}</dd><dt>${A('متغيرات البيئة (أسماء)', 'Environment (names)')}</dt><dd class="ltr mono">${e.env.length ? esc(e.env.join(', ')) : '—'}</dd><dt>${A('المنافذ', 'Ports')}</dt><dd class="ltr">${e.ports.length ? esc(e.ports.join(', ')) : '—'}</dd><dt>${A('جاهز عندما', 'Ready when')}</dt><dd class="small">${e.ready?.port ? A(`المنفذ ${e.ready.port} يرد`, `port ${e.ready.port} answers`) : e.ready?.log ? esc(e.ready.log) : A('بعد أن يبدأ', 'once started')}</dd><dt>${A('الإيقاف', 'Stop')}</dt><dd class="small ltr">${esc(e.stopSignal)} · ${e.stopTimeoutSeconds}s</dd><dt>${A('يعتمد على', 'Depends on')}</dt><dd class="ltr">${e.dependsOn.length ? esc(e.dependsOn.join(', ')) : '—'}</dd></dl>
      <p class="tiny" style="margin-top:6px"><b>${A('التوثيق مرتبط بهذه الملفات (أي تغيير فيها يلغيه):', 'The trust is bound to these files (any change ends it):')}</b></p><ul class="tiny ltr" data-covered>${rv.covered.length ? rv.covered.map((x) => `<li>${esc(x)}</li>`).join('') : `<li>${A('التعريف فقط', 'the definition only')}</li>`}</ul>
      ${rv.notCovered.length ? `<p class="tiny"><b>${A('غير مشمول:', 'Not covered:')}</b></p><ul class="tiny" data-not-covered>${rv.notCovered.map((x) => `<li><span class="ltr">${esc(x.what)}</span> — ${esc(x.why)}</li>`).join('')}</ul>` : ''}
      ${rv.shared?.shared ? `<div class="awarn" role="note"><b>${A('خدمة مشتركة', 'Shared infrastructure')}</b><ul class="tiny">${rv.shared.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${rv.blocking.length ? `<div class="errbar" role="alert"><b>${A('لا يمكن توثيقها حتى تُحَل هذه المشكلات:', 'It cannot be trusted until these are resolved:')}</b><ul class="tiny">${rv.blocking.map((x) => `<li>${esc(x.reason)}</li>`).join('')}</ul></div>`
        : readOnly ? '' : `<div class="row" style="margin-top:8px"><label class="small optin"><input type="checkbox" data-trust-input="${esc(sv.id)}" ${rtTicked.has(`trust:${sv.id}`) ? 'checked' : ''}> <b>${A('راجعت الأمر والملفات أعلاه، وأوثّق هذه الخدمة', 'I reviewed the command and files above, and I trust this service')}</b></label><button class="btn sm go" data-rt="trust" data-id="${esc(sv.id)}" data-needs-tick="${esc(sv.id)}" ${rtTicked.has(`trust:${sv.id}`) && !runtimeBusy[sv.id] ? '' : 'disabled'}>${A('وثّق هذه الخدمة', 'Trust this service')}</button></div>`}</div>`;
  }
  async function loadReview(id) {
    try { runtimeReview[id] = (await api(`/api/p/${pid}/runtime/${encodeURIComponent(id)}/review`)).review; } catch (e) { runtimeReview[id] = { error: e.message }; }
  }
  function sharedConfirm(sv) {
    const ask = sharedAsk[sv.id];
    if (!ask) return '';
    return `<div class="awarn" role="alert" style="margin-top:8px" data-shared-ask="${esc(sv.id)}"><b>${ask.action === 'restart' ? A('إعادة تشغيل خدمة مشتركة', 'Restart shared infrastructure') : A('إيقاف خدمة مشتركة', 'Stop shared infrastructure')}</b><ul class="tiny">${ask.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${ask.scope.length ? `<p class="tiny">${A('قد يؤثر على:', 'May affect:')} <span class="ltr">${esc(ask.scope.slice(0, 16).join(', '))}${ask.scope.length > 16 ? ', …' : ''}</span></p>` : ''}<div class="row"><label class="small optin"><input type="checkbox" data-shared-input="${esc(sv.id)}" ${rtTicked.has(`shared:${sv.id}`) ? 'checked' : ''}> <b>${A('أفهم أن مشاريع أخرى قد تتأثر', 'I understand other projects may be affected')}</b></label><button class="btn sm" data-rt-shared="${esc(ask.action)}" data-id="${esc(sv.id)}" data-needs-tick="${esc(sv.id)}" ${rtTicked.has(`shared:${sv.id}`) ? '' : 'disabled'}>${ask.action === 'restart' ? A('أعد التشغيل', 'Restart it') : A('أوقفها', 'Stop it')}</button><button class="btn sm ghost" data-rt-shared-cancel="${esc(sv.id)}">${A('إلغاء', 'Cancel')}</button></div></div>`;
  }
  // ---------- project setup: Stack, Run, Agents and the first-time guide (PF-0069) ----------
  let setupInfo = null; // { pid, record, pending, changes }
  let agentSetup = null; // { pid, data | error }
  let setupBusy = null; // 'scan' | 'start' | 'stop' | 'agents' | 'launch' | 'step'
  let setupMsg = null; // { tone, html } — html is a string (Core's own words) or a function evaluated in the current language (PF-0077)
  let setupLaunch = null; // launch command shown after writing the files
  async function loadSetup({ scanAgents = false } = {}) {
    const forPid = pid;
    const [setupRes, agentsRes] = await Promise.allSettled([api(`/api/p/${forPid}/setup`), api(`/api/p/${forPid}/agents/settings${scanAgents ? '?scan=1' : ''}`)]);
    setupInfo = setupRes.status === 'fulfilled' ? { pid: forPid, ...setupRes.value, changes: setupInfo?.pid === forPid ? setupInfo.changes : null } : { pid: forPid, error: setupRes.reason?.message };
    agentSetup = agentsRes.status === 'fulfilled' ? { pid: forPid, data: agentsRes.value } : { pid: forPid, error: agentsRes.reason?.message };
  }
  // Only the Agents section is redrawn, so the chat composer and focus stay as they are.
  async function refreshAgentSetup() {
    const forPid = pid;
    try { agentSetup = { pid: forPid, data: await api(`/api/p/${forPid}/agents/settings`) }; } catch { return; }
    const host = document.getElementById('setup-agents');
    if (host && forPid === pid && route().v === 'settings') host.outerHTML = agentsSection();
  }
  async function setupPost(pathname, body) {
    return post(`/api/p/${pid}/${pathname}`, JSON.stringify(body ?? {}), { 'Content-Type': 'application/json' });
  }
  async function setupDo(kind, fn, { scanAgents = false } = {}) {
    if (readOnly || setupBusy) return;
    setupBusy = kind; setupMsg = null; render();
    try { await fn(); } catch (e) { setupMsg = { tone: 'fail', html: esc(e.message) }; }
    setupBusy = null;
    await Promise.all([loadRuntime(), loadSetup({ scanAgents }), loadPlan()]);
    render();
  }
  function scanStack() {
    return setupDo('scan', async () => {
      const result = await setupPost('setup/scan');
      setupInfo = { ...(setupInfo ?? {}), pid, record: result.record, changes: result.changes };
    });
  }
  function markStep(step) {
    return setupDo('step', () => setupPost('setup/step', { step }));
  }
  function runProject(action) {
    return setupDo(action, async () => {
      const r = await setupPost(`runtime/${action}-all`);
      if (action === 'stop') {
        const left = (r.results ?? []).filter((x) => x.left === 'shared');
        const stopped = (r.results ?? []).filter((x) => !x.left);
        setupMsg = { tone: 'done', html: () => [stopped.length ? esc(A('توقفت الخدمات التي شغّلها YallaFlow.', 'The services YallaFlow started are stopped.')) : esc(A('لا توجد خدمة غير مشتركة شغّلها YallaFlow تعمل الآن.', 'No non-shared service started by YallaFlow is running.')), ...left.map((x) => esc(A(`${x.id} بقيت تعمل لأنها مشتركة. أوقفها وحدها من بطاقتها بتأكيد.`, `${x.id} was left running because it is shared. Stop it on its own from its card, with a confirmation.`)))].join('<br>') };
        return;
      }
      const lines = () => [
        ...r.started.map((x) => x.state === 'running-outside' ? A(`${x.id}: يعمل بالفعل من خارج YallaFlow، لذلك لم يُشغَّل مرة أخرى ولن يُوقَف من هنا أبدًا. افتحه من الروابط.`, `${x.id}: already running outside YallaFlow, so it was not started again and is never stopped from here. Open it from its links.`) : A(`${x.id}: ${x.already ? 'كان يعمل مسبقًا' : 'بدأ التشغيل'}`, `${x.id}: ${x.already ? 'already running' : 'started'}`)),
        ...r.skipped.map((x) => A(`${x.id}: لم يُشغَّل — ${x.reason}. راجعه ووثّقه بالأسفل.`, `${x.id}: not started — ${x.reason}. Review and trust it below.`)),
        ...(r.failed ? [A(`${r.failed.id} فشل، فلم تُشغَّل البقية: ${r.failed.message}`, `${r.failed.id} failed, so the rest were not started: ${r.failed.message}`)] : [])
      ];
      setupMsg = { tone: r.failed ? 'fail' : r.skipped.length ? 'wait' : 'done', html: () => lines().length ? lines().map(esc).join('<br>') : esc(A('لا توجد خدمات معرّفة بعد.', 'No services are defined yet.')) };
    });
  }
  function saveAgents(form) {
    const agents = form.querySelector('[name="agents"]').checked;
    const claude = agents && Boolean(form.querySelector('[name="claude"]')?.checked);
    return setupDo('agents', async () => {
      await setupPost('agents/settings', { agents, claude });
      if (agents) savePrefs({ preferredAgent: claude ? 'claude' : 'codex' });
      if (setupPending(setupInfo?.record)) await setupPost('setup/step', { step: 'agents' });
      agentsOn = agentsOn || agents;
      toast(esc(A('حُفظ اختيار الوكلاء لهذا المشروع.', 'The agent choice is saved for this project.')));
    });
  }
  function writeLaunch() {
    return setupDo('launch', async () => { setupLaunch = (await setupPost('agents/launch-files')).command; });
  }
  const setupPending = (record) => !record || (!record.steps?.skipped && !['stack', 'services', 'agents'].every((k) => record.steps?.[k]));
  const when = (iso) => (iso ? new Date(iso).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
  function setupGuide() {
    const rec = setupInfo?.record;
    if (readOnly || !setupInfo || setupInfo.pid !== pid || !setupPending(rec)) return '';
    // PF-0123: agents first (the stack and services steps can ask the agent), services optional.
    const steps = [
      { k: 'agents', t: A('جهّز الوكيل', 'Set up the agent'), d: A('من «الوكلاء» بالأسفل: التثبيت وتسجيل الدخول والاختيار لهذا المشروع.', 'Under Agents below: install, sign in, and choose for this project.') },
      { k: 'stack', t: A('افحص الـ stack', 'Scan the stack'), d: A('يقرأ ملفات المشروع فقط، ولا يشغّل شيئًا.', 'Reads the repository files only; runs nothing.') },
      { k: 'services', t: A('اختر الخدمات (اختياري)', 'Choose services (optional)'), d: A('إن أردت تشغيل التطبيق من هنا: افتح تبويب «التشغيل»، والوكيل يقترح الخدمات وأنت توافق.', 'If you want to run the app from here: open the Run tab; the agent proposes the services and you approve.') }
    ];
    const current = steps.find((x) => !rec?.steps?.[x.k])?.k;
    return `<section class="panel setupguide" aria-label="${A('إعداد المشروع', 'Project setup')}"><div class="row"><h2 style="font-size:18px" class="grow">${A('إعداد المشروع لأول مرة', 'First-time project setup')}</h2><button class="btn sm ghost" data-setup-step="skip" ${setupBusy ? 'disabled' : ''}>${A('تخطّى', 'Skip')}</button></div>
      <ol class="sgsteps">${steps.map((x, i) => `<li class="${rec?.steps?.[x.k] ? 'done' : x.k === current ? 'now' : ''}"><b>${i + 1}. ${x.t}</b><span class="tiny muted">${x.d}</span>${x.k === current ? (x.k === 'stack' ? `<button class="btn sm go" data-setup-scan ${setupBusy ? 'disabled' : ''}>${setupBusy === 'scan' ? A('جارٍ الفحص…', 'Scanning…') : A('افحص الآن', 'Scan now')}</button>` : x.k === 'agents' ? `<button class="btn sm go" data-scroll-to="setup-agents">${A('اذهب إلى الوكلاء', 'Go to Agents')}</button>` : x.k === 'services' ? `<button class="btn sm go" data-setup-step="services" ${setupBusy ? 'disabled' : ''}>${runtime?.pid === pid && runtime.data?.services?.length ? A('انتهيت من اختيار الخدمات', 'Done choosing services') : A('لا أحتاج خدمات الآن', 'No services for now')}</button>` : '') : ''}</li>`).join('')}</ol></section>`;
  }
  // Core writes these notes in English; the console shows the known ones in its language.
  const SUGGESTION_NOTE = {
    'A package script can run any command; review what it does before trusting it.': { ar: 'سكريبت الـ package قد يشغّل أي أمر؛ راجع ما يفعله قبل أن توثّقه.' },
    'Stopping sends Ctrl-C to `docker compose up`, which stops these containers; containers YallaFlow did not start are never touched.': { ar: 'الإيقاف يرسل Ctrl-C إلى docker compose up فيوقف هذه الحاويات؛ الحاويات التي لم يشغّلها YallaFlow لا تُمَس.' }
  };
  const suggestionNote = (note) => (lang === 'ar' && SUGGESTION_NOTE[note]?.ar) || note;
  // The stack at a glance: one chip per component, the repository root first (nested
  // manifests such as vendored themes stay in the full table).
  function stackSummary(stack) {
    const order = { framework: 0, runtime: 1, language: 2, ecosystem: 3, ci: 4 };
    const byName = new Map();
    for (const x of stack) {
      if (x.kind === 'lockfile' || !x.component) continue;
      const depth = x.path ? x.path.split('/').length : 99;
      const prev = byName.get(x.component);
      const better = !prev || depth < prev.depth || (depth === prev.depth && !prev.declared && x.declared);
      if (better) byName.set(x.component, { component: x.component, declared: x.declared, kind: x.kind, depth, count: (prev?.count ?? 0) + 1 });
      else prev.count += 1;
    }
    return [...byName.values()].sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9) || a.depth - b.depth);
  }
  function stackSection() {
    const rec = setupInfo?.pid === pid ? setupInfo.record : null;
    const ch = setupInfo?.pid === pid ? setupInfo.changes : null;
    const rows = (rec?.stack ?? []).map((x) => `<tr><td>${esc(x.component)}</td><td class="ltr">${esc(x.declared ?? '—')}</td><td>${esc(x.kind ?? '')}</td><td>${esc(x.basis ?? '')}</td><td class="ltr mono tiny">${esc(x.path ?? '')}</td></tr>`).join('');
    const change = (list, sign) => list.map((x) => `<li><span class="ltr">${sign} ${esc(x.component)}${x.declared ? ` ${esc(x.declared)}` : ''}</span> <span class="tiny muted ltr">${esc(x.path ?? '')}</span></li>`).join('');
    const changes = ch ? (ch.any ? `<div class="awarn" role="status"><b>${A('تغيّر منذ آخر فحص:', 'Changed since the last scan:')}</b><ul class="tiny">${change(ch.added, '+')}${change(ch.removed, '−')}${ch.changed.map((x) => `<li class="ltr">~ ${esc(x.component)} ${esc(x.from ?? '—')} → ${esc(x.to ?? '—')}</li>`).join('')}</ul></div>` : `<p class="tiny muted">${A('لا تغيير منذ آخر فحص.', 'Nothing changed since the last scan.')}</p>`) : '';
    return `<section class="panel setupsec" id="setup-stack"><div class="row"><h2 style="font-size:18px" class="grow">${A('الـ Stack', 'Stack')}</h2><span class="tiny muted">${rec?.scannedAt ? A(`آخر فحص: ${when(rec.scannedAt)}`, `Last scanned: ${when(rec.scannedAt)}`) : A('لم يُفحص بعد.', 'Not scanned yet.')}</span>${readOnly ? '' : `<button class="btn sm" data-setup-scan ${setupBusy ? 'disabled' : ''}>${setupBusy === 'scan' ? A('جارٍ الفحص…', 'Scanning…') : rec ? A('افحص مرة أخرى', 'Rescan') : A('افحص', 'Scan')}</button>`}</div>
      <p class="tiny muted">${A('من ملفات المشروع: «مكتوب في ملف» يعني أن ملفًا يذكر ذلك، وليس إثباتًا أنه مستخدم. ملفات .env لا تُقرأ أبدًا.', '"Declared" means a file says so, not proof it is used. .env files are never read.')}</p>
      ${changes}${rows ? `<div class="row stacksum" style="margin-top:8px">${stackSummary(rec.stack).map((x) => `<span class="chip"><b>${esc(x.component)}</b>${x.declared ? ` <span class="ltr mono tiny">${esc(x.declared)}</span>` : ''}</span>`).join('')}</div>
      <details style="margin-top:8px"><summary class="small">${A(`كل ما عُثر عليه (${rec.stack.length}) — مع الملفات`, `Everything found (${rec.stack.length}) — with files`)}</summary><div class="tablewrap"><table><thead><tr><th>${A('المكوّن', 'Component')}</th><th>${A('الإصدار', 'Declared')}</th><th>${A('النوع', 'Kind')}</th><th>${A('الأساس', 'Basis')}</th><th>${A('الدليل', 'Evidence')}</th></tr></thead><tbody>${rows}</tbody></table></div></details>` : ''}</section>`;
  }
  function openLinks(sv) {
    // PF-0072: the service's own app links (loopback or *.localhost, validated by Core), when it runs.
    if ((sv.state === 'running' || sv.runningOutside?.length) && sv.links?.length) return sv.links.filter((l) => /^https?:\/\/(127\.0\.0\.1|localhost|([a-z0-9-]+\.)+localhost)(:\d+)?(\/|$)/.test(l.url)).slice(0, 16).map((l) => `<a class="btn sm go" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" data-open-app>${esc(l.label)} ↗</a>`).join(' ');
    if (sv.state !== 'running') return '';
    const path = typeof sv.open === 'string' && /^\/(?!\/)/.test(sv.open) ? sv.open : '/';
    return sv.ports.map((p) => `<a class="btn sm go" href="${esc(`http://127.0.0.1:${p.port}${path}`)}" target="_blank" rel="noopener noreferrer" data-open-app>${A(`افتح :${p.port}`, `Open :${p.port}`)} ↗</a>`).join(' ');
  }
  // PF-0073: the run control is the page's head once services exist: one state, Start/Stop
  // project, the apps to open, and (from viewRun) the service rows beneath.
  // PF-0140: up, but not started by YallaFlow (a Compose stack someone else started).
  function runsOutside(sv) { return Boolean(sv.runningOutside?.length) && !['running', 'starting'].includes(sv.state); }
  function runSection(r, rows = '', { opens: showOpens = true, approving = false } = {}) {
    const all = r.services;
    const trusted = all.filter((sv) => sv.trust?.trusted);
    const live = all.filter((sv) => ['running', 'starting'].includes(sv.state) || sv.runningOutside?.length);
    const up = all.filter((sv) => sv.state === 'running' || sv.runningOutside?.length);
    const failed = all.filter((sv) => sv.state === 'failed');
    const untrusted = all.length - trusted.length;
    // PF-0140: what Start project would really start. A service already up outside YallaFlow is
    // never started again, so with nothing else to start the button is off and the hint says why.
    const outside = all.filter(runsOutside);
    const startable = trusted.filter((sv) => !['running', 'starting'].includes(sv.state) && !runsOutside(sv) && !sv.unsupported);
    const nothingToStart = outside.length > 0 && trusted.length > 0 && !startable.length;
    const state = failed.length ? { tone: 'fail', t: A(`${failed.length} خدمة فشلت`, `${failed.length} service(s) failed`) }
      : all.length && up.length === all.length ? { tone: 'done', t: outside.length === all.length ? A('التطبيق يعمل من خارج YallaFlow', 'The app is running outside YallaFlow') : A('المشروع يعمل', 'The project is running') }
      : live.length ? { tone: 'active', t: A(`يعمل جزئيًا — ${up.length} من ${all.length}`, `Partly running — ${up.length} of ${all.length}`) }
      : !trusted.length ? { tone: 'wait', t: A('ليس جاهزًا للتشغيل بعد', 'Not ready to start yet') }
      : { tone: 'todo', t: A('المشروع متوقف', 'The project is stopped') };
    const hint = approving ? (outside.length === all.length ? A('التطبيق يعمل بالفعل من خارج YallaFlow. الموافقة في البطاقة بالأعلى تسجّل الأوامر فقط، ولن تشغّل شيئًا.', 'The app already runs outside YallaFlow. Approving in the card above only records the commands; it starts nothing.') : A('وافق على الخدمات من البطاقة بالأعلى ليبدأ التشغيل.', 'Approve the services in the card above to start.'))
      : nothingToStart ? A('التطبيق يعمل بالفعل من خارج YallaFlow، فلا يوجد ما يحتاج إلى التشغيل من هنا: افتحه من «افتح بسرعة». لا يوقف YallaFlow ولا يعيد تشغيل أي شيء لم يشغّله؛ إن أردت أن يديره، أوقفه من الخارج أولًا.', 'The app already runs outside YallaFlow, so there is nothing to start here: open it from "Open quickly". YallaFlow never stops or restarts what it did not start; to let it manage the app, stop it outside first.')
      : untrusted ? A(`${untrusted} من ${all.length} خدمة تحتاج مراجعتك وتوثيقك قبل أن تعمل. اضغط «راجع ووثّق» على كل واحدة بالأسفل.`, `${untrusted} of ${all.length} service(s) need your review and trust before they can start. Press Review and trust on each one below.`)
      : A('«شغّل المشروع» يشغّل الخدمات بترتيب الاعتماد وينتظر حتى تجهز كل واحدة. «أوقف» يوقف فقط ما شغّله YallaFlow، ولا يوقف الخدمات المشتركة أبدًا.', 'Start project starts the services in dependency order, waiting for each to be ready. Stop stops only what YallaFlow started, and never shared services.');
    const opens = up.map((sv) => openLinks(sv)).filter(Boolean);
    const msg = setupMsg ? `<p class="small runmsg ${setupMsg.tone === 'fail' ? 'warn' : ''}" role="status">${typeof setupMsg.html === 'function' ? setupMsg.html() : setupMsg.html}</p>` : '';
    const progress = all.length ? `<div class="trustbar" title="${esc(A('الموثوق', 'Trusted'))}"><i style="width:${Math.round((trusted.length / all.length) * 100)}%"></i></div><span class="tiny muted">${A(`${trusted.length}/${all.length} موثوق · ${up.length} يعمل`, `${trusted.length}/${all.length} trusted · ${up.length} running`)}</span>` : '';
    // PF-0144: the project control follows the state: only the action that makes sense now is
    // offered, and it is the highlighted one. Stopped: Start. Everything up: Stop. Partly up:
    // "Start the rest" with Stop beside it. Nothing to start or stop: Start, off, with the reason.
    const canStart = trusted.length > 0 && startable.length > 0;
    const canStop = live.some((sv) => !runsOutside(sv));
    const off = setupBusy ? 'disabled' : '';
    const startBtn = (label) => `<button class="btn go big" data-rt-all="start" ${setupBusy || !canStart ? 'disabled' : ''} ${nothingToStart ? `title="${esc(A('يعمل بالفعل من خارج YallaFlow', 'Already running outside YallaFlow'))}"` : ''}>${setupBusy === 'start' ? A('جارٍ التشغيل…', 'Starting…') : label}</button>`;
    const stopBtn = (cls) => `<button class="btn ${cls} big" data-rt-all="stop" ${off}>${setupBusy === 'stop' ? A('جارٍ الإيقاف…', 'Stopping…') : A('■ أوقف المشروع', '■ Stop project')}</button>`;
    const runBtns = setupBusy === 'start' ? startBtn('')
      : setupBusy === 'stop' ? stopBtn('stop')
      : canStart && canStop ? `${startBtn(A('▶ شغّل الباقي', '▶ Start the rest'))}${stopBtn('')}`
      : canStop ? stopBtn('stop')
      : startBtn(A('▶ شغّل المشروع', '▶ Start project'));
    return `<section class="panel runpanel ${state.tone}" id="setup-run">
      <div class="runhead"><div class="runstate"><span class="sdot big ${state.tone}" aria-hidden="true"></span><div><h2>${state.t}</h2><div class="row runprog">${progress}</div></div></div>
      ${readOnly || !runtimeCaps(r).lifecycle ? '' : `<div class="runbtns">${runBtns}</div>`}</div>
      <p class="tiny ${untrusted ? '' : 'muted'}">${hint}</p>${msg}
      ${showOpens && opens.length ? `<div class="runopen"><span class="tiny muted">${A('افتح:', 'Open:')}</span> ${opens.join(' ')}</div>` : ''}
      ${rows}</section>`;
  }
  // ---------- agent setup on this machine (PF-0123): install, sign in, test — each approved ----------
  let machineInfo = null; // { data | error }
  const machineUi = { open: null, ack: false, busy: null, verifyError: null };
  let machineTimer = null;
  async function loadMachine() {
    if (readOnly) return;
    try { machineInfo = { data: await api('/api/machine') }; } catch (e) { machineInfo = { error: e.message }; }
    syncMachinePolling();
  }
  function syncMachinePolling() {
    const running = ['running', 'cancelling'].includes(machineInfo?.data?.job?.state);
    if (running && !machineTimer) machineTimer = setInterval(pollMachineJob, 1000);
    if (!running && machineTimer) { clearInterval(machineTimer); machineTimer = null; }
  }
  async function pollMachineJob() {
    try {
      const { job } = await api('/api/machine/job');
      if (machineInfo?.data) machineInfo.data.job = job;
      if (!['running', 'cancelling'].includes(job?.state)) {
        clearInterval(machineTimer); machineTimer = null;
        await loadMachine(); await loadReadiness();
        if (job?.state === 'done') toast(esc(job.kind === 'install' ? A('تم تثبيت Codex ✓', 'Codex installed ✓') : A('سجّلت الدخول باشتراكك ✓', 'Signed in with your subscription ✓')));
        else if (job?.state === 'failed') toast(esc(A('لم تكتمل الخطوة — راجع المخرجات', 'That step did not finish — see the output')));
      }
      render();
    } catch { /* the next poll retries */ }
  }
  async function machinePost(action, body) {
    machineUi.busy = action; machineUi.verifyError = null; render();
    try {
      const result = await post(`/api/machine/${action}`, JSON.stringify(body ?? {}), { 'Content-Type': 'application/json' });
      if (result.job && machineInfo?.data) machineInfo.data.job = result.job;
      if (result.verified) {
        await loadMachine(); await loadReadiness();
        toast(esc(result.verified.ok ? A('ردّ Codex وهو متصل باشتراكك ✓', 'Codex answered on your subscription ✓') : A('لم يتم الاتصال — اعرض السبب', 'The connection test failed — see why')));
      }
      machineUi.open = null; machineUi.ack = false;
      syncMachinePolling();
    } catch (e) {
      if (e.data?.status && machineInfo) machineInfo.data = e.data.status;
      machineUi.verifyError = why(e);
    } finally { machineUi.busy = null; render(); }
  }
  function agentSetupCard() {
    if (readOnly) return '';
    if (!machineInfo) return `<div class="tw:mb-3 tw:rounded-card tw:bg-bg-2 tw:px-4 tw:py-3"><p class="small muted">${A('جارٍ فحص الجهاز…', 'Checking this machine…')}</p></div>`;
    if (machineInfo.error) return `<p class="small warn">${esc(machineInfo.error)}</p>`;
    const m = machineInfo.data;
    const c = m.codex;
    const job = m.job;
    const running = job?.state === 'running';
    if (job?.state === 'cancelling') return `<div class="tw:mb-4" data-agent-setup><p class="small muted">${A('جارٍ إلغاء الخطوة الحالية…', 'Cancelling the current step…')}</p></div>`;
    const row = (ok, label, detail) => `<li class="tw:flex tw:items-baseline tw:gap-2 tw:py-1"><span class="${ok === true ? 'tw:text-palm' : ok === false ? 'tw:text-clay' : 'tw:text-muted'}" aria-hidden="true">${ok === true ? '✓' : ok === false ? '✕' : '○'}</span><span class="tw:font-medium">${label}</span><span class="tiny muted grow">${detail}</span></li>`;
    const login = c.login;
    const loginText = !c.cli ? '—' : login.method === 'chatgpt' ? A('باشتراك ChatGPT', 'ChatGPT subscription') : login.method === 'api-key' ? A('بمفتاح API — غير مدعوم؛ سجّل الدخول باشتراك ChatGPT', 'with an API key — not supported; sign in with ChatGPT') : A('غير مسجّل الدخول', 'not signed in');
    const v = c.verified;
    const verifyText = v ? (v.ok ? `${A('رد', 'answered')} · ${esc(v.auth?.label ?? 'ChatGPT')} · ${ago(v.at)}` : esc(v.message ?? v.code)) : A('لم يُختبر بعد', 'not tested yet');
    const plan = c.install;
    // One next step at a time, in order: install → sign in → test.
    let next = '';
    if (running && job.kind === 'install') {
      next = `<div class="tw:mt-3"><p class="small">⏳ ${A('جارٍ التثبيت…', 'Installing…')}</p><pre class="cli tw:mt-2" dir="ltr">${esc(job.tail.split('\n').slice(-8).join('\n'))}</pre><button type="button" class="btn sm ghost tw:mt-2" data-machine="job/cancel">${A('إلغاء', 'Cancel')}</button></div>`;
    } else if (running && job.kind === 'login') {
      next = `<div class="tw:mt-3 tw:rounded-field tw:bg-dusk-soft tw:px-4 tw:py-3"><p class="small"><b>${A('أكمل تسجيل الدخول في المتصفح:', 'Finish signing in in your browser:')}</b></p>${job.url ? `<p class="tw:mt-2"><a class="btn sm go" href="${esc(job.url)}" target="_blank" rel="noopener noreferrer">${A('افتح صفحة تسجيل الدخول', 'Open the sign-in page')} ↗</a></p>` : `<p class="small muted tw:mt-1">${A('جارٍ تجهيز الرابط…', 'Getting the link…')}</p>`}${job.code ? `<p class="small tw:mt-2">${A('ثم اكتب هذا الرمز:', 'Then enter this code:')} <b class="ltr tw:text-lg">${esc(job.code)}</b> <button type="button" class="btn sm ghost" data-copy="${esc(job.code)}" data-copy-what="text">${A('انسخ', 'Copy')}</button></p>` : ''}<p class="tiny muted tw:mt-2">${A('هذا تسجيل الدخول الخاص بـ Codex نفسه. لا يرى YallaFlow كلمة المرور ولا أي رمز.', 'This is Codex’s own sign-in. YallaFlow never sees your password or any token.')}</p><button type="button" class="btn sm ghost tw:mt-1" data-machine="job/cancel">${A('إلغاء', 'Cancel')}</button></div>`;
    } else if (plan) {
      next = machineUi.open === 'install'
        ? `<div class="tw:mt-3 tw:rounded-field tw:border tw:border-line tw:px-4 tw:py-3"><p class="small"><b>${A('سيشغّل YallaFlow هذا الأمر في حسابك:', 'YallaFlow will run this command in your account:')}</b></p><div class="row tw:mt-2"><code class="cli grow" dir="ltr">${esc(plan.command)}</code><button type="button" class="btn sm ghost" data-copy="${esc(plan.command)}">${A('انسخ', 'Copy')}</button></div>
          ${plan.problem
            ? `<p class="small tw:mt-2 tw:text-amber" data-npm-prefix-problem dir="ltr">${esc(plan.problem)}</p><p class="tiny muted tw:mt-1">${A('لا يثبّت YallaFlow في مجلد مثل هذا. شغّل الأمر بنفسك في نافذة أوامر جديدة، ثم اضغط «افحص الجهاز مرة أخرى».', 'YallaFlow does not install into a folder like this. Run the command yourself in a new terminal, then press Rescan this machine.')}</p>`
            : plan.writable
            ? `<p class="tiny muted tw:mt-2">${A('بدون sudo — يثبّت npm في مجلد يمكنك الكتابة فيه:', 'No sudo — npm installs into a folder you can write:')} <span class="ltr">${esc(plan.prefix)}</span></p><label class="small tw:mt-2 tw:flex tw:items-center tw:gap-2"><input type="checkbox" data-machine-ack ${machineUi.ack ? 'checked' : ''}> ${A('راجعت الأمر', 'I reviewed this command')}</label><div class="row tw:mt-3"><button type="button" class="btn sm go" data-machine="codex/install" data-plan="${esc(plan.planHash)}" ${machineUi.ack && !machineUi.busy ? '' : 'disabled'}>${A('ثبّت', 'Install')}</button><button type="button" class="btn sm ghost" data-machine-close>${A('إلغاء', 'Cancel')}</button></div>`
            : `<p class="small tw:mt-2 tw:text-amber">${A('يثبّت npm في مجلد لا يستطيع هذا المستخدم الكتابة فيه، وYallaFlow لا يستخدم sudo أبدًا:', 'npm installs into a folder this user cannot write, and YallaFlow never uses sudo:')} <span class="ltr">${esc(plan.prefix ?? '')}</span></p><p class="tiny muted tw:mt-1">${A('شغّل الأمر بنفسك باستخدام Node مثبّت لمستخدمك (مثل nvm)، أو حدّد npm prefix داخل مجلدك الرئيسي، ثم اضغط «افحص الجهاز مرة أخرى».', 'Run the command yourself with a Node.js installed for your user (for example nvm), or set an npm prefix in your home folder, then press Rescan this machine.')}</p>`}</div>`
        : `<button type="button" class="btn sm go tw:mt-3" data-machine-open="install">${A('ثبّت Codex', 'Install Codex')}</button>`;
    } else if (c.cli && login.method !== 'chatgpt') {
      next = machineUi.open === 'login'
        ? `<div class="tw:mt-3 tw:rounded-field tw:border tw:border-line tw:px-4 tw:py-3"><p class="small">${A('سنبدأ تسجيل الدخول الخاص بـ Codex نفسه: سيظهر لك رابط رسمي ورمز تكتبه في المتصفح. اشتراكك فقط — بدون مفاتيح API، ولا يرى YallaFlow أي بيانات دخول.', 'This starts Codex’s own sign-in: you get an official link and a code to enter in your browser. Your subscription only — no API keys, and YallaFlow never sees credentials.')}</p><div class="row tw:mt-3"><button type="button" class="btn sm go" data-machine="codex/login" ${machineUi.busy ? 'disabled' : ''}>${A('ابدأ تسجيل الدخول', 'Start sign-in')}</button><button type="button" class="btn sm ghost" data-machine-close>${A('إلغاء', 'Cancel')}</button></div></div>`
        : `<button type="button" class="btn sm go tw:mt-3" data-machine-open="login">${A('سجّل الدخول باشتراك ChatGPT', 'Sign in with ChatGPT')}</button>`;
    } else if (c.installed) {
      next = `<button type="button" class="btn sm ${v?.ok ? 'ghost' : 'go'} tw:mt-3" data-machine="codex/verify" ${machineUi.busy ? 'disabled' : ''}>${machineUi.busy === 'codex/verify' ? A('جارٍ الاختبار…', 'Testing…') : v?.ok ? A('جرّب مرة أخرى', 'Test again') : A('جرّب الاتصال', 'Test the connection')}</button>`;
    }
    // PF-0172: what the last install really did, instead of a silent "not installed".
    if (!running && job?.kind === 'install' && ['failed', 'cancelled'].includes(job.state)) next = `<div class="tw:mt-3" data-install-failed><p class="small tw:text-clay" role="alert">${job.state === 'cancelled' ? A('أُلغي التثبيت.', 'The install was cancelled.') : A('لم يكتمل التثبيت. آخر المخرجات:', 'The install did not finish. Its last output:')}</p>${job.tail ? `<pre class="cli tw:mt-2" dir="ltr">${esc(job.tail.split('\n').slice(-8).join('\n'))}</pre>` : ''}</div>${next}`;
    if (c.afterInstall) next = `<p class="small tw:mt-3 tw:text-amber" role="status" data-after-install>${A('انتهى التثبيت، لكن Codex ما زال غير ظاهر للكونسول. وضعه npm في:', 'The install finished, but this console still cannot find Codex. npm put it in:')} <span class="ltr">${esc(c.afterInstall.prefix ?? '')}</span>. ${A('هذا المجلد ليس ضمن PATH. افتح نافذة أوامر جديدة وشغّل الكونسول منها، ثم اضغط «افحص الجهاز مرة أخرى».', 'That folder is not on PATH. Open a new terminal, start the console from it, then press Rescan this machine.')}</p>${next}`;
    const claude = m.claude;
    const state = c.ready && v?.ok ? ['done', A('جاهز ومُختبَر', 'Ready · tested')] : c.ready ? ['active', A('جاهز', 'Ready')] : ['wait', A('يحتاج إعدادًا', 'Needs setup')];
    return `<div class="tw:mb-4" data-agent-setup>
      <h3 class="tw:text-base tw:font-semibold">${A('على هذا الجهاز', 'On this machine')}</h3>
      ${m.supportedPlatform ? '' : `<p class="small tw:text-amber" data-platform-note>${A(`إعداد الوكلاء مدعوم على Linux وmacOS. على ${osName(m.platform)} لم يتم التحقق منه بعد: قد تعمل الخطوات، لكن YallaFlow لا يؤكد ذلك على هذا النظام.`, `Agent setup is supported on Linux and macOS. On ${osName(m.platform)} it is not verified yet: the steps may work, but YallaFlow does not confirm them on this system.`)}</p>`}
      <div class="tw:mt-2 tw:grid tw:gap-3 tw:md:grid-cols-2">
        <section class="tw:rounded-card tw:border tw:border-line tw:bg-card tw:px-4 tw:py-3" aria-label="Codex"><div class="row"><b class="grow">Codex</b><span class="chip ${state[0]}"><i></i>${state[1]}</span></div>
          <ul class="tw:mt-2 tw:list-none tw:p-0">${row(Boolean(c.cli), A('البرنامج', 'Codex CLI'), c.cli ? `<span class="ltr">codex ${esc(c.cli.version ?? '')}</span>` : A('غير مثبّت', 'not installed'))}${row(Boolean(c.adapter) && !c.problems.some((x) => /not supported/.test(x)), A('الوصلة', 'Adapter'), c.adapter ? `<span class="ltr">codex-acp ${esc(c.adapter.version ?? '')}</span>` : A('غير مثبّتة', 'not installed'))}${row(!c.cli ? null : login.method === 'chatgpt', A('تسجيل الدخول', 'Sign-in'), loginText)}${row(v ? v.ok : null, A('الاتصال', 'Connection'), verifyText)}</ul>
          ${c.tested ? `<p class="tiny muted tw:mt-2">${A('مُختبَر مع', 'Tested with')} <span class="ltr">codex ${esc(c.tested.cli)} · codex-acp ${esc(c.tested.adapter)}</span>${c.installed && !c.matchesTested ? ` — ${A('النسخ المثبّتة مختلفة؛ قد تعمل، لكن هذه هي التي اختُبرت.', 'the installed versions differ; they may work, but these are the tested ones.')}` : ''}</p>` : ''}
          ${next}${machineUi.verifyError ? `<p class="small tw:mt-2 tw:text-clay" role="alert" dir="auto">${esc(machineUi.verifyError)}</p>` : ''}</section>
        ${claudeMachineCard(m, row)}
      </div>
      <p class="tiny muted tw:mt-2">${A('اشتراكك فقط، بدون مفاتيح API. أي تثبيت أو تسجيل دخول ينتظر موافقتك، وبدون sudo.', 'Your subscription only, never API keys. Every install or sign-in waits for your approval and never uses sudo.')}</p></div>`;
  }
  // PF-0160: Claude Code on this machine, its three states kept apart: the program, the
  // sign-in, and the console's connection (which only a session the developer starts can show).
  // It is experimental everywhere, and said to be not verified where YallaFlow has not run it.
  const osName = (platform) => ({ win32: 'Windows', darwin: 'macOS', linux: 'Linux' }[platform] ?? platform);
  function claudeMachineCard(m, row) {
    const claude = m.claude;
    const r = m.readiness?.agents?.claude ?? { support: m.supportedPlatform ? 'supported' : 'not-verified', installed: Boolean(claude.installed), authenticated: claude.auth ? Boolean(claude.auth.loggedIn && claude.auth.method === 'claude.ai') : null, connection: claude.connectionIncluded ? 'session-only' : 'unavailable', next: null };
    const unverified = r.support === 'not-verified';
    const chip = `<span class="chip wait" data-claude-chip>${unverified ? A(`تجريبي · لم يتم التحقق منه على ${osName(m.platform)}`, `Experimental · not verified on ${osName(m.platform)}`) : A('تجريبي', 'Experimental')}</span>`;
    const signIn = !r.installed ? '—' : r.authenticated === true ? `<span class="ltr">${esc(claude.auth?.method ?? '')}${claude.auth?.plan ? ` (${esc(claude.auth.plan)})` : ''}</span>` : r.authProblem === 'not-subscription' ? A('ليس باشتراك Claude — جلسات مفاتيح API غير مدعومة', 'not a Claude subscription — API-key sessions are not supported') : r.authenticated === false ? A('غير مسجّل الدخول', 'not signed in') : A('لم يُفحص', 'not checked');
    const connection = r.connection === 'unavailable' ? A('غير متاح في هذه النسخة', 'not available in this release') : A('يُفحص عند بدء جلسة فقط — لا يمكن اختباره مسبقًا', 'checked only when you start a session — it cannot be tested ahead');
    const next = r.next === 'install-manually' ? `<p class="small tw:mt-2">${A('ثبّت Claude Code بنفسك من صفحته الرسمية، ثم افتح نافذة أوامر جديدة:', 'Install Claude Code yourself from its official page, then open a new terminal:')} <a class="ltr" href="https://claude.com/claude-code" target="_blank" rel="noopener noreferrer">claude.com/claude-code</a></p>`
      : r.next === 'sign-in-manually' ? `<p class="small tw:mt-2">${A('سجّل الدخول باشتراكك في Claude: شغّل', 'Sign in with your Claude subscription: run')} <code class="ltr">claude</code> ${A('في نافذة الأوامر واتبع التعليمات.', 'in a terminal and follow its prompts.')}</p>` : '';
    return `<section class="tw:rounded-card tw:border tw:border-line tw:bg-card tw:px-4 tw:py-3" aria-label="Claude Code" data-claude-card><div class="row"><b class="grow">Claude Code</b>${chip}</div>
          <ul class="tw:mt-2 tw:list-none tw:p-0">${row(r.installed ? true : null, A('البرنامج', 'Claude Code CLI'), r.installed ? `<span class="ltr">claude ${esc(claude.version ?? '')}</span>` : A('غير مثبّت', 'not installed'))}${row(!r.installed ? null : r.authenticated, A('تسجيل الدخول', 'Sign-in'), signIn)}${row(null, A('الاتصال بالكونسول', 'Console connection'), connection)}</ul>
          ${claude.connectionIncluded && claude.warnings?.length ? claudeWarnings({ warnings: claude.warnings }) : ''}${next}<p class="tiny muted tw:mt-2">${claude.connectionIncluded ? A('الربط التجريبي متاح في هذه النسخة — إعداده بالأسفل. لا يدعم الإيقاف من الكونسول، والردود تصل كاملة لا متدفقة.', 'The experimental connection is available in this build — set it up below. It has no Stop from the console, and replies arrive whole, not streamed.') : A('ربط الكونسول بـ Claude Code تجريبي وليس جزءًا من هذه النسخة. يمكنك استخدام Claude Code في نافذة الأوامر، وهو يتبع YallaFlow من CLAUDE.md.', 'The console connection to Claude Code is experimental and not part of this release. You can use Claude Code in your terminal; it follows YallaFlow through CLAUDE.md.')}</p></section>`;
  }
  // First open: one quiet, dismissible line when Codex is not ready on this machine.
  function agentStrip() {
    const m = machineInfo?.data;
    if (readOnly || !m || m.codex.ready) return '';
    const key = `${m.codex.cli ? 1 : 0}${m.codex.adapter ? 1 : 0}${m.codex.login.method ?? 'none'}`;
    if (store.get('agentStripDismissed', '') === key) return '';
    const text = !m.codex.installed ? A('Codex غير مثبّت على هذا الجهاز.', 'Codex is not installed on this machine.') : A('Codex يحتاج تسجيل الدخول باشتراكك.', 'Codex needs a sign-in with your subscription.');
    return `<div class="tw:mb-3 tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:rounded-field tw:bg-dusk-soft tw:px-4 tw:py-2" role="status"><span class="grow small">${text} ${A('يحتاجه الوكلاء لكي يعملوا من الكونسول.', 'Agents need it to work from the console.')}</span><a class="btn sm go" href="#/settings/agents">${A('جهّز Codex', 'Set up Codex')}</a><button type="button" class="ibtn" data-agent-strip-dismiss="${esc(key)}" aria-label="${A('أغلق', 'Dismiss')}">✕</button></div>`;
  }
  function agentsSection() {
    if (!agentSetup || agentSetup.pid !== pid) return `<section class="panel setupsec" id="setup-agents"><p class="muted">${A('جارٍ قراءة الوكلاء…', 'Reading agents…')}</p></section>`;
    if (agentSetup.error) return `<section class="panel setupsec" id="setup-agents"><p class="small warn">${esc(agentSetup.error)}</p></section>`;
    const d = agentSetup.data;
    const tick = (ok, label, fix) => `<li class="${ok ? 'ok' : 'no'}"><span aria-hidden="true">${ok ? '✓' : '✗'}</span> ${label}${!ok && fix ? `<span class="tiny muted"> — ${fix}</span>` : ''}</li>`;
    const prov = (name, x) => x ? `<tr><td><b>${name}</b></td><td class="ltr">${esc(x.version ?? '—')}</td><td>${x.auth ? esc(x.auth.loggedIn ? `${x.auth.method ?? ''}${x.auth.plan ? ` (${x.auth.plan})` : ''}` : A('غير مسجّل الدخول', 'not logged in')) : `<span class="tiny muted">${A('يُفحص عند بدء الجلسة', 'checked when a session starts')}</span>`}</td><td>${x.ready ? `<span class="chip done"><i></i>${A('جاهز', 'ready')}</span>` : `<span class="chip wait">${A('غير جاهز', 'not ready')}</span>`}</td></tr>${x.problems?.length ? `<tr><td></td><td colspan="3"><ul class="aprob">${x.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></td></tr>` : ''}` : '';
    const c = d.checklist;
    const launch = setupLaunch ?? d.launchCommand ?? null;
    const modeOk = c?.modeState === 'allowed' || c?.modeState === 'auto-approves';
    const checklist = (d.claude ? claudeWarnings(d.claude) : '') + (c ? `<h3 style="font-size:15px;margin-top:12px">${A('اتصال Claude Code', 'Claude Code connection')}</h3><ul class="checklist small">
      ${tick(Boolean(d.claude?.ready), A('Claude Code جاهز (مثبّت، إصدار مناسب، تسجيل دخول بالاشتراك)', 'Claude Code ready (installed, recent enough, subscription login)'), A('راجع المشكلات أعلاه.', 'See the problems above.'))}
      ${tick(c.owner, A('هذا الكونسول هو المتحكم في المشروع', 'This console owns the checkout'), esc(c.lockedBy ?? A('أغلق الكونسول الآخر.', 'Close the other console.')))}
      ${tick(c.launchFiles, A('ملفات التشغيل مكتوبة', 'Launch files written'), A('اضغط «اكتب ملفات التشغيل».', 'Press Write launch files.'))}
      ${tick(c.channelConnected, A('Claude Code متصل', 'Claude Code connected'), c.launchFiles ? A('شغّل الأمر بالأسفل في نافذة الأوامر داخل مجلد المشروع.', 'Run the command below in a terminal in the project folder.') : A('اكتب ملفات التشغيل أولًا.', 'Write the launch files first.'))}
      ${tick(Boolean(c.lastHookAt), A('الـ hooks تُبلّغ', 'Hooks reporting'), A('يحدث فور بدء Claude Code بالرسالة الأولى.', 'Happens as soon as Claude Code starts with its first message.'))}
      ${tick(modeOk, c.mode ? A(`وضع الأذونات: ${esc(c.mode)}${c.modeState === 'auto-approves' ? ' (يوافق تلقائيًا على أغلب الإجراءات)' : ''}`, `Permission mode: ${esc(c.mode)}${c.modeState === 'auto-approves' ? ' (approves most actions itself)' : ''}`) : A('وضع الأذونات معروف', 'Permission mode known'), c.modeState === 'refused' ? A('وضع يتخطّى كل الأذونات؛ غيّره في Claude Code.', 'A mode that skips every permission; change it in Claude Code.') : A('يُعرف من أول رسالة.', 'Known from the first message.'))}
      </ul>${c.channelConnected ? `<p class="tiny muted" data-channel-mode>${c.channel === 'verified' ? A('الرسائل: تُرسل من الكونسول مباشرة.', 'Messages: sent from the console.') : c.channel === 'checking' ? A('الرسائل: جارٍ التحقق من إمكانية الإرسال من الكونسول…', 'Messages: checking whether the console can send…') : A('الرسائل: وضع نافذة الأوامر. تنسخ رسالتك من الكونسول وتلصقها في Claude Code، والكونسول يعرض العمل.', 'Messages: Terminal mode. You copy your message from the console and paste it in Claude Code; the console shows the work.')}</p>` : ''}${readOnly ? '' : `<div class="row" style="margin-top:8px"><button class="btn sm ${c.launchFiles ? 'ghost' : 'go'}" data-agents-launch ${setupBusy ? 'disabled' : ''}>${c.launchFiles ? A('اكتب ملفات التشغيل مرة أخرى', 'Rewrite launch files') : A('اكتب ملفات التشغيل', 'Write launch files')}</button></div>`}
      ${launch && !c.channelConnected ? `<p class="small" style="margin-top:8px">${A('شغّل هذا الأمر في نافذة الأوامر داخل مجلد المشروع، ولا تكتب شيئًا بعده:', 'Run this in a terminal inside the project folder, and type nothing after it:')}</p>` : ''}${launch ? `<pre class="cli" dir="ltr">${esc(launch)}</pre><button class="btn sm ghost" data-copy="${esc(launch)}">${A('انسخ', 'Copy')}</button>` : ''}` : '');
    const form = readOnly ? `<p class="small muted">${roText()}</p>` : `<form class="wizform" data-agents-settings data-keep="agents-${esc(pid)}" style="margin-top:8px">
      <label class="small"><input type="checkbox" name="agents" ${d.saved?.agents || (!d.saved?.chosen && d.applied?.agents) ? 'checked' : ''}> <b>${A('الوكلاء لهذا المشروع (Codex)', 'Agents for this project (Codex)')}</b></label>
      ${d.claudeAvailable ? `<label class="small"><input type="checkbox" name="claude" ${d.saved?.claude || d.applied?.claude ? 'checked' : ''}> <b>${A('وأيضًا Claude Code (تجريبي)', 'Also Claude Code (experimental)')}</b> <span class="tiny muted">${A('تشغّله بنفسك في نافذة الأوامر؛ لا يوجد Stop من الكونسول؛ ما زلنا بانتظار موافقة Anthropic المكتوبة.', 'You start it yourself in a terminal; no Stop from the console; Anthropic\'s written answer is still pending.')}</span></label>` : ''}
      <div class="row"><button class="btn go sm" type="submit" ${setupBusy ? 'disabled' : ''}>${setupBusy === 'agents' ? A('جارٍ الحفظ…', 'Saving…') : A('احفظ لهذا المشروع', 'Save for this project')}</button><span class="tiny muted">${A('يُحفظ في .yallaflow/local (دون commit) ويُطبَّق كلما فُتح الكونسول. إيقاف الوكلاء يُطبَّق من التشغيل التالي للكونسول؛ إيقاف Claude Code يُطبَّق فورًا.', 'Saved in .yallaflow/local (not committed) and applied whenever the console opens. Turning agents off applies from the next console start; turning Claude Code off applies at once.')}</span></div>
      ${d.saved?.error ? `<p class="tiny warn">${esc(d.saved.error)}</p>` : ''}</form>`;
    // PF-0191 (stage 6): Codex install, sign-in and the connection test live in Settings → This machine.
    return `<section class="panel setupsec" id="setup-agents"><div class="row"><h2 style="font-size:18px" class="grow">${A('الوكلاء', 'Agents')}</h2>${!readOnly && !machineInfo?.data ? `<button class="btn sm ghost" data-agents-rescan ${setupBusy ? 'disabled' : ''}>${setupBusy === 'rescan' ? A('جارٍ الفحص…', 'Checking…') : A('افحص الجهاز مرة أخرى', 'Rescan this machine')}</button>` : ''}</div>
      ${readOnly || !machineInfo?.data ? `<div class="tablewrap"><table><thead><tr><th>${A('الوكيل', 'Agent')}</th><th>${A('الإصدار', 'Version')}</th><th>${A('تسجيل الدخول', 'Login')}</th><th>${A('الحالة', 'State')}</th></tr></thead><tbody>${prov('Codex', d.codex)}${d.claude ? prov(A('Claude Code (تجريبي)', 'Claude Code (experimental)'), d.claude) : d.claudeAvailable ? `<tr><td><b>${A('Claude Code (تجريبي)', 'Claude Code (experimental)')}</b></td><td colspan="3" class="tiny muted">${A('لم يُفحص بعد. اضغط «افحص الجهاز مرة أخرى» أو اختره بالأسفل.', 'Not checked yet. Press Rescan this machine, or choose it below.')}</td></tr>` : ''}</tbody></table></div>` : `<p class="small muted" data-agents-machine-link>${A('تثبيت Codex وتسجيل الدخول واختبار الاتصال في', 'Installing Codex, signing in and testing the connection are under')} <button type="button" class="linkbtn" data-scroll-to="set-machine">${A('هذا الجهاز', 'This machine')}</button>.</p>`}
      ${readOnly || !machineInfo?.data ? `<p class="tiny muted">${A('اشتراكك فقط، بدون مفاتيح API. لا يقرأ YallaFlow أي بيانات دخول.', 'Your subscription only, never API keys. YallaFlow reads no credentials.')}</p>` : `<h3 class="tw:text-base tw:font-semibold tw:mt-2">${A('لهذا المشروع', 'For this project')}</h3>`}${form}${approvalWaitForm(d)}${checklist}</section>`;
  }
  // PF-0112 D15: how long an agent's approval request waits for you in this project.
  function approvalWaitForm(d) {
    if (readOnly || !d.approvalWait) return '';
    const current = d.approvalWait.minutes;
    return `<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><label class="small">${A('طلب الموافقة ينتظر', 'An approval request waits')} <select data-approval-wait>${[5, 15, 30, 60].map((m) => `<option value="${m}" ${m === current ? 'selected' : ''}>${A(`${m} دقيقة`, `${m} minutes`)}</option>`).join('')}</select></label><span class="tiny muted">${A('بعدها يُرفض تلقائيًا، ولا تتم الموافقة عليه من تلقاء نفسه أبدًا.', 'Then it is denied automatically — never approved on its own.')}</span>${d.approvalWait.error ? `<span class="tiny warn">${esc(d.approvalWait.error)}</span>` : ''}</div>`;
  }

  // PF-0132: the former Setup & run page, split into the Run and Settings tabs of Project.
  const RUNTIME_CMDS = ['yallaflow runtime analyze', 'yallaflow runtime plan show', 'yallaflow runtime plan save <id>...', 'yallaflow runtime review <id>', 'yallaflow runtime status', 'yallaflow runtime suggest', 'yallaflow runtime add <id> --cwd DIR --port N -- <executable> [args...]', 'yallaflow runtime trust <id>', 'yallaflow runtime start|stop|restart <id>', 'yallaflow runtime start --all', 'yallaflow runtime stop --all', 'yallaflow runtime logs <id>'];
  const runtimeLoading = () => `<p class="muted" style="margin-top:30px">${A('جارٍ قراءة خدمات التشغيل…', 'Reading runtime services…')}</p>`;
  const runtimeError = () => `<section class="errbar data" role="alert"><b>${A('لم نتمكن من قراءة خدمات التشغيل', 'Runtime services could not be read')}</b><p class="small">${esc(runtime.error)}</p></section>`;
  // PF-0177: what this system can do from the Run page (PF-0176 capabilities), instead of hiding
  // the whole page. Discovery, definitions, plans, trust and logs work everywhere; only the
  // actions this system cannot perform are left out, and each limit is said in words.
  const runtimeCaps = (r = runtime?.pid === pid ? runtime.data : null) => r?.capabilities ?? { platform: null, lifecycle: r?.supported !== false, compose: true, gracefulStop: true, verified: true };
  const runtimePlatformNote = (r) => {
    const c = runtimeCaps(r);
    const os = ({ win32: 'Windows', darwin: 'macOS', linux: 'Linux' })[c.platform] ?? c.platform ?? '';
    if (!c.lifecycle) return `<p class="small warn" data-run-platform="no-lifecycle">${A(`تشغيل الخدمات وإيقافها من YallaFlow غير متاح على ${os} بعد. يمكنك رؤية الخدمات وتعريفها ومراجعتها هنا، وتشغيلها بأدواتك.`, `Starting and stopping services from YallaFlow is not available on ${os} yet. You can still see, define and review services here, and start them with your own tools.`)}</p>`;
    const notes = [];
    if (!c.verified && c.platform && c.platform !== 'linux') notes.push(A(`مدير التشغيل على ${os} مختبَر بالاختبارات الآلية، ولم يُتحقق منه على جهاز حقيقي بعد.`, `The Run Manager on ${os} is covered by automated tests and is not yet verified on a real machine.`));
    if (!c.gracefulStop) notes.push(A('على Windows، «أوقف» ينهي الخدمة والبرامج التي شغّلتها فورًا (دون إيقاف هادئ).', 'On Windows, Stop ends the service and the programs it started at once (no graceful shutdown).'));
    if (!c.compose) notes.push(A('خدمات Docker Compose لا تُشغَّل من YallaFlow على Windows بعد.', 'Docker Compose services are not started from YallaFlow on Windows yet.'));
    return notes.length ? `<p class="tiny muted" data-run-platform="notes">${notes.join(' ')}</p>` : '';
  };
  const profileError = (r) => (r.profile.error ? `<section class="errbar data" role="alert"><b>${A('ملف التشغيل به مشكلة', 'The runtime profile is invalid')}</b><p class="small">${esc(r.profile.error)}</p></section>` : '');
  function addServicePanel() {
    if (readOnly) return '';
    return `<details class="panel setupsec" data-sx="add" ${sxOpen('add', false)}><summary><b>${A('أضف خدمة بنفسك', 'Add a service yourself')}</b></summary>
      <form class="wizform" data-rt-form data-keep="rt-${esc(pid)}" style="margin-top:10px">
        <div class="twocol"><label>${A('الاسم', 'Name')}<input name="name" required maxlength="60" placeholder="Web"></label><label>${A('المعرّف', 'Id')} <span class="tiny muted">(a-z 0-9 -)</span><input class="ltr" name="id" required pattern="[a-z][a-z0-9-]{0,31}" placeholder="web"></label></div>
        <div class="twocol"><label>${A('النوع', 'Kind')}<select name="kind"><option value="process">${A('أمر (process)', 'Command (process)')}</option><option value="docker-compose">Docker Compose</option></select></label><label>${A('مجلد التشغيل (داخل المشروع)', 'Working folder (inside the project)')}<input class="ltr" name="cwd" value="."></label></div>
        <label>${A('الأمر', 'Command')} <span class="tiny muted">${A('(البرنامج والوسائط، بدون shell)', '(program and arguments, no shell)')}</span><input class="ltr mono" name="command" required placeholder="npm run dev"></label>
        <div class="twocol"><label>${A('المنافذ', 'Ports')} <span class="tiny muted">${A('(مفصولة بفاصلة)', '(comma separated)')}</span><input class="ltr" name="ports" placeholder="5173"></label><label>${A('أسماء متغيرات البيئة', 'Environment variable names')} <span class="tiny muted">${A('(أسماء فقط، والقيم تبقى عندك)', '(names only; values stay with you)')}</span><input class="ltr" name="env" placeholder="API_URL"></label></div>
        <label class="small"><input type="checkbox" name="local"> ${A('على هذا الجهاز فقط (غير مشتركة في المستودع)', 'This machine only (not shared in the repository)')}</label>
        <div class="row"><button class="btn go sm" type="submit">${A('أضف الخدمة', 'Add the service')}</button><span class="tiny muted">${A('الإضافة لا تشغّل شيئًا.', 'Adding runs nothing.')}</span></div>
        ${runtimeErr.__add ? `<p class="small" role="alert" style="color:var(--clay);white-space:pre-wrap">${esc(runtimeErr.__add)}</p>` : ''}</form></details>`;
  }
  function suggestionsPanel(r) {
    if (!r.suggestions.length) return '';
    return `<details class="panel setupsec" data-sx="sugg" ${sxOpen('sugg')}><summary><b>${A(`اقتراحات أخرى من ملفات المشروع (${r.suggestions.length})`, `Other suggestions from repository files (${r.suggestions.length})`)}</b></summary><p class="tiny muted">${A('الاقتراحات لا تُشغَّل أبدًا. أضفها، وراجعها، ووثّقها — التشغيل خطوة منفصلة.', 'Suggestions never run. Add one, review it, then trust it — starting is a separate step.')}</p><ul class="modules">${r.suggestions.map((x) => `<li><b>${esc(x.name)}</b> <span class="ltr mono small">${esc(x.command.join(' '))}</span> <span class="tiny muted">${A('من', 'from')} <span class="ltr">${esc(x.evidence.join(', '))}</span></span>${x.note ? `<p class="tiny muted">${esc(suggestionNote(x.note))}</p>` : ''}${readOnly ? '' : `<div class="row" style="margin-top:6px"><button class="btn sm" data-rt-suggest="${esc(x.id)}">${A('أضف هذه الخدمة', 'Add this service')}</button></div>`}</li>`).join('')}</ul></details>`;
  }
  // Run: Start/Stop project on top, one compact row per service, quick links and how the
  // services were found in the side column. Opening this view never starts anything.
  // ---------- PF-0136: one guided path on the Run tab: propose → approve → start ----------
  // The reviews for the approve-all card are read on their own (the per-service review under
  // a row stays the developer's explicit click). Trust is still sent per service, bound to the
  // definition hash of the review shown on screen; Core refuses anything that changed since.
  let bulkPid = null;
  const bulkReview = {}; // service id -> review | { error }
  const bulkReviewFor = {}; // service id -> the definition hash that review was read for
  async function loadBulkReviews() {
    const forPid = pid;
    if (readOnly || route().v !== 'run') return;
    const dropAll = () => { for (const id of Object.keys(bulkReview)) delete bulkReview[id]; for (const id of Object.keys(bulkReviewFor)) delete bulkReviewFor[id]; };
    if (bulkPid !== forPid) { dropAll(); bulkPid = forPid; }
    const list = runtime?.pid === forPid ? runtime.data?.services ?? [] : [];
    const open = new Set(list.filter((sv) => !sv.trust?.trusted).map((sv) => sv.id));
    for (const id of Object.keys(bulkReviewFor)) if (!open.has(id)) { delete bulkReview[id]; delete bulkReviewFor[id]; }
    await Promise.all(list.filter((sv) => open.has(sv.id) && bulkReviewFor[sv.id] !== sv.definitionHash).map(async (sv) => {
      bulkReviewFor[sv.id] = sv.definitionHash;
      try { bulkReview[sv.id] = (await api(`/api/p/${forPid}/runtime/${encodeURIComponent(sv.id)}/review`)).review; } catch (e) { bulkReview[sv.id] = { error: e.message }; }
    }));
  }
  // Approved together: reviewed, nothing blocking, and not shared infrastructure (a shared or
  // blocked service keeps its own review under its row).
  const bulkable = (r) => (r?.services ?? []).filter((sv) => { const rv = bulkReview[sv.id]; return !sv.trust?.trusted && rv && !rv.error && rv.definitionHash && !(rv.blocking ?? []).length && !rv.shared?.shared; });
  const cmdText = (argv) => (argv ?? []).map((a) => (/[\s"']/.test(a) ? JSON.stringify(a) : a)).join(' ');
  const runSteps = (now) => `<ol class="run3" aria-label="${A('خطوات تجهيز التشغيل', 'Steps to get it running')}">${[A('اقتراح الخدمات', 'Propose the services'), A('موافقتك', 'Your approval'), A('التشغيل', 'Start')].map((t, i) => `<li class="${i < now ? 'done' : i === now ? 'now' : ''}"><span aria-hidden="true">${i < now ? '✓' : i + 1}</span>${t}</li>`).join('')}</ol>`;
  function proposalView() {
    const p = runtimePlan?.pid === pid ? runtimePlan.data : null;
    const view = currentPlanView();
    const plan = p ? (view === 'agent' ? p.agent : p.scan) : null;
    const sameAs = (x) => (p?.scan?.services ?? []).find((y) => y.kind === x.kind && y.cwd === x.cwd && JSON.stringify(y.command) === JSON.stringify(x.command));
    const withScan = (x) => { if (view !== 'agent') return x; const y = sameAs(x); return y ? { ...x, shared: x.shared ?? y.shared, conflicts: y.conflicts, runningOutside: y.runningOutside, blocking: y.blocking, components: y.components } : x; };
    return { p, view, plan, services: (plan?.services ?? []).map(withScan) };
  }
  let runPickKey = null;
  function proposalCard(sv) {
    const blocking = sv.blocking ?? [];
    const port = sv.ports?.length ? A(`يعمل على المنفذ ${sv.ports.join('، ')}`, `Runs on port ${sv.ports.join(', ')}`) : '';
    return `<article class="propcard" data-plan-service="${esc(sv.id)}">
      <label class="proppick"><input type="checkbox" data-plan-pick="${esc(sv.id)}" ${planPick.has(sv.id) ? 'checked' : ''} ${blocking.length ? 'disabled' : ''}><span><b>${esc(sv.name)}</b>${port ? ` <span class="tiny muted">${port}</span>` : ''}</span></label>
      <div class="propmeta">${sv.shared ? `<span class="chip fail" data-shared><i></i>${A('مشتركة مع مشاريع أخرى', 'Shared with other projects')}</span>` : ''}${blocking.length ? `<span class="chip fail"><i></i>${A('تحتاج حلًّا أولًا', 'Needs fixing first')}</span>` : ''}${sv.runningOutside?.length ? `<span class="chip wait"><i></i>${A('تعمل الآن خارج YallaFlow', 'Running now outside YallaFlow')}</span>` : ''}</div>
      <p class="propcmd"><span class="tiny muted">${A('الأمر:', 'Command:')}</span> <code class="ltr mono">${esc(cmdText(sv.command))}</code></p>
      <details class="propmore"><summary class="tiny">${A('التفاصيل', 'Details')}</summary><dl class="svcdef"><dt>${A('المجلد', 'Folder')}</dt><dd class="ltr mono">${esc(sv.cwd)}</dd><dt>${A('تعتمد على', 'Depends on')}</dt><dd class="ltr">${sv.dependsOn?.length ? esc(sv.dependsOn.join(', ')) : '—'}</dd><dt>${A('درجة التأكد', 'Confidence')}</dt><dd>${confChip(sv.confidence)}</dd></dl>
        ${sv.shared ? `<p class="tiny">${A('خدمة مشتركة: إيقاف المشروع لا يوقفها، وإيقافها خطوة مستقلة بتأكيد.', 'Shared service: stopping the project never stops it; stopping it is its own confirmed step.')}</p>` : ''}
        ${(sv.conflicts ?? []).map((c) => `<p class="tiny warn">${A(`المنفذ ${c.port} مستخدم من`, `Port ${c.port} is held by`)} <span class="ltr">${esc(c.owner)}</span></p>`).join('')}
        ${blocking.length ? `<ul class="tiny warn">${blocking.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${sv.notes?.length ? `<ul class="tiny muted">${sv.notes.map((x) => `<li>${esc(suggestionNote(x))}</li>`).join('')}</ul>` : ''}
        ${sv.evidence?.length ? `<p class="tiny muted">${A('الدليل:', 'Evidence:')} <span class="ltr">${sv.evidence.map(esc).join(' · ')}</span></p>` : ''}</details>
    </article>`;
  }
  // Nothing saved yet: the agent proposes (or a quick scan), the developer picks, one button.
  function runFind(r) {
    const { p, view, plan, services } = proposalView();
    const waiting = planAwaitAgent?.pid === pid;
    const msg = setupMsg ? `<p class="small runmsg ${setupMsg.tone === 'fail' ? 'warn' : ''}" role="status">${typeof setupMsg.html === 'function' ? setupMsg.html() : setupMsg.html}</p>` : '';
    const sentTo = waiting ? planAwaitAgent.sentTo : null;
    const where = sentTo ? (sentTo.workId ? A(`أُرسل الطلب إلى جلسة ${PROVIDER[sentTo.provider] ?? esc(sentTo.provider)} العاملة على <a href="#/item/${encodeURIComponent(sentTo.workId)}" class="ltr">${esc(sentTo.workId)}</a>، وسيرد بعد أن ينهي ما بين يديه. قد يستغرق ذلك دقيقة أو اثنتين.`, `The request went to the running ${PROVIDER[sentTo.provider] ?? esc(sentTo.provider)} session on <a href="#/item/${encodeURIComponent(sentTo.workId)}" class="ltr">${esc(sentTo.workId)}</a>; it answers when it is free. This can take a minute or two.`) : A(`أُرسل الطلب إلى جلسة ${PROVIDER[sentTo.provider] ?? esc(sentTo.provider)} العاملة. قد يستغرق ذلك دقيقة أو اثنتين.`, `The request went to the running ${PROVIDER[sentTo.provider] ?? esc(sentTo.provider)} session. This can take a minute or two.`)) : A('الطلب بانتظارك في محادثة المشروع: ابدأ جلسة وأرسله.', 'The request waits in the project chat: start a session and send it.');
    const waitLine = waiting ? `<div class="waitline" role="status"><span class="spin" aria-hidden="true"></span><span class="small grow">${A('الوكيل يجهّز الاقتراح. سيظهر هنا تلقائيًا عند وصوله.', 'The agent is preparing the proposal. It appears here by itself when it arrives.')} <span class="tiny muted" data-plan-where>${where}</span></span><button class="btn sm ghost" data-plan-wait-cancel>${A('إلغاء الانتظار', 'Stop waiting')}</button></div>` : '';
    const askBtn = (primary, label) => `<button class="btn ${primary ? 'go' : 'sm ghost'}" data-rt-ask-agent ${setupBusy || waiting ? 'disabled' : ''}>${label}</button>`;
    const scanBtn = (primary, label) => `<button class="btn ${primary ? 'go' : 'sm ghost'}" data-rt-analyze ${setupBusy ? 'disabled' : ''}>${setupBusy === 'analyze' ? A('جارٍ الفحص…', 'Scanning…') : label}</button>`;
    const advanced = `<a class="tiny" href="#/settings/services">${A('تعديل متقدم', 'Advanced editing')} ${fwd()}</a>`;
    if (services.length) {
      const key = `${pid}:${view}:${plan.proposedAt ?? plan.analyzedAt ?? ''}`;
      if (runPickKey !== key) { runPickKey = key; if (!planPick.size) autoPickPlan(); }
      const source = view === 'agent' ? A(`اقتراح الوكيل · ${when(plan.proposedAt)}`, `Agent proposal · ${when(plan.proposedAt)}`) : A(`فحص سريع · ${when(plan.analyzedAt)}`, `Quick scan · ${when(plan.analyzedAt)}`);
      const tabs = p?.agent && p?.scan ? `<span class="tiny">${view === 'agent' ? `<button type="button" class="linkbtn" data-plan-view="scan">${A('اعرض نتيجة الفحص السريع', 'Show the quick scan instead')}</button>` : `<button type="button" class="linkbtn" data-plan-view="agent">${A('اعرض اقتراح الوكيل', 'Show the agent proposal instead')}</button>`}</span>` : '';
      const unresolved = plan.unresolved?.length ? `<details class="propmore"><summary class="tiny">${A(`أمور لم يمكن التأكد منها (${plan.unresolved.length})`, `Could not be verified (${plan.unresolved.length})`)}</summary><ul class="tiny">${plan.unresolved.map((x) => `<li><span class="ltr">${esc(x.item)}</span> — ${esc(x.reason)}</li>`).join('')}</ul></details>` : '';
      return `<section class="panel runfind" id="setup-run" data-run-find="proposal">${runSteps(0)}
        <div class="row"><h2 class="grow">${A('الخدمات المقترحة لتشغيل التطبيق', 'Proposed services to run the app')}</h2><span class="tiny muted">${source}</span></div>
        ${view === 'agent' && plan.summary ? `<p class="small plansum" dir="auto">${esc(plan.summary)}</p>` : ''}
        ${services.map(proposalCard).join('')}${unresolved}${waitLine}${msg}
        <div class="row runfind-acts"><button class="btn go big" data-plan-use ${setupBusy || !planPick.size ? 'disabled' : ''}>${setupBusy === 'save' ? A('جارٍ الحفظ…', 'Saving…') : A(`استخدم الخدمات المحددة (${planPick.size})`, `Use the selected services (${planPick.size})`)}</button><span class="tiny muted">${A('لا يبدأ أي تشغيل الآن؛ الخطوة التالية موافقتك على الأوامر.', 'Nothing starts yet; the next step is your approval of the commands.')}</span></div>
        <div class="row runfind-more">${tabs}${agentsOn ? askBtn(false, A('اطلب اقتراحًا جديدًا من الوكيل', 'Ask the agent for a new proposal')) : ''}${scanBtn(false, A('أعد الفحص السريع', 'Scan again'))}<span class="grow"></span>${advanced}</div></section>`;
    }
    const none = plan && !services.length ? `<p class="small" role="status">${esc(plan.nothingFound ?? A('لم يُعثر على خدمات في آخر فحص.', 'The last scan found no services.'))}</p>` : '';
    const lead = agentsOn
      ? A('الوكيل يقرأ المشروع ويقترح الخدمات اللازمة لتشغيله. لا يشغّل شيئًا ولا يقرأ ملفات <span class="ltr">.env</span>. بعدها توافق أنت، ثم يبدأ التشغيل.', 'The agent reads the project and proposes the services needed to run it. It runs nothing and never reads .env files. Then you approve, and the app starts.')
      : A('فحص سريع يقرأ ملفات المشروع ويقترح الخدمات اللازمة لتشغيله. لا يشغّل شيئًا ولا يقرأ ملفات <span class="ltr">.env</span>. بعدها توافق أنت، ثم يبدأ التشغيل.', 'A quick scan reads the project files and proposes the services needed to run it. It runs nothing and never reads .env files. Then you approve, and the app starts.');
    return `<section class="panel runfind" id="setup-run" data-run-find="start">${runSteps(0)}
      <h2>${A('جهّز تشغيل التطبيق', 'Get the app running')}</h2><p class="small muted">${lead} ${A('تشغيل التطبيق من هنا اختياري.', 'Running the app from here is optional.')}</p>${none}${waitLine}${msg}
      <div class="row runfind-acts">${agentsOn ? askBtn(true, A('اطلب من الوكيل تجهيز التشغيل', 'Ask the agent to set it up')) : scanBtn(true, A('افحص المشروع', 'Scan the project'))}${agentsOn ? scanBtn(false, A('أو فحص سريع بدون وكيل', 'Or a quick scan without the agent')) : `<a class="btn sm ghost" href="#/settings/agents">${A('فعّل الوكيل لاقتراح أدق', 'Turn the agent on for a better proposal')}</a>`}<span class="grow"></span>${advanced}</div></section>`;
  }
  // Saved but not approved: every exact command on one card, one approval, then start.
  function runApprove(r) {
    if (readOnly) return '';
    const list = bulkable(r);
    if (!list.length) return '';
    const others = r.services.filter((sv) => !sv.trust?.trusted).length - list.length;
    const busy = setupBusy === 'approve' || setupBusy === 'start';
    // PF-0140: when every listed service already runs outside YallaFlow, approving starts
    // nothing — so the card offers one honest action instead of "Approve and start".
    const allOutside = list.every((sv) => sv.runningOutside?.length);
    const row = (sv) => {
      const rv = bulkReview[sv.id]; const e = rv.effective;
      return `<article class="apvrow" data-approve-service="${esc(sv.id)}" data-approve-hash="${esc(rv.definitionHash)}"><div class="row"><b>${esc(sv.name)}</b>${e.ports?.length ? `<span class="tag ltr">:${esc(e.ports.join(', :'))}</span>` : ''}${sv.trust.reason === 'changed' ? `<span class="chip wait">${A('تغيّرت بعد موافقتك السابقة', 'changed since you approved it')}</span>` : ''}</div>
        <dl class="apv-def"><dt>${A('سيُشغَّل', 'Will run')}</dt><dd><code class="ltr mono cmdbox" dir="ltr" data-approve-command>$ ${esc(cmdText(e.command))}</code></dd><dt>${A('المجلد', 'Folder')}</dt><dd class="ltr mono" dir="ltr" data-approve-cwd>${esc(e.folder ?? e.cwd)}</dd><dt>${A('متغيرات البيئة (أسماء فقط، بلا قيم)', 'Environment (names only, never values)')}</dt><dd class="ltr mono" dir="ltr" data-approve-env>${e.env?.length ? esc(e.env.join(', ')) : '—'}</dd></dl>
        <details class="propmore"><summary class="tiny">${A('التفاصيل', 'Details')}</summary><dl class="svcdef"><dt>${A('محفوظة في', 'Saved in')}</dt><dd class="ltr mono">${esc(e.profile ?? '')}</dd></dl>
          <p class="tiny">${A('الموافقة مرتبطة بهذه الملفات، وأي تغيير فيها يلغيها:', 'The approval is bound to these files; any change ends it:')} <span class="ltr">${rv.covered?.length ? rv.covered.map(esc).join(' · ') : A('التعريف فقط', 'the definition only')}</span></p>
          ${rv.notCovered?.length ? `<p class="tiny">${A('غير مشمول:', 'Not covered:')} ${rv.notCovered.map((x) => `<span class="ltr">${esc(x.what)}</span> — ${esc(x.why)}`).join(' · ')}</p>` : ''}</details></article>`;
    };
    return `<section class="panel runapprove" data-run-approve-card>${runSteps(1)}
      <h2>${A(list.length === 1 ? 'خدمة واحدة تنتظر موافقتك' : `${list.length} خدمات تنتظر موافقتك`, list.length === 1 ? '1 service waits for your approval' : `${list.length} services wait for your approval`)}</h2>
      <p class="small muted">${A('هذه هي الأوامر التي ستعمل على جهازك كما هي. لن يعمل أي شيء قبل موافقتك، ولو تغيّر أمر منها لاحقًا ستُطلب موافقتك من جديد.', 'These are the exact commands that will run on your machine. Nothing runs before you approve, and if one of them changes later you are asked again.')}</p>
      ${list.map(row).join('')}
      ${allOutside ? `<p class="small" data-approve-outside>${A('التطبيق يعمل بالفعل من خارج YallaFlow، فالموافقة لن تشغّل شيئًا: إنها تسجّل هذه الأوامر فقط لكي يتمكن YallaFlow من تشغيلها لاحقًا.', 'The app already runs outside YallaFlow, so approving starts nothing: it only records these commands so YallaFlow can start them later.')}</p>
      <div class="row runfind-acts"><button class="btn go big" data-run-approve="only" ${setupBusy ? 'disabled' : ''}>${busy ? A('جارٍ التنفيذ…', 'Working…') : A('✓ وافق على الأوامر', '✓ Approve the commands')}</button></div>`
      : `<div class="row runfind-acts"><button class="btn go big" data-run-approve="start" ${setupBusy ? 'disabled' : ''}>${busy ? A('جارٍ التنفيذ…', 'Working…') : A('▶ وافق وشغّل التطبيق', '▶ Approve and start the app')}</button><button class="btn" data-run-approve="only" ${setupBusy ? 'disabled' : ''}>${A('وافق بدون تشغيل', 'Approve without starting')}</button></div>`}
      ${others > 0 ? `<p class="tiny muted">${A(`${others} خدمة أخرى تحتاج مراجعة مستقلة (مشتركة مع مشاريع أخرى أو بها ما يمنع). راجعها من القائمة بالأسفل.`, `${others} other service(s) need their own review (shared with other projects, or blocked). Review them in the list below.`)}</p>` : ''}</section>`;
  }
  async function approveAll(start) {
    if (readOnly || setupBusy || runtime?.pid !== pid) return;
    const list = bulkable(runtime.data);
    if (!list.length) return;
    let failed = false;
    await setupDo('approve', async () => {
      const errors = [];
      for (const sv of list) {
        try { await post(`/api/p/${pid}/runtime/${encodeURIComponent(sv.id)}/trust`, JSON.stringify({ confirmed: true, definitionHash: bulkReview[sv.id].definitionHash }), { 'Content-Type': 'application/json' }); } catch (e) { errors.push(`${sv.name}: ${e.message}`); }
        delete bulkReview[sv.id]; delete bulkReviewFor[sv.id];
      }
      if (errors.length) { failed = true; throw new Error(errors.join(' · ')); }
    });
    await loadBulkReviews();
    // PF-0140: say what the approval did when nothing is started after it.
    if (!failed && !start) setupMsg = { tone: 'done', html: esc(A(`سُجّلت موافقتك على ${list.length === 1 ? 'خدمة واحدة' : `${list.length} خدمات`}. لم يُشغَّل أي شيء.`, `Your approval is recorded for ${list.length} service${list.length === 1 ? '' : 's'}. Nothing was started.`)) };
    render();
    if (start && !failed) await runProject('start');
  }
  async function useProposal() {
    if (!planPick.size) return;
    await savePlan(false);
    if (setupMsg?.tone === 'done') setupMsg = null; // the approval card is the next step
    await loadBulkReviews();
    render();
  }
  // ---------- PF-0198 (REQ-004): Runtime & services as a service graph ----------
  // Canvas (default on wide screens) or List (the existing health table; always on phones). The
  // graph groups services into zones, draws each dependsOn as an arrow from a service to what it
  // needs, and shows suggestions from the last analysis as dashed nodes. The inspector's Manage
  // tab is the existing service block, so every action, confirmation and trust rule is unchanged.
  let runView = store.get('runView', 'canvas') === 'list' ? 'list' : 'canvas';
  const runCanvasOn = () => runView === 'canvas' && !matchMedia('(max-width: 640px)').matches;
  function runSwitch() {
    const b = (v, label, icn) => `<button type="button" class="segb" data-run-view="${v}" aria-pressed="${runView === v}">${ic(icn)}${label}</button>`;
    return `<div class="seg run-switch" role="group" aria-label="${A('طريقة العرض', 'View')}">${b('canvas', A('الخريطة', 'Canvas'), 'workspace')}${b('list', A('القائمة', 'List'), 'menu')}</div>`;
  }
  function svcZone(sv) { return runsOutside(sv) ? 'outside' : sv.kind === 'docker-compose' || (sv.components?.length ?? 0) > 0 ? 'compose' : 'app'; }
  function runCanvas(r) {
    const ids = new Set(r.services.map((sv) => sv.id));
    const neededBy = (id) => r.services.filter((x) => (x.dependsOn ?? []).includes(id)).map((x) => x.name);
    const node = (sv) => {
      const outside = runsOutside(sv);
      const st = outside ? RT_STATE.outside : RT_STATE[sv.state] ?? RT_STATE.unknown;
      const port = sv.ports.map((p) => `<span class="ltr">:${p.port}${p.listening ? ' ●' : ''}</span>`).join(' ');
      const needs = (sv.dependsOn ?? []).filter((d) => ids.has(d));
      const tone = sv.state === 'failed' ? 'lt-fail' : !sv.trust?.trusted ? 'lt-you' : '';
      const inner = `<span class="gn-h"><span class="sdot ${st.tone}" aria-hidden="true"></span><b>${esc(sv.name)}</b>${sv.sharedMarker ? `<span class="tag">${A('مشتركة', 'shared')}</span>` : ''}</span>
        <span class="gn-l"><span class="chip ${st.tone}"><i></i>${L(st.t)}</span>${sv.trust?.trusted ? '' : `<span class="chip wait"><i></i>${sv.trust?.reason === 'changed' ? A('تغيّر — راجعه', 'changed — review') : A('يحتاج توثيقك', 'needs your trust')}</span>`}</span>
        ${port ? `<span class="gn-l tiny">${port}</span>` : ''}${needs.length ? `<span class="gn-l tiny muted">${A('يحتاج', 'needs')} ${needs.map((d) => esc(r.services.find((x) => x.id === d)?.name ?? d)).join(A('، ', ', '))}</span>` : ''}`;
      const label = `${sv.name}: ${L(st.t)}${sv.trust?.trusted ? '' : `, ${sv.trust?.reason === 'changed' ? A('تغيّر — راجعه', 'changed, review it') : A('يحتاج توثيقك', 'needs your trust')}`}${needs.length ? `; ${A('يحتاج', 'needs')} ${needs.join(', ')}` : ''}${neededBy(sv.id).length ? `; ${A('يحتاجه', 'needed by')} ${neededBy(sv.id).join(', ')}` : ''}`;
      return gnode('run', `svc:${sv.id}`, `gn-svc ${tone}`, inner, needs.map((d) => `svc:${d}`), label);
    };
    const zones = [['compose', A('Docker Compose', 'Docker Compose')], ['app', A('التطبيق', 'App')], ['outside', A('تعمل خارج YallaFlow', 'Running outside YallaFlow')]]
      .map(([z, title]) => { const list = r.services.filter((sv) => svcZone(sv) === z); return list.length ? `<div class="gcol gzone"><h2 class="gcol-h">${title}</h2>${list.map(node).join('')}</div>` : ''; }).join('');
    const p = runtimePlan?.pid === pid ? runtimePlan.data : null;
    const known = new Set(r.services.map((sv) => sv.name.toLowerCase()));
    const sugg = (p?.scan?.services ?? []).filter((x) => x?.name && !known.has(String(x.name).toLowerCase())).slice(0, 4);
    const suggCol = sugg.length && !readOnly ? `<div class="gcol gzone"><h2 class="gcol-h">${A('مقترحة من آخر تحليل', 'Suggested by the last analysis')}</h2>${sugg.map((x) => `<div class="gnode gn-ghost" role="note"><b>＋ ${esc(x.name)}</b>${x.command ? `<code class="tiny ltr mono" dir="ltr">${esc(cmdText(x.command))}</code>` : ''}<span class="tiny muted">${A('أضفها من «اكتشاف خدمات أخرى» بالأسفل؛ تُحفظ غير موثّقة.', 'Add it from Find more services below; it is saved untrusted.')}</span></div>`).join('')}</div>` : '';
    return `<div class="gcanvas run-map" data-gcanvas="run"><svg class="glinks" aria-hidden="true" focusable="false"></svg>${zones}${suggCol}</div>`;
  }
  function runInspector(r) {
    const key = gsel.run ?? '';
    const sv = key.startsWith('svc:') ? r.services.find((x) => x.id === key.slice(4)) : null;
    if (!sv) return inspector('run', '', [], A('اختر خدمة لترى حالتها وروابطها وسجلها وعناصر التحكم بها.', 'Select a service to see its state, links, log and controls.'));
    const outside = runsOutside(sv);
    const st = outside ? RT_STATE.outside : RT_STATE[sv.state] ?? RT_STATE.unknown;
    const needs = (sv.dependsOn ?? []).map((d) => esc(r.services.find((x) => x.id === d)?.name ?? d));
    const by = r.services.filter((x) => (x.dependsOn ?? []).includes(sv.id)).map((x) => esc(x.name));
    const links = openLinks(sv);
    const overview = `<dl class="gkv"><dt>${A('الحالة', 'State')}</dt><dd><span class="chip ${st.tone}"><i></i>${L(st.t)}</span></dd>
      <dt>${A('المنفذ', 'Port')}</dt><dd>${sv.ports.length ? sv.ports.map((p) => `<span class="tag ltr">:${p.port}${p.listening ? ' ●' : ''}</span>`).join(' ') : '—'}</dd>
      <dt>${A('الأمر', 'Command')}</dt><dd><code class="ltr mono" dir="ltr">${esc(cmdText(sv.command ?? []))}</code></dd>
      <dt>${A('المجلد', 'Folder')}</dt><dd class="ltr mono" dir="ltr">${esc(sv.cwd ?? '')}</dd>
      <dt>${A('البيئة (أسماء فقط)', 'Environment (names only)')}</dt><dd class="ltr mono" dir="ltr">${sv.env?.length ? esc(sv.env.join(', ')) : '—'}</dd>
      <dt>${A('يحتاج', 'Needs')}</dt><dd>${needs.join(A('، ', ', ')) || '—'}</dd><dt>${A('يحتاجه', 'Needed by')}</dt><dd>${by.join(A('، ', ', ')) || '—'}</dd>
      <dt>${A('التوثيق', 'Trust')}</dt><dd>${sv.trust?.trusted ? A('موثّقة', 'Trusted') : sv.trust?.reason === 'changed' ? A('تغيّرت بعد التوثيق — راجعها', 'Changed since trusted — review it') : A('غير موثّقة بعد', 'Not trusted yet')}</dd></dl>
      ${links ? `<div class="row">${links}</div>` : ''}${sv.sharedMarker ? `<p class="tiny muted">${A('خدمة مشتركة: «أوقف المشروع» لا يوقفها أبدًا.', 'Shared service: Stop project never stops it.')}</p>` : ''}`;
    const title = `<span class="sdot ${st.tone}" aria-hidden="true"></span><b>${esc(sv.name)}</b> <span class="tiny muted ltr">${esc(sv.id)}</span>`;
    return inspector('run', title, [['ov', A('نظرة عامة', 'Overview'), overview], ['manage', A('التحكم والسجل والتوثيق', 'Controls, log & trust'), serviceCard(sv)]], '');
  }
  function viewRun() {
    if (!runtime || runtime.pid !== pid) return projectPage('run', runtimeLoading());
    if (runtime.error) return projectPage('run', runtimeError());
    const r = runtime.data;
    const dev = devPanel(A('أوامر التشغيل', 'Runtime commands'), RUNTIME_CMDS);
    if (!r.services.length) {
      if (!readOnly) return projectPage('run', profileError(r) + runFind(r) + runtimePlatformNote(r) + dev);
      return projectPage('run', profileError(r) + `<section class="panel runempty" id="setup-run"><h2>${A('لا توجد خدمات بعد', 'No services yet')}</h2><p class="small muted">${A('تشغيل التطبيق من هنا اختياري. خدماته تُكتشف وتُحفظ وتُوثَّق من هذا التبويب، وبعدها تُشغَّل وتُوقَف من هنا. لا يعمل أي شيء من تلقاء نفسه، وYallaFlow يوقف فقط ما شغّله هو.', 'Running the app from here is optional. Its services are found, saved and trusted in this tab, then started and stopped here. Nothing runs on its own, and YallaFlow stops only what it started.')}</p></section>` + dev);
    }
    // PF-0191 (stage 6): the services health table (cards on phones); every row keeps its hooks.
    const up = r.services.filter((sv) => sv.state === 'running' || sv.runningOutside?.length).length;
    const th = `<div class="svc-th" aria-hidden="true"><span></span><span>${A('الخدمة', 'Service')}</span><span>${A('الحالة', 'State')}</span><span>${A('المنفذ', 'Port')}</span><span>${A('الأمر بالضبط', 'Exact command')}</span><span>${A('إجراءات', 'Actions')}</span></div>`;
    const rows = `<div class="svctable card flush"><div class="svc-cap"><h3 id="h-svc-health">${A('الصحة', 'Health')}</h3><span class="cnt">${A(`<bdi>${up}</bdi> من <bdi>${r.services.length}</bdi> تعمل`, `${up} / ${r.services.length} up`)}</span></div>${th}<div class="svcrows" role="group" aria-labelledby="h-svc-health">${r.services.map(serviceCard).join('')}</div></div>`;
    // PF-0198 (REQ-004): the Canvas | List switch; the canvas and its inspector replace the table.
    const body = `<div class="run-viewbar">${runSwitch()}</div>${runCanvasOn() ? `<div class="gwrap">${runCanvas(r)}${runInspector(r)}</div>` : rows}`;
    const opens = r.services.filter((sv) => sv.state === 'running' || sv.runningOutside?.length).map((sv) => ({ sv, html: openLinks(sv) })).filter((x) => x.html);
    const quick = `<section class="panel sidecard"><h2>${A('افتح بسرعة', 'Open quickly')}</h2>${opens.length ? opens.map(({ sv, html }) => `<div class="quick"><b class="small">${esc(sv.name)}</b><div class="row">${html}</div></div>`).join('') : `<p class="tiny muted">${A('تظهر الروابط هنا عندما تعمل الخدمات.', 'Links appear here once services run.')}</p>`}</section>`;
    const shared = r.services.filter((sv) => sv.sharedMarker);
    const sharedCard = shared.length ? `<section class="awarn sidecard" role="note"><b class="small">⚠ ${A('خدمة مشتركة', 'Shared service')}</b><p class="tiny">${A(`${shared.map((sv) => esc(sv.name)).join('، ')} تخدم مشاريع أخرى أيضًا. «أوقف المشروع» لا يوقفها أبدًا؛ إيقافها خطوة مستقلة بتأكيد.`, `${shared.map((sv) => esc(sv.name)).join(', ')} also serve${shared.length === 1 ? 's' : ''} other projects. Stop project never stops it; stopping one is its own confirmed step.`)}</p></section>` : '';
    const p = runtimePlan?.pid === pid ? runtimePlan.data : null;
    const how = `<details class="panel sidecard how" data-sx="how" ${sxOpen('how')}><summary><b>${A('كيف جرى الإعداد', 'How this was set up')}</b></summary>
      ${p?.agent ? `<p class="tiny muted">${A(`اقتراح الوكيل: ${when(p.agent.proposedAt)}`, `Agent proposal: ${when(p.agent.proposedAt)}`)}</p>${p.agent.summary ? `<p class="small plansum" dir="auto">${esc(p.agent.summary)}</p>` : ''}` : ''}${p?.scan ? `<p class="tiny muted">${A(`آخر فحص سريع: ${when(p.scan.analyzedAt)}`, `Last quick scan: ${when(p.scan.analyzedAt)}`)}</p>` : ''}${!p?.agent && !p?.scan ? `<p class="tiny muted">${A('لا يوجد تحليل محفوظ؛ أُضيفت الخدمات يدويًا أو من الاقتراحات.', 'No saved analysis; the services were added by hand or from suggestions.')}</p>` : ''}
      <p class="tiny muted">${A('لتعديل خدمة اضغط «تعديل» على بطاقتها. لاكتشاف خدمات أخرى افتح «اكتشاف خدمات أخرى» أسفل القائمة.', 'To change a service press Edit on its card. To find more services open "Find more services" below the list.')}</p>
      <a class="tiny" href="#/settings/services">${A('تعريف خدمة يدويًا', 'Define a service manually')} ${fwd()}</a></details>`;
    // PF-0166: the analysis, the agent's proposal and the suggestions, here and nowhere else.
    const more = readOnly ? '' : `<details class="panel runmore" data-sx="run-more" ${sxOpen('run-more')}><summary><b>${A('اكتشاف خدمات أخرى', 'Find more services')}</b> <span class="tiny muted">${A('— تحليل المشروع من جديد، اقتراح الوكيل، والاقتراحات', '— analyze the project again, the agent\'s proposal, and suggestions')}</span></summary>${planSection(r)}${suggestionsPanel(r)}</details>`;
    return projectPage('run', profileError(r) + runtimePlatformNote(r) + `<div class="pcols ${runCanvasOn() ? 'run-wide' : ''}"><div class="pmain">${runApprove(r)}${runSection(r, body, { opens: false, approving: !readOnly && bulkable(r).length > 0 })}${more}${setupGuide() ? `<p class="tiny muted" style="margin-top:10px"><a href="#/settings">${A('إعداد المشروع لأول مرة لم يكتمل بعد', 'First-time project setup is not finished')} ${fwd()}</a></p>` : ''}</div><aside class="pside" aria-label="${A('روابط وتفاصيل', 'Links and details')}">${quick}${sharedCard}${how}</aside></div>` + dev);
  }
  // Settings: a section menu; Agents, Team mode, Service definitions and the project folder.
  // PF-0191 (stage 6): grouped as Control Room+ settings rows — Appearance (this browser), Agents,
  // This project (team mode, folder, mode), This machine (Codex install, sign-in, test) and Advanced
  // (services typed by hand, the stack scan, commands). Every control is the existing one.
  function segRow(label, desc, attr, value, options, id = '') {
    return `<div class="setrow"${id ? ` id="${id}"` : ''}><div class="sr-l"><b>${label}</b>${desc ? `<span class="tiny muted">${desc}</span>` : ''}</div><div class="seg" role="group" aria-label="${esc(label)}">${options.map(([v, text]) => `<button type="button" class="segb" ${attr}="${v}" aria-pressed="${v === value}">${text}</button>`).join('')}</div></div>`;
  }
  function appearanceSec() {
    return `<section class="setsec setgroup" id="set-appearance" aria-labelledby="h-set-ap"><div class="setsec-h"><h2 id="h-set-ap">${A('المظهر', 'Appearance')}</h2><p class="tiny muted">${A('لهذا المتصفح فقط؛ لا يغيّر شيئًا في المشروع.', 'For this browser only; nothing in the project changes.')}</p></div><div class="card setrows" data-set-appearance>
      ${segRow(A('المظهر', 'Theme'), A('يتبع جهازك حتى تختار.', 'Follows your system until you choose.'), 'data-set-theme', theme ?? 'system', [['system', A('الجهاز', 'System')], ['light', A('فاتح', 'Light')], ['dark', A('داكن', 'Dark')]])}
      ${segRow(A('الكثافة', 'Density'), A('المريحة تترك مساحة أكبر؛ المضغوطة تعرض صفوفًا أكثر.', 'Comfortable adds space; compact fits more rows.'), 'data-set-density', density, [['comfortable', A('مريحة', 'Comfortable')], ['compact', A('مضغوطة', 'Compact')]])}
      ${segRow(A('الشريط الجانبي', 'Sidebar'), A('عناوين أو أيقونات فقط. اضغط [ للتبديل.', 'Labels, or icons only. Press [ to switch.'), 'data-set-side', sideRail ? 'rail' : 'labels', [['labels', A('عناوين', 'Labels')], ['rail', A('أيقونات', 'Icons')]])}
      ${segRow(A('اللغة', 'Language'), '', 'data-set-lang', lang, [['ar', '<span lang="ar">العربية</span>'], ['en', '<span lang="en">English</span>']])}</div></section>`;
  }
  function machineSec() {
    const body = readOnly ? `<p class="small muted">${A('الكونسول للقراءة فقط: إعداد الوكلاء على هذا الجهاز غير متاح من هنا.', 'This console is read-only: setting up agents on this machine is not available here.')}</p>` : agentSetupCard();
    return `<section class="setsec setgroup" id="set-machine" aria-labelledby="h-set-mc"><div class="setsec-h"><h2 id="h-set-mc" class="grow">${A('هذا الجهاز', 'This machine')}</h2>${readOnly ? '' : `<button class="btn sm ghost" data-agents-rescan ${setupBusy ? 'disabled' : ''}>${setupBusy === 'rescan' ? A('جارٍ الفحص…', 'Checking…') : A('افحص الجهاز مرة أخرى', 'Rescan this machine')}</button>`}</div>
      <div class="card setcard">${body}<p class="trust tiny" data-subscription-only>${ic('lock')}<span>${A('الوكلاء يدخلون باشتراك Codex أو Claude الخاص بك. لا يوجد حقل لمفتاح API، عن قصد.', 'Agents sign in with your own Codex or Claude subscription. There is no field for an API key, by design.')}</span></p></div></section>`;
  }
  function viewSettings() {
    const nav = [['set-appearance', A('المظهر', 'Appearance')], ['setup-agents', A('الوكلاء', 'Agents')], ['set-project', A('المشروع', 'Project')], ['set-team', A('وضع الفريق', 'Team mode')], ['set-machine', A('هذا الجهاز', 'This machine')], ['set-services', A('متقدم: تعريف الخدمات يدويًا', 'Advanced: define services manually')]];
    const menu = `<nav class="setnav" aria-label="${A('أقسام الإعدادات', 'Settings sections')}">${nav.map(([id, label]) => `<button type="button" class="setnav-item" data-scroll-to="${id}">${label}</button>`).join('')}</nav>`;
    const g = projectGit();
    const team = `<section class="setsec" id="set-team">${!projectOverview || projectOverview.pid !== pid ? `<p class="muted">${A('جارٍ قراءة وضع الفريق…', 'Reading team mode…')}</p>` : projectOverview.error ? `<p class="small warn">${esc(projectOverview.error)}</p>` : gitLine(g)}</section>`;
    let services;
    if (!runtime || runtime.pid !== pid) services = runtimeLoading();
    else if (runtime.error) services = runtimeError();
    // PF-0166: finding services (the analysis, the agent's proposal, suggestions) and editing
    // them live in the Run tab only; here is the one thing Run does not offer: a service typed by hand.
    else services = profileError(runtime.data) + addServicePanel() + stackSection();
    const servicesSec = `<section class="setsec" id="set-services"><div class="setsec-h"><h2>${A('تعريف الخدمات يدويًا', 'Define services manually')}</h2><p class="tiny muted">${A('الإعداد والتشخيص والإصلاح وتعديل أي خدمة موجودة كلها في تبويب «التشغيل». هنا فقط تكتب تعريف خدمة جديدة بنفسك عندما لا يقترحها YallaFlow؛ التعريف لا يشغّل شيئًا.', 'Setup, diagnosis, fixes and editing an existing service are all in the Run tab. Here you only type a new service definition yourself, when YallaFlow does not propose it; defining runs nothing.')} <a href="#/run">${A('افتح «التشغيل»', 'Open Run')} ${fwd()}</a></p></div>${services}</section>`;
    const current = projects.find((x) => x.id === pid);
    const o = projectOverview?.pid === pid ? projectOverview.data : null;
    const projSec = `<section class="setsec" id="set-project"><div class="panel setupsec"><h2 style="font-size:18px">${A('المشروع', 'Project')}</h2>
      <dl class="svcdef"><dt>${A('المجلد', 'Folder')}</dt><dd class="ltr mono">${esc(current?.root ?? '')}</dd>${o ? `<dt>${A('النوع', 'Kind')}</dt><dd>${o.project.kind === 'greenfield' ? A('مشروع جديد (greenfield)', 'New project (greenfield)') : A('مشروع قائم (brownfield)', 'Existing project (brownfield)')}</dd>${o.yallaflowVersion ? `<dt>YallaFlow</dt><dd class="ltr">${esc(o.yallaflowVersion)}</dd>` : ''}` : ''}${consoleReadOnly || current?.kind === 'lane' ? '' : `<dt>${A('الوضع', 'Mode')}</dt><dd data-project-mode="${projectMode()}">${projectMode() === 'monitor' ? A('متابعة فقط', 'Monitor only') : A('إدارة', 'Managed')}${projectMode() === 'manage' && modeAsk !== 'monitor' ? ` <button type="button" class="btn sm ghost" data-mode-switch="monitor">${A('حوّله إلى متابعة فقط…', 'Switch to Monitor only…')}</button>` : ''}</dd>`}</dl>${modeAsk === 'monitor' && projectMode() === 'manage' ? modeConfirm('monitor') : ''}
      <div class="row">${readOnly ? '' : `<button type="button" class="btn sm" data-open-folder="${esc(pid)}">${A('افتح المجلد', 'Open folder')}</button>`}<button type="button" class="btn sm ghost" data-copy="${esc(current?.root ?? '')}" data-copy-what="path">${A('انسخ المسار', 'Copy path')}</button><span class="grow"></span>${consoleReadOnly || !current ? '' : `<button type="button" class="btn sm ghost danger" data-remove-project="${esc(pid)}">${A('أزل من الكونسول', 'Remove from the console')}</button>`}</div>
      <p class="tiny muted">${A('الإزالة من الكونسول لا تحذف أي ملف.', 'Removing it from the console deletes no files.')}</p></div></section>`;
    return projectPage('settings', `<div class="setlayout">${menu}<div class="setbody">${setupGuide()}${appearanceSec()}${agentsSection()}${projSec}${team}${machineSec()}${servicesSec}${devPanel(A('أوامر التشغيل', 'Runtime commands'), RUNTIME_CMDS)}</div></div>`);
  }
  // The add-service form is never redrawn while the developer is using it (PF-0057).
  const rtFormBusy = () => { const form = document.querySelector('[data-rt-form]'); return Boolean(form && (form.contains(document.activeElement) || [...form.querySelectorAll('input:not([type=checkbox])')].some((x) => x.value !== x.defaultValue))); };
  // Splits a typed command into argv (quotes group words; no shell features).
  function argvOf(text) {
    const out = []; let cur = ''; let quote = null; let any = false;
    for (const ch of String(text)) {
      if (quote) { if (ch === quote) quote = null; else cur += ch; }
      else if (ch === '"' || ch === "'") { quote = ch; any = true; }
      else if (/\s/.test(ch)) { if (cur || any) out.push(cur); cur = ''; any = false; }
      else cur += ch;
    }
    if (cur || any) out.push(cur);
    return out;
  }
  async function addService(body) {
    runtimeErr.__add = null;
    try {
      await post(`/api/p/${pid}/runtime/services`, JSON.stringify(body), { 'Content-Type': 'application/json' });
      document.querySelector('[data-rt-form]')?.reset();
      toast(A('أُضيفت الخدمة. راجعها ووثّقها قبل التشغيل.', 'Service added. Review and trust it before starting.'));
    } catch (e) { runtimeErr.__add = e.message; toast(esc(e.message)); }
    await loadRuntime(); render();
  }
  function submitService(form) {
    const d = new FormData(form);
    const list = (v) => String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    addService({ id: String(d.get('id') ?? '').trim(), name: String(d.get('name') ?? '').trim(), kind: String(d.get('kind')), cwd: String(d.get('cwd') ?? '.').trim() || '.', ports: list(d.get('ports')).map(Number), env: list(d.get('env')), local: d.get('local') === 'on', argv: argvOf(d.get('command')) });
  }
  async function runtimeAction(action, id) {
    if (readOnly || runtimeBusy[id]) return;
    let body = {};
    if (action === 'trust') {
      // Trust is bound to the exact configuration shown in the review (PF-0072); a change in
      // between is refused by Core, and nothing is trusted without the review on screen.
      const panel = document.querySelector(`[data-review="${CSS.escape(id)}"]`);
      body = { confirmed: Boolean(panel?.querySelector('[data-trust-input]')?.checked), definitionHash: panel?.dataset.reviewHash ?? '' };
    }
    if (action === 'start-anyway') { body = { skipSetupCheck: true }; action = 'start'; }
    if (action === 'shared-stop' || action === 'shared-restart') {
      body = { confirmedShared: Boolean(document.querySelector(`[data-shared-input="${CSS.escape(id)}"]`)?.checked) };
      action = action === 'shared-stop' ? 'stop' : 'restart';
    }
    runtimeBusy[id] = action; runtimeErr[id] = null; render();
    try {
      const done = await post(`/api/p/${pid}/runtime/${encodeURIComponent(id)}/${action}`, JSON.stringify(body), { 'Content-Type': 'application/json' });
      // PF-0140: Core did not start it because it already runs outside YallaFlow — say so.
      if (action === 'start' && (done?.state ?? done?.result?.state) === 'running-outside') toast(esc(A('تعمل بالفعل خارج YallaFlow، لذلك لم تُشغَّل مرة أخرى.', 'It already runs outside YallaFlow, so it was not started again.')));
      if (action === 'trust') delete runtimeReview[id];
      delete sharedAsk[id];
    } catch (e) {
      if (e.code === 'RUNTIME_SHARED' && e.data?.shared) sharedAsk[id] = { action, reasons: e.data.shared.reasons ?? [], scope: e.data.shared.scope ?? [] };
      // PF-0166: a taken port opens its fix on the card; a missing requirement is already shown there.
      else if (e.code === 'PORT_IN_USE' && e.data?.port) rtFix[id] = { port: e.data.port, owner: e.data.owner ?? null, ownerService: e.data.ownerService ?? null, declaredBy: e.data.declaredBy ?? null, suggestion: e.data.suggestion ?? null };
      else if (e.code === 'RUNTIME_PREREQUISITES') runtimeErr[id] = null;
      else runtimeErr[id] = e.message;
      if (action === 'trust') await loadReview(id);
    }
    runtimeBusy[id] = null;
    await loadRuntime();
    if (runtimeLogs[id]) await loadServiceLogs(id);
    render();
  }
  async function loadServiceLogs(id) {
    try { runtimeLogs[id] = (await api(`/api/p/${pid}/runtime/${encodeURIComponent(id)}/logs?lines=200`)).lines; } catch (e) { runtimeErr[id] = e.message; }
  }
  // While Run or Settings is open, state is re-read every few seconds (a service can crash at any time).
  const RUNTIME_VIEWS = ['run', 'settings'];
  function syncRuntimePolling() {
    const want = RUNTIME_VIEWS.includes(route().v);
    if (want && !runtimeTimer) runtimeTimer = setInterval(async () => { if (Object.values(runtimeBusy).some(Boolean)) return; await Promise.all([loadRuntime(), checkAgentPlan()]); await loadBulkReviews(); if (RUNTIME_VIEWS.includes(route().v) && !document.activeElement?.matches?.('[data-trust-input], [data-shared-input], [data-plan-pick]') && !rtFormBusy()) render(); }, 3000);
    if (!want && runtimeTimer) { clearInterval(runtimeTimer); runtimeTimer = null; }
  }

  // ---------- new project (1.4.0, PF-0057): a four-step stepper ----------
  // 1 Idea → 2 Stack → 3 Environment → 4 Review & create. The plan is created when step 4
  // opens and is immutable; Create sends its full hash (a changed plan is refused). A plan
  // that installs dependencies also needs one explicit acknowledgement (PF-0085). Attachments are listed in
  // the plan by size and SHA-256 and uploaded to the first work item after creation. The
  // server registers the new project in the console; the page then switches to it.
  let wiz = { step: 1, catalog: null, tools: null, form: null, files: [], plan: null, error: null, busy: false, progress: null, acknowledged: false, attach: null, registration: null, ready: null };
  let wizTimer = null;
  // PF-0163: the wizard's choices survive a page reload or a console restart. The draft is kept
  // in this browser only: the typed choices, the step, and the id of the plan being created
  // (never file contents, never a confirmation). A creation is resumed from its saved plan
  // through the same confirmed request as a first try, so the server skips finished steps.
  const WIZ_DRAFT = 'wizardDraft';
  const WIZ_TEXT = { name: 64, description: 4000, requirements: 16000, parent: 4096, stack: 32, environment: 10, customStack: 120, agent: 10 };
  const WIZ_FLAGS = ['git', 'install', 'allowNested', 'noAgent'];
  function cleanWizDraft(raw) {
    if (!raw || typeof raw !== 'object' || !raw.form || typeof raw.form !== 'object') return null;
    const form = {};
    for (const [key, max] of Object.entries(WIZ_TEXT)) if (typeof raw.form[key] === 'string' && raw.form[key].length <= max) form[key] = raw.form[key];
    for (const key of WIZ_FLAGS) if (typeof raw.form[key] === 'boolean') form[key] = raw.form[key];
    if (!Object.keys(form).length) return null;
    const planId = typeof raw.planId === 'string' && /^NP-\d{14}-[0-9a-f]{6}$/.test(raw.planId) ? raw.planId : null;
    return { form, step: raw.step === 'progress' && planId ? 'progress' : [1, 2, 3, 4].includes(raw.step) ? raw.step : 1, planId, acknowledged: raw.acknowledged === true, hadFiles: raw.hadFiles === true };
  }
  // PF-0175: the draft is also kept on this machine (GET/POST /api/new/draft), because browser
  // storage is per port: a console that came back on another port still finds it.
  let serverWizDraft = null;
  const wizDraft = () => cleanWizDraft(store.get(WIZ_DRAFT, null)) ?? cleanWizDraft(serverWizDraft);
  const postWizDraft = (draft) => { if (consoleReadOnly) return; post('/api/new/draft', JSON.stringify({ draft }), { 'Content-Type': 'application/json' }).catch(() => { /* the browser copy stays */ }); };
  function saveWizDraft() {
    if (!wiz.form) return;
    const { files: _files, ...form } = wiz.form;
    const draft = { form, step: wiz.step, planId: wiz.step === 'progress' ? wiz.plan?.id ?? null : null, acknowledged: wiz.acknowledged === true, hadFiles: wiz.files.length > 0, savedAt: new Date().toISOString() };
    store.set(WIZ_DRAFT, draft);
    serverWizDraft = draft;
    postWizDraft(draft);
  }
  const dropWizDraft = () => { store.set(WIZ_DRAFT, null); serverWizDraft = null; postWizDraft(null); };
  async function loadServerWizDraft() {
    if (consoleReadOnly) return;
    try { serverWizDraft = (await api('/api/new/draft')).draft ?? null; } catch { serverWizDraft = null; }
  }
  async function restoreWizard() {
    const draft = wizDraft();
    if (!draft || wiz.form) return;
    wiz.form = { ...wizForm(), ...draft.form };
    wiz.acknowledged = draft.acknowledged;
    wiz.restored = { hadFiles: draft.hadFiles };
    // A reviewed plan is not kept: the review step builds a fresh one, with a fresh tool check.
    wiz.step = draft.step === 'progress' ? 3 : Math.min(draft.step, 3);
    if (draft.step !== 'progress') return;
    try {
      const progress = await api(`/api/new/plans/${draft.planId}`);
      wiz.plan = progress.plan; wiz.progress = progress; wiz.step = 'progress';
      if (progress.running) { if (!wizTimer) wizTimer = setInterval(pollWizard, 1200); }
      else if (progress.outcome?.ok && !wiz.ready) await afterCreate(progress.outcome, { upload: false }); // the files are not in this page any more
    } catch { saveWizDraft(); /* the plan is gone: the choices are kept, the review step makes a new plan */ }
  }
  async function loadWizard() {
    if (!wiz.catalog) { try { wiz.catalog = await api('/api/new/catalog'); } catch (e) { wiz.error = e.message; } }
    if (!consoleReadOnly) { await loadServerWizDraft(); await restoreWizard(); }
  }
  async function loadTools() {
    if (wiz.tools) return;
    try { wiz.tools = await api('/api/new/tools'); } catch { wiz.tools = { tools: [] }; }
    if (route().v === 'new') render();
  }
  // PF-0159: the folder used last time (saved preferences) comes first for a returning user.
  const parentGuess = () => { if (prefs?.lastFolder) return prefs.lastFolder; const root = projects.find((p) => p.id === pid)?.root ?? projects[0]?.root ?? ''; return root.replace(/[\\/][^\\/]+[\\/]?$/, '') || root; };
  const CAT = { fullstack: { ar: 'Full-stack: واجهة وخادم في مشروع واحد', en: 'Full-stack: frontend and server in one project' }, frontend: { ar: 'واجهة فقط (Frontend)', en: 'Frontend only' }, backend: { ar: 'خادم فقط (Backend / API)', en: 'Backend only (API)' }, blank: { ar: 'مع وكيلك', en: 'With your agent' } };
  // PF-0087: the catalog's descriptions in Arabic (the catalog itself stays English for the CLI).
  const STACK_AR = {
    laravel: { fit: 'Full-stack بـ PHP: التوجيه (routing) وقاعدة البيانات (Eloquent) وخيارات تسجيل الدخول والـ queues وصفحات Blade، كلها في إطار عمل واحد.', tradeoffs: 'يحتاج PHP 8.3 أو أحدث وComposer على جهازك (أو Docker لاحقًا). يثبّت مكتباته أثناء الإنشاء، لذلك يستغرق الإنشاء وقتًا أطول ويحتاج إلى إنترنت.' },
    'react-vite': { fit: 'تطبيق React من صفحة واحدة بـ TypeScript وخادم تطوير سريع. تختار الخادم بشكل منفصل.', tradeoffs: 'واجهة فقط: لا خادم ولا قاعدة بيانات ولا تسجيل دخول. تثبيت المكتبات خطوة منفصلة واختيارية.' },
    'vue-vite': { fit: 'تطبيق Vue من صفحة واحدة بـ TypeScript وخادم تطوير سريع. تختار الخادم بشكل منفصل.', tradeoffs: 'واجهة فقط: لا خادم ولا قاعدة بيانات ولا تسجيل دخول. تثبيت المكتبات خطوة منفصلة واختيارية.' },
    nextjs: { fit: 'React مع العرض من جهة الخادم وAPI routes والـ App Router في مشروع Node.js واحد.', tradeoffs: 'Full-stack بـ JavaScript/TypeScript. تُضاف قاعدة البيانات وتسجيل الدخول لاحقًا. تثبيت المكتبات خطوة منفصلة واختيارية.' },
    nestjs: { fit: 'خادم API منظّم بـ Node.js، يتضمن modules وdependency injection والاختبارات جاهزة.', tradeoffs: 'خادم فقط: يحتاج إلى واجهة معه. تُضاف قاعدة البيانات لاحقًا. تثبيت المكتبات خطوة منفصلة واختيارية.' },
    empty: { fit: 'مجلد فارغ فيه YallaFlow: صِف المنتج أولًا، واختر الـ stack مع وكيلك لاحقًا.', tradeoffs: 'لا كود ولا أوامر تُشغَّل. تضيف الـ stack لاحقًا.' }
  };
  const stackText = (c, key) => (lang === 'ar' && STACK_AR[c.id]?.[key]) || c[key];
  const ENV = {
    docker: { t: { ar: 'Docker', en: 'Docker' }, d: { ar: 'سيُسجَّل أنك تريد العمل بـDocker. لن تُنشأ ملفات Docker الآن، وتضبطها لاحقًا من «الإعدادات».', en: 'Records that you want to develop with Docker. No Docker files are created now; you set them up later under Project → Settings.' }, tools: ['docker', 'docker-compose'] },
    local: { t: { ar: 'أدوات على جهازك', en: 'Local tools' }, d: { ar: 'ستشغّل المشروع بالأدوات المثبّتة على جهازك. بعد الإنشاء، تقترح «الإعدادات» أوامر من ملفات المشروع وأنت تراجعها.', en: 'Run the project with tools installed on this machine. After creation, Settings suggests commands from the project files for you to review.' }, tools: ['node', 'npm', 'php', 'composer'] },
    later: { t: { ar: 'أقرّر لاحقًا', en: 'Decide later' }, d: { ar: 'لا يُسجَّل أي شيء عن البيئة الآن. يمكنك ضبطها في أي وقت.', en: 'Nothing about the environment is recorded now. You can configure it at any time.' }, tools: [] }
  };
  const wizForm = () => (wiz.form ??= { name: '', description: '', requirements: '', parent: parentGuess(), stack: 'empty', environment: 'later', git: true, install: false, allowNested: false, agent: preferredAgentId() ?? 'codex', noAgent: false });
  // PF-0086: the agent for the new project. Personal to this machine, so it is not part of the
  // plan; it is saved for the project right after creation. No session starts on its own.
  const AGENT_CHOICE = {
    none: { t: { ar: 'بدون وكيل الآن', en: 'No agent for now' }, d: { ar: 'يمكنك اختياره لاحقًا من «الإعدادات».', en: 'You can choose one later under Project → Settings.' } },
    codex: { t: { ar: 'Codex', en: 'Codex' }, d: { ar: 'باشتراك ChatGPT الخاص بك، بدون مفاتيح API. تبدأ الجلسة من صفحة أول مهمة.', en: 'On your ChatGPT subscription, never API keys. You start the session from the first work item.' } },
    claude: { t: { ar: 'Claude Code (تجريبي)', en: 'Claude Code (experimental)' }, d: { ar: 'باشتراكك في Claude. تشغّله في نافذة الأوامر بالأمر الذي سيظهر، وبعدها تعمل المحادثة من الكونسول.', en: 'On your Claude subscription. You start it in a terminal with the command shown; then the chat works from the console.' } }
  };
  const agentChoices = () => ['none', 'codex', ...(agentsClaudeAvailable ? ['claude'] : [])];
  // PF-0162: a project planned with the agent needs one (a chosen, ready agent), unless the
  // developer ticks the labeled Advanced option. A fixed template needs no agent.
  const agentRequired = (f = wizForm()) => !stackOf(f.stack)?.generator;
  // Ready on this machine right now (the derived machine readiness); null while unknown.
  const machineAgentReady = (k) => { const view = machineInfo?.data?.readiness?.agents?.[k]; return view ? Boolean(view.ready) : null; };
  function agentReady(k) {
    if (k === 'none') return '';
    const known = machineAgentReady(k);
    if (known === true) return `<span class="chip done"><i></i>${A('جاهز على هذا الجهاز', 'ready on this machine')}</span>`;
    // Only the chosen agent asks for attention; another agent's state is a quiet note.
    if (known === false) return wizForm().agent === k ? `<span class="chip wait">${A('غير جاهز — أكمل إعداده بالأسفل', 'not ready — finish its setup below')}</span>` : `<span class="tiny muted">${A('يحتاج إعدادًا على هذا الجهاز', 'needs setup on this machine')}</span>`;
    if (!agentInfo) return '';
    const p = k === 'codex' ? agentInfo.codex : agentInfo.claudeCode;
    if (!p) return '';
    return p.ready ? `<span class="chip done"><i></i>${A('جاهز على هذا الجهاز', 'ready on this machine')}</span>` : `<span class="chip wait" data-tip="${esc((p.problems ?? []).join(' · '))}">${A('غير جاهز — ستجد الحل في الإعداد', 'not ready — Setup shows how to fix it')}</span>`;
  }
  // Same rule as the server: installing dependencies or running package scripts needs an explicit
  // acknowledgement (PF-0085: one checkbox).
  const typedName = (b) => Boolean(b.install) || b.steps.some((st) => st.installsDependencies || st.runsPackageScripts);
  const stackOf = (id) => wiz.catalog?.catalog.find((c) => c.id === id);
  function stepper() {
    const names = [A('الفكرة', 'Idea'), A('التقنية', 'Stack'), A('البيئة', 'Environment'), A('راجع وأنشئ', 'Review & create')];
    const at = typeof wiz.step === 'number' ? wiz.step : 5;
    return `<ol class="stepper">${names.map((n, i) => `<li class="${i + 1 < at ? 'done' : i + 1 === at ? 'now' : ''}" ${i + 1 === at ? 'aria-current="step"' : ''}><span class="sn">${i + 1 < at ? '✓' : i + 1}</span>${n}</li>`).join('')}</ol>`;
  }
  const navRow = (next, { back = true, nextLabel = A('التالي', 'Next') } = {}) => `<div class="row wiznav">${back ? `<button class="btn ghost" type="button" data-wiz-prev>${A('رجوع', 'Back')}</button>` : ''}<span class="grow"></span>${next ? `<button class="btn go" type="submit" ${wiz.busy ? 'disabled' : ''}>${nextLabel}</button>` : ''}</div>`;
  // PF-0158: a generator is not started while a tool it needs is missing. The server enforces
  // this; the page explains it, says how to get each tool on this system, and offers Recheck,
  // an empty project instead, and (only when the generator itself is present) an Advanced override.
  const OS_NAME = { win32: 'Windows', darwin: 'macOS', linux: 'Linux' };
  const HINT_AR = {
    'php-zip': 'نزّل ملف PHP المضغوط (Thread Safe, x64)، فك الضغط، وأضف المجلد إلى PATH.',
    'composer-setup': 'شغّل Composer-Setup.exe (يحتاج PHP مثبّتًا أولًا)، ثم افتح نافذة أوامر جديدة.',
    'php-ini-sqlite': 'في ملف php.ini فعّل السطرين extension=pdo_sqlite و extension=sqlite3.',
    'brew-php-sqlite': 'نسخة PHP من Homebrew تتضمنه؛ أعد تثبيت PHP من Homebrew إن كان ناقصًا.'
  };
  const toolsBlocked = (plan) => Boolean(plan?.tools && !plan.tools.ready && !(wiz.overrideTools && plan.tools.overridable));
  function toolGuide(tool) {
    const g = tool.guidance;
    const how = !g ? '' : `${g.command ? `<span class="row" style="gap:6px;flex-wrap:wrap"><code class="ltr mono">${esc(g.command)}</code><button type="button" class="btn ghost sm" data-copy="${esc(g.command)}" data-copy-what="text">${A('نسخ', 'Copy')}</button>${g.commandNote ? `<span class="tiny muted ltr">(${esc(g.commandNote)})</span>` : ''}</span>` : ''}${(g.steps ?? []).map((step) => `<span class="small">${esc(lang === 'ar' && HINT_AR[g.hint] ? HINT_AR[g.hint] : step)}</span>`).join('')}${g.url ? `<a class="small ltr" href="https://${esc(g.url)}" target="_blank" rel="noopener noreferrer">${esc(g.url)}</a>` : ''}`;
    return `<li data-missing-tool="${esc(tool.name)}"><b class="ltr">${esc(tool.name)}</b> <span class="chip wait">${A('غير موجود', 'not found')}</span>${tool.problem ? `<span class="small" dir="auto">${esc(tool.problem)}</span>` : tool.note ? `<span class="tiny muted ltr">${esc(tool.note)}</span>` : ''}${how ? `<span class="toolhow">${how}</span>` : ''}</li>`;
  }
  function toolsBlock(plan) {
    const t = plan.tools;
    if (!t || t.ready) return '';
    const os = OS_NAME[t.platform] ?? t.platform;
    const gitMissing = t.missing.some((tool) => tool.name === 'git');
    return `<section class="errbar data toolsblock" role="alert" data-wiz-tools style="margin-top:12px"><b>${A('هذه الخطة تحتاج أدوات غير موجودة على هذا الجهاز', 'This plan needs tools that are not on this machine')}</b>
      <p class="small">${A(`لن يبدأ الإنشاء قبل توفّرها، ولم يُنشأ أي شيء. ثبّتها بنفسك (YallaFlow لا يثبّت شيئًا)، ثم اضغط «افحص مرة أخرى». الإرشادات لنظام ${os}:`, `Creation does not start until they are available, and nothing was created. Install them yourself (YallaFlow installs nothing), then press Recheck. Guidance for ${os}:`)}</p>
      <ul class="small toolslist">${t.missing.map(toolGuide).join('')}</ul>
      <p class="tiny muted">${t.platform === 'win32' ? A('بعد التثبيت اضغط «افحص مرة أخرى»: يقرأ YallaFlow قيمة PATH المحدّثة دون إعادة تشغيل الكونسول. إذا ظلت الأداة غير ظاهرة، افتح نافذة أوامر جديدة وشغّل الكونسول منها.', 'After installing, press Recheck: YallaFlow reads the updated PATH without restarting the console. If the tool is still not found, open a new terminal and start the console from it.') : A('بعد التثبيت أعد تشغيل الكونسول من نافذة أوامر جديدة حتى يرى PATH المحدّث.', 'After installing, restart the console from a new terminal so it sees the updated PATH.')}</p>
      <div class="row" style="flex-wrap:wrap"><button type="button" class="btn sm" data-wiz-recheck ${wiz.busy ? 'disabled' : ''}>${wiz.busy ? A('جارٍ الفحص…', 'Checking…') : A('افحص مرة أخرى', 'Recheck')}</button>${gitMissing ? `<button type="button" class="btn ghost sm" data-wiz-nogit ${wiz.busy ? 'disabled' : ''}>${A('تابع بدون Git', 'Continue without Git')}</button>` : ''}${plan.body.generator ? `<button type="button" class="btn ghost sm" data-wiz-empty ${wiz.busy ? 'disabled' : ''}>${A('أنشئ مشروعًا فارغًا بدلًا من ذلك', 'Create an empty project instead')}</button>` : ''}</div>
      ${gitMissing ? `<p class="tiny muted">${A('بدون Git يُنشأ المشروع دون مستودع؛ يمكنك تهيئة Git لاحقًا من صفحة المشروع.', 'Without Git the project is created with no repository; you can initialize Git later from the project page.')}</p>` : ''}${plan.body.generator ? `<p class="tiny muted">${A('المشروع الفارغ لا يحتاج أدوات التقنية: وكيلك يجهّزها في أول مهمة بعد موافقتك.', 'An empty project needs none of the stack\'s tools: your agent sets the stack up in the first work item, after you approve how.')}</p>` : ''}
      <details class="small" ${wiz.overrideTools ? 'open' : ''}><summary>${A('متقدم', 'Advanced')}</summary>${t.overridable
        ? `<label class="small optin"><input type="checkbox" name="overrideMissingTools" ${wiz.overrideTools ? 'checked' : ''}> ${A('شغّل المولّد على أي حال. قد يفشل الإنشاء أو يكتمل ناقصًا، وكل الفحوص والتأكيدات الأخرى تبقى كما هي.', 'Run the generator anyway. Creation may fail or finish incomplete; every other check and confirmation still applies.')}</label>`
        : `<p class="small muted">${A('لا يمكن التجاوز هنا: برنامج لازم لتنفيذ الخطة نفسه غير موجود (المولّد أو Git)، فلا يوجد ما يُشغَّل.', 'No override here: a program the plan itself runs (the generator, or Git) is missing, so there is nothing to run.')}</p>`}</details></section>`;
  }
  // PF-0162: the chosen agent is not ready on this machine: its setup, in place (the same card
  // as Settings → Agents). Nothing is shown for a ready agent, so a returning user sees no setup.
  function wizAgentSetup(f) {
    if (f.agent === 'none' || machineAgentReady(f.agent) !== false) return '';
    return `<div class="wizagentsetup" data-wiz-agent-setup="${esc(f.agent)}"><p class="small"><b>${A(`${f.agent === 'claude' ? 'Claude Code' : 'Codex'} غير جاهز على هذا الجهاز بعد.`, `${f.agent === 'claude' ? 'Claude Code' : 'Codex'} is not ready on this machine yet.`)}</b> ${A('أكمل الخطوات التالية ثم تابع. YallaFlow لا يثبّت شيئًا ولا يسجّل الدخول دون موافقتك.', 'Finish the steps below, then continue. YallaFlow installs nothing and signs in to nothing without your approval.')}</p>${agentSetupCard()}</div>`;
  }
  // PF-0191 (stage 6): the New project page — a Control Room+ head with the two ways to add a
  // project, the existing wizard (every step, field and confirmation unchanged) and, beside it,
  // what happens. The wizard's own markup is newBody().
  function viewNew() {
    const head = `<div class="phead"><div class="ph-l"><nav class="crumb" aria-label="${A('مسار التنقل', 'Breadcrumb')}"><a href="#/projects">${A('الرئيسية', 'Home')}</a><span aria-hidden="true">/</span><span>${A('مشروع جديد', 'New project')}</span></nav><h1 id="page-h">${A('مشروع جديد', 'New project')}</h1><p class="sub">${A('صِف ما ستبنيه، واختر التقنية والبيئة، وراجع، ثم أنشئ. ينشئ YallaFlow مجلدًا جديدًا فقط، ولا يكتب أبدًا فوق أي شيء موجود.', 'Describe what you are building, choose the stack and environment, review, then create. YallaFlow only creates a new folder; it never overwrites anything.')}</p></div>${readOnly ? '' : `<div class="ph-act"><div class="seg" role="group" aria-label="${A('أضف مشروعًا', 'Add a project')}"><span class="segb" aria-current="page" aria-pressed="true">＋ ${A('مشروع جديد', 'New project')}</span><button type="button" class="segb" data-folder-open="existing">⊞ ${A('مجلد موجود', 'Existing folder')}</button></div></div>`}</div>`;
    if (readOnly) return head + `<section class="card empty-s"><p>${A('هذا الكونسول للقراءة فقط.', 'This console is read-only.')}</p></section>`;
    const step = (n, t, d) => `<li><span class="wh-n">${n}</span><div><b>${t}</b><span class="tiny muted">${d}</span></div></li>`;
    const side = `<aside class="newside card" aria-labelledby="h-wh"><h2 id="h-wh">${A('ماذا يحدث', 'What happens')}</h2><ol class="wh">${step(1, A('مجلد جديد فيه مساحة عمل YallaFlow', 'A new folder with a YallaFlow workspace'), A('لا شيء خارج المجلد الذي تختاره.', 'Nothing outside the folder you choose.'))}${step(2, A('وكيلك يقترح أول عمل', 'Your agent proposes the first work'), A('توافق على الخطة قبل كتابة أي كود.', 'You approve the plan before code is written.'))}${step(3, A('الذاكرة تبدأ من هدفك', 'Memory starts from your intent'), A('بلا فحص: المشروع الجديد ليس فيه ما يُقرأ بعد.', 'No scan: a new project has nothing to read yet.'))}</ol><p class="trust tiny">${A('الوكلاء يعملون باشتراك Codex أو Claude الخاص بك — بلا مفتاح API أبدًا.', 'Agents use your Codex or Claude subscription — never an API key.')}</p></aside>`;
    return `${head}<div class="newgrid"><div class="newmain">${newBody()}</div>${side}</div>`;
  }
  function newBody() {
    const head = '';
    if (!wiz.catalog) return head + (wiz.error ? `<section class="errbar" role="alert"><p>${esc(wiz.error)}</p></section>` : `<p class="muted">${A('جارٍ التحميل…', 'Loading…')}</p>`);
    const restoredNote = wiz.restored && typeof wiz.step === 'number' ? `<p class="small muted wizrestored" data-wiz-restored>↺ ${A('استعدنا اختياراتك السابقة.', 'Your previous choices were restored.')}${wiz.restored.hadFiles ? ` ${A('المرفقات لا تُحفظ في المتصفح: اخترها مرة أخرى.', 'Attachments are not kept in the browser: pick them again.')}` : ''} <button type="button" class="linkbtn" data-wiz-reset>${A('ابدأ من جديد', 'Start over')}</button></p>` : '';
    const err = restoredNote + (wiz.error ? `<section class="errbar" role="alert" style="margin-bottom:12px"><p class="small" style="white-space:pre-wrap">${esc(wiz.error)}</p></section>` : '');
    const f = wizForm();
    if (wiz.step === 1) {
      const files = wiz.files.map((x, i) => `<li><span class="ltr">${esc(x.name)}</span> <span class="tiny muted">${size(x.size)}</span> <button type="button" class="btn ghost sm" data-wiz-unfile="${i}" aria-label="${A('أزل', 'Remove')} ${esc(x.name)}">✕</button></li>`).join('');
      return head + stepper() + err + `<form class="panel wizform" data-wiz-step="1" data-keep="wiz-1" novalidate>
        <label>${A('اسم المشروع', 'Project name')} <span class="tiny muted">${A('(حروف إنجليزية وأرقام و . _ -)', '(letters, digits, . _ -)')}</span><input class="ltr" name="name" required pattern="[A-Za-z0-9][A-Za-z0-9._-]{0,63}" value="${esc(f.name)}" autocomplete="off"></label>
        <label>${A('ماذا تريد أن تبني؟', 'What do you want to build?')}<textarea name="description" rows="3" maxlength="4000" placeholder="${A('مثلًا: دفتر ملاحظات مشترك للفرق الصغيرة يحفظ محاضر الاجتماعات.', 'For example: a shared notebook for small teams to keep meeting notes.')}">${esc(f.description)}</textarea></label>
        <details ${f.requirements ? 'open' : ''}><summary class="small">${A('متطلبات وسياق (اختياري)', 'Requirements and context (optional)')}</summary><textarea name="requirements" rows="5" maxlength="16000" placeholder="${A('المزايا المطلوبة، المستخدمين، القيود…', 'Features, users, constraints…')}">${esc(f.requirements)}</textarea></details>
        <fieldset><legend>${A('مرفقات (اختياري)', 'Attachments (optional)')}</legend><p class="tiny muted">${A('BRD أو Word أو PDF أو صور. تُرفق بأول مهمة بعد الإنشاء، مطابقةً لما راجعته.', 'A BRD, Word, PDF or screenshots. They are attached to the first work item after creation, matched to what you reviewed.')}</p>
          <input type="file" multiple accept="${ACCEPT}" data-wiz-files>${files ? `<ul class="wizfiles">${files}</ul>` : ''}</fieldset>
        <fieldset><legend>${A('المكان', 'Location')}</legend><div class="row"><span class="ltr mono grow wizpath">${esc(f.parent || A('لم تختر بعد', 'not chosen yet'))}</span><button class="btn sm" type="button" data-folder-open="parent">${A('اختر مجلدًا', 'Choose folder')}</button></div>
          <p class="tiny muted">${A('سيُنشأ المشروع في:', 'The project will be created at:')} <span class="ltr mono">${esc(f.parent && f.name ? `${f.parent.replace(/[\\/]$/, '')}/${f.name}` : '—')}</span></p>
          <details class="small"><summary>${A('اكتب المسار بنفسك (متقدم)', 'Type the path yourself (advanced)')}</summary><input class="ltr" name="parent" value="${esc(f.parent)}" autocomplete="off" aria-label="${A('المجلد الأب', 'Parent folder')}"></details></fieldset>
        ${navRow(true, { back: false })}</form>`;
    }
    if (wiz.step === 2) {
      // PF-0162: the normal path is a project planned with the agent (it starts empty). The
      // fixed templates still exist, as a labeled Advanced choice that needs no agent.
      const group = (cat) => {
        const list = wiz.catalog.catalog.filter((c) => (c.category ?? 'blank') === cat);
        if (!list.length) return '';
        const picked = (id) => (f.customStack ? id === 'custom' : f.stack === id);
        const custom = cat === 'blank' ? `<label class="stackcard ${picked('custom') ? 'on' : ''}"><input type="radio" name="wiz-stack" value="custom" ${picked('custom') ? 'checked' : ''}><b>${A('شيء آخر', 'Something else')}</b><span class="tiny muted">${A('اكتب الـ stack الذي تريده', 'name the stack you want')}</span><span class="small">${A('مثلًا Flutter أو Django أو FastAPI. يبدأ المشروع فارغًا، ويجهّز وكيلك الـ stack في أول مهمة بعد أن توافق على طريقته.', 'For example Flutter, Django or FastAPI. The project starts empty, and your agent sets the stack up in the first work item after you approve how.')}</span><input class="ltr" name="customStack" maxlength="120" placeholder="Flutter" value="${esc(f.customStack ?? '')}" aria-label="${A('الـ stack الذي تريده', 'The stack you want')}"><span class="tiny muted">⚖ ${A('لا تُشغَّل أي أوامر وقت الإنشاء.', 'No command runs at creation.')}</span></label>` : '';
        return `<fieldset class="stackgroup"><legend>${L(CAT[cat])}</legend><div class="stackgrid">${list.map((c) => `<label class="stackcard ${picked(c.id) ? 'on' : ''}"><input type="radio" name="wiz-stack" value="${esc(c.id)}" ${picked(c.id) ? 'checked' : ''}><b>${c.id === 'empty' ? A('خطّطه مع وكيلك', 'Plan it with your agent') : esc(c.label)}</b>${c.id === 'empty' ? `<span class="chip active tiny">${A('الموصى به', 'recommended')}</span>` : ''}<span class="tiny muted">${esc(c.stack.join(' · ') || A('بدون كود', 'no code'))}</span>${c.fit ? `<span class="small">${esc(stackText(c, 'fit'))}</span>` : ''}${c.tradeoffs ? `<span class="tiny muted">⚖ ${esc(stackText(c, 'tradeoffs'))}</span>` : ''}<span class="row tiny">${c.network ? `<span class="chip wait">${A('يحتاج إنترنت', 'needs network')}</span>` : ''}</span></label>`).join('')}${custom}</div></fieldset>`;
      };
      const templated = Boolean(stackOf(f.stack)?.generator) && !f.customStack;
      return head + stepper() + err + `<form class="panel wizform" data-wiz-step="2" data-keep="wiz-2">
        <p class="small">${A('الطريق المعتاد: يبدأ المشروع فارغًا، ووكيلك يقترح التقنية ويجهّزها في أول مهمة بعد موافقتك. يمكنك تغيير الاختيار حتى تأكيد الإنشاء.', 'The usual way: the project starts empty, and your agent proposes the stack and sets it up in the first work item, after you approve. You can change this until you confirm creation.')}</p>
        <div data-stack-agent>${group('blank')}</div>
        <details class="advstacks" data-stack-advanced ${templated ? 'open' : ''}><summary class="small"><b>${A('متقدم: توليد كود مبدئي من قالب ثابت', 'Advanced: generate starter code from a fixed template')}</b> <span class="tiny muted">${A('(بدون وكيل)', '(no agent needed)')}</span></summary>
          <p class="tiny muted">${A('مولّدات رسمية بإصدارات محددة تعمل على جهازك مباشرة، وتحتاج أدواتها مثبّتة (مثل PHP وComposer أو Node.js). مناسب إن كنت تعرف التقنية التي تريدها.', 'Official generators at pinned versions run directly on this machine and need their tools installed (such as PHP and Composer, or Node.js). For when you already know the stack you want.')}</p>
          ${['fullstack', 'frontend', 'backend'].map(group).join('')}</details>
        ${navRow(true)}</form>`;
    }
    if (wiz.step === 3) {
      loadTools();
      if (!agentInfo && !wiz.agentsLoading) { wiz.agentsLoading = true; loadAgentInfo().then(() => { if (route().v === 'new') render(); }); }
      const st = stackOf(f.stack);
      const tool = (id) => wiz.tools?.tools.find((t) => t.id === id);
      const toolChips = (ids) => ids.map((id) => { const t = tool(id); return !wiz.tools ? `<span class="tag">${esc(id)} …</span>` : `<span class="chip ${t?.found ? 'done' : 'wait'}" title="${esc(t?.version ?? '')}"><i></i>${esc(id)} ${t?.found ? `<span class="ltr tiny">${esc((/\d+(?:\.\d+){1,2}/.exec(t.version) ?? [A('موجود', 'found')])[0])}</span>` : A('غير موجود', 'not found')}</span>`; }).join(' ');
      const envs = ['docker', 'local', 'later'].map((k) => `<label class="stackcard ${f.environment === k ? 'on' : ''}"><input type="radio" name="wiz-env" value="${k}" ${f.environment === k ? 'checked' : ''}><b>${L(ENV[k].t)}</b><span class="small">${L(ENV[k].d)}</span>${ENV[k].tools.length ? `<span class="row tiny">${toolChips(ENV[k].tools)}</span>` : ''}</label>`).join('');
      // PF-0143 (G1): Laravel needs PHP's SQLite driver for its generated .env, checked before creation.
      const sqlite = st?.id === 'laravel' && wiz.tools && tool('php')?.found ? tool('pdo_sqlite') : null;
      const laravelNote = sqlite ? `<p class="small" style="margin-top:6px">${toolChips(['php', 'composer', 'pdo_sqlite'])}</p>${sqlite.found ? '' : `<p class="small warn">${A('PHP لديك لا يتضمن درايفر SQLite (pdo_sqlite)، وملف .env الذي ينشئه Laravel يستخدم SQLite، لذلك سيفشل أول migration بالخطأ «could not find driver». ثبّته أولًا إذا كنت ستعمل محليًا:', 'Your PHP has no SQLite driver (pdo_sqlite), and the .env Laravel generates uses SQLite, so the first migration fails with "could not find driver". Install it first if you work locally:')} <span class="ltr mono">sudo apt install php-sqlite3</span> <span class="tiny muted">(${A('Debian/Ubuntu؛ غيّرها حسب نظامك', 'Debian/Ubuntu; adjust for your system')})</span></p>`}` : '';
      return head + stepper() + err + `<form class="panel wizform" data-wiz-step="3" data-keep="wiz-3">
        <fieldset><legend>${A('بيئة التطوير', 'Development environment')}</legend><div class="stackgrid">${envs}</div>${laravelNote}<p class="tiny muted">${A('يفحص YallaFlow الأدوات فقط، ولا يثبّت أو يشغّل أي شيء.', 'YallaFlow only checks for tools; it installs and runs nothing.')}</p></fieldset>
        <fieldset><legend>Git</legend><label class="small"><input type="checkbox" name="git" ${f.git ? 'checked' : ''}> ${A('أنشئ مستودع Git محليًا', 'Initialize a local Git repository')} ${toolChips(['git'])}</label>
          <p class="tiny muted">${A('ينفّذ git init فقط: بدون remote ولا commit ولا push. ربطه بـGitHub أو غيره خطوة منفصلة تقوم بها أنت.', 'Runs git init only: no remote, no commit, no push. Connecting it to GitHub or another remote is a separate step you take yourself.')}</p></fieldset>
        ${st?.install ? `<fieldset><legend>${A('المكتبات', 'Dependencies')}</legend><label class="small"><input type="checkbox" name="install" ${f.install ? 'checked' : ''}> ${A('ثبّت المكتبات بعد الإنشاء', 'Install dependencies after creation')} <span class="ltr tiny mono">${esc(st.install.join(' '))}</span></label><p class="tiny muted">${A('يحتاج إنترنت ويشغّل سكريبتات الحزم، لذلك ستؤكده قبل الإنشاء.', 'Needs the network and runs package scripts, so you will confirm it before creation.')}</p></fieldset>` : ''}
        <fieldset><legend>${A('الوكيل', 'Agent')}</legend><div class="stackgrid">${agentChoices().filter((k) => k !== 'none' || !agentRequired(f)).map((k) => `<label class="stackcard ${f.agent === k ? 'on' : ''}"><input type="radio" name="wiz-agent" value="${k}" ${f.agent === k ? 'checked' : ''}><b>${L(AGENT_CHOICE[k].t)}</b><span class="small">${L(AGENT_CHOICE[k].d)}</span><span class="row tiny">${agentReady(k)}${k !== 'none' && preferredAgentId() === k ? `<span class="chip active" data-usual-agent="${k}">${A('وكيلك المعتاد', 'your usual agent')}</span>` : ''}</span></label>`).join('')}</div><p class="tiny muted">${A('يُحفظ الاختيار لهذا المشروع على هذا الجهاز فقط. يُربط الوكيل، ولا تبدأ أي جلسة تلقائيًا.', 'The choice is saved for this project on this machine only. The agent is connected; no session starts on its own.')}</p>${agentRequired(f) ? `<details class="small" data-agent-advanced ${f.noAgent ? 'open' : ''}><summary>${A('متقدم', 'Advanced')}</summary><label class="small optin"><input type="checkbox" name="noAgent" ${f.noAgent ? 'checked' : ''}> ${A('أكمل بدون وكيل جاهز. يُنشأ المشروع، وتختار الوكيل أو تجهّزه لاحقًا من «الإعدادات»؛ لن يجهّز أحد التقنية حتى ذلك الحين.', 'Continue without a ready agent. The project is created, and you choose or set up the agent later under Settings; nothing sets the stack up until then.')}</label><label class="small optin"><input type="checkbox" name="allowNested" ${f.allowNested ? 'checked' : ''}> ${A('اسمح بمشروع داخل مستودع موجود', 'Allow a project inside an existing repository')}</label></details>` : ''}${wizAgentSetup(f)}</fieldset>
        ${agentRequired(f) ? '' : `<details class="small"><summary>${A('متقدم', 'Advanced')}</summary><label class="small optin"><input type="checkbox" name="allowNested" ${f.allowNested ? 'checked' : ''}> ${A('اسمح بمشروع داخل مستودع موجود', 'Allow a project inside an existing repository')}</label></details>`}
        ${navRow(true, { nextLabel: wiz.busy ? A('جارٍ تجهيز الخطة…', 'Preparing the plan…') : A('راجع', 'Review') })}</form>`;
    }
    const plan = wiz.plan;
    if (!plan) return head + stepper() + err + `<section class="panel"><p class="muted">${A('جارٍ تجهيز الخطة…', 'Preparing the plan…')}</p>${navRow(false)}</section>`;
    const b = plan.body;
    const envText = b.environment ? L(ENV[b.environment].t) : L(ENV.later.t);
    const will = [
      A(`مجلد جديد: ${b.destination}`, `A new folder: ${b.destination}`),
      b.generator ? A(`كود مبدئي من ${b.generator.package}@${b.generator.version}`, `Starter code from ${b.generator.package}@${b.generator.version}`) : A('بدون كود (مشروع فارغ)', 'No code (an empty project)'),
      ...(b.install ? [A('تثبيت المكتبات', 'Dependency install')] : []),
      A('سجلات YallaFlow للمشروع كمشروع جديد', 'YallaFlow records for the project, as a new project'),
      ...(b.git ? [A('مستودع Git محلي (بدون commit)', 'A local Git repository (no commit)')] : []),
      A('أول مهمة بوصفك، غير مفعّلة', 'A first work item with your description, not activated'),
      ...(b.attachments?.length ? [A(`${b.attachments.length} مرفق على أول مهمة`, `${b.attachments.length} attachment(s) on the first work item`)] : [])
    ];
    const wont = [A('لا يُكتب فوق أي شيء موجود', 'Nothing existing is overwritten'), A('لا remote ولا commit ولا push', 'No remote, commit or push'), (wizForm().agent ?? 'none') === 'none' ? A('لا تعمل أي خدمات ولا يبدأ أي وكيل', 'No services run and no agent starts') : A('لا تعمل أي خدمات، ويُربط الوكيل فقط ولا يبدأ جلسة تلقائيًا', 'No services run; the agent is connected but starts no session on its own'), ...(b.environment === 'docker' ? [A('لا توجد ملفات Docker بعد', 'No Docker files yet')] : [])];
    const steps = b.steps.map((st) => st.argv ? `<li><span class="ltr mono">${esc(JSON.stringify(st.argv))}</span> ${st.network ? `<span class="chip wait">${A('إنترنت', 'network')}</span>` : ''}${st.installsDependencies ? `<span class="chip wait">${A('يثبّت مكتبات', 'installs dependencies')}</span>` : ''}${st.runsPackageScripts ? `<span class="chip wait">${A('يشغّل سكريبتات', 'runs scripts')}</span>` : ''}</li>` : `<li class="muted">${esc(st.note ?? st.id)}</li>`).join('');
    const prereq = b.prerequisites.map((p) => `<li>${esc(p.name)}: ${p.found ? `<span class="ltr">${esc(p.version || 'found')}</span>` : `<b style="color:var(--clay)">${A('غير موجود — ثبّته أولًا', 'not found — install it first')}</b>${p.note ? ` <span class="tiny muted ltr">${esc(p.note)}</span>` : ''}`}</li>`).join('');
    const summary = `<section class="panel"><h2 style="font-size:18px">${A('ملخص', 'Summary')}</h2>
      <dl class="svcdef"><dt>${A('المشروع', 'Project')}</dt><dd class="ltr">${esc(b.name)}</dd>
      <dt>${A('الهدف', 'Purpose')}</dt><dd>${b.intent?.description ? esc(b.intent.description) : `<span class="muted">${A('لم يُوصف بعد — ستحدده مع وكيلك', 'not described yet — you will define it with your agent')}</span>`}</dd>
      <dt>${A('المكان', 'Location')}</dt><dd class="ltr mono">${esc(b.destination)}</dd>
      <dt>${A('التقنية', 'Stack')}</dt><dd>${esc(planStackLabel(b))}</dd>
      <dt>${A('البيئة', 'Environment')}</dt><dd>${envText}${b.environment === 'docker' ? ` <span class="tiny muted">(${A('مخططة', 'planned')})</span>` : ''}</dd>
      <dt>Git</dt><dd>${b.git ? A('مستودع محلي جديد', 'a new local repository') : A('لا', 'no')}</dd>
      <dt>${A('الوكيل', 'Agent')}</dt><dd>${L(AGENT_CHOICE[wizForm().agent ?? 'none'].t)}</dd>
      ${b.intent?.requirements ? `<dt>${A('المتطلبات', 'Requirements')}</dt><dd><div class="brief clamp3"><p>${esc(b.intent.requirements)}</p></div></dd>` : ''}
      ${b.attachments?.length ? `<dt>${A('المرفقات', 'Attachments')}</dt><dd>${b.attachments.map((a) => `<span class="ltr tag">${esc(a.name)}</span>`).join(' ')}</dd>` : ''}</dl>
      <div class="twocol" style="margin-top:12px"><div><h3 style="font-size:15px">${A('سيُنشأ', 'Will be created')}</h3><ul class="small">${will.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div><div><h3 style="font-size:15px">${A('لن يحدث', 'Will not happen')}</h3><ul class="small">${wont.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      ${wiz.step === 4 ? toolsBlock(plan) : ''}
      <details style="margin-top:12px"><summary class="small">${A('تفاصيل تقنية', 'Technical details')}</summary><ol class="wizsteps">${steps}</ol>${prereq ? `<ul class="small">${prereq}</ul>` : ''}<p class="tiny muted ltr">plan ${esc(plan.id)} · sha256 ${esc(plan.hash)}</p></details></section>`;
    if (wiz.step === 4) {
      return head + stepper() + err + summary + `<form class="panel" data-wiz-create data-keep="wiz-4" style="margin-top:12px">
        ${typedName(b) ? `<label class="small optin"><input type="checkbox" name="acknowledgeScripts" required ${wiz.acknowledged ? 'checked' : ''}> <b>${A('أفهم أن هذه الخطة ستنزّل مكتبات وتشغّل سكريبتات على جهازي', 'I understand this plan downloads dependencies and runs scripts on this machine')}</b></label><p class="tiny muted">${esc(scriptTools(b))}</p>` : `<p class="small">${A('عندما تضغط «أنشئ المشروع»، ينفّذ YallaFlow الخطة أعلاه بالضبط. إذا تغيّرت، يُرفض الإنشاء.', 'When you press Create the project, YallaFlow carries out exactly the plan above. If it changed, creation is refused.')}</p>`}
        <div class="row wiznav"><button class="btn ghost" type="button" data-wiz-prev>${A('رجوع', 'Back')}</button><span class="grow"></span><button class="btn go" type="submit" data-wiz-create-btn ${wiz.busy || (typedName(b) && !wiz.acknowledged) || toolsBlocked(plan) ? 'disabled' : ''}>${A('أنشئ المشروع', 'Create the project')}</button></div></form>`;
    }
    // Progress and outcome.
    const pr = wiz.progress;
    const stepState = (id) => pr?.plan?.progress?.steps?.[id]?.status ?? 'pending';
    const LABEL = { generate: b.generator ? A('توليد المشروع', 'Generate the project') : A('تجهيز المجلد', 'Prepare the folder'), promote: b.generator ? A('نقله للمكان النهائي', 'Move it into place') : A('إنشاء مجلد المشروع', 'Create the project folder'), install: A('تثبيت المكتبات', 'Install dependencies'), init: A('تهيئة YallaFlow', 'Initialize YallaFlow'), 'git-init': A('إنشاء مستودع Git', 'Initialize Git'), 'first-work': A('أول مهمة', 'First work item') };
    const outcome = pr?.outcome;
    // PF-0090: a progress bar with each step's state. The console's own finishing steps
    // (adding the project, connecting the agent) follow the plan's steps.
    const tracked = b.steps.filter((st) => LABEL[st.id]).map((st) => ({ id: st.id, label: LABEL[st.id], state: stepState(st.id), at: pr?.plan?.progress?.steps?.[st.id]?.at ?? null, slow: st.installsDependencies }));
    const planDone = Boolean(outcome?.ok);
    const regState = !planDone ? 'pending' : (wiz.registration ?? outcome.registration)?.ok ? 'done' : 'failed';
    tracked.push({ id: 'register', label: A('إضافته للكونسول وفحص الـ stack', 'Add it to the console and scan the stack'), state: outcome?.error ? 'pending' : regState });
    if ((wizForm().agent ?? 'none') !== 'none') tracked.push({ id: 'agent', label: A('ربط الوكيل', 'Connect the agent'), state: wiz.ready ? (wiz.ready.agentSaved ? 'done' : 'failed') : 'pending' });
    const doneN = tracked.filter((t) => t.state === 'done').length;
    const pct = Math.round((doneN / tracked.length) * 100);
    const failed = Boolean(outcome?.error) || tracked.some((t) => t.state === 'failed');
    const lastLog = String(pr?.log ?? '').split('\n').map((x) => x.trim()).filter(Boolean).at(-1) ?? '';
    const mark = { done: '✓', running: '◐', failed: '✕', pending: '○' };
    const list = tracked.map((t) => `<li data-wiz-step="${t.id}" data-state="${esc(t.state)}"><span class="wsm" aria-hidden="true">${mark[t.state] ?? '○'}</span><span class="grow">${esc(t.label)}${t.state === 'running' && t.slow ? ` <span class="tiny muted">${A('— قد يستغرق هذا بضع دقائق', '— this can take a few minutes')}</span>` : ''}${t.state === 'running' && t.at ? ` <span class="tiny muted">(${A('بدأت', 'started')} ${ago(t.at)})</span>` : ''}</span><span class="tiny muted">${{ done: A('اكتملت', 'done'), running: A('تعمل', 'running'), failed: A('توقفت', 'stopped'), pending: A('لم تبدأ', 'waiting') }[t.state] ?? ''}</span></li>`).join('');
    const bar = `<div class="wizbar ${failed ? 'fail' : doneN === tracked.length ? 'ok' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${tracked.length}" aria-valuenow="${doneN}" aria-label="${A('تقدّم الإنشاء', 'Creation progress')}"><i style="width:${pct}%"></i></div><p class="small row"><b>${A(`${doneN} من ${tracked.length} خطوات`, `${doneN} of ${tracked.length} steps`)}</b><span class="muted">${pct}%</span>${!failed && doneN < tracked.length ? `<span class="muted">${A(`المتبقي ${tracked.length - doneN}`, `${tracked.length - doneN} left`)}</span>` : ''}</p>${lastLog && !planDone && !failed ? `<p class="tiny muted ltr mono wizlast">${esc(lastLog.slice(0, 200))}</p>` : ''}`;
    let result = '';
    if (outcome?.ok) {
      const attachLine = wiz.attach ? `<ul class="small">${wiz.attach.map((x) => `<li>${x.ok ? '✓' : '⚠'} <span class="ltr">${esc(x.name)}</span>${x.ok ? '' : ` — ${esc(x.error)}`}</li>`).join('')}</ul>${wiz.attach.some((x) => !x.ok) ? `<button class="btn sm" data-wiz-reattach>${A('أعد رفع المرفقات', 'Retry attachments')}</button> <span class="tiny muted">${A('أو اخترها مرة أخرى:', 'or pick them again:')}</span> <input type="file" multiple accept="${ACCEPT}" data-wiz-refiles>` : ''}` : '';
      const reg = wiz.registration ?? outcome.registration;
      const agentName = { codex: 'Codex', claude: 'Claude Code' }[wizForm().agent] ?? null;
      const made = [
        // PF-0194: paths and IDs are isolated left-to-right, so a leading "/" stays in place in Arabic.
        `${A('المجلد:', 'Folder:')} <bdi dir="ltr">${esc(outcome.destination)}</bdi>`,
        esc(A(`التقنية: ${planStackLabel(b)}`, `Stack: ${planStackLabel(b)}`)),
        ...(outcome.workId ? [A(`أول مهمة: <bdi dir="ltr">${esc(outcome.workId)}</bdi> بوصفك`, `First work item: <bdi dir="ltr">${esc(outcome.workId)}</bdi> with your description`)] : []),
        ...(agentName && wiz.ready?.agentSaved ? [esc(A(`الوكيل: ${agentName} مرتبط (لم تبدأ أي جلسة)`, `Agent: ${agentName} connected (no session started)`))] : [])
      ];
      result = `<section class="panel wizready" data-wiz-done style="margin-top:12px"><h2 style="font-size:20px">${A('المشروع جاهز ✓', 'The project is ready ✓')}</h2><ul class="small">${made.map((x) => `<li>${x}</li>`).join('')}</ul>${attachLine}
        ${reg?.ok ? (wiz.ready ? `<p class="small">${A('الخطوة التالية: افتح المشروع، وستجد «ابدأ من هنا» في الأعلى.', 'Next: open the project; «Start here» is at the top.')}</p><div class="row"><button class="btn go" data-wiz-open="${esc(reg.id)}">${A('افتح المشروع وابدأ', 'Open the project and start')}</button></div>${wizTeamStep(reg.id)}` : `<p class="small muted">${A('جارٍ إكمال الخطوات الأخيرة…', 'Finishing the last steps…')}</p>`)
          : `<div class="errbar data" role="alert"><b>${A('أُنشئ المشروع، لكنه لم يُضف إلى الكونسول', 'The project exists, but it was not added to the console')}</b><p class="small">${esc(reg?.message ?? '')}</p><button class="btn sm" data-wiz-register>${A('أضفه إلى الكونسول', 'Add it to the console')}</button><p class="tiny muted">${A('هذا يسجّله فقط، ولا ينشئ مشروعًا آخر أبدًا.', 'This only registers it; it never creates a second project.')}</p></div>`}</section>`;
    } else if (pr && !pr.running && !outcome) {
      // PF-0163: this console did not finish the creation (the page or the console was closed).
      // What is done stays done: continuing sends the same confirmed plan, and the server skips
      // every finished step. A project that already exists is only added to the console.
      const created = ['promote', 'init', 'first-work'].every((id) => stepState(id) === 'done');
      result = created
        ? `<section class="errbar data" role="status" data-wiz-interrupted="created" style="margin-top:12px"><b>${A('المشروع أُنشئ بالفعل', 'The project was already created')}</b><p class="small">${A('اكتملت خطوات الإنشاء قبل إغلاق الصفحة. بقي إضافته إلى الكونسول فقط.', 'The creation steps finished before the page was closed. Only adding it to the console is left.')}</p>${wiz.registration && !wiz.registration.ok ? `<p class="small" role="alert" style="color:var(--clay)" dir="auto">${esc(wiz.registration.message ?? '')}</p>` : ''}<div class="row">${wiz.registration?.ok ? `<button class="btn sm go" data-wiz-open="${esc(wiz.registration.id)}">${A('افتح المشروع وابدأ', 'Open the project and start')}</button>` : `<button class="btn sm go" data-wiz-register>${A('أضفه إلى الكونسول', 'Add it to the console')}</button>`}<button class="btn sm ghost" data-wiz-reset>${A('ابدأ مشروعًا آخر', 'Start another project')}</button></div></section>`
        : `<section class="errbar data" role="status" data-wiz-interrupted="unfinished" style="margin-top:12px"><b>${A('الإنشاء لم يكتمل', 'The creation did not finish')}</b><p class="small">${A('أُغلقت الصفحة أو أُعيد تشغيل الكونسول قبل أن ينتهي. لم يُكتب فوق أي شيء، والخطوات المنتهية لن تتكرر.', 'The page was closed or the console restarted before it ended. Nothing was overwritten, and finished steps are not repeated.')}</p><div class="row"><button class="btn sm go" data-wiz-retry ${wiz.busy ? 'disabled' : ''}>${A('أكمل الإنشاء', 'Continue the creation')}</button><button class="btn sm ghost" data-wiz-reset>${A('ابدأ من جديد', 'Start over')}</button></div>
        <details class="small"><summary>${A('تفاصيل تقنية', 'Technical details')}</summary><p class="tiny muted">${A('«ابدأ من جديد» يترك ما أُنشئ كما هو. لإزالة مجلد التجهيز المؤقت:', 'Start over leaves what was created as it is. To remove the temporary staging folder:')}</p><code class="ltr">yallaflow new discard ${esc(plan.id)}</code></details></section>`;
    } else if (outcome?.error) {
      result = `<section class="errbar" role="alert" data-wiz-failed style="margin-top:12px"><b>${A('توقف الإنشاء — لم يُكتب فوق أي شيء', 'Creation stopped — nothing was overwritten')}</b><p class="small" style="white-space:pre-wrap">${esc(outcome.error.message)}</p><div class="row"><button class="btn sm" data-wiz-retry>${A('حاول مرة أخرى', 'Retry')}</button><span class="tiny muted">${A('تُكمل المحاولة من آخر خطوة اكتملت، ولا تنشئ مشروعًا آخر أبدًا.', 'Retrying continues from the last finished step and never creates a second project.')}</span></div>
        <details class="small"><summary>${A('تفاصيل تقنية', 'Technical details')}</summary><code class="ltr">yallaflow new discard ${esc(plan.id)}</code></details></section>`;
    }
    return head + stepper() + (wiz.ready ? '' : summary) + `<section class="panel" style="margin-top:12px"><h2 style="font-size:18px">${A('التقدّم', 'Progress')}</h2>${bar}<ol class="wizsteps wizprog">${list}</ol>${pr?.log ? `<details><summary class="small">${A('السجل', 'Log')}</summary><pre class="svclog ltr" tabindex="0">${esc(pr.log)}</pre></details>` : ''}</section>` + result;
  }
  // PF-0132: an optional team-mode step after a successful creation, using the confirmed Shared
  // enable flow. It applies only with Git and when the existing flow can run (agents on).
  function wizTeamStep(id) {
    const g = wiz.ready?.git;
    if (!g || g.lane) return '';
    if (g.sharedMode) return `<section class="wizteam on" data-wiz-team="on"><p class="small">👥 ${A('وضع الفريق مفعّل لهذا المشروع. نفّذ commit لـ .yallaflow/ حتى يحصل عليه الفريق.', 'Team mode is on for this project. Commit .yallaflow/ to share it with the team.')}</p></section>`;
    if (!g.branch) return '';
    const action = g.canEnableShared && !readOnly
      ? `<button type="button" class="btn sm" data-shared-open data-shared-pid="${esc(id)}">${A('شغّل وضع الفريق…', 'Turn on team mode…')}</button><span class="tiny muted">${A('سترى ما سيتغيّر وتؤكد قبل أي شيء. إذا طلب YallaFlow، نفّذ commit للمشروع أولًا.', 'You see what changes and confirm first. If YallaFlow asks, commit the project first.')}</span>`
      : `<p class="tiny muted">${A('شغّله بـ', 'Turn it on with')} <code class="ltr">yallaflow shared enable</code></p>`;
    return `<section class="wizteam" data-wiz-team="off"><div class="row"><span aria-hidden="true">👥</span><b class="grow">${A('وضع الفريق', 'Team mode')}</b><span class="chip todo">${A('اختياري', 'Optional')}</span></div>
      <p class="small muted">${A('إذا كان أكثر من شخص سيعمل على هذا المشروع من فروع مختلفة، شغّل وضع الفريق: أرقام المهام لا تتكرر بين الفروع، وتُجمع معرفة المشروع على فرع الدمج. يمكنك تشغيله لاحقًا من «الإعدادات» ← «وضع الفريق».', 'If more than one person will work on this project from different branches, turn on team mode: work IDs never collide across branches, and project knowledge is combined on the integration branch. You can turn it on later under Settings → Team mode.')}</p>
      <div class="row">${action}</div></section>`;
  }
  function readStep(form) {
    const f = wizForm();
    const data = new FormData(form);
    if (form.dataset.wizStep === '1') {
      f.name = String(data.get('name') ?? '').trim();
      f.description = String(data.get('description') ?? '');
      f.requirements = String(data.get('requirements') ?? '');
      f.parent = String(data.get('parent') ?? f.parent).trim();
    } else if (form.dataset.wizStep === '2') {
      const choice = String(data.get('wiz-stack') ?? (f.customStack ? 'custom' : f.stack));
      if (choice === 'custom') { f.stack = 'empty'; f.customStack = String(data.get('customStack') ?? '').trim(); if (!f.customStack) f.customStack = ' '; }
      else { f.stack = choice; f.customStack = ''; }
      if (!stackOf(f.stack)?.install) f.install = false;
    } else if (form.dataset.wizStep === '3') {
      f.environment = String(data.get('wiz-env') ?? f.environment);
      f.git = data.get('git') === 'on';
      f.install = data.get('install') === 'on';
      f.allowNested = data.get('allowNested') === 'on';
      f.noAgent = data.get('noAgent') === 'on';
      f.agent = String(data.get('wiz-agent') ?? f.agent);
      if (!agentChoices().includes(f.agent)) f.agent = 'none';
    }
    saveWizDraft();
  }
  async function wizardNext(form) {
    readStep(form);
    const f = wizForm();
    wiz.error = null;
    if (wiz.step === 1) {
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(f.name)) { wiz.error = A('يجب أن يبدأ اسم المشروع بحرف أو رقم، وبدون مسافات (حروف إنجليزية وأرقام و . _ -).', 'The project name must start with a letter or digit, without spaces (letters, digits, . _ -).'); return render(); }
      // PF-0143 (B2): "~" and "~/…" mean the home folder here too, as in the folder picker.
      if (f.parent === '~' || f.parent.startsWith('~/')) {
        try { const home = (await api('/api/fs/dirs')).home; if (home) f.parent = f.parent === '~' ? home : `${home.replace(/\/$/, '')}/${f.parent.slice(2)}`; } catch { /* the check below explains */ }
      }
      if (!f.parent.trim()) { wiz.error = A('اختر المجلد الذي سيُنشأ داخله المشروع.', 'Choose the folder the project will be created in.'); return render(); }
      if (!f.parent.startsWith('/') && !/^[A-Za-z]:[\\/]/.test(f.parent)) { wiz.error = A('اكتب مسارًا كاملًا يبدأ بـ / أو ~/ (مثلًا ~/code)، أو اختر المجلد بزر «اختر مجلدًا».', 'Type a full path that starts with / or ~/ (for example ~/code), or use Choose folder.'); return render(); }
      wiz.step = 2; saveWizDraft(); return render();
    }
    if (wiz.step === 2) {
      if (f.customStack && !f.customStack.trim()) { f.customStack = ' '; wiz.error = A('اكتب الـ stack الذي تريده، أو اختر واحدًا من الخيارات أعلاه.', 'Name the stack you want, or choose one above.'); return render(); }
      wiz.step = 3; saveWizDraft(); return render();
    }
    if (wiz.step === 3) {
      // PF-0162: an agent-planned project needs its agent chosen and ready before creation.
      if (agentRequired(f) && !f.noAgent) {
        if (f.agent === 'none') { wiz.error = A('اختر وكيل المشروع. لإنشائه بدون وكيل افتح «متقدم».', 'Choose the agent for this project. To create it without one, open Advanced.'); return render(); }
        if (machineAgentReady(f.agent) === false) { wiz.error = A(`${f.agent === 'claude' ? 'Claude Code' : 'Codex'} غير جاهز على هذا الجهاز بعد. أكمل إعداده بالأسفل، أو افتح «متقدم» للمتابعة بدونه.`, `${f.agent === 'claude' ? 'Claude Code' : 'Codex'} is not ready on this machine yet. Finish its setup below, or open Advanced to continue without it.`); return render(); }
      }
      return wizardPlanNow();
    }
  }
  // Builds the plan from the current choices (also Recheck: the plan carries a fresh tool check).
  async function wizardPlanNow() {
    const f = wizForm();
    {
      wiz.busy = true; wiz.plan = null; wiz.overrideTools = false; render();
      try {
        wiz.plan = await post('/api/new/plan', JSON.stringify({ name: f.name, parent: f.parent, stack: f.stack, install: f.install, allowNested: f.allowNested, description: f.description.trim() || null, requirements: f.requirements.trim() || null, environment: f.environment, git: f.git, ...(f.customStack?.trim() ? { customStack: f.customStack.trim() } : {}), files: wiz.files.map(({ name, size: s, sha256 }) => ({ name, size: s, sha256 })) }), { 'Content-Type': 'application/json' });
        wiz.step = 4; saveWizDraft();
      } catch (e) {
        wiz.error = e.message;
        if (e.code === 'NEW_PROJECT_NESTED' || e.code === 'NEW_PROJECT_EXISTS' || e.code === 'NEW_PROJECT_PARENT') wiz.step = e.code === 'NEW_PROJECT_NESTED' ? 3 : 1;
      }
      wiz.busy = false; render();
    }
  }
  async function hashFile(file) {
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join('');
  }
  async function addWizardFiles(list) {
    for (const file of list) {
      if (wiz.files.length >= 10) { wiz.error = A('أقصى حد 10 مرفقات.', 'At most 10 attachments.'); break; }
      const sha256 = await hashFile(file);
      if (wiz.files.some((x) => x.sha256 === sha256)) continue;
      wiz.files.push({ file, name: file.name, size: file.size, sha256 });
    }
    render();
  }
  async function pollWizard() {
    if (!wiz.plan) return;
    try { wiz.progress = await api(`/api/new/plans/${wiz.plan.id}`); } catch (e) { wiz.error = e.message; }
    if (wiz.progress?.outcome && wizTimer) {
      clearInterval(wizTimer); wizTimer = null;
      if (wiz.progress.outcome.ok) await afterCreate(wiz.progress.outcome);
    }
    if (route().v === 'new') render();
  }
  // Which tools the plan runs, in plain words, under the acknowledgement checkbox.
  function scriptTools(b) {
    const tools = [...new Set(b.steps.filter((st) => st.argv && (st.installsDependencies || st.runsPackageScripts)).map((st) => st.argv[0]))];
    if (b.install) tools.push('npm install');
    return A(`يشغّل: ${tools.join('، ')}. الأوامر كاملة في «تفاصيل تقنية» أعلاه.`, `Runs: ${tools.join(', ')}. The full commands are under Technical details above.`);
  }
  async function wizardCreate(form) {
    if (form) wiz.acknowledged = Boolean(form.querySelector('[name="acknowledgeScripts"]')?.checked);
    wiz.busy = true; wiz.error = null; render();
    try {
      await post('/api/new/create', JSON.stringify({ planId: wiz.plan.id, confirm: wiz.plan.hash, ...(typedName(wiz.plan.body) ? { acknowledgeScripts: wiz.acknowledged === true } : {}), ...(wiz.overrideTools && wiz.plan.tools && !wiz.plan.tools.ready ? { overrideMissingTools: true } : {}) }), { 'Content-Type': 'application/json' });
      wiz.step = 'progress'; wiz.progress = null; wiz.attach = null; wiz.registration = null;
      saveWizDraft(); // PF-0163: a reload finds this creation again
      if (!wizTimer) wizTimer = setInterval(pollWizard, 1200);
      await pollWizard();
    } catch (e) {
      // PF-0158: the server found tools missing now: show its fresh check on the review step.
      if (e.code === 'NEW_PROJECT_PREREQUISITES' && e.data?.tools) { wiz.plan.tools = e.data.tools; wiz.step = 4; wiz.overrideTools = false; } else wiz.error = e.message;
    }
    wiz.busy = false; render();
  }
  async function uploadPlanned() {
    if (!wiz.plan.body.attachments?.length) return;
    const results = [];
    for (const planned of wiz.plan.body.attachments) {
      const picked = wiz.files.find((x) => x.sha256 === planned.sha256);
      if (!picked) { results.push({ name: planned.name, ok: false, error: A('الملف غير متاح في هذه الصفحة — اختره مرة أخرى.', 'The file is not available in this page — pick it again.') }); continue; }
      try {
        await post(`/api/new/plans/${wiz.plan.id}/files`, picked.file, { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(picked.name) });
        results.push({ name: planned.name, ok: true });
      } catch (e) { results.push({ name: planned.name, ok: false, error: e.message }); }
    }
    wiz.attach = results;
  }
  async function reloadProjects() {
    const listed = await api('/api/projects');
    projects = listed.projects;
    unavailable = listed.unavailable ?? [];
    agentsOn = Boolean(listed.agents?.enabled);
    agentsCanEnable = Boolean(listed.agents?.canEnable);
    agentsClaudeAvailable = Boolean(listed.agents?.claudeAvailable);
  }
  async function afterCreate(outcome, { upload = true } = {}) {
    if (upload) await uploadPlanned();
    try { await reloadProjects(); } catch { /* shown on the next load */ }
    const reg = outcome.registration;
    // PF-0086: save and apply the agent chosen in the wizard; the Setup agents step is then done.
    const agent = wizForm().agent ?? 'none';
    let agentSaved = false;
    if (reg?.ok && agent !== 'none') {
      try {
        await post(`/api/p/${reg.id}/agents/settings`, JSON.stringify({ agents: true, claude: agent === 'claude' }), { 'Content-Type': 'application/json' });
        await post(`/api/p/${reg.id}/setup/step`, JSON.stringify({ step: 'agents' }), { 'Content-Type': 'application/json' });
        agentsOn = true; agentSaved = true;
        savePrefs({ preferredAgent: agent });
        await loadAgentInfo();
      } catch (e) { toast(esc(A(`أُنشئ المشروع، لكن اختيار الوكيل لم يُحفظ: ${e.message}. اختره من «الإعدادات».`, `The project was created, but the agent choice was not saved: ${e.message}. Choose it under Project → Settings.`))); }
    }
    // PF-0090: stay on the page and show «The project is ready»; the developer opens it.
    // PF-0132: the new project's Git position decides whether the optional team-mode step applies.
    let git = null;
    if (reg?.ok) { try { git = (await api(`/api/p/${reg.id}/overview`)).git ?? null; } catch { git = null; } }
    if (reg?.ok) wiz.ready = { id: reg.id, workId: outcome.workId ?? null, agentSaved, git };
  }
  function resetWizard() { wiz = { ...wiz, step: 1, form: null, files: [], plan: null, error: null, busy: false, progress: null, acknowledged: false, attach: null, registration: null, ready: null, restored: null, overrideTools: false }; dropWizDraft(); if (wizTimer) { clearInterval(wizTimer); wizTimer = null; } }
  async function wizardRegister() {
    try {
      const reg = await post('/api/projects', JSON.stringify({ planId: wiz.plan.id }), { 'Content-Type': 'application/json' });
      wiz.registration = { ok: true, ...reg };
      await reloadProjects();
    } catch (e) { wiz.registration = { ok: false, message: e.message }; }
    render();
  }

  // ---------- folder chooser (1.4.0, PF-0057; redesigned in 1.5.2, PF-0123) ----------
  // One picker wherever the console asks for a project folder: 'existing' (add or connect a
  // project) and 'parent' (where the New Project Wizard creates its new folder). Browsing stays
  // inside the home folder, hidden folders stay out, and every path — typed or clicked — is
  // checked by the server. Folder kinds come from file names only.
  let folder = null; // { mode, data, error, busy, preview, previewError, previewBusy, ack, creating, sel, editPath, gitInit }
  const RECENT_KEY = 'recentFolders';
  const STACK_NAME = { laravel: 'Laravel', php: 'PHP', node: 'Node.js', python: 'Python', go: 'Go', ruby: 'Ruby', java: 'Java', rust: 'Rust', dotnet: '.NET' };
  const FOLDER_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>';
  const CODE_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14"/></svg>';
  const YF_SVG = '<svg viewBox="0 0 64 64" width="18" height="18" aria-hidden="true" fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M28.5 15.5 12.5 32 28.5 48.5" stroke="#0fae9d"/><path d="M50.5 15.5 34.5 32 50.5 48.5" stroke="#5961e8"/></svg>';
  function folderKind(f) {
    if (!f) return { icon: FOLDER_SVG, label: '', tone: 'tw:text-muted' };
    if (f.kind === 'yallaflow' || f.yallaflow) return { icon: YF_SVG, label: A('مشروع YallaFlow', 'YallaFlow project'), tone: '' };
    if (f.kind === 'code') return { icon: CODE_SVG, label: f.stack ? STACK_NAME[f.stack] ?? f.stack : A('كود موجود', 'Existing code'), tone: 'tw:text-dusk' };
    if (f.kind === 'empty' || f.empty) return { icon: FOLDER_SVG, label: A('فارغ', 'Empty'), tone: 'tw:text-muted' };
    return { icon: FOLDER_SVG, label: '', tone: 'tw:text-muted' };
  }
  // Paths inside home are shown as ~/…: short, and the folder's own name is never cut off.
  // PF-0146: paths come from the server with their own separator; the page never assumes "/".
  const folderSep = () => folder?.data?.sep ?? '/';
  const tildePath = (p, home = folder?.data?.home) => (home && p && (p === home || p.startsWith(`${home}${folderSep()}`)) ? `~${p.slice(home.length)}` : p ?? '');
  const parentPath = (p) => String(p ?? '').replace(/[\\/][^\\/]+[\\/]?$/, '');
  const lastName = (p) => String(p ?? '').split(/[\\/]/).filter(Boolean).at(-1) ?? String(p ?? '');
  // Why a folder could not be opened, in the reader's language (the server's own text otherwise).
  function folderWhy(e) {
    const known = {
      OUTSIDE_ALLOWED: A('هذا المجلد غير متاح للتصفح: المتاح فقط المجلد الرئيسي والأقراص أو الوحدات المحلية. اختر مجلدًا داخل المجلد الرئيسي، أو أنشئ واحدًا بزر «مجلد جديد».', 'This folder cannot be browsed: only your home folder and local drives or volumes are available. Choose a folder inside your home folder, or make one with New folder.'),
      NETWORK_PATH: A('مجلدات الشبكة غير مدعومة في هذا الإصدار. اختر مجلدًا على قرص محلي.', 'Network folders are not supported in this version. Choose a folder on a local drive.'),
      DRIVE_UNAVAILABLE: A('هذا القرص غير متاح الآن.', 'This drive is not available right now.'),
      UNREADABLE: A('لا توجد صلاحية لفتح هذا المجلد.', 'You do not have permission to open this folder.'),
      SYSTEM_FOLDER: A('مجلدات النظام لا تُعرض هنا.', 'System folders are not browsed.'),
      HIDDEN_FOLDER: A('المجلدات المخفية لا تُعرض هنا.', 'Hidden folders are not browsed.'),
      NOT_FOUND: A('هذا المجلد غير موجود.', 'That folder does not exist.')
    };
    return known[e?.code] ?? e?.message ?? String(e);
  }
  const recentFolders = () => { const list = store.get(RECENT_KEY, []); return Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, 6) : []; };
  // PF-0175: kept in the preferences file too (browser storage is per port).
  const rememberFolder = (dir) => { if (!dir) return; const list = [dir, ...recentFolders().filter((x) => x !== dir)].slice(0, 6); store.set(RECENT_KEY, list); savePrefs({ lastFolder: dir, recentFolders: list }); };
  async function openFolder(mode, at) {
    const fresh = !folder || folder.mode !== mode;
    folder = { mode, data: fresh ? null : folder.data, error: null, busy: true, preview: null, previewError: null, previewBusy: false, ack: false, creating: false, sel: null, editPath: false, gitInit: false };
    let d = document.getElementById('folderdlg');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'folderdlg'; d.className = 'panel folderdlg';
      d.addEventListener('close', () => { folder = null; folderIntent = null; });
      d.addEventListener('input', onFolderInput);
      d.addEventListener('keydown', onFolderKey);
      // PF-0139: like a file dialog — one click selects a folder, a double click opens it.
      d.addEventListener('dblclick', (e) => { const row = e.target.closest('[data-folder-pick]'); if (row && folder && !folder.preview) openFolder(folder.mode, row.dataset.folderPick); });
      d.addEventListener('submit', (e) => {
        if (e.target.matches('[data-folder-pathform]')) { e.preventDefault(); const v = typedPath(e.target.path.value); if (v && folder) openFolder(folder.mode, v); }
        else if (e.target.matches('[data-folder-newform]')) { e.preventDefault(); newFolder(e.target); }
      });
      d.addEventListener('change', (e) => { if (e.target.matches('[data-folder-agent]') && folder) { folder.agent = e.target.value; return; } if (e.target.matches('[data-folder-gitinit]') && folder) { folder.gitInit = e.target.checked; return; } if (e.target.matches('[data-folder-ack]') && folder) { folder.ack = e.target.checked; const b = d.querySelector('[data-folder-connect]'); if (b) b.disabled = !folder.ack || folder.previewBusy; } });
      document.body.appendChild(d);
    }
    renderFolder();
    if (!d.open) d.showModal();
    const start = at ?? (mode === 'parent' ? wizForm().parent : '') ?? '';
    // PF-0146: a folder that cannot be opened is said, with its reason, and the picker stays
    // where it was. Only when nothing is open yet does it show Home, and it says so.
    try { folder.data = await api(`/api/fs/dirs?path=${encodeURIComponent(start)}`); } catch (e) {
      const reason = folderWhy(e);
      const shown = start && start.length > 60 ? `…${start.slice(-58)}` : start;
      if (folder.data) folder.error = A(`تعذّر فتح «${shown}»: ${reason}`, `Could not open “${shown}”: ${reason}`);
      else {
        try { folder.data = await api('/api/fs/dirs'); folder.error = A(`تعذّر فتح «${shown}»: ${reason} يُعرض المجلد الرئيسي بدلًا منه.`, `Could not open “${shown}”: ${reason} Showing your home folder instead.`); } catch (e2) { folder.error = folderWhy(e2); }
      }
    }
    folder.busy = false; renderFolder();
    (d.querySelector('.fpick-list .fpick-row') ?? d.querySelector('[data-folder-filter]'))?.focus();
  }
  // PF-0139: what the footer's button acts on — the selected folder, else the open one.
  function folderTarget() {
    const x = folder?.data;
    if (!x) return null;
    const row = folder.sel ? (x.folders ?? []).find((f) => f.path === folder.sel) : null;
    return row ? { path: row.path, here: row, selected: true, atHome: false } : { path: x.path, here: x.here, selected: false, atHome: !x.parent };
  }
  // Selecting updates the rows and the footer in place: the list keeps its scroll, the filter
  // its text, and the clicked row its focus (so a double click still lands on it).
  function pickFolder(target) {
    if (!folder?.data || folder.preview) return;
    folder.sel = target;
    const d = document.getElementById('folderdlg');
    for (const row of d?.querySelectorAll('.fpick-list [data-folder-pick]') ?? []) { const on = row.dataset.folderPick === target; row.setAttribute('aria-pressed', String(on)); row.closest('li')?.classList.toggle('sel', on); }
    const foot = d?.querySelector('[data-folder-foot]');
    if (foot) foot.outerHTML = folderFooter(folder.data);
  }
  function folderRow(f) {
    const k = folderKind(f);
    const on = folder?.sel === f.path;
    return `<li data-name="${esc(f.name.toLowerCase())}" class="${on ? 'sel' : ''}"><button type="button" class="fpick-row" data-folder-pick="${esc(f.path)}" aria-pressed="${on}"><span class="fpick-ico ${k.tone}">${k.icon}</span><span class="grow ltr fpick-name">${esc(f.name)}</span>${k.label ? `<span class="fpick-kind ${f.kind === 'yallaflow' ? 'yf' : f.kind === 'code' ? 'code' : ''}">${esc(k.label)}</span>` : ''}</button><button type="button" class="fpick-enter" data-folder-go="${esc(f.path)}" tabindex="-1" aria-label="${esc(A(`افتح المجلد ${f.name}`, `Open the folder ${f.name}`))}" title="${A('افتح المجلد (نقرة مزدوجة أو Enter)', 'Open the folder (double-click or Enter)')}">${lang === 'ar' ? '‹' : '›'}</button></li>`;
  }
  function crumbs(x) {
    if (!x) return '';
    const parts = (x.crumbs ?? [{ name: 'Home', path: x.home, root: 'home' }]).map((c) => ({ label: c.root === 'home' ? A('المجلد الرئيسي', 'Home') : c.name, path: c.path, icon: c.root === 'home' ? '⌂ ' : c.root ? '🖴 ' : '' }));
    return `<nav class="fpick-crumbs" aria-label="${A('المسار', 'Path')}"><ol>${parts.map((c, i) => `<li>${i === parts.length - 1 ? `<span aria-current="location">${c.icon}${esc(c.label)}</span>` : `<button type="button" data-folder-go="${esc(c.path)}">${c.icon}${esc(c.label)}</button>`}</li>`).join('')}</ol></nav>`;
  }
  // PF-0146: where browsing can start — Home and the local drives or volumes of this machine.
  function folderRoots(x) {
    const roots = x?.roots ?? [];
    if (roots.length < 2) return '';
    return `<div class="fpick-recent fpick-roots" data-folder-roots><span class="tiny muted">${A('الأماكن:', 'Locations:')}</span>${roots.map((r) => `<button type="button" class="fchip ${r.path === x.root ? 'on' : ''}" data-folder-go="${esc(r.path)}" ${r.path === x.root ? 'aria-current="true"' : ''}><span class="ltr">${r.kind === 'home' ? `⌂ ${A('المجلد الرئيسي', 'Home')}` : esc(r.label)}</span></button>`).join('')}</div>`;
  }
  function folderFooter(x) {
    const t = folderTarget();
    const here = t?.here;
    const k = folderKind(here);
    const atHome = t?.atHome;
    const what = !t ? '' : t.selected ? A('المجلد المحدد', 'Selected folder') : A('المجلد المفتوح', 'Open folder');
    let action = '';
    if (folder.mode === 'parent') {
      const name = wizForm().name;
      action = `<button type="button" class="btn go" data-folder-choose ${x ? '' : 'disabled'}>${A('أنشئ المشروع هنا', 'Create the project here')}</button>`;
      return `<div class="fpick-foot" data-folder-foot><div class="grow tw:min-w-0"><div class="tiny muted">${A('سيُنشأ المشروع الجديد في مجلد جديد داخل:', 'The new project gets a new folder inside:')}</div><div class="ltr fpick-path" title="${esc(t?.path ?? '')}">${esc(tildePath(t?.path))}${name ? `${esc(folderSep())}<b>${esc(name)}</b>` : ''}</div>${here?.yallaflow ? `<div class="tiny tw:text-amber">${A('هذا مشروع YallaFlow — غالبًا تريد اختيار مجلد خارجه.', 'This is a YallaFlow project — you probably want a folder outside it.')}</div>` : ''}</div>${action}</div>`;
    }
    if (!t || atHome) return `<div class="fpick-foot" data-folder-foot><span class="fpick-ico tw:text-muted">${FOLDER_SVG}</span><div class="grow tw:min-w-0 small">${A('اضغط على مجلد المشروع لاختياره.', 'Click the project folder to select it.')}</div><button type="button" class="btn go" disabled>${A('اختر مجلد المشروع', 'Choose the project folder')}</button></div>`;
    // PF-0161: an existing YallaFlow project can be opened to manage, or for monitoring only.
    // A folder without YallaFlow records has nothing to monitor yet, and the page says so.
    let note = '';
    const watching = typeof folderIntent !== 'undefined' && folderIntent === 'monitor'; // PF-0162: opened from «Monitor a project»
    if (here?.yallaflow) action = `<button type="button" class="btn ${watching ? 'go' : 'ghost'}" data-folder-monitor title="${A('عرض سجلات المشروع فقط: بدون وكيل وبدون أي تغيير', 'Shows the project\'s records only: no agent, no changes')}">👁 ${A('متابعة فقط', 'Monitor only')}</button><button type="button" class="btn ${watching ? 'ghost' : 'go'}" data-folder-choose>${A('افتح المشروع', 'Open this project')}</button>`;
    else {
      action = `<button type="button" class="btn go" data-folder-preview>${here?.empty ? A('ابدأ مشروعًا جديدًا هنا', 'Start a new project here') : A('جهّز YallaFlow هنا', 'Set up YallaFlow here')}</button>`;
      if (!here?.empty && watching) note = `<p class="tiny muted fpick-note" data-monitor-note>${A('المتابعة فقط تعرض سجلات YallaFlow، وهذا المجلد ليس فيه سجلات بعد، فلا يوجد ما يُتابَع. تجهيزه يضيف ملفات تراجعها أولًا، ويجعله مشروعًا تديره مع وكيل.', 'Monitor only shows YallaFlow records, and this folder has none yet, so there is nothing to monitor. Setting it up adds files you review first, and makes it a project you manage with an agent.')}</p>`;
    }
    return `<div class="fpick-foot" data-folder-foot><span class="fpick-ico ${k.tone}">${k.icon}</span><div class="grow tw:min-w-0"><div class="tiny muted">${what}${k.label ? ` · ${esc(k.label)}` : ''}</div><div class="ltr fpick-path" title="${esc(t.path)}">${esc(tildePath(t.path))}</div>${note}</div>${action}</div>`;
  }
  function previewPanel() {
    const p = folder.preview;
    const opText = { create: A('ملف جديد', 'new file'), 'append-block': A('يُضاف بلوك YallaFlow صغير في النهاية؛ ويبقى نصك كما هو', 'a short YallaFlow block is added at the end; your text stays as it is'), 'update-block': A('يُحدَّث بلوك YallaFlow', 'the YallaFlow block is updated'), unchanged: A('لا تغيير', 'no change') };
    const opSign = { create: '+', 'append-block': '~', 'update-block': '~', unchanged: '=' };
    const notes = { '.yallaflow/': A('سجلات المشروع', 'project records'), 'CLAUDE.md': '', 'AGENTS.md': A('يوجّه Codex إلى YallaFlow', 'points Codex to YallaFlow') };
    const existing = p.kind === 'existing-code';
    return `<section class="fpick-preview" aria-labelledby="fpv-h">
      <h3 id="fpv-h" class="tw:text-lg tw:font-semibold">${existing ? A(`جهّز YallaFlow في «${esc(p.name)}»`, `Set up YallaFlow in “${esc(p.name)}”`) : A(`مشروع جديد في «${esc(p.name)}»`, `A new project in “${esc(p.name)}”`)}</h3>
      <p class="small tw:mt-1">${existing ? `${A('كود موجود', 'Existing codebase')}${p.stack?.length ? ` · <span class="ltr">${esc(p.stack.join(' · '))}</span>` : ''}${p.sourceFiles ? ` · ${A(`${p.sourceFiles} ملف كود`, `${p.sourceFiles} source files`)}` : ''}` : A('مجلد فارغ — سيبدأ المشروع من فكرتك ومتطلباتك.', 'An empty folder — the project starts from your idea and requirements.')}</p>
      ${p.outsideHome ? `<p class="small tw:mt-1" data-outside-home>${A('هذا المجلد خارج مجلدك الرئيسي:', 'This folder is outside your home folder:')} <span class="ltr">${esc(p.path)}</span></p>` : ''}${p.git ? `<p class="small tw:mt-1">✓ ${A('أي تغييرات لديك بدون commit لن تُمسّ، ولن يُنفَّذ أي commit.', 'Any uncommitted changes you have stay untouched, and nothing is committed.')}</p>` : ''}
      ${p.problems.length ? `<div class="tw:mt-3 tw:rounded-field tw:bg-clay-soft tw:px-3 tw:py-2" role="alert"><b class="tw:text-clay">${A('لا يمكن تجهيزه الآن — ولم يتغيّر أي شيء:', 'This folder cannot be set up right now — nothing was changed:')}</b><ul class="small tw:mt-1 tw:ps-5">${p.problems.map((x) => `<li dir="auto">${esc(x.message)}</li>`).join('')}</ul></div>` : `
      <p class="small tw:mt-3"><b>${A('سينفّذ YallaFlow بالضبط:', 'YallaFlow will make exactly these changes:')}</b></p>
      <ul class="fpick-plan">${p.plan.filter((x) => x.op !== 'unchanged').map((x) => `<li><span class="fpick-op ${x.op === 'create' ? 'add' : 'mod'}" aria-hidden="true">${opSign[x.op]}</span><span class="ltr">${esc(x.path)}</span><span class="tiny muted">${esc(notes[x.path] || opText[x.op])}${notes[x.path] && x.op !== 'create' ? ` · ${esc(opText[x.op])}` : ''}</span></li>`).join('')}</ul>
      <p class="tiny muted tw:mt-2">${!p.git && !p.gitAbove ? A('لن يتغيّر أي كود تطبيق، ولا commit، ولا تغيير في Git إلا إذا اخترت «git init» بالأسفل.', 'No application code changes, no commit, and no Git changes unless you tick "git init" below.') : A('لن يتغيّر أي كود تطبيق، ولا commit، ولا تغيير في Git.', 'No application code changes, no commit, no Git changes.')}${existing ? ` ${A('لا يُشغَّل أي أمر من أوامر المشروع.', 'No project command is run.')} ${A('بعد ذلك يجهّز وكيلك فهمًا للمشروع وأنت توافق عليه.', 'Next, your agent prepares a project understanding for you to approve.')}` : ''}</p>
      ${!p.git && !p.gitAbove ? `<label class="small fpick-git"><input type="checkbox" data-folder-gitinit ${folder.gitInit ? 'checked' : ''}> <span><b>${A('أنشئ مستودع Git في هذا المجلد', 'Also create a Git repository in this folder')}</b> <span class="ltr tiny muted">(git init)</span> <span class="tiny muted">· ${A('اختياري', 'optional')}</span><br><span class="tiny muted">${A('هذا المجلد لا يحتوي على Git. يُنشأ مستودع فارغ فقط: بدون commit ولا remote، وتبقى ملفاتك كما هي. يتيح لك Git التراجع عن أي تغيير، وهو مطلوب لعمل الفريق والـ lanes.', 'This folder has no Git. Only an empty repository is created: no commit, no remote, and your files stay as they are. Git lets you undo any change, and team work and lanes need it.')}</span></span></label>` : ''}
      ${existing ? `<label class="small fpick-first">${A('ما أول شيء تريد عمله في هذا المشروع؟', 'What do you want to do first in this project?')} <span class="tiny muted">· ${A('اختياري', 'optional')}</span><input type="text" data-folder-first maxlength="300" value="${esc(folder.first ?? '')}" placeholder="${A('مثال: إضافة الدفع الإلكتروني للحجوزات', 'Example: add online payment for bookings')}" autocomplete="off"><span class="tiny muted">${A('يُعطى لوكيلك مع طلب فهم المشروع، ليتعمق في الأجزاء المتعلقة به. لا يُنشأ أي عمل تلقائيًا.', 'It goes to your agent with the project-understanding request, so it looks deeper where it matters. No work is created automatically.')}</span></label>` : ''}
      ${previewAgentChoice()}
      <label class="small tw:mt-3 tw:flex tw:items-center tw:gap-2"><input type="checkbox" data-folder-ack ${folder.ack ? 'checked' : ''}> ${A('راجعت هذه التغييرات', 'I reviewed these changes')}</label>`}
      ${folder.previewError ? `<p class="small tw:mt-2 tw:text-clay" role="alert" dir="auto" style="white-space:pre-wrap">${esc(folder.previewError)}</p>` : ''}
      <div class="row tw:mt-4"><button type="button" class="btn ghost" data-folder-back>${A('رجوع', 'Back')}</button><span class="grow"></span>${p.problems.length ? '' : `<button type="button" class="btn go" data-folder-connect ${folder.ack && !folder.previewBusy ? '' : 'disabled'}>${folder.previewBusy ? A('جارٍ التجهيز…', 'Setting up…') : existing ? A('جهّز YallaFlow', 'Set up YallaFlow') : A('ابدأ المشروع', 'Start the project')}</button>`}</div></section>`;
  }
  function renderFolder() {
    const d = document.getElementById('folderdlg');
    if (!d || !folder) return;
    const x = folder.data;
    const title = folder.mode === 'parent' ? A('أين تريد إنشاء المشروع الجديد؟', 'Where should the new project go?') : A('اختر مجلد المشروع', 'Choose the project folder');
    d.setAttribute('aria-labelledby', 'fpick-h');
    const head = `<div class="row"><h2 id="fpick-h" class="grow tw:text-lg tw:font-semibold">${title}</h2><button type="button" class="ibtn" data-folder-close aria-label="${A('أغلق', 'Close')}">✕</button></div>`;
    if (folder.preview) { d.innerHTML = head + previewPanel(); d.querySelector('[data-folder-ack], [data-folder-back]')?.focus(); return; }
    const recents = [...new Set([...(folder.mode === 'existing' ? projects.map((p) => p.root) : []), ...recentFolders()])].filter((p) => x && (x.roots ?? [{ path: x.home }]).some((r) => p.startsWith(r.path)) && p !== x.path).slice(0, 6);
    const label = (p) => projects.find((q) => q.root === p)?.name ?? lastName(p);
    const rows = x?.folders ?? [];
    d.innerHTML = `${head}
      ${folder.editPath ? `<form class="fpick-pathform" data-folder-pathform><label class="tw:sr-only" for="fpick-path">${A('المسار', 'Path')}</label><input id="fpick-path" class="ltr" name="path" value="${esc(tildePath(x?.path))}" spellcheck="false" autocomplete="off" placeholder="~/code/my-project"><button type="submit" class="btn sm go">${A('انتقل', 'Go')}</button><button type="button" class="btn sm ghost" data-folder-editpath="off">${A('إلغاء', 'Cancel')}</button></form>`
        : `<div class="fpick-bar">${x?.parent ? `<button type="button" class="ibtn fpick-up" data-folder-go="${esc(x.parent)}" aria-label="${A('المجلد الأعلى', 'Up one folder')}" title="${A('المجلد الأعلى (Backspace)', 'Up one folder (Backspace)')}">↑</button>` : ''}${crumbs(x)}<span class="grow"></span>${x ? `<button type="button" class="ibtn fpick-edit" data-folder-editpath="on" aria-label="${A('اكتب المسار', 'Type a path')}" title="${A('اكتب المسار بنفسك', 'Type a path yourself')}">✎</button>` : ''}</div>`}
      ${folderRoots(x)}${recents.length ? `<div class="fpick-recent"><span class="tiny muted">${A('الأخيرة:', 'Recent:')}</span>${recents.map((p) => `<button type="button" class="fchip" data-folder-go="${esc(p)}" title="${esc(tildePath(p))}">${esc(label(p))}</button>`).join('')}</div>` : ''}
      <div class="fpick-tools"><input type="search" data-folder-filter placeholder="${A('ابحث في المجلدات…', 'Filter folders…')}" aria-label="${A('ابحث في المجلدات', 'Filter folders')}" autocomplete="off">${folder.mode === 'parent' && x ? (folder.creating ? `<form class="fpick-new" data-folder-newform><input name="name" maxlength="80" placeholder="${A('اسم المجلد', 'Folder name')}" aria-label="${A('اسم المجلد الجديد', 'New folder name')}" required><button type="submit" class="btn sm go">${A('أنشئ', 'Create')}</button><button type="button" class="btn sm ghost" data-folder-newcancel>${A('إلغاء', 'Cancel')}</button></form>` : `<button type="button" class="btn sm" data-folder-new>＋ ${A('مجلد جديد', 'New folder')}</button>`) : ''}</div>
      ${folder.error ? `<p class="small tw:text-clay" role="alert" dir="auto">${esc(folder.error)}</p>` : ''}
      ${folder.busy ? `<p class="muted small fpick-list">${A('جارٍ القراءة…', 'Reading…')}</p>` : x ? `<ul class="fpick-list" role="list" aria-label="${A('المجلدات', 'Folders')}">${rows.map(folderRow).join('') || `<li class="muted small fpick-empty">${A('لا توجد مجلدات هنا.', 'No folders here.')}</li>`}<li class="muted small fpick-empty" data-folder-nomatch hidden>${A('لا يوجد مجلد بهذا الاسم.', 'No folder matches.')}</li></ul>${x.truncated ? `<p class="tiny muted">${A('أول 500 مجلد فقط.', 'First 500 folders only.')}</p>` : ''}` : ''}
      ${folderFooter(x)}
      <p class="tiny muted fpick-hint">${A('النقرة تختار المجلد · النقر المزدوج أو Enter يفتحه · Backspace يرجع للأعلى. المتاح: المجلد الرئيسي والأقراص المحلية؛ مجلدات الشبكة والمخفية لا تظهر.', 'Click selects a folder · double-click or Enter opens it · Backspace goes up. Your home folder and local drives; network and hidden folders are not shown.')}</p>`;
  }
  // Filtering hides rows in place (no redraw, so typing keeps its focus and caret).
  function onFolderInput(e) {
    if (e.target.matches('[data-folder-first]')) { if (folder) folder.first = e.target.value; return; }
    if (!e.target.matches('[data-folder-filter]')) return;
    const q = e.target.value.trim().toLowerCase();
    let shown = 0;
    for (const li of document.querySelectorAll('#folderdlg .fpick-list li[data-name]')) { const hit = !q || li.dataset.name.includes(q); li.hidden = !hit; if (hit) shown++; }
    const none = document.querySelector('#folderdlg [data-folder-nomatch]');
    if (none) none.hidden = shown > 0 || !q;
  }
  function onFolderKey(e) {
    const d = document.getElementById('folderdlg');
    if (!folder || folder.preview) return;
    const rows = [...d.querySelectorAll('.fpick-list li:not([hidden]) .fpick-row')];
    const inField = e.target.matches('input');
    const at = rows.indexOf(e.target);
    // PF-0139: the arrows move the selection; Enter (or the forward arrow) opens the folder.
    const move = (row) => { if (row) { row.focus(); pickFolder(row.dataset.folderPick); } };
    if (e.key === 'ArrowDown' && (at >= 0 || e.target.matches('[data-folder-filter]'))) { e.preventDefault(); move(rows[Math.min(at + 1, rows.length - 1)]); return; }
    if (e.key === 'ArrowUp' && !e.altKey && at >= 0) { e.preventDefault(); if (at === 0) d.querySelector('[data-folder-filter]')?.focus(); else move(rows[at - 1]); return; }
    if (e.key === 'Enter' && e.target.matches('[data-folder-filter]')) { e.preventDefault(); if (rows[0]) openFolder(folder.mode, rows[0].dataset.folderPick); return; }
    const forward = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight';
    if (at >= 0 && (e.key === 'Enter' || e.key === forward)) { e.preventDefault(); openFolder(folder.mode, rows[at].dataset.folderPick); return; }
    if (at >= 0 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); if (folder.data?.parent) openFolder(folder.mode, folder.data.parent); return; }
    if ((e.key === 'Backspace' && !inField) || (e.key === 'ArrowUp' && e.altKey)) { e.preventDefault(); if (folder.data?.parent) openFolder(folder.mode, folder.data.parent); return; }
    // Typing on a row starts filtering.
    if (!inField && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && /\S/.test(e.key)) { const f = d.querySelector('[data-folder-filter]'); if (f) { f.focus(); f.value += e.key; onFolderInput({ target: f }); e.preventDefault(); } }
  }
  // A typed path: "~" means the home folder; the server checks everything else.
  function typedPath(value) {
    const v = String(value ?? '').trim();
    const home = folder?.data?.home ?? '';
    if (v === '~') return home;
    if (/^~[\\/]/.test(v)) return `${home}${folderSep()}${v.slice(2)}`;
    return v;
  }
  async function previewFolder() {
    const x = folderTarget();
    if (!x) return;
    folder.previewBusy = true;
    try { folder.preview = await api(`/api/fs/connect-preview?path=${encodeURIComponent(x.path)}`); folder.previewError = null; } catch (e) { folder.error = folderWhy(e); }
    folder.previewBusy = false; folder.ack = false; folder.gitInit = false; renderFolder();
  }
  // PF-0194: the project's agent is chosen in the same preview, so one confirmation sets up the
  // folder and its agent. The usual agent is preselected; it is turned on only by this confirmed
  // setup (the developer's own click), never on its own. "Later" leaves the project without one.
  function previewAgentChoice() {
    if (readOnly || consoleReadOnly) return '';
    if (folder.agent === undefined) folder.agent = preferredAgentId() ?? 'codex';
    const opts = [['codex', 'Codex', A('اشتراك ChatGPT الخاص بك', 'Your ChatGPT subscription')], ...(agentsClaudeAvailable ? [['claude', A('Claude Code (تجريبي)', 'Claude Code (experimental)'), A('اشتراك Claude الخاص بك', 'Your Claude subscription')]] : []), ['later', A('لاحقًا', 'Later'), A('تختاره من صفحة المشروع', 'Choose it on the project page')]];
    return `<fieldset class="small fpick-agent tw:mt-3" data-folder-agentset><legend><b>${A('وكيل هذا المشروع', 'This project\'s agent')}</b></legend>${opts.map(([id, name, sub]) => `<label class="fpick-agentopt"><input type="radio" name="fpick-agent" value="${id}" data-folder-agent ${folder.agent === id ? 'checked' : ''}> <b>${name}</b> <span class="tiny muted">${sub}${preferredAgentId() === id ? ` · ${A('وكيلك المعتاد', 'your usual agent')}` : ''}</span></label>`).join('')}<p class="tiny muted">${A('يُحفظ لهذا المشروع على هذا الجهاز فقط، ولا تبدأ أي جلسة تلقائيًا.', 'Saved for this project on this machine only; no session starts on its own.')}</p></fieldset>`;
  }
  async function connectFolder() {
    const p = folder?.preview;
    if (!p || !folder.ack) return;
    const wantGit = Boolean(folder.gitInit) && !p.git && !p.gitAbove;
    const chosenAgent = readOnly || consoleReadOnly ? null : folder.agent ?? null; // the dialog's state is cleared when it closes
    folder.previewBusy = true; folder.previewError = null; renderFolder();
    try {
      const reg = await post('/api/projects/connect', JSON.stringify({ root: p.path, planHash: p.planHash, confirm: true }), { 'Content-Type': 'application/json' });
      // PF-0139: the developer ticked "git init" in the preview — the console's own confirmed
      // action, on the project just connected. A refusal never undoes the connect.
      let gitNote = '';
      if (wantGit) {
        try { await post(`/api/p/${reg.id}/git/init`, JSON.stringify({ confirm: true }), { 'Content-Type': 'application/json' }); gitNote = A(' · أُنشئ مستودع Git', ' · Git repository created'); }
        catch (e) { gitNote = A(` · لم يُنشأ Git: ${why(e)}`, ` · Git was not created: ${why(e)}`); }
      }
      rememberFolder(parentPath(p.path));
      // PF-0149: the first request stays in this browser only, until the agent is asked.
      const first = String(folder.first ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
      if (first && p.kind === 'existing-code') store.set(firstRequestKey(reg.id), first);
      document.getElementById('folderdlg')?.close();
      await reloadProjects();
      toast(esc(A(`«${p.name}» أصبح مشروع YallaFlow ✓`, `“${p.name}” is now a YallaFlow project ✓`) + gitNote));
      await switchProject(reg.id, 'map');
      if (chosenAgent === 'codex' || chosenAgent === 'claude') await chooseAgent(chosenAgent);
    } catch (e) {
      if (e.data?.preview) { folder.preview = e.data.preview; folder.ack = false; }
      folder.previewBusy = false; folder.previewError = why(e); renderFolder();
    }
  }
  async function newFolder(form) {
    const name = form.name.value.trim();
    if (!name || !folder?.data) return;
    try {
      const data = await post('/api/fs/mkdir', JSON.stringify({ parent: folder.data.path, name }), { 'Content-Type': 'application/json' });
      folder.data = data; folder.sel = null; folder.creating = false; folder.error = null; renderFolder();
      document.querySelector('#folderdlg [data-folder-choose]')?.focus();
    } catch (e) { folder.error = why(e); renderFolder(); document.querySelector('#folderdlg [data-folder-newform] input')?.focus(); }
  }
  async function chooseFolder(mode = null) {
    const x = folderTarget();
    if (!x) return;
    if (folder.mode === 'parent') {
      wizForm().parent = x.path;
      rememberFolder(x.path);
      const typed = document.querySelector('[data-wiz-step="1"] input[name="parent"]');
      if (typed) { typed.value = x.path; typed.defaultValue = x.path; }
      document.getElementById('folderdlg')?.close();
      folder = null; render(); return;
    }
    folder.busy = true; renderFolder();
    try {
      const reg = await post('/api/projects', JSON.stringify({ root: x.path, ...(mode === 'monitor' ? { mode } : {}) }), { 'Content-Type': 'application/json' });
      rememberFolder(parentPath(x.path));
      document.getElementById('folderdlg')?.close();
      folder = null;
      await reloadProjects();
      // PF-0069: a project without a finished setup opens on its first-time setup.
      // PF-0161: a monitored project has no setup: it opens on its work.
      let firstTime = false;
      if (reg.mode !== 'monitor') { try { firstTime = Boolean((await api(`/api/p/${reg.id}/setup`)).pending); } catch { firstTime = false; } }
      await switchProject(reg.id, firstTime ? 'settings' : 'overview');
    } catch (e) { folder.busy = false; folder.error = e.message; renderFolder(); }
  }

  // ---------- agents (1.4.0, PF-0057): off / unavailable / on, enabled for this run ----------
  let agentsCanEnable = false;
  let agentsClaudeAvailable = false;
  let agentInfo = null;
  async function loadAgentInfo() { try { agentInfo = await api('/api/agents'); agentsCanEnable = agentInfo.canEnable; } catch { agentInfo = null; } }
  // Enabling agents for this run (PF-0059/PF-0060): Codex, and Claude Code only if the
  // developer ticks its separate, unchecked, clearly experimental choice.
  function enableAgents() {
    let d = document.getElementById('agentsdlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'agentsdlg'; d.className = 'panel'; document.body.appendChild(d); }
    const claudeChoice = agentsClaudeAvailable ? `<label class="small optin"><input type="checkbox" name="claude"> <b>${A('اسمح أيضًا بـ Claude Code (تجريبي)', 'Also allow Claude Code (experimental)')}</b></label>
      <ul class="tiny muted"><li>${A('تشغّل Claude Code بنفسك في نافذة الأوامر بالأمر الذي سيظهر، وبعدها تعمل المحادثة في الاتجاهين.', 'You start Claude Code yourself in a terminal with the command shown; then the chat works both ways.')}</li><li>${A('يحتاج --dangerously-load-development-channels، وسيعرض Claude تحذير قناة تطوير.', 'It needs --dangerously-load-development-channels, and Claude shows a development-channel warning.')}</li><li>${A('لا يوجد «أوقف» من الكونسول، والردود تصل كرسالة كاملة.', 'No Stop from the console; replies arrive as whole messages.')}</li><li>${A('ما زلنا ننتظر رد Anthropic المكتوب بشأن توزيع القناة.', "Anthropic's written answer on distributing the channel is still pending.")}</li><li>${A('يكتب ملف اتصال في .yallaflow/local (يتجاهله git) في كل مشروع مفتوح.', 'It writes a connection file in .yallaflow/local (ignored by Git) in each open project.')}</li></ul>` : '';
    d.innerHTML = `<form method="dialog" data-agents-form class="wizform"><h2 style="font-size:18px">${A('تفعيل الوكلاء لهذه الجلسة', 'Enable agents for this session')}</h2>
      <p class="small">${A('يعمل Codex باشتراك ChatGPT الخاص بك، بدون مفاتيح API. لا تبدأ أي جلسة ولا تُفعَّل أي مهمة تلقائيًا. ينتهي هذا عند إيقاف الكونسول.', 'Codex runs on your ChatGPT subscription, never API keys. No session starts and no work item is activated on its own. This ends when the console stops.')}</p>
      ${claudeChoice}
      <div class="row"><button type="button" class="btn ghost" data-agents-cancel>${A('إلغاء', 'Cancel')}</button><span class="grow"></span><button class="btn go" type="submit">${A('فعّل', 'Enable')}</button></div></form>`;
    d.showModal();
    d.querySelector('button[type="submit"]').focus();
  }
  async function confirmAgents(form) {
    const claude = Boolean(form.querySelector('input[name="claude"]')?.checked);
    document.getElementById('agentsdlg')?.close();
    try {
      const result = await post('/api/agents/enable', JSON.stringify({ confirm: true, ...(claude ? { claude: true } : {}) }), { 'Content-Type': 'application/json' });
      if (claude && !result?.claude) toast(esc(A('فُعّل الوكلاء، لكن Claude Code لم يُفعَّل في هذه الجلسة (فُعّلت سابقًا بدونه). أعد تشغيل الكونسول لاختياره.', 'Agents are on, but Claude Code was not turned on for this session (it was enabled earlier without it). Restart the console to choose it.')));
      agentsOn = true; agentsCanEnable = false;
      await loadAgentInfo();
      if (chatCtx()) await loadAgent();
    } catch (e) { toast(esc(e.message)); }
    render();
  }
  // The work item page while agents are off: say so plainly, and how to turn them on.
  function agentOffPanel(it) {
    const explain = `<p class="tiny muted">${A('«اجعلها النشطة» يجعلها المهمة النشطة في YallaFlow. «ابدأ جلسة» يفتح Codex عليها. ولا يحدث أي منهما تلقائيًا.', 'Activating makes this the active work item in YallaFlow. Starting a session opens Codex on it. Neither happens on its own.')}</p>`;
    if (readOnly) return `<section class="panel agent" id="agent"><h2>${A('الوكيل', 'Agent')}</h2><p class="small">${monitorProject() ? A('هذا المشروع للمتابعة فقط، فلا يعمل معه وكيل من الكونسول. حوّله إلى إدارة لتستخدم وكيلًا.', 'This project is monitor only, so no agent works on it from the console. Switch it to Manage to use an agent.') : A('هذا الكونسول للقراءة فقط، لذلك مساحة الوكيل مغلقة.', 'This console is read-only, so the Agent Workspace is off.')}</p></section>`;
    const codex = agentInfo?.codex;
    const status = codex && !codex.ready ? `<p class="small">${A('Codex غير جاهز على هذا الجهاز:', 'Codex is not ready on this machine:')}</p><ul class="aprob">${codex.problems.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : '';
    return `<section class="panel agent" id="agent"><div class="ahead"><h2>${A('الوكيل', 'Agent')}</h2><span class="grow"></span><span class="chip todo">${A('مغلق', 'off')}</span></div>
      <p class="small">${it.project ? A('اسأل الوكيل عن المشروع من هنا. مساحة الوكيل مغلقة في هذا الكونسول حتى تفعّلها.', 'Ask the agent about the project from here. The Agent Workspace is off in this console until you enable it.') : A(`اعمل على ${it.id} مع Codex من هنا. مساحة الوكيل مغلقة في هذا الكونسول حتى تفعّلها.`, `Work on ${it.id} with Codex from here. The Agent Workspace is off in this console until you enable it.`)}</p>${status}
      ${agentsCanEnable ? `<button class="btn go sm" data-agents-enable>${A('فعّل الوكلاء لهذه الجلسة', 'Enable agents for this session')}</button>` : ''}${explain}</section>`;
  }

  // ---------- projects ----------
  let overview = null; // [{ project, snap | error }]
  async function loadOverview() {
    overview = await Promise.all(projects.map(async (project) => {
      // PF-0082: each card's memory health comes from the project's own overview (read-only).
      // A failure there leaves the card as it was.
      const health = api(`/api/p/${project.id}/overview`).then((o) => ({ memory: o.memory ?? null, understanding: o.understanding?.state ?? null, baselineId: o.understanding?.baselineId ?? null, kind: o.project?.kind ?? null, origin: o.project?.origin ?? null })).catch(() => null);
      try { return { project, snap: await api(`/api/p/${project.id}/snapshot`), health: await health }; } catch (e) { return { project, error: e.message, health: await health }; }
    }));
  }
  // PF-0081: take a project off the console (and the saved list). Its files stay as they are.
  let removing = null; // { id?, root?, name }
  function askRemoveProject(target) {
    removing = target;
    let d = document.getElementById('rmprojdlg');
    if (!d) { d = document.createElement('dialog'); d.id = 'rmprojdlg'; d.className = 'panel'; document.body.appendChild(d); }
    d.innerHTML = `<form method="dialog" data-remove-project-form class="wizform"><h2 style="font-size:18px">${A('إزالة المشروع من الكونسول؟', 'Remove this project from the console?')}</h2>
      <p class="small"><b dir="auto">${esc(target.name)}</b></p>
      <p class="small">${A('سيختفي من قائمة المشاريع هنا ومن القائمة المحفوظة. لن تُمسّ ملفات المشروع ولا سجلات .yallaflow الخاصة به، ويمكنك إعادته لاحقًا من «أضف مشروعًا موجودًا».', 'It leaves the project list here and the saved list. The project\'s files and its .yallaflow records are not touched; you can add it back later with Add an existing project.')}</p>
      ${target.id ? `<p class="tiny muted">${A('إذا كان هناك وكيل يعمل في هذا المشروع، أوقفه أولًا. إذا كان الكونسول يعمل من داخل مجلد المشروع، فسيظهر مرة أخرى في المرة القادمة.', 'If an agent is running in this project, end it first. If you start the console from inside this project folder, it shows again next time.')}</p>` : ''}
      <div class="row"><button type="button" class="btn ghost" data-remove-project-cancel>${A('إلغاء', 'Cancel')}</button><span class="grow"></span><button class="btn go" type="submit">${A('أزله', 'Remove')}</button></div></form>`;
    d.showModal();
    d.querySelector('[data-remove-project-cancel]').focus();
  }
  async function confirmRemoveProject() {
    const target = removing;
    removing = null;
    document.getElementById('rmprojdlg')?.close();
    if (!target) return;
    try {
      await post('/api/projects/remove', JSON.stringify(target.id ? { id: target.id } : { root: target.root }), { 'Content-Type': 'application/json' });
      await reloadProjects();
      toast(esc(A(`أُزيل ${target.name} من الكونسول. ملفاته كما هي.`, `${target.name} was removed from the console. Its files are unchanged.`)));
      await leaveRemovedProject();
      await loadOverview();
    } catch (e) {
      toast(esc(e.code === 'SESSION_ACTIVE' ? A('يوجد وكيل يعمل في هذا المشروع. أنهِ الجلسة أولًا ثم أزله.', 'An agent session is running in this project. End it first, then remove the project.') : e.message));
    }
    render();
  }
  // The open project was removed (here or in another tab): move to the next one, if any.
  async function leaveRemovedProject() {
    if (projects.some((p) => p.id === pid)) return;
    pid = projects[0]?.id ?? null;
    store.set('project', pid);
    snap = null; detail = null; team = null; digest = null; projectOverview = null; runtime = null;
    await load();
    if (pid) await buildDigest();
  }
  // PF-0082 / PF-0169: the card's readiness and memory line, from the project's own records —
  // kept apart from its execution state. Counts that need care link to the project's Overview.
  function cardHealth(project, h) {
    if (!h) return '';
    const parts = [];
    const gate = h.understanding && !['PROJECT_UNDERSTANDING_ESTABLISHED', 'GREENFIELD_UNDERSTANDING_FROM_INTENT'].includes(h.understanding) ? (UNDERSTANDING_TEXT[h.understanding] ?? UNDERSTANDING_TEXT.PROJECT_UNDERSTANDING_UNAVAILABLE) : null;
    if (gate) parts.push(`<span class="chip ${gate.tone}" data-understanding-chip="${esc(h.understanding)}"><i></i>${L(gate.title)}</span>`);
    const m = h.memory;
    if (!m?.available) parts.push(`<span class="muted">${A('تعذّرت قراءة الذاكرة.', 'Memory could not be read.')}</span>`);
    else if (!m.current) {
      // PF-0084: what was chosen in the wizard, until the first work item records it in memory.
      const env = { docker: 'Docker', local: A('أدوات على الجهاز', 'local tools') }[h.origin?.environment];
      const chosen = h.origin?.createdBy === 'yallaflow new' ? [(h.origin.stack ?? []).join(' · ') || A('مشروع فارغ', 'empty project'), env].filter(Boolean).join(' · ') : '';
      if (!gate) parts.push(`<span class="muted">${A('فارغة حتى الآن — تمتلئ مع العمل.', 'empty so far — it fills as work is recorded.')}</span>${chosen ? `<span class="muted pcard-chosen">${A('اختير وقت الإنشاء:', 'Chosen at creation:')} <bdi>${esc(chosen)}</bdi></span>` : ''}`);
    } else {
      parts.push(`<span>${A(`${m.current} معلومة`, `${m.current} facts`)}</span>`);
      const stale = (m.mayBeStale ?? 0) + (m.staleEvidence ?? 0);
      const care = [stale ? A(`${stale} تحتاج مراجعة`, `${stale} to recheck`) : '', m.disputed ? A(`${m.disputed} عليها خلاف`, `${m.disputed} disputed`) : '', m.unresolved ? A(`${m.unresolved} غير محسومة`, `${m.unresolved} unresolved`) : ''].filter(Boolean);
      const why = A('«تحتاج مراجعة»: الملفات التي تثبتها تغيّرت، ويراجعها الوكيل عندما يلمسها العمل. «غير محسومة»: معلومة ليس لها دليل كافٍ بعد.', '“To recheck”: the files behind them changed; the agent rechecks them when work touches them. “Unresolved”: knowledge without enough evidence yet.');
      parts.push(care.length
        ? `<button type="button" class="linkbtn pcard-care" data-open-project="${esc(project.id)}" data-open-view="overview" title="${esc(why)}">${care.join(' · ')} ${fwd()}</button>`
        : `<span class="muted">✓ ${A('لا شيء يحتاج مراجعة', 'nothing needs care')}</span>`);
    }
    return `<div class="pcard-health tiny"><b>${A('ذاكرة المشروع', 'Project memory')}</b>${parts.join('')}</div>`;
  }
  // PF-0162: the first screen asks what the developer wants to do. Create and Manage work with
  // an AI agent, so the state of the agents on this machine is shown with them, and its setup
  // opens in place. Monitor needs no agent. The intent is saved with the preferences.
  let welcomeSetup = false;
  let folderIntent = null; // 'manage' | 'monitor': what the folder chooser was opened for
  function welcomeAgentLine() {
    if (!machineInfo) return `<p class="small muted" data-welcome-agent="checking">${A('جارٍ فحص الوكلاء على هذا الجهاز…', 'Checking the agents on this machine…')}</p>`;
    const r = machineInfo.data?.readiness;
    if (!r) return '';
    const names = { codex: 'Codex', claude: 'Claude Code' };
    if (r.level === 'ready') {
      const usual = r.preferredAgent?.ready ? r.preferredAgent.id : r.readyAgents[0];
      return `<p class="small" data-welcome-agent="ready"><span class="chip done"><i></i>${A('الوكيل جاهز', 'Agent ready')}</span> ${A(`${names[usual]} جاهز على هذا الجهاز، فالإنشاء والإدارة يعملان مباشرة.`, `${names[usual]} is ready on this machine, so Create and Manage work right away.`)}</p>`;
    }
    return `<div data-welcome-agent="needs-setup"><p class="small"><span class="chip wait">${A('الوكيل يحتاج إعدادًا', 'Agent needs setup')}</span> ${A('الإنشاء والإدارة يعملان مع وكيل ذكاء اصطناعي باشتراكك أنت (بدون مفاتيح API). جهّزه مرة واحدة على هذا الجهاز؛ المتابعة فقط لا تحتاجه.', 'Create and Manage work with an AI agent on your own subscription (never API keys). Set it up once on this machine; Monitor only does not need it.')} ${welcomeSetup ? '' : `<button type="button" class="btn sm" data-welcome-setup>${A('جهّز الوكيل', 'Set up the agent')}</button>`}</p>${welcomeSetup ? agentSetupCard() : ''}</div>`;
  }
  // PF-0163: an unfinished new project (this browser's draft) is one click away.
  function unfinishedCreation() {
    if (readOnly) return '';
    const draft = wizDraft();
    if (!draft?.form?.name) return '';
    return `<section class="wsbanner note" data-unfinished-new><div class="row" style="flex-wrap:wrap"><span class="grow small">${draft.step === 'progress' ? A(`إنشاء المشروع «${esc(draft.form.name)}» لم يُستكمل في هذه الصفحة.`, `Creating the project “${esc(draft.form.name)}” was not finished in this page.`) : A(`لديك مشروع جديد لم يكتمل إعداده: «${esc(draft.form.name)}».`, `You have a new project you did not finish setting up: “${esc(draft.form.name)}”.`)}</span><a class="btn sm" href="#/new">${A('أكمل من حيث توقفت', 'Continue where you left off')}</a></div></section>`;
  }
  // PF-0191 (stage 6): the guided welcome — three short paths, each saying what it writes, then
  // this machine's agents. The same intents, hooks and agent line as before.
  function welcomePanel() {
    const lead = `<p class="wl-k">${A('أهلًا بك', 'Welcome')}</p><h1 id="page-h" class="wl-t">${A('أهلًا في YallaFlow. لنجهّز مشروعك الأول.', 'Welcome to YallaFlow. Let’s get your first project in shape.')}</h1>`;
    if (readOnly) return `<section class="welcome wl-ro" data-welcome-ro>${lead}<p class="wl-p">${A('لا توجد مشاريع في الكونسول بعد. ابدأ مشروعًا جديدًا، أو أضف مشروع YallaFlow موجودًا.', 'There are no projects in the console yet. Start a new project, or add an existing YallaFlow project.')}</p><p class="small muted">${A('هذا الكونسول للقراءة فقط، فلا يمكن إضافة مشروع من هنا. شغّل', 'This console is read-only, so no project can be added here. Run')} <code class="ltr">yallaflow console add &lt;folder&gt;</code>.</p></section>`;
    const card = (intent, icon, title, text, button, needs, writes) => `<article class="intentcard" data-intent="${intent}"><span class="intent-ico" aria-hidden="true">${icon}</span><div class="ic-b"><h2>${title}</h2><p class="small">${text}</p><p class="tiny muted">${needs}</p><p class="ic-w tiny" dir="auto"><span class="muted">${A('يكتب:', 'Writes:')}</span> ${writes}</p></div><button type="button" class="btn ${intent === 'create' ? 'go' : ''}" data-intent-go="${intent}">${button} <span aria-hidden="true">${fwdArrow()}</span></button></article>`;
    const withAgent = A('يعمل مع وكيل ذكاء اصطناعي', 'Works with an AI agent');
    return `<section class="welcome" data-welcome aria-labelledby="page-h">${lead}
      <p class="wl-p">${A('وكلاؤك ينجزون العمل، وYallaFlow يتأكد أن كل تغيير مفهوم، وأن قراراته لك، وأنه متحقَّق منه ومحفوظ. لا يتغيّر شيء في كودك بلا مهمة، وأنت وحدك توافق على القرارات المهمة.', 'Your coding agents do the work. YallaFlow makes sure every change is understood, decided by you, verified and remembered. Nothing changes in your code without a work item, and only you approve the decisions that matter.')}</p>
      <p class="wl-q"><b>${A('بماذا تريد أن تبدأ؟ يمكنك تغيير ذلك لاحقًا لأي مشروع.', 'What would you like to do first? You can change this later for any project.')}</b></p>
      <div class="intentgrid">
        ${card('create', '✦', A('ابدأ مشروعًا جديدًا', 'Start a new project'), A('صف فكرتك والنتيجة التي تريدها. وكيلك يساعدك في اختيار التقنية ووضع الخطة، وYallaFlow يتابع التنفيذ والأدلة.', 'Describe your idea and the outcome you want. Your agent helps choose the stack and plan the work; YallaFlow keeps track of the work and its evidence.'), A('ابدأ مشروعًا جديدًا', 'Start a new project'), withAgent, A('مجلد جديد تختاره', 'a new folder you choose'))}
        ${card('manage', '⊞', A('جهّز مجلدًا موجودًا', 'Set up an existing folder'), A('YallaFlow يفهم المشروع أولاً مع وكيلك، ويعرض عليك ما سيضيفه قبل أي تغيير. ملفاتك وتاريخ Git يبقيان كما هما.', 'YallaFlow first understands the project with your agent, and shows you what it would add before changing anything. Your files and Git history stay as they are.'), A('اختر مجلد المشروع', 'Choose the project folder'), withAgent, `<span class="ltr">.yallaflow/</span> ${A('وبلوكات مُدارة، بعد علامتك', '+ managed blocks, after your tick')}`)}
        ${card('monitor', '◫', A('تابِع مشروع فريق', 'Monitor a team project'), A('شاهد مهام مشروع YallaFlow موجود وتقدّمه مباشرة. لا شيء يتغيّر في المشروع من هنا.', 'Watch the work and progress of an existing YallaFlow project, live. Nothing in the project changes from here.'), A('اختر مشروعًا للمتابعة', 'Choose a project to monitor'), A('بدون وكيل · للمشاريع التي فيها سجلات YallaFlow', 'No agent needed · for projects that already have YallaFlow records'), A('لا شيء', 'nothing'))}
      </div><div class="wl-agent card">${welcomeAgentLine()}</div></section>`;
  }
  const fwdArrow = () => (typeof lang !== 'undefined' && lang === 'ar' ? '←' : '→');
  function chooseIntent(intent) {
    // PF-0175: the choice is remembered; setup counts as complete only when a project joins (server side).
    savePrefs({ onboarding: { intent } });
    if (intent === 'create') { location.hash = '#/new'; return; }
    folderIntent = intent;
    openFolder('existing');
  }
  // PF-0170: one visible loader for a page that cannot draw yet (still for reduced motion).
  const pageLoader = (text = A('جارٍ التحميل…', 'Loading…')) => `<div class="pageload" role="status" aria-live="polite"><span class="pageload-spin" aria-hidden="true"></span><span>${text}</span></div>`;
  // PF-0191 (Control Room+): Home leads with the next step across projects, then every decision
  // waiting for you (the agent inbox among them), the agents, and the project cards; a first-time
  // checklist and this machine's agents sit beside them.
  function viewProjects() {
    if (!overview) return pageLoader(A('جارٍ تحميل المشاريع…', 'Loading projects…'));
    const entries = overview.map((entry) => ({ ...entry, f: projectFacts(entry, lanesOf(entry.project.id)) }));
    const shown = orderProjects(entries).filter((entry) => projectMatches(entry, pflt));
    const none = entries.length && !shown.length ? `<p class="small muted pempty">${A('لا يوجد مشروع مطابق.', 'No project matches.')} <button type="button" class="linkbtn" data-pf-reset>${A('امسح البحث والفلتر', 'Clear search and filter')}</button></p>` : '';
    const h = new Date().getHours();
    const waitingN = overview.length ? decisions('home').length : 0;
    const running = agentsOn ? (execView?.lanes ?? []).filter((lane) => ['working', 'starting'].includes(laneStatus(lane)?.key)).length : 0;
    const sub = overview.length ? [waitingN ? A(`${waitingN} ${waitingN === 1 ? 'قرار ينتظرك' : 'قرارات تنتظرك'}`, `${waitingN} decision${waitingN === 1 ? ' waits' : 's wait'} for you`) : A('لا قرار ينتظرك', 'No decision waits for you'), A(`${overview.length} ${overview.length === 1 ? 'مشروع' : 'مشاريع'}`, `${overview.length} project${overview.length === 1 ? '' : 's'}`), agentsOn ? A(`${running} ${running === 1 ? 'وكيل يعمل' : 'وكلاء يعملون'}`, `${running} agent${running === 1 ? '' : 's'} running`) : ''].filter(Boolean).join(' · ') : '';
    const head = `<div class="phead"><div class="ph-l"><h1 id="page-h">${h < 12 ? A('صباح الخير', 'Good morning') : h < 18 ? A('مساء الخير', 'Good afternoon') : A('مساء الخير', 'Good evening')}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${readOnly ? '' : `<div class="ph-act"><button type="button" class="btn" data-folder-open="existing">${ic('add')}${A('أضف مشروعًا موجودًا', 'Add an existing project')}</button><a class="btn go" href="#/new">${ic('plus')}${A('مشروع جديد', 'New project')}</a></div>`}</div>`;
    const tail = `${unavailable.length ? `<p class="small" style="margin-top:14px">${A('غير متاحة (نُقل المجلد أو حُذف):', 'Unavailable (folder moved or deleted):')} ${unavailable.map((u) => `<span class="ltr tag">${esc(u)}${readOnly ? '' : ` <button type="button" class="tagx" data-remove-project-root="${esc(u)}" aria-label="${esc(A(`أزل ${u} من الكونسول`, `Remove ${u} from the console`))}">✕</button>`}</span>`).join(' ')}</p>` : ''}
      ${devPanel(A('إدارة قائمة المشاريع', 'Manage the project list'), ['yallaflow console add <folder>', 'yallaflow console remove <folder>', 'yallaflow console list'])}`;
    if (!overview.length) return `${unfinishedCreation()}${welcomePanel()}${tail}`; // PF-0191 (stage 6): the welcome carries the page's heading
    const side = gettingStarted() + machineCard();
    const list = `<section class="sec" aria-labelledby="h-pr"><div class="sec-h"><h2 id="h-pr">${A('المشاريع', 'Projects')}</h2><span class="cnt">${entries.length}</span><span class="small muted sec-note">${agentsOn ? A('حالة كل مشروع، وعمله المفتوح، ووكلاؤه — والخطوة التالية.', 'Each project’s state, open work and agents — and what to do next.') : A('حالة كل مشروع وعمله المفتوح — والخطوة التالية.', 'Each project’s state and open work — and what to do next.')}</span></div>
      ${entries.length > 1 ? projectsToolbar(entries) : ''}<section class="projects">${shown.map(projectCard).join('')}</section>${none}</section>`;
    return `${head}${unfinishedCreation()}<div class="g-main ${side ? '' : 'solo'}"><div class="gcol">${nextStep('home')}${limitNotices()}${needsSection('home')}${agentsSec('home')}${list}</div>${side ? `<aside class="col-side" aria-label="${A('البداية وهذا الجهاز', 'Getting started and this machine')}">${side}</aside>` : ''}</div>${tail}`;
  }

  // ---------- team: Git worktrees (checkouts), never presented as agent sessions ----------
  let team = null;
  async function loadTeam() {
    try { team = await api(`/api/p/${pid}/worktrees`); } catch (e) { team = { error: e.message }; }
  }
  const baseName = (p) => String(p).split(/[\\/]/).filter(Boolean).at(-1) ?? p;
  // PF-0112: the Agents view — every lane across this console's projects, one inbox of open
  // requests, and the session controls. Every button calls the same endpoint as the chat.
  const TASK_LABEL = {
    queued: { ar: 'في الطابور', en: 'Queued' }, starting: { ar: 'يبدأ', en: 'Starting' }, working: { ar: 'يعمل', en: 'Working' },
    'needs-you': { ar: 'بانتظارك', en: 'Needs you' }, paused: { ar: 'متوقف', en: 'Paused' }, interrupted: { ar: 'انقطع', en: 'Interrupted' },
    done: { ar: 'تم', en: 'Done' }, failed: { ar: 'فشل', en: 'Failed' }, skipped: { ar: 'تم تخطيه', en: 'Skipped' }, cancelled: { ar: 'أُلغي', en: 'Cancelled' }
  };
  const REASON_LABEL = {
    approval: { ar: 'بانتظار موافقتك على أداة', en: 'waiting for your approval' }, review: { ar: 'بانتظار مراجعتك', en: 'waiting for your review' },
    question: { ar: 'بانتظار إجابتك', en: 'waiting for your answer' }, reply: { ar: 'بانتظار ردك', en: 'waiting for your reply' },
    'usage-limit': { ar: 'بلغ حد الاستخدام', en: 'usage limit reached' }, 'agent-config': { ar: 'تغيّرت إعدادات الوكيل في المشروع (.codex/)؛ راجعها وابدأها بنفسك', en: 'the project’s agent settings (.codex/) changed; look at them and start it yourself' }, 'session-ended': { ar: 'انتهت الجلسة قبل اكتمال العمل', en: 'the session ended before the work was done' },
    'console-restart': { ar: 'أُغلق الكونسول أثناء العمل', en: 'the console stopped while it worked' }, cleanup: { ar: 'ما زالت هناك عمليات للوكيل تعمل', en: 'agent processes are still running' },
    crashed: { ar: 'تعطّل الوكيل', en: 'the agent crashed' }, developer: { ar: 'أنت أوقفته', en: 'you stopped it' }
  };
  const taskTone = (s) => ({ working: 'active', starting: 'active', 'needs-you': 'you', done: 'done', failed: 'fail', interrupted: 'paused', paused: 'paused', queued: 'todo', skipped: 'closed', cancelled: 'closed' }[s] ?? '');
  function xPermCard(p) {
    const left = p.expiresAt ? Math.max(0, Math.round((Date.parse(p.expiresAt) - Date.now()) / 60000)) : null;
    return `<div class="aperm open xperm"><div class="row"><span class="ptag">${esc(p.name ?? '')}${p.workId ? ` · <span class="ltr">${esc(p.workId)}</span>` : ''}</span><b class="grow">${esc(toolTitle(p.title))}</b>${left !== null ? `<span class="tiny muted">${A(`يتبقى ${left} د`, `${left} min left`)}</span>` : ''}</div>${permScope(p)}${p.detail ? `<pre class="pdetail" dir="ltr">${esc(p.detail)}</pre>` : ''}
      <div class="row">${(p.decisions ?? []).map((d) => `<button class="btn sm ${d === 'deny' ? 'ghost' : 'go'}" data-x-perm="${esc(p.requestId)}" data-x-pid="${esc(p.project)}" data-decision="${d}">${{ allow: A('اسمح مرة', 'Allow once'), allow_session: A('اسمح للجلسة', 'Allow for session'), deny: A('ارفض', 'Deny') }[d]}</button>`).join('')}${p.workId ? `<button class="btn sm ghost" data-x-open="${esc(p.project)}" data-x-work="${esc(p.workId)}">${A('افتح المحادثة', 'Open chat')}</button>` : ''}<span class="tiny muted">${A('إذا لم يرد أحد، سيُرفض الطلب تلقائيًا.', 'Unanswered requests are denied automatically.')}</span></div></div>`;
  }
  function xLane(lane) {
    const s = lane.session;
    const prov = s ? (s.provider === 'claude' ? 'Claude Code' : 'Codex') : '';
    const status = !s ? A('لا يوجد وكيل يعمل', 'No agent running') : lane.pending.length ? A('يحتاج موافقتك', 'needs your approval') : s.status === 'working' ? A('يعمل', 'working') : s.status === 'starting' ? A('يبدأ', 'starting') : s.status === 'connected' ? A('متصل', 'connected') : A('بانتظارك', 'idle, waiting for you');
    const workedMin = lane.workingSince ? Math.floor((Date.now() - Date.parse(lane.workingSince)) / 60000) : null;
    const since = workedMin !== null ? ` · ${A(`منذ ${mins(workedMin)}`, `for ${mins(workedMin)}`)}` : '';
    const step = lane.lastStep ? `<div class="tiny muted">${A('آخر خطوة', 'Last step')}: ${esc(lane.lastStep.title)}</div>` : '';
    const nowTasks = lane.runs.filter((run) => run.mode === 'now').flatMap((run) => run.lanes[0].tasks).slice(0, 3);
    const queues = lane.runs.filter((run) => run.mode !== 'now').slice(0, 3);
    const tasks = nowTasks;
    const controls = s && s.provider === 'codex' && !readOnly ? `${s.status === 'working' ? `<button class="btn sm ghost" data-x-act="cancel" data-x-pid="${esc(lane.project)}">${A('أوقف الدور', 'Stop turn')}</button>` : ''}<button class="btn sm ghost" data-x-act="end" data-x-pid="${esc(lane.project)}">${A('أنهِ الجلسة', 'End session')}</button>` : '';
    const laneBits = lane.kind === 'lane' ? `<span class="chip"><i></i>${A('مسار', 'Lane')}</span>` : '';
    const cleanupBtn = lane.kind === 'lane' && !s && !readOnly && latestMerge(lane)?.state === 'verified' ? `<button class="btn sm ghost" data-cleanup-open="${esc(lane.laneId ?? '')}" data-home="${esc(lane.parent ?? '')}">${A('تنظيف', 'Clean up')}</button>` : '';
    return `<section class="card xlane ${lane.kind === 'lane' ? 'islane' : ''}"><div class="row xl-h"><b class="grow xl-n" dir="auto">${esc(lane.name)}</b>${laneBits}${s ? `<span class="chip ${lane.pending.length ? 'you' : s.status === 'working' ? 'active' : 'wait'}"><i></i>${esc(prov)} · ${status}</span>` : `<span class="chip"><i></i>${status}</span>`}</div>
      ${lane.lockedBy ? `<p class="tiny muted">${esc(lane.lockedBy)}</p>` : ''}${lane.store === 'unreadable' ? `<p class="tiny fail">${A('ملف التشغيل غير مقروء ولن يُكتب فوقه', 'The runs file is unreadable and will not be overwritten')}: <span${trDir(lane, 'storeError')}>${trHtml(lane, 'storeError')}</span></p>` : lane.storeError ? `<p class="tiny fail"${trDir(lane, 'storeError')}>${trHtml(lane, 'storeError')}</p>` : ''}
      ${s?.workId ? `<div class="small">${A('على', 'On')} <a href="#" data-x-open="${esc(lane.project)}" data-x-work="${esc(s.workId)}" class="ltr">${esc(s.workId)}</a>${since}</div>` : ''}${step}
      ${tasks.length ? `<ul class="xtasks">${tasks.map((task) => `<li><span class="chip ${taskTone(task.state)}"><i></i>${L(TASK_LABEL[task.state] ?? { ar: esc(task.state), en: esc(task.state) })}</span> <a href="#" data-x-open="${esc(lane.project)}" data-x-work="${esc(task.workId)}" class="ltr">${esc(task.workId)}</a>${task.reason && REASON_LABEL[task.reason] ? ` <span class="tiny muted">${L(REASON_LABEL[task.reason])}${task.retryAt ? ` · ${A('يعود', 'retry')} ${esc(task.retryAt)}` : ''}</span>` : ''}${task.itemDone && task.state !== 'done' ? ` <span class="tiny muted">${A('اكتمل العمل؛ الجلسة ما زالت مفتوحة', 'work DONE; the session is still open')}</span>` : ''}</li>`).join('')}</ul>` : ''}
      ${queues.map((run) => xRun(lane, run)).join('')}
      ${lane.kind === 'lane' ? mergeBlock(lane) : ''}
      ${controls || cleanupBtn ? `<div class="row xl-a">${controls}${cleanupBtn}</div>` : ''}</section>`;
  }
  const RUN_LABEL = { running: { ar: 'يعمل', en: 'running' }, paused: { ar: 'متوقف', en: 'paused' }, finished: { ar: 'انتهى', en: 'finished' }, cancelled: { ar: 'أُلغي', en: 'cancelled' } };
  function xRun(lane, run) {
    const list = run.lanes[0].tasks;
    const live = ['finished', 'cancelled'].includes(run.state) ? false : true;
    const btn = (act, label, extra = '', cls = 'ghost') => `<button class="btn sm ${cls}" data-run-act="${act}" data-x-pid="${esc(lane.project)}" data-run="${esc(run.id)}" ${extra}>${label}</button>`;
    const queuedIds = list.filter((task) => task.state === 'queued').map((task) => task.id);
    const head = list.find((task) => task.state === 'queued');
    const assisted = live && head && head.provider === 'claude' && !list.some((task) => ['starting', 'working', 'needs-you'].includes(task.state));
    return `<div class="xrun"><div class="row xr-h"><b>${A('طابور', 'Queue')}</b><span class="chip ${run.state === 'running' ? 'active' : run.state === 'finished' ? 'done' : run.state === 'cancelled' ? 'closed' : 'paused'}"><i></i>${L(RUN_LABEL[run.state] ?? { ar: esc(run.state), en: esc(run.state) })}</span>${run.awaitNext ? `<span class="tiny muted">${A('بانتظار «تابع»', 'waiting for Continue')}</span>` : ''}${run.held ? `<span class="tiny muted">${A('متوقف مؤقتًا', 'paused by you')}</span>` : ''}${run.cancelAfter ? `<span class="tiny muted">${A('سيُلغى بعد المهمة الحالية', 'cancels after the current task')}</span>` : ''}</div>
      <ol class="xtasks">${list.map((task) => {
        const qi = queuedIds.indexOf(task.id);
        const acts = readOnly ? '' : [
          ['interrupted', 'paused'].includes(task.state) && task.provider === 'codex' ? btn('resume', A('استأنف', 'Resume'), `data-task="${esc(task.id)}"`, 'go') : '',
          ['failed', 'paused', 'interrupted'].includes(task.state) ? btn('retry', A('أعد المحاولة', 'Retry'), `data-task="${esc(task.id)}"`) : '',
          ['queued', 'paused', 'failed', 'interrupted'].includes(task.state) ? btn('skip', A('تخطَّ', 'Skip'), `data-task="${esc(task.id)}"`) : '',
          qi > 0 ? btn('up', '↑', `data-task="${esc(task.id)}" aria-label="${A('لأعلى', 'Up')}"`) : '',
          qi !== -1 && qi < queuedIds.length - 1 ? btn('down', '↓', `data-task="${esc(task.id)}" aria-label="${A('لأسفل', 'Down')}"`) : ''
        ].join('');
        return `<li><span class="xr-n" aria-hidden="true"></span><span class="chip ${taskTone(task.state)}"><i></i>${L(TASK_LABEL[task.state] ?? { ar: esc(task.state), en: esc(task.state) })}</span> <a href="#" data-x-open="${esc(lane.project)}" data-x-work="${esc(task.workId)}" class="ltr">${esc(task.workId)}</a>${(() => { const it = itemsOf(lane.kind === 'lane' ? lane.parent : lane.project).find((x) => x.id === task.workId); return it ? ` <span class="xr-tt" dir="auto">${esc(it.title)}</span>` : ''; })()}${task.provider === 'claude' ? ' <span class="tiny muted">Claude Code</span>' : ''}${task.reason && REASON_LABEL[task.reason] ? ` <span class="tiny muted">${L(REASON_LABEL[task.reason])}${task.retryAt ? ` · ${A('يعود', 'retry')} ${esc(task.retryAt)}` : ''}</span>` : ''}${acts ? `<span class="xacts">${acts}</span>` : ''}</li>`;
      }).join('')}</ol>
      ${assisted ? `<p class="tiny">${A(`ابدأ ${esc(head.workId)} في Claude Code واربطه من المحادثة. لا يستطيع الكونسول تشغيل Claude Code بنفسه.`, `Start ${esc(head.workId)} in Claude Code and link it from the chat. The console cannot start Claude Code itself.`)}</p>` : ''}${queueWaitNote(lane, run)}
      ${live && !readOnly ? `<div class="row xr-a">${run.held || run.awaitNext ? btn('next', A('تابع الطابور', 'Continue queue'), '', 'go') : btn('pause', A('أوقف بعد الحالية', 'Pause after current'))}${run.cancelAfter ? '' : btn('cancel-after', A('ألغِ بعد الحالية', 'Cancel after current'))}${btn('cancel-now', A('ألغِ الآن', 'Cancel now'))}${run.options?.provider !== 'claude' && lane.userSessions ? btn('switch', A('تابع الباقي بـ Claude Code', 'Continue the rest with Claude Code'), 'data-provider="claude"') : ''}${run.options?.provider === 'claude' ? btn('switch', A('تابع الباقي بـ Codex', 'Continue the rest with Codex'), 'data-provider="codex"') : ''}</div>` : ''}</div>`;
  }
  // PF-0143 (B5): a queue whose next task cannot start because another session holds the
  // checkout says so, with what the developer can do (Claude Code has no Stop in the console).
  function queueBlock(lane, run) {
    if (['finished', 'cancelled'].includes(run.state) || run.held || run.awaitNext) return null;
    const list = run.lanes[0].tasks;
    if (list.some((task) => ['starting', 'working', 'needs-you'].includes(task.state))) return null;
    const head = list.find((task) => task.state === 'queued');
    const s = lane.session;
    if (!head || head.provider === 'claude' || !s || s.workId === head.workId) return null;
    return { head, session: s };
  }
  function queueWaitNote(lane, run) {
    const b = queueBlock(lane, run);
    if (!b) return '';
    const who = PROVIDER[b.session.provider] ?? esc(b.session.provider);
    const on = b.session.workId ? A(` على ${esc(b.session.workId)}`, ` on ${esc(b.session.workId)}`) : '';
    const how = b.session.provider === 'claude' ? A('اكتب /exit في نافذة أوامر Claude Code لإغلاقها؛ سيتابع الطابور تلقائيًا.', 'Type /exit in the Claude Code terminal to close it; the queue continues by itself.') : A('أنهِ تلك الجلسة من محادثتها؛ سيتابع الطابور تلقائيًا.', 'End that session from its chat; the queue continues by itself.');
    return `<p class="tiny warn" role="status" data-queue-wait>⏸ ${A(`ينتظر الطابور إغلاق جلسة ${who}${on} قبل أن يبدأ ${esc(b.head.workId)}.`, `The queue waits for the ${who} session${on} to close before it starts ${esc(b.head.workId)}.`)} ${how}</p>`;
  }
  // The same signal on the Workspace, for this project's queues.
  function queueStrip() {
    const notes = (execView?.lanes ?? []).filter((lane) => lane.project === pid).flatMap((lane) => lane.runs.map((run) => queueWaitNote(lane, run))).filter(Boolean);
    return notes.length ? `<section class="panel" style="margin-bottom:12px">${notes.join('')}</section>` : '';
  }
  // PF-0132: the Agents page lives in Projects (the Needs-you inbox and each card's agents) and
  // in Worktrees (this project's queues, merges and session controls). #/agents lands on the inbox.
  function limitNotices() {
    return (execView?.limits ?? []).map((limit) => `<section class="errbar" role="status"><b>${A(`${limit.provider === 'codex' ? 'Codex' : 'Claude Code'} وصل إلى حد الاستخدام${limit.retryAt ? ` (يرجع ${esc(limit.retryAt)})` : ''}. الطوابير التي عليه متوقفة.`, `${limit.provider === 'codex' ? 'Codex' : 'Claude Code'} reached its usage limit${limit.retryAt ? ` (try again at ${esc(limit.retryAt)})` : ''}. Queues on it are paused.`)}</b><p class="small">${A('استأنف المهمة المتوقفة عندما يتجدد الحد، أو تابع الباقي بالوكيل الآخر من بطاقة الطابور.', 'Resume the paused task when the limit resets, or continue the rest with the other agent from the queue card.')}</p></section>`).join('');
  }
  const lanesOf = (projectId) => (execView?.lanes ?? []).filter((lane) => lane.project === projectId || (lane.kind === 'lane' && lane.parent === projectId));
  // PF-0169: what one agent lane is doing now, for a project card — or null when all it holds is
  // history. A run task whose work item is DONE or closed, or that has finished, is history; a
  // paused or interrupted task (a console restart interrupts live ones) can be resumed.
  const FINAL_TASK = ['done', 'failed', 'skipped', 'cancelled'];
  function laneStatus(lane, closed = new Set()) {
    const s = lane.session;
    const tasks = lane.runs.filter((run) => !['finished', 'cancelled'].includes(run.state)).flatMap((run) => (run.lanes ?? []).flatMap((entry) => entry.tasks ?? [])).filter((task) => !FINAL_TASK.includes(task.state) && !closed.has(task.workId));
    const resumable = tasks.find((task) => ['paused', 'interrupted', 'starting', 'working', 'needs-you'].includes(task.state));
    const queued = tasks.find((task) => task.state === 'queued');
    const work = s?.workId ?? resumable?.workId ?? queued?.workId ?? null;
    if (lane.pending?.length) return { key: 'approval', tone: 'you', label: A('بحاجة إلى موافقتك', 'needs your approval'), work };
    if (s?.status === 'working') return { key: 'working', tone: 'active', label: A('يعمل', 'working'), work };
    if (s?.status === 'starting') return { key: 'starting', tone: 'active', label: A('جارٍ البدء', 'starting'), work };
    if (s) return { key: 'session', tone: 'wait', label: s.status === 'connected' ? A('الجلسة مفتوحة', 'session open') : A('الجلسة بانتظارك', 'session waiting for you'), work };
    if (resumable) return { key: 'paused', tone: 'idle', label: A('متوقف — يمكن استئنافه', 'paused — can resume'), work };
    if (queued) return { key: 'queued', tone: 'todo', label: A('في الطابور', 'queued'), work };
    if (lane.kind === 'lane') return { key: 'lane', tone: 'todo', label: A('لا يوجد وكيل يعمل', 'no agent running'), work: null };
    return null;
  }
  function laneRow(lane, st) {
    const s = lane.session;
    const prov = s ? (s.provider === 'claude' ? ['c', 'Claude Code'] : ['x', 'Codex']) : null;
    const workedMin = st.key === 'working' && lane.workingSince ? Math.floor((Date.now() - Date.parse(lane.workingSince)) / 60000) : null;
    const detail = [s && lane.lastStep?.title ? esc(lane.lastStep.title) : '', workedMin !== null ? A(`منذ ${mins(workedMin)}`, `for ${mins(workedMin)}`) : ''].filter(Boolean).join(' · ');
    return `<li class="plane" data-lane-state="${st.key}"><span class="plane-prov ${prov ? prov[0] : ''}" ${prov ? `title="${prov[1]}"` : ''} aria-hidden="true">${prov ? prov[0].toUpperCase() : '–'}</span><div class="grow plane-body"><div class="plane-top">${st.work ? `<a href="#" class="ltr" data-x-open="${esc(lane.project)}" data-x-work="${esc(st.work)}">${esc(st.work)}</a>` : ''}${lane.kind === 'lane' ? `<span class="tag ltr" title="${esc(A('مسار (worktree)', 'Lane (worktree)'))}">${esc(lane.name)}</span>` : ''}</div>${detail ? `<div class="tiny muted plane-step">${detail}</div>` : ''}</div><span class="chip ${st.tone}"><i></i>${prov ? `<span class="sr-only">${prov[1]}: </span>` : ''}${st.label}</span></li>`;
  }
  // The work items a card treats as history for its agent rows: DONE or closed in its snapshot.
  const closedWork = (snap) => new Set((snap?.items ?? []).filter((it) => ['done', 'closed'].includes(it.state)).map((it) => it.id));
  function cardAgents(project, closed = new Set()) {
    if (!agentsOn || !execView) return '';
    const rows = lanesOf(project.id).map((lane) => [lane, laneStatus(lane, closed)]).filter(([, st]) => st);
    // PF-0169: no panel when nothing is live — history stays on Worktrees.
    if (!rows.length) return '';
    return `<div class="pagents"><ul class="planes" aria-label="${esc(A('الوكلاء', 'Agents'))}">${rows.map(([lane, st]) => laneRow(lane, st)).join('')}</ul><button type="button" class="linkbtn tiny" data-open-project="${esc(project.id)}" data-open-view="team">${A('الطوابير والدمج والتحكم في الجلسة', 'Queues, merges and session controls')} ${fwd()}</button></div>`;
  }

  // ---------- PF-0169: the Projects page — what each card says, from recorded data only ----------
  let pflt = { q: '', st: 'all', sort: 'recent' };
  let projOrder = null; // { sort, ids }: the card order, frozen for this visit so live updates never reshuffle it
  const OPEN_STATES = ['new', 'active', 'paused', 'you', 'fail'];
  const SETUP_UNDERSTANDING = ['PROJECT_UNDERSTANDING_REQUIRED', 'PROJECT_UNDERSTANDING_IN_PROGRESS', 'PROJECT_UNDERSTANDING_AWAITING_REVIEW'];
  // An item's latest recorded moment: its last activity, else its last update, else its creation.
  const lastMoment = (it) => it.lastActivityAt ?? it.updatedAt ?? it.createdAt ?? '';
  const byRecent = (a, b) => String(lastMoment(b)).localeCompare(String(lastMoment(a)));
  function projectFacts(entry, lanes = []) {
    const closed = closedWork(entry.snap);
    const live = lanes.map((lane) => laneStatus(lane, closed)).filter(Boolean);
    const agents = {
      live: live.length,
      pending: lanes.reduce((n, lane) => n + (lane.pending?.length ?? 0), 0),
      working: live.filter((st) => ['working', 'starting'].includes(st.key)).length
    };
    const understanding = entry.health?.understanding ?? null;
    const baselineId = entry.health?.baselineId ?? null;
    const s = entry.snap;
    if (entry.error || !s) return { error: entry.error ?? 'unavailable', items: 0, open: 0, done: 0, held: 0, you: 0, fail: 0, invalid: 0, lastAt: null, current: null, closed, understanding, baselineId, ...agents };
    const items = s.items ?? [];
    const open = items.filter((it) => OPEN_STATES.includes(it.state));
    const active = s.project?.activeWork ?? null;
    // The item the card leads with: one waiting for you, then a failing one, then the
    // project's active work, then the most recent open item.
    const current = open.find((it) => it.state === 'you') ?? open.find((it) => it.state === 'fail') ?? open.find((it) => it.id === active) ?? [...open].sort(byRecent)[0] ?? null;
    return {
      error: null,
      items: items.length,
      open: open.length,
      done: items.filter((it) => it.state === 'done').length,
      held: items.filter((it) => it.state === 'held').length,
      you: open.filter((it) => it.state === 'you').length,
      fail: open.filter((it) => it.state === 'fail').length,
      invalid: s.invalid?.length ?? 0,
      lastAt: items.map(lastMoment).filter(Boolean).sort().at(-1) ?? null,
      current,
      closed,
      understanding,
      baselineId,
      ...agents
    };
  }
  // One execution state per card; "working" only with a working agent session.
  function projectState(f) {
    if (f.error) return { key: 'error', tone: 'fail', label: A('السجلات غير مقروءة', 'Records unreadable') };
    if (f.pending || f.you) return { key: 'you', tone: 'you', label: A('بانتظارك', 'Needs you') };
    if (f.fail) return { key: 'fail', tone: 'fail', label: A('فشل أحد الفحوص', 'A check failed') };
    if (f.working) return { key: 'running', tone: 'active', label: A('وكيل يعمل', 'Agent working') };
    if (f.open) return { key: 'open', tone: 'openw', label: A('مهام مفتوحة', 'Open work') };
    if (f.done) return { key: 'done', tone: 'done', label: A('اكتملت كل المهام', 'All tasks completed') };
    return { key: 'empty', tone: 'todo', label: A('لا يوجد عمل بعد', 'No work yet') };
  }
  const needsSetup = (f, readinessData = null) => SETUP_UNDERSTANDING.includes(f.understanding) || Boolean(readinessData?.steps?.some((st) => st.id === 'agent' && st.status === 'choose'));
  // The one next action a card offers, from recorded state and an existing console destination.
  // ctx: { monitor, readOnly, readiness } — readiness is known only for the current project.
  function nextAction(projectId, f, { monitor = false, readOnly: ro = false, readiness: rd = null } = {}) {
    if (f.error) return null;
    const write = !monitor && !ro;
    const item = (it, label, attn = false) => ({ kind: 'item', work: it.id, label, attn });
    const view = (v, label, attn = false) => ({ kind: 'view', view: v, label, attn });
    if (f.pending && write) return { kind: 'inbox', label: A('راجع طلب الوكيل', 'Review the agent request'), attn: true };
    const you = f.current?.state === 'you' ? f.current : null;
    if (you) return write ? item(you, you.waitingFor?.kind === 'question' ? A('أجب عن السؤال', 'Answer the question') : A('راجع القرار', 'Review the decision'), true) : item(you, A(`افتح ${you.id}`, `Open ${you.id}`));
    if (write && f.understanding === 'PROJECT_UNDERSTANDING_AWAITING_REVIEW') return f.baselineId ? { kind: 'item', work: f.baselineId, label: A('راجع فهم المشروع', 'Review project understanding'), attn: true } : view('map', A('راجع فهم المشروع', 'Review project understanding'), true);
    if (write && f.understanding === 'PROJECT_UNDERSTANDING_REQUIRED') return view('map', A('ابدأ فهم المشروع', 'Start project understanding'));
    if (write && f.understanding === 'PROJECT_UNDERSTANDING_IN_PROGRESS') return f.baselineId ? { kind: 'item', work: f.baselineId, label: A('تابع فهم المشروع', 'Continue project understanding') } : view('map', A('تابع فهم المشروع', 'Continue project understanding'));
    if (write && rd?.steps?.some((st) => st.id === 'agent' && st.status === 'choose')) return view('settings/agents', A('تابع الإعداد', 'Continue setup'));
    if (f.current?.state === 'fail') return item(f.current, A('افتح المهمة التي فشلت', 'Open the failing work'), true);
    if (f.working) return view('team', A('اعرض العمل الجاري', 'View running work'));
    if (f.current) return item(f.current, A(`تابع ${f.current.id}`, `Continue ${f.current.id}`));
    return null;
  }
  // The filters never overlap: each project falls in exactly one, by this precedence, so the
  // counts add up to All. "Open work" says nothing about agents running.
  const FILTERS = [
    ['all', { ar: 'الكل', en: 'All' }],
    ['attention', { ar: 'بانتظارك', en: 'Needs you' }],
    ['setup', { ar: 'يحتاج إعدادًا', en: 'Needs setup' }],
    ['open', { ar: 'مهام مفتوحة', en: 'Open work' }],
    ['idle', { ar: 'لا توجد مهام مفتوحة', en: 'No open work' }]
  ];
  function projectGroup(entry) {
    const st = projectState(entry.f).key;
    if (['you', 'fail', 'error'].includes(st)) return 'attention';
    if (needsSetup(entry.f, entry.project.id === pid && readiness?.pid === pid ? readiness.data : null)) return 'setup';
    if (['running', 'open'].includes(st)) return 'open';
    return 'idle';
  }
  const projectFilterKey = (entry, key) => key === 'all' || projectGroup(entry) === key;
  function projectMatches(entry, by) {
    const q = String(by.q ?? '').trim().toLowerCase();
    if (q && !`${entry.project.name ?? ''}\n${entry.project.root ?? ''}`.toLowerCase().includes(q)) return false;
    return projectFilterKey(entry, by.st ?? 'all');
  }
  const GROUP_RANK = { attention: 0, setup: 1, open: 2, idle: 3 };
  function sortProjects(entries, sort) {
    const recent = (a, b) => String(b.f.lastAt ?? '').localeCompare(String(a.f.lastAt ?? '')) || String(a.project.name).localeCompare(String(b.project.name));
    return [...entries].sort(sort === 'attention' ? (a, b) => GROUP_RANK[projectGroup(a)] - GROUP_RANK[projectGroup(b)] || recent(a, b) : recent);
  }
  // Frozen per visit: a project that becomes active later keeps its place until the page is
  // opened again or the order is changed; a newly added project goes last.
  function orderProjects(entries) {
    if (!projOrder || projOrder.sort !== pflt.sort) projOrder = { sort: pflt.sort, ids: [] };
    // Projects not placed yet (the first draw, or one added since) go after the placed ones, in sort order.
    const fresh = sortProjects(entries.filter((e) => !projOrder.ids.includes(e.project.id)), pflt.sort);
    projOrder.ids.push(...fresh.map((e) => e.project.id));
    const at = (e) => projOrder.ids.indexOf(e.project.id);
    return [...entries].sort((a, b) => at(a) - at(b));
  }
  function projectsToolbar(entries) {
    const count = (key) => entries.filter((e) => projectFilterKey(e, key)).length;
    const chips = FILTERS.map(([key, label]) => [key, label, count(key)]).filter(([key, , n]) => key === 'all' || n || pflt.st === key)
      .map(([key, label, n]) => `<button type="button" class="fchip ${pflt.st === key ? 'on' : ''}" data-pf="${key}" aria-pressed="${pflt.st === key}">${L(label)} <span class="pfn">${n}</span></button>`).join('');
    return `<section class="ptools" aria-label="${esc(A('ابحث في المشاريع', 'Find a project'))}">
      <input type="search" data-pq value="${esc(pflt.q)}" placeholder="${esc(A('ابحث بالاسم أو المسار…', 'Search by name or path…'))}" aria-label="${esc(A('ابحث في المشاريع', 'Search projects'))}">
      <div class="pfchips" role="group" aria-label="${esc(A('تصفية حسب الحالة', 'Filter by status'))}">${chips}</div>
      <label class="psort tiny muted">${A('الترتيب', 'Order')} <select data-psort><option value="recent" ${pflt.sort === 'recent' ? 'selected' : ''}>${A('آخر نشاط', 'Latest activity')}</option><option value="attention" ${pflt.sort === 'attention' ? 'selected' : ''}>${A('ما ينتظرك أولًا', 'Needs attention first')}</option></select></label>
    </section>`;
  }
  function projectMenu(project) {
    const items = [
      readOnly ? '' : `<button type="button" role="menuitem" class="projmenu-item" data-open-folder="${esc(project.id)}"><span class="projmenu-check" aria-hidden="true">▢</span>${A('افتح المجلد', 'Open folder')}</button>`,
      `<button type="button" role="menuitem" class="projmenu-item" data-copy="${esc(project.root ?? '')}" data-copy-what="path"><span class="projmenu-check" aria-hidden="true">⧉</span>${A('انسخ المسار', 'Copy path')}</button>`,
      readOnly ? '' : `<div class="projmenu-sep" role="separator"></div><button type="button" role="menuitem" class="projmenu-item danger" data-remove-project="${esc(project.id)}"><span class="projmenu-check" aria-hidden="true">✕</span>${A('أزل من الكونسول…', 'Remove from the console…')}</button>`
    ].join('');
    return `<details class="pcard-menu" data-popmenu><summary class="pcard-more" aria-haspopup="menu" aria-label="${esc(A(`إجراءات أخرى لـ ${project.name}`, `More actions for ${project.name}`))}" title="${esc(A('إجراءات أخرى', 'More actions'))}"><span aria-hidden="true">⋯</span></summary><div class="projmenu-panel pcard-menu-panel" role="menu">${items}</div></details>`;
  }
  function nextButton(projectId, act) {
    if (!act) return '';
    const cls = `btn sm pcard-next ${act.attn ? 'attn' : ''}`;
    if (act.kind === 'inbox') return `<button type="button" class="${cls}" data-pinbox>${act.label}</button>`;
    if (act.kind === 'item') return `<button type="button" class="${cls}" data-x-open="${esc(projectId)}" data-x-work="${esc(act.work)}">${act.label}</button>`;
    return `<button type="button" class="${cls}" data-open-project="${esc(projectId)}" data-open-view="${esc(act.view)}">${act.label}</button>`;
  }
  function projectCard({ project, health, f }) {
    const here = project.id === pid;
    const monitor = projectMode(project.id) === 'monitor';
    const state = projectState(f);
    const act = nextAction(project.id, f, { monitor, readOnly, readiness: here && readiness?.pid === pid ? readiness.data : null });
    const tail = String(project.root ?? '').split(/[\\/]/).filter(Boolean).slice(-2).join('/');
    // Counts say only what is there; with nothing open, the state chip is the one empty-work message.
    const counts = f.error ? '' : [f.open ? A(`${f.open} مفتوح`, `${f.open} open`) : '', f.done ? A(`${f.done} مكتمل`, `${f.done} done`) : '', f.held ? A(`${f.held} متوقف`, `${f.held} on hold`) : ''].filter(Boolean).join(' · ');
    const it = f.current;
    const work = f.error
      ? `<p class="small pcard-err">${A('لا يستطيع YallaFlow قراءة سجلات هذا المشروع:', 'YallaFlow cannot read this project\'s records:')} ${esc(f.error)}</p>`
      : it
        ? `<a href="#" class="pcard-work" data-x-open="${esc(project.id)}" data-x-work="${esc(it.id)}"><span class="pcard-wid ltr">${esc(it.id)}</span><span class="pcard-wtitle" dir="auto">${esc(it.title)}</span><span class="tiny muted pcard-wst">${['you', 'fail'].includes(it.state) ? `${L(STATE[it.state])} · ` : ''}${esc(stName(curIndex(it)))}</span></a>`
        : '';
    return `<article class="pcard panel ${here ? 'here' : ''}" data-card-open="${esc(project.id)}" data-pstate="${state.key}">
        <header class="pcard-head"><div class="grow pcard-id"><div class="pcard-tline"><a class="pcard-title" href="#/map" data-open-project="${esc(project.id)}"><h2 dir="auto">${esc(project.name)}</h2></a>${here ? `<span class="tag pcard-here">${A('المشروع الحالي', 'Current')}</span>` : ''}</div><span class="ltr tiny muted pcard-path" title="${esc(project.root ?? '')}">…/${esc(tail)}</span></div>${projectMenu(project)}</header>
        <div class="row pcard-status"><span class="chip ${state.tone}" data-state-chip><i></i>${state.label}</span>${monitor ? `<span class="chip wait" data-mode-chip="monitor">👁 ${A('متابعة فقط', 'Monitor only')}</span>` : ''}${f.invalid ? `<span class="chip wait">⚠ ${f.invalid} ${A('سجلات غير سليمة', 'invalid records')}</span>` : ''}<span class="tiny muted pcard-counts">${counts}</span></div>
        ${work}
        ${cardAgents(project, f.closed)}
        ${cardHealth(project, health)}
        <footer class="pcard-foot"><button type="button" class="btn sm go" data-open-project="${esc(project.id)}">${A('افتح المشروع', 'Open project')}</button>${nextButton(project.id, act)}<span class="grow"></span><span class="tiny muted pcard-last">${f.lastAt ? A(`آخر نشاط ${ago(f.lastAt)}`, `Active ${ago(f.lastAt)}`) : ''}</span></footer>
      </article>`;
  }
  // Worktrees: this project's agent lanes in full (queues, Review & Merge, Clean up, session controls).
  function agentLanesSection() {
    if (!agentsOn) return '';
    const mine = lanesOf(pid);
    // PF-0191 (stage 5): a Control Room+ section — every lane as a card with its queue, merge and session controls.
    return `<section class="sec tm-sec xlanes-sec" id="agents" aria-labelledby="h-tm-ln"><div class="sec-h"><h2 id="h-tm-ln">${A('المسارات والطوابير', 'Lanes & queues')}</h2>${execView ? `<span class="cnt">${mine.length}</span>` : ''}</div><p class="small muted">${A('جلسات الوكلاء في هذا المشروع ومساراته: الطوابير، والدمج، والتحكم في الجلسة. كل زر هنا يفعل ما يفعله في المحادثة. طلبات الموافقة في «المشاريع».', 'Agent sessions in this project and its lanes: queues, merges and session controls. Each button does the same as in the chat. Approval requests are on Projects.')}</p>
      ${!execView ? `<p class="tiny muted">${execError ? esc(execError) : A('جارٍ التحميل…', 'Loading…')}</p>` : `<div class="xlanes">${mine.map(xLane).join('') || `<p class="card empty-s small muted">${A('لا يوجد وكيل يعمل.', 'No agent running.')}</p>`}</div>`}</section>`;
  }

  // ---------- PF-0191 (stage 3): Control Room+ — next step, decisions, agents, open work ----------
  // Home and Workspace are composed only from data the console already reads: the items waiting
  // for you or failing, agent permission requests (chat and execution inbox), a stopped agent,
  // readiness steps, the execution view (lanes, runs, tasks with their start and end), the
  // agent's session history, and runtime services whose exact command awaits approval. Nothing
  // is inferred, and every button reuses an existing handler (gate dialog with note and tick,
  // allow/deny, the answer form, Run & services for commands). Read-only and monitored projects
  // get the same information without the actions.
  const canAct = (projectId) => !consoleReadOnly && projectMode(projectId) !== 'monitor';
  const wcode = (id) => `<bdi class="ltr">${esc(id)}</bdi>`;
  const lockRule = (text) => `<p class="rule">${ic('lock')}<span>${text}</span></p>`;
  // How long something has waited, from its recorded time: "18 min", "2 h", "3 d".
  const waited = (at) => { const m = agoMin(at); if (m === null) return ''; return m < 60 ? A(`${m} د`, `${m} min`) : m < 1440 ? A(`${Math.round(m / 60)} س`, `${Math.round(m / 60)} h`) : A(`${Math.round(m / 1440)} يوم`, `${Math.round(m / 1440)} d`); };
  // A lane (worktree) is named by its home project, then its own lane name.
  const nameOf = (projectId) => { const p = projects.find((x) => x.id === projectId); if (p) return p.name; const lane = (execView?.lanes ?? []).find((l) => l.project === projectId); return lane ? [projects.find((x) => x.id === lane.parent)?.name, lane.name].filter(Boolean).join(' · ') : ''; };
  const DECISION_KIND = {
    gate: { ar: 'بوابة مراجعة', en: 'Review gate' }, question: { ar: 'سؤال لك', en: 'Question for you' }, baseline: { ar: 'مسودة فهم المشروع', en: 'Understanding draft' },
    perm: { ar: 'إذن للوكيل', en: 'Agent permission' }, cmd: { ar: 'موافقة على أمر', en: 'Command approval' }, stop: { ar: 'الوكيل متوقف', en: 'Agent stopped' },
    you: { ar: 'بانتظارك', en: 'Waiting for you' }, fail: { ar: 'فحص فشل', en: 'Failed check' }
  };
  const gateLabel = (g) => L(GATE_AR[g] ?? { ar: esc(g), en: esc(g) });
  // The items of a project as this page knows them: the open project's live snapshot, else the
  // project's snapshot read for Home.
  const itemsOf = (projectId) => (projectId === pid && snap ? items() : (overview ?? []).find((e) => e.project.id === projectId)?.snap?.items ?? []);
  const runtimeWaiting = () => (runtime?.pid === pid ? (runtime.data?.services ?? []).filter((sv) => sv.trust && !sv.trust.trusted) : []);
  // Every decision only the developer can make, in order: agent permission requests first (they
  // are denied automatically when nobody answers), a stopped agent, then items waiting for you,
  // oldest first, then runtime commands awaiting approval; failed checks come last.
  function decisions(scope = 'ws') {
    const home = scope === 'home';
    const mine = (projectId) => home || projectId === pid || lanesOf(pid).some((lane) => lane.project === projectId);
    const out = [];
    const local = agentsOn && agent?.pid === pid ? agent.pending ?? [] : [];
    for (const p of local) out.push({ kind: 'perm', project: pid, work: agent.session?.workId ?? null, p, local: true });
    for (const p of execView?.inbox ?? []) if (!(p.project === pid && agent?.pid === pid) && mine(p.project)) out.push({ kind: 'perm', project: p.project, work: p.workId ?? null, p });
    for (const s of stopNeed()) out.push({ kind: 'stop', project: pid, work: s.it.id, it: s.it, reason: s.reason });
    const sources = home ? (projects.length ? projects.map((p) => p.id) : []) : [pid];
    const waiting = [];
    const failing = [];
    for (const projectId of sources) for (const it of itemsOf(projectId)) {
      if (it.state === 'you') waiting.push({ kind: it.waitingFor?.kind === 'review' ? 'gate' : it.waitingFor?.kind === 'question' ? 'question' : it.waitingFor?.kind === 'baseline' ? 'baseline' : 'you', project: projectId, work: it.id, it, at: it.lastActivityAt ?? it.updatedAt ?? null });
      else if (it.state === 'fail') failing.push({ kind: 'fail', project: projectId, work: it.id, it, at: it.latestVerification?.at ?? it.lastActivityAt ?? null });
    }
    waiting.sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')));
    out.push(...waiting);
    for (const sv of runtimeWaiting()) out.push({ kind: 'cmd', project: pid, work: null, sv });
    failing.sort((a, b) => String(a.at ?? '').localeCompare(String(b.at ?? '')));
    return [...out, ...failing];
  }
  const itemLink = (d, label, cls = 'btn ghost') => (d.project === pid ? `<a class="${cls}" href="#/item/${encodeURIComponent(d.work)}">${label}</a>` : `<button type="button" class="${cls}" data-x-open="${esc(d.project)}" data-x-work="${esc(d.work)}">${label}</button>`);
  // A decision's title, its explanation, the rule, and its actions (none where nothing may change).
  function decisionParts(d) {
    const here = d.project === pid;
    const act = canAct(d.project);
    const it = d.it;
    const titleOf = it ? `<span class="dc-sub" dir="auto">${wcode(it.id)} ${esc(it.title)}</span>` : '';
    const prov = (p) => PROVIDER[p?.provider] ?? A('الوكيل', 'The agent');
    if (d.kind === 'gate') {
      const g = it.waitingFor.gate;
      return {
        title: A(`${gateLabel(g)} جاهزة لقرارك`, `The ${gateLabel(g)} is ready for your decision`),
        next: A(`راجع ${gateLabel(g)} في ${it.id}`, `Review the ${gateLabel(g)} of ${it.id}`),
        body: titleOf,
        rule: A('القرار لك وحدك. لازم ملاحظة وعلامة موافقة صريحة.', 'Only you can decide this. A note and an explicit tick are required.'),
        primary: act && here ? `<button type="button" class="btn you" data-gate="${esc(g)}" data-gate-item="${esc(it.id)}">${A('راجع وقرّر…', 'Review and decide…')}</button>` : '',
        more: itemLink(d, act && here ? A('افتح المهمة', 'Open the item') : A(`افتح ${it.id}`, `Open ${it.id}`), act && here ? 'btn ghost' : 'btn'),
        why: A('هذا أقدم قرار ينتظرك. الوكيل لا يكمل هذه المهمة قبل أن توافق أو تطلب تعديلات.', 'It is the oldest decision waiting for you. The agent does not continue this item until you approve it or ask for changes.')
      };
    }
    if (d.kind === 'question') {
      const qs = it.waitingFor.questions ?? [];
      return {
        title: A('سؤال ينتظر إجابتك', 'A question waits for your answer'),
        next: A(`أجب عن سؤال ${it.id}`, `Answer the question on ${it.id}`),
        body: `${titleOf}${qs.length ? `<span class="dc-sub">${qs.map(wcode).join(' · ')}</span>` : ''}`,
        rule: A('الإجابة لك وحدك، وتُسجَّل في YallaFlow.', 'Only you can answer this. Your answer is recorded in YallaFlow.'),
        primary: act && here ? `<button type="button" class="btn you" data-act="answer" data-act-item="${esc(it.id)}">${A('أجب…', 'Answer…')}</button>` : '',
        more: itemLink(d, A(`افتح ${it.id}`, `Open ${it.id}`), act && here ? 'btn ghost' : 'btn'),
        why: A('هذا أقدم قرار ينتظرك. الوكيل سأل ولا يكمل قبل إجابتك.', 'It is the oldest decision waiting for you. The agent asked and does not continue until you answer.')
      };
    }
    if (d.kind === 'baseline') return {
      title: A('مسودة فهم المشروع تنتظر مراجعتك', 'The project-understanding draft waits for your review'),
      next: A('راجع مسودة فهم المشروع', 'Review the project-understanding draft'),
      body: titleOf,
      rule: A('الموافقة لك وحدك. لا يصبح شيء منها جزءًا من ذاكرة المشروع قبلها.', 'Only you can approve it. Nothing becomes project memory before that.'),
      primary: act ? itemLink(d, A('راجع المسودة', 'Review the draft'), 'btn you') : '',
      more: act ? '' : itemLink(d, A(`افتح ${it.id}`, `Open ${it.id}`), 'btn'),
      why: A('المشروع لا يبدأ عملًا جديدًا قبل الموافقة على فهمه.', 'The project takes no new work until its understanding is approved.')
    };
    if (d.kind === 'perm') {
      const p = d.p;
      const buttons = (p.decisions ?? []).map((x) => `<button type="button" class="btn ${x === 'deny' ? '' : 'you'}" ${d.local ? `data-agent-perm="${esc(p.requestId)}"` : `data-x-perm="${esc(p.requestId)}" data-x-pid="${esc(d.project)}"`} data-decision="${x}">${{ allow: A('اسمح مرة', 'Allow once'), allow_session: A('اسمح للجلسة', 'Allow for this session'), deny: A('ارفض', 'Deny') }[x] ?? esc(x)}</button>`).join('');
      return {
        title: A(`${prov(p)} يطلب إذنك: ${esc(toolTitle(p.title ?? ''))}`, `${prov(p)} asks for your permission: ${esc(p.title ?? '')}`),
        next: A(`أجب عن طلب الإذن من ${prov(p)}`, `Answer ${prov(p)}'s permission request`),
        body: `${permScope(p)}${p.detail && !p.command ? `<pre class="cmdbox" dir="ltr">${esc(p.detail)}</pre>` : ''}${d.work ? `<span class="dc-sub">${A('على', 'On')} ${wcode(d.work)}</span>` : ''}`,
        rule: A('القرار لك وحدك. «اسمح مرة» يسمح بهذا الطلب بالضبط هذه المرة فقط، وأي طلب بلا رد يُرفض تلقائيًا.', 'Only you can decide this. Allow once allows this exact request, this time only; an unanswered request is denied automatically.'),
        primary: act ? buttons : '',
        more: d.work ? `<button type="button" class="btn ghost" data-x-open="${esc(d.project)}" data-x-work="${esc(d.work)}">${A('افتح المحادثة', 'Open the conversation')}</button>` : '',
        why: A('الوكيل متوقف حتى تسمح أو ترفض، والطلب يُرفض تلقائيًا إن لم يرد أحد.', 'The agent is paused until you allow or deny it, and the request is denied automatically if nobody answers.')
      };
    }
    if (d.kind === 'stop') return {
      title: esc(d.reason),
      next: A(`الوكيل متوقف على ${it.id}`, `The agent stopped on ${it.id}`),
      body: titleOf,
      rule: A('لا يكمل شيء من تلقاء نفسه؛ أنت تقرر متى يكمل.', 'Nothing continues on its own; you decide when it goes on.'),
      primary: itemLink(d, A('افتح المهمة', 'Open the item'), act ? 'btn you' : 'btn'),
      more: '',
      why: A('جلسة الوكيل توقفت (حد الاستخدام أو خطأ) وتنتظر قرارك.', 'The agent session stopped (a usage limit or an error) and waits for you.')
    };
    if (d.kind === 'cmd') {
      const sv = d.sv;
      return {
        title: sv.trust.reason === 'changed' ? A(`أمر «${esc(sv.name)}» تغيّر — وافق على الأمر بالضبط`, `${esc(sv.name)} changed — approve the exact command`) : A(`«${esc(sv.name)}» ينتظر موافقتك على أمره`, `${esc(sv.name)} waits for you to approve its command`),
        next: A(`وافق على أمر «${sv.name}»`, `Approve the command for ${sv.name}`),
        body: `<pre class="cmdbox" dir="ltr">$ ${esc(cmdText(sv.command ?? []))}</pre>`,
        rule: A('القرار لك وحدك. لا تعمل الخدمة إلا بعد موافقتك على أمرها بالضبط.', 'Only you can decide this. A service runs only after you approve its exact command.'),
        primary: `<a class="btn ${act ? 'you' : ''}" href="#/run">${act ? A('راجع ووافق…', 'Review and approve…') : A('افتح التشغيل والخدمات', 'Open Run & services')}</a>`,
        more: '',
        why: sv.trust.reason === 'changed' ? A('تعريف الخدمة تغيّر بعد موافقتك السابقة، فالأمر يحتاج موافقتك من جديد.', 'The service definition changed after your earlier approval, so its exact command needs your approval again.') : A('الخدمة معرّفة لكنها لا تعمل قبل موافقتك على أمرها.', 'The service is defined, but it does not run before you approve its command.')
      };
    }
    if (d.kind === 'fail') {
      const v = it.latestVerification;
      return {
        title: A('آخر تحقق فشل', 'The latest verification failed'),
        next: A(`أصلح الفحص الفاشل في ${it.id}`, `Fix the failed check of ${it.id}`),
        body: `${titleOf}${v?.id ? `<span class="dc-sub">${wcode(v.id)}</span>` : ''}`,
        rule: A('المهمة لا تكتمل وآخر فحص لها فاشل.', 'An item is not Done while its latest check fails.'),
        primary: itemLink(d, A('افتح الفحص الفاشل', 'Open the failed check'), act ? 'btn go' : 'btn'),
        more: '',
        why: A('كل القرارات اتخذت. الفحص الفاشل هو أول ما يؤخر التسليم.', 'Every decision is made. The failed check is the next thing blocking delivery.')
      };
    }
    return {
      title: A(`${esc(it.id)} ينتظرك`, `${esc(it.id)} waits for you`), next: A(`افتح ${it.id}`, `Open ${it.id}`), body: titleOf,
      rule: A('القرار لك وحدك.', 'Only you can decide this.'), primary: itemLink(d, A(`افتح ${it.id}`, `Open ${it.id}`), 'btn you'), more: '',
      why: A('هذا أقدم ما ينتظرك.', 'It is the oldest thing waiting for you.')
    };
  }
  function decisionCard(d, key) {
    const x = decisionParts(d);
    const where = [d.work ? wcode(d.work) : d.sv ? wcode(d.sv.id) : '', d.project !== pid || route().v === 'projects' ? `<bdi>${esc(nameOf(d.project))}</bdi>` : '', d.at && d.kind !== 'fail' ? A(`ينتظر منذ ${waited(d.at)}`, `waiting ${waited(d.at)}`) : ''].filter(Boolean).join(' · ');
    return `<article class="dcard k-${d.kind}" data-decision-kind="${d.kind}" aria-labelledby="dc-${key}"><div class="dc-k"><span class="dc-kind"><span class="g" aria-hidden="true">${d.kind === 'fail' ? '✕' : '◆'}</span> ${L(DECISION_KIND[d.kind])}</span><span class="dc-m">${where}</span></div>
      <h3 class="dc-t" id="dc-${key}" dir="auto">${x.title}</h3>${x.body}${lockRule(x.rule)}${x.primary || x.more ? `<div class="dc-a">${x.primary}${x.more}</div>` : ''}</article>`;
  }
  // The Needs-you section: a grid of decision cards. On Home it is also the agent inbox (#inbox).
  function needsSection(scope = 'ws') {
    const list = decisions(scope);
    const rule = `<span class="small muted sec-note">${A('لا يقرر هذه غيرك', 'Only you can decide these')}</span>`;
    const head = `<div class="sec-h"><h2 id="h-ny-${scope}">${A('بانتظارك', 'Needs you')}</h2>${list.length ? `<span class="chip you"><span class="g" aria-hidden="true">◆</span>${list.length}</span>` : ''}${rule}</div>`;
    const loading = scope === 'home' && agentsOn && !execView ? `<p class="tiny muted">${execError ? esc(execError) : A('يقرأ طلبات الوكلاء…', 'Reading agent requests…')}</p>` : '';
    const body = list.length ? `<div class="dgrid">${list.map((d, i) => decisionCard(d, `${scope}-${i}`)).join('')}</div>` : `<p class="card empty-s" role="status"><span class="chip done"><i></i>${A('لا شيء ينتظرك', 'Nothing needs you')}</span> <span class="muted small">${scope === 'home' && agentsOn ? A('طلبات الوكلاء من كل المشاريع تظهر هنا.', 'Agent requests from every project appear here.') : A('القرارات والأسئلة وطلبات الإذن تظهر هنا.', 'Decisions, questions and permission requests appear here.')}</span></p>`;
    return `<section class="sec needs-sec" ${scope === 'home' ? 'id="inbox"' : ''} aria-labelledby="h-ny-${scope}">${head}${loading}${body}</section>`;
  }

  // The one next step, from recorded state in this order: the first decision waiting for you,
  // then a failed check, then the project's readiness step, then the current item's next action.
  let nextWhyOpen = false;
  function readinessNext() {
    const data = readiness?.pid === pid ? readiness.data : null;
    if (!data || data.level === 'ready') return null;
    return data.steps.find((st) => !st.optional && !['done', 'unknown', 'unsupported'].includes(st.status) && readyPair(st)) ?? null;
  }
  function currentItem() {
    const open = items().filter((it) => OPEN_STATES.includes(it.state));
    return open.find((it) => it.id === snap?.project?.activeWork) ?? [...open].sort(byRecent)[0] ?? null;
  }
  function nextStep(scope = 'ws') {
    const list = decisions(scope);
    const first = list.find((d) => d.kind !== 'fail') ?? list.find((d) => d.kind === 'fail');
    let k, title, body = '', chips = '', primary = '', why = '', tone = 'you';
    if (first) {
      const x = decisionParts(first);
      k = first.kind === 'fail' ? A('التالي', 'Next') : A('التالي · القرار لك وحدك', 'Next · only you can decide this');
      tone = first.kind === 'fail' ? 'fail' : 'you';
      title = esc(x.next);
      body = [first.it ? `<bdi>${esc(first.it.title)}</bdi>` : first.sv ? `<bdi>${esc(first.sv.name)}</bdi>` : '', first.project !== pid || scope === 'home' ? `<bdi>${esc(nameOf(first.project))}</bdi>` : ''].filter(Boolean).join(' · ');
      chips = `${first.at ? `<span class="chip ${tone}"><span class="g" aria-hidden="true">${tone === 'fail' ? '✕' : '◆'}</span>${tone === 'fail' ? A(`فشل منذ ${waited(first.at)}`, `Failed ${waited(first.at)} ago`) : A(`ينتظر منذ ${waited(first.at)}`, `Waiting ${waited(first.at)}`)}</span>` : ''}${list.length > 1 ? `<span class="tag">${A(`${list.length - 1} غيره بانتظارك`, `${list.length - 1} more waiting`)}</span>` : ''}`;
      primary = first.kind === 'perm' || !x.primary ? (first.kind === 'perm' ? `<button type="button" class="btn you" data-scroll-to="h-ny-${scope}">${A('افتح الطلب', 'Open the request')}</button>` : x.more) : x.primary;
      why = x.why;
    } else if (readinessNext()) {
      const st = readinessNext();
      const pair = readyPair(st);
      k = A('التالي', 'Next');
      tone = 'work';
      title = esc(L({ ar: pair[0], en: pair[1] }));
      body = scope === 'home' ? `<bdi>${esc(snap?.project?.name ?? nameOf(pid))}</bdi>` : '';
      primary = scope === 'home' ? `<button type="button" class="btn go" data-open-project="${esc(pid)}" data-open-view="map">${A('افتح مساحة العمل', 'Open the workspace')}</button>`
        : st.id === 'agent' && st.status === 'choose' ? `<button type="button" class="btn go" data-scroll-to="ready-h">${A('اختر الوكيل', 'Choose the agent')}</button>` : readinessAction(st);
      why = st.blocks?.length ? A('المشروع لا يستقبل عملًا جديدًا قبل هذه الخطوة؛ فحص الجاهزية يذكرها أولًا.', 'The project takes no new work before this step; the readiness check lists it first.') : A('فحص جاهزية المشروع يذكر هذه الخطوة أولًا.', 'The project readiness check lists this step first.');
    } else if (snap && currentItem()) {
      const it = currentItem();
      k = A('التالي', 'Next');
      tone = 'work';
      title = A(`تابع ${esc(it.id)}`, `Continue ${esc(it.id)}`) + ` <span class="nba-tt" dir="auto">${esc(it.title)}</span>`;
      body = iso(nowText(it));
      chips = `${chip(it.state)}<span class="tag">${esc(stName(curIndex(it)))}</span>`;
      primary = `<a class="btn go" href="#/item/${encodeURIComponent(it.id)}">${A(`افتح ${esc(it.id)}`, `Open ${esc(it.id)}`)}</a>`;
      why = `${it.id === snap?.project?.activeWork ? A('هذه المهمة النشطة في المشروع.', 'It is the project\'s active work item.') : A('هذه أحدث مهمة مفتوحة.', 'It is the most recent open work item.')}${it.nextAction ? ` ${A('خطوة YallaFlow التالية لها:', 'YallaFlow\'s next step for it:')} <code class="ltr">${esc(it.nextAction)}</code>` : ''}`;
    } else {
      return `<section class="nba calm" aria-labelledby="nba-h-${scope}" data-next="none"><div class="nba-k">${ic('compass')}<span>${A('التالي', 'Next')}</span></div><h2 class="nba-t" id="nba-h-${scope}">${A('لا شيء ينتظرك', 'Nothing needs you')}</h2><p class="nba-b">${A('لا قرار ينتظرك ولا فحص فاشل.', 'No decision waits for you and no check is failing.')}</p>${scope === 'ws' && !readOnly && !createBlockedReason() ? `<div class="nba-a"><button type="button" class="btn go" data-create>${ic('plus')}${A('مهمة جديدة', 'Create work')}</button></div>` : ''}</section>`;
    }
    return `<section class="nba t-${tone}" aria-labelledby="nba-h-${scope}" data-next="${first ? first.kind : readinessNext() ? 'readiness' : 'item'}"><div class="nba-k">${ic('compass')}<span>${k}</span></div>
      <h2 class="nba-t" id="nba-h-${scope}">${title}</h2>${body ? `<p class="nba-b">${body}</p>` : ''}${chips ? `<div class="nba-c">${chips}</div>` : ''}
      <div class="nba-a">${primary}<button type="button" class="btn ghost" data-next-why aria-expanded="${nextWhyOpen}" aria-controls="nba-why-${scope}">${A('لماذا هذا؟', 'Why this?')}</button></div>
      <p class="nba-why" id="nba-why-${scope}" ${nextWhyOpen ? '' : 'hidden'}>${why}</p></section>`;
  }

  // Agents as one line each: provider, lane, item, status (with text) and the last step.
  let tlOpen = store.get('agentTimeline', false) === true;
  const provChip = (p) => (p ? `<span class="prov prov-${esc(p)}"><span class="pv-g" aria-hidden="true"></span>${esc(PROVIDER[p] ?? p)}</span>` : '<span class="prov muted">—</span>');
  function agentLanes(scope) {
    const lanes = scope === 'home' ? execView?.lanes ?? [] : lanesOf(pid);
    return lanes.map((lane) => {
      const parent = lane.kind === 'lane' ? lane.parent : lane.project;
      return [lane, laneStatus(lane, closedWork({ items: itemsOf(parent) })), parent];
    }).filter(([, st]) => st);
  }
  function agentRow([lane, st, parent], scope) {
    const s = lane.session;
    const task = lane.runs.flatMap((run) => run.lanes?.flatMap((entry) => entry.tasks ?? []) ?? []).find((t) => t.workId === st.work);
    const provider = s?.provider ?? task?.provider ?? null;
    const it = st.work ? itemsOf(parent).find((x) => x.id === st.work) : null;
    const go = st.work ? `data-x-open="${esc(lane.project)}" data-x-work="${esc(st.work)}"` : parent === pid ? 'data-ar-team' : `data-open-project="${esc(parent)}" data-open-view="team"`;
    return `<li><button type="button" class="arow" ${go} data-lane-state="${st.key}"><span class="ar-who">${provChip(provider)}<span class="ar-id" dir="auto">${esc(lane.kind === 'lane' ? lane.name : scope === 'home' ? nameOf(lane.project) || lane.name : lane.name)}</span></span>
      <span class="ar-it">${st.work ? `${wcode(st.work)} <span class="ar-tt" dir="auto">${esc(it?.title ?? '')}</span>` : `<span class="muted">${A('بلا مهمة', 'no work item')}</span>`}</span>
      <span class="ar-st">${it ? esc(stName(curIndex(it))) : ''}</span>
      <span class="ar-live"><span class="chip ${st.tone}"><i></i>${st.label}</span><span class="ar-s" dir="auto">${s && lane.lastStep?.title ? esc(lane.lastStep.title) : ''}</span></span></button></li>`;
  }
  // The timeline: each session and queued task as a span from its start to its end (or now),
  // coloured by its status only, with a text legend and the "now" line. No stage is drawn: the
  // records keep no per-stage times. RTL mirrors it (inline-start is the start of the axis).
  const SPAN_TONE = { active: { ar: 'يعمل', en: 'working' }, you: { ar: 'بانتظارك', en: 'needs you' }, fail: { ar: 'فشل / توقف بخطأ', en: 'failed / stopped on an error' }, done: { ar: 'انتهى', en: 'finished' }, paused: { ar: 'متوقف', en: 'paused / interrupted' }, todo: { ar: 'في الطابور', en: 'queued' }, closed: { ar: 'أُلغي / تُخطّي', en: 'cancelled / skipped' } };
  function timelineSpans(scope) {
    const now = Date.now();
    const spans = [];
    const seen = new Set();
    const lanes = scope === 'home' ? execView?.lanes ?? [] : lanesOf(pid);
    for (const lane of lanes) {
      for (const run of lane.runs ?? []) for (const entry of run.lanes ?? []) for (const task of entry.tasks ?? []) {
        const start = Date.parse(task.startedAt ?? '');
        if (!Number.isFinite(start)) continue;
        const live = ['starting', 'working', 'needs-you'].includes(task.state);
        const end = Date.parse(task.endedAt ?? '') || (live ? now : Date.parse(task.updatedAt ?? '') || start);
        if (task.sessionRecord) seen.add(task.sessionRecord);
        spans.push({ key: `task:${lane.project}:${task.id}`, kind: 'task', project: lane.project, work: task.workId, provider: task.provider, start, end, live, tone: taskTone(task.state) || 'todo', label: L(TASK_LABEL[task.state] ?? { ar: task.state, en: task.state }) });
      }
      const s = lane.session;
      if (s?.recordId && s.startedAt && !seen.has(s.recordId) && !(scope !== 'home' && agent?.pid === pid && (agent.history ?? []).some((h) => h.id === s.recordId))) {
        seen.add(s.recordId);
        const st = laneStatus(lane);
        spans.push({ key: `session:${s.recordId}`, kind: 'session', project: lane.project, work: s.workId, provider: s.provider, start: Date.parse(s.startedAt), end: now, live: true, tone: st?.tone === 'you' ? 'you' : 'active', label: st?.label ?? '' });
      }
    }
    if (scope !== 'home' && agentsOn && agent?.pid === pid) for (const h of agent.history ?? []) {
      const start = Date.parse(h.startedAt ?? '');
      if (!Number.isFinite(start) || seen.has(h.id)) continue;
      seen.add(h.id);
      const running = h.status === 'running' && !h.endedAt;
      const stop = h.lastStop?.reason;
      const tone = running ? (agent.session?.recordId === h.id && (agent.pending ?? []).length ? 'you' : 'active') : ['error', 'crashed'].includes(stop) ? 'fail' : stop === 'usage_limit' ? 'paused' : 'done';
      spans.push({ key: `session:${h.id}`, kind: 'session', project: pid, work: h.workId, provider: h.provider, start, end: Date.parse(h.endedAt ?? '') || now, live: running, tone, label: running ? L(SPAN_TONE[tone]) : stop ? stopText(stop) : L(SPAN_TONE.done) });
    }
    return spans.filter((x) => x.end >= x.start).sort((a, b) => b.start - a.start).slice(0, 10);
  }
  function timeline(scope) {
    const spans = timelineSpans(scope);
    if (!spans.length) return `<div class="sl"><p class="sl-empty">${A('لم تبدأ أي جلسة أو مهمة في طابور بعد. تظهر هنا كصفوف على محور زمني.', 'No agent session or queued task has started yet. They appear here as rows on a time axis.')}</p></div>`;
    const now = Date.now();
    const from = Math.max(Math.min(...spans.map((x) => x.start)), now - 24 * 3600e3);
    const begin = Math.min(from, now - 30 * 60e3);
    const span = now - begin;
    const pct = (t) => `${(Math.min(Math.max(t - begin, 0), span) / span * 100).toFixed(3)}%`;
    const clock = (t) => new Date(t).toLocaleTimeString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => `<span style="inset-inline-start:${(f * 100).toFixed(1)}%">${esc(clock(begin + f * span))}</span>`).join('');
    const tones = [...new Set(spans.map((x) => x.tone))];
    const rows = spans.map((x) => {
      const w = Math.max((Math.min(x.end, now) - Math.max(x.start, begin)) / span * 100, 0.6);
      const title = `${PROVIDER[x.provider] ?? x.provider ?? ''} · ${x.work ?? ''} · ${x.label} · ${clock(x.start)} → ${x.live ? A('الآن', 'now') : clock(x.end)}`;
      return `<div class="sl-row"><div class="sl-lab">${x.work ? wcode(x.work) : ''}${provChip(x.provider)}<span class="sl-st"><span class="chip ${x.tone}"><i></i>${esc(x.label)}</span></span></div><div class="sl-track"><span class="sg t-${x.tone} ${x.live ? 'live' : ''}" style="inset-inline-start:${pct(x.start)};inline-size:${w.toFixed(3)}%" title="${esc(title)}"><span class="sr-only">${esc(title)}</span></span></div></div>`;
    }).join('');
    return `<div class="sl" role="group" aria-label="${A('الخط الزمني للوكلاء', 'Agents timeline')}"><div class="sl-row head"><div class="sl-lab"><span class="tiny muted">${A('المهمة · الوكيل', 'Item · agent')}</span></div><div class="sl-track"><div class="sl-axis" aria-hidden="true">${ticks}</div></div></div>
      <div class="sl-body">${rows}<div class="sl-now" aria-hidden="true"><span>${A('الآن', 'now')} ${esc(clock(now))}</span></div></div>
      <div class="legend">${tones.map((t) => `<span><i class="sw t-${t}"></i>${L(SPAN_TONE[t] ?? { ar: t, en: t })}</span>`).join('')}<span class="muted">${A('الألوان للحالة فقط؛ لا تُرسم مراحل لأن السجلات لا تحفظ أوقاتها.', 'Colours show status only; stages are not drawn because the records keep no stage times.')}</span></div></div>`;
  }
  function agentsSec(scope = 'ws') {
    const head = (meta, act) => `<div class="sec-h"><h2 id="h-ag-${scope}">${A('الوكلاء', 'Agents')}</h2>${meta}${act ? `<div class="sec-act">${act}</div>` : ''}</div>`;
    if (!agentsOn) return `<section class="sec" aria-labelledby="h-ag-${scope}">${head('', '')}<p class="card empty-s small muted">${A('الوكلاء متوقفون في هذا الكونسول.', 'Agents are off in this console.')} <a class="lnk" href="#/settings/agents">${A('إعدادات الوكلاء', 'Agent settings')} ${fwd()}</a></p></section>`;
    if (!execView) return `<section class="sec" aria-labelledby="h-ag-${scope}">${head('', '')}<p class="tiny muted">${execError ? esc(execError) : A('يقرأ الوكلاء…', 'Reading agents…')}</p></section>`;
    const rows = agentLanes(scope);
    const working = rows.filter(([, st]) => ['working', 'starting'].includes(st.key)).length;
    const meta = rows.length ? `<span class="chip ${working ? 'active' : 'idle'}"><i></i>${A(`${working} يعمل`, `${working} running`)}</span>` : '';
    const tg = `<button type="button" class="tg" data-tl-toggle aria-pressed="${tlOpen}" aria-expanded="${tlOpen}" aria-controls="tl-${scope}">${ic('timeline')}${tlOpen ? A('إخفاء الخط الزمني', 'Hide timeline') : A('إظهار الخط الزمني', 'Show timeline')}</button><a class="lnk" href="#/team">${A('الطوابير والدمج', 'Queues & merges')} ${fwd()}</a>`;
    return `<section class="sec" aria-labelledby="h-ag-${scope}">${head(meta, tg)}
      ${rows.length ? `<ul class="arows card">${rows.map((r) => agentRow(r, scope)).join('')}</ul>` : `<p class="card empty-s small muted">${A('لا يعمل أي وكيل الآن.', 'No agent is working right now.')}</p>`}
      ${tlOpen ? `<div class="card flush tl-panel" id="tl-${scope}">${timeline(scope)}</div>` : ''}</section>`;
  }

  // Open work as one line per item; the station board stays one click away (remembered).
  let wsMode = store.get('wsMode', 'board') === 'list' ? 'list' : 'board'; // PF-0192: the board is the default
  const ROW_GLYPH = { you: '◆', fail: '✕', active: '●', paused: '‖', new: '＋', held: '‖', done: '✓', closed: '–' };
  function workRows(list) {
    return `<ul class="wlist card">${list.map((it) => `<li><a class="wrow" href="#/item/${encodeURIComponent(it.id)}"><span class="w-g s-${esc(it.state)}" aria-hidden="true">${ROW_GLYPH[it.state] ?? '·'}</span><span class="w-main"><span class="w-t"><bdi>${esc(it.title)}</bdi></span><span class="w-s">${wcode(it.id)} · ${L(TYPE[it.type] ?? { ar: '—', en: '—' })} · ${esc(stName(curIndex(it)))}${attentionBadge(it)}</span></span><span class="w-st">${chip(it.state)}</span><span class="w-age">${it.lastActivityAt ? esc(ago(it.lastActivityAt)) : ''}</span></a></li>`).join('')}</ul>`;
  }
  // The stations at a glance: how much work is at each, and what it waits for.
  function stationStrip(where = 'wide') {
    const list = items().filter((it) => !['done', 'closed'].includes(it.state));
    const cell = (i) => {
      const at = (i === 5 ? items().filter((it) => it.state === 'done') : list.filter((it) => curIndex(it) === i));
      const n = (s) => at.filter((it) => it.state === s).length;
      const parts = [n('you') ? `<span class="t-you">◆ ${n('you')} ${A('لك', 'you')}</span>` : '', n('fail') ? `<span class="t-fail">✕ ${n('fail')} ${A('للإصلاح', 'fix')}</span>` : '', n('active') ? `<span class="t-work">● ${n('active')} ${A('يعمل', 'live')}</span>` : ''].filter(Boolean).join('');
      return `<li class="stn ${n('you') ? 'has-you' : ''}"><button type="button" class="stn-b" data-ws-mode="board" data-ws-jump><span class="stn-n">${esc(stName(i))}</span><span class="stn-c">${at.length}</span><span class="stn-s">${parts || `<span class="muted">${i < 0 ? A('ينتظر التصنيف', 'to classify') : i >= 5 ? A('مُسلَّمة', 'delivered') : esc(L(ST[i].gives))}</span>`}</span></button></li>`;
    };
    return `<ol class="pipeline ${where}" ${where === 'narrow' ? 'data-narrow' : ''} aria-label="${A('العمل حسب المحطة', 'Work by station')}">${[-1, 0, 1, 2, 3, 4, 5].map(cell).join('')}</ol>`;
  }
  // The project's health beside the Workspace: services, recent checks and memory.
  function wsSide() {
    const r = runtime?.pid === pid ? runtime.data : null;
    const svc = r ? (r.services ?? []).slice(0, 6) : null;
    const svcRow = (sv) => { const st = runsOutside(sv) ? RT_STATE.outside : RT_STATE[sv.state] ?? RT_STATE.unknown; return `<li><a class="mrow" href="#/run"><span class="grow" dir="auto">${esc(sv.name)}</span>${sv.trust && !sv.trust.trusted ? `<span class="chip you"><span class="g" aria-hidden="true">◆</span>${A('موافقة', 'Approve')}</span>` : `<span class="chip ${st.tone}"><i></i>${L(st.t)}</span>`}</a></li>`; };
    const checks = items().filter((it) => it.latestVerification?.at).sort((a, b) => String(b.latestVerification.at).localeCompare(String(a.latestVerification.at))).slice(0, 4);
    const m = projectOverview?.pid === pid ? projectOverview.data?.memory : null;
    const care = careCount(m);
    const card = (id, title, href, body) => `<section class="card side-card" aria-labelledby="${id}"><div class="sc-row"><h2 class="sc-h" id="${id}">${title}</h2>${href ? `<a class="lnk small" href="${href}">${A('افتح', 'Open')}</a>` : ''}</div>${body}</section>`;
    return `<aside class="col-side" aria-label="${A('صحة المشروع', 'Project health')}">
      ${card('h-svc', A('الخدمات', 'Services'), '#/run', svc === null ? `<p class="tiny muted">${A('يقرأ الخدمات…', 'Reading services…')}</p>` : svc.length ? `<ul class="mlist">${svc.map(svcRow).join('')}</ul>` : `<p class="small muted">${A('لا خدمات معرّفة بعد.', 'No services are defined yet.')}</p>`)}
      ${card('h-ver', A('آخر عمليات التحقق', 'Recent checks'), '', checks.length ? `<ul class="mlist">${checks.map((it) => `<li><a class="mrow" href="#/item/${encodeURIComponent(it.id)}">${wcode(it.latestVerification.id)}<span class="grow small">${wcode(it.id)}</span><span class="chip ${it.latestVerification.success ? 'done' : 'fail'}"><span class="g" aria-hidden="true">${it.latestVerification.success ? '✓' : '✕'}</span>${it.latestVerification.success ? A('نجح', 'Passed') : A('فشل', 'Failed')}</span></a></li>`).join('')}</ul>` : `<p class="small muted">${A('لا تحقق مسجّل بعد.', 'No verification recorded yet.')}</p>`)}
      ${card('h-mem', A('الذاكرة', 'Memory'), '#/overview', m?.available ? `<p class="kpi-row"><span><b>${m.current ?? 0}</b> ${A('معلومة', 'facts')}</span>${care ? `<span class="t-you"><b>${care}</b> ◆ ${A('تحتاج عناية', 'need care')}</span>` : `<span class="muted small">✓ ${A('لا شيء يحتاج عناية', 'nothing needs care')}</span>`}</p>` : `<p class="small muted">${m ? A('الذاكرة غير مقروءة.', 'Memory could not be read.') : A('يقرأ الذاكرة…', 'Reading memory…')}</p>`)}
      ${digestCard()}</aside>`;
  }

  // Home's first-time checklist from the open project's readiness steps (dismissal remembered).
  const gsKey = () => `gsDismissed.${pid}`;
  function gettingStarted() {
    const data = readiness?.pid === pid ? readiness.data : null;
    if (!data || store.get(gsKey(), false)) return '';
    const steps = data.steps.filter((st) => readyPair(st) && !['unknown', 'unsupported'].includes(st.status));
    if (!steps.length || steps.every((st) => st.status === 'done')) return '';
    const done = steps.filter((st) => st.status === 'done').length;
    const go = (st) => (st.id === 'agent' ? '#/settings/agents' : st.id === 'understanding' && st.baselineId ? `#/item/${encodeURIComponent(st.baselineId)}` : st.id === 'runtime' ? '#/run' : st.id === 'initialized' ? '#/overview' : '#/map');
    return `<section class="card gs" aria-labelledby="h-gs"><div class="gs-h"><h2 id="h-gs">${A('البداية', 'Getting started')}</h2><span class="small muted">${done}/${steps.length}</span><button type="button" class="ibtn sm" data-gs-dismiss aria-label="${A('إخفاء قائمة البداية', 'Dismiss getting started')}">${ic('x')}</button></div>
      <span class="gs-bar" role="img" aria-label="${done}/${steps.length}"><span style="inline-size:${(done / steps.length * 100).toFixed(1)}%"></span></span>
      <p class="tiny muted"><bdi>${esc(snap?.project?.name ?? nameOf(pid))}</bdi></p>
      <ul>${steps.map((st) => { const d = st.status === 'done'; return `<li class="${d ? 'done' : ''}"><span class="gs-c" aria-hidden="true">${d ? '✓' : ''}</span><span class="sr-only">${d ? A('تم', 'done') : A('متبقٍ', 'to do')}: </span><span class="gs-t">${esc(L({ ar: readyPair(st)[0], en: readyPair(st)[1] }))}${st.optional ? ` <span class="tiny muted">${A('· اختياري', '· optional')}</span>` : ''}</span>${d ? '' : `<a class="lnk small" href="${go(st)}">${A('افتح', 'Open')}</a>`}</li>`; }).join('')}</ul></section>`;
  }
  function machineCard() {
    const r = machineInfo?.data?.readiness;
    if (!r?.agents) return '';
    const row = (k, name) => { const a = r.agents[k]; if (!a) return ''; return `<li><span class="grow">${provChip(k)}</span><span class="chip ${a.ready ? 'done' : 'wait'}"><i></i>${a.ready ? A('جاهز', 'Ready') : A('يحتاج إعدادًا', 'Needs setup')}</span></li>`; };
    return `<section class="card side-card" aria-labelledby="h-mc"><h2 class="sc-h" id="h-mc">${A('هذا الجهاز', 'This machine')}</h2><ul class="mlist">${row('codex')}${row('claude')}</ul>
      <p class="trust tiny">${ic('lock')}<span>${A('الوكلاء يعملون باشتراكاتك. YallaFlow لا يطلب مفتاح API أبدًا.', 'Agents run on your own subscriptions. YallaFlow never asks for an API key.')}</span></p></section>`;
  }
  // PF-0191 (stage 7): the skip link moves focus to <main> without changing the hash route.
  document.addEventListener('click', (e) => {
    const s = e.target.closest?.('[data-skip]');
    if (!s) return;
    e.preventDefault();
    const main = document.getElementById('main');
    if (main) { main.focus(); main.scrollIntoView({ block: 'start' }); }
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-next-why],[data-tl-toggle],[data-gs-dismiss],[data-ws-mode],[data-ar-team]');
    if (!t) return;
    if (t.hasAttribute('data-next-why')) { nextWhyOpen = !nextWhyOpen; render(); document.querySelector('[data-next-why]')?.focus(); return; }
    if (t.hasAttribute('data-tl-toggle')) { tlOpen = !tlOpen; store.set('agentTimeline', tlOpen); render(); document.querySelector('[data-tl-toggle]')?.focus(); return; }
    if (t.hasAttribute('data-gs-dismiss')) { store.set(gsKey(), true); render(); document.getElementById('nba-h-home')?.focus?.(); return; }
    if (t.hasAttribute('data-ar-team')) { location.hash = '#/team'; return; }
    wsMode = t.dataset.wsMode === 'board' ? 'board' : 'list';
    store.set('wsMode', wsMode);
    render();
    if (t.hasAttribute('data-ws-jump')) document.getElementById('h-ow')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    else document.querySelector(`[data-ws-mode="${wsMode}"]`)?.focus();
  });

  // ---------- PF-0191 (stage 5): Agents — the power-user view ----------
  // Counts, the sessions timeline (always open here), the sessions roster, lanes and queues,
  // worktrees, and a collapsible log of the live events this page already receives. Every action
  // reuses an existing hook (open the conversation, stop, end, resume, copy the handoff message,
  // Review & merge, Clean up, the queue controls); read-only and monitored projects see the same
  // information without actions. Nothing here asks for a new server route.
  // ---------- PF-0198 (direction B · Canvas): graph nodes, links, inspector, liveness, place ----------
  // A graph is a host (.gcanvas) holding focusable node buttons ([data-gnode]) and one SVG layer
  // (.glinks, aria-hidden). Each node names the nodes it points to in data-glinks; placeGraphLinks
  // draws them after every render and resize, edge to edge, so RTL mirrors by itself. Every link
  // is also written as text on its node, so nothing depends on seeing a line.
  const gsel = {}; // the selected node per page: { team: 'sess:<lane>', run: 'svc:<id>' }
  function gnode(page, key, cls, inner, links = [], label = '') {
    const on = gsel[page] === key;
    return `<button type="button" class="gnode ${cls}" data-gnode="${esc(key)}" data-gpage="${page}" data-glinks="${esc(links.join(' '))}" aria-pressed="${on}" ${label ? `aria-label="${esc(label)}"` : ''}>${inner}</button>`;
  }
  function placeGraphLinks() {
    for (const host of document.querySelectorAll('.gcanvas')) {
      const svg = host.querySelector(':scope > svg.glinks');
      if (!svg) continue;
      const hb = host.getBoundingClientRect();
      if (!hb.width) continue;
      svg.setAttribute('viewBox', `0 0 ${hb.width} ${host.scrollHeight}`);
      svg.style.height = `${host.scrollHeight}px`;
      let out = '';
      for (const a of host.querySelectorAll('[data-glinks]')) {
        for (const key of (a.dataset.glinks || '').split(' ').filter(Boolean)) {
          const b = host.querySelector(`[data-gnode="${CSS.escape(key)}"]`);
          if (!b) continue;
          const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
          if (!ra.width || !rb.width) continue;
          const ay = ra.top - hb.top + ra.height / 2, by = rb.top - hb.top + rb.height / 2;
          let x1, x2, path;
          if (rb.left >= ra.right - 2 || rb.right <= ra.left + 2) {
            const fwd = rb.left >= ra.right - 2;
            x1 = (fwd ? ra.right : ra.left) - hb.left; x2 = (fwd ? rb.left : rb.right) - hb.left;
            const mid = (x1 + x2) / 2;
            path = `M${x1},${ay} C${mid},${ay} ${mid},${by} ${x2},${by}`;
          } else {
            const down = rb.top >= ra.bottom;
            const xa = ra.left - hb.left + ra.width / 2, xb = rb.left - hb.left + rb.width / 2;
            const y1 = (down ? ra.bottom : ra.top) - hb.top, y2 = (down ? rb.top : rb.bottom) - hb.top;
            path = `M${xa},${y1} C${xa},${(y1 + y2) / 2} ${xb},${(y1 + y2) / 2} ${xb},${y2}`;
          }
          const tone = [...b.classList, ...a.classList].find((c) => c.startsWith('lt-')) ?? '';
          out += `<path class="${tone} ${a.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-pressed') === 'true' ? 'on' : ''}" d="${path}" marker-end="url(#gm)"/>`;
        }
      }
      svg.innerHTML = `<defs><marker id="gm" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L8,4 L0,8 z"/></marker></defs>${out}`;
    }
  }
  // The inspector: a titled panel beside the canvas (below it on phones) with optional tabs.
  const gtab = {};
  function inspector(page, title, tabs, empty) {
    if (!title) return `<aside class="ginsp" aria-label="${A('التفاصيل', 'Details')}"><p class="small muted">${empty}</p></aside>`;
    const keys = tabs.map(([k]) => k);
    const cur = keys.includes(gtab[page]) ? gtab[page] : keys[0];
    const bar = tabs.length > 1 ? `<div class="gtabs" role="tablist" aria-label="${A('أقسام التفاصيل', 'Detail sections')}">${tabs.map(([k, l]) => `<button type="button" role="tab" id="gt-${page}-${k}" aria-selected="${k === cur}" aria-controls="gp-${page}" tabindex="${k === cur ? 0 : -1}" data-gtab="${page}:${k}">${l}</button>`).join('')}</div>` : '';
    const body = tabs.find(([k]) => k === cur)?.[2] ?? '';
    return `<aside class="ginsp" aria-label="${A('التفاصيل', 'Details')}"><div class="ginsp-h">${title}</div>${bar}<div class="ginsp-b" ${tabs.length > 1 ? `role="tabpanel" id="gp-${page}" aria-labelledby="gt-${page}-${cur}"` : ''}>${body}</div></aside>`;
  }
  // PF-0198 (REQ-007): liveness from the last event time the console already has. Labels only —
  // nothing is stopped or retried because of them, and the next event clears them.
  const QUIET_MIN = 10, NOT_RESPONDING_MIN = 2;
  function lastEventAt(lane) {
    const times = [lane.lastStep?.at, lane.session?.startedAt, lane.workingSince];
    if (lane.kind !== 'lane' && agent && agent.pid === lane.project && agent.events?.length) times.push(agent.events.at(-1)?.at);
    return Math.max(...times.map((t) => Date.parse(t ?? '')).filter(Number.isFinite), -Infinity);
  }
  function liveness(lane, st) {
    if (!st || !['working', 'starting'].includes(st.key)) return null;
    const last = lastEventAt(lane);
    if (!Number.isFinite(last)) return null;
    const min = Math.floor((Date.now() - last) / 60000);
    if (st.key === 'starting' && min >= NOT_RESPONDING_MIN) return { key: 'unresponsive', label: A('لا يستجيب بعد', 'Not responding yet') };
    if (st.key === 'working' && min >= QUIET_MIN) return { key: 'quiet', label: A(`هادئ منذ ${min} د`, `Quiet for ${min} min`) };
    return null;
  }
  const liveTag = (lv) => (lv ? `<span class="lvtag" data-liveness="${lv.key}" title="${esc(A('لا نشاط مسجّل منذ مدة. لا يتخذ YallaFlow أي إجراء تلقائي.', 'No recorded activity for a while. YallaFlow takes no automatic action.'))}">◌ ${esc(lv.label)}</span>` : '');
  // PF-0198 (REQ-006): where an item is being worked on — only from recorded data, never guessed.
  function workPlace(id) {
    if (!id) return null;
    for (const [lane, st] of agentsOn && execView ? agentLanes('ws') : []) {
      if (st.work !== id) continue;
      if (lane.kind === 'lane') return { branch: lane.branch ?? null, folder: lane.path ?? null, main: false };
      const g = projectGit();
      return g?.branch ? { branch: g.branch, folder: null, main: true } : null;
    }
    const w = (team?.worktrees ?? []).find((x) => !x.main && x.activeWork?.id === id);
    return w ? { branch: w.branch ?? null, folder: w.path ?? null, main: false } : null;
  }
  const placeTag = (pl, short = false) => (pl && (pl.branch || pl.folder) ? `<span class="placetag" title="${esc([pl.branch, pl.folder].filter(Boolean).join(' · '))}"><bdi class="ltr">⑂ ${esc(pl.branch ?? baseName(pl.folder))}</bdi>${!short && pl.folder ? ` <span class="muted ltr">📁 ${esc(baseName(pl.folder))}</span>` : ''}</span>` : '');

  // ---------- PF-0198 (REQ-003): the Agent Control Center map ----------
  const PROV_NAME = { codex: 'Codex', claude: 'Claude Code' };
  function accModel() {
    const lanes = agentsOn && execView ? agentLanes('ws') : [];
    const sessions = lanes.map(([lane, st, parent]) => {
      const task = lane.runs.flatMap((run) => run.lanes?.flatMap((entry) => entry.tasks ?? []) ?? []).find((t) => t.workId === st.work);
      return { key: `sess:${lane.project}`, lane, st, parent, provider: lane.session?.provider ?? task?.provider ?? null, lv: liveness(lane, st) };
    });
    const agents = [['codex', agentInfo?.codex], ...(agentInfo?.claudeAvailable || agentInfo?.claudeCode ? [['claude', agentInfo?.claudeCode]] : [])];
    return { lanes, sessions, agents };
  }
  function accItemsOf(s) {
    const ids = [];
    if (s.st.work) ids.push(s.st.work);
    for (const run of s.lane.runs ?? []) for (const entry of run.lanes ?? []) for (const t of entry.tasks ?? []) if (t.workId && !ids.includes(t.workId) && !FINAL_TASK.includes(t.state)) ids.push(t.workId);
    return ids;
  }
  function accMap() {
    const m = accModel();
    const wts = team?.git ? team.worktrees ?? [] : [];
    const wtKey = (w) => `wt:${w.path}`;
    const wtFor = (s) => (s.lane.kind === 'lane' ? wts.find((w) => w.path === s.lane.path) : wts.find((w) => w.main)) ?? null;
    // Column 1: agents on this machine, and whether they are on for this project.
    const col1 = m.agents.map(([k, info]) => {
      const mine = m.sessions.filter((s) => s.provider === k).map((s) => s.key);
      const onHere = k === 'codex' ? agentsOn : Boolean(agentInfo?.claude);
      const ready = info ? info.ready : null;
      const inner = `<span class="gn-h">${provChip(k)}${k === 'claude' ? `<span class="tag">${A('تجريبي', 'experimental')}</span>` : ''}</span>
        <span class="gn-l"><span class="chip ${ready ? 'done' : ready === false ? 'wait' : 'todo'}"><i></i>${ready ? A('جاهز على هذا الجهاز', 'Ready on this machine') : ready === false ? A('غير جاهز', 'Not ready') : A('غير معروف', 'Unknown')}</span></span>
        <span class="gn-l small">${onHere ? A('مفعّل في هذا المشروع', 'On for this project') : A('غير مفعّل في هذا المشروع', 'Off for this project')}</span>
        <span class="gn-l tiny muted">${k === 'codex' ? A('مُدار: يبدأه الكونسول ويوقفه ويستأنفه', 'Managed: the console starts, stops and resumes it') : A('جلستك في نافذة الأوامر: الكونسول يرسل إليها', 'Your terminal session: the console sends to it')}</span>`;
      return gnode('team', `agent:${k}`, `gn-agent ${ready ? 'lt-ok' : ''}`, inner, mine, `${PROV_NAME[k]}: ${ready ? A('جاهز على هذا الجهاز', 'ready on this machine') : ready === false ? A('غير جاهز', 'not ready') : A('غير معروف', 'unknown')}, ${onHere ? A('مفعّل في هذا المشروع', 'on for this project') : A('غير مفعّل في هذا المشروع', 'off for this project')}, ${mine.length ? A(`${mine.length} جلسة`, `${mine.length} session(s)`) : A('لا جلسات', 'no sessions')}`);
    }).join('');
    // Column 2: sessions (one per checkout; lanes add more when parallel work is on).
    const col2 = m.sessions.map((s) => {
      const items = accItemsOf(s);
      const wt = wtFor(s);
      const since = s.lane.workingSince ? ago(s.lane.workingSince) : s.lane.session?.startedAt ? ago(s.lane.session.startedAt) : '';
      const now = s.lane.lastStep?.title ? `<span class="gn-now" dir="auto">${esc(s.lane.lastStep.title)}</span>` : '';
      const where = s.lane.kind === 'lane' ? `<bdi class="ltr">${esc(s.lane.name)}</bdi>` : A('هذه النسخة', 'This checkout');
      const inner = `<span class="gn-h">${s.provider ? provChip(s.provider) : `<b>${A('طابور', 'Queue')}</b>`}<span class="muted small">· ${where}</span></span>
        <span class="gn-l"><span class="chip ${s.st.tone}"><i></i>${esc(s.st.label)}</span>${liveTag(s.lv)}</span>${now}
        <span class="gn-l tiny muted">${since ? A(`منذ ${since}`, `since ${since}`) : ''}${s.st.work ? ` · ${A('يعمل على', 'works on')} ${wcode(s.st.work)}` : ''}</span>`;
      const tone = s.st.tone === 'you' ? 'lt-you' : s.st.tone === 'active' ? 'lt-work' : '';
      return gnode('team', s.key, `gn-sess ${tone} ${s.lv ? 'quiet' : ''}`, inner, [...items.slice(0, 1).map((id) => `item:${id}`), ...(wt && !items.length ? [wtKey(wt)] : [])], `${s.provider ? PROV_NAME[s.provider] : ''} ${s.st.label}${s.lv ? `, ${s.lv.label}` : ''}${s.st.work ? `, ${s.st.work}` : ''}`);
    }).join('') || `<p class="gempty small muted">${A('لا جلسة تعمل الآن. ابدأ جلسة من محادثة أي مهمة، أو طابورًا من قائمة كل المهام.', 'No session is running. Start one from any work item\'s conversation, or a queue from All work.')}</p>`;
    const lanesUsed = m.sessions.some((s) => s.lane.kind === 'lane');
    const ghost = lanesUsed ? '' : `<div class="gnode gn-ghost" role="note"><b>${A('المسارات المتوازية', 'Parallel lanes')}</b><span class="tiny muted">${A('جلسة واحدة لكل نسخة من المشروع. العمل المتوازي (مسار لكل مهمة) تجريبي ومتوقف ما لم يُفعَّل.', 'One session per checkout. Parallel work (a lane per item) is experimental and off unless enabled.')}</span></div>`;
    // Column 3: the work each session takes on (queue as a chain) and the folders it changes.
    const seenItems = new Set();
    const col3a = m.sessions.map((s) => {
      const ids = accItemsOf(s).filter((id) => !seenItems.has(id));
      ids.forEach((id) => seenItems.add(id));
      if (!ids.length) return '';
      const wt = wtFor(s);
      const chain = ids.map((id, i) => {
        const it = itemsOf(s.parent).find((x) => x.id === id);
        const task = s.lane.runs.flatMap((run) => run.lanes?.flatMap((entry) => entry.tasks ?? []) ?? []).find((t) => t.workId === id);
        const state = task ? L(TASK_LABEL[task.state] ?? { ar: task.state, en: task.state }) : it ? L(STATE[it.state] ?? { ar: it.state, en: it.state }) : '';
        const inner = `<span class="gn-h">${wcode(id)}${it ? `<span class="gn-st" style="--hue:${stHue(curIndex(it))}">${esc(stName(curIndex(it)))}</span>` : ''}</span>
          <span class="gn-tt" dir="auto">${esc(it?.title ?? '')}</span><span class="gn-l tiny muted">${esc(state)}${i === 0 ? ` ${placeTag(workPlace(id), true)}` : ''}</span>`;
        const next = ids[i + 1] ? [`item:${ids[i + 1]}`] : [];
        return gnode('team', `item:${id}`, `gn-item ${i ? 'gn-queued' : ''}`, inner, i === 0 && wt ? [wtKey(wt), ...next] : next, `${id} ${it?.title ?? ''}${it ? `, ${stName(curIndex(it))}` : ''}${state ? `, ${state}` : ''}`);
      }).join('');
      const runLabel = s.lane.runs.some((run) => !['finished', 'cancelled'].includes(run.state)) ? `<button type="button" class="gchain-h" data-gnode="queue:${esc(s.lane.project)}" data-gpage="team" aria-pressed="${gsel.team === `queue:${s.lane.project}`}">${ic('board')}${A('الطابور وعناصر التحكم', 'Queue & controls')}</button>` : '';
      return `<div class="gchain">${runLabel}${chain}</div>`;
    }).join('');
    const col3b = wts.map((w) => {
      const inner = `<span class="gn-h"><bdi class="ltr">⑂ ${esc(w.branch ?? '—')}</bdi>${w.main ? `<span class="tag">${A('الأساسية', 'main')}</span>` : ''}</span>
        <span class="gn-l tiny muted ltr">📁 ${esc(baseName(w.path))}</span><span class="gn-l tiny">${(w.changed ?? []).length ? A(`${w.changed.length} ملف تغيّر`, `${w.changed.length} file(s) changed`) : A('لا تغييرات', 'no changes')}</span>`;
      return gnode('team', wtKey(w), 'gn-wt', inner, [], `${A('نسخة عمل', 'Worktree')} ${w.branch ?? ''}`);
    }).join('');
    const col = (h, body, cls = '') => `<div class="gcol ${cls}"><h2 class="gcol-h">${h}</h2>${body}</div>`;
    return `<div class="gcanvas acc-map" data-gcanvas="team"><svg class="glinks" aria-hidden="true" focusable="false"></svg>
      ${col(A('على هذا الجهاز', 'On this machine'), (agentInfo ? col1 : '') || `<p class="gempty small muted">${A('يقرأ الوكلاء…', 'Reading agents…')}</p>`)}
      ${col(A('الجلسات', 'Sessions'), col2 + ghost)}
      ${col(A('العمل ونسخ العمل', 'Work & worktrees'), (col3a || `<p class="gempty small muted">${A('لا عمل مسند لجلسة الآن.', 'No work is assigned to a session now.')}</p>`) + (col3b ? `<h3 class="gcol-sub">${A('نسخ العمل', 'Worktrees')}</h3>${col3b}` : ''))}</div>`;
  }
  function accInspector() {
    const key = gsel.team ?? '';
    const m = accModel();
    const empty = A('اختر وكيلًا أو جلسة أو مهمة أو نسخة عمل لترى نشاطها وعناصر التحكم.', 'Select an agent, a session, a work item or a worktree to see its activity and controls.');
    if (key.startsWith('agent:')) {
      const k = key.slice(6);
      const info = k === 'codex' ? agentInfo?.codex : agentInfo?.claudeCode;
      const body = `<dl class="gkv"><dt>${A('على هذا الجهاز', 'On this machine')}</dt><dd>${info?.ready ? A('جاهز', 'Ready') : A('غير جاهز', 'Not ready')}</dd>${(info?.problems ?? []).map((p) => `<dd class="small muted" dir="auto">${esc(p)}</dd>`).join('')}
        <dt>${A('في هذا المشروع', 'In this project')}</dt><dd>${(k === 'codex' ? agentsOn : agentInfo?.claude) ? A('مفعّل', 'On') : A('متوقف', 'Off')}</dd>
        <dt>${A('التحكم', 'Control')}</dt><dd class="small">${k === 'codex' ? A('الكونسول يبدأ الجلسة ويوقف الدور وينهي الجلسة ويستأنفها.', 'The console starts the session, stops a turn, ends and resumes it.') : A('Claude Code يعمل في نافذة الأوامر لديك؛ الكونسول يرسل إليه الرسائل فقط.', 'Claude Code runs in your terminal; the console only sends it messages.')}</dd></dl>
        <a class="btn sm" href="#/settings/agents">${ic('settings')}${A('إعدادات الوكلاء', 'Agent settings')}</a>`;
      return inspector('team', `<b>${PROV_NAME[k]}</b>`, [['about', A('عنه', 'About'), body]], empty);
    }
    if (key.startsWith('sess:')) {
      const s = m.sessions.find((x) => x.key === key);
      if (!s) return inspector('team', '', [], empty);
      const perms = decisions('ws').filter((d) => d.kind === 'perm' && (d.local ? s.lane.kind !== 'lane' && s.lane.project === pid : d.p.project === s.lane.project)).map((d, i) => decisionCard(d, `gi${i}`)).join('');
      const it = s.st.work ? itemsOf(s.parent).find((x) => x.id === s.st.work) : null;
      const recent = evlog.filter((e) => !e.project || e.project === s.lane.project).slice(-8).reverse();
      const activity = `${s.lane.lastStep?.title ? `<p class="small"><b>${A('الآن', 'Now')}:</b> <span dir="auto">${esc(s.lane.lastStep.title)}</span>${s.lane.lastStep.at ? ` <span class="muted">· ${esc(ago(s.lane.lastStep.at))}</span>` : ''}</p>` : ''}${s.lv ? `<p class="small">${liveTag(s.lv)}</p>` : ''}
        ${recent.length ? `<ol class="gact">${recent.map((e) => `<li><time class="muted tiny">${esc(traceClock(Date.parse(e.at), false))}</time> <span dir="auto">${esc(L(e.text))}</span></li>`).join('')}</ol>` : `<p class="tiny muted">${A('سجل الأحداث يبدأ من فتح هذه الصفحة.', 'The event log starts when this page opens.')}</p>`}`;
      const rules = `${perms || `<p class="small muted">${A('لا طلبات إذن الآن.', 'No permission requests now.')}</p>`}${it && s.lane.kind !== 'lane' ? sessionRules(it, s.lane.session) : ''}`;
      const row = { kind: 'live', lane: s.lane, st: s.st, parent: s.parent, provider: s.provider, work: s.st.work };
      const controls = `<div class="gctl">${rosterActions(row) || `<p class="small muted">${A('لا عناصر تحكم متاحة هنا.', 'No controls are available here.')}</p>`}</div>`;
      const title = `${provChip(s.provider)} <span class="chip ${s.st.tone}"><i></i>${esc(s.st.label)}</span>`;
      return inspector('team', title, [['act', A('النشاط', 'Activity'), activity], ['rules', A('القواعد والأذونات', 'Rules & permissions') + (perms ? ' ◆' : ''), rules], ['ctl', A('التحكم', 'Controls'), controls]], empty);
    }
    if (key.startsWith('item:')) {
      const id = key.slice(5);
      const it = items().find((x) => x.id === id);
      return inspector('team', `${wcode(id)}`, [['q', '', it ? itemQuick(it) : `<p class="small muted">${A('هذه المهمة ليست في هذا المشروع.', 'This item is not in this project.')}</p>`]], empty);
    }
    if (key.startsWith('queue:')) {
      const lane = lanesOf(pid).find((l) => l.project === key.slice(6));
      return inspector('team', `<b>${A('الطابور', 'Queue')}</b>`, [['q', '', lane ? xLane(lane) : '']], empty);
    }
    if (key.startsWith('wt:')) {
      const w = (team?.worktrees ?? []).find((x) => x.path === key.slice(3));
      return inspector('team', `<bdi class="ltr">⑂ ${esc(w?.branch ?? '')}</bdi>`, [['w', '', w ? wtCard(w) : '']], empty);
    }
    return inspector('team', '', [], empty);
  }
  function itemProvider(id) {
    if (agentsOn && agent?.pid === pid && agent.session?.workId === id) return agent.session.provider ?? null;
    for (const [lane, st] of agentsOn && execView ? agentLanes('ws') : []) if (st.work === id) return lane.session?.provider ?? null;
    return null;
  }
  // The work item quick look (REQ-005): drawer content, also used in the inspectors.
  function itemQuick(it) {
    const pl = workPlace(it.id);
    const v = it.latestVerification;
    const s = itemProvider(it.id);
    return `<div class="iq"><h3 class="iq-t" dir="auto">${esc(it.title)}</h3>
      <p class="iq-m small">${it.type ? `<span class="tag">${esc(L(TYPE[it.type] ?? { ar: it.type, en: it.type }))}</span>` : ''}${it.scope ? ` <span class="tag">${esc(it.scope)}</span>` : ''} ${chip(it.state)} <span class="gn-st" style="--hue:${stHue(curIndex(it))}">${esc(stName(curIndex(it)))}</span></p>
      <p class="small iq-now">${esc(nowText(it))}</p>
      <dl class="gkv">${s ? `<dt>${A('الوكيل', 'Agent')}</dt><dd>${provChip(s)} ${PROV_NAME[s] ?? esc(s)}</dd>` : ''}${pl ? `<dt>${A('الفرع ونسخة العمل', 'Branch & worktree')}</dt><dd>${placeTag(pl)}</dd>` : ''}${v ? `<dt>${A('آخر تحقق', 'Latest check')}</dt><dd><span class="chip ${v.success ? 'done' : 'fail'}"><i></i><bdi class="ltr">${esc(v.id)}</bdi> ${v.success ? A('نجح', 'passed') : A('فشل', 'failed')}</span>${v.at ? ` <span class="tiny muted">${esc(ago(v.at))}</span>` : ''}</dd>` : ''}</dl>
      <div class="gctl"><a class="btn sm go" href="#/item/${encodeURIComponent(it.id)}">${A('افتح الصفحة الكاملة', 'Open full page')}</a>${canAct(pid) && !readOnly && agentsOn ? `<button type="button" class="btn sm" data-chat-item="${esc(it.id)}" data-chat-draft="">${ic('chat')}${A('المحادثة', 'Conversation')}</button>` : ''}</div></div>`;
  }
  function viewTeam() {
    if (!team) return pageLoader();
    if (team.error) return `<section class="errbar">${esc(team.error)}</section>`;
    // PF-0198 (REQ-003): the relationship map and its inspector first; the timeline, sessions
    // (with past sessions to resume), lanes & queues, worktrees and the event log stay below.
    return `<div class="tmpage">${teamHead()}${agentsOn ? `${limitNotices()}<div class="gwrap">${accMap()}${accInspector()}</div>${teamTimeline()}${rosterSec()}${agentLanesSection()}` : `<p class="card empty-s small muted">${A('الوكلاء متوقفون في هذا الكونسول.', 'Agents are off in this console.')} <a class="lnk" href="#/settings/agents">${A('إعدادات الوكلاء', 'Agent settings')} ${fwd()}</a></p>`}${worktreesSec()}</div>${evlogDock()}`;
  }
  function teamHead() {
    const rows = agentsOn && execView ? agentLanes('ws') : [];
    const running = rows.filter(([, st]) => ['working', 'starting'].includes(st.key)).length;
    const waiting = agentsOn ? decisions('ws').length : 0;
    const title = teamLabel();
    const sub = agentsOn ? A('كل جلسة وكيل ومسار وطابور في هذا المشروع، لحظة بلحظة. الأزرار تتحكم في الجلسة فقط، ولا تلمس فرعك.', 'Every agent session, lane and queue in this project, live. The controls act on the session, never on your branch.') : A('كل نسخة عمل (git worktree) من المشروع وحالتها المسجّلة.', 'Every Git worktree of this project and its recorded state.');
    const stat = (tone, n, label) => `<span class="tm-stat ${n ? tone : ''}"><b>${n}</b><span>${label}</span></span>`;
    const stats = agentsOn ? `<div class="tm-stats" role="group" aria-label="${A('الحالة الآن', 'Right now')}">${stat('t-work', running, A('وكلاء يعملون الآن', 'agents running now'))}${stat('t-you', waiting, A('قرارات تنتظرك', 'decisions waiting for you'))}</div>` : '';
    const act = agentsOn && canAct(pid) && !readOnly ? `<button type="button" class="btn" data-team-queue>${ic('board')}${A('طابور أو توازي من قائمة العمل', 'Queue or parallel from the work list')}</button>` : '';
    return `<div class="phead tm-head"><div class="ph-l"><nav class="crumb" aria-label="${A('مسار التنقل', 'Breadcrumb')}"><a href="#/projects">${A('الرئيسية', 'Home')}</a><span aria-hidden="true">/</span><a href="#/map"><bdi>${esc(snap?.project?.name ?? '')}</bdi></a><span aria-hidden="true">/</span><span>${title}</span></nav><h1 id="page-h">${title}</h1><p class="sub">${sub}</p>
      <p class="trust tm-sub">${ic('lock')}<span>${A('الوكلاء يعملون باشتراك Claude Code أو Codex الخاص بك؛ YallaFlow لا يطلب مفتاح API أبدًا.', 'Agents use your Claude Code or Codex subscription; YallaFlow never asks for an API key.')}</span></p></div>
      <div class="ph-act">${stats}${act}</div></div>`;
  }
  // The stage 3 status-only timeline, always open here; on narrow screens it scrolls inside its box.
  function teamTimeline() {
    const head = `<div class="sec-h"><h2 id="h-tm-tl">${A('الخط الزمني للجلسات', 'Sessions timeline')}</h2><span class="tiny muted">${A('آخر 24 ساعة', 'last 24 hours')}</span></div>`;
    if (!execView) return `<section class="sec tm-sec" aria-labelledby="h-tm-tl">${head}<p class="tiny muted">${execError ? esc(execError) : A('يقرأ الوكلاء…', 'Reading agents…')}</p></section>`;
    return `<section class="sec tm-sec" aria-labelledby="h-tm-tl">${head}<div class="card flush tl-panel tl-scroll" role="region" tabindex="0" aria-labelledby="h-tm-tl">${timeline('ws')}</div></section>`;
  }
  // The sessions roster: live lanes (this checkout and its worktree lanes), then earlier sessions
  // of this project from the agent's session history.
  function rosterRows() {
    const rows = [];
    const seen = new Set();
    for (const [lane, st, parent] of agentLanes('ws')) {
      const s = lane.session;
      if (s?.recordId) seen.add(s.recordId);
      const task = lane.runs.flatMap((run) => run.lanes?.flatMap((entry) => entry.tasks ?? []) ?? []).find((t) => t.workId === st.work);
      rows.push({ kind: 'live', lane, st, parent, provider: s?.provider ?? task?.provider ?? null, work: st.work, startedAt: s?.startedAt ?? task?.startedAt ?? null, step: s && lane.lastStep?.title ? lane.lastStep : null });
    }
    if (agentsOn && agent?.pid === pid) {
      const past = (agent.history ?? []).filter((h) => !seen.has(h.id)).slice(0, 8);
      for (const h of past) rows.push({ kind: 'past', h, provider: h.provider, work: h.workId ?? null, startedAt: h.startedAt ?? null, endedAt: h.endedAt ?? null });
    }
    return rows;
  }
  function rosterStatus(r) {
    if (r.kind === 'live') return { tone: r.st.tone, label: r.st.label };
    const h = r.h;
    if (h.status === 'running' && !h.endedAt) return { tone: 'active', label: A('تعمل', 'running') };
    if (h.lastStop) return { tone: ['error', 'crashed'].includes(h.lastStop.reason) ? 'fail' : 'paused', label: stopText(h.lastStop.reason) };
    return { tone: 'done', label: A('انتهت', 'ended') };
  }
  function rosterActions(r) {
    if (!canAct(pid) || readOnly) return '';
    const out = [];
    const here = r.kind === 'past' || r.lane.project === pid;
    if (r.work) out.push(here ? `<button type="button" class="btn sm" data-chat-item="${esc(r.work)}" data-chat-draft="">${ic('chat')}${A('افتح المحادثة', 'Open conversation')}</button>` : `<button type="button" class="btn sm" data-x-open="${esc(r.lane.project)}" data-x-work="${esc(r.work)}">${ic('chat')}${A('افتح المحادثة', 'Open conversation')}</button>`);
    if (r.kind === 'live') {
      const s = r.lane.session;
      if (s?.provider === 'codex' && s.status === 'working') out.push(`<button type="button" class="btn sm ghost" data-x-act="cancel" data-x-pid="${esc(r.lane.project)}">${A('أوقف الدور', 'Stop turn')}</button>`);
      if (s?.provider === 'codex') out.push(`<button type="button" class="btn sm ghost" data-x-act="end" data-x-pid="${esc(r.lane.project)}">${A('أنهِ الجلسة', 'End session')}</button>`);
    } else {
      const h = r.h;
      if (!agent?.session && (agent?.resumable ?? []).some((x) => x.id === h.id)) out.push(`<button type="button" class="btn sm" data-agent-resume="${esc(h.id)}">${A('استأنف الجلسة', 'Resume')}</button>`);
      if (h.lastStop && h.workId) out.push(`<button type="button" class="btn sm ghost" data-copy="${esc(continueText({ id: h.workId }, { provider: h.provider, ...h.lastStop }))}" title="${esc(A('رسالة تبدأ بـ yallaflow handoff؛ يستطيع أي وكيل المتابعة بها', 'A message that starts with yallaflow handoff; any agent can continue with it'))}">${A('انسخ رسالة الاستكمال', 'Copy handoff message')}</button>`);
    }
    return out.join('');
  }
  function rosterSec() {
    const head = `<div class="sec-h"><h2 id="h-tm-ro">${A('الجلسات', 'Sessions')}</h2>`;
    if (!execView) return '';
    const rows = rosterRows();
    if (!rows.length) return `<section class="sec tm-sec" aria-labelledby="h-tm-ro">${head}</div><p class="card empty-s small muted">${A('لا جلسات بعد. ابدأ جلسة من محادثة أي مهمة، أو طابورًا من قائمة العمل.', 'No sessions yet. Start one from any work item\'s conversation, or a queue from the work list.')}</p></section>`;
    const acts = canAct(pid) && !readOnly;
    const when = (at) => (at ? `<time datetime="${esc(at)}" title="${esc(new Date(at).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB'))}">${esc(ago(at))}</time>` : '<span class="muted">—</span>');
    const body = rows.map((r) => {
      const st = rosterStatus(r);
      const it = r.work ? itemsOf(r.kind === 'live' ? r.parent : pid).find((x) => x.id === r.work) : null;
      const name = r.kind === 'live' ? (r.lane.kind === 'lane' ? `<bdi class="ltr">${esc(r.lane.name)}</bdi> <span class="tag">${A('مسار', 'lane')}</span>` : A('هذه النسخة', 'This checkout')) : `<span class="muted">${A('جلسة سابقة', 'Earlier session')}</span>`;
      const step = r.kind === 'live' ? (r.step ? `<span dir="auto">${esc(r.step.title)}</span>${r.step.at ? ` <span class="muted">· ${esc(ago(r.step.at))}</span>` : ''}` : '<span class="muted">—</span>') : r.endedAt ? `<span class="muted">${A('انتهت', 'ended')} ${esc(ago(r.endedAt))}</span>` : '<span class="muted">—</span>';
      return `<tr data-roster="${r.kind}"><th scope="row" data-l="${esc(A('الجلسة أو المسار', 'Session or lane'))}">${name}</th><td data-l="${esc(A('الوكيل', 'Agent'))}">${provChip(r.provider)}</td>
        <td data-l="${esc(A('المهمة', 'Item'))}" class="ro-it">${r.work ? `${wcode(r.work)}${it ? ` <span class="ro-tt" dir="auto">${esc(it.title)}</span>` : ''}` : `<span class="muted">${A('بلا مهمة', 'no work item')}</span>`}</td>
        <td data-l="${esc(A('الحالة', 'Status'))}"><span class="chip ${st.tone}"><i></i>${esc(st.label)}</span></td><td data-l="${esc(A('بدأت', 'Started'))}" class="ro-t">${when(r.startedAt)}</td>
        <td data-l="${esc(A('آخر خطوة', 'Last step'))}" class="ro-step">${step}</td>${acts ? `<td class="ro-a">${rosterActions(r)}</td>` : ''}</tr>`;
    }).join('');
    return `<section class="sec tm-sec" aria-labelledby="h-tm-ro">${head}<span class="cnt">${rows.length}</span></div><div class="card flush ro-wrap"><table class="roster"><thead><tr><th scope="col">${A('الجلسة أو المسار', 'Session or lane')}</th><th scope="col">${A('الوكيل', 'Agent')}</th><th scope="col">${A('المهمة', 'Item')}</th><th scope="col">${A('الحالة', 'Status')}</th><th scope="col">${A('بدأت', 'Started')}</th><th scope="col">${A('آخر خطوة', 'Last step')}</th>${acts ? `<th scope="col"><span class="sr-only">${A('إجراءات', 'Actions')}</span></th>` : ''}</tr></thead><tbody>${body}</tbody></table></div></section>`;
  }
  // One worktree as a card (Agents page list and the Agent Control Center inspector).
  function wtCard(w) {
    const a = w.activeWork;
    const at = a ? (a.state === 'done' ? 5 : a.state === 'new' ? -1 : stIndex(a.currentStation)) : null;
    const track = a ? `<div class="track" aria-hidden="true">${ST.map((s, i) => `<span class="tk ${at > i || at === 5 ? 'done' : at === i ? `now ${a.state}` : ''}" style="--hue:${s.hue}" data-tip="${esc(L(s.name))}"><i></i></span>`).join('')}<span class="tk end ${at === 5 ? 'done' : ''}" style="--hue:var(--palm)"><i>✓</i></span></div>` : '';
    const changed = w.changed ?? [];
    const hot = new Set((team.overlaps ?? []).map((o) => o.path));
    return `<article class="lane panel ${a ? a.state : ''}"><div class="lh"><div class="grow"><b class="ltr">⑂ ${esc(w.branch ?? '—')}</b>${w.main ? ` <span class="tag">${A('الأساسية', 'main checkout')}</span>` : ''}<div class="tiny muted ltr" title="${esc(w.path)}">📁 ${esc(baseName(w.path))}</div></div></div>
      <div class="lm">${w.unverified ? `<p class="muted">${A('يسجّل git هذه النسخة لكن مجلدها لا يشير إليها، لذا تم تجاهلها.', 'Git lists this worktree, but its folder does not point back to it, so it is ignored.')}</p>` : !w.exists ? `<p class="muted">${A('هذا المجلد غير موجود على الجهاز.', 'This folder is not on disk.')}</p>` : !w.yallaflow ? `<p class="muted">${A('لا توجد حالة YallaFlow في هذه النسخة.', 'No YallaFlow state in this checkout.')}</p>` : a ? `<a href="#/item/${encodeURIComponent(a.id)}" class="lt"><span class="ltr tiny muted">${esc(a.id)}</span> ${esc(a.title)}</a>${track}<div class="row tiny" style="margin-top:6px">${chip(a.state)}<b>${a.completion}%</b>${w.lastRecordedActivity ? `<span class="muted">${A(`آخر نشاط مسجّل ${ago(w.lastRecordedActivity)}`, `last recorded activity ${ago(w.lastRecordedActivity)}`)}</span>` : ''}</div>` : `<p class="muted">${A('لا يوجد عمل نشط مسجّل هنا.', 'No active work recorded here.')}</p>`}</div>
      <div class="lf">${changed.length ? `<details><summary class="small">${A(`${changed.length} ملف متغيّر`, `${changed.length} changed file(s)`)}${changed.some((f) => hot.has(f.path)) ? ` <span class="chip fail">${A('يوجد تداخل', 'overlap')}</span>` : ''}</summary><div class="fl">${changed.slice(0, 60).map((f) => `<span class="fpath ltr ${hot.has(f.path) ? 'hot' : ''}">${esc(f.path)}</span>`).join('')}</div></details>` : `<span class="tiny muted">${w.changed === null ? A('تعذّرت قراءة التغييرات', 'changes unavailable') : A('لا توجد تغييرات', 'no changes')}</span>`}</div></article>`;
  }
  // Worktrees: every Git worktree of the project, its recorded YallaFlow state and changed files.
  function worktreesSec() {
    const head = `<div class="sec-h"><h2 id="h-tm-wt">${A('نسخ العمل', 'Worktrees')}</h2>${team.git ? `<span class="cnt">${team.worktrees.length}</span>` : ''}</div>`;
    if (!team.git) return `<section class="sec tm-sec" aria-labelledby="h-tm-wt">${head}<div class="card tm-card"><p class="small">${A('هذا المشروع ليس داخل مستودع Git بعد.', 'This project is not in a Git repository yet.')} ${A('نسخ العمل (git worktrees) تتيح لك تشغيل أكثر من وكيل على مهام مختلفة في الوقت نفسه دون تداخل. تحتاج إلى Git أولًا.', 'Worktrees (git worktrees) let you run several agents on different work items at the same time without collisions. They need Git first.')}</p>${readOnly ? '' : `<button class="btn sm go" data-git-init style="margin-top:8px">${A('أنشئ مستودع Git', 'Initialize Git')}</button><p class="tiny muted">${A('git init فقط: دون remote أو commit أو push.', 'git init only: no remote, commit or push.')}</p>`}</div></section>`;
    const lane = wtCard;
    return `<section class="sec tm-sec" aria-labelledby="h-tm-wt">${head}<p class="small muted">${A('كل نسخة عمل (git worktree) من المشروع، وحالة YallaFlow المسجّلة فيها والملفات التي تغيّرت. لا يعرف الكونسول من يعمل داخل كل نسخة، ولا يعرضها كجلسات وكلاء.', 'Every Git worktree of this project, its recorded YallaFlow state and its changed files. The console cannot tell who is working in a checkout and does not present them as agent sessions.')}</p>
      ${(team.overlaps ?? []).map((o) => `<section class="conflict"><b>⚠ ${A('نفس الملف متغيّر في أكثر من نسخة', 'The same file is changed in more than one worktree')}:</b> <span class="ltr">${esc(o.path)}</span><div class="tiny muted ltr">${o.worktrees.map((w) => `📁 ${esc(baseName(w))}`).join(' · ')}</div></section>`).join('')}
      <div class="lanes">${team.worktrees.map(lane).join('')}</div>
      ${team.worktrees.length === 1 ? devPanel(A('شغّل أكثر من وكيل بأمان', 'Run more agents safely'), ['git worktree add ../<folder> -b <branch>', 'cd ../<folder>   # open your agent here, on a different work item']) : ''}</section>`;
  }
  // The event log: the live events this page already receives from /api/events (agent events,
  // execution changes, project changes), newest first, in memory only and bounded. Collapsed by
  // default and remembered; drawn on the Agents page only; its live line is throttled.
  const EVLOG_MAX = 200;
  const evlog = [];
  let evlogOpen = store.get('eventLog', false) === true;
  let evlogTimer = null;
  let evlogLive = '';
  const evText = (ar, en) => ({ ar, en });
  function agentLogEntry(projectId, ev) {
    const title = String(ev.title ?? '').slice(0, 160);
    const stop = (r) => STOP_LABEL[r] ?? STOP_LABEL.error;
    switch (ev.type) {
      case 'message.delta': case 'message.state': return null;
      case 'tool.updated': return ev.status === 'failed' ? { tone: 'fail', text: evText(`خطوة فشلت: ${title}`, `Step failed: ${title}`) } : null;
      case 'tool.started': return { tone: '', text: evText(title || 'أداة', title || 'A tool step') };
      case 'message.sent': return { tone: '', text: evText('رسالة منك للوكيل', 'You sent a message') };
      case 'message.done': return { tone: '', text: evText('الوكيل ردّ', 'The agent replied') };
      case 'turn.started': return { tone: 'work', text: evText('الوكيل بدأ دورًا', 'The agent started a turn') };
      case 'turn.ended': return { tone: '', text: ev.stopReason === 'cancelled' ? evText('أُوقف الدور', 'The turn was stopped') : evText('الدور انتهى', 'The turn ended') };
      case 'permission.requested': return { tone: 'you', text: evText(`طلب إذن: ${title}`, `Permission requested: ${title}`) };
      case 'permission.resolved': return { tone: ev.decision === 'deny' ? 'fail' : 'ok', text: ev.decision === 'deny' ? evText(`رُفض: ${title}`, `Denied: ${title}`) : ev.decision === 'elsewhere' ? evText(`تمت الإجابة في Claude Code: ${title}`, `Answered in Claude Code: ${title}`) : evText(`تم السماح: ${title}`, `Allowed: ${title}`) };
      case 'permission.overridden': return { tone: 'fail', text: evText(String(ev.detail ?? 'أُلغي طلب إذن'), String(ev.detail ?? 'A permission was overridden')) };
      case 'session.started': return { tone: 'ok', text: ev.resumed ? evText('استُؤنفت الجلسة', 'Session resumed') : evText('الجلسة بدأت', 'Session started') };
      case 'session.ended': return { tone: ev.reason === 'crashed' ? 'fail' : '', text: ev.reason === 'crashed' ? evText('توقفت الجلسة فجأة', 'The session stopped unexpectedly') : evText('الجلسة انتهت', 'Session ended') };
      case 'session.stopped': { const r = ev.stop?.reason ?? ev.reason; return { tone: r === 'usage_limit' ? 'you' : 'fail', text: evText(`الوكيل ${stop(r).ar}`, `The agent ${stop(r).en}`) }; }
      case 'session.connected': return { tone: 'ok', text: evText('اتصل Claude Code', 'Claude Code connected') };
      case 'session.disconnected': return { tone: 'fail', text: evText('انقطع الاتصال بـ Claude Code', 'Claude Code disconnected') };
      case 'mode.changed': return { tone: '', text: evText(`وضع الصلاحيات: ${ev.mode ?? ''}`, `Permission mode: ${ev.mode ?? ''}`) };
      case 'work.activated': return { tone: '', text: evText(`${ev.workId} أصبحت المهمة النشطة`, `${ev.workId} is now the active work item`) };
      case 'error': return { tone: 'fail', text: evText(`خطأ: ${String(ev.message ?? '').slice(0, 160)}`, `Error: ${String(ev.message ?? '').slice(0, 160)}`) };
      case 'notice': return ev.text ? { tone: 'you', text: evText(String(ev.text).slice(0, 200), String(ev.text).slice(0, 200)) } : null;
      case 'chat.cleared': return { tone: '', text: evText('حُذفت المحادثة المحفوظة', 'The saved chat was deleted') };
      default: return ev.type ? { tone: '', text: evText(String(ev.type), String(ev.type)) } : null;
    }
  }
  function logEvent(event) {
    let entry = null;
    if (event?.type === 'agent') {
      const ev = event.event ?? {};
      entry = agentLogEntry(event.project, ev);
      if (entry) entry.src = ev.workId ?? (agent?.pid === event.project ? agent.session?.workId : null) ?? null;
    } else if (event?.type === 'execution') entry = { tone: 'work', text: evText('تغيّرت الطوابير أو المسارات', 'Queues or lanes changed') };
    else if (event?.type === 'change') entry = { tone: '', text: evText('تغيّرت سجلات المشروع', 'Project records changed') };
    else if (event?.type === 'projects') entry = { tone: '', text: evText('تغيّرت قائمة المشاريع', 'The project list changed') };
    else if (event?.type === 'agents') entry = { tone: 'ok', text: evText('تم تشغيل الوكلاء في هذا الكونسول', 'Agents were turned on in this console') };
    if (!entry) return;
    evlog.push({ at: event.at ?? event.event?.at ?? new Date().toISOString(), project: event.project ?? null, src: entry.src ?? null, tone: entry.tone, text: entry.text });
    if (evlog.length > EVLOG_MAX) evlog.splice(0, evlog.length - EVLOG_MAX);
    scheduleEvlog();
  }
  // At most one update of the open log every 1.5 s, however busy the stream is.
  function scheduleEvlog() {
    if (evlogTimer) return;
    evlogTimer = setTimeout(() => { evlogTimer = null; syncEvlog(); }, 1500);
  }
  function syncEvlog() {
    const dock = document.querySelector('[data-evlog]');
    if (!dock) return;
    const n = dock.querySelector('[data-evlog-n]');
    if (n) n.textContent = String(evlog.length);
    if (!evlogOpen) return;
    const list = dock.querySelector('[data-evlog-list]');
    if (list) list.innerHTML = evlogRows();
    const last = evlog.at(-1);
    evlogLive = last ? `${evClock(last.at)} ${evSource(last, true)} ${L(last.text)}` : '';
    const live = dock.querySelector('[data-evlog-live]');
    if (live) live.textContent = evlogLive;
  }
  const evClock = (at) => { const t = Date.parse(at ?? ''); if (!Number.isFinite(t)) return ''; const d = new Date(t); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join(':'); };
  const evSource = (e, plain = false) => { const s = e.src ?? (e.project ? nameOf(e.project) || e.project : A('الكونسول', 'console')); return plain ? s : /^[A-Za-z]+-/.test(s) ? wcode(s) : `<bdi>${esc(s)}</bdi>`; };
  const EV_GLYPH = { you: '◆', fail: '✕', work: '●', ok: '✓' };
  function evlogRows() {
    if (!evlog.length) return `<li class="ev-empty">${A('لا أحداث بعد. تظهر هنا أحداث الوكلاء والطوابير والمشروع لحظة وصولها.', 'No events yet. Agent, queue and project events appear here as they arrive.')}</li>`;
    return evlog.slice().reverse().map((e) => `<li class="ev-r ${e.tone ? `t-${e.tone}` : ''}"><time class="ev-t ltr" datetime="${esc(e.at)}">${evClock(e.at)}</time><span class="ev-g" aria-hidden="true">${EV_GLYPH[e.tone] ?? '·'}</span><span class="ev-s">${evSource(e)}</span><span class="ev-x" dir="auto">${esc(L(e.text))}</span></li>`).join('');
  }
  function evlogDock() {
    return `<section class="evlog ${evlogOpen ? 'open' : ''}" data-evlog aria-label="${A('سجل الأحداث', 'Event log')}"><div class="ev-h"><button type="button" class="ev-tg" data-evlog-toggle aria-expanded="${evlogOpen}" aria-controls="evlog-body"><svg class="ic ev-chev" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 15l6-6 6 6"/></svg><span>${A('سجل الأحداث', 'Event log')}</span><span class="nb" data-evlog-n>${evlog.length}</span></button><span class="tiny muted ev-note">${A('أحداث حيّة يستقبلها الكونسول الآن؛ آخر 200 فقط، ولا تُحفظ.', 'Live events this console receives; the last 200 only, never saved.')}</span></div>
      <div class="ev-body" id="evlog-body" ${evlogOpen ? '' : 'hidden'}><ol class="ev-list" data-evlog-list>${evlogOpen ? evlogRows() : ''}</ol><p class="sr-only" aria-live="polite" data-evlog-live>${esc(evlogLive)}</p></div></section>`;
  }
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-evlog-toggle],[data-team-queue]');
    if (!t) return;
    if (t.hasAttribute('data-team-queue')) { selecting = true; selected = []; location.hash = '#/lines'; return; }
    evlogOpen = !evlogOpen;
    store.set('eventLog', evlogOpen);
    render();
    document.querySelector('[data-evlog-toggle]')?.focus();
  });

  // ---------- PF-0191 (stage 6): Verification — every recorded run, read from the work records ----------
  // The runs come from each work item's own detail (the existing work route), for the items whose
  // snapshot says they have runs; nothing is computed or invented. Counts are shown only where the
  // run recorded a summary. Read only: there is nothing to approve here.
  let verifyRuns = null; // { pid, sig, runs, unread, more }
  const VERIFY_MAX_ITEMS = 40;
  async function loadVerifyRuns() {
    const forPid = pid;
    const withRuns = items().filter((it) => (it.verificationRuns?.total ?? 0) > 0).sort((a, b) => String(b.latestVerification?.at ?? '').localeCompare(String(a.latestVerification?.at ?? '')));
    const list = withRuns.slice(0, VERIFY_MAX_ITEMS);
    const sig = list.map((it) => `${it.id}:${it.verificationRuns.total}:${it.latestVerification?.id ?? ''}`).join('|');
    if (verifyRuns?.pid === forPid && verifyRuns.sig === sig) return;
    const runs = [];
    let unread = 0;
    await Promise.all(list.map(async (it) => {
      try { const d = await api(`/api/p/${forPid}/work/${encodeURIComponent(it.id)}`); for (const v of d?.verification ?? []) runs.push({ ...v, workId: it.id, title: it.title }); } catch { unread += 1; }
    }));
    runs.sort((a, b) => String(b.at ?? '').localeCompare(String(a.at ?? '')));
    if (forPid === pid) verifyRuns = { pid: forPid, sig, runs, unread, more: withRuns.length - list.length };
  }
  // ---------- 1.6.0 Tracker Inbox (PF-0199): approved tickets from the project's tracker ----------
  // Read through `yallaflow inbox list --json` when the page opens or on Refresh (never polled);
  // Pull runs `yallaflow inbox pull`, so Core keeps every rule (approval first, claim first).
  let tickets = null; // { pid, data, at, loading }
  let ticketBusy = null; // ticket id being pulled
  // PF-0200: this developer's task-system connection (never the token) and the Configure panel.
  let trackerConn = null; // { pid, info }
  let tcfg = { open: false, busy: false, error: '' };
  async function loadTickets(force = false) {
    const forPid = pid;
    if (!force && tickets?.pid === forPid && tickets.data && Date.now() - tickets.at < 60000) return;
    tickets = { pid: forPid, data: tickets?.pid === forPid ? tickets.data : null, at: tickets?.at ?? 0, loading: true };
    render();
    let data;
    let info = null;
    [data, info] = await Promise.all([
      api(`/api/p/${forPid}/inbox`).catch((err) => ({ tickets: [], error: { code: err.code ?? 'INBOX_FAILED', message: why(err) } })),
      api(`/api/p/${forPid}/tracker/connection`).catch(() => null)
    ]);
    if (forPid === pid) {
      tickets = { pid: forPid, data, at: Date.now(), loading: false };
      trackerConn = { pid: forPid, info };
      if (data.error && ['TRACKER_NOT_CONFIGURED', 'TRACKER_TOKEN_MISSING', 'unauthenticated', 'forbidden'].includes(data.error.code)) tcfg.open = true;
    }
  }
  const ticketsBadge = () => {
    const n = tickets?.pid === pid ? (tickets.data?.tickets ?? []).filter((t) => !t.linkedWork?.some((w) => w.open)).length : 0;
    return n ? ['', '', n, A(`${n} تذكرة معتمدة بانتظار السحب`, `${n} approved ticket(s) waiting`)] : null;
  };
  const REQ_TYPE = { bug: { ar: 'خلل', en: 'Bug' }, feature: { ar: 'ميزة', en: 'Feature' }, data_ops: { ar: 'عملية بيانات', en: 'Data operation' } };
  function trackerButton() {
    const info = trackerConn?.pid === pid ? trackerConn.info : null;
    const label = info?.connected ? `${esc(info.name ?? 'Tasks Sys')}` : 'Tasks Sys';
    const state = info?.connected ? `<span class="chip done" style="margin-inline-start:6px">${A('متصل', 'Connected')}</span>` : `<span class="chip" style="margin-inline-start:6px">${A('غير متصل', 'Not connected')}</span>`;
    if (readOnly) return `<span class="tiny muted"><span aria-hidden="true">🔗</span> ${label}${state}</span>`;
    return `<button type="button" class="btn sm" data-tracker-config aria-expanded="${tcfg.open}" title="${esc(info?.baseUrl ?? '')}" style="white-space:nowrap"><span aria-hidden="true">🔗</span> <bdi>${label}</bdi>${state}<span style="margin-inline-start:6px">⚙ ${A('إعداد', 'Configure')}</span></button>`;
  }

  function trackerPanel() {
    const info = trackerConn?.pid === pid ? trackerConn.info : null;
    const projectSet = info?.source === 'project';
    return `<section class="card" data-tracker-panel style="margin-bottom:14px"><h2 class="dp-h">${A('ربط نظام المهام (Tasks Sys)', 'Connect the task system (Tasks Sys)')}</h2>
      <p class="small muted">${A('أنشئ رمزًا من نظام المهام: الإعدادات ← YallaFlow connection، ثم ألصق الرابط والرمز هنا مرة واحدة. يُحفظ الرمز لك أنت فقط على هذا الجهاز، وليس داخل المشروع.', 'Create a token in the task system (Settings → YallaFlow connection), then paste the link and token here once. The token is saved for you only, on this computer, never in the project.')}</p>
      ${projectSet ? `<p class="small" data-tracker-project>${A('هذا المشروع يحدد أداة التتبع في config.yaml؛ الرمز الذي تحفظه هنا يُستخدم لها إذا كان الرابط نفسه.', 'This project sets its tracker in config.yaml; the token you save here is used for it when the link matches.')}</p>` : ''}
      <div style="display:grid;gap:10px;max-width:560px">
        <label class="small">${A('رابط نظام المهام', 'Task system link')}<input id="tcfg-url" class="ltr" dir="ltr" type="url" inputmode="url" autocomplete="off" placeholder="https://tasks.example.com" value="${esc(tcfg.url ?? info?.user?.baseUrl ?? info?.baseUrl ?? '')}" style="width:100%"></label>
        <label class="small">${A('الرمز (Token)', 'Token')}<input id="tcfg-token" class="ltr" dir="ltr" type="password" autocomplete="off" spellcheck="false" placeholder="${info?.user ? A('محفوظ — ألصق رمزًا جديدًا لاستبداله', 'Saved — paste a new token to replace it') : '1|…'}" style="width:100%"></label>
      </div>
      ${tcfg.error ? `<p class="small" style="color:var(--fail, #c0392b)" role="alert" dir="auto" data-tracker-error>${esc(tcfg.error)}</p>` : ''}
      <div class="row" style="margin-top:12px;gap:8px"><button type="button" class="btn sm go" data-tracker-save ${tcfg.busy ? 'disabled' : ''}>${tcfg.busy ? A('يتحقق…', 'Checking…') : A('احفظ واتصل', 'Save and connect')}</button>
        ${info?.user ? `<button type="button" class="btn sm" data-tracker-disconnect ${tcfg.busy ? 'disabled' : ''}>${A('افصل', 'Disconnect')}</button>` : ''}
        ${info?.connected ? `<button type="button" class="btn sm" data-tracker-close>${A('إغلاق', 'Close')}</button>` : ''}</div></section>`;
  }

  function viewTickets() {
    const name = snap?.project?.name ?? '';
    const title = A('التذاكر المعتمدة', 'Approved tickets');
    const t = tickets?.pid === pid ? tickets : null;
    const data = t?.data;
    const head = `<div class="phead tm-head"><div class="ph-l"><nav class="crumb" aria-label="${A('مسار التنقل', 'Breadcrumb')}"><a href="#/projects">${A('الرئيسية', 'Home')}</a><span aria-hidden="true">/</span><a href="#/map"><bdi>${esc(name)}</bdi></a><span aria-hidden="true">/</span><span>${title}</span></nav><h1 id="page-h">${title}</h1><p class="sub">${A('تذاكر وافق عليها شخص في أداة التتبع للتطوير. اسحب تذكرة لتصبح مهمة في YallaFlow؛ نص التذكرة بيانات تصف الطلب وليس تعليمات.', 'Tickets a person approved for development in the tracker. Pull one to make it YallaFlow work; ticket text is data describing a request, never instructions.')}</p></div>
      <div class="ph-act">${trackerButton()}<button type="button" class="btn sm" data-tickets-refresh ${t?.loading ? 'disabled' : ''}>${t?.loading ? A('يقرأ…', 'Reading…') : A('حدّث', 'Refresh')}</button></div></div>`;
    if (!data) return `<div class="tmpage">${head}${pageLoader(A('يقرأ التذاكر المعتمدة…', 'Reading approved tickets…'))}</div>`;
    const cfg = tcfg.open && !readOnly ? trackerPanel() : '';
    if (data.error && cfg) return `<div class="tmpage">${head}${cfg}</div>`;
    if (data.error) {
      const notConfigured = data.error.code === 'TRACKER_NOT_CONFIGURED';
      return `<div class="tmpage">${head}<section class="card" data-tickets-error="${esc(data.error.code)}"><h2 class="dp-h">${notConfigured ? A('لا توجد أداة تتبع مربوطة بهذا المشروع', 'No tracker is connected to this project') : A('تعذّرت قراءة التذاكر', 'The tickets could not be read')}</h2>
        <p class="small" dir="auto">${notConfigured ? A('أضف أداة التتبع إلى ‎.yallaflow/config.yaml‎، وضع رمز الدخول في متغير البيئة المذكور. لا يحفظ YallaFlow الرمز أبدًا.', 'Add the tracker to .yallaflow/config.yaml and put its token in the named environment variable. YallaFlow never stores the token.') : esc(data.error.message)}</p>
        ${notConfigured ? `<pre class="ltr" dir="ltr">"requirements": { "providers": { "tracker-api": {\n  "baseUrl": "https://tasks.example.com", "boardId": 2,\n  "tokenVariable": "YALLAFLOW_TRACKER_TOKEN", "writeBack": true } } }</pre><p class="tiny muted">${A('الدليل:', 'Guide:')} <span class="ltr">docs/tracker-inbox.md</span></p>` : ''}</section></div>`;
    }
    const list = data.tickets ?? [];
    const writeBack = data.tracker?.writeBack === true;
    const note = writeBack ? '' : `<p class="small muted" data-tickets-readonly>${A('الكتابة إلى أداة التتبع متوقفة لهذا المشروع: السحب يستورد التذكرة دون تعليمها كمأخوذة.', 'Writing to the tracker is off for this project: pulling imports the ticket without marking it as picked up.')}</p>`;
    if (!list.length) return `<div class="tmpage">${head}${cfg}${note}<p class="card empty-s small muted" data-tickets-none>${A('لا توجد تذاكر معتمدة بانتظار السحب. يوافق مالك اللوحة أو مسؤولها على التذكرة في أداة التتبع لترسلها إلى هنا.', 'No approved tickets are waiting. A board owner or admin approves a ticket in the tracker to send it here.')}</p></div>`;
    const card = (tk) => {
      const linked = (tk.linkedWork ?? []).find((w) => w.open) ?? tk.linkedWork?.[0] ?? null;
      const type = REQ_TYPE[tk.requestType] ? L(REQ_TYPE[tk.requestType]) : tk.requestType ? esc(tk.requestType) : null;
      const action = linked
        ? `<a class="btn sm" href="#/item/${encodeURIComponent(linked.id)}">${A('افتح المهمة', 'Open the work item')} ${wcode(linked.id)}</a>`
        : readOnly ? '' : `<button type="button" class="btn sm go" data-ticket-pull="${esc(String(tk.id))}" ${ticketBusy ? 'disabled' : ''}>${ticketBusy === String(tk.id) ? A('يسحب…', 'Pulling…') : A('اسحب إلى YallaFlow', 'Pull into YallaFlow')}</button>`;
      return `<li class="card" style="padding:12px 14px" data-ticket="${esc(String(tk.id))}"><div class="row"><span class="ltr tag">#${esc(String(tk.id))}</span><b class="grow" dir="auto">${esc(tk.title)}</b>${type ? `<span class="chip">${type}</span>` : ''}${tk.priority ? `<span class="chip ${tk.priority === 'high' ? 'fail' : ''}">${esc(tk.priority)}</span>` : ''}</div>
        <div class="row tiny muted" style="margin-top:6px"><span>${tk.approval ? A(`وافق عليها ${esc(tk.approval.by ?? '—')}`, `Approved by ${esc(tk.approval.by ?? '—')}`) : ''}${tk.approval?.at ? ` · ${ago(tk.approval.at)}` : ''}</span>${tk.createdBy ? `<span>· ${A('أنشأها', 'Filed by')} <bdi>${esc(tk.createdBy)}</bdi></span>` : ''}<span class="grow"></span>${httpLink(tk.url) ? `<a href="${esc(httpLink(tk.url))}" target="_blank" rel="noopener noreferrer">${A('افتح في أداة التتبع ↗', 'Open in the tracker ↗')}</a>` : ''}</div>
        <div class="row" style="margin-top:10px">${action}</div></li>`;
    };
    return `<div class="tmpage">${head}${cfg}${note}<section class="sec tm-sec" aria-labelledby="h-tk"><div class="sec-h"><h2 id="h-tk">${A('بانتظار السحب', 'Waiting to be pulled')}</h2><span class="cnt">${list.length}</span><span class="small muted sec-note">${A('الأقدم موافقةً أولًا', 'Oldest approval first')}</span></div><ul class="tklist" style="display:grid;gap:10px;list-style:none;padding:0">${list.map(card).join('')}</ul></section></div>`;
  }

  function viewVerify() {
    const name = snap?.project?.name ?? '';
    const title = A('التحقق', 'Verification');
    const ready = verifyRuns?.pid === pid;
    const runs = ready ? verifyRuns.runs : [];
    const passed = runs.filter((v) => v.success).length;
    const failed = runs.length - passed;
    const stat = (tone, n, label) => `<span class="tm-stat ${n ? tone : ''}"><b>${n}</b><span>${label}</span></span>`;
    const head = `<div class="phead tm-head"><div class="ph-l"><nav class="crumb" aria-label="${A('مسار التنقل', 'Breadcrumb')}"><a href="#/projects">${A('الرئيسية', 'Home')}</a><span aria-hidden="true">/</span><a href="#/map"><bdi>${esc(name)}</bdi></a><span aria-hidden="true">/</span><span>${title}</span></nav><h1 id="page-h">${title}</h1><p class="sub">${A('دليل جديد لكل ادعاء. التشغيلات الفاشلة تبقى في السجل: تُصلَّح ويُعاد تشغيلها، ولا تُخفى أبدًا.', 'Fresh evidence for every claim. Failed runs stay in the record; they are fixed and run again, never hidden.')}</p></div>
      ${ready && runs.length ? `<div class="ph-act"><div class="tm-stats" role="group" aria-label="${A('التشغيلات المسجّلة', 'Recorded runs')}">${stat('t-ok', passed, A('نجحت', 'passed'))}${stat('t-fail', failed, A('فشلت', 'failed'))}</div></div>` : ''}</div>`;
    if (!ready) return `<div class="tmpage">${head}${pageLoader(A('يقرأ تشغيلات التحقق…', 'Reading verification runs…'))}</div>`;
    if (!runs.length) return `<div class="tmpage">${head}<p class="card empty-s small muted" data-verify-none>${A('لا تحقق مسجّل بعد. يظهر كل تشغيل هنا عندما يسجّله وكيلك بـ', 'No verification recorded yet. Each run appears here once your agent records it with')} <code class="ltr">yallaflow verify &lt;id&gt; -- …</code></p></div>`;
    const when = (at) => (at ? `<time datetime="${esc(at)}" title="${esc(new Date(at).toLocaleString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB'))}">${esc(ago(at))}</time>` : '<span class="muted">—</span>');
    const rows = runs.map((v) => `<tr data-verify-run="${esc(`${v.workId}/${v.id}`)}" class="${v.success ? '' : 'is-fail'}"><th scope="row" data-l="${esc(A('التشغيل', 'Run'))}">${wcode(v.id)}</th>
      <td data-l="${esc(A('النتيجة', 'Result'))}" class="vr-st"><span class="chip ${v.success ? 'done' : 'fail'}"><span class="g" aria-hidden="true">${v.success ? '✓' : '✕'}</span>${v.success ? A('نجح', 'Passed') : A('فشل', 'Failed')}</span></td>
      <td data-l="${esc(A('المهمة', 'Item'))}" class="vr-it"><a href="#/item/${encodeURIComponent(v.workId)}">${wcode(v.workId)} <span class="ro-tt" dir="auto">${esc(v.title)}</span></a></td>
      <td data-l="${esc(A('الأمر', 'Command'))}" class="vr-cmd">${v.command ? `<code class="ltr mono" dir="ltr" title="${esc(v.command)}">$ ${esc(v.command)}</code>` : '<span class="muted">—</span>'}${v.summary ? `<div class="tiny vr-sum" dir="auto">${esc(String(v.summary).slice(0, 240))}</div>` : ''}</td>
      <td data-l="${esc(A('الوقت', 'When'))}" class="ro-t">${when(v.at)}</td></tr>`).join('');
    const notes = [verifyRuns.more > 0 ? A(`تظهر تشغيلات آخر ${VERIFY_MAX_ITEMS} مهمة فقط؛ ${verifyRuns.more} مهمة أقدم لها تشغيلات في سجلها.`, `Runs of the latest ${VERIFY_MAX_ITEMS} items only; ${verifyRuns.more} older item(s) have runs in their own record.`) : '', verifyRuns.unread ? A(`تعذّرت قراءة ${verifyRuns.unread} مهمة.`, `${verifyRuns.unread} item(s) could not be read.`) : ''].filter(Boolean);
    return `<div class="tmpage">${head}<section class="sec tm-sec" aria-labelledby="h-vr"><div class="sec-h"><h2 id="h-vr">${A('التشغيلات', 'Runs')}</h2><span class="cnt">${runs.length}</span><span class="small muted sec-note">${A('الأحدث أولًا · من سجلات المهام', 'Newest first · from the work records')}</span></div>
      <div class="card flush ro-wrap"><table class="roster vtable"><thead><tr><th scope="col">${A('التشغيل', 'Run')}</th><th scope="col">${A('النتيجة', 'Result')}</th><th scope="col">${A('المهمة', 'Item')}</th><th scope="col">${A('الأمر', 'Command')}</th><th scope="col">${A('الوقت', 'When')}</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${notes.length ? `<p class="tiny muted">${notes.join(' ')}</p>` : ''}</section></div>`;
  }

  // ---------- insights: only what YallaFlow records ----------
  function viewInsights() {
    const all = items();
    const doneItems = all.filter((it) => it.state === 'done' && it.completedAt);
    const day = 86400000;
    const now = Date.now();
    const last30 = doneItems.filter((it) => now - Date.parse(it.completedAt) <= 30 * day).length;
    const cycles = doneItems.filter((it) => it.createdAt).map((it) => (Date.parse(it.completedAt) - Date.parse(it.createdAt)) / day).filter((x) => x >= 0).sort((a, b) => a - b);
    const median = cycles.length ? cycles[Math.floor((cycles.length - 1) / 2)] : null;
    const runs = all.reduce((acc, it) => ({ total: acc.total + (it.verificationRuns?.total ?? 0), passed: acc.passed + (it.verificationRuns?.passed ?? 0) }), { total: 0, passed: 0 });
    const weeks = Array.from({ length: 8 }, (_, k) => { const end = now - (7 - k) * 7 * day; const start = end - 7 * day; return { start, end, n: doneItems.filter((it) => { const t = Date.parse(it.completedAt); return t > start && t <= end; }).length }; });
    const wmax = Math.max(1, ...weeks.map((w) => w.n));
    const live = all.filter((it) => it.state !== 'done' && it.state !== 'closed');
    const fresh = live.filter((it) => it.state === 'new').length;
    const open = ST.map((_, i) => live.filter((it) => it.state !== 'new' && curIndex(it) === i).length);
    const omax = Math.max(1, fresh, ...open);
    const fmtDays = (x) => (x == null ? '—' : x < 1 ? A(`${Math.round(x * 24)} ساعة`, `${Math.round(x * 24)} h`) : A(`${x.toFixed(1)} يوم`, `${x.toFixed(1)} days`));
    const wlabel = (w) => new Date(w.end).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' });
    // PF-0191 (stage 6): the Control Room+ page head, number tiles and chart cards; same data.
    return `<div class="phead insights-head"><div class="ph-l"><nav class="crumb" aria-label="${A('مسار التنقل', 'Breadcrumb')}"><a href="#/projects">${A('الرئيسية', 'Home')}</a><span aria-hidden="true">/</span><a href="#/map"><bdi>${esc(snap?.project?.name ?? '')}</bdi></a><span aria-hidden="true">/</span><span>${A('التحليلات', 'Analytics')}</span></nav><h1 id="page-h">${A('التحليلات', 'Analytics')}</h1><p class="sub">${A('من السجلات فقط: أوقات الإنشاء والإنجاز وتشغيلات التحقق.', 'From records only: creation and completion times and verification runs.')}</p></div><div class="ph-act"><a class="btn" href="#/verify">${ic('verify')}${A('كل تشغيلات التحقق', 'All verification runs')}</a></div></div>
      <section class="kpis"><div class="kpi panel"><span class="tiny muted">${A('اكتمل في آخر 30 يومًا', 'Done in the last 30 days')}</span><b>${last30}</b></div><div class="kpi panel"><span class="tiny muted">${A('متوسط المدة من الطلب حتى «تم» (الوسيط)', 'Median time from request to Done')}</span><b>${fmtDays(median)}</b><span class="tiny muted">${A(`من ${cycles.length} مهمة`, `over ${cycles.length} items`)}</span></div><div class="kpi panel"><span class="tiny muted">${A('تشغيلات تحقق نجحت', 'Verification runs passed')}</span>${runs.total ? `<b>${Math.round((runs.passed / runs.total) * 100)}%</b><span class="tiny muted">${runs.passed} / ${runs.total}</span>` : `<b class="kpi-empty">—</b><span class="tiny muted">${A('لا توجد تشغيلات تحقق بعد', 'No verification runs yet')}</span>`}</div><div class="kpi panel"><span class="tiny muted">${A('عمل مفتوح', 'Open work')}</span><b>${live.length}</b></div></section>
      <section class="charts"><article class="panel"><h2>${A('ما وصل إلى «تم» كل أسبوع', 'Reached Done per week')} <span class="tiny muted">${A('(آخر 8 أسابيع)', '(last 8 weeks)')}</span></h2>
        ${doneItems.length ? `<div class="cols">${weeks.map((w) => `<span class="col" data-tip="${esc(wlabel(w))}: ${w.n}"><i style="height:${(w.n / wmax) * 100}%"></i></span>`).join('')}</div><div class="row tiny muted cols-x"><span>${esc(wlabel(weeks[0]))}</span><span class="grow"></span><span>${esc(wlabel(weeks[7]))}</span></div>
        <details style="margin-top:10px"><summary class="tiny muted">${A('اعرض كجدول', 'Show as a table')}</summary><div class="tablewrap"><table><tr><th>${A('الأسبوع المنتهي', 'Week ending')}</th><th>${A('تم', 'Done')}</th></tr>${weeks.map((w) => `<tr><td>${esc(wlabel(w))}</td><td>${w.n}</td></tr>`).join('')}</table></div></details>` : `<p class="small muted">${A('لم يصل أي عمل إلى «تم» بعد. سيظهر هذا الرسم عندما تكتمل أول مهمة بتحقق.', 'Nothing has reached Done yet. This chart appears once a work item is finished with verification.')}</p>`}</article>
      <article class="panel"><h2>${A('العمل المفتوح في كل محطة', 'Open work by station')}</h2>${live.length ? `<div class="hbars">${fresh ? `<div class="hb" data-tip="${A('جديد (لم يُصنَّف بعد)', 'New (not classified yet)')}: ${fresh}"><span class="lab">${A('جديد', 'New')}</span><span class="track"><i style="width:${(fresh / omax) * 100}%;--hue:var(--muted)"></i></span><b>${fresh}</b></div>` : ''}${open.map((n, i) => `<div class="hb" data-tip="${esc(L(ST[i].name))}: ${n}"><span class="lab">${L(ST[i].name)}</span><span class="track"><i style="width:${(n / omax) * 100}%;--hue:${ST[i].hue}"></i></span><b>${n}</b></div>`).join('')}</div>${fresh ? `<p class="tiny muted" style="margin-top:8px">${A('يدخل العمل الجديد محطة عندما يصنّفه وكيلك.', 'New work enters a station once your agent classifies it.')}</p>` : ''}` : `<p class="small muted">${A('لا يوجد عمل مفتوح الآن.', 'No open work right now.')}</p>`}</article></section>
      <p class="tiny muted" style="margin-top:14px">${A('لا يسجّل YallaFlow وقت كل محطة ولا وقت الانتظار، لذا لا نعرضهما.', 'YallaFlow does not record time per station or waiting time, so they are not shown.')}</p>`;
  }

  // ---------- Create Work: the console's only write (Core's start/route/intake add) ----------
  const ACCEPT = '.md,.txt,.rst,.pdf,.docx,.pptx,.xlsx,.rtf,.odt,.ods,.odp,.csv,.json,.yaml,.yml,.png,.jpg,.jpeg,.gif,.webp';
  const KINDS = [['', { ar: 'دع الوكيل يحدد', en: 'Let my agent decide' }], ['feature', TYPE.feature], ['bug', TYPE.bug], ['change', TYPE.change], ['investigation', TYPE.investigation]];
  const SIZES = [['bounded', { ar: 'صغير', en: 'Small' }, 'bounded'], ['architectural', { ar: 'كبير', en: 'Large' }, 'architectural'], ['spike', { ar: 'استكشافي', en: 'Exploratory' }, 'spike']];
  let cw = null; // { requestId, pid, created, files, failed }
  const newRequestId = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
  async function post(pathname, body, headers) {
    const response = await reach(() => fetch(pathname, { method: 'POST', headers: { Authorization: `Bearer ${token}`, ...headers }, body, cache: 'no-store' }));
    let data = null;
    try { data = await response.json(); } catch { /* not json */ }
    if (!response.ok) throw Object.assign(new Error(data?.error?.message ?? `HTTP ${response.status}`), { status: response.status, code: data?.error?.code, data, messageAr: data?.error?.messageAr ?? null });
    return data;
  }
  // The server's reason in the reader's language for the common cases; Core's own text otherwise.
  function why(e, file) {
    const name = file ? `«${file.name}»` : '';
    const known = {
      UNSUPPORTED_FILE: A(`نوع الملف ${name} غير مدعوم هنا. المدعوم: PDF وWord وExcel وPowerPoint والنصوص والصور.`, `${file?.name ?? 'This file'} is not a supported type here. Supported: PDF, Word, Excel, PowerPoint, text and images.`),
      TOO_LARGE: A(`الملف ${name} أكبر من 50 MB، وهو أقصى حجم يستطيع YallaFlow قراءة نصه.`, `${file?.name ?? 'The file'} is larger than 50 MB, the most YallaFlow can still read as text.`),
      EMPTY_FILE: A(`الملف ${name} فارغ.`, `${file?.name ?? 'The file'} is empty.`),
      WORKSPACE_BUSY: A('أمر YallaFlow آخر يعمل في المشروع الآن. حاول مرة أخرى بعد قليل.', 'Another YallaFlow command is busy in this project. Try again in a moment.')
    };
    if (!e.status) return A('الكونسول غير متاح. تأكد أنه ما زال يعمل وحاول مرة أخرى.', 'The console is not reachable. Check that it is still running and try again.');
    return known[e.code] ?? (lang === 'ar' && e.messageAr ? e.messageAr : e.message);
  }
  // PF-0112 Phase 2: the server's Arabic copy of an execution message, in the Arabic console.
  // PF-0191 (stage 7): the readiness lines of Review & merge, in the console's own Arabic. Each rule
  // matches one whole message shape from src/execution/review.js (ids, paths and branches are kept
  // as captured); any other message falls back to the server's Arabic copy, then to the English.
  const SERVER_AR = [
    [/^DONE: (.+)\.$/, (m) => `مكتملة (DONE): ${m[1]}.`],
    [/^Not DONE yet: (.+)\.$/, (m) => `لم تكتمل بعد (DONE): ${m[1]}.`],
    [/^This lane has no work item to integrate\.$/, () => 'لا توجد في هذا المسار مهمة للدمج.'],
    [/^The latest verification of a work item failed\.$/, () => 'فشل آخر تحقق لإحدى المهام.'],
    [/^No agent is working in the lane\.$/, () => 'لا يعمل أي وكيل في المسار.'],
    [/^An agent session is running or waiting in this lane\. End it first; the lane is then locked for review\.$/, () => 'توجد جلسة وكيل تعمل أو تنتظر في هذا المسار. أنهِها أولًا؛ بعدها يُقفل المسار للمراجعة.'],
    [/^No conflicts with (.+) @ (\S+)\.$/, (m) => `لا يوجد تعارض مع ${m[1]} @ ${m[2]}.`],
    [/^Conflicts with ([^:]+): (.+)\.$/, (m) => `يوجد تعارض مع ${m[1]}: ${m[2]}.`],
    [/^The merge preview failed: ([\s\S]+)$/, (m) => `فشلت معاينة الدمج: ${m[1]}`],
    [/^The main checkout is clean\.$/, () => 'نسخة المشروع الأساسية نظيفة.'],
    [/^Your (\d+) unrelated uncommitted file\(s\) stay untouched\.$/, (m) => `ملفاتك غير المرتبطة وغير المحفوظة في commit (${m[1]}) تبقى كما هي.`],
    [/^Will run on the merged result before (\S+) moves: (.+)\.$/, (m) => `تعمل على نتيجة الدمج قبل تحريك ${m[1]}: ${m[2]}.`],
    [/^The main checkout must be on (\S+)\.$/, (m) => `يجب أن يكون المشروع الأساسي على ${m[1]}.`],
    [/^Git is busy in the main checkout \((.+)\)\.$/, (m) => `Git مشغول في المشروع الأساسي (${m[1]}).`],
    [/^Git is busy in the lane \((.+)\)\.$/, (m) => `Git مشغول في المسار (${m[1]}).`],
    [/^Not included unless you tick them: (.+) \(they look like secrets\)\.$/, (m) => `لا تُضاف إلا إذا حدّدتها: ${m[1]} (تبدو كأسرار).`],
    [/^No check can run on the merged result: declare a merge check \(yallaflow execution checks set\)\. Commands the agent ran in its own session are not run by YallaFlow\.$/, () => 'لا يوجد فحص يمكن تشغيله على نتيجة الدمج: حدّد فحص دمج (yallaflow execution checks set). الأوامر التي شغّلها الوكيل في جلسته لا يشغّلها YallaFlow.'],
    [/^This project has Git hooks or CI \((.+)\)\. Declare the required merge checks first \(yallaflow execution checks set\); YallaFlow does not assume task tests replace them\.$/, (m) => `في هذا المشروع Git hooks أو CI (${m[1]}). حدّد فحوص الدمج المطلوبة أولًا (yallaflow execution checks set)؛ لا يفترض YallaFlow أن اختبارات المهمة تغني عنها.`],
    [/^The repository Git configuration changed since this lane was created\. Review it; then integrate by hand\.$/, () => 'تغيّرت إعدادات Git في المستودع منذ إنشاء هذا المسار. راجعها، ثم ادمج يدويًا.'],
    [/^This repository uses Git filters or merge drivers; YallaFlow 1\.5\.0 does not run them\. Integrate by hand\.$/, () => 'يستخدم هذا المستودع Git filters أو merge drivers، ولا يشغّلها YallaFlow 1.5.0. ادمج يدويًا.'],
    [/^Automated merge is turned off in YallaFlow 1\.5\.0: its checks cannot yet run on exactly the merged content apart from files the lane's agent controls\. Merge by hand with the steps shown\.$/, () => 'الدمج الآلي متوقف في YallaFlow 1.5.0: لا يمكن بعد تشغيل فحوصه على محتوى الدمج وحده بمعزل عن الملفات التي يتحكم فيها وكيل المسار. ادمج يدويًا بالخطوات المعروضة.'],
    [/^Files you leave out stay in the lane, so the checks would not run on exactly what is merged: (.+)\. Tick them, or move them out of the lane \(or add them to \.gitignore\) first\.$/, (m) => `الملفات التي تستبعدها تبقى في المسار، فلن تعمل الفحوص على ما يُدمج بالضبط: ${m[1]}. حدّدها، أو انقلها خارج المسار (أو أضفها إلى .gitignore) أولًا.`]
  ];
  const serverAr = (text) => {
    if (typeof text !== 'string' || !text) return null;
    for (const [re, ar] of SERVER_AR) { const m = re.exec(text); if (m) return ar(m); }
    return null;
  };
  const arOf = (item, key = 'text') => (lang === 'ar' ? serverAr(item?.[key]) ?? item?.[`${key}Ar`] ?? null : null);
  const tr = (item, key = 'text') => arOf(item, key) ?? item?.[key] ?? '';
  const trDir = (item, key = 'text') => (lang === 'ar' && !arOf(item, key) ? ' dir="ltr"' : '');
  // Escaped HTML of a message; in an Arabic sentence, each run of Latin text (a path, a command,
  // a branch) is isolated left-to-right, so it is never reordered by the Arabic around it.
  const trHtml = (item, key = 'text') => {
    const html = esc(tr(item, key));
    return arOf(item, key) ? html.replace(/[A-Za-z0-9_\/.\-"'@:=(),%+&;#~*[\]{}<>!?]+(?:\s+[A-Za-z0-9_\/.\-"'@:=(),%+&;#~*[\]{}<>!?]+)*/g, (run) => `<bdi dir="ltr">${run}</bdi>`) : html;
  };
  const retryable = (e) => !e.status || e.status === 503;
  const fileQueues = new WeakMap();
  function attachmentFields() {
    return `<section class="request-files"><label class="fld"><span>${A('مرفقات (اختياري)', 'Attachments (optional)')}</span><input type="file" data-request-files multiple accept="${ACCEPT}"></label><p class="tiny muted">${A('اختر ملفات أو الصق صورة بـ Ctrl+V داخل الطلب · حتى 50 MB للملف.', 'Choose files or paste a screenshot with Ctrl+V inside the request · up to 50 MB each.')}</p><ul class="pending-files" data-pending-files></ul><p class="tiny" data-file-note role="status" aria-live="polite"></p></section>`;
  }
  function renderPendingFiles(form) {
    const state = fileQueues.get(form);
    form.querySelector('[data-pending-files]').innerHTML = state.entries.map((entry, i) => `<li>${entry.url ? `<img src="${esc(entry.url)}" alt="" width="56" height="44">` : '<span aria-hidden="true">📎</span>'}<span class="grow"><b dir="auto">${esc(entry.file.name)}</b><small class="muted">${size(entry.file.size)}${entry.uploaded ? ` · ✓ ${A('أُرفق', 'Attached')}` : ''}</small>${entry.error ? `<small class="file-error">${esc(entry.error)}</small>` : ''}</span>${entry.uploaded ? '' : `<button type="button" class="ibtn" data-remove-file="${i}" aria-label="${esc(A(`احذف ${entry.file.name}`, `Remove ${entry.file.name}`))}" ${form.dataset.busy ? 'disabled' : ''}>✕</button>`}</li>`).join('');
  }
  function addRequestFiles(form, files, pasted = false) {
    const state = fileQueues.get(form);
    if (!state || form.dataset.busy) return;
    const problems = [];
    for (let file of files) {
      if (pasted) {
        const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }[file.type];
        if (!ext) { problems.push(A('نوع الصورة غير مدعوم. اختر PNG أو JPG أو GIF أو WebP.', 'Use a PNG, JPG, GIF or WebP image.')); continue; }
        file = new File([file], `screenshot-${Date.now()}-${++state.sequence}.${ext}`, { type: file.type });
      }
      const ext = '.' + file.name.split('.').pop().toLowerCase();
      const code = !ACCEPT.split(',').includes(ext) ? 'UNSUPPORTED_FILE' : !file.size ? 'EMPTY_FILE' : file.size > 50 * 1024 * 1024 ? 'TOO_LARGE' : null;
      if (code) { problems.push(why({ status: 422, code }, file)); continue; }
      state.entries.push({ file, url: /^image\/(png|jpeg|gif|webp)$/.test(file.type) ? URL.createObjectURL(file) : null, uploaded: false, error: null });
    }
    renderPendingFiles(form);
    form.querySelector('[data-file-note]').textContent = problems.join(' ') || A(`${state.entries.length} مرفق جاهز.`, `${state.entries.length} attachment(s) ready.`);
  }
  function initRequestFiles(form) {
    fileQueues.set(form, { entries: [], sequence: 0, requestId: newRequestId() });
    form.addEventListener('paste', (event) => {
      if (form.dataset.busy) return;
      const files = [...(event.clipboardData?.items ?? [])].filter((item) => item.kind === 'file').map((item) => item.getAsFile()).filter(Boolean);
      if (!files.length) files.push(...(event.clipboardData?.files ?? []));
      if (!files.length) return; // ordinary text paste remains native
      event.preventDefault(); addRequestFiles(form, files, true);
    });
    form.querySelector('[data-request-files]').addEventListener('change', (event) => {
      addRequestFiles(form, [...event.target.files]); event.target.value = '';
    });
    form.addEventListener('click', (event) => {
      const button = event.target.closest('[data-remove-file]');
      if (!button || form.dataset.busy) return;
      const state = fileQueues.get(form), index = Number(button.dataset.removeFile);
      const entry = state.entries[index];
      if (!entry || entry.uploaded) return;
      if (entry.url) URL.revokeObjectURL(entry.url);
      state.entries.splice(index, 1); renderPendingFiles(form);
      form.querySelector('[data-file-note]').textContent = A('أُزيل المرفق من الطلب.', 'Attachment removed from the request.');
      form.querySelector('[data-request-files]').focus();
    });
    const dialog = form.closest('dialog');
    dialog.addEventListener('cancel', (event) => { if (form.dataset.busy) event.preventDefault(); });
    dialog.addEventListener('close', () => { for (const entry of fileQueues.get(form)?.entries ?? []) if (entry.url) URL.revokeObjectURL(entry.url); fileQueues.delete(form); });
  }
  function requestBusy(form, busy) {
    if (busy) {
      form.dataset.busy = 'true';
      form._enabledControls = [...form.querySelectorAll('input,textarea,select,button')].filter((el) => !el.disabled);
      for (const el of form._enabledControls) el.disabled = true;
    } else {
      delete form.dataset.busy;
      for (const el of form._enabledControls ?? []) el.disabled = false;
      delete form._enabledControls;
    }
  }
  async function uploadRevisionFiles(form, projectId, id) {
    const state = fileQueues.get(form);
    for (const entry of state.entries.filter((entry) => !entry.uploaded)) {
      entry.error = null;
      try {
        await post(`/api/p/${projectId}/work/${encodeURIComponent(id)}/revision-sources`, entry.file, { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(entry.file.name), 'X-Request-Id': state.requestId });
        entry.uploaded = true;
      } catch (error) { entry.error = why(error, entry.file); }
    }
    renderPendingFiles(form);
    return state.entries.every((entry) => entry.uploaded);
  }

  function openCreate(prefill = null) {
    if (readOnly) return;
    const blocked = createBlockedReason();
    if (blocked) { toast(esc(blocked)); return; }
    cw = { requestId: newRequestId(), pid, created: null, files: [], failed: [], attached: [] };
    document.querySelector('dialog.create')?.remove();
    const d = document.createElement('dialog');
    d.className = 'create';
    d.setAttribute('aria-labelledby', 'cw-h');
    d.innerHTML = createForm();
    document.body.appendChild(d);
    initRequestFiles(d.querySelector('form'));
    d.addEventListener('close', () => { d.remove(); });
    d.showModal();
    // PF-0153: a suggestion or the developer's first request only fills the form. The developer
    // reads it, changes it and presses Create themselves; nothing is created by opening it.
    if (typeof prefill === 'string' && prefill.trim()) { const box = d.querySelector('textarea[name="request"]'); if (box) { box.value = prefill.trim().slice(0, 20000); box.dispatchEvent(new Event('input', { bubbles: true })); } }
    d.querySelector('textarea').focus();
    if (projectOverview?.pid !== pid) loadProjectOverview().then(() => { const h = d.querySelector('[data-shared-hint]'); if (h && d.isConnected && cw.pid === pid) h.innerHTML = sharedHint(); });
  }
  function createForm() {
    const pick = projects.length > 1 ? `<label class="fld"><span>${A('المشروع', 'Project')}</span><select name="project">${projects.map((p) => `<option value="${p.id}" ${p.id === pid ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : '';
    return `<form data-create-form novalidate><div class="row"><h2 id="cw-h" class="grow">＋ ${A('مهمة جديدة', 'Create work')}</h2><button type="button" class="ibtn" data-cw-cancel aria-label="${A('إغلاق', 'Close')}">✕</button></div>
      ${pick}
      <div data-shared-hint>${sharedHint()}</div>
      <label class="fld"><span>${A('ماذا تحتاج؟', 'What do you need?')}</span><textarea name="request" rows="5" maxlength="20000" required placeholder="${A('مثلًا: يستطيع العملاء تصدير طلباتهم CSV من صفحة الطلبات…', 'For example: customers can export their orders to CSV from the orders page…')}"></textarea></label>
      <fieldset class="seg"><legend>${A('نوع العمل', 'What kind of work?')}</legend>${KINDS.map(([v, l], i) => `<label><input type="radio" name="type" value="${v}" ${i === 0 ? 'checked' : ''}><span>${L(l)}</span></label>`).join('')}</fieldset>
      <fieldset class="seg" data-size hidden><legend>${A('الحجم', 'Size')}</legend>${SIZES.map(([v, l, tech]) => `<label><input type="radio" name="scope" value="${v}"><span>${L(l)} <i class="ltr">${tech}</i></span></label>`).join('')}</fieldset>
      ${attachmentFields()}
      <p class="tiny muted">${A('يسجّل YallaFlow المهمة فقط، ولا يبدأ أي وكيل العمل تلقائيًا. بعد ذلك تابع من Claude Code أو Codex.', 'YallaFlow records the work item; no agent starts on its own. Then continue in Claude Code or Codex.')}</p>
      <div class="formerr" role="alert" aria-live="assertive"></div>
      <div class="row end"><button type="button" class="btn ghost" data-cw-cancel>${A('إلغاء', 'Cancel')}</button><button type="submit" class="btn go" data-cw-submit>${A('إنشاء', 'Create')}</button></div></form>`;
  }
  // What YallaFlow could do with an attached file, from its stored source record.
  const AVAIL = {
    'native-text': ['done', { ar: 'نص مقروء', en: 'text readable' }],
    extracted: ['done', { ar: 'استُخرج النص', en: 'text extracted' }],
    'original-only': ['wait', { ar: 'الأصل محفوظ، دون نص', en: 'original kept, no text' }]
  };
  const availChip = (value, note) => (AVAIL[value] ? `<span class="chip ${AVAIL[value][0]}" ${note ? `title="${esc(note)}"` : ''}>${AVAIL[value][0] === 'done' ? '<i></i>' : '⚠ '}${L(AVAIL[value][1])}</span>` : '');
  function partialView(d) {
    const it = cw.created;
    const problem = cw.failed.length || cw.classifyError;
    d.innerHTML = `<div class="row"><h2 id="cw-h" class="grow">${problem ? A('أُنشئت، لكن بعض الأشياء تحتاج انتباهك', 'Created — some things need your attention') : A('أُنشئت', 'Created')}</h2></div>
      <p class="okline">✓ <b class="ltr">${esc(it.id)}</b> ${A('سُجّلت في YallaFlow.', 'is recorded in YallaFlow.')}</p>
      <p class="small muted">${it.keptActive ? A(`لن تصبح المهمة النشطة؛ ${esc(it.keptActive)} ما زالت النشطة في هذه النسخة.`, `It is not the active work item; ${esc(it.keptActive)} stays active in this checkout.`) : A('لن تصبح المهمة النشطة. يستطيع الوكيل العمل عليها برقمها أو تفعيلها.', 'It is not made the active work item. Your agent can work on it by its ID or activate it.')}</p>
      ${cw.classifyError ? `<p class="small">⚠ ${A('رُفض التصنيف، ويستطيع الوكيل تصنيفها:', 'The classification was refused; your agent can classify it:')} <span class="muted">${esc(cw.classifyError)}</span></p>` : ''}
      <ul class="aclist">${cw.attached.map((f) => `<li><span class="ltr tag">${esc(f.file.name)}</span><span class="grow small">${f.duplicate ? A('كان مرفقًا من قبل', 'was already attached') : A('أُرفق', 'attached')} <span class="ltr muted">${esc(f.source ?? '')}</span>${f.availabilityNote ? `<br><span class="tiny muted">${esc(f.availabilityNote)}</span>` : ''}</span>${availChip(f.contentAvailability, f.availabilityNote)}</li>`).join('')}${cw.failed.map((f) => `<li><span class="ltr tag">${esc(f.file.name)}</span><span class="grow small">${esc(f.message)}</span><span class="chip fail"><i></i>${A('لم يُرفق', 'not attached')}</span></li>`).join('')}</ul>
      <div class="formerr" role="alert"></div>
      <div class="row end">${cw.failed.some((f) => f.retry) ? `<button type="button" class="btn ghost" data-cw-retry>${A('جرّب الملفات مرة أخرى', 'Try the files again')}</button>` : ''}<button type="button" class="btn ghost" data-cw-close>${A('أغلق', 'Close')}</button><button type="button" class="btn go" data-cw-open>${A('افتح المهمة', 'Open the work item')}</button></div>`;
    d.querySelector('[data-cw-open]').focus();
  }
  async function uploadAll(d, files) {
    const failed = [];
    cw.attached = cw.attached ?? [];
    for (const file of files) {
      const status = d.querySelector('.formerr');
      if (status) status.textContent = A(`جارٍ إرفاق ${file.name}…`, `Attaching ${file.name}…`);
      try {
        const result = await post(`/api/p/${cw.pid}/work/${encodeURIComponent(cw.created.id)}/sources`, file, { 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name), 'X-Request-Id': cw.requestId });
        cw.attached.push({ file, ...result });
      } catch (e) {
        failed.push({ file, message: why(e, file), retry: retryable(e) });
      }
    }
    return failed;
  }
  async function submitCreate(form) {
    if (form.dataset.busy) return;
    const d = form.closest('dialog');
    const err = form.querySelector('.formerr');
    const request = form.request.value.trim();
    const type = form.querySelector('input[name="type"]:checked')?.value || null;
    const scope = type ? form.querySelector('input[name="scope"]:checked')?.value ?? null : null;
    if (!request) { err.textContent = A('اكتب المطلوب في سطر أو سطرين.', 'Describe what you need in a line or two.'); form.request.focus(); return; }
    if (type && !scope) { err.textContent = A('اختر الحجم لهذا النوع.', 'Choose a size for this kind of work.'); form.querySelector('input[name="scope"]').focus(); return; }
    cw.pid = form.project?.value ?? pid;
    const files = fileQueues.get(form).entries.map((entry) => entry.file);
    requestBusy(form, true);
    err.textContent = A('جارٍ التسجيل…', 'Creating…');
    try {
      const result = await post(`/api/p/${cw.pid}/work`, JSON.stringify({ requestId: cw.requestId, request, type, scope }), { 'Content-Type': 'application/json' });
      cw.created = result;
      cw.classifyError = result.classifyError ?? null;
    } catch (e) {
      // Nothing was created (or a retry will return it: the same request ID is reused).
      if (e.data?.readiness) { readiness = { pid: cw.pid, data: e.data.readiness }; render(); }
      err.textContent = e.code === 'PROJECT_UNDERSTANDING_REQUIRED' ? (createBlockedReason() ?? why(e)) : why(e);
      requestBusy(form, false);
      return;
    }
    cw.failed = await uploadAll(d, files);
    requestBusy(form, false);
    // With files, always show what happened to each one; otherwise go straight to the item.
    if (files.length || cw.classifyError) return partialView(d);
    finishCreate(d);
  }
  async function finishCreate(d) {
    const it = cw.created;
    d.close();
    if (cw.pid !== pid) { pid = cw.pid; store.set('project', pid); snap = null; }
    toast(`＋ ${A(`«${esc(it.item.title)}» سُجّلت`, `"${esc(it.item.title)}" was created`)} <span class="ltr">${esc(it.id)}</span><br><span class="tiny">${it.keptActive ? A(`${esc(it.keptActive)} ما زالت المهمة النشطة.`, `${esc(it.keptActive)} stays the active work item.`) : A('لن تصبح النشطة إلا عند تفعيلها.', 'Not made active; activation stays explicit.')}</span>`);
    location.hash = `#/item/${encodeURIComponent(it.id)}`;
    await load();
    await loadForView();
    render();
  }

  // ---------- developer commands: one optional place ----------
  function devPanel(title, commands) {
    return `<details class="panel devpanel" id="dev"><summary>${A('للمطوّرين', 'For developers')} · ${esc(title)}</summary><div class="cli" dir="ltr">${commands.map(esc).join('\n')}</div><button class="btn ghost sm" data-copy="${esc(commands[0])}">${A('انسخ أول أمر', 'Copy the first command')}</button></details>`;
  }

  // ---------- render ----------
  // PF-0123: a redraw never lands under a pressed pointer (the press would be lost: its click
  // target is replaced before the button is released) and an identical page is never rebuilt.
  // Deferral lasts only while the button is physically held (a safety limit covers a release the
  // page never saw), so permission requests, failures and live agent states still appear promptly.
  const POINTER_DEFER_MS = 4000;
  let pointerDownAt = 0;
  let deferredRender = null;
  let lastHtml = null;
  const pointerPressed = () => pointerDownAt && Date.now() - pointerDownAt < POINTER_DEFER_MS;
  function flushDeferredRender() {
    if (!deferredRender) return;
    clearTimeout(deferredRender);
    deferredRender = null;
    render();
  }
  document.addEventListener('pointerdown', (e) => { if (e.button === 0 && e.target.closest?.('#app')) pointerDownAt = Date.now(); }, true);
  window.addEventListener('blur', () => { pointerDownAt = 0; setTimeout(flushDeferredRender, 0); });
  for (const type of ['pointerup', 'pointercancel', 'dragstart']) document.addEventListener(type, () => { pointerDownAt = 0; setTimeout(flushDeferredRender, 0); }, true);
  // Scrollable regions inside the page keep their position across a redraw.
  const SCROLL_KEEP = '.map, .chain, .svclog, .tablewrap, .astream, .logpre, .folders, .ev-list, .tl-scroll, .ilist, .side-scroll, .ro-wrap';
  // The identical-page skip is only safe when nothing changed the page since it was drawn: some
  // actions change it directly (a button disabled while its request runs, a streamed chat line)
  // and rely on the next redraw. Any such change marks the page dirty, so the next redraw rebuilds
  // it as before. The Flow connectors are measured decoration and do not count.
  let domDirty = true;
  const noteMutations = (records) => { if (records.some((rec) => !(rec.target.closest ? rec.target.closest('.connectors') : rec.target.parentElement?.closest('.connectors')))) domDirty = true; };
  const domWatch = new MutationObserver(noteMutations);
  // Typed values, ticks and selections are properties the observer cannot see: they mark the page
  // dirty too, so a redraw meant to reset a field (a prepared message, a refused choice) is never skipped.
  for (const type of ['input', 'change']) document.addEventListener(type, (e) => { if (e.target.closest?.('#app')) domDirty = true; }, true);
  let lastView = null; // PF-0128: entrance motion only when the page changes, never on live updates
  function render() {
    if (pointerPressed()) {
      if (!deferredRender) deferredRender = setTimeout(() => { deferredRender = null; pointerDownAt = 0; render(); }, Math.max(0, POINTER_DEFER_MS - (Date.now() - pointerDownAt)));
      return;
    }
    if (deferredRender) { clearTimeout(deferredRender); deferredRender = null; }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    // PF-0191: with no saved choice the theme follows the system (and its live changes).
    document.documentElement.dataset.theme = themeNow();
    document.documentElement.classList.toggle('side-rail', sideRail);
    document.documentElement.classList.toggle('density-compact', density === 'compact');
    const r = route();
    readOnly = viewReadOnly(r.v); // PF-0161: a monitored project reads as read-only, project by project
    if (r.v === 'map' || r.v === 'lines') store.set('wsView', r.v);
    const hadQ = document.activeElement?.matches?.('[data-q]') ? '[data-q]' : document.activeElement?.matches?.('[data-pq]') ? '[data-pq]' : document.activeElement?.matches?.('[data-ilq]') ? '[data-ilq]' : null;
    if (r.v !== 'projects') projOrder = null; // PF-0169: the card order is frozen per visit
    const hadAgent = document.activeElement?.matches?.('[data-agent-input]');
    const hadEvlog = document.activeElement?.matches?.('[data-evlog-toggle]');
    // PF-0198: a focused graph node or inspector tab keeps focus across live redraws.
    const gf = document.activeElement?.closest?.('[data-gnode][data-gpage], [data-gtab]');
    const hadG = gf ? (gf.dataset.gtab ? `[data-gtab="${CSS.escape(gf.dataset.gtab)}"]` : `[data-gnode="${CSS.escape(gf.dataset.gnode)}"][data-gpage="${gf.dataset.gpage}"]`) : null; // PF-0191 (stage 5): live redraws keep the log toggle focused
    const chatBody = document.querySelector('#chatwin .chatbody');
    const chatEnd = chatForceEnd || chatAtEnd(); const chatTop = chatBody?.scrollTop ?? 0;
    chatForceEnd = false;
    document.title = (snap?.counts?.you ? `(${snap.counts.you}) ` : '') + 'YallaFlow' + (snap?.project?.name ? ` · ${snap.project.name}` : '');
    if (!projects.length && snap && !['new', 'projects'].includes(r.v)) { location.hash = '#/projects'; return; }
    const views = { new: viewNew, overview: viewOverview, run: viewRun, settings: viewSettings, setup: viewRun, item: () => viewItem(r.id), lines: viewLines, agents: viewProjects, team: viewTeam, insights: viewInsights, verify: viewVerify, tickets: viewTickets, projects: viewProjects, map: viewMap };
    const body = !snap ? (error ? '' : pageLoader()) : (views[r.v] ?? viewMap)();
    // Forms marked data-keep survive a redraw: typed values and focus are carried over (PF-0057).
    const kept = [...document.querySelectorAll('form[data-keep]')].map((form) => ({ key: form.dataset.keep, values: [...form.elements].filter((el) => el.name && el.type !== 'file' && (el.type === 'checkbox' || el.type === 'radio' ? el.checked !== el.defaultChecked : el.value !== el.defaultValue)).map((el) => [el.name, el.type === 'checkbox' || el.type === 'radio' ? (el.type === 'radio' ? (el.checked ? el.value : null) : el.checked) : el.value, el.type]), focus: form.contains(document.activeElement) ? document.activeElement.name : null, caret: document.activeElement?.selectionStart ?? null }));
    const entering = !reduced && r.v !== lastView;
    // PF-0155: the first paint with data is an entrance too; the loading placeholder is not a view.
    lastView = snap ? r.v : null;
    announceCounts();
    const html = `<a class="skip" href="#main" data-skip>${A('انتقل إلى المحتوى', 'Skip to content')}</a>` + topbar(r) + `<main id="main" tabindex="-1">${banner()}${snap && !['projects', 'new'].includes(r.v) ? monitorBanner() : ''}${body}</main>` + (chatCtx(r) ? agentDock(chatCtx(r)) : '');
    const appEl = document.getElementById('app');
    // Nothing changed: keep the live DOM (focus, selection, open menus, hover, a click in progress).
    noteMutations(domWatch.takeRecords());
    if (html === lastHtml && appEl.childElementCount && !domDirty) return;
    lastHtml = html;
    const scrolls = [...appEl.querySelectorAll(SCROLL_KEEP)].map((el, i) => [i, el.scrollTop, el.scrollLeft]);
    const pageY = window.scrollY;
    appEl.innerHTML = html;
    // Added to the live element, not the markup, so the next live redraw is not forced by it.
    if (entering) appEl.querySelector('main')?.classList.add('enter');
    if (scrolls.length) { const now = [...appEl.querySelectorAll(SCROLL_KEEP)]; for (const [i, top, left] of scrolls) if (now[i]) { now[i].scrollTop = top; now[i].scrollLeft = left; } }
    if (window.scrollY !== pageY) window.scrollTo(window.scrollX, pageY);
    domWatch.observe(appEl, { childList: true, subtree: true, attributes: true, characterData: true });
    domWatch.takeRecords();
    domDirty = false;
    for (const k of kept) {
      const form = document.querySelector(`form[data-keep="${CSS.escape(k.key)}"]`);
      if (!form) continue;
      for (const [name, value, type] of k.values) {
        const els = [...form.elements].filter((el) => el.name === name);
        if (type === 'radio') { if (value !== null) els.forEach((el) => { el.checked = el.value === value; }); }
        else if (type === 'checkbox') els.forEach((el) => { el.checked = value; });
        else els.forEach((el) => { el.value = value; });
      }
      if (k.focus) { const el = form.elements.namedItem(k.focus); if (el?.focus) { el.focus(); if (k.caret !== null && el.setSelectionRange) try { el.setSelectionRange(k.caret, k.caret); } catch { /* not a text field */ } } }
    }
    requestAnimationFrame(() => { placeConnectors(); placeGraphLinks(); });
    if (hadQ) { const q = document.querySelector(hadQ); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
    if (hadEvlog) document.querySelector('[data-evlog-toggle]')?.focus();
    if (hadG) document.querySelector(hadG)?.focus();
    const qd = document.querySelector('.drawer[data-quick] .bd');
    if (qd) { const qi = items().find((x) => x.id === qd.parentElement.dataset.quick); if (qi && !qd.contains(document.activeElement)) qd.innerHTML = itemQuick(qi); }
    if (hadAgent) { const box = document.querySelector('[data-agent-input]'); if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); } }
    if (chatEnd) toChatEnd(); else { const body = document.querySelector('#chatwin .chatbody'); if (body) body.scrollTop = chatTop; }
  }

  // Pipes between consecutive stations, measured from the layout (RTL and LTR).
  function placeConnectors() {
    for (const host of document.querySelectorAll('.map, .chain')) {
      const box = host.querySelector('.connectors');
      if (!box) continue;
      const nodes = [...host.querySelectorAll(':scope > .station, :scope > .node')];
      const hb = host.getBoundingClientRect();
      const rtl = document.documentElement.dir === 'rtl';
      let html = '';
      for (let k = 0; k < nodes.length - 1; k++) {
        const a = nodes[k].getBoundingClientRect(), b = nodes[k + 1].getBoundingClientRect();
        const x1 = rtl ? b.right : a.right, x2 = rtl ? a.left : b.left;
        if (x2 - x1 < 6 || a.top - hb.top > 200 || b.top - hb.top > 200) continue;
        const st = +nodes[k + 1].dataset.st;
        const passed = nodes[k].classList.contains('done') || (nodes[k].classList.contains('start') && !nodes[k].classList.contains('active'));
        const live = passed && !nodes[k + 1].classList.contains('done') && !nodes[k + 1].classList.contains('todo');
        html += `<div class="pipe2 ${host.classList.contains('chain') ? (passed ? 'passed' : '') + (live ? ' live' : '') : 'flowing'}" style="left:${x1 - hb.left}px;width:${x2 - x1}px;top:${host.classList.contains('chain') ? 118 : 150}px;--hue:${stHue(st)}"><span></span></div>`;
      }
      box.innerHTML = html;
    }
  }
  addEventListener('resize', () => requestAnimationFrame(() => { placeConnectors(); placeGraphLinks(); }));
  // PF-0198: selecting a graph node opens it in the inspector (again to close); inspector tabs
  // follow the tabs pattern; ↑/↓ move between the nodes of one column.
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-run-view]'); if (!b) return; runView = b.dataset.runView === 'list' ? 'list' : 'canvas'; store.set('runView', runView); render(); document.querySelector(`[data-run-view="${runView}"]`)?.focus(); });
  document.addEventListener('click', (e) => {
    const c = e.target.closest?.('[data-ws-close]');
    if (c) { if (c.dataset.wsClose === 'next') store.set('wsNextHidden', c.dataset.wsKey); else store.set('wsSumHidden', true); render(); document.querySelector('#h-ow')?.focus?.(); return; }
    if (e.target.closest?.('[data-ws-restore]')) { store.set('wsSumHidden', false); render(); document.querySelector('.wssum .ws-x')?.focus(); }
  });
  let drawerOpener = null;
  function openQuick(id, opener) {
    const it = items().find((x) => x.id === id);
    if (!it) return;
    const el = drawer(itemQuick(it));
    el.setAttribute('aria-label', A(`نظرة سريعة على ${id}`, `Quick look at ${id}`));
    el.dataset.quick = id; // refreshed on every redraw while open
    drawerOpener = opener ?? null;
  }
  document.addEventListener('click', (e) => {
    const pb = e.target.closest?.('.map .pchip a.pbody');
    if (pb && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); openQuick(pb.closest('[data-w]').dataset.w, pb); return; }
    if (e.target.closest?.('.drawer .iq a[href^="#/item/"], .drawer .iq [data-chat-item]')) closeDrawer();
    const n = e.target.closest?.('[data-gnode][data-gpage]');
    if (n) { const pg = n.dataset.gpage; gsel[pg] = gsel[pg] === n.dataset.gnode ? null : n.dataset.gnode; render(); document.querySelector(`[data-gnode="${CSS.escape(n.dataset.gnode)}"][data-gpage="${pg}"]`)?.focus(); if (gsel[pg] && matchMedia('(max-width: 900px)').matches) document.querySelector('.ginsp')?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' }); return; }
    const t = e.target.closest?.('[data-gtab]');
    if (t) { const [pg, k] = t.dataset.gtab.split(':'); gtab[pg] = k; render(); document.querySelector(`[data-gtab="${pg}:${k}"]`)?.focus(); }
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target.closest?.('[data-gtab]');
    if (t && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      const tabs = [...t.parentElement.querySelectorAll('[data-gtab]')];
      const at = tabs.indexOf(t);
      const fwd = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight';
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (at + (e.key === fwd ? 1 : -1) + tabs.length) % tabs.length;
      e.preventDefault(); tabs[next].click(); return;
    }
    const n = e.target.closest?.('[data-gnode][data-gpage]');
    if (n && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
      const nodes = [...(n.closest('.gcol, .gzone') ?? n.parentElement).querySelectorAll('[data-gnode][data-gpage]')];
      const next = nodes[nodes.indexOf(n) + (e.key === 'ArrowDown' ? 1 : -1)];
      if (next) { e.preventDefault(); next.focus(); }
    }
  });
  // PF-0112: the queue sheet's confirmation tick and submit.
  document.addEventListener('change', (e) => { if (e.target.matches('[data-machine-ack]')) { machineUi.ack = e.target.checked; const b = document.querySelector('[data-machine="codex/install"]'); if (b) b.disabled = !machineUi.ack || Boolean(machineUi.busy); } });
  document.addEventListener('change', (e) => {
    if (e.target.matches?.('[data-approval-wait]')) {
      setupPost('agents/approval-wait', { minutes: Number(e.target.value) }).then(() => toast(A('حُفظ. يُطبَّق على الطلبات القادمة.', 'Saved. It applies to new requests.'))).catch((err) => toast(esc(why(err))));
      return;
    }
    if (e.target.matches?.('[data-queue-confirm]')) { const b = document.querySelector('[data-queue-start]'); if (b) b.disabled = !e.target.checked; }
    if (e.target.matches?.('[data-queue-form] [name="provider"]')) { const b = document.querySelector('[data-queue-start]'); if (b) b.textContent = queueStartLabel(e.target.value); }
    if (e.target.matches?.('[data-parallel-confirm]')) { const b = document.querySelector('[data-parallel-start]'); if (b) b.disabled = !e.target.checked || b.hasAttribute('data-blocked'); }
    if (e.target.matches?.('[data-shared-confirm]')) { const b = e.target.closest('[data-shared-panel]')?.querySelector('[data-shared-enable]'); if (b) b.disabled = !e.target.checked; }
    if (e.target.matches?.('[data-cleanup-confirm]')) { const b = document.querySelector('[data-cleanup-start]'); if (b) b.disabled = !e.target.checked; }
    if (e.target.matches?.('[data-review-confirm]')) { const b = document.querySelector('[data-review-start]'); if (b) b.disabled = !e.target.checked || !reviewState?.ok; }
    if (e.target.matches?.('[data-review-file],[data-review-check]') && reviewState) {
      // A changed tick changes what would be committed or run: the review (and its plan hash) is prepared again.
      const files = [...document.querySelectorAll('[data-review-file]')];
      const exclude = files.filter((box) => !box.checked && !box.dataset.secret).map((box) => box.dataset.reviewFile);
      const include = files.filter((box) => box.checked && box.dataset.secret).map((box) => box.dataset.reviewFile);
      const checks = [...document.querySelectorAll('[data-review-check]')].filter((box) => box.checked).map((box) => box.dataset.reviewCheck);
      openReview(reviewState.home, reviewState.laneId, { exclude, include, checks });
    }
  });
  document.addEventListener('submit', (e) => {
    if (e.target.matches?.('[data-queue-form]')) { e.preventDefault(); startQueue(e.target); }
    if (e.target.matches?.('[data-parallel-form]')) { e.preventDefault(); startParallelRun(e.target); }
    if (e.target.matches?.('[data-cleanup-form]')) { e.preventDefault(); runCleanup(e.target); }
    if (e.target.matches?.('[data-review-form]')) { e.preventDefault(); approveMerge(); }
  });

  // ---------- live: re-read on change, animate what moved ----------
  async function refresh() {
    const before = new Map([...document.querySelectorAll('.pchip')].map((c) => [c.dataset.w, c.getBoundingClientRect()]));
    const previous = await load();
    alertNew(previous);
    // PF-0153: the cached project overview is read again while the understanding is not
    // established there yet, so an approval (here, in a terminal or by the agent) shows the
    // brief and the first tasks without a reload.
    if (projectOverview?.pid === pid && projectOverview.data && projectOverview.data.understanding?.state !== 'PROJECT_UNDERSTANDING_ESTABLISHED' && projectOverview.data.project?.kind !== 'greenfield') await loadProjectOverview();
    await loadForView();
    const moves = previous ? diff(previous, snap) : [];
    const flights = moves.filter((m) => m.kind !== 'new');
    if (flights.length && !reduced && route().v === 'map') await Promise.all(flights.slice(0, 3).map(fly));
    render();
    for (const c of document.querySelectorAll('.pchip')) {
      const a = before.get(c.dataset.w);
      if (!a) { if (moves.some((m) => m.id === c.dataset.w && m.kind === 'new')) c.classList.add('arrive'); continue; }
      const b = c.getBoundingClientRect();
      const dx = a.left - b.left, dy = a.top - b.top;
      if ((dx || dy) && !reduced) c.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
    }
    for (const m of moves) {
      const target = document.querySelector(`.station[data-st="${m.to}"], .node[data-st="${m.to}"]`);
      if (target && m.kind !== 'new') target.classList.add(m.kind === 'back' ? 'receive-back' : 'receive');
    }
    const first = moves[0];
    if (first) {
      const it = byId(first.id);
      // PF-0131: the work ID as a link (the title in its tooltip), so the toast stays one short line.
      const title = it ? it.title : first.id;
      const ref = `<a class="toast-id ltr" href="#/item/${encodeURIComponent(first.id)}" title="${esc(title)}" aria-label="${esc(`${first.id} — ${title}`)}">${esc(first.id)}</a>`;
      toast(first.kind === 'new'
        ? `＋ ${A(`${ref} دخل من «جديد»`, `${ref} entered through New`)}`
        : first.kind === 'back'
          ? `↩ ${A(`${ref} عاد من «${stName(first.from)}» إلى «${stName(first.to)}»`, `${ref} went back from ${stName(first.from)} to ${stName(first.to)}`)}`
          : `✓ ${A(`${ref} سُلِّم من «${stName(first.from)}» إلى «${stName(first.to)}»`, `${ref} handed from ${stName(first.from)} to ${stName(first.to)}`)}`);
    }
    if (moves.some((m) => m.to === 5 && m.kind === 'forward')) celebrate();
  }

  // PF-0132: every project page reads the project overview once (the header's team indicator
  // needs its Git position); Overview and Settings re-read it on each refresh.
  let runtimeReadAt = 0;
  const PROJECT_VIEWS = ['map', 'lines', 'item', 'overview', 'run', 'settings', 'team', 'insights', 'projects', 'verify', 'tickets'];
  async function loadForView() {
    const v = route().v;
    if (!pid && !['new', 'projects'].includes(v)) return;
    if (pid && (['map', 'lines', ...PROJECT_TABS].includes(v) || readiness?.pid !== pid)) await loadReadiness();
    if (!readOnly && (v === 'settings' || !machineInfo)) await loadMachine();
    // Project pages load the agent state only while the chat is open (PF-0067).
    if (v === 'team' && !agentInfo) await loadAgentInfo(); // PF-0198: the map's "On this machine" column
    if (v === 'item' || ((chatOpen || ['map', 'lines', 'team'].includes(v)) && PROJECT_CHAT_VIEWS.includes(v))) { if (agentsOn) await loadAgent(); else await loadAgentInfo(); }
    // Projects shows every agent and the Needs-you inbox; Worktrees shows this project's queues.
    if (agentsOn && (['projects', 'team'].includes(v) || !execView)) await loadExecution();
    if (pid && PROJECT_VIEWS.includes(v) && (['overview', 'settings'].includes(v) || projectOverview?.pid !== pid)) await loadProjectOverview();
    if (v === 'team') await loadTeam();
    else if (v === 'projects') await loadOverview();
    else if (pid && v === 'overview') { const greenfield = projectOverview?.data?.project?.kind === 'greenfield'; if (greenfield || runtime?.pid !== pid) await loadRuntime(); if (greenfield && !agentsOn) await loadAgentInfo(); }
    else if (pid && v === 'run') { await Promise.all([loadRuntime(), loadPlan()]); await loadBulkReviews(); }
    else if (pid && v === 'settings') await Promise.all([loadRuntime(), loadSetup(), loadPlan()]);
    else if (v === 'new') await loadWizard();
    else if (pid && v === 'verify') await loadVerifyRuns();
    else if (pid && v === 'tickets') await loadTickets();
    // PF-0191: Needs you on Home and the Workspace lists runtime commands awaiting approval.
    if (pid && ['map', 'projects'].includes(v) && (runtime?.pid !== pid || Date.now() - runtimeReadAt > 60000)) { await loadRuntime(); runtimeReadAt = Date.now(); }
    syncRuntimePolling();
  }

  function diff(prev, next) {
    const old = new Map(prev.items.map((it) => [it.id, it]));
    const moves = [];
    for (const it of next.items) {
      const was = old.get(it.id);
      if (!was) { moves.push({ id: it.id, kind: 'new', from: -1, to: curIndex(it) }); continue; }
      const a = curIndex(was), b = curIndex(it);
      if (b > a) moves.push({ id: it.id, kind: 'forward', from: a, to: b });
      else if (b < a) moves.push({ id: it.id, kind: 'back', from: a, to: b });
    }
    return moves;
  }

  function fly(move) {
    return new Promise((resolve) => {
      const from = document.querySelector(`.station[data-st="${move.from}"]`);
      const to = document.querySelector(`.station[data-st="${move.to}"]`);
      if (!from || !to) return resolve();
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
      const back = move.kind === 'back';
      const bt = document.createElement('div');
      bt.className = 'baton' + (back ? ' back' : '');
      bt.style.setProperty('--hue', back ? 'var(--clay)' : stHue(move.to));
      const lb = document.createElement('div');
      lb.className = 'baton-label' + (back ? ' back' : '');
      lb.textContent = (back ? '↩ ' : '') + (byId(move.id)?.title ?? move.id).slice(0, 44);
      document.body.append(bt, lb);
      const ax = a.left + a.width / 2, ay = a.top + 150, bx = b.left + b.width / 2, by = b.top + 150;
      const mid = back ? Math.max(ay, by) + 90 : Math.min(ay, by) - 70;
      const kf = [{ left: ax + 'px', top: ay + 'px', transform: 'scale(.6)' }, { left: (ax + bx) / 2 + 'px', top: mid + 'px', transform: 'scale(1.2)' }, { left: bx + 'px', top: by + 'px', transform: 'scale(.8)' }];
      bt.animate(kf, { duration: 1100, easing: 'cubic-bezier(.3,.7,.3,1)' });
      lb.animate(kf, { duration: 1100, easing: 'cubic-bezier(.3,.7,.3,1)' });
      setTimeout(() => { bt.remove(); lb.remove(); resolve(); }, 1080);
    });
  }

  // A streamed /api/events (fetch, so the token travels in a header). Reconnects.
  let listening = false;
  async function listen() {
    if (listening) return;
    listening = true;
    for (;;) {
      try {
        const response = await fetch('/api/events', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        // A wrong or expired token (the console was restarted): stop retrying and ask for
        // the new link; opening it restarts the stream (see the hashchange handler).
        if (response.status === 401) { error = Object.assign(new Error('unauthorized'), { status: 401 }); listening = false; render(); return; }
        if (!response.ok || !response.body) throw new Error(String(response.status));
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let cut;
          while ((cut = buffer.indexOf('\n\n')) >= 0) {
            const chunk = buffer.slice(0, cut);
            buffer = buffer.slice(cut + 2);
            const line = chunk.split('\n').find((l) => l.startsWith('data: '));
            if (!line) continue;
            const event = JSON.parse(line.slice(6));
            logEvent(event); // PF-0191 (stage 5): the Agents page's event log (in memory, bounded)
            if (event.type === 'change' && event.project === pid) await refresh();
            else if (event.type === 'agent') { onAgentEvent(event.project, event.event); if (['permission.requested', 'permission.resolved', 'session.started', 'session.ended', 'session.stopped', 'turn.started', 'turn.ended', 'session.connected', 'session.disconnected'].includes(event.event?.type)) scheduleExecution(); }
            else if (event.type === 'execution') scheduleExecution();
            // 1.4.0 (PF-0057): a project was added, or agents were enabled, in this console.
            else if (event.type === 'projects') { await reloadProjects().catch(() => {}); await leaveRemovedProject().catch(() => {}); if (route().v === 'projects') await loadOverview(); render(); }
            else if (event.type === 'agents') { agentsOn = true; agentsCanEnable = false; render(); }
          }
        }
      } catch { /* retry below */ }
      if (error) render();
      await new Promise((resolve) => setTimeout(resolve, 3000));
      await refresh();
    }
  }

  // ---------- events ----------
  // PF-0191 (stage 7): Tab and Shift+Tab stay inside an open modal dialog (the browser would let
  // focus leave the page); the dialog returns focus to its opener when it closes.
  const isModal = (d) => { try { return d.matches(':modal'); } catch { return true; } };
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const dlg = [...document.querySelectorAll('dialog[open]')].filter(isModal).pop();
    if (!dlg) return;
    const els = [...dlg.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    if (!els.length) return;
    const first = els[0], last = els[els.length - 1], at = document.activeElement;
    if (e.shiftKey && (at === first || !dlg.contains(at))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (at === last || !dlg.contains(at))) { e.preventDefault(); first.focus(); }
  });

  window.addEventListener('hashchange', async () => {
    // A new console link opened in this tab: adopt its token and start over.
    const fresh = /^#token=([0-9a-f]+)/.exec(location.hash);
    if (fresh) {
      token = fresh[1];
      try { sessionStorage.setItem('yfc.token', token); } catch { /* unavailable */ }
      history.replaceState(null, '', location.pathname + '#/map');
      projects = []; snap = null; detail = null; error = null;
      render(); await loadPrefs(); await load(); await buildDigest(); render(); listen();
      return;
    }
    normalizeRoute();
    closeDrawer(); bellOpen = false; sheetOpen = false; dtab = null; const v = route().v; if (v === 'item') { detail = null; render(); await load(); await loadForView(); } else if (['team', 'projects', 'overview', 'run', 'settings', 'map', 'lines', 'new', 'insights', 'verify', 'tickets'].includes(v)) { render(); await loadForView(); } else syncRuntimePolling(); render(); scrollTo(0, 0); landOnSection(); });
  document.addEventListener('submit', (e) => {
    const step = e.target.closest('[data-wiz-step]');
    if (step) { e.preventDefault(); wizardNext(step); return; }
    const create = e.target.closest('[data-wiz-create]');
    if (create) { e.preventDefault(); wizardCreate(create); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.matches?.('[data-plan-pick]')) { if (e.target.checked) planPick.add(e.target.dataset.planPick); else planPick.delete(e.target.dataset.planPick); const btn = document.querySelector('[data-plan-save]'); if (btn) { btn.disabled = !planPick.size || Boolean(setupBusy); btn.textContent = A(`احفظ المختار (${planPick.size})`, `Save selected (${planPick.size})`); } const use = document.querySelector('[data-plan-use]'); if (use) { use.disabled = !planPick.size || Boolean(setupBusy); use.textContent = A(`استخدم الخدمات المحددة (${planPick.size})`, `Use the selected services (${planPick.size})`); } return; }
    if (e.target.matches?.('input[name="wiz-stack"], input[name="wiz-env"], input[name="wiz-agent"]') && wiz.form) {
      const f = wiz.form;
      if (e.target.name === 'wiz-stack') { if (e.target.value === 'custom') { f.stack = 'empty'; f.customStack = f.customStack?.trim() ? f.customStack : ' '; } else { f.stack = e.target.value; f.customStack = ''; } }
      else if (e.target.name === 'wiz-env') f.environment = e.target.value;
      else f.agent = e.target.value;
      // Every card of the same choice, across its groups (PF-0087 fix: groups are separate fieldsets).
      for (const radio of e.target.closest('form').querySelectorAll(`input[name="${e.target.name}"]`)) radio.closest('.stackcard')?.classList.toggle('on', radio.checked);
    }
    if (e.target.matches?.('[data-wiz-files]')) { const form = e.target.closest('form'); if (form) readStep(form); addWizardFiles([...e.target.files]); }
    if (e.target.matches?.('[data-wiz-refiles]')) { (async () => { for (const file of e.target.files) { const sha256 = await hashFile(file); if (!wiz.files.some((x) => x.sha256 === sha256)) wiz.files.push({ file, name: file.name, size: file.size, sha256 }); } await uploadPlanned(); render(); })(); }
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-wiz-prev]')) { const form = e.target.closest('form'); if (form?.dataset.wizStep) readStep(form); if (wiz.step === 4) wiz.plan = null; wiz.step = Math.max(1, (typeof wiz.step === 'number' ? wiz.step : 4) - 1); wiz.error = null; render(); return; }
    if (e.target.closest('[data-wiz-retry]')) { wizardCreate(null); return; }
    if (e.target.closest('[data-wiz-reset]')) { resetWizard(); render(); return; }
    if (e.target.closest('[data-wiz-recheck]')) { wiz.step = 3; wiz.error = null; wizardPlanNow(); return; }
    if (e.target.closest('[data-wiz-nogit]')) { wizForm().git = false; wiz.step = 3; wiz.error = null; wizardPlanNow(); return; }
    if (e.target.closest('[data-wiz-empty]')) { const f = wizForm(); f.customStack = stackOf(f.stack)?.label ?? f.stack; f.stack = 'empty'; f.install = false; wiz.step = 3; wiz.error = null; wizardPlanNow(); return; }
    if (e.target.closest('[data-wiz-register]')) { wizardRegister(); return; }
    if (e.target.closest('[data-wiz-reattach]')) { uploadPlanned().then(render); return; }
    const unfile = e.target.closest('[data-wiz-unfile]');
    if (unfile) { const form = unfile.closest('form'); if (form) readStep(form); wiz.files.splice(Number(unfile.dataset.wizUnfile), 1); render(); return; }
    const fo = e.target.closest('[data-folder-open]');
    if (fo) { fo.closest('[data-popmenu]')?.removeAttribute('open'); const form = fo.closest('form'); if (form?.dataset.wizStep) readStep(form); openFolder(fo.dataset.folderOpen); return; }
    const fpk = e.target.closest('[data-folder-pick]');
    if (fpk && folder) { pickFolder(fpk.dataset.folderPick); return; }
    const fep = e.target.closest('[data-folder-editpath]');
    if (fep && folder) { folder.editPath = fep.dataset.folderEditpath === 'on'; folder.error = null; renderFolder(); const input = document.getElementById('fpick-path'); if (input) { input.focus(); input.select(); } return; }
    const fg = e.target.closest('[data-folder-go]');
    if (fg && folder) { openFolder(folder.mode, fg.dataset.folderGo); return; }
    const intentGo = e.target.closest('[data-intent-go]');
    if (intentGo) { chooseIntent(intentGo.dataset.intentGo); return; }
    if (e.target.closest('[data-welcome-setup]')) { welcomeSetup = true; render(); return; }
    if (e.target.closest('[data-folder-choose]')) { chooseFolder(); return; }
    if (e.target.closest('[data-folder-monitor]')) { chooseFolder('monitor'); return; }
    const modeSwitch = e.target.closest('[data-mode-switch]');
    if (modeSwitch) { modeAsk = modeSwitch.dataset.modeSwitch || null; modeError = null; render(); return; }
    const modeGo = e.target.closest('[data-mode-confirm]');
    if (modeGo) { switchMode(modeGo.dataset.modeConfirm); return; }
    if (e.target.closest('[data-folder-preview]')) { previewFolder(); return; }
    if (e.target.closest('[data-folder-connect]')) { connectFolder(); return; }
    if (e.target.closest('[data-folder-back]') && folder) { folder.preview = null; folder.previewError = null; renderFolder(); return; }
    if (e.target.closest('[data-folder-new]') && folder) { folder.creating = true; folder.error = null; renderFolder(); document.querySelector('#folderdlg [data-folder-newform] input')?.focus(); return; }
    if (e.target.closest('[data-folder-newcancel]') && folder) { folder.creating = false; renderFolder(); return; }
    const wo = e.target.closest('[data-wiz-open]');
    if (wo) { const id = wo.dataset.wizOpen; resetWizard(); switchProject(id, 'overview'); return; }
    if (e.target.closest('[data-folder-close]')) { document.getElementById('folderdlg')?.close(); folder = null; return; }
    if (e.target.closest('[data-agents-enable]')) { enableAgents(); return; }
    if (e.target.closest('[data-agents-cancel]')) { document.getElementById('agentsdlg')?.close(); return; }
    const rmp = e.target.closest('[data-remove-project]');
    if (rmp) { const p = projects.find((x) => x.id === rmp.dataset.removeProject); if (p) askRemoveProject({ id: p.id, name: p.name }); return; }
    const rmr = e.target.closest('[data-remove-project-root]');
    if (rmr) { askRemoveProject({ root: rmr.dataset.removeProjectRoot, name: rmr.dataset.removeProjectRoot }); return; }
    if (e.target.closest('[data-remove-project-cancel]')) { removing = null; document.getElementById('rmprojdlg')?.close(); return; }
    if (e.target.closest('[data-chat-older-load]')) { loadOlderChat(); return; }
    if (e.target.closest('[data-chat-jump]')) { chatUnseen = false; toChatEnd(); syncChatJump(); return; }
    if (e.target.closest('[data-chat-save-toggle]')) {
      const on = e.target.closest('[data-chat-save-toggle]').checked;
      savePrefs({ saveChatHistory: on }).then((saved) => { if (!saved) agentError = A('تعذّر حفظ الإعداد.', 'The setting could not be saved.'); return loadAgent(); }).then(() => renderAgent());
      return;
    }
    if (e.target.closest('[data-chat-clear]')) {
      if (!confirm(A('تمسح المحادثة المحفوظة لهذا المشروع نهائيًا؟ تُحذف من هذا الجهاز ومن الصفحة، ولا يمكن استرجاعها. المشاريع الأخرى لا تتأثر، والجلسة الحالية (إن وُجدت) تستمر.', 'Permanently delete this project\'s saved chat? It is removed from this machine and from the page and cannot be recovered. Other projects are not affected, and a running session continues.'))) return;
      agentAction('clear-history', { confirm: true }, () => { if (agent) { agent.events = []; agent.transcript = { ...(agent.transcript ?? {}), hasOlder: false }; } });
      return;
    }
    if (e.target.closest('[data-agent-retry]')) { agentError = null; renderAgent(); loadAgent().then(() => renderAgent()); return; }
    if (e.target.closest('[data-chat-toggle]')) { toggleChat(); return; }
    // PF-0123: readiness → the project chat opens with the prepared request; the developer sends it.
    const readyChat = e.target.closest('[data-ready-chat]');
    if (readyChat) { agentDraft = readyChat.dataset.readyChat; toggleChat(true); return; }
    const sugg = e.target.closest('[data-suggest]');
    if (sugg) { useSuggestion(sugg.dataset.suggest); return; }
    const ask = e.target.closest('[data-chat-item]');
    if (ask) {
      // From a card: open the item with the chat and a question about where it stands.
      e.preventDefault(); e.stopPropagation();
      const id = ask.dataset.chatItem;
      // PF-0105: open with the whole job, not a status question.
      // An explicit empty draft (a call-out, 'See what it needs') keeps the box as it is.
      // PF-0154: an item waiting for the developer keeps the box as it is.
      const asked = byId(id) ?? { id };
      agentDraft = ask.hasAttribute('data-chat-draft') ? (ask.dataset.chatDraft || agentDraft) : asked.waitingFor ? agentDraft : goText(asked);
      const target = `#/item/${encodeURIComponent(id)}`;
      // Already on that item (the next-step button, PF-0092): open the chat in place.
      if (location.hash === target) { toggleChat(true); return; }
      chatOpen = true; store.set('chatOpen', true);
      location.hash = target;
      return;
    }
    if (e.target.closest('[data-git-init]')) { gitInitAction(); return; }
    // PF-0069: project setup.
    if (e.target.closest('[data-setup-scan]')) { scanStack(); return; }
    const sst = e.target.closest('[data-setup-step]');
    if (sst) { markStep(sst.dataset.setupStep); return; }
    const rta = e.target.closest('[data-rt-all]');
    if (rta) { runProject(rta.dataset.rtAll); return; }
    // PF-0072: Analyze → Review and save → Trust → Start.
    if (e.target.closest('[data-rt-analyze]')) { analyzeProject()?.then(() => { autoPickPlan(); render(); }); return; }
    if (e.target.closest('[data-rt-ask-agent]')) { startAgentPlan(); return; }
    // PF-0073: waiting for the agent's proposal, and the way to the Agents settings.
    if (e.target.closest('[data-plan-wait-cancel]')) { planAwaitAgent = null; render(); return; }
    // 1.6.0 Tracker Inbox (PF-0199)
    if (e.target.closest('[data-tickets-refresh]')) { loadTickets(true).then(render); return; }
    if (e.target.closest('[data-tracker-config]')) { tcfg = { ...tcfg, open: !tcfg.open, error: '' }; render(); return; }
    if (e.target.closest('[data-tracker-close]')) { tcfg = { open: false, busy: false, error: '' }; render(); return; }
    if (e.target.closest('[data-tracker-save]') && !tcfg.busy) {
      const url = document.getElementById('tcfg-url')?.value.trim() ?? '';
      const tok = document.getElementById('tcfg-token')?.value.trim() ?? '';
      if (!url || !tok) { tcfg = { ...tcfg, error: A('أدخل الرابط والرمز.', 'Enter the link and the token.') }; render(); return; }
      tcfg = { ...tcfg, url, busy: true, error: '' }; render();
      post(`/api/p/${pid}/tracker/connect`, JSON.stringify({ url, token: tok }), { 'Content-Type': 'application/json' })
        .then(async (res) => { toast(esc(A(`تم الاتصال بـ ${res.name}.`, `Connected to ${res.name}.`))); tcfg = { open: false, busy: false, error: '' }; await loadTickets(true); render(); })
        .catch((err) => { tcfg = { open: true, url, busy: false, error: why(err) }; render(); });
      return;
    }
    if (e.target.closest('[data-tracker-disconnect]') && !tcfg.busy) {
      tcfg = { ...tcfg, busy: true }; render();
      post(`/api/p/${pid}/tracker/disconnect`, JSON.stringify({}), { 'Content-Type': 'application/json' })
        .then(async () => { toast(esc(A('تم الفصل وحُذف الرمز من هذا الجهاز.', 'Disconnected; the token was removed from this computer.'))); tcfg = { open: true, busy: false, error: '' }; await loadTickets(true); render(); })
        .catch((err) => { tcfg = { open: true, busy: false, error: why(err) }; render(); });
      return;
    }
    const pullBtn = e.target.closest('[data-ticket-pull]');
    if (pullBtn && !ticketBusy) {
      ticketBusy = pullBtn.dataset.ticketPull; render();
      post(`/api/p/${pid}/inbox/pull`, JSON.stringify({ ticket: Number(ticketBusy) }), { 'Content-Type': 'application/json' })
        .then(async (res) => { toast(esc(A(`سُحبت التذكرة #${ticketBusy} إلى ${res.pulled.work}.`, `Ticket #${ticketBusy} was pulled into ${res.pulled.work}.`))); ticketBusy = null; tickets = null; await load(); location.hash = `#/item/${encodeURIComponent(res.pulled.work)}`; })
        .catch(async (err) => { toast(esc(why(err))); ticketBusy = null; await loadTickets(true); render(); });
      return;
    }
    const trSync = e.target.closest('[data-tracker-sync]');
    if (trSync) { trSync.disabled = true; post(`/api/p/${pid}/work/${encodeURIComponent(trSync.dataset.trackerSync)}/tracker/sync`, '{}', { 'Content-Type': 'application/json' }).then(async (res) => { toast(esc((res.output ?? []).join(' ') || A('حُدّثت التذكرة.', 'The ticket was updated.'))); await load(); render(); }).catch(async (err) => { toast(esc(why(err))); await load(); render(); }); return; }
    const trRelease = e.target.closest('[data-tracker-release]');
    if (trRelease) {
      const reason = window.prompt(A('لماذا تعود التذكرة إلى «جاهز»؟', 'Why does the ticket go back to Ready?'));
      if (!reason || !reason.trim()) return;
      trRelease.disabled = true;
      post(`/api/p/${pid}/work/${encodeURIComponent(trRelease.dataset.trackerRelease)}/tracker/release`, JSON.stringify({ reason: reason.trim() }), { 'Content-Type': 'application/json' }).then(async () => { toast(esc(A('أُعيدت التذكرة إلى «جاهز».', 'The ticket was released to Ready.'))); await load(); render(); }).catch(async (err) => { toast(esc(why(err))); await load(); render(); });
      return;
    }
    const qcOpen = e.target.closest('[data-qc-report]');
    if (qcOpen) { qcOpen.disabled = true; post(`/api/p/${pid}/work/${encodeURIComponent(qcOpen.dataset.qcReport)}/quality-report`, '{}', { 'Content-Type': 'application/json' }).then(() => toast(esc(A('فُتح التقرير.', 'The report opened.')))).catch((err) => toast(esc(why(err)))).finally(() => { qcOpen.disabled = false; }); return; }
    if (e.target.closest('[data-goto-agents]')) { setupOpen.set('configure', true); render(); document.getElementById('setup-agents')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const pv = e.target.closest('[data-plan-view]');
    if (pv) { planView = pv.dataset.planView; autoPickPlan(); planReplaceAsk = null; render(); return; }
    if (e.target.closest('[data-plan-save]')) { savePlan(false); return; }
    if (e.target.closest('[data-plan-use]')) { useProposal(); return; }
    const apv = e.target.closest('[data-run-approve]');
    if (apv) { approveAll(apv.dataset.runApprove === 'start'); return; }
    if (e.target.closest('[data-plan-replace]')) { savePlan(true); return; }
    if (e.target.closest('[data-plan-replace-cancel]')) { planReplaceAsk = null; render(); return; }
    const rvw = e.target.closest('[data-rt-review]');
    if (rvw) { const id = rvw.dataset.rtReview; loadReview(id).then(() => { render(); document.querySelector(`[data-review="${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }); return; }
    const rsh = e.target.closest('[data-rt-shared]');
    if (rsh) { runtimeAction(`shared-${rsh.dataset.rtShared}`, rsh.dataset.id); return; }
    const rshc = e.target.closest('[data-rt-shared-cancel]');
    if (rshc) { delete sharedAsk[rshc.dataset.rtSharedCancel]; render(); return; }
    if (e.target.closest('[data-agents-launch]')) { writeLaunch(); return; }
    if (e.target.closest('[data-agents-rescan]')) { setupDo('rescan', async () => { await loadMachine(); }, { scanAgents: true }); return; }
    const scrollTo2 = e.target.closest('[data-scroll-to]');
    if (scrollTo2) { const el = document.getElementById(scrollTo2.dataset.scrollTo); if (el) { if (el.tagName === 'DETAILS') el.open = true; el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); el.querySelector('button, a, input')?.focus({ preventScroll: true }); } return; }
    // PF-0133: choose the project's agent in place; a link from the chat to another page closes the chat.
    const ac = e.target.closest('[data-agent-choose]');
    if (ac) { chooseAgent(ac.dataset.agentChoose, ac); return; }
    const away = e.target.closest('#chatwin a[href^="#/"]');
    if (away && chatOpen) toggleChat(false);
    const of = e.target.closest('[data-open-folder]');
    if (of) { of.disabled = true; post(`/api/p/${of.dataset.openFolder}/open-folder`, '{}', { 'Content-Type': 'application/json' }).then(() => toast(esc(A('فُتح المجلد في مدير الملفات', 'Opened the folder in your file manager')))).catch((err) => toast(esc(why(err)))).finally(() => { of.disabled = false; }); return; }
    // PF-0123: agent setup on this machine.
    const mo = e.target.closest('[data-machine-open]');
    if (mo) { machineUi.open = mo.dataset.machineOpen; machineUi.ack = false; machineUi.verifyError = null; render(); return; }
    if (e.target.closest('[data-machine-close]')) { machineUi.open = null; machineUi.ack = false; render(); return; }
    const machineBtn = e.target.closest('[data-machine]');
    if (machineBtn) { const action = machineBtn.dataset.machine; machinePost(action, action === 'codex/install' ? { confirm: true, planHash: machineBtn.dataset.plan } : action === 'codex/login' ? { confirm: true } : {}); return; }
    const sd = e.target.closest('[data-agent-strip-dismiss]');
    if (sd) { store.set('agentStripDismissed', sd.dataset.agentStripDismiss); render(); return; }
    const sg = e.target.closest('[data-rt-suggest]');
    if (sg) { addService({ fromSuggestion: sg.dataset.rtSuggest }); return; }
    const svcEditBtn = e.target.closest('[data-svc-edit]');
    if (svcEditBtn) { svcEdit[svcEditBtn.dataset.svcEdit] = { adv: false, error: null }; delete rtFix[svcEditBtn.dataset.svcEdit]; render(); return; }
    const svcEditCancel = e.target.closest('[data-svc-edit-cancel]');
    if (svcEditCancel) { delete svcEdit[svcEditCancel.dataset.svcEditCancel]; render(); return; }
    const portOpen = e.target.closest('[data-rt-port-open]');
    if (portOpen) { rtFix[portOpen.dataset.rtPortOpen] = { port: Number(portOpen.dataset.port), owner: null, ownerService: null, declaredBy: null, suggestion: null }; render(); return; }
    const portCancel = e.target.closest('[data-rt-port-cancel]');
    if (portCancel) { delete rtFix[portCancel.dataset.rtPortCancel]; render(); return; }
    const resetBtn = e.target.closest('[data-rt-reset]');
    if (resetBtn) {
      const id = resetBtn.dataset.rtReset;
      if (readOnly || !confirm(A(`تحذف كل تعديلاتك المحلية على ${id}؟\nسيُحذف: ${resetBtn.dataset.fields}\nليس المنفذ فقط: كل ما سبق يعود للتعريف المشترك على هذا الجهاز. الملف المشترك لا يتغيّر، وستحتاج لمراجعة الخدمة وتوثيقها من جديد.`, `Remove all of your local changes to ${id}?\nRemoved: ${resetBtn.dataset.fields}\nNot only the port: everything listed returns to the shared definition on this machine. The shared file is not changed, and you will need to review and trust the service again.`))) return;
      runtimeBusy[id] = 'edit'; render();
      post(`/api/p/${pid}/runtime/${encodeURIComponent(id)}/reset`, JSON.stringify({ confirm: true }), { 'Content-Type': 'application/json' })
        .then(() => { delete svcEdit[id]; delete runtimeReview[id]; runtimeErr[id] = null; toast(esc(A('عاد التعريف المشترك على هذا الجهاز.', 'The shared definition applies on this machine again.'))); })
        .catch((err) => { runtimeErr[id] = err.message; })
        .finally(async () => { runtimeBusy[id] = null; await loadRuntime(); render(); });
      return;
    }
    const installBtn = e.target.closest('[data-rt-install]');
    if (installBtn) { installNeeds(installBtn.dataset.rtInstall, installBtn.dataset.hash); return; }
    const rt = e.target.closest('[data-rt]');
    if (rt) { runtimeAction(rt.dataset.rt, rt.dataset.id); return; }
    const rth = e.target.closest('[data-rt-logs-hide]');
    if (rth) { delete runtimeLogs[rth.dataset.rtLogsHide]; render(); return; }
    const rtl = e.target.closest('[data-rt-logs]');
    if (rtl) { loadServiceLogs(rtl.dataset.rtLogs).then(render); return; }
    // 1.4.0 work management: actions, gate review, the card menu.
    const wm = e.target.closest('[data-act],[data-gate],[data-menu],[data-act-cancel]');
    if (wm) {
      e.preventDefault();
      if (wm.hasAttribute('data-act-cancel')) { wm.closest('dialog')?.close(); return; }
      if (wm.hasAttribute('data-gate')) { openGate(wm.dataset.gateItem, wm.dataset.gate); return; }
      if (wm.hasAttribute('data-menu')) {
        const it = byId(wm.dataset.menu);
        document.querySelector('dialog.act')?.remove();
        const d = document.createElement('dialog');
        d.className = 'create act';
        d.setAttribute('aria-label', `${A('أفعال', 'Actions')} ${wm.dataset.menu}`);
        d.innerHTML = `<div class="row"><b class="grow ltr">${esc(it.id)}</b><button type="button" class="btn ghost sm" data-act-cancel>${A('أغلق', 'Close')}</button></div><p class="small">${esc(it.title)}</p>${actionBar(it)}`;
        document.body.appendChild(d);
        d.addEventListener('close', () => d.remove());
        d.showModal();
        return;
      }
      const kind = wm.dataset.act;
      const id = wm.dataset.actItem;
      wm.closest('dialog')?.close();
      if (wm.getAttribute('aria-disabled') === 'true') { toast(`⛔ ${esc(byId(id)?.blocker ?? '')}`); return; }
      if (kind === 'activate' || kind === 'advance') {
        post(`/api/p/${pid}/work/${encodeURIComponent(id)}/actions/${kind}`, '{}', { 'Content-Type': 'application/json' })
          .then(async () => { toast(`✓ ${esc(L(ACTION_LABEL[kind]))} · <span class="ltr">${esc(id)}</span>`); await refresh(); })
          .catch((err) => toast(`⛔ ${esc(why(err))}`));
        return;
      }
      openAction(kind, id);
      return;
    }
    // PF-0105: one click sends the continue message; the developer pressed it.
    const say = e.target.closest('[data-agent-say]');
    if (say) { const it = chatCtx(); if (it && !it.project && say.dataset.agentSay) { chatForceEnd = true; agentAction('message', { text: say.dataset.agentSay }); } return; }
    if (e.target.closest('[data-agent-continue]')) { const it = chatCtx(); if (it && !it.project) { chatForceEnd = true; agentAction('message', { text: goOnText(it) }); } return; }
    // PF-0110: end the finished item's session, start Codex here, send the whole-job message.
    const startHere = e.target.closest('[data-agent-switch-start]');
    if (startHere) {
      const it = byId(startHere.dataset.agentSwitchStart);
      if (!it) return;
      (async () => {
        if (!(await agentAction('end', {}))) return;
        if (!(await agentAction('start', { provider: 'codex', workId: it.id, mode: agentMode }))) return;
        chatForceEnd = true;
        await agentAction('message', { text: goText(it) });
      })();
      return;
    }
    // PF-0103: switching the project's one agent slot.
    if (e.target.closest('[data-agent-switch-end]')) { agentProvider = null; agentAction('end', {}); return; }
    const toCodex = e.target.closest('[data-agent-switch-codex]');
    if (toCodex) { switchWanted = toCodex.dataset.agentSwitchCodex; agentProvider = 'codex'; renderAgent(); return; }
    if (e.target.closest('[data-agent-switch-cancel]')) { switchWanted = null; agentProvider = null; renderAgent(); return; }
    const sw = e.target.closest('[data-agent-switch]');
    if (sw) { const it = byId(route().id); if (it) switchAgent(sw.dataset.agentSwitch, it); return; }
    const ruleBtn = e.target.closest('[data-agent-rule],[data-rule-stop],[data-run-ask],[data-run-cancel],[data-run-go]');
    if (ruleBtn) {
      if (ruleBtn.dataset.agentRule) agentAction('rule', { requestId: ruleBtn.dataset.agentRule, kind: ruleBtn.dataset.ruleKind });
      else if (ruleBtn.dataset.ruleStop) agentAction('rule-stop', { ruleId: ruleBtn.dataset.ruleStop });
      else if (ruleBtn.dataset.runAsk) { runAsk = ruleBtn.dataset.runAsk; renderAgent(); if (route().v === 'team') { render(); document.querySelector('.ginsp [data-run-go], .ginsp [data-run-cancel]')?.focus(); } } // PF-0198: the inspector shows it too
      else if (ruleBtn.hasAttribute('data-run-cancel')) { runAsk = null; renderAgent(); if (route().v === 'team') { render(); document.querySelector('.ginsp [data-run-ask]')?.focus(); } }
      else if (ruleBtn.dataset.runGo) {
        const it = byId(ruleBtn.dataset.runGo);
        runAsk = null;
        agentAction('run-to-finish', { workId: ruleBtn.dataset.runGo }).then((ok) => {
          if (!ok || !it) return;
          // The usual whole-job message, sent when the agent can take it; otherwise it waits in the box.
          const s = agent?.session;
          if (s?.provider === 'codex' && s.status === 'idle') { chatForceEnd = true; agentAction('message', { text: goText(it) }); }
          else if (!agentDraft.trim()) { agentDraft = goText(it); renderAgent(); }
        });
      }
      return;
    }
    const ag = e.target.closest('[data-agent-start],[data-agent-connect],[data-agent-cancel],[data-agent-end],[data-agent-disconnect],[data-agent-perm],[data-agent-activate],[data-agent-resume]');
    if (ag) {
      const workId = route().id;
      if (ag.hasAttribute('data-agent-start')) agentAction('start', { provider: 'codex', workId, mode: agentMode });
      else if (ag.hasAttribute('data-agent-connect')) agentAction('connect', { provider: 'claude', workId }, openClaudeTerminal);
      else if (ag.hasAttribute('data-agent-cancel')) agentAction('cancel', {});
      else if (ag.hasAttribute('data-agent-end')) agentAction('end', {});
      else if (ag.hasAttribute('data-agent-disconnect')) agentAction('disconnect', {}, () => { agentLaunch = null; agentTerminal = null; });
      else if (ag.dataset.agentPerm) agentAction('permission', { requestId: ag.dataset.agentPerm, decision: ag.dataset.decision });
      else if (ag.dataset.agentActivate) agentAction('activate', { workId: ag.dataset.agentActivate }, () => refresh());
      else if (ag.dataset.agentResume) agentAction('resume', { recordId: ag.dataset.agentResume, mode: agentMode });
      return;
    }
    const cwx = e.target.closest('[data-create],[data-cw-cancel],[data-cw-open],[data-cw-retry],[data-cw-close]');
    if (cwx) {
      if (cwx.hasAttribute('data-create')) openCreate();
      // PF-0106: close the "Created" dialog and stay on this page, refreshed.
      else if (cwx.hasAttribute('data-cw-close')) { cwx.closest('dialog')?.close(); refresh(); }
      else if (cwx.hasAttribute('data-cw-cancel')) cwx.closest('dialog')?.close();
      else if (cwx.hasAttribute('data-cw-open')) finishCreate(cwx.closest('dialog'));
      else if (cwx.hasAttribute('data-cw-retry')) {
        const d = cwx.closest('dialog');
        cwx.disabled = true;
        const again = cw.failed.filter((f) => f.retry);
        uploadAll(d, again.map((f) => f.file)).then((failed) => { cw.failed = [...cw.failed.filter((f) => !f.retry), ...failed]; partialView(d); });
      }
      return;
    }
    // data-theme-toggle, not data-theme: <html data-theme> holds the chosen theme, and
    // closest() would match it for every click on the page.
    const ma = e.target.closest('[data-review-open],[data-review-cancel],[data-merge-act],[data-sendback]');
    if (ma) {
      e.preventDefault();
      if (ma.dataset.sendback) {
        if (!confirm(A('تعيد المهمة إلى وكيلها؟ ستُفتح مرة أخرى وسيبدأ الوكيل دمج الفرع الأساسي في المسار وحل التعارض.', 'Send the task back to its agent? It is reopened and the agent starts bringing the main branch into the lane to resolve the conflict.'))) return;
        post(`/api/p/${ma.dataset.home}/execution/merge-sendback`, JSON.stringify({ laneId: ma.dataset.sendback, lang, confirmed: true }), { 'Content-Type': 'application/json' })
          .then(() => { document.getElementById('reviewdlg')?.close(); toast(A('عادت المهمة إلى وكيلها.', 'The task went back to its agent.')); scheduleExecution(); })
          .catch((err) => { const box = document.querySelector('#reviewdlg .conflictbox'); if (box) box.insertAdjacentHTML('beforeend', `<p class="small fail" role="alert">${esc(why(err))}</p>`); else toast(esc(why(err))); });
        return;
      }
      if (ma.dataset.reviewOpen) openReview(ma.dataset.home, ma.dataset.reviewOpen);
      else if (ma.dataset.reviewCancel !== undefined) document.getElementById('reviewdlg')?.close();
      else if (ma.dataset.mergeAct) {
        if (ma.dataset.mergeAct === 'abandon' && !confirm(A('تترك هذا الدمج كما هو؟ لن يُتراجع عن أي شيء؛ ما تم سيبقى.', 'Abandon this merge as it is? Nothing is undone; what was done stays.'))) return;
        post(`/api/p/${ma.dataset.home}/execution/merge-${ma.dataset.mergeAct}`, JSON.stringify({ mergeId: ma.dataset.merge }), { 'Content-Type': 'application/json' }).then(() => scheduleExecution()).catch((err) => toast(esc(why(err))));
      }
      return;
    }
    const pa = e.target.closest('[data-parallel-open],[data-parallel-cancel],[data-shared-enable],[data-shared-open],[data-shared-cancel],[data-cleanup-open],[data-cleanup-cancel]');
    if (pa) {
      e.preventDefault();
      if (pa.dataset.parallelOpen !== undefined) openParallelSheet();
      else if (pa.dataset.parallelCancel !== undefined) document.getElementById('paralleldlg')?.close();
      else if (pa.dataset.sharedEnable !== undefined) enableSharedNow();
      else if (pa.dataset.sharedOpen !== undefined) openSharedSheet(pa.dataset.sharedPid || pid);
      else if (pa.dataset.sharedCancel !== undefined) document.getElementById('shareddlg')?.close();
      else if (pa.dataset.cleanupOpen !== undefined) openCleanup(pa.dataset.home, pa.dataset.cleanupOpen);
      else if (pa.dataset.cleanupCancel !== undefined) document.getElementById('cleanupdlg')?.close();
      return;
    }
    const qa = e.target.closest('[data-select-toggle],[data-select-off],[data-sel],[data-queue-open],[data-queue-cancel],[data-q-up],[data-q-down],[data-run-act]');
    if (qa) {
      e.preventDefault();
      if (qa.dataset.selectToggle !== undefined) { selecting = !selecting; selected = []; render(); return; }
      if (qa.dataset.selectOff !== undefined) { selecting = false; selected = []; render(); return; }
      if (qa.dataset.sel) { const id = qa.dataset.sel; selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]; render(); return; }
      if (qa.dataset.queueOpen !== undefined) { openQueueSheet(); return; }
      if (qa.dataset.queueCancel !== undefined) { document.getElementById('queuedlg')?.close(); return; }
      if (qa.dataset.qUp !== undefined || qa.dataset.qDown !== undefined) {
        const i = Number(qa.dataset.qUp ?? qa.dataset.qDown); const j = qa.dataset.qUp !== undefined ? i - 1 : i + 1;
        [selected[i], selected[j]] = [selected[j], selected[i]]; openQueueSheet(); return;
      }
      if (qa.dataset.runAct) {
        const act = qa.dataset.runAct;
        if (act === 'cancel-now' && !confirm(A('توقف الطابور الآن؟ ستُغلق الجلسة الحالية، وسيبقى العمل الذي تم كما هو.', 'Stop the queue now? The current session ends; work already done stays as it is.'))) return;
        const body = { runId: qa.dataset.run, taskId: qa.dataset.task, provider: qa.dataset.provider, ...(act === 'cancel-now' ? { scope: 'now', confirmed: true } : act === 'cancel-after' ? { scope: 'after-current' } : {}) };
        if (act === 'up' || act === 'down') {
          const run = execView.lanes.find((l) => l.project === qa.dataset.xPid)?.runs.find((r) => r.id === qa.dataset.run);
          const queued = run.lanes[0].tasks.filter((task) => task.state === 'queued').map((task) => task.id);
          const i = queued.indexOf(qa.dataset.task); const j = act === 'up' ? i - 1 : i + 1;
          if (j < 0 || j >= queued.length) return;
          [queued[i], queued[j]] = [queued[j], queued[i]];
          execAct(qa.dataset.xPid, 'reorder', { runId: qa.dataset.run, taskIds: queued });
          return;
        }
        execAct(qa.dataset.xPid, act.startsWith('cancel') ? 'cancel' : act, body);
      }
      return;
    }
    const xa = e.target.closest('[data-x-perm],[data-x-act],[data-x-open]');
    if (xa) {
      e.preventDefault();
      const xpid = xa.dataset.xPid ?? xa.dataset.xOpen;
      if (xa.dataset.xOpen) { const target = `item/${encodeURIComponent(xa.dataset.xWork)}`; if (xpid === pid) location.hash = `#/${target}`; else switchProject(xpid, target); return; }
      xa.disabled = true;
      const body = xa.dataset.xPerm ? { requestId: xa.dataset.xPerm, decision: xa.dataset.decision } : {};
      post(`/api/p/${xpid}/agent/${xa.dataset.xPerm ? 'permission' : xa.dataset.xAct}`, JSON.stringify(body), { 'Content-Type': 'application/json' })
        .then(() => scheduleExecution())
        .catch((err) => { toast(esc(why(err))); xa.disabled = false; });
      return;
    }
    const x = e.target.closest('[data-lang],[data-theme-toggle],[data-bell],[data-digest-ack],[data-open-project],[data-dev],[data-f],[data-more-st],[data-dtab],[data-file],[data-art],[data-more],[data-copy]');
    if (!x) { if (bellOpen && !e.target.closest('.notes')) { bellOpen = false; render(); } return; }
    if (x.hasAttribute('data-lang')) { lang = lang === 'ar' ? 'en' : 'ar'; store.set('lang', lang); savePrefs({ language: lang }); render(); }
    else if (x.hasAttribute('data-theme-toggle')) { const dark = theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; theme = dark ? 'light' : 'dark'; store.set('theme', theme); savePrefs({ theme }); render(); }
    else if (x.hasAttribute('data-bell')) { bellOpen = !bellOpen; render(); }
    // The event digest's own "Got it" button. Decision forms carry data-digest (the draft they
    // show), so a bare [data-digest] here re-rendered them on every click (PF-0193).
    else if (x.hasAttribute('data-digest-ack')) { store.set(seenKey(), new Date().toISOString()); digest = null; render(); }
    else if (x.dataset.openProject) { e.preventDefault(); x.closest('[data-popmenu]')?.removeAttribute('open'); switchProject(x.dataset.openProject, x.dataset.openView ?? 'map'); }
    else if (x.hasAttribute('data-dev')) { const dev = document.getElementById('dev'); if (dev) { dev.open = true; dev.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' }); } }
    else if (x.dataset.f) { flt.st = flt.st === x.dataset.f ? 'all' : x.dataset.f; render(); }
    else if (x.dataset.moreSt) { const i = +x.dataset.moreSt; if (openSt.has(i)) openSt.delete(i); else openSt.add(i); render(); }
    else if (x.dataset.dtab) { dtab = x.dataset.dtab; render(); if (x.hasAttribute('data-jump')) document.getElementById('details')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); }
    else if (x.dataset.file) openFile(x.dataset.file);
    else if (x.dataset.art) openArtifact(+x.dataset.art);
    else if (x.hasAttribute('data-more')) { const b = x.previousElementSibling; b.classList.toggle('clamp'); x.textContent = b.classList.contains('clamp') ? A('اقرأ الطلب كله ↓', 'Read the whole request ↓') : A('أقل ↑', 'Less ↑'); }
    else if (x.dataset.copy) copy(x.dataset.copy, x.dataset.copyWhat);
  });
  // PF-0169: the Projects page — filters, order, the Needs-you jump, and the card itself.
  document.addEventListener('click', (e) => {
    const item = e.target.closest?.('[data-popmenu] [role=menuitem]');
    if (item) item.closest('[data-popmenu]').open = false;
    const pf = e.target.closest?.('[data-pf]');
    if (pf) { pflt.st = pflt.st === pf.dataset.pf && pf.dataset.pf !== 'all' ? 'all' : pf.dataset.pf; render(); return; }
    if (e.target.closest?.('[data-pf-reset]')) { pflt.q = ''; pflt.st = 'all'; render(); return; }
    if (e.target.closest?.('[data-pinbox]')) { document.getElementById('inbox')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); return; }
    // A click on the card's own surface opens the project; its links, buttons and menu act on their own.
    const card = e.target.closest?.('[data-card-open]');
    if (!card || e.target.closest('a,button,summary,details,input,select,label,[role=menu]')) return;
    if (String(window.getSelection?.() ?? '').trim()) return; // selecting text is not a click
    switchProject(card.dataset.cardOpen);
  });
  document.addEventListener('change', (e) => { if (e.target.matches?.('[data-psort]')) { pflt.sort = e.target.value; projOrder = null; render(); } });
  // PF-0165: the «jump to latest» control follows the reader's own scrolling.
  document.addEventListener('scroll', (e) => { if (e.target?.classList?.contains('chatbody')) syncChatJump(); }, true);
  document.addEventListener('toggle', (e) => { const steps = e.target.dataset?.steps; if (steps && e.target.isConnected) { if (e.target.open) chatStepsOpen.add(steps); else chatStepsOpen.delete(steps); } }, true);
  document.addEventListener('toggle', (e) => { const key = e.target.dataset?.overview; if (key && e.target.isConnected) { if (e.target.open) overviewExpanded.add(key); else overviewExpanded.delete(key); } const sx = e.target.dataset?.sx; if (sx && e.target.isConnected) setupOpen.set(sx, e.target.open); }, true);
  document.addEventListener('input', (e) => { if (e.target.closest('[data-gate-form]')) gateReady(e.target.closest('[data-gate-form]')); else if (e.target.closest('[data-baseline-form]')) baselineInput(e.target.closest('[data-baseline-form]')); });
  document.addEventListener('change', (e) => { if (e.target.closest?.('[data-baseline-form]')) baselineInput(e.target.closest('[data-baseline-form]')); });
  document.addEventListener('click', (e) => {
    const decide = e.target.closest?.('[data-baseline-decide]');
    if (decide && !decide.disabled) { submitBaseline(decide.closest('[data-baseline-form]'), decide.dataset.baselineDecide); return; }
    if (e.target.closest?.('[data-baseline-reload]')) { bdecide = null; refresh(); return; }
    const firstTask = e.target.closest?.('[data-first-task]');
    if (firstTask && !firstTask.disabled) { openCreate(firstTask.dataset.firstTask); return; }
    // PF-0152: a brief line opens the fact it cites, with its evidence.
    const ref = e.target.closest?.('[data-brief-fact]');
    if (ref) {
      const fact = document.querySelector(`#baseline-draft [data-baseline-fact="${CSS.escape(ref.dataset.briefFact)}"]`);
      if (fact) {
        for (let node = fact.parentElement; node && node.id !== 'baseline-draft'; node = node.parentElement) if (node.tagName === 'DETAILS') node.open = true;
        fact.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
        fact.classList.add('flash'); setTimeout(() => fact.classList.remove('flash'), 1600);
      }
      return;
    }
    // On the Overview the cited fact is a project-memory fact listed on the same page.
    const memoryRef = e.target.closest?.('[data-overview-fact]');
    if (memoryRef) {
      const fact = [...document.querySelectorAll('.facts li')].find((li) => li.querySelector('.fact-meta .ltr')?.textContent === memoryRef.dataset.overviewFact);
      if (fact) {
        for (let node = fact.parentElement; node && node !== document.body; node = node.parentElement) if (node.tagName === 'DETAILS') node.open = true;
        fact.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
        fact.classList.add('flash'); setTimeout(() => fact.classList.remove('flash'), 1600);
      } else toast(esc(A(`${memoryRef.dataset.overviewFact} موجودة في ذاكرة المشروع، وليست ضمن المعروض هنا.`, `${memoryRef.dataset.overviewFact} is in project memory but not among the facts listed here.`)));
      return;
    }
    // "Not right?" on a brief line starts the change request with that line quoted.
    const wrong = e.target.closest?.('[data-brief-wrong]');
    if (wrong) {
      const form = document.querySelector('[data-baseline-form]');
      const box = form?.querySelector('[name="note"]');
      if (box) {
        const quote = A(`«${wrong.dataset.briefWrong}» غير صحيح: `, `"${wrong.dataset.briefWrong}" is not right: `);
        box.value = box.value.trim() ? `${box.value.trim()}\n${quote}` : quote;
        baselineInput(form);
        box.focus(); box.setSelectionRange(box.value.length, box.value.length);
      }
    }
  });
  document.addEventListener('change', (e) => { if (e.target.matches?.('[data-gate-form] [name="confirmed"], [data-gate-form] [name="decision"]')) gateReady(e.target.closest('[data-gate-form]')); });
  // PF-0101: a trust or shared-service button waits for its box to be ticked.
  document.addEventListener('change', (e) => {
    const box = e.target.closest?.('[data-trust-input], [data-shared-input]');
    if (!box) return;
    const id = box.dataset.trustInput ?? box.dataset.sharedInput;
    const key = `${box.dataset.trustInput !== undefined ? 'trust' : 'shared'}:${id}`;
    if (box.checked) rtTicked.add(key); else rtTicked.delete(key);
    const scope = box.closest('[data-review], [data-shared-ask]') ?? document;
    for (const btn of scope.querySelectorAll(`[data-needs-tick="${CSS.escape(id)}"]`)) btn.disabled = !box.checked || Boolean(runtimeBusy[id]);
  });
  // PF-0097: expand the review dialog, quick notes, and the contents links.
  document.addEventListener('click', (e) => {
    const wide = e.target.closest('[data-gate-wide]');
    if (wide) { const d = wide.closest('dialog'); const on = d.classList.toggle('full'); store.set('gateWide', on); wide.setAttribute('aria-pressed', String(on)); wide.textContent = on ? A('⤡ صغّر', '⤡ Smaller') : A('⤢ كبّر', '⤢ Expand'); return; }
    const note = e.target.closest('[data-gate-note]');
    if (note) {
      const form = note.closest('[data-gate-form]');
      const box = form.querySelector('[name="note"]');
      box.value = note.dataset.gateNote; box.focus(); box.setSelectionRange(box.value.length, box.value.length);
      const decision = form.querySelector(`[name="decision"][value="${note.hasAttribute('data-gate-changes') ? 'request_changes' : 'approve'}"]`);
      if (decision) decision.checked = true;
      gateReady(form); return;
    }
    const jump = e.target.closest('[data-gate-jump]');
    if (jump) { e.preventDefault(); document.getElementById(jump.dataset.gateJump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
  // PF-0087: typing a stack of your own selects «Something else».
  const pickCustom = (e) => { if (e.target.matches?.('[name="customStack"]')) { const r = e.target.closest('label')?.querySelector('input[type="radio"]'); if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); } } };
  document.addEventListener('input', pickCustom);
  document.addEventListener('focusin', pickCustom);
  // Board drag and drop: dragging proposes a move; Core decides (see dropOn).
  document.addEventListener('dragstart', (e) => {
    const card = e.target.closest?.('.pchip[data-w]');
    if (!card || readOnly) return;
    dragged = card.dataset.w;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragged);
    const it = byId(dragged);
    document.querySelectorAll('.station[data-st]').forEach((st) => st.classList.add(dropVerdict(it, Number(st.dataset.st)).ok ? 'drop-ok' : 'drop-no'));
  });
  document.addEventListener('dragend', () => { document.querySelectorAll('.station').forEach((st) => st.classList.remove('drop-ok', 'drop-no')); });
  document.addEventListener('dragover', (e) => { const st = e.target.closest?.('.station.drop-ok'); if (st) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } });
  document.addEventListener('drop', (e) => { const st = e.target.closest?.('.station[data-st]'); if (st && dragged) { e.preventDefault(); dropOn(Number(st.dataset.st)); } });
  document.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { flt.q = e.target.value; render(); } else if (e.target.matches('[data-pq]')) { pflt.q = e.target.value; render(); } else if (e.target.matches('[data-ilq]')) { ilq = e.target.value; render(); } else if (e.target.matches('[data-agent-input]')) agentDraft = e.target.value; });
  // PF-0191 (stage 4): ↑/↓ move through the work list beside the item; ←/→ (and Home/End) move
  // between the item's section tabs, following the reading direction.
  document.addEventListener('keydown', (e) => {
    const row = e.target.closest?.('[data-ilist] [data-ilist-item]');
    if (row && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const all = [...document.querySelectorAll('[data-ilist] [data-ilist-item]')];
      const next = all[all.indexOf(row) + (e.key === 'ArrowDown' ? 1 : -1)];
      if (next) { e.preventDefault(); next.focus(); }
      return;
    }
    const tab = e.target.closest?.('.dtabs [role="tab"][data-dtab]');
    if (!tab || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    const tabs = [...tab.parentElement.querySelectorAll('[role="tab"]')];
    const step = (e.key === 'ArrowRight') !== (document.documentElement.dir === 'rtl') ? 1 : -1;
    const to = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs.at(-1) : tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
    e.preventDefault();
    dtab = to.dataset.dtab; render();
    document.getElementById(`dt-${dtab}`)?.focus();
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-chat-wide]')) return;
    e.preventDefault();
    chatWide = !chatWide;
    store.set('chatWide', chatWide);
    const win = document.getElementById('chatwin');
    win?.classList.toggle('wide', chatWide);
    const button = e.target.closest('[data-chat-wide]');
    const label = chatWide ? A('أعدها إلى حجمها', 'Restore size') : A('كبّر المحادثة', 'Enlarge the chat');
    button.setAttribute('aria-pressed', String(chatWide));
    button.setAttribute('aria-label', label);
    button.title = label;
    button.textContent = chatWide ? '⤡' : '⤢';
    win?.querySelector('.chatbody')?.lastElementChild?.scrollIntoView?.({ block: 'end' });
  });
  // PF-0123: the header's More menu closes with Esc (focus back on it) or a click elsewhere.
  document.addEventListener('keydown', (e) => {
    const menu = document.querySelector('[data-popmenu][open]');
    if (!menu) return;
    if (e.key === 'Escape') { menu.open = false; menu.querySelector('summary')?.focus(); return; }
    // Arrow keys move between the menu's items (PF-0127).
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const items = [...menu.querySelectorAll('[role^=menuitem]')];
      if (!items.length) return;
      e.preventDefault();
      const at = items.indexOf(document.activeElement);
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
  });
  document.addEventListener('click', (e) => { for (const menu of document.querySelectorAll('[data-popmenu][open]')) if (!menu.contains(e.target)) menu.open = false; }, true);
  // Opening one header menu closes the other.
  document.addEventListener('toggle', (e) => { if (e.target.matches?.('[data-popmenu]') && e.target.open) for (const other of document.querySelectorAll('[data-popmenu][open]')) if (other !== e.target) other.open = false; }, true);
  // PF-0191: the shell's own controls — fold the sidebar, the system theme, density, the phone
  // sheet and the palette. Ctrl/⌘K opens the palette anywhere; [ folds the sidebar outside text fields.
  // PF-0191 (stage 6): Settings → Appearance sets a value directly through the same functions
  // (theme and language are saved to the preferences file; density and the sidebar in this browser).
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-set-theme],[data-set-density],[data-set-side],[data-set-lang]');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    const keep = [...b.attributes].find((a) => a.name.startsWith('data-set-'));
    if (b.dataset.setTheme) setTheme(b.dataset.setTheme === 'system' ? null : b.dataset.setTheme);
    else if (b.dataset.setDensity) { if (b.dataset.setDensity !== density) toggleDensity(); }
    else if (b.dataset.setSide) { if ((b.dataset.setSide === 'rail') !== sideRail) toggleSide(); }
    else if (b.dataset.setLang) setLang(b.dataset.setLang);
    document.querySelector(`[${keep.name}="${CSS.escape(keep.value)}"]`)?.focus();
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest?.('[data-side-toggle],[data-theme-system],[data-density-toggle],[data-sheet-toggle],[data-palette-open]');
    if (!t) { if (sheetOpen && !e.target.closest?.('.sheet,.btabs')) { sheetOpen = false; render(); } return; }
    if (t.hasAttribute('data-side-toggle')) { toggleSide(); document.querySelector('[data-side-toggle]')?.focus(); }
    else if (t.hasAttribute('data-theme-system')) setTheme(theme ? null : themeNow());
    else if (t.hasAttribute('data-density-toggle')) toggleDensity();
    else if (t.hasAttribute('data-sheet-toggle')) { sheetOpen = !sheetOpen; bellOpen = false; render(); if (sheetOpen) document.querySelector('.sheet a, .sheet button')?.focus(); else document.querySelector('.btabs [data-sheet-toggle]')?.focus(); }
    else if (t.hasAttribute('data-palette-open')) { e.preventDefault(); const opener = t.closest('[data-popmenu]')?.querySelector('summary') ?? t; t.closest('[data-popmenu]')?.removeAttribute('open'); openPalette(opener); }
  });
  const typing = (el) => Boolean(el?.closest?.('input, textarea, select, [contenteditable="true"]'));
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { if (!pal && document.querySelector('dialog[open]')) return; e.preventDefault(); if (pal) closePalette(); else openPalette(document.activeElement); return; }
    if (pal) return;
    if (e.key === '[' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target) && !document.querySelector('dialog[open]')) { e.preventDefault(); toggleSide(); return; }
    if (e.key === 'Escape' && sheetOpen) { sheetOpen = false; render(); document.querySelector('.btabs [data-sheet-toggle]')?.focus(); }
    else if (e.key === 'Escape' && bellOpen && !document.querySelector('[data-popmenu][open], dialog[open]')) { bellOpen = false; render(); document.querySelector('.top [data-bell], [data-bell]')?.focus(); }
  });
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!theme) render(); }); } catch { /* older browsers: the choice still works */ }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && chatOpen && document.getElementById('chatwin')?.contains(e.target) && !document.querySelector('dialog[open]')) { e.preventDefault(); toggleChat(false); } });
  document.addEventListener('keydown', (e) => { if (e.target.matches?.('[data-agent-input]') && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.target.form.requestSubmit(); } });
  document.addEventListener('submit', (e) => {
    if (e.target.matches('[data-act-form]')) { e.preventDefault(); submitAction(e.target); return; }
    if (e.target.matches('[data-gate-form]')) { e.preventDefault(); submitGate(e.target); return; }
    if (e.target.matches('[data-rt-form]')) { e.preventDefault(); submitService(e.target); return; }
    if (e.target.matches('[data-svc-editform]')) { e.preventDefault(); submitEdit(e.target); return; }
    if (e.target.matches('[data-svc-portform]')) { e.preventDefault(); submitPort(e.target); return; }
    if (e.target.matches('[data-agents-settings]')) { e.preventDefault(); saveAgents(e.target); return; }
    if (e.target.matches('[data-agents-form]')) { e.preventDefault(); confirmAgents(e.target); return; }
    if (e.target.matches('[data-remove-project-form]')) { e.preventDefault(); confirmRemoveProject(); return; }
    if (e.target.matches('[data-create-form]')) { e.preventDefault(); submitCreate(e.target); }
    else if (e.target.matches('[data-agent-form]')) { e.preventDefault(); const text = agentDraft.trim(); if (!text) return; agentDraft = ''; chatForceEnd = true; const viaTerminal = e.target.hasAttribute('data-terminal'); const chatId = viaTerminal ? newChatId() : null; if (viaTerminal) copy(terminalText(text, chatId), 'terminal'); agentAction('message', viaTerminal ? { text, terminal: true, chatId } : { text }).then((sent) => { if (!sent && !agentDraft) { agentDraft = text; renderAgent(); } }); }
  });
  document.addEventListener('change', async (e) => {
    if (e.target.matches('[data-rt-install-ack]')) { const id = e.target.dataset.rtInstallAck; if (e.target.checked) rtInstallAck.add(id); else rtInstallAck.delete(id); const b = document.querySelector(`[data-rt-install="${CSS.escape(id)}"]`); if (b) b.disabled = !e.target.checked; return; }
    if (e.target.matches('[name="wiz-agent"], [name="noAgent"]')) { const form = e.target.closest('form[data-wiz-step="3"]'); if (form) { readStep(form); wiz.error = null; render(); } return; }
    if (e.target.matches('[name="acknowledgeScripts"]')) { wiz.acknowledged = e.target.checked; const go = document.querySelector('[data-wiz-create-btn]'); if (go) go.disabled = wiz.busy || !wiz.acknowledged || toolsBlocked(wiz.plan); return; }
    if (e.target.matches('[name="overrideMissingTools"]')) { wiz.overrideTools = e.target.checked; const go = document.querySelector('[data-wiz-create-btn]'); if (go) go.disabled = wiz.busy || (typedName(wiz.plan.body) && !wiz.acknowledged) || toolsBlocked(wiz.plan); return; }
    if (e.target.matches('[data-agent-mode]')) { agentMode = e.target.value; return; }
    if (e.target.matches('input[name="agentProvider"]')) { agentProvider = e.target.value; renderAgent(); return; }
    if (e.target.matches('dialog.create input[name="type"]')) {
      const size = e.target.form.querySelector('[data-size]');
      size.hidden = !e.target.value;
      if (!e.target.value) for (const r of size.querySelectorAll('input')) r.checked = false;
      e.target.form.querySelector('.formerr').textContent = '';
    }
    else if (e.target.matches('[data-ftype]')) { flt.type = e.target.value; render(); }
    else if (e.target.matches('[data-project]')) switchProject(e.target.value);
    else if (e.target.matches('[data-alerts]')) {
      browserAlerts = e.target.checked;
      if (browserAlerts && typeof Notification !== 'undefined' && Notification.permission === 'default') browserAlerts = (await Notification.requestPermission()) === 'granted';
      store.set('alerts', browserAlerts);
      render();
    }
  });

  async function switchProject(next, view = 'map') {
    pid = next;
    store.set('project', pid);
    snap = null; detail = null; team = null; digest = null; projectOverview = null; runtime = null;
    location.hash = `#/${view}`;
    normalizeRoute();
    render();
    await load();
    await buildDigest();
    render(); // PF-0170: the page shows as soon as the snapshot is here; the rest fills in
    await loadForView();
    render();
    landOnSection();
  }

  // PF-0159: read the saved preferences. A language or theme saved there wins over this
  // browser's copy; one chosen in this browser before preferences existed is carried over once.
  async function loadPrefs() {
    try { prefs = await api('/api/preferences'); } catch { prefs = null; return; }
    const carry = {};
    if (prefs.language && prefs.language !== lang) { lang = prefs.language; store.set('lang', lang); }
    else if (!prefs.language && store.get('lang', null)) carry.language = lang;
    if (prefs.theme && prefs.theme !== theme) { theme = prefs.theme; store.set('theme', theme); }
    else if (!prefs.theme && theme) carry.theme = theme;
    // PF-0175: recent folders saved on this machine come back on any port (this browser's own first).
    if (Array.isArray(prefs.recentFolders)) {
      const local = store.get('recentFolders', []);
      const merged = [...(Array.isArray(local) ? local : []), ...prefs.recentFolders].filter((x, i, all) => typeof x === 'string' && all.indexOf(x) === i).slice(0, 6);
      store.set('recentFolders', merged);
    }
    if (Object.keys(carry).length) savePrefs(carry);
  }
  // Saves a change in the background; a failure never blocks the page (the browser copy stays).
  function savePrefs(patch) {
    if (!prefs || prefs.readOnly) return Promise.resolve(null);
    return post('/api/preferences', JSON.stringify(patch), { 'Content-Type': 'application/json' }).then((saved) => { prefs = { ...saved, readOnly: false }; return saved; }).catch(() => null);
  }

  (async () => {
    if (!token) { error = Object.assign(new Error('no token'), { status: 401 }); render(); return; }
    normalizeRoute();
    render();
    await loadPrefs();
    await load();
    await buildDigest();
    render(); // PF-0170: draw before the slower reads (readiness, overview, agents)
    await loadForView();
    render();
    landOnSection();
    listen();
  })();
})();
