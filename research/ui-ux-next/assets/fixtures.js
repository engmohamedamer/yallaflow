/* YallaFlow — next-generation console research (PF-0189).
 * FIXTURE DATA ONLY. Fictional projects, people and code. No real project, credential or
 * backend is used. Every bilingual string is { en, ar }; Arabic uses a middle register.
 * Shared by concept-a, concept-b and concept-c so the three concepts show the same product. */
(function () {
  'use strict';
  const T = (en, ar) => ({ en, ar });

  const stations = [
    { key: 'understand', name: T('Understand', 'الفهم'), gives: T('the context', 'السياق'), stages: ['INTAKE', 'CURRENT_BEHAVIOR'] },
    { key: 'decide', name: T('Decide', 'القرار'), gives: T('the plan', 'الخطة'), stages: ['REQUESTED_DELTA', 'SPECIFICATION', 'PLAN'] },
    { key: 'change', name: T('Change', 'التغيير'), gives: T('the code', 'الكود'), stages: ['IMPLEMENTATION'] },
    { key: 'verify', name: T('Verify', 'التحقق'), gives: T('the proof', 'الدليل'), stages: ['VERIFICATION', 'CONVERGENCE'] },
    { key: 'remember', name: T('Remember', 'التذكّر'), gives: T('the knowledge', 'المعرفة'), stages: ['KNOWLEDGE_REVIEW'] }
  ];

  // state: you (waiting for you) · fail · active (agent working) · paused (interrupted) · queued · new · held · done
  const states = {
    you: { label: T('Waiting for you', 'بانتظارك'), tone: 'you', glyph: '◆' },
    fail: { label: T('Needs a fix', 'تحتاج إصلاحًا'), tone: 'fail', glyph: '✕' },
    active: { label: T('Agent working', 'الوكيل يعمل'), tone: 'active', glyph: '●' },
    paused: { label: T('Interrupted', 'متوقفة مؤقتًا'), tone: 'wait', glyph: '‖' },
    queued: { label: T('Queued', 'في الطابور'), tone: 'wait', glyph: '◷' },
    new: { label: T('New', 'جديدة'), tone: 'new', glyph: '＋' },
    agent: { label: T("Agent's turn", 'دور الوكيل'), tone: 'neutral', glyph: '○' },
    held: { label: T('On hold', 'معلّقة'), tone: 'muted', glyph: '‖' },
    done: { label: T('Done', 'مكتملة'), tone: 'done', glyph: '✓' }
  };

  const projects = [
    { id: 'mizan', name: 'Mizan', desc: T('Accounting & invoicing · Laravel 11 · Vue 3', 'المحاسبة والفواتير · Laravel 11 · Vue 3'), path: '~/work/mizan', kind: 'existing', mode: 'manage', branch: 'main', team: true,
      status: 'you', open: 9, done: 41, needsYou: 3, agent: { provider: 'codex', state: 'working', item: 'PF-0241' }, memory: { facts: 86, care: 4 }, last: T('2 min ago', 'منذ دقيقتين'),
      next: T('Review the specification of PF-0238', 'راجع مواصفات PF-0238') },
    { id: 'rihla', name: 'Rihla', desc: T('Travel booking · Next.js 15 · Postgres', 'حجز الرحلات · Next.js 15 · Postgres'), path: '~/work/rihla', kind: 'existing', mode: 'manage', branch: 'feature/loyalty', team: false,
      status: 'fail', open: 5, done: 18, needsYou: 1, agent: { provider: 'claude', state: 'idle', item: null }, memory: { facts: 52, care: 11 }, last: T('3 h ago', 'منذ 3 ساعات'),
      next: T('Verification failed on PF-0112', 'فشل التحقق في PF-0112') },
    { id: 'souq', name: 'Souq Basket', desc: T('Existing storefront — understanding in progress', 'متجر قائم — فهم المشروع جارٍ'), path: '~/clients/souq-basket', kind: 'existing', mode: 'manage', branch: 'main', team: false,
      status: 'setup', open: 1, done: 0, needsYou: 1, agent: { provider: 'codex', state: 'idle', item: 'PF-0001' }, memory: { facts: 0, care: 0 }, last: T('yesterday', 'أمس'),
      next: T('Review the project-understanding draft', 'راجع مسودة فهم المشروع') },
    { id: 'nawa', name: 'Nawa', desc: T('New project — not started', 'مشروع جديد — لم يبدأ بعد'), path: '~/work/nawa', kind: 'new', mode: 'manage', branch: 'main', team: false,
      status: 'empty', open: 0, done: 0, needsYou: 0, agent: null, memory: { facts: 0, care: 0 }, last: T('just created', 'أُنشئ الآن'),
      next: T('Describe the first piece of work', 'صِف أول مهمة') },
    { id: 'ledger-api', name: 'Ledger API', desc: T("Team's payments service — monitor only", 'خدمة المدفوعات للفريق — متابعة فقط'), path: '~/team/ledger-api', kind: 'existing', mode: 'monitor', branch: 'main', team: true,
      status: 'ok', open: 3, done: 77, needsYou: 0, agent: null, memory: { facts: 120, care: 0 }, last: T('5 days ago', 'منذ 5 أيام'),
      next: T('Nothing needs you', 'لا شيء بانتظارك') }
  ];

  // The main project's work items (Mizan).
  const items = [
    { id: 'PF-0241', title: T('Partial refunds on paid invoices', 'استرداد جزئي للفواتير المدفوعة'), type: 'feature', scope: 'bounded', station: 2, stage: 'IMPLEMENTATION', state: 'active', completion: 52,
      agent: 'codex', last: T('now', 'الآن'), sources: 2, next: T('The agent is implementing step 3 of 5 of the plan.', 'الوكيل ينفّذ الخطوة 3 من 5 في الخطة.') },
    { id: 'PF-0238', title: T('Multi-currency totals on the dashboard', 'إجماليات بعدة عملات في لوحة التحكم'), type: 'feature', scope: 'architectural', station: 1, stage: 'SPECIFICATION', state: 'you', completion: 30,
      agent: null, last: T('18 min ago', 'منذ 18 دقيقة'), sources: 1, gate: 'specification', next: T('The specification waits for your review and decision.', 'المواصفات بانتظار مراجعتك وقرارك.') },
    { id: 'PF-0244', title: T('Rounding error in VAT for 3-decimal currencies', 'خطأ تقريب في الضريبة للعملات ذات 3 خانات عشرية'), type: 'bug', scope: 'bounded', station: 3, stage: 'VERIFICATION', state: 'fail', completion: 66,
      agent: 'codex', last: T('41 min ago', 'منذ 41 دقيقة'), sources: 0, next: T('Verification failed: 2 of 148 tests. Ask the agent to fix them.', 'فشل التحقق: اختباران من 148. اطلب من الوكيل إصلاحهما.') },
    { id: 'PF-0239', title: T('Export statements as PDF', 'تصدير كشوف الحساب بصيغة PDF'), type: 'feature', scope: 'bounded', station: 2, stage: 'IMPLEMENTATION', state: 'paused', completion: 48,
      agent: 'claude', last: T('2 h ago', 'منذ ساعتين'), sources: 1, next: T('Claude Code stopped mid-step. Resume from the recorded state.', 'توقف Claude Code في منتصف خطوة. تابع من آخر حالة مسجّلة.') },
    { id: 'PF-0242', title: T('Customer can download receipts in Arabic', 'العميل يحمّل الإيصالات بالعربية'), type: 'change', scope: 'bounded', station: 0, stage: 'CURRENT_BEHAVIOR', state: 'queued', completion: 8,
      agent: 'codex', last: T('queued 10 min ago', 'في الطابور منذ 10 دقائق'), sources: 0, next: T('Second in the queue. Starts when PF-0241 is done.', 'الثانية في الطابور. تبدأ بعد اكتمال PF-0241.') },
    { id: 'PF-0243', title: T('Slow invoice search with 50k rows', 'بطء البحث في الفواتير مع 50 ألف سجل'), type: 'investigation', scope: 'spike', station: 0, stage: 'INTAKE', state: 'new', completion: 0,
      agent: null, last: T('5 min ago', 'منذ 5 دقائق'), sources: 1, next: T('Your agent classifies this request (type and size).', 'سيصنّف الوكيل هذا الطلب (النوع والحجم).') },
    { id: 'PF-0236', title: T('Tenant isolation for reports', 'عزل بيانات المستأجرين في التقارير'), type: 'change', scope: 'architectural', station: 3, stage: 'CONVERGENCE', state: 'agent', completion: 74,
      agent: 'codex', last: T('1 h ago', 'منذ ساعة'), sources: 2, lane: 'lane-2', next: T('Parallel workspace finished. Ready for Review & merge.', 'انتهت مساحة العمل الموازية. جاهزة للمراجعة والدمج.') },
    { id: 'PF-0237', title: T('Recurring invoices skip February', 'الفواتير المتكررة تتخطى شهر فبراير'), type: 'bug', scope: 'bounded', station: 3, stage: 'VERIFICATION', state: 'agent', completion: 80,
      agent: 'claude', last: T('1 h ago', 'منذ ساعة'), sources: 0, lane: 'lane-3', conflict: true, next: T('Merge blocked: 2 files conflict with main.', 'الدمج متوقف: ملفان متعارضان مع main.') },
    { id: 'PF-0240', title: T('Audit log for payment edits', 'سجل تدقيق لتعديلات المدفوعات'), type: 'feature', scope: 'bounded', station: 4, stage: 'KNOWLEDGE_REVIEW', state: 'agent', completion: 92,
      agent: 'codex', last: T('25 min ago', 'منذ 25 دقيقة'), sources: 0, next: T('Saving what was learned to project memory.', 'حفظ ما تم تعلّمه في ذاكرة المشروع.') },
    { id: 'PF-0230', title: T('Supplier ledger reconciliation', 'تسوية دفتر الموردين'), type: 'feature', scope: 'bounded', station: 5, stage: 'DONE', state: 'done', completion: 100, agent: 'codex', last: T('yesterday', 'أمس'), sources: 1, next: T('Delivered, verified and remembered.', 'سُلّمت وتم التحقق منها وحُفظت.') },
    { id: 'PF-0233', title: T('Fix overdue reminder emails', 'إصلاح رسائل تذكير المتأخرات'), type: 'bug', scope: 'bounded', station: 5, stage: 'DONE', state: 'done', completion: 100, agent: 'claude', last: T('2 days ago', 'منذ يومين'), sources: 0, next: T('Delivered, verified and remembered.', 'سُلّمت وتم التحقق منها وحُفظت.') },
    { id: 'PF-0229', title: T('Credit note numbering per branch', 'ترقيم إشعارات الدائن لكل فرع'), type: 'change', scope: 'bounded', station: 5, stage: 'DONE', state: 'done', completion: 100, agent: 'codex', last: T('3 days ago', 'منذ 3 أيام'), sources: 0, next: T('Delivered, verified and remembered.', 'سُلّمت وتم التحقق منها وحُفظت.') },
    { id: 'PF-0235', title: T('Migrate cron jobs to the queue', 'نقل المهام المجدولة إلى الطابور'), type: 'refactor', scope: 'bounded', station: 1, stage: 'PLAN', state: 'held', completion: 34, agent: null, last: T('6 days ago', 'منذ 6 أيام'), sources: 0, next: T('On hold: waiting for the hosting upgrade.', 'معلّقة: بانتظار ترقية الاستضافة.') }
  ];

  const types = { feature: T('Feature', 'ميزة'), bug: T('Bug', 'خلل'), change: T('Change', 'تعديل'), investigation: T('Investigation', 'بحث'), refactor: T('Refactor', 'إعادة هيكلة') };
  const scopes = { bounded: T('Small', 'صغيرة'), architectural: T('Large', 'كبيرة'), spike: T('Exploratory', 'استكشافية') };

  // Detail for PF-0241 (agent working) — used by the Work Item Details screen.
  const detail = {
    id: 'PF-0241',
    request: T('When a customer returns part of an order, accountants must refund only those lines. The invoice stays paid, a credit note is issued, and the ledger balances. Attached: the finance team\'s refund policy (PDF) and a screenshot of the current invoice page.',
      'عندما يعيد العميل جزءًا من الطلب، يجب أن يسترد المحاسب قيمة هذه البنود فقط. تبقى الفاتورة مدفوعة، ويصدر إشعار دائن، ويتوازن دفتر الحسابات. المرفقات: سياسة الاسترداد من فريق المالية (PDF) وصورة لصفحة الفاتورة الحالية.'),
    attachments: [{ name: 'refund-policy-v3.pdf', kind: 'pdf', size: '412 KB', id: 'SRC-0088', text: T('text extracted', 'تم استخراج النص') }, { name: 'invoice-page.png', kind: 'image', size: '238 KB', id: 'SRC-0089', text: T('original kept', 'تم حفظ الأصل') }],
    requirements: [
      { id: 'REQ-001', text: T('Refund selected invoice lines without voiding the invoice', 'استرداد بنود محددة دون إلغاء الفاتورة') },
      { id: 'REQ-002', text: T('Every refund issues a numbered credit note', 'كل استرداد يصدر إشعار دائن مرقّمًا') }
    ],
    criteria: [
      { id: 'AC-001', text: T('Refunding 2 of 5 lines leaves the invoice status “paid”', 'استرداد بندين من خمسة يُبقي حالة الفاتورة «مدفوعة»'), status: 'satisfied', evidence: 'V-014' },
      { id: 'AC-002', text: T('The ledger is balanced after every refund', 'دفتر الحسابات متوازن بعد كل استرداد'), status: 'partial', evidence: 'V-014' },
      { id: 'AC-003', text: T('A credit note PDF is generated in the invoice language', 'يُنشأ ملف PDF لإشعار الدائن بلغة الفاتورة'), status: 'not-assessed' },
      { id: 'AC-004', text: T('A refund cannot exceed the line amount', 'لا يمكن أن يتجاوز الاسترداد قيمة البند'), status: 'satisfied', evidence: 'V-014' }
    ],
    checkpoints: [
      { station: 0, label: T('Context discovered', 'تم اكتشاف السياق'), summary: T('Read InvoiceService, LedgerPosting and 14 related tests. Refund logic does not exist yet.', 'تمت قراءة InvoiceService وLedgerPosting و14 اختبارًا مرتبطًا. منطق الاسترداد غير موجود بعد.'), at: T('Mon 10:12', 'الإثنين 10:12') },
      { station: 1, label: T('Plan approved', 'تمت الموافقة على الخطة'), summary: T('5 steps: model, posting, credit-note numbering, PDF, UI. Approved by you with a note.', '5 خطوات: النموذج، القيد، ترقيم الإشعار، PDF، الواجهة. وافقت عليها مع ملاحظة.'), at: T('Mon 11:40', 'الإثنين 11:40') },
      { station: 2, label: T('Implementing — step 3 of 5', 'التنفيذ — الخطوة 3 من 5'), summary: T('Credit-note numbering per branch, reusing the sequence from PF-0229.', 'ترقيم إشعارات الدائن لكل فرع، بإعادة استخدام التسلسل من PF-0229.'), at: T('now', 'الآن') }
    ],
    plan: [
      { t: T('RefundLine model and migration', 'نموذج RefundLine والترحيل'), done: true },
      { t: T('Ledger posting for partial refunds', 'قيد دفتر الحسابات للاسترداد الجزئي'), done: true },
      { t: T('Credit-note numbering per branch', 'ترقيم إشعار الدائن لكل فرع'), now: true },
      { t: T('Credit-note PDF in the invoice language', 'PDF الإشعار بلغة الفاتورة') },
      { t: T('Refund dialog on the invoice page', 'نافذة الاسترداد في صفحة الفاتورة') }
    ],
    files: [{ path: 'app/Models/RefundLine.php', add: 64, del: 0 }, { path: 'app/Services/LedgerPosting.php', add: 41, del: 7 }, { path: 'database/migrations/2026_11_24_create_refund_lines.php', add: 38, del: 0 }, { path: 'app/Services/CreditNoteNumber.php', add: 22, del: 3 }, { path: 'tests/Feature/PartialRefundTest.php', add: 117, del: 0 }],
    questions: [{ id: 'Q-002', q: T('Should a refund on a closed fiscal period post to the current period?', 'هل يُقيَّد الاسترداد في فترة مالية مغلقة على الفترة الحالية؟'), a: T('Yes — current period, with a note referencing the original invoice.', 'نعم — على الفترة الحالية، مع ملاحظة تشير إلى الفاتورة الأصلية.') }],
    memoryUsed: ['CTX-0031', 'CTX-0047', 'CTX-0052']
  };

  // Agent conversation on PF-0241 (Codex, working; one permission waiting).
  const chat = [
    { who: 'user', at: '10:02', text: T('Work on PF-0241 to the end: understand, plan, implement, verify and finish. Stop only when you need a decision only I can make.', 'اعمل على PF-0241 حتى النهاية: افهم، خطّط، نفّذ، تحقّق ثم أنهِ. توقف فقط إذا احتجت قرارًا لا يتخذه غيري.') },
    { who: 'agent', at: '10:03', text: T('Starting with YallaFlow guide for PF-0241. Project memory says ledger postings must stay balanced per branch (CTX-0047), so refunds will post through LedgerPosting rather than raw inserts.', 'أبدأ بإرشادات YallaFlow للمهمة PF-0241. ذاكرة المشروع تقول إن قيود الدفتر يجب أن تبقى متوازنة لكل فرع (CTX-0047)، لذلك ستُقيَّد المبالغ المستردة عبر LedgerPosting وليس بإدخال مباشر.') },
    { who: 'steps', items: [
      { kind: 'read', text: 'app/Services/InvoiceService.php', ok: true },
      { kind: 'read', text: 'app/Services/LedgerPosting.php', ok: true },
      { kind: 'run', text: 'yallaflow checkpoint PF-0241 --skill context-discovery --complete', ok: true },
      { kind: 'edit', text: 'app/Models/RefundLine.php  +64', ok: true },
      { kind: 'edit', text: 'app/Services/LedgerPosting.php  +41 −7', ok: true }
    ] },
    { who: 'agent', at: '10:31', text: T('Steps 1–2 are done and their tests pass. Now adding credit-note numbering per branch, reusing the sequence introduced in PF-0229.', 'الخطوتان 1 و2 اكتملتا واختباراتهما ناجحة. أضيف الآن ترقيم إشعارات الدائن لكل فرع، بإعادة استخدام التسلسل الذي أُضيف في PF-0229.') },
    { who: 'permission', at: '10:34', tool: 'php artisan migrate --database=testing', why: T('Run the new migration against the testing database before writing the numbering tests.', 'تشغيل الترحيل الجديد على قاعدة بيانات الاختبار قبل كتابة اختبارات الترقيم.') }
  ];

  const sessions = [
    { id: 'S-31', provider: 'codex', item: 'PF-0241', state: 'working', title: T('Partial refunds', 'الاسترداد الجزئي'), since: T('32 min', '32 دقيقة'), step: T('Waiting for your approval: run a migration', 'بانتظار موافقتك: تشغيل ترحيل'), mode: T('Asks before commands', 'يستأذن قبل الأوامر'), project: 'Mizan' },
    { id: 'S-29', provider: 'claude', item: 'PF-0239', state: 'interrupted', title: T('Statements as PDF', 'كشوف الحساب PDF'), since: T('2 h ago', 'منذ ساعتين'), step: T('Stopped: usage limit reached, back at 14:00', 'توقف: بلغ حد الاستخدام، يعود الساعة 14:00'), project: 'Mizan' },
    { id: 'L-2', provider: 'codex', item: 'PF-0236', state: 'done', title: T('Tenant isolation', 'عزل المستأجرين'), since: T('1 h ago', 'منذ ساعة'), step: T('Finished — ready to review and merge', 'اكتملت — جاهزة للمراجعة والدمج'), lane: true, project: 'Mizan' },
    { id: 'L-3', provider: 'claude', item: 'PF-0237', state: 'blocked', title: T('February recurring invoices', 'فواتير فبراير المتكررة'), since: T('1 h ago', 'منذ ساعة'), step: T('Merge blocked by 2 conflicts', 'الدمج متوقف بسبب تعارضين'), lane: true, project: 'Mizan' },
    { id: 'S-12', provider: 'claude', item: 'PF-0112', state: 'failed', title: T('Loyalty points expiry', 'انتهاء صلاحية نقاط الولاء'), since: T('3 h ago', 'منذ 3 ساعات'), step: T('Verification failed (1 test)', 'فشل التحقق (اختبار واحد)'), project: 'Rihla' }
  ];

  const queue = { id: 'Q-7', provider: 'codex', state: 'running', pauseBetween: false, items: [
    { id: 'PF-0241', state: 'running' }, { id: 'PF-0242', state: 'waiting' }, { id: 'PF-0243', state: 'waiting' } ] };

  const lanes = [
    { id: 'lane-2', item: 'PF-0236', branch: 'yf/lane-2-tenant-isolation', provider: 'codex', state: 'ready', files: 9, add: 312, del: 88, checks: 'pass', tests: '212 / 212' },
    { id: 'lane-3', item: 'PF-0237', branch: 'yf/lane-3-february-recurring', provider: 'claude', state: 'conflict', files: 4, add: 57, del: 12, checks: 'conflict', tests: '148 / 148' },
    { id: 'lane-4', item: 'PF-0242', branch: 'yf/lane-4-arabic-receipts', provider: 'codex', state: 'working', files: 3, add: 40, del: 6, checks: 'running', tests: '—' }
  ];

  const merge = {
    lane: 'lane-3', item: 'PF-0237', target: 'main', base: 'a41f9c2',
    checks: [
      { t: T('Work item is DONE and verified (V-022, 148 tests)', 'المهمة مكتملة وتم التحقق منها (V-022، 148 اختبارًا)'), ok: true },
      { t: T('Knowledge review completed', 'اكتملت مراجعة المعرفة'), ok: true },
      { t: T('No uncommitted files outside the lane', 'لا ملفات غير محفوظة خارج المساحة'), ok: true },
      { t: T('Merges cleanly into main', 'يندمج مع main دون تعارض'), ok: false }
    ],
    files: [
      { path: 'app/Jobs/RecurringInvoiceJob.php', add: 21, del: 6, conflict: true, other: 'PF-0230 · main' },
      { path: 'app/Support/BillingCalendar.php', add: 18, del: 4, conflict: true, other: 'PF-0236 · lane-2' },
      { path: 'tests/Unit/BillingCalendarTest.php', add: 16, del: 2 },
      { path: '.yallaflow/work/PF-0237/progress.yaml', add: 2, del: 0, yf: true }
    ],
    hunk: [
      '  public function nextRunDate(Carbon $from): Carbon',
      '  {',
      '<<<<<<< lane-3 (PF-0237)',
      '      return $from->copy()->addMonthNoOverflow()->day(min($this->day, $from->copy()->addMonthNoOverflow()->daysInMonth));',
      '=======',
      '      return $from->copy()->addMonth()->startOfDay();',
      '>>>>>>> main (PF-0230)',
      '  }'
    ]
  };

  const services = [
    { id: 'web', name: 'Laravel app', cmd: 'php artisan serve --port=8000', port: 8000, state: 'running', approved: true, url: 'http://mizan.localhost:8000', cpu: '3%', since: T('2 h', 'ساعتان'), scope: 'machine' },
    { id: 'vite', name: 'Vite dev server', cmd: 'npm run dev', port: 5173, state: 'running', approved: true, url: 'http://localhost:5173', cpu: '1%', since: T('2 h', 'ساعتان'), scope: 'repo' },
    { id: 'queue', name: 'Queue worker', cmd: 'php artisan queue:work --tries=3', port: null, state: 'failed', approved: true, scope: 'repo',
      log: ['[10:41:07] Processing: App\\Jobs\\SendInvoiceReminder', '[10:41:07] SQLSTATE[HY000] [2002] Connection refused (redis:6379)', '[10:41:07] Worker stopped (exit code 1)'],
      why: T('Redis is not running, so the worker cannot connect.', 'Redis لا يعمل، لذلك لا يستطيع العامل الاتصال.') },
    { id: 'redis', name: 'Redis', cmd: 'docker compose up redis', port: 6379, state: 'stopped', approved: false, scope: 'machine', shared: false, changed: true },
    { id: 'mysql', name: 'MySQL 8 (shared)', cmd: 'docker compose -f ~/infra/compose.yml up mysql', port: 3306, state: 'outside', approved: true, shared: true, scope: 'machine', users: ['Mizan', 'Rihla'] }
  ];

  const verification = [
    { id: 'V-016', item: 'PF-0244', cmd: 'php artisan test --parallel', ok: false, passed: 146, failed: 2, at: T('41 min ago', 'منذ 41 دقيقة'), dur: '1m 52s',
      failures: [{ test: 'VatRoundingTest::three_decimal_currency_rounds_half_up', msg: 'Failed asserting that 0.125 matches expected 0.126.' }, { test: 'InvoiceTotalsTest::kwd_invoice_total', msg: 'Failed asserting that 12.344 matches expected 12.345.' }] },
    { id: 'V-015', item: 'PF-0240', cmd: 'php artisan test --filter=AuditLog', ok: true, passed: 22, failed: 0, at: T('1 h ago', 'منذ ساعة'), dur: '9s' },
    { id: 'V-014', item: 'PF-0241', cmd: 'php artisan test --filter=PartialRefund', ok: true, passed: 11, failed: 0, at: T('20 min ago', 'منذ 20 دقيقة'), dur: '6s' },
    { id: 'V-013', item: 'PF-0236', cmd: 'php artisan test --parallel', ok: true, passed: 212, failed: 0, at: T('1 h ago', 'منذ ساعة'), dur: '2m 10s' },
    { id: 'V-012', item: 'PF-0230', cmd: 'php artisan test --parallel', ok: true, passed: 208, failed: 0, at: T('yesterday', 'أمس'), dur: '2m 04s' }
  ];

  const memory = {
    understanding: { state: 'established', approvedBy: T('Approved by you on 3 Nov', 'وافقت عليه في 3 نوفمبر'), facts: 86, care: 4, coverage: T('412 of 530 files read · 2 areas not inspected', 'تمت قراءة 412 من 530 ملفًا · منطقتان لم تُفحصا') },
    brief: T('Mizan is a multi-branch accounting and invoicing system for small trading companies in the Gulf. Accountants issue invoices, record payments and close fiscal periods; owners see totals per branch.',
      'ميزان نظام محاسبة وفوترة متعدد الفروع لشركات التجارة الصغيرة في الخليج. يصدر المحاسبون الفواتير ويسجلون المدفوعات ويغلقون الفترات المالية، ويرى المالكون الإجماليات لكل فرع.'),
    areas: [
      { key: 'architecture', name: T('Architecture', 'المعمارية'), facts: [
        { id: 'CTX-0031', text: T('Laravel 11 monolith with a Vue 3 SPA under resources/js; API routes in routes/api.php.', 'تطبيق Laravel 11 موحّد مع واجهة Vue 3 في resources/js، ومسارات API في routes/api.php.'), conf: 'confirmed', fresh: 'fresh' },
        { id: 'CTX-0047', text: T('Every ledger posting goes through LedgerPosting and must balance per branch.', 'كل قيد في الدفتر يمر عبر LedgerPosting ويجب أن يتوازن لكل فرع.'), conf: 'confirmed', fresh: 'fresh' },
        { id: 'CTX-0052', text: T('Money is stored as integer minor units with the currency’s decimal places.', 'تُخزَّن المبالغ كأعداد صحيحة بأصغر وحدة حسب خانات العملة العشرية.'), conf: 'confirmed', fresh: 'stale' } ] },
      { key: 'data', name: T('Data', 'البيانات'), facts: [
        { id: 'CTX-0012', text: T('MySQL 8, one schema per tenant, selected by subdomain.', 'MySQL 8، مخطط لكل مستأجر، يُحدَّد حسب النطاق الفرعي.'), conf: 'confirmed', fresh: 'fresh' },
        { id: 'CTX-0019', text: T('Redis holds the queue and the report cache.', 'يحتفظ Redis بالطابور وذاكرة التقارير المؤقتة.'), conf: 'inferred', fresh: 'fresh' } ] },
      { key: 'rules', name: T('Business rules', 'قواعد العمل'), facts: [
        { id: 'CTX-0063', text: T('A closed fiscal period cannot receive new postings.', 'لا تقبل الفترة المالية المغلقة قيودًا جديدة.'), conf: 'confirmed', fresh: 'fresh' },
        { id: 'CTX-0066', text: T('VAT is rounded half-up per line, not per invoice.', 'تُقرَّب الضريبة لأعلى عند النصف لكل بند، وليس لكل فاتورة.'), conf: 'disputed', fresh: 'fresh' } ] },
      { key: 'integrations', name: T('Integrations', 'التكاملات'), facts: [
        { id: 'CTX-0071', text: T('Payments arrive through a Tap Payments webhook (config/services.php).', 'تصل المدفوعات عبر webhook من Tap Payments (config/services.php).'), conf: 'confirmed', fresh: 'stale' },
        { id: 'CTX-0074', text: T('E-invoices are submitted to the tax portal; the client token is read from .env (value never stored).', 'تُرسل الفواتير الإلكترونية إلى بوابة الضرائب، ويُقرأ رمز العميل من ‎.env (القيمة لا تُحفظ أبدًا).'), conf: 'unresolved', fresh: 'unknown' } ] }
    ],
    stack: [
      { name: 'PHP 8.3', from: 'composer.json', basis: 'declared' }, { name: 'Laravel 11', from: 'composer.lock', basis: 'detected' }, { name: 'Vue 3', from: 'package.json', basis: 'declared' },
      { name: 'Vite 5', from: 'vite.config.js', basis: 'detected' }, { name: 'MySQL 8', from: 'docker-compose.yml', basis: 'declared' }, { name: 'Redis 7', from: 'docker-compose.yml', basis: 'declared' }, { name: 'Pest', from: 'composer.json', basis: 'declared' }
    ]
  };

  const digest = [
    { id: 'PF-0240', text: T('passed verification (V-015)', 'نجح التحقق (V-015)'), tone: 'done' },
    { id: 'PF-0244', text: T('verification failed — 2 tests', 'فشل التحقق — اختباران'), tone: 'fail' },
    { id: 'PF-0238', text: T('specification ready for your review', 'المواصفات جاهزة لمراجعتك'), tone: 'you' },
    { id: 'PF-0239', text: T('Claude Code stopped mid-step', 'توقف Claude Code في منتصف خطوة'), tone: 'wait' },
    { id: 'PF-0230', text: T('reached Done', 'اكتملت'), tone: 'done' }
  ];

  const machine = {
    codex: { installed: '0.61.0', adapter: 'codex-acp 2.6.1', signedIn: T('Signed in with ChatGPT', 'مسجّل الدخول عبر ChatGPT'), tested: T('Connection tested 3 min ago', 'تم اختبار الاتصال قبل 3 دقائق'), ok: true },
    claude: { installed: '2.1.4', signedIn: T('Signed in with your Claude subscription', 'مسجّل الدخول باشتراك Claude'), tested: T('Checked when a session starts', 'يُفحص عند بدء الجلسة'), ok: true, experimental: true },
    tools: [{ n: 'Node 22.11', ok: true }, { n: 'Git 2.43', ok: true }, { n: 'Docker 27.1', ok: true }, { n: 'PHP 8.3', ok: true }, { n: 'Composer 2.7', ok: true }]
  };

  const onboarding = {
    newProject: { name: 'Nawa', idea: T('A booking app for independent barbers: clients pick a slot, barbers see their day, reminders go out by WhatsApp.', 'تطبيق حجز للحلاقين المستقلين: يختار العميل موعدًا، ويرى الحلاق جدول يومه، وتُرسل التذكيرات عبر واتساب.'),
      folder: '~/Projects/nawa', stacks: [{ id: 'agent', t: T('Let my agent propose the stack', 'دع الوكيل يقترح التقنيات'), rec: true }, { id: 'laravel', t: T('Laravel + Livewire', 'Laravel + Livewire') }, { id: 'next', t: T('Next.js + Postgres', 'Next.js + Postgres') }] },
    existing: { folder: '~/clients/souq-basket', detected: ['Laravel 10', 'Vue 2', 'MySQL', 'Docker Compose'], files: 1840,
      changes: [{ path: '.yallaflow/', t: T('YallaFlow workspace (new folder)', 'مساحة عمل YallaFlow (مجلد جديد)') }, { path: 'CLAUDE.md', t: T('adds a managed block; your text is kept', 'يضيف كتلة مُدارة؛ يبقى نصك كما هو') }, { path: 'AGENTS.md', t: T('created with a managed block', 'يُنشأ مع كتلة مُدارة') }],
      draft: { facts: 34, unresolved: 3, notInspected: T('2 areas not inspected: legacy/ and the payment SDK', 'منطقتان لم تُفحصا: legacy/ ومكتبة الدفع') } }
  };

  window.YF = { T, stations, states, projects, items, types, scopes, detail, chat, sessions, queue, lanes, merge, services, verification, memory, digest, machine, onboarding,
    user: { name: 'Mariam', initials: 'MA' }, project: projects[0] };
})();
