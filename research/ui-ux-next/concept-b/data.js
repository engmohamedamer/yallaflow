/* Concept B — local fixture additions (research only, PF-0189). Fictional data. */
(function () {
  'use strict';
  const T = (en, ar) => ({ en, ar });

  /* Agent swimlane timeline for Mizan, today. Minutes from 08:00; "now" = 10:42 (162). */
  const timeline = {
    start: '08:00', span: 180, now: 162,
    ticks: ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00'],
    rows: [
      { id: 'S-31', provider: 'codex', item: 'PF-0241', state: 'working', segs: [{ st: 0, a: 122, b: 126 }, { st: 2, a: 126, b: 154 }, { tone: 'you', a: 154, b: 162, label: T('permission', 'إذن') }] },
      { id: 'L-4', provider: 'codex', item: 'PF-0242', state: 'working', segs: [{ st: 0, a: 140, b: 151 }, { st: 2, a: 151, b: 162 }] },
      { id: 'S-30', provider: 'codex', item: 'PF-0240', state: 'done', segs: [{ st: 3, a: 92, b: 109 }, { st: 4, a: 109, b: 137 }] },
      { id: 'S-28', provider: 'codex', item: 'PF-0244', state: 'failed', segs: [{ st: 2, a: 58, b: 104 }, { st: 3, a: 104, b: 121 }, { tone: 'fail', a: 121, b: 125, label: T('V-016 ✕', 'V-016 ✕') }] },
      { id: 'L-3', provider: 'claude', item: 'PF-0237', state: 'blocked', segs: [{ st: 2, a: 40, b: 78 }, { st: 3, a: 78, b: 101 }, { tone: 'fail', a: 101, b: 162, hatch: true, label: T('merge blocked · 2 conflicts', 'الدمج متوقف · تعارضان') }] },
      { id: 'L-2', provider: 'codex', item: 'PF-0236', state: 'done', segs: [{ st: 2, a: 24, b: 60 }, { st: 3, a: 60, b: 98 }, { tone: 'ok', a: 98, b: 102, label: T('ready', 'جاهزة') }] },
      { id: 'S-29', provider: 'claude', item: 'PF-0239', state: 'interrupted', segs: [{ st: 2, a: 6, b: 42 }, { tone: 'mute', a: 42, b: 162, hatch: true, label: T('stopped · usage limit', 'متوقف · حد الاستخدام') }] }
    ]
  };

  /* Event log (newest last). lvl: ok | fail | you | work | info */
  const events = [
    { at: '10:02:11', lvl: 'work', src: 'S-31', text: T('session started on PF-0241 (Codex, asks before commands)', 'بدأت الجلسة على PF-0241 (Codex، يستأذن قبل الأوامر)') },
    { at: '10:05:40', lvl: 'ok', src: 'PF-0241', text: T('checkpoint completed: context-discovery', 'اكتملت نقطة التحقق: اكتشاف السياق') },
    { at: '10:17:02', lvl: 'ok', src: 'PF-0240', text: T('V-015 passed · 22/22 tests', 'نجح V-015 · ‏22/22 اختبارًا') },
    { at: '10:21:36', lvl: 'fail', src: 'PF-0244', text: T('V-016 failed · 2 of 148 tests', 'فشل V-016 · اختباران من 148') },
    { at: '10:24:18', lvl: 'you', src: 'PF-0238', text: T('specification gate opened — waiting for your decision', 'فُتحت بوابة المواصفات — بانتظار قرارك') },
    { at: '10:31:09', lvl: 'ok', src: 'PF-0241', text: T('plan steps 1–2 done · tests pass', 'اكتملت الخطوتان 1–2 من الخطة · الاختبارات ناجحة') },
    { at: '10:34:52', lvl: 'you', src: 'S-31', text: T('permission requested: php artisan migrate --database=testing', 'طلب إذن: php artisan migrate --database=testing') },
    { at: '10:37:30', lvl: 'info', src: 'PF-0240', text: T('knowledge candidate proposed for CTX-0047', 'اقتراح معرفة مرتبط بـ CTX-0047') },
    { at: '10:41:07', lvl: 'fail', src: 'queue', text: T('service "Queue worker" exited (code 1): Redis connection refused', 'خدمة «عامل الطابور» توقفت (الرمز 1): تعذّر الاتصال بـ Redis') },
    { at: '10:42:03', lvl: 'work', src: 'L-4', text: T('lane-4 started implementation on PF-0242', 'بدأت lane-4 التنفيذ على PF-0242') }
  ];

  /* PF-0238 specification gate */
  const gate = {
    id: 'PF-0238', kind: T('Specification', 'المواصفات'),
    summary: T('Show dashboard totals in each branch’s own currency, and a converted grand total in the company’s base currency, using the exchange rate stored on each invoice.',
      'عرض إجماليات لوحة التحكم بعملة كل فرع، مع إجمالي عام محوَّل إلى العملة الأساسية للشركة باستخدام سعر الصرف المحفوظ في كل فاتورة.'),
    sections: [
      { h: T('Scope', 'النطاق'), p: T('Dashboard widgets “Revenue”, “Outstanding” and “Collected”. Reports are out of scope.', 'عناصر «الإيرادات» و«المستحقات» و«المحصّل» في لوحة التحكم. التقارير خارج النطاق.') },
      { h: T('Data', 'البيانات'), p: T('No migration. Uses invoices.exchange_rate (already stored, CTX-0052).', 'لا ترحيل. يستخدم invoices.exchange_rate (محفوظ بالفعل، CTX-0052).') },
      { h: T('Risk', 'المخاطر'), p: T('Financial correctness across branches — classified Large; rounding follows the currency’s decimals.', 'صحة مالية عبر الفروع — مصنّفة كبيرة؛ التقريب يتبع خانات العملة العشرية.') }
    ],
    criteria: [
      { id: 'AC-001', text: T('Each branch total is shown in that branch’s currency', 'يظهر إجمالي كل فرع بعملة ذلك الفرع') },
      { id: 'AC-002', text: T('The grand total uses each invoice’s stored rate, not today’s rate', 'الإجمالي العام يستخدم السعر المحفوظ في كل فاتورة وليس سعر اليوم') },
      { id: 'AC-003', text: T('KWD and BHD totals keep 3 decimal places', 'إجماليات KWD وBHD تحتفظ بثلاث خانات عشرية') }
    ],
    question: T('Open question answered: owners want the grand total in SAR by default (Q-004).', 'سؤال مُجاب: يريد المالكون الإجمالي العام بالريال افتراضيًا (Q-004).')
  };

  /* Checkpoint trace for PF-0241 (waterfall over two days). Positions in % of the track. */
  const trace = [
    { st: 0, cp: 'INTAKE', label: T('Request received · 2 sources', 'استلام الطلب · مصدران'), a: 0, b: 4, at: 'Mon 09:58', who: 'you' },
    { st: 0, cp: 'CURRENT_BEHAVIOR', label: T('Context discovered · 14 tests read', 'اكتشاف السياق · قراءة 14 اختبارًا'), a: 4, b: 16, at: 'Mon 10:12', who: 'codex' },
    { st: 1, cp: 'REQUESTED_DELTA', label: T('Requirements REQ-001, REQ-002', 'المتطلبات REQ-001 وREQ-002'), a: 16, b: 24, at: 'Mon 10:50', who: 'codex' },
    { st: 1, cp: 'PLAN', label: T('Plan approved with a note', 'اعتماد الخطة مع ملاحظة'), a: 24, b: 38, at: 'Mon 11:40', who: 'you', gate: true },
    { st: 2, cp: 'IMPLEMENTATION', label: T('Steps 1–2 · RefundLine, ledger posting', 'الخطوتان 1–2 · RefundLine وقيد الدفتر'), a: 52, b: 80, at: 'Tue 10:31', who: 'codex' },
    { st: 3, cp: 'V-014', label: T('V-014 · 11/11 passed', 'V-014 · ‏11/11 ناجح'), a: 80, b: 84, at: 'Tue 10:22', who: 'codex', ok: true },
    { st: 2, cp: 'IMPLEMENTATION', label: T('Step 3 · credit-note numbering', 'الخطوة 3 · ترقيم إشعار الدائن'), a: 84, b: 100, at: T('now', 'الآن'), who: 'codex', live: true }
  ];

  /* Recorded handoff for the interrupted S-29 */
  const handoff = {
    session: 'S-29', item: 'PF-0239', stoppedAt: '08:42', back: '14:00',
    lines: [
      'PRIMARY UNRESOLVED OBJECTIVE  Export statements as PDF (PF-0239)',
      'STAGE                         IMPLEMENTATION · plan step 2 of 4',
      'LAST CHECKPOINT               implementation: StatementPdf view + RTL fonts (08:39)',
      'WORKING TREE                  3 files changed, kept as they are',
      'NEXT VALID ACTION             finish StatementPdfController@download, then verify'
    ]
  };

  /* Approvals tray (everything waiting for the human, across projects) */
  const approvals = [
    { kind: 'gate', id: 'PF-0238', project: 'Mizan', text: T('Specification ready for your decision', 'المواصفات جاهزة لقرارك'), go: ['item', 'approval'], age: T('18 min', '18 دقيقة') },
    { kind: 'perm', id: 'S-31', project: 'Mizan', text: T('Codex asks to run php artisan migrate --database=testing', 'يطلب Codex تشغيل php artisan migrate --database=testing'), go: ['chat', 'working'], age: T('8 min', '8 دقائق') },
    { kind: 'cmd', id: 'redis', project: 'Mizan', text: T('Redis command changed — approve the exact command', 'تغيّر أمر Redis — وافق على الأمر بالضبط'), go: ['services', 'services'], age: T('1 h', 'ساعة') },
    { kind: 'draft', id: 'PF-0001', project: 'Souq Basket', text: T('Project-understanding draft to review', 'مسودة فهم المشروع للمراجعة'), go: ['onboarding', 'default', { flow: 'existing', step: 3 }], age: T('1 d', 'يوم') }
  ];

  /* Draft facts shown in the existing-project onboarding review */
  const draftFacts = [
    { id: 'F-01', area: T('Architecture', 'المعمارية'), text: T('Laravel 10 monolith; Vue 2 storefront in resources/js/shop.', 'تطبيق Laravel 10 موحّد؛ واجهة المتجر Vue 2 في resources/js/shop.'), st: 'confirmed', ev: 'composer.json' },
    { id: 'F-02', area: T('Data', 'البيانات'), text: T('MySQL via Docker Compose; carts expire after 7 days (scheduled job).', 'MySQL عبر Docker Compose؛ تنتهي السلال بعد 7 أيام (مهمة مجدولة).'), st: 'confirmed', ev: 'app/Console/Kernel.php' },
    { id: 'F-03', area: T('Business rules', 'قواعد العمل'), text: T('Free delivery above 200 SAR, configured per city.', 'توصيل مجاني فوق 200 ريال، يُضبط لكل مدينة.'), st: 'inferred', ev: 'config/shipping.php' },
    { id: 'F-04', area: T('Integrations', 'التكاملات'), text: T('Payment SDK under vendor-custom/ — behaviour not inspected.', 'مكتبة الدفع في vendor-custom/ — لم يُفحص سلوكها.'), st: 'unresolved', ev: 'vendor-custom/paygate' },
    { id: 'F-05', area: T('Testing', 'الاختبار'), text: T('PHPUnit, 212 tests; no browser tests.', 'PHPUnit، ‏212 اختبارًا؛ لا اختبارات متصفح.'), st: 'confirmed', ev: 'phpunit.xml' }
  ];

  const shortcuts = [
    ['g h', T('Home — all projects', 'الرئيسية — كل المشاريع')], ['g w', T('Project workspace', 'مساحة عمل المشروع')], ['g b', T('Board & list', 'اللوحة والقائمة')],
    ['g a', T('Agent execution center', 'مركز تشغيل الوكلاء')], ['g v', T('Testing & verification', 'الاختبار والتحقق')], ['c', T('Create work', 'إنشاء مهمة')],
    ['n', T('Open the approvals tray', 'فتح درج الموافقات')], ['/', T('Focus the agent composer', 'التركيز على مُدخل الوكيل')], ['?', T('This list', 'هذه القائمة')], ['Esc', T('Close menus and dialogs', 'إغلاق القوائم والنوافذ')]
  ];

  window.YFB = { timeline, events, gate, trace, handoff, approvals, draftFacts, shortcuts };
})();
