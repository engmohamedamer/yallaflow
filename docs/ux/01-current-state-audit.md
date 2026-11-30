# YallaFlow Console — Current-State UX Audit (Phase 1)

Status: **analysis only. No UI or application code was changed.** Work item: PF-0188.
Baseline: version 1.5.5, commit `5b9190c`, branch `feature/phase1-onboarding`.

Companion documents:
- [02 — User journeys](02-user-journeys.md)
- [03 — Information architecture](03-information-architecture.md)
- [04 — Prioritized roadmap](04-prioritized-roadmap.md)
- [05 — Design-system proposal](05-design-system-proposal.md)

## How to read this audit

Each finding has one of two tags:

- **[V] Verified.** Seen in the code at the cited location.
- **[H] Hypothesis.** The code shows the cause, but the effect needs a runtime, browser or screen-reader check before anyone builds on it.

Notes on the references:
- Paths are relative to the repository root.
- Line numbers are from `5b9190c`. Most refer to `resources/console/app.js`, which this document calls `app.js`. A sample of the references was re-checked against the code. Because `app.js` lines are very long, a few references may be off by a line or two.
- This audit read code only. **No browser, screen reader or real device was used.** Windows and macOS behaviour is unverified, as it is everywhere else in the project.

The earlier proposal, [`research/ux-1.5.2/PROPOSAL.md`](../../research/ux-1.5.2/PROPOSAL.md) (PF-0120, written against 1.5.1), is the starting point. Most of its 1.5.2 items have shipped:
- honest copy with fallbacks;
- a working `＋` on the New gate;
- the "Set up YallaFlow here" connect flow;
- the readiness model;
- Codex install, sign-in and connection test;
- Workspace = Flow + List.

This audit does not repeat those items. It looks at what the product is **now**.

---

## 1. Product understanding

### 1.1 What the console is

YallaFlow is an engineering-governance layer for AI coding agents. It provides durable project memory, adaptive workflows, and evidence-backed delivery. The Console (`yallaflow console`) is its local web interface. It is served from `127.0.0.1` with a per-run token, and it does four things:

1. **Shows** YallaFlow state:
   - work items moving through five stations (Understand → Decide → Change → Verify → Remember);
   - project memory;
   - verification evidence;
   - Git worktrees.
2. **Performs governed writes** through YallaFlow's own CLI commands:
   - Create work;
   - item actions;
   - review-gate decisions;
   - baseline approval;
   - project setup (`init`) and the new-project wizard.
3. **Runs local services** after explicit approval of their exact commands (Run).
4. **Hosts agent sessions**. This is opt-in. Codex runs as a managed session. Claude Code is experimental and connects through a terminal. Agent sessions add queue and parallel runs, plus Review & Merge.

The target users are developers using AI coding agents, alone or in a team. The audience runs from first-time users to advanced users who run parallel lanes. The UI is bilingual and **Arabic-first**: `index.html` defaults to `lang="ar" dir="rtl"`.

### 1.2 Architecture facts that shape UX

| Fact | Effect on UX | Ref |
|---|---|---|
| **[V]** One vanilla-JS IIFE: 5,956 lines, 711 KB, unminified, no build step | Every screen shares one global state. A change anywhere can affect everything. | `app.js` |
| **[V]** `render()` rebuilds the whole page as an HTML string and assigns `#app.innerHTML`. Since 1.5.2 it is skipped when the HTML is identical and the DOM is clean, and deferred while the pointer is held. | Focus, open `<details>`, typed values and scroll position must be saved and restored by hand. Anything not on the keep-list is lost on a redraw (§3). | `app.js:5104-5160`, `5082-5103` |
| **[V]** Live updates come from a streamed `/api/events`. Run polls every 3 s, machine jobs every 1 s, the wizard every 1.2 s, and the working line ticks every 30 s. | Frequent redraws on Run, during agent work and during project creation. | `app.js:5313`, `3561`, `3131`, `3957`, `1206` |
| **[V]** Two styling systems: `app.css` (1,455 lines) plus Tailwind `tw:` utilities in `tw.css` (about 201 uses) | Two ways to style the same thing (see doc 05). | `index.html:7-8`, `tailwind.input.css` |
| **[V]** Strings are inline pairs: about 1,996 `A('ar','en')` calls and no catalogue | Copy cannot be reviewed as a whole. Wording drifts (§4). | `app.js:28` |
| **[V]** UI tests read `app.js` as text, and some evaluate code through `vm`. There is no browser-driven test. | Focus, contrast, RTL layout and live regions are never tested in CI. | `test/console-*.test.js` (33 files) |
| **[V]** The server enforces the trust boundaries: loopback only, token, Origin and Host checks, fixed write routes, `MONITOR_ONLY` (405), and confirmations carried in the request | UX changes can move controls around without weakening security, as long as they keep calling the same routes. | `src/console/server.js`, `docs/console.md` §Security |

### 1.3 The documentation contradicts itself

**[V]** `docs/console.md:5` still says the console has "**one action, Create Work** … never starts or controls an agent". Later sections of the same file describe:
- item actions;
- gate decisions;
- the Agent Workspace;
- queues and parallel lanes;
- Review & Merge;
- Run;
- the wizard.

A reader who stops after the first paragraph gets the wrong idea of what the console can do. This is also a trust message: users need to know exactly what the console can change.

---

## 2. Screen inventory

| # | Screen / surface | Route | Main code |
|---|---|---|---|
| S1 | Header: project switcher, team indicator, Workspace · Project · More, Create work, Live chip, bell, language, theme | all | `topbar()` `app.js:250` |
| S2 | All projects: welcome and intent cards, "Needs you" inbox, project cards, agents and lanes | `#/projects` | `viewProjects()` `4476`, `welcomePanel()` `4456`, `projectCard()` `4768` |
| S3 | Workspace · Flow board | `#/map` | `viewMap()` `529` |
| S4 | Workspace · List | `#/lines` | `viewLines()` `555` |
| S5 | Work item page: next step, actions, station chain, details tabs, history, developer commands | `#/item/<id>` | `viewItem()` `750` |
| S6 | Review gate and baseline decision dialogs | dialog | `openGate()` `1898`, `baselineDecision()` `701` |
| S7 | Project · Overview, which is also the greenfield setup checklist | `#/overview` | `viewOverview()` `2296`, `greenfieldOverview()` `2409` |
| S8 | Project · Run | `#/run` | `viewRun()` `3450`, `runFind()` `3366`, `runApprove()` `3398`, `serviceCard()` `2698` |
| S9 | Project · Settings: agents, services, team mode, project mode | `#/settings[/…]` | `viewSettings()` `3474`, `agentsSection()` `3245` |
| S10 | New-project wizard (4 steps) | `#/new` | `viewNew()` `3724` |
| S11 | Folder picker and "Set up YallaFlow here" preview | dialog | `renderFolder()` `4191`, `previewPanel()` `4171` |
| S12 | Floating agent chat: project chat or item chat | overlay | `agentPanel()` `1621`, `agentDock()` `1334` |
| S13 | Queue sheet, Parallel sheet, Review & Merge, Clean up | dialogs | `openQueueSheet()` `843`, `openParallelSheet()` `875`, `openReview()` `1016` |
| S14 | More · Worktrees, which also holds Agents and queues | `#/team` | `viewTeam()` `4799` |
| S15 | More · Insights | `#/insights` | `viewInsights()` `4821` |
| S16 | Cross-cutting: toasts, attachment drawer, bell panel, "Since you were last here" digest, error bars | — | `toast()` `2159`, `drawer()` `2061`, `notesPanel()` `2177`, `digestCard()` `2216`, `banner()` `301` |

---

## 3. Screen-by-screen audit

Every screen below follows the same template:
- **Purpose**
- **Actions** (primary, then secondary)
- **Hierarchy**: the rendered order of sections
- **Issues**

### S1 — Header

- **Purpose.** Orientation (which project, which branch, what needs me) and global actions.
- **Actions.**
  - Primary: **＋ Create work**.
  - Secondary: project switcher, Workspace, Project, More, bell, language, theme.
- **Hierarchy.** Logo → switcher (with readiness dot) → Team/Solo indicator and branch → tabs → Create → Live → 🔔 → EN/ع → ◐.

Issues:
1. **[V]** Seven or more controls share one row with no visual grouping. The **Live** chip is always present. It carries information only when the console is offline, yet it takes space next to Create. (`app.js:276`)
2. **[V]** Three header controls have English-only accessible names in both languages:
   - `aria-label="language"`;
   - `aria-label="theme"` (`app.js:278`);
   - the drawer's close button, `aria-label="close"` (`app.js:2066`).
3. **[V]** "Projects" is reachable only through the switcher menu or the bell footer. It is the console's home when nothing is open, and the place every agent request goes, but it is not a visible destination.
4. **[V]** Create work is disabled with only a `title` tooltip when the project is not ready (`app.js:280`). A disabled button cannot take focus, so keyboard and screen-reader users never hear the reason. The New-gate `＋` does it better: it uses `aria-describedby="newgate-why"` (`app.js:499`).
5. **[H]** At narrow widths the label collapses to "＋" (`.lbl`). Whether the row wraps or overflows at 360 px in Arabic needs checking on a device.

### S2 — All projects

- **Purpose.** The home across projects: what needs me, the state of each project, adding and creating projects.
- **Actions.**
  - Primary: open a project, or one of the intent cards (Create / Manage / Monitor).
  - Secondary: the card's ⋯ menu (Open folder, Copy path, Remove), search, filter, sort.
- **Hierarchy.** Welcome (only when there are no projects) → Needs you → toolbar → project cards → agents and lanes.

Issues:
1. **[V]** The card's next action for a project whose understanding is required says "Start project understanding", but it only opens the Flow view (`app.js:4698`).
   - Its order also puts understanding before choosing the agent (`4699-4703`).
   - The server treats choosing the agent as the first required step (`src/console/readiness.js:34-36`).
   - Result: two surfaces disagree about what comes first.
2. **[V]** The Remove-project dialog styles the destructive **Remove** button as `btn go`, the positive primary style (`app.js:4379`). Focus does start on Cancel, which is correct.
3. **[V]** A read-only console's welcome says "Start a new project, or add an existing YallaFlow project", but the buttons for both are hidden when read-only (`app.js:4457`, `4481`).
4. **[V]** "Paused — can resume" on a project's lane row has no button. The user must follow "Queues, merges and session controls →", which lands on **Worktrees** (`#/team`) (`app.js:4611`, `4630`).
5. **[V]** There is no "since you were away" view across projects. The digest exists only per project, on the Flow board (S3).
6. **[V]** The project card labels the understanding chip with the heading "Project memory" (`app.js:4415`, `4434`). This is one of five names for the same concept (§4).

### S3 — Workspace · Flow board

- **Purpose.** See all work by station, spot bottlenecks, and move work.
- **Actions.**
  - Primary: open an item, Create work (`＋` on the New gate).
  - Secondary: filters, search, type filter, drag to move or reopen, the card's Start/Open/Watch.
- **Hierarchy.** Agent strip → queue strip → limit notices → branch banner → readiness card or understanding strip → first tasks → digest → hero (ring, greeting, count filters) → first-run note → integrity panel → filter bar → board.

Issues:
1. **[V]** Up to ten bands can sit above the board before the first card appears (`app.js:5131` builds the list). On a laptop screen, the board, which is the reason to visit this page, can start below the fold. *[H] for the exact pixel height.*
2. **[V]** There are two sets of quick filters for the same `flt.st` state:
   - the hero's count buttons (`app.js:322`);
   - the filter-bar chips (`app.js:511`).
3. **[V]** The hero greets with "Good morning" or "Good evening" and an emoji, which takes vertical space. Its sentence ("N open items are on average X% along") repeats the counts shown right next to it (`app.js:316-335`).
4. **[V]** The bottleneck badge ("Bottleneck: work waits here") is a useful insight, but it is computed only from items in state `you` (`app.js:533-534`).
5. **[V]** Drag-and-drop is pointer-only (`draggable="true"`, `app.js:523`; `dropOn` `1983`).
   - Advancing one stage has a button equivalent on the item page.
   - **Reopen to an earlier station** is offered by drag on the board, or by the Reopen dialog on the item page. The board itself has no keyboard path.
6. **[V]** The empty-station placeholder is a bare "—" (`app.js:536`).
7. **[V]** Agent events on this view call the whole-page `render()` (`app.js:1147`, `1150`). Keyboard focus on the board is lost while an agent works (§5).
8. **[V]** Copy says the agent starts project understanding "for you" (`app.js:312`). Elsewhere the console says "No session starts on its own" (`app.js:385`), and the user must click or copy a request (`app.js:455`).

### S4 — Workspace · List

- **Purpose.** A sortable, scannable list. It is also where items are selected for a queue.
- **Issues.**
  1. **[V]** The List omits `digestCard()`, which the Flow board shows (`viewLines` `555` vs `viewMap` `542`). A user whose saved view is List never sees "Since you were last here".
  2. **[V]** "Select for a queue" appears only on List and only with agents on (`app.js:515`). The Parallel option disappears silently when more than 4 items are selected (`app.js:841`).

### S5 — Work item page

- **Purpose.** Answer three questions: what is the state, what happens next, and who acts.
- **Actions.**
  - Primary: **Review and decide** (gate), **Continue with the agent here**, Answer.
  - Secondary: Make active, Advance ("Move to the next stage"), Hold, Close, Reopen, Edit request.
- **Hierarchy.** Back link → header (a 132 px progress ring, ID, copy, type) → queue line → next-step card → action bar → baseline draft → first tasks → chat cue → station chain → detail tabs (Delivery, Request, Attachments, Questions & decisions, QC) → handoff history → developer commands.

Issues:
1. **[V]** The next-step card is good: it names whose turn it is ("Waiting for you / Needs a fix / For the agent", `app.js:2001`).
   - Its sentence is built from Core's blocker strings, translated to Arabic by regex (`blockerText()` `582-606`).
   - Unknown blocker strings fall through untranslated: English text appears inside the Arabic UI.
2. **[V]** The back link always goes to `#/lines`, labelled "All work" (`app.js:761`), even when the user came from the Flow board or the Projects inbox.
3. **[V]** The progress ring is 132 px. The station chain repeats the same progress per station.
4. **[V]** The handoff history renders `from → to` with a hard-coded arrow (`app.js:2014`). The arrow does not mirror in RTL.
5. **[V]** The attachment drawer is an `<aside role="dialog">` with the following gaps (`app.js:2061-2077`):
   - no `aria-modal`;
   - no accessible name;
   - no focus trap;
   - Escape works only while focus is inside it;
   - focus is not returned to the opener on close.
6. **[V]** Arabic glossing: "Verification runs" and the evidence tags show bare IDs (`V-003`) with no plain-language summary of what passed.
7. **[V]** On a project-level page, the floating chat is the **project** chat. On an item page it is the item chat. However, the transcript is loaded per project (`loadAgent` `app.js:1085`), so "earlier conversation in this project" can show another item's messages on this item's page (`app.js:1653`).

### S6 — Gate review and baseline decision

- **Purpose.** Record an explicit human decision. This is a trust boundary.
- **Issues.**
  1. **[V]** Approving project understanding takes three or four inputs:
     - a mandatory note;
     - the "I reviewed…" tick;
     - a second tick when the draft has gaps;
     - Approve.
     (`app.js:701-725`.) **This is deliberate and must be kept** (see the trust boundary in `docs/console.md` §Review-gate decisions). The UX cost can be cut without removing any input, for example with quick-note chips like those the gate dialog already has.
  2. **[H]** `baselineDraft()` returns `''` when the draft has no facts (`app.js:611`), and the decision form is rendered inside it. A draft awaiting review with zero facts might show no decision controls.
  3. **[V]** The Review & Merge heading is a fixed string: "DONE ✓ · changes NOT MERGED yet" (`app.js:1034`). It is shown whatever the task's actual state.

### S7 — Project · Overview

- **Purpose.** What the project is: understanding, brief, memory facts with freshness, stack, modules, coverage. For a greenfield project it is the setup checklist.
- **Issues.**
  1. **[V]** For a greenfield project, agent setup is offered three times on one screen:
     - the readiness agent step (`app.js:442`);
     - the checklist's Agent row (`2428`);
     - the Start-here button (`2443`).
  2. **[V]** The checklist judges the agent by the console-wide `agentsOn` ("Agent Workspace is on"), not by this project's chosen agent (`app.js:2428`).
  3. **[V]** "Reading the project…" is a plain `<p>` with no `role="status"` (`app.js:2297`). The shared `pageLoader()` does have the role.
  4. **[V]** "Greenfield" and "brownfield" leak into user copy (`app.js:2420`, `3489`).

### S8 — Project · Run

- **Purpose.** Get the app running and keep it running.
- **Actions.**
  - With no services: **Ask the agent to set it up** or **Scan the project**, then **Use the selected services**, then **▶ Approve and start the app**.
  - With services: **▶ Start project**, **■ Stop project**, and per row Start, Stop, Restart, Logs, Edit, Review and trust.

Issues:
1. **[V] Critical.** One failed `loadRuntime()` during the 3-second poll sets `runtime = { error }` and drops the previous data (`app.js:2473`). `viewRun()` then replaces the whole tab with the error bar (`app.js:3452`). Service rows, open logs, the edit form and the approval card all vanish until a later poll succeeds.
2. **[V]** `runFind()` never shows a plan-load error (`app.js:3366-3396`). Only `planSection()` in Settings does (`app.js:2917`). A failed load looks like "no plan yet".
3. **[V]** "▶ Approve and start the app" is offered without checking whether the platform can start services (`app.js:3421`). The run buttons are hidden when it cannot (`app.js:3117`). *[H]: whether the server then refuses cleanly.*
4. **[V]** The button "Turn them on under Agents" (`data-goto-agents`, `app.js:2895`) is rendered inside "Find more services" on Run. Its handler only scrolls to `#setup-agents`, which exists only in Settings (`app.js:5494`). **On Run it does nothing.**
5. **[V]** One concept, two verbs. The approval card says *approve* (`3409`). The service row and review panel say *trust* ("Review and trust", "changed since you trusted it", "Trust this service", `2711`, `2940`).
6. **[V]** Two confirmation levels for the same act:
   - bulk approval is one click, with no tick (`3421`);
   - per-service trust needs a ticked box (`2940`).
7. **[V]** "Shared" means two things on one row:
   - a red chip for infrastructure shared with other projects (`2735`);
   - 👥 "shared in the repository" for a definition committed to Git (`2695-2696`).
8. **[V]** A failed trusted service shows both "Start" in its header and "Start again" in its failure block (`2728`, `2673`).
9. **[V]** The scan has five names: "Scan the project", "quick scan", "Scan again", "Analyze project", "Analyze again" (`2902`, `3374`, `3387`, `3395`).
10. **[V]** Step 3 of the plan says "Saved services appear under *Run the project*" (`2916`). No heading has that name any more.
11. **[V]** Restarting a service after a port conflict takes about six clicks, because changing the port ends trust:
    - Start again → port form → Use this port → Review and trust → tick → Trust → Start.
    (`3546`, `2586`, `2642`.)
12. **[V]** Disabled Start, for an app running outside YallaFlow, explains itself only through `title` (`2725`, `3108`).
13. **[V]** Below 1000 px the side column ("Open quickly" links) stacks under everything, including the collapsed "Find more services" (`app.css:1191`).

### S9 — Project · Settings

- **Purpose.** One-time and occasional configuration: agents, service definitions, stack, team mode, project mode.

Issues:
1. **[V]** Settings → Services never lists the existing services, and there is no "0 services" empty state (`app.js:3484`). It points back to Run.
2. **[V]** The **Stack** section sits under the heading "Define services manually" (`app.js:3484`), but it has nothing to do with defining services.
3. **[V]** Opposite scope defaults:
   - the add form's "This machine only" checkbox is unticked, so a new service is shared by default (`3306`);
   - the edit and port forms default their radios to "This machine only" (`2500`).
4. **[V]** "On this machine" (agents) and "This machine only" (service scope) reuse the same words for unrelated ideas.
5. **[V]** Three different scan buttons:
   - "Rescan this machine";
   - stack "Scan"/"Rescan";
   - the setup guide's "Scan now".
   (`3268`, `3062`, `3033`.)
6. **[V]** Agent checklist rows show pass or fail through glyph colour only. The ✓/✗ glyphs are `aria-hidden`, and a passing row reads the same sentence as a failing one (`3249`). The Codex "Adapter" row shows a version even when it fails (`3212`).
7. **[V]** A machine-check fetch error shows the raw message with no Retry (`3168`). Job polling swallows errors and retries forever (`3147`).

### S10 — New-project wizard

Issues:
1. **[V]** On a first run the folder is empty: `parentGuess()` returns `''` (`3632-3635`). The page shows "will be created at: —", and Next fails with "Choose the folder…" (`3912`).
2. **[V]** In this mode the picker's button says "Create the project here" (`4156`), but it only sets the location.
3. **[V]** Changing steps calls `render()`, and focus drops to `<body>` (`3911-3920`). Validation errors appear only in a top error bar, with no `aria-invalid` and no focus on the field (`3729`, `3733`).
4. **[V]** Completed steps are marked by a visual ✓ only. Earlier steps cannot be clicked; Back goes one step at a time (`3681-3685`, `5402`).
5. **[V]** A failed tool check becomes `{tools: []}`, so every tool shows "not found" (`3628`). A failed catalogue load has no Retry (`3727`).
6. **[V]** Creation progress is not announced. Only the `progressbar` attributes change on each 1.2-second poll (`3873`, `3994`).

### S11 — Folder picker and connect preview

Issues:
1. **[V]** No busy state between "Set up YallaFlow here" and the preview: `renderFolder()` is not called before the await (`4250-4254`). A preview failure goes to the list view's error, not to the preview (`4252`).
2. **[V]** The folder list is `<ul role="list">` of `aria-pressed` buttons, not a listbox. The "open" arrow is `tabindex="-1"` (`4125`, `4216`). *[H]: in screen-reader browse mode, Enter selects a folder but never opens it.*
3. **[V]** Different add paths land on different pages:
   - connect lands on Flow (`4276`);
   - "Open this project" lands on Overview or Settings (`4316`);
   - the wizard lands on Overview (`5435`).
4. **[V]** An empty folder in Manage mode offers "Start a new project here" (`4158`). That path creates a project with no name or idea, even though the preview text says "the project starts from your idea and requirements" (`4179`).
5. **[V]** The breadcrumb separator "›" is hard-coded in CSS and does not mirror in RTL (`app.css:981`).
6. **[V]** The preview copy uses the internal term "lanes" (`4185`).

### S12 — Floating agent chat

Issues:
1. **[V]** "Session" means two things:
   - "Enable agents for this **session**" (one console run, `4329`);
   - "Start Codex **session**" (an agent session, `1647`).
2. **[V]** The enable dialog says the choice "ends when the console stops" (`4330`). `docs/agents.md:96` says the per-project choice is saved and applied whenever the console opens.
3. **[V]** The agent-off panel says "Starting a session opens Codex" even when Claude Code is available (`4350`).
4. **[V]** `confirmAgents` closes the dialog before the POST, with no busy state. A failure is a 4.2-second toast (`4338-4346`, `2159`).
5. **[V]** On open, focus goes to the first match of `[data-agent-input], button` in document order. That is the header's Enlarge button, not the message box (`1511`).
6. **[V] / [H]** The stream region `.astream` is `aria-live="polite"` (`1693`), and each delta replaces its whole `innerHTML` (`1192`). *[H]: a screen reader may re-announce the whole transcript on every chunk.*
7. **[V]** The working line is `role="status"` and is rewritten every 30 seconds (`1206`, `1399`), so it is re-announced each time.
8. **[V]** The agent-action error bar has no `role="alert"` (`1633`).
9. **[V]** Claude Code has no Stop in the chat, only End session and Unlink (`1670-1672`).
10. **[V]** The floating button changes job. When another item needs attention, it navigates to that item instead of opening the chat, but its `aria-label` still describes the current item (`1342`).
11. **[V]** At ≤560 px the chat fills the screen (100vw × 86vh) and the floating button is hidden (`app.css:736-738`). Minimise "—" and Esc are the only ways out.

### S13 — Queue, Parallel, Review & Merge, Clean up

Issues:
1. **[V] Critical.** In the Queue sheet, ↑/↓ reorder rebuilds the whole dialog (`openQueueSheet()` from `app.js:5682`). That resets two things:
   - the agent radio goes back to **Codex** (`checked` is hard-coded, `851`);
   - the confirmation box is cleared.

   A user who chose Claude Code and then reordered can start a **Codex** queue without noticing.
2. **[V] Critical.** If loading merges fails, the error is swallowed as an empty list (`981`). The lane card then claims "Not merged · Review & merge" whatever the real state.
3. **[V]** The conflict view lists conflicting file paths only, with no diff or hunks. "Send back to its agent" exists only inside the review dialog; the lane card offers only Review again and Abandon (`1007-1009`, `1036`). The browser `confirm()` used for send-back (`5646`) is unstyled and not translated by the page.
4. **[V]** After Shared Mode is enabled from the Parallel sheet, the toast says "Commit .yallaflow/, then start the lanes", and the sheet reopens with its settings reset (`940-941`). The console has no commit action, by design. The user has to leave without a clear way back.
5. **[V]** Resume after a console restart is offered for Codex tasks only. Claude tasks get Retry and Skip (`4549`).
6. **[V]** Queue start, parallel start and cleanup failures are 4.2-second toasts only (`872`, `914`, `974`). Cleanup has no loading state: the API is awaited before `showModal` (`952`).
7. **[H]** Native dialogs are closed and then `render()` replaces their opener, so focus has nowhere to return.

### S14 — Worktrees (with Agents and queues)

Issues:
1. **[V]** The page is titled **Worktrees**. Its intro says it "does not present them as agent sessions" (`4813`), and then it shows an "Agents and queues" section (`4795`) with session and queue controls. Projects cards send users here for "Queues, merges and session controls" (`4630`).
2. **[V]** "Lane" has three meanings:
   - a parallel worktree (the Lane chip, `4525`);
   - the CSS and slot name for every agent row (`xlane`);
   - `.lane` worktree articles (`4806`).

### S15 — Insights

- **[V]** Insights is limited to what YallaFlow records (Done per week, median lead time, pass rate, open work by station), which is honest.
- It is low-traffic, and More is the right place for it. No problems found beyond the cross-cutting ones.

### S16 — Cross-cutting surfaces

1. **[V] Toasts.** One `role="status"` node is created already holding its text, and removed after 4.2 seconds whatever its length (`2159`).
   - Errors use toasts in many places: queue start, cleanup, agent enable, service add.
   - *[H]: a live region inserted already full is often not announced.*
   - Long errors, such as the port-change message (`2642`), cannot be read in time.
2. **[V] Bell panel.** It is `role="dialog"` but is rendered inside the header markup on every redraw (`277`, `2177`). It mixes YallaFlow decisions with agent tool permissions under one heading, "Needs your attention", and the inbox is titled "Needs you" (`4594`). The code itself says the two differ (`1654`).
3. **[V] Digest** ("Since you were last here"):
   - it is built for the current project only (`2197`) and shown only on Flow (`542`);
   - it covers checkpoints, verifications, revisions and Done, but not new items, new questions, pending gates or agent stops (`2205-2208`);
   - it is capped at 6 items (`2200`);
   - "last here" means "since you last pressed *Got it*" (`5718`);
   - the timestamp lives in per-origin `localStorage`, so a console restarted **on another port** shows no digest (`2198`, note at `3592`).
4. **[V] Readiness after approval.** Once understanding is approved, the readiness level is `ready` even when the agent step is `missing` or `off`. Only a `choose` agent step counts as required (`src/console/readiness.js:88-91`). The Workspace readiness card is hidden at `ready` (`app.js:481`). An agent that stopped working on this machine therefore gives no hint on the Workspace until the user tries to use it. *[H]: user impact.*
5. **[V] Error bar.** `banner()` correctly tells three failures apart: offline, missing token, project data (`301-307`). This is a good pattern to reuse elsewhere.

---

## 4. Terminology and language

| Concept | Names used in the UI today | Ref |
|---|---|---|
| Approved knowledge of an existing codebase | project understanding · project discovery · discovery limits · understanding established · project memory · baseline (in docs and commands) | `368`, `2241`, `625`, `2243`, `734`, `4415` |
| Approving a service command | approve · trust | `3409` vs `2711`, `2940` |
| Shared | shared infrastructure · shared in the repository · Shared Project Mode / Team mode | `2735`, `2695`, `2273` |
| Session | a console run ("enable agents for this session") · an agent session | `4329`, `1647` |
| Continue (Arabic «كمّل») | continue the turn · resume a task · continue the queue · continue the merge · continue with another agent | `1443`, `4549`, `4558`, `1007`, `1553` |
| Stop | Stop · Stop turn · End session (Arabic «اقفل الجلسة» / «أنهِ الجلسة») | `1670`, `4526`, `1671` |
| Gate | "the New gate" · "Your work is at the gate" · review gate | `314`, `541`, `1922` |
| Project kind | Greenfield / Brownfield shown raw | `2420`, `3489` |
| Lane | parallel worktree · any agent slot · worktree article | `4525`, `4806` |

**Arabic register.** The owner's guidance is a middle register: neither heavy colloquial nor stiff formal. Today's copy is mixed:
- **[V]** Most strings are heavy Egyptian colloquial, about 112 matches of مفيش / إنت / عايز / دلوقتي. Examples: «مفيش اتصال» (`276`), «عايز تبني إيه؟» (`3735`).
- **[V]** Some are formal MSA: «ماذا تريد أن تفعل؟» (`4459`), «الوكيل لم يحدد…» (`650`).
- **[V]** Some mix English into Arabic: «مفيش filters أو merge drivers خارجية في الريبو» (`894`).
- **[V]** Plurals are handled with ad-hoc `=== 1 ?` ternaries. There is no `Intl.PluralRules`. *[H]: Arabic forms for 3–10 and for 11 and above are wrong in places*, for example `${d} أيام` for d ≥ 11.

---

## 5. Accessibility summary

| Area | Finding | Tag |
|---|---|---|
| Focus loss | Every redraw that changes the page loses focus, except on a short keep-list: `form[data-keep]`, `[data-q]`, `[data-pq]`, `[data-agent-input]` (`5147-5157`). This affects Run polling, agent events on the board, wizard steps and queue reorder. | V |
| Focus ring | `:focus-visible { outline: 3px solid var(--nile) }`. In light theme `--nile #0fae9d` on `--bg #f5f1e8` is about **2.46:1**, below the 3:1 for non-text contrast. | V (computed) |
| Status chips (light) | Chip text is 13.5 px, so it needs 4.5:1.<br>• `chip.fail` (`--clay` on `--clay-soft`) is **3.53:1** and fails.<br>• `done` 5.16, `you` 5.38, `wait` 6.68, `active` 5.57 pass, but only because later rules override the first definitions (`app.css:450`, `549`, `596`). The base rules at `app.css:49-53` would fail.<br>This override cascade is itself a design-system finding (doc 05). | V (computed from the effective rules) |
| Colour plus text | Chips pair colour with a dot and a text label, which is good. Agent and machine checklists rely on `aria-hidden` glyphs and colour. | V |
| Dialogs | 13 native `<dialog>`s via `showModal()` (good). The drawer and the bell are custom `role="dialog"` with no modal semantics. There is no explicit focus return. | V |
| Live regions | 4 `aria-live`, 33 `role="status"`, 38 `role="alert"`. Several are re-inserted on each redraw or rewritten on a timer. Several loading texts have no role. | V |
| Keyboard | Menus (Esc, arrows) and Project tabs (arrows in reading order) are well done. Board drag has no keyboard path. The folder list is not a listbox. | V |
| Motion | A global `prefers-reduced-motion` switch is honoured in CSS and JS. | V |
| Colour scheme | There is no `prefers-color-scheme` in CSS. With no saved theme, the console starts light even when the OS is dark. | V (code), H (effect) |
| Document language | `lang` and `dir` are set on `<html>` on every render. | V |

## 6. Responsive and RTL summary

- **[V]** The CSS is mostly logical: about 96 logical properties against 7 physical ones, and the physical ones are mostly harmless. `.ltr` isolation for IDs, paths and commands is used about 256 times. **RTL is a strength of the current console.**
- **[V]** There are 11 different `max-width` breakpoints (1440 → 420) and no `min-width` queries. They are not a system.
- **[V]** Arrows that do not mirror: history `from → to` (`2014`), session `ago → ago` (`1561`), `3061`, `2873`, and the breadcrumb "›" in CSS (`981`).
- **[V]** `[dir="rtl"] .svcdef dd { text-align: right }` also right-aligns LTR command and path values inside it (`app.css:628`).
- **[H]** The floating button (z-index 60) and the chat-call pill (z-index 61) probably cover the inline-end Cancel of the queue selection bar (z-index 5) (`app.css:689`, `722`, `911`). At ≤760 px the toast sits at bottom 84 px and may overlap the pill.
- **[H]** Narrow-phone behaviour of the header, the board (horizontal stations) and Run needs a real-device pass in both directions. Code alone cannot settle it.

## 7. What already works well (keep it)

- **Three-way failure separation** (offline / token / project data) in `banner()`.
- **The next-step card's "whose turn" line.**
- **Server-enforced trust:** exact-command approval, confirmations in the request, Monitor-only enforced by the server.
- **Readiness derived from Core state,** with no second store.
- **RTL done with logical properties and bidi isolation.**
- **Keyboard support for menus and tabs** that follows reading direction.
- **Honest numbers:** Insights shows only recorded data; "nothing short of Done shows 100%".
- **Copy with an honest fallback** (`copy()` → `selectionCopy` → `manualCopy`).
- **Reduced-motion support.**
