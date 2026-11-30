# Command Center research (PF-0197)

**Research only. Nothing here is approved for production or used by the console.** Earlier research on Linear, Vercel Geist, Cursor, Raycast, GitHub Primer, Warp, Supabase and shadcn is in [../ui-ux-next/research.md](../ui-ux-next/research.md) (PF-0189) and is not repeated.

This file adds runtime and service consoles, agent-orchestration interfaces, and drawer-versus-page guidance.


Researched 2026-11-30 from official docs, changelogs and blogs where possible. [2nd] marks secondary or community sources. I did not log in to any product, so every UI claim comes from documentation text, screenshot captions, or search snippets.

## 1. Runtime / service consoles

**Docker Desktop**: https://docs.docker.com/desktop/use-desktop/container/ and https://docs.docker.com/desktop/use-desktop/logs/
- Compose apps show as **expandable groups** in the container grid. The project row has project-scoped actions: start/stop, pause, restart, details, delete, and "Open in VS Code". Checking the project's checkbox selects all of its containers for **bulk actions**.
- Each row offers start/stop/pause/restart, **open exposed port in browser**, copy `docker run`, terminal/exec, and delete. A **Columns** picker shows or hides metric columns (CPU, memory, I/O, PIDs, last started), and the choice persists. There is also an "Only show running containers" toggle and a name search.
- Container detail tabs: **Logs** (search, timestamps, clear), **Inspect**, **Exec/Debug**, **Files**, **Stats**.
- A separate **unified Logs view** merges all containers and builds. Its filter panel has checkboxes per container or per whole Compose stack, a regex search, **saved filter presets**, display settings (timestamps, wrap lines), and export. Rows are Timestamp, Object, Message with an expand arrow. The docs do not mention pause or live-tail controls.

**Railway**: https://docs.railway.com/overview/the-basics, https://docs.railway.com/deployments/staged-changes
- The **project canvas** is the default view. Clicking a service tile opens a service panel with tabs: Deployments, Variables, Metrics, Settings, and Backups (Backups appears only when a volume is attached). Settings holds Source, Networking and the build/start commands. This is a clear example of keeping advanced config behind a tab.
- **Staged changes**: edits are collected rather than applied immediately. A canvas banner counts pending changes, staged items are tinted purple, "Details" shows an old/new diff with a discard control per change, and "Deploy" applies them all, with an optional message recorded in the activity feed.
- Logs are per service in the Build and Deploy tabs, plus a project-wide Observability page. Variables are scoped per service, and another service uses them through explicit reference variables.

(Render and Fly were not researched because of time. They are omitted rather than guessed.)

## 2. Agent orchestration UIs

**GitHub Copilot: Agent HQ / mission control / Agents tab**: https://github.blog/changelog/2026-01-26-introducing-the-agents-tab-in-your-repository, https://docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/manage-and-track-agents, https://github.blog/ai-and-ml/github-copilot/how-to-orchestrate-agents-using-mission-control/
- The repository **Agents tab** puts the session list on the left and the selected session's log on the right (described in the screenshot alt text). The log **groups similar tool calls**, gives each tool call its own icon, shows inline output previews, and has diffs that expand with one click. Each session links to its PR in one click and has a "Continue in Copilot CLI" button that copies a resume command.
- The session view shows progress, token usage and duration. A **steering prompt box** sits under the log, and a steer applies after the current tool call finishes. **Stop session** keeps commits that were already pushed. Archive lives under the kebab menu with a confirm dialog. Archived sessions are kept, not deleted.
- An Agents **panel can be opened from any page**, so you can delegate or check status without navigating away. Mission control's recommended review order is session log, then files changed, then checks.

**OpenAI Codex app**: https://learn.chatgpt.com/docs/environments/git-worktrees, https://developers.openai.com/codex/agent-approvals-security.md
- You choose **Local or Worktree per thread**, and the starting branch, in a selector under the composer. A **"Hand off"** action in the thread header moves a thread and its code between Local and its worktree. Each thread keeps the same worktree over time.
- The thread header has an "Open" button (opens the IDE or terminal at the worktree) and a **"Create branch here"** button that suggests a `codex/` prefix.
- Cleanup policy: the 15 most recent worktrees are kept by default, and the limit is configurable. Worktrees tied to pinned or in-progress threads are never deleted. A snapshot is saved before removal, and the thread offers a restore when reopened.
- The **permissions control sits below the composer**. The sandbox (technical boundary) and the approval policy (when to stop and ask) are separate settings. "Approve for me" sends eligible prompts to a reviewer agent.

**Conductor**: https://www.conductor.build/docs/core/parallel-agents, https://docs.conductor.build/core/scripts, https://www.conductor.build/llms-full.txt
- Every task is a **workspace** with its own branch/worktree, files, terminal, diff and review path. The sidebar labels a workspace with its **PR title if one exists, otherwise the branch name**. Workspaces are named after cities.
- The documented states are workspace `initializing / ready / sleeping / archived` and agent `idle / working / error` (from the API docs; the visual treatment is not documented).
- Repo-level **setup, run and archive scripts**. A "Run" button in the bottom-right launches the run script, and each workspace gets **10 allocated ports** (`$CONDUCTOR_PORT`..+9), which avoids port clashes between parallel dev servers. "Create PR" injects an editable prompt.

**Linear agent sessions**: https://linear.app/developers/agent-interaction, https://linear.app/changelog/2026-06-11-coding-sessions
- Session states: `pending, active, awaitingInput, error, complete, stale`. They are **derived from the last emitted activity**, so there is no manual state management. If an agent does not respond within 10 seconds of creation it is flagged unresponsive. After 30 minutes without activity the session is "stale", which can be recovered.
- Typed activity cards: thought, action (start state, then a result), elicitation (a question to the user), response, error, prompt (user). Thought and action entries can be **ephemeral**, meaning the next activity replaces them, which works as a live "currently doing" line.
- A session-level **plan checklist** whose steps are pending, inProgress, completed or canceled (technology preview). An "Open" external-URL button links to the agent's own dashboard or PR. Delegation happens through assignment, so the issue carries the session.

**Cursor agents** (official docs: https://cursor.com/docs/cloud-agent; sidebar details are [2nd] from forum staff replies, e.g. https://forum.cursor.com/t/agents-approval-window/170388)
- Cloud agents work on a separate branch and hand off a PR. The same agent is visible on web (cursor.com/agents), desktop, mobile and Slack. Team settings control who may send follow-ups.
- [2nd] Grouping the Agents sidebar "by Status" adds a **"Needs Attention" section** that collects agents blocked on the user (approval, question, plan ready) and finished but unreviewed work. An amber dot means the agent is waiting for you.
- [2nd] There are user bug reports of rows stuck on "Starting up", Stop All not working, and zombie "done" entries. These show that **stale and phantom states need an explicit cleanup path**.

**Factory**: https://factory.ai/news/factory-desktop, https://docs.factory.ai/features/missions/overview
- Multi-session desktop app: switch between active sessions without losing context. In Missions, you can pause the orchestrator, ask it to re-plan, then resume. Factory runs work in parallel only where coordination overhead is low and otherwise runs it sequentially.

**Devin**: https://docs.devin.ai/api-reference/sessions/list-sessions
- Session status enum (API): new, claimed, running, exit, error, suspended, resuming, plus a `status_detail` field. Archiving suspends ("sleeps") a running session, and sending it a message resumes it. I did not see the UI itself.

**Amp**: https://ampcode.com/news/agents-panel
- The Agents panel lists the active working set. **j/k** move between threads, **Space** expands a thread to show its last message or tool result inline, **Enter** opens it, **e** archives it. The docs advise archiving old threads to keep the list down to the current working set. Thread Map (a graph of related threads) is [2nd].

## 3. Detail page vs drawer, RTL

- **Linear Peek** (https://linear.app/docs/peek, which returned 404 to my fetcher, so this is from search snippets [2nd]): Space toggles a preview of the focused list item, holding Space shows it only while held, and arrow keys or J/K move the preview through the list. The full issue page stays the canonical view.
- **Primer Dialog guidelines** (https://primer.style/product/components/dialog/guidelines): has a right-hand side-sheet variant and becomes a bottom sheet or fullscreen on narrow viewports. A preview build says side sheets overlay the page and should not allow interaction with the rest of it, and that a feature needing its own navigation should get its own page. That build is [2nd] and may differ from the live docs.
- Cognite and Workday [2nd]: use a drawer for comparing or glancing without losing context, and a page for complex, multi-step work.
- **RTL**: Material bidirectionality (https://m2.material.io/go/design-bidirectionality) mirrors layout and directional icons (back/forward, progress) and does not mirror clocks or physical objects. Systems disagree about media icons (Microsoft keeps their orientation, Wikimedia Codex mirrors them: https://doc.wikimedia.org/codex/latest/style-guide/bidirectionality.html). I found no RTL-specific dashboard reference from the products above.

## 4. Applicable patterns for YallaFlow pages

1. **Attention-first grouping** (Cursor "Needs Attention", Linear awaitingInput): the top of the Agent Control Center lists sessions blocked on the human, such as approvals, questions or gates, ahead of running and done sessions.
2. **Derived status from last event** (Linear): compute session state from the bridge's last event, with explicit `stale` and `unresponsive` timeouts rather than stuck "Starting up" rows (the Cursor bug reports [2nd] show the failure mode).
3. **One small vocabulary of session states**, for example queued / starting / working / waiting-for-you / error / done / stale, shown as a dot plus a word, never color alone.
4. **List + log split** (GitHub Agents tab): sessions on the start side, the selected session's grouped activity on the end side. Tool calls are grouped with icons, and diffs collapse.
5. **Ephemeral "now doing" line** (Linear ephemeral activities): a single live line per row that each new activity replaces, with the full timeline only in the detail view.
6. **Row identity = work item + branch/worktree label** (Conductor shows the PR title, otherwise the branch). Each row names PF-id, stage, agent, and branch, with the worktree path behind a copy or "Open" button (Codex).
7. **Stop that preserves work** (GitHub "Stop session keeps commits") and **steer box under the log**, with the note "applies after current step". Archive goes behind a menu with a confirm.
8. **Per-workspace port allocation and Run button** (Conductor): parallel worktrees get non-clashing ports, and Runtime & Services shows which worktree owns each service.
9. **Compose-style grouping with group actions** (Docker): group services by project or worktree, with an expandable group row offering start/stop/restart-all and a per-row Open app (port link), Logs and kebab menu.
10. **Unified logs with source filter checkboxes and saved presets** (Docker Logs view): one stream, filterable by service or group, with regex search and timestamp/wrap toggles. Per-service logs are also available in the service detail.
11. **Progressive disclosure via tabs and staged edits** (Railway): the service drawer has tabs Overview / Logs / Config / Advanced. Config edits are staged behind a pending-changes banner with an old/new diff and a single Apply, which fits a "trust" step for discovered services.
12. **Explicit isolation choice at launch** (Codex Local vs Worktree selector, starting branch) plus **cleanup policy shown in the UI**, for example keep N worktrees and never auto-remove active or pinned ones.
13. **Peek drawer + canonical page** (Linear Peek, Primer side sheet): Space or a click opens a work-item drawer for status, session and next action. Gates, specs and evidence open the full detail page. The drawer is modal and becomes fullscreen on narrow screens.
14. **Keyboard list navigation** (Amp j/k, Space expand, e archive). In RTL, mirror the layout and directional chevrons, but keep logs, paths, branch names and code LTR.
15. **Review order prompt** (GitHub mission control): log, then diff, then checks. This maps to YallaFlow's activity → changes → verification evidence.

## 5. Honesty note

- All of these products' UIs are login-gated or desktop apps. I saw none of them running. Everything comes from docs text, screenshot alt text and search snippets.
- **Not verified**: Linear Peek (the page returned 404 to my fetcher; snippets only); Cursor sidebar status grouping and colors (forum only, not official docs); Conductor's visual status indicators, Run tab output and diff/checks UI (not documented on the pages I read); how the Codex app sidebar groups threads; how mission control displays session status; Railway's Alt+Deploy behavior (older docs only); Primer side-sheet rules (preview build); Amp Thread Map; the Factory session UI layout (marketing only).
- **Not covered**: Render, Fly.io, and the Copilot coding-agent workflow-approval UI.
- I ignored a page (ampcode.com/security) whose title carried instructions addressed to LLMs.
