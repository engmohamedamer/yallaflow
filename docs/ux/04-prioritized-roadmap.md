# YallaFlow Console — Prioritized UX Roadmap (Phase 1)

Status: **proposal; awaiting approval. Nothing is implemented.** Work item: PF-0188. Version: 1.5.5 (`5b9190c`).

## Priority levels and complexity

- **P0, critical usability.** The UI shows a false or missing state, loses the user's work or choice, or offers an action that cannot work.
- **P1, important workflow.** Friction or confusion in a core journey. Accessibility failures for keyboard and screen-reader users.
- **P2, refinement.** Visual consistency and polish.

Complexity is an estimate for one developer who already knows `app.js`. It includes tests.
- **S:** ≤ ½ day.
- **M:** 1–3 days.
- **L:** > 3 days.

Each finding is tagged **[V]** (verified in code) or **[H]** (hypothesis; validate before building). Line numbers refer to `resources/console/app.js` unless the reference names another file.

**Constraints for every item:**
- No server write route, confirmation or trust boundary is weakened.
- Every old route keeps working.
- Arabic and English, RTL and LTR are kept together.
- Codex and Claude Code are both supported.
- Nothing is claimed for Windows or macOS until it is verified there.

---

## P0 — Critical

### P0-1 · A failed Run poll replaces the whole Run page [V]
- **Current:**
  - `loadRuntime()` replaces `runtime` with `{ error }` on any fetch failure (`2473`).
  - `viewRun()` then renders only the error bar (`3452`).
  - On the 3-second poll, one transient failure removes every service row, the open logs, the edit and port forms and the approval card.
- **Impact:** The user loses typed edits and context. Running services appear to vanish. This is a false state in the place where the user operates their app.
- **Proposal:**
  - Keep the last good `data` next to `error`.
  - Render the page from `data` with an inline "Couldn't refresh · retrying (last updated <time>)" line.
  - Show the full error only when no data was ever loaded.
- **Benefit:** Run stays usable on flaky local I/O. No lost forms.
- **Complexity:** S.
- **Refs:** `app.js:2471-2480`, `3450-3454`. The same pattern exists in `loadProjectOverview` and `loadMerges` (see P0-2).
- **Acceptance criteria:**
  1. With services loaded, one failed `/runtime` response leaves all service rows rendered and shows a non-blocking stale notice.
  2. A later successful poll removes the notice.
  3. With no data ever loaded, a failure shows the existing error bar.
  4. A test simulates the fetch failure via `vm` or a browser harness and asserts that both states appear.

### P0-2 · A failed merge-state load shows a false "Not merged · Review & merge" [V]
- **Current:** `loadMerges()` swallows errors as an empty list (`981`). Lane cards then show "Not merged" and offer Review & merge whatever the real state is (`1002`).
- **Impact:** The user may start a review of something already merged or verified, or misjudge the state of the code. This is the highest-stakes area of the console.
- **Proposal:**
  - Keep the merge error.
  - On a lane card, show "Couldn't read the merge state · Retry" in place of the merge block.
  - Disable Review & merge, with the reason shown, until the state is known.
- **Benefit:** The UI never claims a merge state it does not know.
- **Complexity:** S.
- **Refs:** `978-1014`.
- **Acceptance criteria:**
  1. A failed `/merges` response never yields "Not merged".
  2. Retry re-reads the state.
  3. A test covers both outcomes.

### P0-3 · Reordering a queue resets the chosen agent and the confirmation [V]
- **Current:**
  - The ↑/↓ buttons call `openQueueSheet()`, which rebuilds the form (`5682`).
  - The Codex radio is hard-coded `checked` (`851`), and the confirm box is cleared.
  - A user who picked Claude Code and then reordered can start a Codex queue.
- **Impact:** The wrong agent runs the work, on the user's subscription.
- **Proposal:**
  - Reorder the list in place, or carry the form state (provider, pause, confirm) through the rebuild.
  - Move focus back to the moved item's button.
- **Benefit:** The user's choice is respected. Focus is not lost.
- **Complexity:** S.
- **Refs:** `843-862`, `5680-5684`.
- **Acceptance criteria:**
  1. After any number of reorders, the selected provider, the pause option and the confirmation are unchanged.
  2. Focus stays on the moved row's control.
  3. The queue starts with the provider shown.

### P0-4 · "Approve and start the app" is offered where services cannot be started [V for UI / H for server]
- **Current:** `runApprove()` offers "▶ Approve and start the app" (`3421`) without the `lifecycle` capability check that hides the run buttons (`3117`).
- **Impact:** A promise the platform cannot keep, followed by a refusal or silent failure.
- **Proposal:**
  - Without the start capability, show only "Approve the commands".
  - Add a sentence explaining that starting is not supported on this platform.
- **Complexity:** S.
- **Refs:** `3398-3422`, `3078-3120`.
- **Acceptance criteria:**
  1. With `lifecycle` unsupported, no button that starts services is rendered.
  2. Approval still works.

### P0-5 · A dead button: "Turn them on under Agents" on the Run tab [V]
- **Current:** `data-goto-agents` (`2895`) only scrolls to `#setup-agents`, which exists only in Settings (`5494`). On Run, clicking it does nothing.
- **Proposal:** Navigate to `#/settings/agents`. The existing `landOnSection()` already scrolls there.
- **Complexity:** S.
- **Acceptance criteria:**
  1. Clicking the button from Run opens Settings → Agents with focus on its heading.

### P0-6 · Errors that vanish: important failures shown only as 4.2-second toasts [V]
- **Current:** These failures are reported only by a toast that disappears after 4.2 seconds (`2159`):
  - queue start (`872`), parallel start (`914`), cleanup (`974`);
  - agent enable (`4338-4346`);
  - service add (`3514`, also shown inline).

  Agent enable also closes its dialog *before* the request, so the user has no busy state.
- **Impact:** The user cannot read a long error, cannot tell whether the action happened, and gets no announcement.
- **Proposal:**
  - Keep these dialogs open with a busy state until the server answers.
  - Show the error inline, inside the dialog, with `role="alert"`.
  - Use a toast only to confirm success.
- **Complexity:** M (four dialogs, one shared helper).
- **Acceptance criteria:**
  1. Every listed action shows busy until it resolves.
  2. A failure leaves the dialog open with a persistent inline error that is announced.
  3. No failure is reported only by a toast.

---

## P1 — Important workflow improvements

### P1-1 · Focus is lost on redraw [V]
- **Current:**
  - `render()` restores focus only for `form[data-keep]`, `[data-q]`, `[data-pq]` and `[data-agent-input]` (`5147-5157`).
  - Focus is lost on every redraw that changes the HTML: the Run poll, agent events on the board, wizard steps, and after every service action.
- **Impact:** Keyboard and screen-reader users are thrown to `<body>` every few seconds. In practice, Run and agent-active boards cannot be operated by keyboard.
- **Proposal:**
  - Give interactive elements a stable key (`data-k`, derived from action and id).
  - Before the swap, record the focused key. After the swap, refocus the element with the same key.
  - After navigation, focus the page `h1`.
- **Complexity:** M.
- **Refs:** `5104-5160`.
- **Acceptance criteria:**
  1. With focus on a service's Logs button, a runtime poll that changes another row leaves focus on that same button.
  2. Wizard Next moves focus to the new step's heading.
  3. Covered by a browser-driven test (see P1-14).

### P1-2 · One vocabulary [V]
- **Current:** One concept has many names (01 §4):
  - understanding, discovery, memory, baseline;
  - approve vs trust;
  - shared (three meanings);
  - session (two meanings);
  - «كمّل» for five different operations;
  - "gate";
  - Greenfield/Brownfield;
  - "lane".
- **Proposal:**
  - Adopt the glossary in [05 §7](05-design-system-proposal.md#7-glossary-ar--en).
  - Do a copy pass in both languages.
  - Arabic uses the owner's middle register.
- **Complexity:** M (strings only, but many).
- **Acceptance criteria:**
  1. Every glossary term has one Arabic and one English form across `app.js`.
  2. "trust" and "approve" are not both used for service commands.
  3. "Greenfield", "Brownfield" and "gate" do not appear in rendered copy.
  4. A test greps for the forbidden variants.

### P1-3 · "Since you were last here" is reliable and complete [V]
- **Current:**
  - Shown on Flow only, for one project.
  - Its timestamp is lost on a port change.
  - It ignores new items, questions, gates and agent stops.
  - "Last here" means "since *Got it*".
- **Proposal:**
  - Store last-seen per project in the server preferences (user-level, 0600).
  - Show it on both Workspace views and across projects on Home.
  - Include every needs-you event.
  - Viewing an item marks it seen.
- **Complexity:** M.
- **Refs:** `2195-2233`, `542`, `555`, `5718`, `src/console/preferences.js`.
- **Acceptance criteria:**
  1. Restarting the console on another port still shows the digest.
  2. A new open question since the last visit appears in it.
  3. The List view shows it.

### P1-4 · Readiness stays honest after approval [V]
- **Current:** After understanding is approved, a `missing` or `off` agent does not affect the level (`src/console/readiness.js:88-91`). The Workspace card disappears (`481`).
- **Proposal:**
  - Keep the level semantics, so creating work is still not blocked.
  - Render a compact readiness line when any non-optional step is not `done`, and when the runtime step is `failed`.
- **Complexity:** S.
- **Acceptance criteria:**
  1. With understanding approved and Codex signed out, the Workspace shows "Agent not ready on this machine · Set up" without blocking Create work.

### P1-5 · One "Needs you" model, with labelled groups [V]
- **Current:** The bell mixes YallaFlow decisions with agent tool permissions under one label. The inbox on All projects is hard to reach.
- **Proposal:**
  - Group items as *Your decisions*, *Agent requests* and *Problems*.
  - Give the bell a visible label and count.
  - The bell's footer leads to the full list on Home.
- **Complexity:** M.
- **Refs:** `needs()` `2165`, `notesPanel()` `2177`, `inboxSection()` `4589`.
- **Acceptance criteria:**
  1. Each entry shows its group.
  2. Tool permissions are never labelled as YallaFlow decisions.
  3. The bell has a translated accessible name that includes the count.

### P1-6 · Runs: one home for agent operations [V]
- **Current:** Session, queue and lane controls, Review & Merge and Resume are spread across the chat, All projects, the bell and "Worktrees".
- **Proposal:** Add a `#/runs` destination as described in [03 §3](03-information-architecture.md#3-proposed-structure). Worktrees returns to Git checkouts only. `#/team` keeps working.
- **Complexity:** L.
- **Acceptance criteria:**
  1. Every session, queue and lane control reachable today is reachable from Runs.
  2. Worktrees shows no agent controls.
  3. Old links resolve.
  4. Runs is hidden when agents are not allowed.

### P1-7 · Resume and switch agents always carry the handoff [V]
- **Current:**
  - There are two unexplained recovery paths.
  - Resume is offered only for Codex.
  - A voluntary Claude → Codex switch seeds the stage suggestion instead of the handoff (`1140`).
  - There is no Codex → Claude switch control (`1692`).
  - The planned switch is lost on reload.
- **Proposal:**
  - A symmetric **Switch agent…** action when idle.
  - A Resume card whose primary action is the handoff continue (`continueText()`); reopening the old session is secondary, with provider and age shown.
  - Persist the planned switch server-side.
- **Complexity:** M.
- **Acceptance criteria:**
  1. In both directions, the new agent's prepared message is the `yallaflow handoff <id>` text.
  2. A reload during a pending switch keeps it.
  3. Interrupted Claude queue tasks show the same guidance as Codex tasks, with Claude's constraints stated.

### P1-8 · Review & Merge conflict handling [V]
- **Current:**
  - The conflict view shows file paths only.
  - Send back exists only inside the dialog, behind a browser `confirm()`.
  - The heading is fixed text (`1034`).
  - The Shared-mode → commit step resets the sheet.
- **Proposal:**
  - For each conflicting file, show the lanes or branches involved and a diff stat (read-only Git).
  - Add Send back on the blocked lane card, using an in-page confirm dialog in both languages.
  - Make the heading show the real state.
  - Keep sheet values and show a persistent "waiting for your commit" step.
- **Complexity:** M.
- **Acceptance criteria:**
  1. A blocked lane offers Send back without opening the review.
  2. The heading never says DONE for a task that is not DONE.
  3. The sheet keeps max-lanes and selections after Shared mode is enabled.

### P1-9 · Consistent landing, back links and first-run defaults [V]
- **Current:**
  - Adding a project lands on Flow, Overview or Settings depending on the path.
  - The item back link always goes to List.
  - The wizard location is empty on a first run.
  - The picker button says "Create the project here".
- **Proposal:**
  - Always land on the Workspace.
  - The back link returns to the origin.
  - Default the location to the last-used folder or `~/Projects`.
  - Rename the picker button to "Use this folder".
- **Complexity:** S–M.
- **Acceptance criteria:**
  1. All three add paths open `#/map` or `#/lines` with the readiness card.
  2. Opening an item from Home and pressing back returns to Home.
  3. A first-run wizard can press Next without opening the picker.

### P1-10 · Run: one verb, one confirmation level, chained recovery [V]
- **Current:**
  - Approve vs trust.
  - Bulk approval without a tick, while per-service trust needs one.
  - Duplicate Start buttons.
  - Five names for the scan.
  - About 6 clicks after a port change.
  - Stack sits under "Define services manually".
  - Opposite scope defaults.
- **Proposal:**
  - Use one verb, "Approve".
  - Give the bulk card the same "I reviewed these commands" tick. **This is a trust decision for the owner:** it adds a step, it does not remove one.
  - Show one Start control per state.
  - After a port change, open the review with the change highlighted and an "Approve and start" action.
  - Move Stack to Overview.
  - Use one scope default: "This machine only".
- **Complexity:** M.
- **Acceptance criteria:**
  1. No service row renders two start-type buttons.
  2. A port change reaches a running service in ≤ 3 clicks, with explicit approval of the new command.
  3. The add, edit and port forms default to the same scope.

### P1-11 · Disabled controls explain themselves accessibly [V]
- **Current:** Create work, Start and others are `disabled` with only a `title` tooltip (`280`, `2725`, `3108`).
- **Proposal:**
  - Use `aria-disabled="true"` plus `aria-describedby` pointing to visible reason text, as the New-gate `＋` already does (`499`).
- **Complexity:** S.
- **Acceptance criteria:**
  1. No `disabled` control relies on `title` alone. A test greps for the pattern.

### P1-12 · Status not by glyph and colour alone [V]
- **Current:** Agent checklist rows, Codex rows and tool steps use `aria-hidden` ✓/✗ plus colour (`3174`, `3249`, `3212`, `1607`).
- **Proposal:** Add visually hidden state text ("passed", "failed", "not checked") and a text label where the row's detail would otherwise read the same either way.
- **Complexity:** S.

### P1-13 · Dialog and drawer semantics [V]
- **Current:**
  - The drawer has no `aria-modal`, no name, no trap and no focus return. Its close button is labelled in English only.
  - Native dialogs have no explicit focus return, and their opener is often re-rendered.
  - The chat focuses Enlarge on open.
- **Proposal:**
  - Turn the drawer into a native `<dialog>`.
  - One `openDialog()` helper that records a *key* for the opener and refocuses it after close and render.
  - Focus the chat's message box on open.
- **Complexity:** M.
- **Acceptance criteria:**
  1. Every dialog has a labelled heading.
  2. Escape closes it.
  3. Focus returns to the opener, or to the page `h1` if the opener is gone.

### P1-14 · A browser-driven smoke suite for the console [V gap]
- **Current:** UI tests read `app.js` as text or evaluate parts through `vm`. Focus, live regions, contrast and RTL layout are untested.
- **Proposal:**
  - A small Playwright suite: 10–15 scenarios × {ar/rtl, en/ltr} × {light, dark} × {360 px, 1280 px}, against a fixture project.
  - Include axe-core checks.
  - Keep it opt-in (`npm run test:ui`) at first, because the project keeps runtime dependencies minimal. These would be dev dependencies only.

  **Decision for the owner:** whether to add the dev dependency, and whether CI runs the suite.
- **Complexity:** L.
- **Acceptance criteria:**
  1. The suite runs locally in under 2 minutes.
  2. It covers P0-1 to P0-6 and P1-1.
  3. It reports zero serious axe violations on the main screens.

### P1-15 · Contrast in light theme [V, computed]
- **Current:** In light theme:
  - the focus ring is 2.46:1 (`--nile` on `--bg`);
  - `chip.fail` text is 3.53:1 (`--clay` on `--clay-soft`, 13.5 px).
  - The other chips pass only through later override rules (`app.css:450`, `549`, `596`).
- **Proposal:**
  - Focus ring: use `--nile-2`, or a two-tone ring.
  - Define an `-ink` text token for every hue, in the token block. `--palm-ink` exists today, but only as a later patch.
  - Remove the override rules.
- **Complexity:** S.
- **Acceptance criteria:**
  1. Text chips ≥ 4.5:1.
  2. Focus indicator ≥ 3:1 against adjacent colours, in both themes.

### P1-16 · Destructive and misleading buttons [V]
- **Current:**
  - Remove project uses `btn go` (`4379`).
  - The read-only welcome tells the user to do things it hides (`4457`, `4481`).
  - The agent-off panel names only Codex (`4350`).
  - The copy says the agent starts understanding "for you" (`312`).
- **Proposal:** Fix each one: `danger` style, read-only-aware copy, name every provider, accurate copy.
- **Complexity:** S.

### P1-17 · Documentation matches the product [V]
- **Current:** `docs/console.md:5` says the console has one action and never controls an agent.
- **Proposal:** Rewrite the intro to list what the console can change and what it never does without the user's explicit action.
- **Complexity:** S.

---

## P2 — Visual consistency and refinements

| ID | Finding [tag] | Proposal | Cx |
|---|---|---|---|
| P2-1 | No spacing, radius or type tokens: 36 font sizes, 75 paddings, 24 radii [V] | Token scale (doc 05 §2) and a gradual migration | M |
| P2-2 | 11 ad-hoc breakpoints, no `min-width` queries [V] | Three breakpoints: 640 / 1000 / 1280 | M |
| P2-3 | Two styling systems (`app.css` and `tw:`), plus 164 inline `style=` [V] | Choose one primary layer (doc 05 §5). Remove inline styles as screens are touched. | M |
| P2-4 | Four dialog implementations [V] | One `<dialog>` component (doc 05 §3) | M |
| P2-5 | No `prefers-color-scheme` [V] | Follow the OS when no theme is saved | S |
| P2-6 | Non-mirroring arrows: history, session, breadcrumb "›" [V] | Use `fwd()` and logical glyphs; CSS `:dir(rtl)` for the breadcrumb | S |
| P2-7 | Arabic plurals handled ad hoc [V]; wrong forms for 3–10 and 11+ [H] | `Intl.PluralRules('ar')` helper | S |
| P2-8 | Mixed Arabic register and code-switching [V] | Middle-register pass, aligned with P1-2 | M |
| P2-9 | Header: Live chip always shown; language and theme as icon buttons [V] | IA §3: Live only when not live; ⚙ menu | S |
| P2-10 | Workspace hero repeats counts and duplicates filters [V] | Merge into the filter chips (IA §4) | S |
| P2-11 | Toast live region is re-created each time [V]; may not be announced [H] | One persistent `role="status"` region; length-aware duration; pause on hover or focus | S |
| P2-12 | Streamed chat re-announces the whole transcript [H] | Announce only completed messages through a separate polite region | M |
| P2-13 | Folder list is not a listbox [V] | `role="listbox"` and `option` with `aria-selected`; Enter opens | M |
| P2-14 | Board drag-and-drop has no keyboard equivalent for Reopen [V] | Card ⋯ menu with "Move to…" / "Reopen to…", using the same Core actions | S |
| P2-15 | Emoji as icons (🔔 💬 📎 👥 🌙), not hidden in places [V] | An inline SVG icon set (the code already has `icon()` for stations), `aria-hidden` plus text | M |
| P2-16 | Loading texts without `role="status"` (Overview, wizard, picker, machine) [V] | Reuse `pageLoader()` | S |
| P2-17 | Keyboard shortcuts for frequent actions (none today) [V] | `c` create, `/` search, `g w` / `g p` navigation, `?` help. Must not fire inside inputs. | M |
| P2-18 | Unknown Core blocker strings fall through in English inside Arabic [V] | An Arabic lead line plus the English text in an LTR-isolated block | S |
| P2-19 | Wizard: completed steps not announced; no jump back [V] | Visually hidden "completed"; completed steps become links | S |
| P2-20 | `.svcdef dd` right-aligns LTR values in RTL [V] | `text-align: start` on `.ltr` values | S |

---

## Implementation sequence (independently testable milestones)

Each milestone can ship on its own, is covered by its own tests, and leaves the console fully working.

| Milestone | Contents | Why this order | Exit test |
|---|---|---|---|
| **M1 · Trustworthy states** | P0-1, P0-2, P0-3, P0-4, P0-5, P1-16, P1-17 | Removes every place where the UI states something false or offers something impossible. Small, isolated changes. | The P0 acceptance criteria as `vm`/string tests today. Re-run them in the browser suite when M2 lands. |
| **M2 · Focus, errors, announcements** | P0-6, P1-1, P1-11, P1-12, P1-13, P1-15, P2-11, P2-16 | Makes the console usable by keyboard and screen reader. Needs the shared helpers: focus keys, `openDialog`, inline errors. | The first slice of the browser smoke suite (P1-14): keyboard-only Run and board scenarios in both languages; axe on 6 screens. |
| **M3 · One vocabulary** | P1-2, P2-7, P2-8, P2-18 | Copy only, after M2 so the new announcements use the final words. The owner reviews the Arabic. | Glossary grep test. Owner sign-off on Arabic samples. |
| **M4 · Coming back and carrying on** | P1-3, P1-4, P1-5, P1-7, P1-9 | Fixes journeys D, E, G and I on top of reliable states and vocabulary. | Journey scripts D, E, G, I pass in the browser suite, including a console restart on another port. |
| **M5 · Run and merge flows** | P1-8, P1-10 (including the owner's decision on bulk-approval ticks) | Changes trust-adjacent UI, so it comes after the foundations. | Journeys F and H pass. The approval tests prove that no approval path got shorter than today. |
| **M6 · Navigation** | P1-6, IA moves (Stack → Overview, This machine, ⚙ menu, Live chip), P2-9, P2-10 | The largest structural change. Done last, with every route redirect tested. | A route table test: every hash that resolves today still resolves. A Runs parity checklist. |
| **M7 · Design-system foundation** | P2-1 to P2-6, P2-13 to P2-15, P2-17, P2-19, P2-20 | Can run in parallel with M3–M6, screen by screen, behind the browser suite's visual checks. | Token-usage lint (no new raw px or hex in touched rules); screenshots in 2 languages × 2 themes × 2 widths. |

### Recommended first milestone: **M1 · Trustworthy states**

- About 2–3 days in total.
- No IA, copy or styling decisions are needed.
- Every item has a crisp acceptance test.
- It removes the console's only cases of **showing a false state** (Run, merge) and of **doing something other than what the user chose** (queue agent).
- It touches no trust boundary.
- It is the right base for M2's browser suite.

## Quick wins vs structural improvements

**Quick wins.** Each is S, independent, and has low risk:
- P0-1 · P0-2 · P0-3 · P0-4 · P0-5
- P1-4 · P1-11 · P1-15 · P1-16 · P1-17
- P2-5 · P2-6 · P2-14 · P2-16 · P2-18 · P2-20

**Structural.** Each needs shared helpers, owner decisions, or many screens:
- P1-1 focus keys · P1-6 Runs destination · P1-14 browser suite · P1-2/P2-8 vocabulary and register
- P1-3 server-side last-seen · P1-7 handoff-based switching · P1-8 merge conflict detail
- P2-1/2/3 tokens, breakpoints and one styling layer · P2-4 dialog component

## Decisions needed from the owner

1. **The bulk service approval gets the same explicit tick as per-service approval (P1-10).** This adds one step.
2. **Playwright and axe-core as dev dependencies (P1-14),** and whether CI runs them.
3. **The Runs destination (P1-6)** versus keeping agent controls under Projects and Worktrees.
4. **Arabic glossary and register samples (P1-2, P2-8).**
5. **The primary styling layer (P2-3):** `app.css` with tokens, or Tailwind utilities.
