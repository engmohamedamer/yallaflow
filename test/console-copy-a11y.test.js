// PF-0191 (stage 7): the console's Arabic copy is in the middle register (no heavy colloquial
// markers in the Arabic argument of A()), Review & merge readiness lines from the server read in the
// console's own Arabic, and the shell has a skip link to <main> and its landmarks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../resources/console/app.css', import.meta.url), 'utf8');

// The source text of the first argument of every A( … , … ) call: a string or template literal,
// read with nesting so a template that holds its own ${…} expressions is taken whole.
function literalAt(s, i) {
  const q = s[i];
  if (q !== "'" && q !== '"' && q !== '`') return null;
  let j = i + 1;
  while (j < s.length) {
    const c = s[j];
    if (c === '\\') { j += 2; continue; }
    if (q === '`' && c === '$' && s[j + 1] === '{') {
      let depth = 1; j += 2;
      while (j < s.length && depth) {
        const d = s[j];
        if (d === "'" || d === '"' || d === '`') { const inner = literalAt(s, j); j = inner ? inner.end : j + 1; continue; }
        if (d === '{') depth++; else if (d === '}') depth--;
        j++;
      }
      continue;
    }
    if (c === q) return { text: s.slice(i, j + 1), end: j + 1 };
    j++;
  }
  return null;
}
function arabicArgs(source) {
  const out = [];
  const re = /(^|[^A-Za-z0-9_$.])A\(\s*/g;
  let m;
  while ((m = re.exec(source))) {
    const lit = literalAt(source, m.index + m[0].length);
    if (lit && /[؀-ۿ]/.test(lit.text)) out.push({ line: source.slice(0, m.index).split('\n').length, text: lit.text });
  }
  return out;
}

// Heavy colloquial markers. A word only counts as a whole word (not inside another Arabic word).
const COLLOQUIAL = /(?:^|[^؀-ۿ])(?:ده|دي|بتاع|بتاعك|بتاعة|عشان|علشان|إيه|لسه|مفيش|دلوقتي|عايز|اتنسخ|بإيدك|شغلانة|شغلانات|فولدر)(?:$|[^؀-ۿ])/;
// Explicit exceptions, each with its reason. Keep this list short.
const ALLOW = [
  // (none today)
];

test('Arabic UI copy has no heavy colloquial markers (middle register)', () => {
  const args = arabicArgs(app);
  assert.ok(args.length > 1500, `found only ${args.length} Arabic A() strings`);
  const bad = args.filter((a) => COLLOQUIAL.test(a.text) && !ALLOW.some((x) => a.text.includes(x.text)));
  assert.deepEqual(bad.map((a) => `${a.line}: ${a.text.slice(0, 90)}`), []);
});

test('the colloquial check catches the markers it bans and leaves ordinary words alone', () => {
  for (const s of ["'المشروع ده'", "'اشتراكك بتاعك'", "'لسه مفيش'", "'اتنسخ المسار'", "'ادمج بإيدك'"]) assert.ok(COLLOQUIAL.test(s), s);
  for (const s of ["'هذا المشروع'", "'تم نسخ المسار ✓'", "'ادمج يدويًا'", "'مهام مفتوحة'", "'دليل'", "'الديون'"]) assert.ok(!COLLOQUIAL.test(s), s);
});

test('one term per concept: the glossary forms are used and the replaced ones are gone', () => {
  const ar = arabicArgs(app).map((a) => a.text).join('\n');
  for (const old of ['الترمينال', 'الشات', 'تسطيب', 'السيرفر', 'اتحقّق', 'افتكر']) assert.ok(!ar.includes(old), old);
  for (const term of ['مساحة العمل', 'بانتظارك', 'الوكلاء', 'التحقق', 'الإعدادات', 'المجلد', 'نافذة الأوامر', 'المحادثة']) assert.ok(ar.includes(term), term);
  // the stations use the same verbs everywhere
  assert.match(app, /name: \{ ar: 'تحقّق', en: 'Verify' \}/);
  assert.match(app, /name: \{ ar: 'تذكّر', en: 'Remember' \}/);
});

// The server-message mapping, evaluated from app.js with the language switched.
function serverMap(lang) {
  const start = app.indexOf('  const SERVER_AR = [');
  const end = app.indexOf('  const trHtml = ', start);
  assert.ok(start > 0 && end > start);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const block = app.slice(end, app.indexOf('\n  };', end) + 5);
  return vm.runInNewContext(`${app.slice(start, end)}${block}; ({ tr, trDir, trHtml, serverAr })`, { lang, esc });
}

test('Review & merge readiness lines from the server read in Arabic, keeping ids, branches and paths', () => {
  const { tr, trDir, trHtml, serverAr } = serverMap('ar');
  assert.equal(tr({ text: 'DONE: PF-0004.' }), 'مكتملة (DONE): PF-0004.');
  assert.equal(tr({ text: 'No agent is working in the lane.' }), 'لا يعمل أي وكيل في المسار.');
  assert.equal(tr({ text: 'Conflicts with main: app/a.php, app/b.php.' }), 'يوجد تعارض مع main: app/a.php, app/b.php.');
  assert.equal(tr({ text: 'No conflicts with main @ 1a2b3c4.' }), 'لا يوجد تعارض مع main @ 1a2b3c4.');
  assert.equal(tr({ text: 'Will run on the merged result before main moves: npm test.' }), 'تعمل على نتيجة الدمج قبل تحريك main: npm test.');
  assert.match(tr({ text: 'This repository uses Git filters or merge drivers; YallaFlow 1.5.0 does not run them. Integrate by hand.' }), /ادمج يدويًا\.$/);
  // the console's own Arabic is preferred over the server's copy; anything unknown falls back to it, then to English
  assert.equal(tr({ text: 'DONE: PF-0004.', textAr: 'خلصت (DONE): PF-0004.' }), 'مكتملة (DONE): PF-0004.');
  assert.equal(tr({ text: 'Something new.', textAr: 'نص من الخادم' }), 'نص من الخادم');
  assert.equal(tr({ text: 'Something new.' }), 'Something new.');
  assert.equal(trDir({ text: 'Something new.' }), ' dir="ltr"');
  assert.equal(trDir({ text: 'DONE: PF-0004.' }), '');
  // Latin runs inside the Arabic line are isolated left-to-right
  assert.match(trHtml({ text: 'DONE: PF-0004.' }), /<bdi dir="ltr">[^<]*PF-0004[^<]*<\/bdi>/);
  assert.equal(serverAr(42), null);
  // English UI keeps the server's English
  assert.equal(serverMap('en').tr({ text: 'DONE: PF-0004.', textAr: 'x' }), 'DONE: PF-0004.');
});

test('the shell has a skip link to <main>, which is focusable without changing the route', () => {
  assert.match(app, /<a class="skip" href="#main" data-skip>\$\{A\('انتقل إلى المحتوى', 'Skip to content'\)\}<\/a>` \+ topbar\(r\) \+ `<main id="main" tabindex="-1">/);
  const handler = app.slice(app.indexOf("const s = e.target.closest?.('[data-skip]')"), app.indexOf("const s = e.target.closest?.('[data-skip]')") + 300);
  assert.match(handler, /e\.preventDefault\(\)/);
  assert.match(handler, /main\.focus\(\)/);
  assert.match(css, /\.skip:focus, \.skip:focus-visible \{ top: 10px; \}/);
});

test('landmarks: one header, the main navigation, phone navigation and main; icon-only controls are named', () => {
  assert.match(app, /<nav class="side [^"]*" aria-label="\$\{A\('التنقل الرئيسي', 'Main navigation'\)\}">/.source ? /<nav class="side \$\{sideRail \? 'is-rail' : ''\}" aria-label="\$\{A\('التنقل الرئيسي', 'Main navigation'\)\}">/ : null);
  assert.match(app, /const bar = `<header class="top">/);
  assert.match(app, /<nav class="btabs" aria-label="\$\{A\('التنقل', 'Navigation'\)\}">/);
  // no untranslated accessible names left on the language and theme controls
  assert.doesNotMatch(app, /aria-label="(language|theme)"/);
  // the side toggle and the sheet close button are icon-only and named
  assert.match(app, /class="ibtn side-tg" data-side-toggle aria-pressed="\$\{sideRail\}" aria-label="/);
  assert.match(app, /data-sheet-toggle aria-label="\$\{A\('إغلاق', 'Close'\)\}"/);
});

test('the status bar\'s last check opens Verification, and #/team has one name everywhere', () => {
  assert.match(app, /inst\(check\.v\.success \? 't-ok' : 't-fail', 'href="#\/verify"'/);
  assert.equal(app.split("A('مركز الوكلاء', 'Agent Control Center')").length - 1, 1, 'the label is defined once, in teamLabel()');
  assert.ok((app.match(/teamLabel\(\)/g) ?? []).length >= 3, 'sidebar, palette and page title');
});

test('the sidebar surface runs the full page height and reduced motion is respected', () => {
  assert.match(css, /#app:has\(> \.side\)::before \{ content: ''; grid-column: 1; grid-row: 1 \/ span 2; align-self: stretch; background: var\(--panel\);/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \*, \*::before, \*::after \{ animation: none !important; transition: none !important; \} \}/);
});
