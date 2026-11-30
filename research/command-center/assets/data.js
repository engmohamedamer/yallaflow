/* Shared fixture data for the three Command Center directions (research only, PF-0197).
 * Representative, invented project. Every field below maps to data the console already has
 * (see ../capabilities.md); no metric here is something YallaFlow does not record.
 * YF.scenario(state) -> one consistent picture for: default (running), empty, blocked, failed, approval.
 * YF.cap(key) -> { level: 'exists' | 'proposed' | 'engineering', note } for the "Marks" overlay. */
(function () {
  'use strict';
  const L = (en, ar) => ({ en, ar });

  // Seven stations, as the console has them today (gate + five workflow stations + done).
  const STATIONS = [
    { k: 'new', name: L('New', 'جديد'), gives: L('requests enter here', 'الطلبات تدخل من هنا'), hue: 'var(--st-new)' },
    { k: 'understand', name: L('Understand', 'افهم'), gives: L('understanding & evidence', 'الفهم والأدلة'), hue: 'var(--st-1)' },
    { k: 'decide', name: L('Decide', 'قرّر'), gives: L('decision & spec', 'القرار والمواصفات'), hue: 'var(--st-2)' },
    { k: 'change', name: L('Change', 'نفّذ'), gives: L('the change', 'التغيير'), hue: 'var(--st-3)' },
    { k: 'verify', name: L('Verify', 'تحقّق'), gives: L('the proof', 'الدليل'), hue: 'var(--st-4)' },
    { k: 'remember', name: L('Remember', 'تذكّر'), gives: L('knowledge', 'المعرفة'), hue: 'var(--st-5)' },
    { k: 'done', name: L('Done', 'تم'), gives: L('delivered and verified', 'سُلّمت وتم التحقق منها'), hue: 'var(--st-done)' }
  ];

  const STATE = {
    working: L('Working', 'يعمل'), you: L('Waiting for you', 'بانتظارك'), fail: L('Failing', 'به مشكلة'),
    agent: L("Agent's turn", 'دور الوكيل'), held: L('On hold', 'متوقفة مؤقتًا'), new: L('New', 'جديد'),
    done: L('Done', 'تم'), queued: L('Queued', 'في الطابور'), idle: L('Idle', 'خامل'), blocked: L('Blocked', 'متعطلة')
  };
  const TYPE = { feature: L('feature', 'ميزة'), bug: L('bug', 'مشكلة'), change: L('change', 'تعديل'), investigation: L('investigation', 'بحث'), refactor: L('refactor', 'إعادة هيكلة') };

  const project = {
    name: 'nile-bookings', root: '~/code/nile-bookings', kind: 'brownfield', branch: 'main', upstream: L('up to date with origin/main', 'متزامن مع origin/main'),
    shared: false, readiness: 'ready', stack: 'Laravel 11 · Vue 3 · PostgreSQL 16 · Redis', memory: { current: 64, care: 3 }
  };

  // Agents on this machine (detect) and their link to this project (settings + bootstrap block).
  const agents = [
    { id: 'codex', name: 'Codex', support: L('Supported', 'مدعوم'), version: 'codex 0.64.0 · codex-acp 2.6.1', installed: true, signedIn: true,
      account: L('Signed in with ChatGPT', 'مسجّل الدخول عبر ChatGPT'), control: L('Managed: the console starts, stops and resumes it', 'مُدار: الكونسول يبدأه ويوقفه ويستأنفه'),
      project: { enabled: true, file: 'AGENTS.md', block: L('Bootstrap block current', 'كتلة الإعداد محدّثة'), mode: 'workspace-write', modeLabel: L('Can edit files in the project', 'يعدّل ملفات المشروع') } },
    { id: 'claude', name: 'Claude Code', support: L('Experimental', 'تجريبي'), version: 'claude 2.1.240', installed: true, signedIn: true,
      account: L('claude.ai subscription', 'اشتراك claude.ai'), control: L('Your own terminal session: the console sends messages to it', 'جلستك في نافذة الأوامر: الكونسول يرسل إليها الرسائل'),
      project: { enabled: true, file: 'CLAUDE.md', block: L('Bootstrap block current', 'كتلة الإعداد محدّثة'), channel: 'connected', lastHook: '2 min' } }
  ];

  const items = [
    { id: 'PF-0042', title: L('Arabic invoice PDF with correct right-to-left totals', 'فاتورة PDF بالعربية بإجماليات صحيحة من اليمين لليسار'), type: 'feature', scope: 'bounded', station: 'change', state: 'working', pct: 58, agent: 'codex', updated: '1 min', verify: null, step: L('Editing app/Invoices/PdfRenderer.php', 'يعدّل app/Invoices/PdfRenderer.php') },
    { id: 'PF-0045', title: L('Booking reminder e-mails sent twice', 'رسائل تذكير الحجز تصل مرتين'), type: 'bug', scope: 'bounded', station: 'new', state: 'queued', pct: 0, agent: null, updated: '25 min' },
    { id: 'PF-0047', title: L('Show the cancellation fee before confirming', 'عرض رسوم الإلغاء قبل التأكيد'), type: 'change', scope: 'bounded', station: 'new', state: 'queued', pct: 0, agent: null, updated: '25 min' },
    { id: 'PF-0039', title: L('Refund rules for partial stays', 'قواعد الاسترداد للإقامات الجزئية'), type: 'feature', scope: 'architectural', station: 'decide', state: 'you', pct: 34, agent: 'claude', updated: '14 min', gate: L('Specification review', 'مراجعة المواصفات') },
    { id: 'PF-0044', title: L('Why does the nightly availability sync time out?', 'لماذا تنتهي مهلة مزامنة التوافر الليلية؟'), type: 'investigation', scope: 'spike', station: 'understand', state: 'agent', pct: 20, agent: null, updated: '3 h' },
    { id: 'PF-0041', title: L('Hotel search returns closed hotels', 'البحث يعرض فنادق مغلقة'), type: 'bug', scope: 'bounded', station: 'verify', state: 'fail', pct: 80, agent: null, updated: '40 min', verify: { id: 'V-003', ok: false, cmd: 'php artisan test --filter=HotelSearch' } },
    { id: 'PF-0036', title: L('Move price rounding into one service', 'نقل تقريب الأسعار إلى خدمة واحدة'), type: 'refactor', scope: 'bounded', station: 'remember', state: 'agent', pct: 90, agent: null, updated: '2 h', verify: { id: 'V-002', ok: true, cmd: 'php artisan test' } },
    { id: 'PF-0033', title: L('Guest phone numbers in international format', 'أرقام هواتف الضيوف بالصيغة الدولية'), type: 'change', scope: 'bounded', station: 'done', state: 'done', pct: 100, agent: null, updated: '1 d', verify: { id: 'V-001', ok: true, cmd: 'php artisan test' } },
    { id: 'PF-0031', title: L('Payment webhook retries', 'إعادة محاولات إشعارات الدفع'), type: 'feature', scope: 'bounded', station: 'done', state: 'done', pct: 100, agent: null, updated: '2 d', verify: { id: 'V-004', ok: true, cmd: 'php artisan test' } },
    { id: 'PF-0046', title: L('Upgrade to Laravel 11.31', 'الترقية إلى Laravel 11.31'), type: 'change', scope: 'bounded', station: 'understand', state: 'held', pct: 12, agent: null, updated: '1 d' }
  ];

  // One session per checkout today (SESSION_ACTIVE). Lanes would allow more; they ship disabled.
  const sessions = [
    { id: 's-codex-1', agent: 'codex', item: 'PF-0042', where: L('Main checkout', 'النسخة الرئيسية'), branch: 'main', status: 'working', since: '12 min', mode: 'workspace-write',
      now: L('Editing app/Invoices/PdfRenderer.php', 'يعدّل app/Invoices/PdfRenderer.php'),
      activity: [
        { t: '12:41', k: 'turn', text: L('Turn started: implement the RTL totals table', 'بدأ دور: تنفيذ جدول الإجماليات من اليمين لليسار') },
        { t: '12:42', k: 'tool', text: L('Read resources/views/invoices/pdf.blade.php', 'قرأ resources/views/invoices/pdf.blade.php') },
        { t: '12:44', k: 'tool', text: L('Searched “number_format” in app/', 'بحث عن «number_format» في app/') },
        { t: '12:47', k: 'perm', text: L('Allowed once: php artisan test --filter=InvoicePdf', 'سُمح مرة واحدة: php artisan test --filter=InvoicePdf') },
        { t: '12:51', k: 'tool', text: L('Editing app/Invoices/PdfRenderer.php', 'يعدّل app/Invoices/PdfRenderer.php') }
      ],
      rules: [{ kind: 'run-to-finish', text: L('Run to finish (bounded work)', 'تشغيل حتى النهاية (عمل محدود)') }, { kind: 'read-only', text: L('Read-only commands in the project', 'أوامر القراءة فقط داخل المشروع') }] },
    { id: 's-claude-1', agent: 'claude', item: 'PF-0039', where: L('Your terminal', 'نافذة الأوامر لديك'), branch: 'main', status: 'connected', since: '48 min', mode: null,
      now: L('Waiting: specification sent for your review', 'ينتظر: أُرسلت المواصفات لمراجعتك'),
      activity: [
        { t: '12:05', k: 'turn', text: L('Wrote the specification for partial-stay refunds', 'كتب مواصفات استرداد الإقامات الجزئية') },
        { t: '12:20', k: 'gate', text: L('Requested specification review', 'طلب مراجعة المواصفات') }
      ], rules: [] }
  ];

  const queue = { id: 'Q-3', provider: 'codex', pauseAfterEach: false, state: 'running',
    tasks: [{ item: 'PF-0042', state: 'working', attempt: 1 }, { item: 'PF-0045', state: 'queued' }, { item: 'PF-0047', state: 'queued' }] };

  const worktrees = [
    { path: '~/code/nile-bookings', branch: 'main', kind: L('Main checkout', 'النسخة الرئيسية'), changed: 4, note: L('4 files changed (PF-0042)', '4 ملفات تغيّرت (PF-0042)') },
    { path: '~/code/nile-bookings.lanes/pf-0050', branch: 'yf/pf-0050', kind: L('Lane (parallel, experimental)', 'مسار (متوازٍ، تجريبي)'), changed: 0, disabled: true, note: L('Parallel lanes are off in this release', 'المسارات المتوازية متوقفة في هذا الإصدار') }
  ];

  const permission = { id: 'perm-7', agent: 'codex', item: 'PF-0042', cmd: 'php artisan test --filter=InvoicePdfTest', cwd: '~/code/nile-bookings', left: '4:12',
    why: L('Run the invoice PDF tests', 'تشغيل اختبارات فاتورة PDF') };

  const services = [
    { id: 'db', name: 'PostgreSQL', kind: 'docker-compose', group: 'compose: docker-compose.yml', state: 'running', port: 5432, listening: true, shared: true, trust: 'trusted', cmd: 'docker compose up -d db', cwd: '.', env: ['POSTGRES_PASSWORD'] },
    { id: 'redis', name: 'Redis', kind: 'docker-compose', group: 'compose: docker-compose.yml', state: 'running', port: 6379, listening: true, shared: true, trust: 'trusted', cmd: 'docker compose up -d redis', cwd: '.', env: [] },
    { id: 'api', name: 'API (Laravel)', kind: 'process', group: 'app', state: 'running', port: 8000, listening: true, open: 'http://127.0.0.1:8000', trust: 'trusted', dependsOn: ['db', 'redis'], cmd: 'php artisan serve --port=8000', cwd: '.', env: ['APP_KEY', 'DB_PASSWORD'] },
    { id: 'web', name: 'Web (Vite)', kind: 'process', group: 'app', state: 'running', port: 5173, listening: true, open: 'http://localhost:5173', trust: 'trusted', dependsOn: ['api'], cmd: 'npm run dev', cwd: 'frontend', env: ['VITE_API_URL'] },
    { id: 'worker', name: 'Queue worker', kind: 'process', group: 'app', state: 'stopped', port: null, trust: 'changed', changed: L('command changed: --tries=3 added', 'تغيّر الأمر: أضيف --tries=3'), dependsOn: ['redis'], cmd: 'php artisan queue:work --tries=3', cwd: '.', env: ['REDIS_PASSWORD'] },
    { id: 'mail', name: 'Mailpit', kind: 'process', group: 'tools', state: 'outside', port: 8025, listening: true, open: 'http://localhost:8025', trust: 'never', cmd: 'mailpit', cwd: '.', env: [] }
  ];
  const discovered = [
    { name: 'Scheduler', cmd: 'php artisan schedule:work', from: 'composer.json + app/Console/Kernel.php' },
    { name: 'Storybook', cmd: 'npm run storybook', from: 'frontend/package.json' }
  ];
  const logs = {
    api: ['[12:50:58] 127.0.0.1:53122 GET /api/bookings ........ 41ms', '[12:51:02] 127.0.0.1:53130 POST /api/invoices/118/pdf ... 380ms', '[12:51:09] 127.0.0.1:53131 GET /api/hotels?city=Cairo ... 66ms'],
    web: ['VITE v5.4.2  ready in 612 ms', '➜  Local:   http://localhost:5173/', '12:51:03 [vite] hmr update /src/pages/Invoice.vue'],
    worker: ['Worker stopped. Waiting for trust: the command changed since you trusted it.'],
    db: ['database system is ready to accept connections'], redis: ['Ready to accept connections tcp']
  };

  const verification = [
    { id: 'V-004', item: 'PF-0031', ok: true, cmd: 'php artisan test', at: '2 d' },
    { id: 'V-003', item: 'PF-0041', ok: false, cmd: 'php artisan test --filter=HotelSearch', at: '40 min', summary: L('2 failed: closed hotels still returned', 'فشل 2: الفنادق المغلقة ما زالت تظهر') },
    { id: 'V-002', item: 'PF-0036', ok: true, cmd: 'php artisan test', at: '2 h' },
    { id: 'V-001', item: 'PF-0033', ok: true, cmd: 'php artisan test', at: '1 d' }
  ];

  // Item detail used by the Work Item control (PF-0042 by default).
  const detail = {
    'PF-0042': {
      request: L('Customers in Egypt and the Gulf receive invoices in Arabic. Totals and the VAT line must read right to left, with Arabic-Indic digits as an option.', 'العملاء في مصر والخليج يستلمون الفواتير بالعربية. يجب أن تُقرأ الإجماليات وسطر الضريبة من اليمين لليسار، مع خيار الأرقام العربية الهندية.'),
      criteria: [
        { id: 'AC-001', text: L('Totals table is right-to-left in Arabic invoices', 'جدول الإجماليات من اليمين لليسار في الفواتير العربية'), st: 'pending' },
        { id: 'AC-002', text: L('VAT line shows the rate and amount', 'سطر الضريبة يعرض النسبة والمبلغ'), st: 'pending' },
        { id: 'AC-003', text: L('English invoices are unchanged', 'الفواتير الإنجليزية لا تتغير'), st: 'pending' }
      ],
      trace: [
        { st: 'new', t: '10:02', text: L('Request created from the console', 'أُنشئ الطلب من الكونسول') },
        { st: 'understand', t: '10:09', text: L('Routed: feature, bounded', 'صُنّف: ميزة، محدود') },
        { st: 'understand', t: '10:31', text: L('Discovery checkpoint complete', 'اكتملت نقطة الاستكشاف') },
        { st: 'decide', t: '11:15', text: L('Requirements and 3 acceptance criteria recorded', 'سُجّلت المتطلبات و3 معايير قبول') },
        { st: 'decide', t: '11:40', text: L('Plan checkpoint complete', 'اكتملت نقطة الخطة') },
        { st: 'change', t: '12:41', text: L('Implementation started (queue Q-3, Codex)', 'بدأ التنفيذ (طابور Q-3، Codex)') }
      ],
      files: ['app/Invoices/PdfRenderer.php', 'resources/views/invoices/pdf.blade.php', 'lang/ar/invoices.php', 'tests/Feature/InvoicePdfTest.php'],
      questions: []
    }
  };

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  // One consistent picture per prototype state.
  function scenario(state = 'default') {
    const d = { project: clone(project), agents: clone(agents), items: clone(items), sessions: clone(sessions), queue: clone(queue), worktrees: clone(worktrees),
      permission: null, services: clone(services), discovered: clone(discovered), logs: clone(logs), verification: clone(verification), detail: clone(detail), state, stations: STATIONS };
    if (state === 'empty') {
      d.items = []; d.sessions = []; d.queue = null; d.verification = []; d.services = []; d.discovered = clone(discovered).concat([{ name: 'API (Laravel)', cmd: 'php artisan serve', from: 'artisan' }, { name: 'Web (Vite)', cmd: 'npm run dev', from: 'frontend/package.json' }]);
      d.worktrees = d.worktrees.slice(0, 1); d.worktrees[0].changed = 0; d.worktrees[0].note = L('No changes', 'لا تغييرات');
      d.agents[1].project.enabled = false; d.agents[1].project.channel = 'off';
    }
    if (state === 'approval') {
      d.permission = clone(permission);
      d.sessions[0].status = 'needs-you'; d.sessions[0].now = L('Waiting for your permission: run the invoice tests', 'ينتظر إذنك: تشغيل اختبارات الفاتورة');
      d.items[0].state = 'you'; d.queue.tasks[0].state = 'needs-you';
      d.services.find((s) => s.id === 'worker').state = 'approval';
    }
    if (state === 'blocked') {
      d.sessions[0].status = 'idle'; d.sessions[0].now = L('Usage limit reached. The session stopped; resume when the limit resets.', 'وصل حد الاستخدام. توقفت الجلسة؛ استأنفها عندما يتجدد الحد.');
      d.sessions[0].stopReason = 'usage_limit'; d.items[0].state = 'blocked'; d.queue.state = 'paused'; d.queue.tasks[0].state = 'interrupted';
      d.agents[1].project.channel = 'terminal';
      d.services.find((s) => s.id === 'db').state = 'stopped'; d.services.find((s) => s.id === 'db').listening = false;
      d.services.find((s) => s.id === 'api').state = 'blocked'; d.services.find((s) => s.id === 'api').blockedBy = 'db';
      d.services.find((s) => s.id === 'web').state = 'blocked'; d.services.find((s) => s.id === 'web').blockedBy = 'api';
    }
    if (state === 'failed') {
      d.sessions[0].status = 'crashed'; d.sessions[0].now = L('Session crashed: codex-acp exited (code 1)', 'تعطلت الجلسة: انتهى codex-acp (الرمز 1)');
      d.items[0].state = 'fail'; d.queue.state = 'paused'; d.queue.tasks[0].state = 'failed';
      d.verification.unshift({ id: 'V-005', item: 'PF-0042', ok: false, cmd: 'php artisan test --filter=InvoicePdfTest', at: 'now', summary: L('1 failed: AC-003 English totals moved', 'فشل 1: تغيّر موضع الإجماليات الإنجليزية') });
      d.items[0].verify = { id: 'V-005', ok: false, cmd: 'php artisan test --filter=InvoicePdfTest' };
      const web = d.services.find((s) => s.id === 'web'); web.state = 'failed'; web.listening = false; web.exit = 1;
      d.logs.web = ['VITE v5.4.2', 'error when starting dev server:', 'Error: Port 5173 is already in use', 'npm ERR! code 1'];
    }
    return d;
  }

  // What exists today vs what a direction proposes (see ../capabilities.md for file references).
  const CAP = {
    'agent.detect': ['exists', 'Detect installed Codex / Claude Code with versions and sign-in'],
    'agent.install': ['exists', 'Install, sign in and verify Codex from the console'],
    'agent.connect': ['exists', 'Per-project agent choice and bootstrap block (AGENTS.md / CLAUDE.md); Claude connect opens a terminal'],
    'session.start': ['exists', 'Start a Codex session (Claude runs in your terminal)'],
    'session.stop': ['exists', 'Stop turn / End session (Codex only)'],
    'session.resume': ['exists', 'Resume a past Codex session'],
    'session.continue': ['exists', 'Continue sends a “go on” message'],
    'session.multi': ['engineering', 'Several sessions per agent needs parallel lanes (off in 1.5) — one session per checkout today'],
    'session.steer': ['exists', 'Send a message to the running session (chat)'],
    'session.stale': ['proposed', 'Derive “stale / unresponsive” from the last event time (UI only)'],
    'perm.decide': ['exists', 'Allow once / Allow for this session / Deny with auto-deny wait'],
    'perm.rules': ['exists', 'Session rules incl. Run to finish, with Stop (PF-0195)'],
    'queue.run': ['exists', 'Sequential queue: pause, cancel, switch provider, retry, skip, reorder'],
    'queue.parallel': ['engineering', 'Parallel lanes exist behind YALLAFLOW_EXPERIMENTAL_PARALLEL; off by default'],
    'merge.auto': ['engineering', 'Automated merge ships disabled; Review & merge shows readiness and steps to merge by hand'],
    'item.assign': ['engineering', 'Per-item agent assignment does not exist (agent is per project or per run)'],
    'item.diff': ['engineering', 'No diff view; only changed file paths'],
    'item.branch': ['proposed', 'Show branch / worktree on the item (data exists on lanes and the project)'],
    'item.actions': ['exists', 'Activate, advance, revise, answer, hold, resume, close, reopen'],
    'item.gate': ['exists', 'Approve / request changes with a note and an explicit tick'],
    'item.drawer': ['proposed', 'Quick-look side drawer (the item page exists)'],
    'run.lifecycle': ['exists', 'Start, stop, restart; Start all / Stop all; dependsOn order'],
    'run.trust': ['exists', 'Trust bound to the definition hash; approval card shows command, folder, env names'],
    'run.discover': ['exists', 'Discovery and suggestions; saved services start untrusted'],
    'run.logs': ['exists', 'Last 200 lines on demand with Refresh'],
    'run.liveLogs': ['engineering', 'Live streaming / merged log view needs a server stream'],
    'run.open': ['exists', 'Open the app link of a running service'],
    'run.shared': ['exists', 'Shared services are never stopped by Stop project'],
    'run.staged': ['proposed', 'Stage config edits behind a diff with one Apply (edit exists today, one at a time)'],
    'nav.pending': ['exists', 'Needs you panel (gates, questions, permissions, commands, failures)'],
    'metric.duration': ['engineering', 'Run duration / time per station are not sent to the console']
  };
  function cap(key) { const c = CAP[key]; return c ? { level: c[0], note: c[1] } : { level: 'proposed', note: '' }; }

  window.YF = { L, STATIONS, STATE, TYPE, scenario, cap, CAP };
})();
