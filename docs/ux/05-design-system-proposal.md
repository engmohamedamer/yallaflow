# YallaFlow Console — Design-System Proposal (Phase 1)

Status: **proposal. Nothing is implemented.** Work item: PF-0188. Version: 1.5.5 (`5b9190c`).

**Goal.** A small, explicit design system for the console that keeps the project's constraints:
- no runtime dependencies;
- no build step for JavaScript;
- strict CSP (`script-src 'self'`);
- Arabic-first, with RTL and LTR;
- light and dark themes;
- usable from 360 px phones to wide desktops.

The goal is **consistency and accessibility, not a new look.** The current visual identity (the Nile/Dusk palette, Readex Pro, station hues, the mirrored logo) stays.

## 1. Current state (verified)

| Aspect | Today | Ref |
|---|---|---|
| Colour tokens | Good base: surfaces, ink, muted, brand and status hues with `-soft` partners, station hues `--s1..s5` | `app.css:3-20` |
| Dark theme | Overrides the surfaces and most hues. About 40 later `:root[data-theme="dark"] .x {…}` patches, some with literal hex (`#3fd0bf`, `#0b1022`) | e.g. `app.css:50`, `453`, `550` |
| Text-colour patches | Status chip text is fixed by later rules (`--palm-ink`, `#6f4a00`, `color-mix`) instead of tokens | `app.css:450`, `549`, `595-596` |
| Spacing | No tokens. 75 distinct `padding` values | `app.css` |
| Type | No scale. 36 distinct `font-size` values (12 → 17 px in half steps, plus `clamp()` and `em`) | `app.css` |
| Radius | No tokens. 24 distinct values; `999px` and `99px` both mean "pill" | `app.css` |
| Breakpoints | 11 different `max-width` values, no `min-width` queries | `app.css` |
| Styling layers | `app.css` classes, plus about 201 Tailwind `tw:` utilities (`tw.css`, built by `npm run build:css`, no preflight), plus 164 inline `style="…"` in `app.js` | `index.html:7-8`, `tailwind.input.css` |
| Components | Buttons (`.btn` with `go/you/sm/ghost/create/danger/stop/big`, `.ibtn`, `.linkbtn`); chips (12 states); `.tag`, `.badge`, `.pchip`, `.hstat`, `.stat`; four dialog implementations; `<details>` disclosures (48); menus; tabs; hero; toast | `app.css`, `app.js` |
| Icons | Station SVG icons via `icon()`, plus emoji and Unicode glyphs elsewhere (🔔 💬 📎 👥 🌙 ✓ ✕ ◆ ⧉ ◐) | `app.js:95-110` |
| RTL | Strong. About 96 logical properties against 7 physical ones; `.ltr` isolation used about 256 times; `fwd()` for direction-aware arrows | `app.css`, `app.js:121` |
| Motion | `--spring` and `--ease`; a global reduced-motion switch | `app.css:180` |

## 2. Tokens

Add these to the existing `:root` block. Existing colour token names do not change. Existing rules migrate screen by screen (P2-1).

### Colour: add text-safe `-ink` partners

Each hue gets a token meant for **text on its `-soft` background and on `--bg`**, at ≥ 4.5:1 in both themes. Each value is measured before adoption.

```css
:root {
  --nile-ink: var(--nile-2);   /* #08695e — 5.57:1 on --nile-soft (measured) */
  --palm-ink: #15703f;         /* 5.16:1 on --palm-soft (measured) */
  --dusk-ink: color-mix(in srgb, var(--dusk) 78%, var(--ink)); /* 5.38:1 (measured) */
  --amber-ink: #6f4a00;        /* 6.68:1 on --amber-soft (measured) */
  --clay-ink: /* to be chosen: today --clay is 3.53:1 on --clay-soft */;
  --focus: var(--nile-2);      /* the focus ring: today --nile is 2.46:1 on --bg */
}
:root[data-theme="dark"] { --nile-ink: var(--nile); --palm-ink: var(--palm); /* … */ --focus: var(--nile); }
```

Rules:
- Text uses `-ink` tokens.
- Fills use the hue or `-soft` tokens.
- No literal hex outside the token block.
- **Dark-mode patches per component are removed** once their component uses tokens.

### Spacing (4 px base)

```css
--sp-1: 4px; --sp-2: 8px; --sp-3: 12px; --sp-4: 16px; --sp-5: 20px; --sp-6: 24px; --sp-8: 32px; --sp-10: 40px;
```

### Type scale

Six steps replace the 36 current sizes. Arabic needs the larger line height, which `body` already sets.

| Token | Size | Use |
|---|---|---|
| `--fs-xs` | 12.5px | metadata, badges |
| `--fs-sm` | 14px | secondary text, chips, table cells |
| `--fs-md` | 16px | body |
| `--fs-lg` | 18px | section headings (h2) |
| `--fs-xl` | 22px | page headings (h1) |
| `--fs-2xl` | clamp(24px, 3vw, 30px) | hero / empty-state headline |

### Radius, elevation and motion

```css
--r-sm: 8px; --r-md: 12px; --r-lg: 16px; --r-pill: 999px;
--shadow-1: (today's --shadow); --shadow-2: for dialogs and the chat window;
--dur-fast: 120ms; --dur: 220ms; /* used with the existing --ease / --spring */
```

### Breakpoints

Three widths, mobile-first with `min-width`:

| Name | Min width | Layout |
|---|---|---|
| base | 0 | One column. Bottom navigation (IA §3). List is the default Workspace view. Dialogs full width. |
| `md` | 640px | Header nav visible. Two-column forms. |
| `lg` | 1000px | Side columns (Run, Settings). Flow board shows all stations. |
| `xl` | 1280px | Wider content max. Chat docks beside the content instead of over it. *[H]* |

CSS custom properties cannot be used inside `@media` conditions, so the values are documented here and repeated literally. A test checks that no other widths appear.

## 3. Components

One component means one class family and one JS helper where needed. The table also gives the accessibility contract each component must meet.

| Component | Variants | Contract |
|---|---|---|
| **Button** `.btn` | `primary` (today `go`), `secondary` (default), `ghost`, `danger`; sizes `sm`, `md`, `lg` | At most one primary per region. `you` stops being a button style: it is a status colour. Busy state: `aria-busy="true"` plus a label change. Disabled: `aria-disabled` plus visible reason text (never `title` alone). |
| **Icon button** `.ibtn` | — | Must have a translated `aria-label`. Minimum target 32 px, or 24 px with spacing (WCAG 2.2 target size). |
| **Chip** `.chip` | one per status in §4 | Colour + dot + text always. `-ink` text tokens. `white-space: nowrap` only below a max width; otherwise it wraps. |
| **Tag** `.tag` | id, file | Always `.ltr` isolated. Merge `.badge` into it. |
| **Card / panel** | `panel`, `card`, `nextcard` | One padding token per size. A heading level that follows the page outline. |
| **Dialog** | `sm` (confirm), `md` (form), `lg` (review), `sheet` (bottom sheet ≤ 640 px) | Native `<dialog>` + `showModal()`. `aria-labelledby` its heading. Esc closes. One `openDialog(html, {opener})` helper returns focus to the opener *key* after close and after re-render. In-page confirm dialogs replace `window.confirm()`. The attachment **drawer becomes a `lg` dialog** that slides in from the inline end. |
| **Disclosure** | `<details class="disclosure">` | Open state survives re-render (keyed). The summary is the whole visible row. |
| **Menu** | header menus, card ⋯ | The existing keyboard model (Esc, arrows, close on outside click) becomes the only implementation. |
| **Tabs** | page tabs (links), panel tabs (buttons) | The existing reading-direction arrow model, applied to `.dtabs` too. |
| **Banner** | `error`, `warn`, `info`, `stale` | `role="alert"` for errors only. The new `stale` variant serves P0-1 and P0-2 ("Couldn't refresh · retrying"). |
| **Inline status** | loading, empty, error | One `statusBlock({kind, text, retry})` helper. Loading uses `role="status"`. Error uses `role="alert"` with Retry. Empty explains why, and gives the next action. |
| **Toast** | success, info | One persistent `role="status"` region in `index.html`. Duration about 4 s + 60 ms per character, capped at 12 s. Pauses on hover or focus. **Never the only carrier of an error.** |
| **Progress** | ring (board and Workspace only), bar | `role="progressbar"` with `aria-valuenow` and a text alternative. |
| **Checklist row** | readiness, agent checks, wizard tools | Icon (`aria-hidden`) + label + visually hidden state text + one action. |
| **Field** | text, textarea, select, radio group, checkbox | Visible label. Errors tied with `aria-describedby` and `aria-invalid`. Focus moves to the first invalid field on submit. |
| **Icon set** | inline SVG (extend `icon()`) | Replaces emoji as UI icons. Emoji can stay in content. Icons are `aria-hidden` and carry no meaning alone. |

## 4. Status vocabulary

One table drives chips, board cards, the bell and toasts. Today the states and their colours are spread over CSS and JS.

| State | Meaning (EN) | Hue | Glyph | Used for |
|---|---|---|---|---|
| `you` | Waiting for you | dusk | ◆ | gate, question, baseline review |
| `fail` | Needs a fix | clay | ✕ | failed verification, failed service |
| `active` | Agent working | nile | ● (pulsing; static when reduced motion) | live session, running service |
| `wait` | Waiting (not on you) | amber | ◷ | queued, approval timer, Claude terminal mode |
| `paused` / `held` | Paused / on hold | amber | ‖ | queue paused, work on hold |
| `done` | Done | palm | ✓ | delivered, merged and verified |
| `todo` / `new` | Not started | muted / nile | ○ | not yet, entering |
| `closed` | Closed without delivery | muted | — | closed work |

Rule: a state's **text label is always rendered.** Hue and glyph only reinforce it.

## 5. One styling layer

Today, `app.css` and Tailwind `tw:` utilities (plus inline styles) style the same kinds of elements.

**Recommendation: keep `app.css` as the primary layer, built on the tokens above.** Keep the Tailwind build only for layout utilities (flex, grid, gap) until those screens are touched, then retire it. Reasons:
- it keeps the no-build-step spirit;
- components carry accessibility contracts that utilities cannot express;
- RTL logic already lives in `app.css`.

Inline `style="…"` in `app.js` is removed as each screen is touched; there are 164 today. This is owner decision 5 in the roadmap. Choosing Tailwind as the primary layer instead is viable, as long as tokens map through `@theme` as they do today.

## 6. Writing and localisation guidelines

1. **Arabic register:** the middle register, per the owner's guidance. Neither heavy colloquial (مفيش، عايز، دلوقتي) nor stiff formal (ماذا تريد أن تفعل). Prefer short, clear, neutral Arabic: «لا يوجد عمل بعد», «ابدأ», «جارٍ التشغيل». Samples need the owner's sign-off before a full pass.
2. **No code-switching in prose.** Technical names (Git, Codex, Docker) stay in Latin script, isolated with `.ltr` or `<bdi>`. Generic words are translated: not «filters», «merge drivers», «الريبو».
3. **One term per concept** (§7). No internal jargon in user copy: Greenfield, Brownfield, gate, lane, baseline, checkpoint. The developer commands panel may show them.
4. **Plurals** go through `Intl.PluralRules` (`ar` has six categories). No `n === 1 ?` ternaries.
5. **Direction:** arrows come from `fwd()` / `back()` helpers. Never hard-code `→` between two values. Use logical CSS (`inline-start/end`, `text-align: start`).
6. **Numbers and dates:** keep the current `ar-EG-u-nu-latn` / `en-GB` (Latin digits) consistently.
7. **Every accessible name is translated.** No `aria-label="close"`.
8. **Strings move into a catalogue gradually.** Introduce `t('key')` with `strings.ar.js` and `strings.en.js`, served as fixed UI files alongside `app.js` (CSP-safe), for new and touched strings. The existing `A()` calls keep working. A test fails if a key is missing in either language.

## 7. Glossary (AR / EN)

The Arabic column is a draft in the middle register **for owner review.**

| Concept | English (one form) | Arabic (draft) | Replaces |
|---|---|---|---|
| Approved knowledge of an existing codebase | Project understanding | فهم المشروع | discovery, baseline, "project memory" (as a chip label) |
| Facts stored after approval | Project memory | ذاكرة المشروع | — (kept for the facts themselves) |
| Allowing a service command to run | Approve (a command) | الموافقة على الأمر | trust / trusted |
| Infrastructure used by several projects | Used by other projects | مستخدم في مشاريع أخرى | "Shared" (red chip) |
| A definition committed to Git | Saved in the repository | محفوظ في المستودع | "shared in the repository" |
| Team numbering mode | Team mode | وضع الفريق | Shared Project Mode in UI copy |
| Allowing agents in this console run | Allow agents in this console | السماح بالوكلاء في هذا الكونسول | "Enable agents for this session" |
| A running agent conversation | Agent session | جلسة الوكيل | — |
| Continue a stopped turn | Continue | متابعة | — |
| Resume an interrupted task | Resume | استئناف | «كمّل» |
| Finish a paused merge | Finish the merge | إكمال الدمج | «كمّل الدمج» |
| Hand an item to another agent | Switch agent | تبديل الوكيل | "Continue with X" (when voluntary) |
| End a session | End session | إنهاء الجلسة | «اقفل الجلسة» / «أنهِ الجلسة» |
| Stop the current agent turn | Stop | إيقاف | "Stop turn" |
| The entry column of the board | New | جديد | "the New gate" |
| A parallel workspace for one item | Parallel workspace | مساحة عمل موازية | "lane" (in copy) |
| A new / existing codebase | New project / Existing project | مشروع جديد / مشروع قائم | Greenfield / Brownfield |

### 7.1 Terms in use in the console (PF-0191 stage 7)

The middle-register copy pass applied one term per concept across `app.js`. A test (`test/console-copy-a11y.test.js`) bans the main colloquial markers in the Arabic argument of `A()` and checks that the replaced forms are gone.

| Concept | English | Arabic | Replaced |
|---|---|---|---|
| Home | Home | الرئيسية | — |
| Workspace | Workspace | مساحة العمل | — |
| Work (the area) | Work | العمل | الشغل |
| A work item | work item | مهمة (مهام) | شغلانة / شغلانات |
| Open work | open work | مهام مفتوحة / العمل المفتوح | فيه شغل مفتوح |
| Agents | Agents | الوكلاء | — |
| Agents page | Agents & worktrees (Worktrees while agents are off) | الوكلاء ونسخ العمل (نسخ العمل) | — |
| Needs you | Needs you | بانتظارك | محتاجك / مستنيك |
| Verification | Verification | التحقق | اتحقّق |
| Services | Run & services | التشغيل والخدمات | — |
| Memory | Project memory | ذاكرة المشروع | — |
| Settings | Settings | الإعدادات | — |
| Stations | Understand · Decide · Change · Verify · Remember | افهم · قرّر · نفّذ · تحقّق · تذكّر | اتحقّق، افتكر |
| Done | done | تم / مكتملة | خلص |
| Not started | not yet | لم يبدأ | لسه |
| Continue / Resume | Continue / Resume | تابع / استأنف | كمّل |
| Merge by hand | Merge by hand | ادمج يدويًا | ادمج بإيدك |
| Folder | folder | المجلد | فولدر |
| Terminal | terminal | نافذة الأوامر | الترمينال |
| Chat | chat | المحادثة | الشات |
| Server | server | الخادم | السيرفر |
| Install | install | التثبيت / ثبّت | تسطيب / سطّب |
| Copied | copied | تم النسخ ✓ | اتنسخ |
| Read-only | read-only | للقراءة فقط | قراءة بس |
| Time ago | 5m ago | قبل 5 د | من 5 د |

Grammar: هذا/هذه before the noun (not ده/دي after it), الذي/التي (not اللي), لا/غير/ليس (not مش), لا يوجد (not مفيش), plain present tense (not بيـ/هيـ), and «ـًا» for tanween adverbs (يدويًا، تلقائيًا، لاحقًا). Messages that the server sends with its own Arabic copy (`src/execution/arabic.js`) are unchanged in this pass; the console uses its own middle-register Arabic for the Review & merge readiness lines.

## 8. Adoption plan

1. Add the tokens, with no visual change. Then fix the light-theme focus ring and `chip.fail` through tokens (roadmap P1-15).
2. Build the `openDialog`, `statusBlock`, toast-region and focus-key helpers (roadmap M2). Migrate dialogs one at a time.
3. Migrate a screen whenever it is touched for a roadmap item. Each migrated screen:
   - uses only tokens;
   - has no inline styles;
   - has no per-component dark patches;
   - passes the browser suite in 2 languages × 2 themes × 2 widths.
4. Add a lint test that rejects new raw `px` font sizes, new hex colours outside `:root`, and new `max-width` breakpoints outside the three listed above.
