# Concept comparison and recommendation

Status: research only (PF-0189). **No concept is approved for production.**

The visual comparison lives in [index.html](index.html). This file is the short written record behind it.

## The three directions at a glance

| | **A · Ledger** | **B · Control Room** | **C · Companion** |
|---|---|---|---|
| Idea | Minimal productivity workspace | AI engineering command center | Intelligent, conversation-led workspace |
| Layout | Sidebar (232 px), list + detail split view, thin header | Icon rail (56 px), live status bar, multi-pane workspace, docked event log | Project rail, centre thread (760 px), context rail (320 px) |
| Navigation | Inbox · My work · Workflow · Agents (Conversation, Queue, Merge) · Memory · Services · Verification; ⌘K palette | Rail destinations plus status-bar "instruments" that link to their screens; approvals tray | Thread · Board · List switch; per-project spaces under the project; "@" and "/" in the composer |
| Hierarchy | Needs you → agents now → open work | Pipeline → agents timeline → needs you → services → verification → log | Next best action → digest → cards (work, decisions, verification, services, merge) |
| Agent integration | The agent is an assignee; the conversation is the item's activity thread | Agents are operators; transcript as log lines; permissions as interrupt banners | The agent is the collaborator; tool steps are "work receipts"; permissions and decisions are inline cards |
| Beginner vs advanced | Dismissible "Getting started" checklist; keyboard hints and dense tables | "Mission briefing" panel that collapses into the status bar; density toggle and shortcuts | Guided welcome conversation and setup cards; Board, List and "/" commands for experts |
| Type | Inter + Vazirmatn, JetBrains Mono; 13.5–14 px | IBM Plex Sans / Sans Arabic / Mono; tabular numerals | Fraunces + Noto Naskh Arabic for display, Readex Pro for UI, JetBrains Mono |
| Colour | Cool neutrals, one deep-teal accent | Graphite (dark-first) or cool paper; amber, cyan, red, green and violet signals | Warm paper or ink-aubergine; terracotta accent, saffron, Nile teal |
| Shape and spacing | 4 px grid, 6 px radius, hairlines, no shadows | 4/8 px grid, 4 px radius, 1 px rules, compact or comfortable density | 8 px grid, 14 px cards, pill chips, soft elevation on the composer and dialogs |
| Mobile | Bottom tabs (Inbox, My work, Workflow, Agents, More) plus a sidebar drawer | Bottom tabs (Home, Workspace, Agents, Needs you, More sheet) | Bottom tabs (Home, Thread, Work, Spaces sheet, Needs-you sheet) |

All three show the same trust rules:
- a gate or baseline decision needs a note and an explicit tick;
- a service runs only after its exact command is approved;
- a merge needs a confirmation and never pushes;
- conflicts are never resolved automatically;
- agents use the user's subscription and never API keys.

## Scores (1–5, design judgement, not user-tested)

| Criterion | A | B | C |
|---|---|---|---|
| First-use clarity | 4 | 3 | **5** |
| Daily speed for experienced users | **5** | 4 | 3 |
| Agent and parallel-run visibility | 3 | **5** | 3 |
| Governance and trust made visible | 4 | 4 | **5** |
| Information density (right amount) | **5** | 4 | 3 |
| Distinctive identity | 3 | 4 | **5** |
| Arabic and RTL quality | 4 | 4 | **5** |
| Mobile | **4** | 3 | **4** |
| Implementation risk (5 = lowest) | **5** | 3 | 2 |
| Fit with the audited IA (`docs/ux/03`) | **5** | 4 | 3 |

## Recommendation

**Build on A, "Ledger", and adopt one signature element from each of the others:**

- **From B:** the agents timeline and checkpoint trace (Agents / Runs, and the item history), and the Needs-you tray that groups decisions, agent permissions and problems.
- **From C:** the next-best-action card and in-place decision cards, with the visible rule "only you can decide this", and C's Arabic display typography for headings.

**Why:**
- A is the most usable structure for both daily and first-time use, and it maps directly onto the navigation the audit proposed.
- B is clearly best at showing parallel agent work over time, which is A's weakest area.
- C is best at guiding beginners and making the trust boundary visible.

Why not a single concept:
- **Pure C** is the most distinctive, but a thread becomes a weak primary view once a project has dozens of items.
- **Pure B** is excellent for power users, but too dense for a first hour.

**Suggested next step (needs your approval):** one short combined prototype (A plus these elements) before any production design work.

## Risks to weigh, whatever the choice (nothing implemented)

1. **Rendering model.** All three prototypes redraw whole screens, like today's console. A production version needs a diffing renderer or careful keyed updates, or the audit's focus-loss problem (P1-1) comes back. B, with live panels, is the most exposed.
2. **Constraints.** No runtime dependencies, strict CSP, and no build step for users. The prototypes respect them (vanilla JS, self-hosted fonts), but a production rewrite at this scale is a large change. It needs the same staged migration and parity checklist used in the 1.5.2 overhaul.
3. **Fonts.** Each concept adds about 100–250 KB of woff2. That is acceptable over loopback, but the fonts should be subset. All are OFL 1.1.
4. **Arabic copy.** All three use a middle register, but the fixtures were written for the prototypes. A full copy pass and owner sign-off are still needed (`docs/ux/04` P1-2).
5. **Data reality.** The fixtures are generous. Real projects have more items, longer titles, missing data and slow reads. Loading, empty and error states need a pass against real `snapshot --json` output.
6. **Accessibility.** The prototypes include focus traps, tick-gated actions and text-labelled states. None has had a screen-reader or contrast audit on rendered pixels.
7. **Windows and macOS.** Not checked. The prototypes were only rendered in Chrome on Linux.
8. **Known prototype gaps.**
   - Only the Mizan project has full data.
   - Some mixed Arabic and Latin strings have small bidi glitches. B fixed these on Home; A has a few in parentheses.
   - A's focus does not return to the opener after a dialog closes. B and C handle it.

## How the prototypes were checked

- Each builder rendered every screen in headless Chrome at 1440×900 and 390×844, in both languages and both themes.
- Each builder reviewed its own screenshots and checked the console for JS errors.
- Each builder drove its main flows with Playwright: gate decision, command or permission approval, merge confirmation, onboarding, and create work.
- I reviewed screenshots from each concept and sent back fixes. B got light-theme timeline contrast, a collapsed event log, and RTL bidi and scroll fixes. C got thread spacing above the composer, the mobile header, and the dialog focus trap.

## Update (PF-0190): the combined direction, "Control Room+"

The owner chose Control Room as the base and asked for a mix that keeps each concept's strongest point while staying simple for every type of user. Prototype: [concept-mix/index.html](concept-mix/index.html). Tokens: `design-tokens/concept-mix.css`. Screenshots: `screenshots/concept-mix/`.

| Taken from | What | Where it appears |
|---|---|---|
| B · Control Room | IBM Plex look, graphite and paper themes, signal colours | everywhere |
| B · Control Room | Status bar cut to 3 plain instruments (Needs you, Agents running, Last check) | top bar |
| B · Control Room | Checkpoint trace | top of every work item |
| B · Control Room | Timeline, lanes, event log | full Agents screen; the timeline also behind "Show timeline" on Home and Workspace |
| A · Ledger | Labelled, grouped sidebar that collapses to the rail (`[` key, remembered) | shell |
| A · Ledger | List + detail work view | Work |
| A · Ledger | ⌘K / Ctrl+K palette | everywhere, and from a search button in the header |
| C · Companion | Next-best-action card with "Why this?" | first on Home and Workspace |
| C · Companion | Decision cards with "Only you can decide this" and the exact command | Needs you |
| C · Companion | One-line expandable work receipts | item activity |
| C · Companion | Guided welcome; Noto Naskh Arabic for titles | first run, Arabic titles |

Simple by default: the theme follows the system and comfortable density is the default. Home reads in four steps: the next step, your decisions, agents, then open work. The event log appears only on Agents.

Scores (design judgement, not user-tested): first use 5, daily speed 4, agent visibility 5, trust 5, density 4, identity 4, Arabic 5, mobile 4, implementation risk 3, IA fit 5.

Known gaps:
- No screen-reader run and no contrast measured on rendered pixels.
- On phones the item list pane is hidden and long checkpoint labels are cut off.
- On tablets the sidebar is always the icon rail.
- Project links stay clickable before any project exists.
- One fixture timestamp in the gate trace is out of order.

How it was checked:
- All 13 screens and 10 states rendered in headless Chrome, in EN and AR, light and dark.
- No console errors, and no horizontal scroll at 390 px.
- 39 Playwright flow checks passed: palette, gate note and tick, command approval, permission, merge and conflict, onboarding, the timeline and sidebar preferences, drawer focus, create work, and following the system theme.
- I reviewed the key screenshots myself.
