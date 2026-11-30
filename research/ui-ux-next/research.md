# Visual design research: YallaFlow next-generation console

Status: research only (PF-0189). Researched on 2026-11-26. Nothing here is approved for production.

## Method and honesty notes

- **Page reads.** Pages were fetched with a web-fetch tool and read as text. Each reference below states what the page actually showed.
- **Screenshots.** I captured ten pages myself in headless Chrome at 1440×1000 and looked at them directly: linear.app, vercel.com/geist/colors, cursor.com, supabase.com tracing pattern, warp.dev, ui.shadcn.com/blocks, primer.style, radix-ui.com/colors. Two captures timed out (raycast.com, zed.dev), so there are no screenshots for those two.
  - These are third-party pages, so the captures are **not stored in this folder.** They stay in a temporary session folder for my own review. To see them, open the URLs.
- **What was not inspected.** Product UIs behind a login were not inspected. For Linear, Cursor, Codex, Devin and Copilot, the only "UI" evidence is the product mock-ups on their marketing pages.
- **Failed or partial sources (not assessed):**
  - **Tailwind Plus** (`tailwindcss.com/plus` and `/plus/license`): both returned only a login page, so no licence terms were visible.
  - **Flowbite** (`flowbite.com`): HTTP 403.
  - **Windsurf** (`windsurf.com`): redirected (308) to `devin.ai/desktop`, a different host. The redirect was not followed.
  - **Conductor** (`conductor.build`): only a 467-character stub was returned.
  - **Google Fonts specimen pages**: only the title was returned.
  - **IBM Plex** (`ibm.com/plex`): the licence is not stated on the page.
  - Font licences were therefore checked another way: the `OFL.txt` file exists for each family in the `google/fonts` repository (see `assets/fonts/LICENSES.md`).
- **Prior work.** An earlier visual round, `research/ux-1.5.2/` (PF-0121: Atelier, Mission Control, Daylight), already exists. The three new concepts were deliberately made different from it.

---

## 1. Products

### Linear: https://linear.app (screenshot reviewed), https://linear.app/method
- **What I saw.** A near-black hero ("The product development system for teams and agents"), then a product mock-up:
  - left sidebar: Inbox, My issues, Reviews; a Workspace group: Initiatives, Projects; Favorites;
  - an issue detail in the centre with an **Activity** feed. Agent actions appear inline: "Triage Intelligence added the labels…", "@Linear can you take a stab at this?";
  - a **Properties** column on the right: status, priority, assignee, cycle, labels as small dot chips;
  - a header with `1 / 84` and ↑/↓ arrows to page through issues.
- **Navigation.** Sidebar plus breadcrumb. The marketing page itself shows no command menu.
- **Typography and colour.** Neutral grays with very restrained colour. Colour appears only in status glyphs and label dots. A large tight sans for headlines, small dense UI text. No palette or fonts are stated on the page.
- **Density.** High, using hairlines rather than cards.
- **Strengths.** The agent is part of the item's activity timeline, not a separate chat. There is one detail layout for everything. Calm hierarchy.
- **Weaknesses.** It is a team issue tracker. It has no notion of evidence, verification or runtime.
- **Relevance.** High for Concept A. Two ideas map directly to YallaFlow: the agent as the item's activity thread, and the properties side panel (stage, station, scope, agent, criteria).
- **Licensing.** Proprietary product. Learn from its patterns; do not copy it.

### Vercel Geist: https://vercel.com/geist/introduction, https://vercel.com/geist/colors (screenshot reviewed)
- **What I saw.**
  - The design system offers: colours, typography, materials, grid, icons, React components (`@vercel/geistcn`).
  - The typefaces are named Geist Sans, Serif, Mono and Pixel.
  - There are **10 colour scales** (backgrounds, gray, gray-alpha, blue, red, amber, green, teal, purple, pink). Each has steps 100–1000 with **role mappings**: 100 = default background, 400 = default border, 700 = high-contrast background, 900 = secondary text, 1000 = primary text.
  - It uses P3 colours on supported displays, and docs pages are available as `.md`.
- **Strengths.** Step-based, role-mapped scales make state-heavy UIs (queued, running, verified, failed) consistent in both themes.
- **Weaknesses.** The page states no hex values (only CSS variables). The Geist font licence was **not verified** here.
- **Relevance.** A token *method* to adopt. The tokens themselves are Vercel's brand.

### Cursor: https://cursor.com (screenshot reviewed)
- **What I saw.**
  - A warm off-white page with a "Cursor Desktop" mock-up in three panes:
    - a **"Ready for review 5"** list with diff stats (`+20 −3`) and ages;
    - an agent conversation showing collapsed reasoning lines ("Thought 4s", "Read AppManager.tsx", "Searched expose patterns"), a file chip `feature-prd.md +68`, and a **"Questions"** card with numbered options plus **Skip / Continue**;
    - a document pane.
  - A separate "Cursor CLI" window in monospace.
  - Copy mentions "/ for commands · @ for files" and "⌘K".
- **Typography and colour.** Neutral warm grays with a single ochre accent on the primary "Continue" button. No values are stated.
- **Strengths.** Agent steps are **one-line receipts** that open on demand. A structured question card gives multiple-choice answers inside the chat. A "ready for review" queue shows diff stats.
- **Weaknesses.** It is editor-centric. Nothing on the page addresses governance or evidence.
- **Relevance.** High for the chat and for Review & merge (concepts A and C). The question card is a good model for YallaFlow's open questions (Q-###).

### Raycast: https://www.raycast.com (text only; the capture timed out)
- **What I saw (text).** "Keyboard First". ⌘K opens Actions. Hotkeys and aliases. An extension store and API with a list UI component library.
- **Relevance.** The reference for a **command palette with per-item actions** (Concept A).

### GitHub Primer: https://primer.style (screenshot reviewed), https://primer.style/foundations/color/overview
- **What I saw.**
  - Components include Timeline, DataTable, SplitPageLayout, TreeView, UnderlineNav, StateLabel, KeybindingHint and CommandPalette.
  - Colour has light and dark modes across nine themes, with **three token tiers**: base → functional → component. Examples of functional tokens: `bgColor-default`, `fgColor-default`, `focus-outlineColor`.
  - Semantic roles: accent, success, attention, danger, open, closed, done.
  - The docs say base tokens "should never be used directly". There is a 7:1 target for high-contrast themes.
- **Licence.** Not stated on the pages read.
- **Relevance.** The token tiering and **semantic state roles** (attention / done / closed) map onto YallaFlow's states (needs you / done / closed). It also supports adding a high-contrast theme later.

### Warp: https://www.warp.dev (screenshot reviewed)
- **What I saw.**
  - A white page with a monospace display headline and **"[ fig. 1 — the factory ]"** captions.
  - A live **grid of task squares** with a legend: queued / working / waiting / shipped. Footer counts: "224 tasks · 44 active · 1,433 PRs shipped".
  - Copy includes "Status advances on a shared clock" and "every factory agent captures a screenshot or video so you can verify its work".
  - Accent: a lime CTA plus a strong blue for "working".
- **Strengths.** A dense, honest status matrix and proof-of-work framing.
- **Weaknesses.** Marketing only. The aesthetic is strongly branded.
- **Relevance.** The status matrix and "verify its work" framing suit Concept B's live overview and YallaFlow's verification evidence. Copy the idea of a **legend with text**, not the look.

### Supabase Design System: https://supabase.com/design-system, `/docs/color-usage`, `/docs/ui-patterns/tracing` (screenshot reviewed)
- **What I saw.**
  - A docs layout with a sidebar and ⌘K search.
  - A **Tracing** pattern: a waterfall with a span tree column, a time ruler (0–400 ms), green bars, a red failing span, a minimap, and a `DONE` badge.
  - Keyboard: arrows move between rows, Left/Right expand or collapse, Enter selects. Running spans extend to "now".
  - Colour roles: `--primary` is for readable ink, darkened in light mode to meet WCAG AA. `--primary-solid` is for fills. `--primary-bright` is for focus rings. The palette is built on Radix scales.
- **Relevance.** **Very high for Concept B.** A work item's checkpoints over time, or the parallel workspaces over time, are naturally a waterfall. The ink / solid / bright split also fixes the focus-ring contrast problem the audit found (docs/ux P1-15).

### shadcn/ui Blocks: https://ui.shadcn.com/blocks (screenshot reviewed), https://ui.shadcn.com/docs
- **What I saw.**
  - "dashboard-01": a sidebar with a "Quick Create" button, KPI cards, a chart and a data table.
  - Neutral surfaces, `rounded-xl`, light and dark previews.
  - The approach is "Open Code": you copy the source in and own it.
  - Licence text says "Open Source. Free forever." The page read does not name the licence.
- **Strengths.** A clean app shell (sidebar plus inset header).
- **Weaknesses.** The KPI-card dashboard is exactly the generic admin look YallaFlow should avoid. It is React + Tailwind (TSX), so it would need porting to a no-build, strict-CSP console.
- **Relevance.** Useful as a reference for shell proportions only.

### Radix Colors: https://www.radix-ui.com/colors (screenshot reviewed)
- **What I saw.** About 30 scales with 12 steps each, plus alpha scales. The page claims "Text colors are guaranteed to pass target contrast ratios", automatic dark mode, APCA, and P3.
- **Licence.** Not shown on the page read. It is on GitHub; verify there before adopting.
- **Relevance.** **High.** Static CSS variables fit a no-build, strict-CSP console. Supabase already builds on these scales.

### Untitled UI: https://www.untitledui.com
- **What I saw.** A Figma kit plus a React library (React Aria + Tailwind v4). The page has RTL and dark-mode doc pages, which were not read.
- **Licence as stated:** "one-time purchase, unlimited personal and commercial projects, no redistribution or resale of the source files". Some components are free.
- **Relevance.** Reference only: React-only, with a commercial licence.

### Preline UI: https://preline.co (partly read)
- **What I saw.** 640+ free components. Plain HTML plus a JS plugin, built on Tailwind utilities. The markup uses logical-property utilities (`ms-`, `me-`). Inter and Domine fonts appear on the page.
- **Licence as stated in script headers:** "MIT and Preline UI Fair Use License".
- **Relevance.** This is the closest ecosystem to vanilla HTML. The Fair Use terms and CSP compatibility must be checked before any use.

### Tremor: https://tremor.so
- **What I saw.** 35+ dashboard and chart components (React, Recharts, Radix, Tailwind). The page notes "Tremor is joining Vercel".
- **Relevance.** Low. Charts are not YallaFlow's core, and the React runtime conflicts with the console's constraints.

### AI agent products (text plus captions)
- **OpenAI Codex** (https://openai.com/codex/):
  - Copy: "runs many agents in parallel… verify work".
  - Screenshot captions describe a **changed-files review panel**, "parallel agents working across projects", and a sidebar of "pinned and recent coding tasks".
  - Tasks can be picked up from another device.
  - Relevance: the changed-files panel informs Review & merge; continuity across devices supports the case for handoffs.
- **Devin** (https://devin.ai):
  - A four-step lifecycle (Understand & plan, Code & test, Review, Automate & maintain).
  - "splits it across parallel cloud agents, manages them, and reports back".
  - Each session runs in its own VM.
  - No UI is described in text.
  - Relevance: it confirms that **staged lifecycles** and **isolated parallel sessions** are now the expected model. YallaFlow's stations are a stronger, evidence-gated version of the same idea.
- **Zed** (https://zed.dev):
  - The hero mock-up shows a **thread list grouped by repository**, each thread with branch name, age and **+/− counts**.
  - The agent pane shows "Uncommitted Changes" and diagnostics.
  - Agents connect via ACP, the same protocol YallaFlow uses for Codex.
  - Relevance: the thread list with branch and diff stats matches YallaFlow's parallel workspaces.
- **GitHub Copilot agents** (https://github.com/features/copilot/agents):
  - Per-task sessions "from one view". Sessions continue across app, CLI and editor.
  - The diff review offers "commit the suggestion or add it to a batch".
  - The FAQ says Copilot "will likely work less well" with non-English prompts. That is a reminder that **Arabic-first is a real differentiator** for YallaFlow.
- **Replit** (https://replit.com): chat-first ("Describe it. Publish it."). A testimonial mentions "parallel task execution… with full visibility before anything merges".

### Typography (verified licences)
- **Inter** (https://rsms.me/inter/): "over 2000 glyphs covering 147 languages", weights 100–900, tabular numbers, slashed zero, **SIL OFL 1.1**. No Arabic was seen in the portion of the glyph list read, so it needs an Arabic partner.
- **Arabic partners**, all OFL in `google/fonts`:
  - **Vazirmatn**: modern geometric sans; covers Arabic and Latin.
  - **IBM Plex Sans Arabic**: a matched member of the Plex superfamily.
  - **Readex Pro**: today's console font; Arabic and Latin, variable.
  - **Noto Naskh Arabic**: a classical book-style face, for display use.
- All were downloaded as woff2 into `assets/fonts/`, and each `OFL.txt` was confirmed (see `LICENSES.md`).

---

## 2. Cross-cutting findings that shaped the concepts

1. **The agent belongs to the work, not to a floating widget.** Linear, Cursor and Zed attach agent activity to the item or thread. YallaFlow's floating chat separates the conversation from the work it changes. *(Concepts A and C.)*
2. **Agent steps as one-line "receipts" that expand.** Cursor shows "Read …", "Searched …" with timings, plus diff stats. This replaces long transcripts and maps one-to-one onto YallaFlow's tool steps. *(All concepts.)*
3. **Structured question and decision cards inside the conversation.** Cursor's Questions card with Skip/Continue is the model for YallaFlow's Q-### answers and review gates. YallaFlow's gates still need a note and an explicit tick. *(Concepts A and C.)*
4. **Time-based views for parallel work.** Supabase's tracing waterfall, and Warp's status grid with a text legend, suit sessions, lanes and checkpoints. *(Concept B.)*
5. **Review queues with diff stats before merge.** Cursor's "Ready for review", the Codex changed-files panel, Zed's +/− thread list and Copilot's batch review all point the same way. *(The merge screens.)*
6. **Role-mapped colour tokens**, in tiers, with separate ink / solid / focus roles. Geist, Primer and Supabase all do this. It directly fixes the audit's contrast findings. *(All concepts' tokens.)*
7. **Keyboard-first with a command palette.** Raycast, Linear, Supabase, Geist and Primer all have ⌘K or CommandPalette. *(Concept A centres on it; the others include search.)*
8. **Avoid the KPI-card dashboard.** shadcn's dashboard-01 and Tremor show the generic admin aesthetic the brief rules out. YallaFlow's real content is work, evidence and decisions, not metrics.
9. **Arabic-first is rare.** None of the product pages addressed RTL, and Copilot warns about non-English prompts. A first-class Arabic experience is a genuine differentiator, and it shaped the typography choices.

## 3. Implementation considerations (no decision implied)

| Option | Fits no-build + strict CSP? | Licence | Note |
|---|---|---|---|
| Radix Colors (static CSS variables) | Yes | Check on GitHub | Best palette source |
| Preline (HTML + JS plugin) | Partly | MIT + Fair Use | Check its scripts for inline code |
| shadcn/ui, Untitled UI, Tremor | No (React/TSX) | Open code / commercial | Pattern reference only |
| Geist | Tokens yes; components are React | Not verified | Method reference |
| Primer | Tokens yes | Not verified on the pages read | Method reference |
| Self-hosted OFL fonts | Yes | SIL OFL 1.1 (verified) | Subset to Latin and Arabic: about 50–95 KB per family |
