# Comparison and recommendation (PF-0197)

**This is design only. No application code was changed.** The recommendation is for the owner to decide on.

## What all three directions share

- **Sidebar, following the owner's IA.**
  - At the top, a project card with a project switcher.
  - The three core pages: **Workspace**, **Agent Control Center**, **Runtime & Services**.
  - A labelled **Supporting** group: Pending actions, Verification, Project knowledge, Analytics, Settings.
  - There is no separate Work Items entry, and no page appears twice in the navigation.
  - Tablets use an icon rail. Phones use five bottom tabs.
- **Workspace is the existing flow page, refined, not replaced.**
  - It keeps the seven stations, board and list, search and filters.
  - A **Next action** bar at the top is built from the decisions that are pending.
  - One compact summary row: agents, runtime, last check, knowledge needing care.
  - Empty stations fold to a narrow strip. Cards are improved and each has a ⋯ menu.
- **Every screen in five states:** running, empty, blocked, failed, waiting for approval. Each also works in Arabic RTL and English LTR, light and dark, desktop, tablet and phone, and Guided and Expert modes.
- **Marks** label each control as Exists, Proposed or Needs engineering (see [capabilities.md](capabilities.md)).
  - Unsupported actions are always disabled: assigning an agent to one item, a diff view, live log streaming, several sessions per agent, parallel lanes, automated merge.
  - No metric is shown that the console does not record.

## The three directions

| | **A · Operator** | **B · Canvas** | **C · Ledger** |
|---|---|---|---|
| Idea | A dense mission control. Inspired by Docker Desktop and GitHub's Agents tab | A spatial map of relationships. Inspired by Railway's canvas | A calm, master–detail design led by typography. Inspired by Linear and the Codex app |
| Agent Control Center | Installed and connected agents side by side. Sessions grouped Needs you / Running / Queued / Idle, beside the selected session's log, rules, permission card and steering box. Queue and worktree tables below | Three linked columns: agents → sessions → work and worktrees. The queue is a chain, parallel lanes a ghost node. An inspector shows Activity, Rules and Controls | A one-sentence summary ("Codex is working on PF-0042…"), then a "who is doing what" table with a detail pane. Machine, project, queue and lanes in folding sections |
| Runtime & Services | A health line with Open app / Start all / Stop project. Rows grouped like Compose stacks. Logs docked below. A **Needs attention** column for trust, failures and discovered services | A service graph with dependency arrows and zones, and an inspector (Overview / Logs / Trust / Config, with a staged config change). Falls back to a list on phones | A status sentence, then one services table with a Depends-on column. Tabs below for Logs, Discovery, Trust & approvals, Advanced |
| Work item | A **drawer** from cards and session rows, with "Open full page" | A **full page**: lifecycle rail, content tabs, control column | Both: a **split pane** in the list view, and the full page |
| Strengths | Shows the most on one screen. Things waiting for you are hard to miss. Runtime is the most complete consolidation | Shows how things relate (who works on what, what depends on what) at a glance. The most distinctive look | Easiest to read and to learn. The best Guided experience. Arabic headings in Naskh read well |
| Weak points | Dense for a first-time user. Expert mode was not checked on every state | Connector lines are fragile in RTL, on resize and with many items. Uses more space. Phones lose the canvas | Less visible at a glance. The services table scrolls sideways on phones. The narrow work-item pane shows only the current station's label |
| Engineering cost (estimate) | Medium. Mostly a re-layout of data that exists | High. SVG layout code, keyboard and screen-reader paths for the graph | Low to medium. Tables and panes close to today's code |

## Recommendation

**Use A · Operator as the base, with two things borrowed from C.**

1. **Why A.** The brief asks for a command center where attention comes first. A puts what needs you at the top of the Agent Control Center. It puts the session list next to its log, which is the pattern GitHub's Agents tab and Cursor's "Needs attention" converge on. Its Runtime page brings status, actions, open-app, logs, discovery and trust into one view without hiding any existing rule. It also maps most directly onto data and controls that exist today, so it carries the least risk of shipping something that only looks finished.
2. **From C:**
   - The **one-sentence summary** at the top of the Agent Control Center and Runtime, in Guided mode.
   - The **split-pane** reading of a work item in the list view, as well as A's drawer.

   Both answer A's main weakness: it is dense for beginners.
3. **Leave B's canvas** as a possible later "map" view of Runtime. It shows dependencies best, but it costs the most to build and to make accessible, and it needs a list fallback anyway.

### Things to decide before implementation

- Approve the direction, or a different mix.
- Approve the core and supporting IA. This renames «المهام» back to **مساحة العمل** (Workspace), which the sidebar change PF-0196 had named «المهام».
- Choose the work-item pattern: drawer + full page (recommended), split pane, or page only.
- Decide whether any "Needs engineering" item should be built along with the redesign. The ones that matter most are live log streaming, branch and worktree on the item, and "stale / unresponsive" session states (UI only).

## Sources

- [research.md](research.md) for this phase.
- [../ui-ux-next/research.md](../ui-ux-next/research.md) for PF-0189.
- [capabilities.md](capabilities.md) for what exists in the code.
