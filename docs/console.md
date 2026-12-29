# The YallaFlow Console

`yallaflow console` opens a local web view of your projects. It shows where every work item stands in the flow, what waits for you, the evidence behind each delivery, and how the work is spread across your Git worktrees.

The console has **one action, Create Work**. Everything else is read-only: it never approves, answers, or runs commands for you, and never starts or controls an agent. You keep working through your coding agent and the CLI, and the console shows the result as soon as it is recorded. Start it with `--read-only` to turn Create Work off as well.

## Start it

```bash
cd your-project
yallaflow console
```

- The console serves `http://127.0.0.1:4747/` (or the next free port) and opens your browser.
- The printed link carries a private token for this run only. Without it, the console shows no project data.
- Press Ctrl-C to stop it. Nothing keeps running in the background.

| Option | Effect |
|---|---|
| `--port N` | Use port `N` (`0` picks a free one). |
| `--no-open` | Print the link without opening a browser. |
| `--project DIR` | Also show the workspace at `DIR`. Repeat it for more. |
| `--poll` | Check for changes every 2 s instead of watching files (for file systems where watching does not work). |
| `--read-only` | Turn Create Work off: the console only shows. |

## Your projects

The console always shows the project you start it from, plus any `--project` you pass. To keep a list of projects you always want to see:

```bash
yallaflow console add [DIR]     # the current directory if DIR is omitted
yallaflow console remove DIR
yallaflow console list
```

- **Where the list lives.** It is a user-level file, never inside a repository: `$XDG_CONFIG_HOME/yallaflow/console.json` (or `~/.config/…`; `%APPDATA%\yallaflow\…` on Windows), readable only by you (mode 0600). `YALLAFLOW_CONSOLE_CONFIG` points it elsewhere.
- **What it holds.** Folder paths only. Each project's state stays in its own `.yallaflow/`.
- **Missing folders.** A saved project whose folder is gone is listed as unavailable, never dropped silently.

## Your first hour: Create, Manage or Monitor (1.5.4)

With no project yet, the Projects page asks what you want to do:

- **Create a new project.** You describe the idea; your agent helps choose the stack and plan the work. Needs an AI agent.
- **Manage an existing project.** YallaFlow first understands the project with your agent and shows what it would add before changing anything. Needs an AI agent.
- **Monitor a project.** Watch an existing YallaFlow project's work. No agent, and nothing in the project changes.

The same panel shows whether an agent is ready on this machine, and opens its setup in place. Nobody is asked whether they are a beginner or an expert: the usual path has few choices, and the rest is under **Advanced**.

### Monitor only

- **A mode of one project.** It is saved for that project in your console list (`console.json`, a `mode` field), never in the project. Other projects in the same console keep their own mode. A project without a saved mode is managed, as before.
- **Only for projects that already have YallaFlow records.** The console shows `.yallaflow` records. A repository without them has nothing to monitor yet; setting it up adds files you review first, and that is Manage.
- **Enforced by the server.** For a monitored project every write, agent action and queue action is refused (`405 MONITOR_ONLY`), whatever the page shows. Opening and reading it writes nothing inside it: no setup scan, no agent settings, no agent check.
- **What it reads.** YallaFlow's own records and Git status. It starts no project service, command or script.
- **Switching.** **Switch to Manage…** on the banner, or **Settings → Project → Switch to Monitor only…**, each with a confirmation. Switching to Monitor is refused while an agent session is open. `--read-only` still makes the whole console read-only.

### Your preferences

Your language, theme, last-used folder, usual agent and first-run choice are kept in `preferences.json` beside `console.json` (readable only by you), so they follow you across restarts and ports.

- **Only known settings are stored.** No password, token or key can be saved there. Whether an agent is installed or signed in is never stored; it is checked again each time.
- **Your usual agent is a suggestion.** It is listed first and marked for a new project, and is turned on for a project only when you click it.
- **Nothing to migrate.** A missing or unreadable file means defaults. A language or theme you already chose in the browser is carried over once.

### Agents on this machine

**Settings → Agents** and the first-run panel show, for each agent, three separate things: the program, the sign-in (your subscription, never an API key), and the console's connection.

- **Codex:** the connection has a **Test the connection** button.
- **Claude Code (experimental):** the connection can only be checked when you start a session; it is never shown as tested ahead of time. On Windows it is shown as **Experimental · not verified on Windows**.

## New project (1.4.0)

**All projects → New project** creates a new project in four steps: idea (name, description, requirements, attachments, location from a home-folder chooser), stack, environment (Docker, local tools or later; Git on by default) and review & create. **Create the project** is bound to the exact plan you reviewed; a plan that installs dependencies also asks for the project name. Progress, the log (collapsed) and failure recovery are shown on the page. When it finishes, the project is added to the console and its Overview opens. **All projects → Add an existing project** opens the folder picker:
- **Browsing.** It works like a file dialog: one click selects a folder, a double click opens it, the arrows move the selection and Enter opens. There is a breadcrumb with Up (Backspace), a path field (`~/…` works), recent locations, and a filter. Each folder is labelled from file names only: YallaFlow project, existing code (with a hint such as Laravel or Node.js), or empty.
- **The action follows the folder.** A YallaFlow project opens. For existing code or an empty folder, **Set up YallaFlow here** first shows exactly what `yallaflow init` would change: `.yallaflow/`, plus a managed block added to `CLAUDE.md`/`AGENTS.md` with your text kept. It also shows the detected stack. No Git command runs on a folder that is not connected yet, so uncommitted changes are not counted; they are never touched.
- **Your first request (optional).** For existing code, the preview asks what you want to do first. It is handed to your agent with the project-understanding request, so the agent looks deeper where it matters. It is kept in this browser only until then; no work item is created, and no project command is run.
- **Confirming.** After you tick *I reviewed these changes*, the console runs the same `yallaflow init`, with its rollback, and the project opens. For an existing codebase, its next step is project understanding.
- **Refused folders.** A hand-edited bootstrap block, a folder inside another YallaFlow project, or a lane is refused, and nothing is written.

The same picker chooses a new project's location, and can create a new folder there. Browsing covers your home folder and this machine's local drives or volumes (see below), and never shows hidden folders. The console starts without any saved project, so the first one can be created here. See [`new-project.md`](new-project.md).

### Navigation (Control Room+, 1.6.0)

The console is laid out as a sidebar, a status bar and the page. In Arabic the whole layout mirrors.

- **Sidebar.** At the top, the project card: the project's initial, name, open work and branch; it opens the project menu (switch project, add an existing one, start a new one). Then three core places: **Workspace** (the station board and list; **All work** is the full list), **Agent Control Center** and **Runtime & services**. Then **Supporting**: **Pending actions** (the decisions waiting for you), **Verification**, **Project knowledge**, **Analytics** and **Settings**. **All projects** is at the bottom. No place is listed twice, and the project pages have no tab bar of their own. The toggle (or `[`) collapses the sidebar to an icon rail; the choice is remembered.
- **Status bar.** The project switcher (with a readiness dot, **Team** or **Solo** and the branch), then three live instruments: **Needs you** (how many decisions wait for you), **Agents running** (when agents are on) and **Last check** (the latest verification run; it opens **Verification**). Then search, **Create work**, and the menu for language, theme (light, dark or follow the system) and density.
- **Search and jump (Ctrl K / ⌘K).** One box for screens, projects, work items and actions. Arrow keys move, Enter opens, Esc closes and returns focus to where you were.
- **Needs you.** Cards for each decision only you can make: a review, a question, a permission request or a service command waiting for approval. Each card shows the exact command or item and opens the existing decision. Nothing is approved from the card itself.
- **Phones.** The sidebar becomes five bottom tabs (Workspace, Agents, Runtime, Pending, More); **More** opens every other place plus language and theme.
- **Workspace.** The next action leads as one compact bar, then a summary row (agents working, services up, the last check and project knowledge needing care; each cell only when its data is loaded), then the board. An empty station folds to a narrow strip. Cards show the latest check and, when the item is worked on outside the main checkout, its branch. Clicking a card opens a quick look (**Open full page** opens the item); Ctrl/⌘-click opens the page directly.
- **Work item page.** The lifecycle and the other work on the start side, the item in the middle (next step, checkpoint trace, tabs), and a control column: the agent and its state, the agent mode, branch and worktree when known, the queue position and the item's actions.
- **Keyboard.** A **Skip to content** link is the first stop on every page. Dialogs keep focus inside until they close and then return it to the button that opened them.

Every older link (`#/map`, `#/lines`, `#/insights`, `#/team`, `#/item/<id>`, `#/setup`, `#/agents`) still opens the matching page or tab.

### Project readiness (1.5.2)

While something a project needs is missing, the Workspace and Project pages show one line per step, each with its next action:
- YallaFlow set up;
- project understanding, which only an existing codebase needs: approved, in progress, or a draft waiting for your review;
- the agent: you choose the project's agent, Codex or Claude Code (experimental), and it must be ready on this machine. The choice is saved for this project on this machine, and you change it under **Project → Settings → Agents**;
- running the app, which is optional.

The console works this out from YallaFlow's own state; nothing extra is stored. It enforces the same rule as the CLI:
- **Creating work** is refused before an existing codebase's understanding is approved. The refusal is the same `PROJECT_UNDERSTANDING_REQUIRED` the CLI gives.
- **Queue runs** also need a ready Codex. The understanding work item itself can always run.
- **Never blocked:** new (Greenfield) projects, setup, discovery, agent sessions and read-only use.

### Agent setup (1.5.2)

**Settings → This machine → On this machine** shows Codex: the CLI, the adapter, the sign-in (only a ChatGPT subscription counts) and the connection. It offers one next step at a time:
- **Install.** It shows the exact `npm install -g …` command and needs your tick. It never uses sudo, and it is refused, with the command to run yourself, when npm's global folder is not writable.
- **Sign in with ChatGPT.** This is Codex's own device sign-in: an official link and a one-time code. YallaFlow never sees credentials.
- **Test the connection.** It starts the adapter in an empty temporary folder, completes only the handshake, and ends it, so no session or work starts.

Claude Code is detected and shown as experimental. In the chat, **Connect** opens a terminal in the project folder with the launch command, so you only confirm in Claude Code; copying the command is the fallback. On Claude Team or Enterprise accounts, console messages reach Claude Code only when the organization enabled channels. When Codex is not ready, the Workspace shows one dismissible line pointing here.

### Copying (1.5.2)

**Copy** says *copied* only when the browser confirms it. If the browser refuses, the console tries a second method, then shows the text selected so you can press ⌘C or Ctrl+C.

## Run: get your app running (1.4.1, one guided flow since 1.5.2)

**Run is the one place to set up, diagnose and fix services (1.5.4).** A service card shows what is missing before it can start with the exact install command, a taken port with its owner and a free port, the line of the log that explains a failure, and **Edit** (rarely used fields are under *Advanced options*). Every change says where it is saved: **this machine only**, or **shared with the team** (the repository file, which travels only after you commit and push). **Find more services** under the list holds the analysis, the agent's proposal and the suggestions. **Settings → Define services manually** is only for typing a service YallaFlow does not propose. Details: [`runtime.md`](runtime.md#fixing-a-service-that-does-not-start).

**Runtime & services** has two layouts. [Screens →](tour.md#part-4--a-new-project-and-its-app-captured-for-152)

**Before any service is saved, it is a guided flow in three steps.**
1. **Propose the services.** **Ask the agent to set it up** comes first. It prepares a fixed, read-only request in the project chat, and nothing is sent until you press Send. The agent runs `yallaflow runtime analyze` itself, reads the real configuration (Compose files, vhosts, parent folders), and proposes the plan with `yallaflow runtime plan propose`. While you wait, the page says the agent is preparing the proposal and shows it when it arrives, with the services that nothing blocks already selected. **Quick scan** (`yallaflow runtime analyze`) is the fallback, and it is the main button when agents are off. Each proposed service shows its command and port; **Details** has the folder, dependencies, confidence, evidence and notes. Shared infrastructure, port conflicts and anything that blocks a service are marked. What could not be verified is listed apart. **Use the selected services** saves the definitions only; nothing runs.
2. **Your approval.** One card lists every exact command that will run on your machine, each with its folder, environment variable names and the files the approval is bound to. **▶ Approve and start the app** approves them together and starts the app; **Approve without starting** only records the approval. A service shared with other projects, or one that something blocks, is not in this card: it needs its own review in the list below.
3. **Start.**

**Once services are saved, Run is the control page.**
- **The run control is on top.** It shows one overall state (*running*, *partly running*, *stopped*, *a service failed*, or *not ready to start yet*), trusted and running counts, **▶ Start project**, **■ Stop project**, and **Open quickly** links for the running apps.
- **One compact row per service.** Each row shows the state, the approval status, a Shared badge and its ports. A service that is not approved offers **Review**, and the review opens in the row. An approved service offers Start, Restart and Stop. Every service has **Logs**. The exact definition is under *Definition* in each row.
- **Already running outside YallaFlow.** A service that is up but was not started by YallaFlow, such as a Compose stack you started yourself, shows as running. Start project skips it and says so.
- **A failed service** shows its last log lines with Restart, Full log and Ask the agent.
- **Advanced editing is in Settings → Services:** finding and adding services, the other suggestions, adding a service yourself, and the stack.

The safety rules do not change:
- A service runs only after you approve its exact command. If the command, its folder or a file it is bound to changes later, the approval ends until you review it again.
- Opening the console starts nothing.
- Start project starts approved services in dependency order.
- Stop project stops only what YallaFlow started and can still identify. It never stops shared infrastructure, which needs its own explicit confirmation (a ticked box).

See [`runtime.md`](runtime.md).

## Project knowledge (1.6.0)

**Project knowledge** (`#/overview`) has six sections, as tabs you can link to directly: `#/overview/overview`, `#/overview/architecture`, `#/overview/flows`, `#/overview/modules`, `#/overview/stack` and `#/overview/knowledge`. Above them, one line shows the knowledge health (current facts, fresh, may be stale, stale evidence, disputed, unresolved, need care, last updated and last verified; each count opens the matching facts). While the project is not ready for new work, a one-line summary folds the readiness checklist under it. **Refresh** recomputes the code-derived parts (`yallaflow intelligence`) without an agent. Opening the page never asks an agent anything.

Everything shown comes from the Core: approved project memory, the code-derived intelligence document (`GET /api/p/<id>/intelligence`, the same as `yallaflow intelligence --json`), and the open knowledge sessions. A relationship always carries its basis: *detected from code* (imports and manifests), *verified fact* (an approved, confirmed, fresh fact), *approved inference* or *unresolved* (unresolved, disputed or changed evidence). Each basis has its own label and line style.

- **Overview.** The approved product description (purpose, users, capabilities, applications, constraints, risks, open questions) as cards. Without one, the purpose comes from project facts and the approved brief, and the page says what is missing and offers **Generate project intelligence**. Applications from manifests, the most-used modules, business rules and what is not settled yet are listed with their facts. For a new (Greenfield) project without memory or code, the Overview stays the setup checklist.
- **Architecture.** An SVG map of the code modules, data stores and external services, laid out from importers to what they import (mirrored in Arabic). Nodes are buttons: arrows move between them, Enter selects, Esc clears, + and − zoom, and **Fit** fits the map. Test folders are not drawn, and weak relationships fold automatically on large projects (a filter changes the threshold and the basis). The inspector shows the approved module's responsibility, languages, files, entry points, relationships in and out with their evidence, and the linked facts with their freshness. **Copy as Mermaid** exports the map. Phones get a list instead of the canvas.
- **Business flows.** Approved flows and drafts waiting for approval. A flow is drawn in lanes per actor, with decisions, alternatives and failures; selecting a step shows its action, basis (code, documented, inferred, open question), evidence and, for an approved flow, whether that evidence changed. The details list preconditions, entry points, rules (with their facts), modules, APIs and entities. **Generate business flows**, **Update this flow** and **Copy as Mermaid** are there too.
- **Modules.** Approved business modules (and drafts) and, separately, technical modules detected from folders, which are labelled as not being business domains. A module shows its paths, dependencies, entry points, related flows (named by the flow or citing its files) and the facts citing its files, with **Review this module's knowledge** and, for an approved module, **Update**.
- **Technology stack.** One row per technology, grouped by kind, with declared versions, basis and evidence; dependencies per manifest with whether an import was found; and external services with the modules that use them.
- **Knowledge management.** The fact browser described below.

### Asking your agent (1.6.0)

**Generate project intelligence**, **Generate business flows**, **Update** and the agent review below each send one explicit request (`POST /api/p/<id>/knowledge/ask`). YallaFlow opens a tracked knowledge session and sends the request to this project's agent session. When no session can receive it (agents are off, or no session is open), the page says so and shows the request with **Copy**: nothing pretends to run. The agent reads the code, changes no project file, and records drafts or proposals with `yallaflow` commands. The page checks the session every few seconds while a request it delivered is being answered. To stop the agent, use **Stop** in the agent conversation (Codex) or stop it in the Claude Code terminal; that ends its current turn only, and what it recorded stays waiting for you.

Drafts are approved or rejected (with a reason) one by one, or approved together with **Approve selected**. Nothing becomes project knowledge before you approve it. In a Shared Project, a decision that would make 1.6.0 the minimum version asks you to tick **Require YallaFlow 1.6.0 for everyone on this project** and send it again.

### Reviewing facts (1.6.0)

**Knowledge management** lists every fact, searched, filtered (status, area, module or folder) and paged (`yallaflow context list --json`). **Need care** is the default filter. **History** shows superseded and retired facts. Each row shows the statement first, then its area and status, then why it needs attention (which evidence files changed or are missing, disputed, unresolved), then the actions.

**Review it yourself** opens a fact's panel:

- **Evidence.** Each file with its status (changed, unchanged, missing) and the size of the change.
- **Show the technical change.** The Git change since the fact was verified, folded until you open it, 400 lines at a time. The panel says how many lines you have not seen yet. Secret-looking values are masked; **Reveal** shows them on this screen only, and nothing is stored. `.env` and key files are not shown at all, paths outside the project are refused, and binary files are not shown as text. When the recorded revision is not available, the panel shows the current file and says so.
- **I reviewed the whole change** appears once every page was shown. Before that, you can tick that you reviewed the rest another way. The review is bound to the file's current content: if the file changes again, review it again.
- **Still true — confirm it** stays disabled until every changed file was reviewed. The Core checks the same rule again. **Correct the statement**, **Mark as disputed** and **No longer true — retire it** each ask for a statement or reason.
- **History** lists each event with its work item.

**Agent-assisted review.** Tick facts, or pick a scope: one fact, the selected facts, everything that needs review, the current area, the current folder, or every fact citing a changed file. Before anything is sent, the page shows the plan (`GET /api/p/<id>/knowledge/plan`): how many facts and files, which files several facts share, and an estimate of the input tokens; each file is read once. The agent records one proposal per fact (still valid, correct, dispute, retire) with its reasoning and evidence. Proposals arrive with a progress bar; apply or decline (with a reason) each one, or **Apply selected** and **Apply all still-valid**. Each result is shown next to its proposal. YallaFlow refuses a proposal whose fact or evidence changed after the agent read it.

The first decision starts a **review session**, a `knowledge-review` work item. One session covers every fact you review. A tray shows the open session and its status with **Finish review**. Finishing records a memory check and completes the session. Sessions stay off the Workspace board. The tray, **Pending actions** (which says how many agent proposals or drafts wait for you) and the session's own page show the same status: waiting for your review, agent reviewing (only while a request sent from this page is being answered), proposals or drafts waiting, or finished. An agent working on a session appears in the Agent Control Center. Actions are recorded as *console, identity not verified*. A read-only or monitor console shows everything without the actions.

The project overview data is also available as `yallaflow overview --json`.

## What you see

### The flow

YallaFlow groups every workflow's real stages into five stations: **Understand → Decide → Change → Verify → Remember**. Work enters through the **New** gate and leaves on the **Done** line.

- **Stations and %.** YallaFlow itself computes each item's station and completion %. The console never estimates them.
- **The formula.** Each station is 20%. The current station counts its finished steps, plus half of the step in progress.
- **Evidence counts, not checkpoint flags.** *Verify* (and therefore *Remember*) is finished only when:
  - there is a fresh successful verification run that is not older than the last reopen;
  - where convergence is required, the convergence assessment is still current.
- **Reopened work moves back.** A reopened or revised checkpoint brings its station back.
- **Nothing short of Done shows 100%.**
- **The overall percentage covers open recorded work only.** When all recorded work is done, the console says so ("All 12 recorded work items are done"). That is the work recorded in YallaFlow, not the whole software project. A project with no work yet shows a welcome instead of an empty board.
- **Work that is the agent's turn** (routed, not active, not waiting on anyone; in Arabic «دور الوكيل») is shown in a neutral style. Only a review gate, an open question, or failing verification is shown as needing attention.

Each station lists the real stage names inside it (for example `ROOT_CAUSE` inside *Decide*). The **bottleneck** marks the station where the most work waits on a person.

### The work-item page

- **The next step.** What happens next, from YallaFlow's own verdict, and whether it waits for you, for a fix, or for the agent.
- **The station chain.** Each finished station links to what it handed off (its checkpoint summaries and evidence).
- **Delivery.** The acceptance criteria with their convergence status and the verification runs cited as evidence, followed by the verification history.
- **Request, Attachments and Questions.**
  - Attachments open the preserved originals: images, PDF and text, plus the extracted text of other formats.
  - Previews are sandboxed.
- **For developers** (collapsed). The exact CLI commands for this item, in one place.

### Records YallaFlow cannot validate

If a work item's records fail YallaFlow's own validation, the project still opens. The item is listed in a collapsed **⚠ records YallaFlow cannot validate** panel with YallaFlow's exact message.

- **Not counted.** It is not counted as open, done or proven work, and the console never changes its records.
- **Diagnosis.** Run `yallaflow doctor` in the project folder. When the cause looks like a merge of two items that got the same ID on different branches, `doctor` says so and names the commits that added each side.
- **Three different errors.** The console tells apart:
  - **Offline:** the console itself is unreachable.
  - **Missing token:** the link lacks its token.
  - **Project data problem:** YallaFlow could not read a project's records.

### What needs you

**Needs you** (sidebar and status bar) lists only the items YallaFlow reports as waiting for a person (a review gate or an open question) or failing verification. Each one links to its item. Browser notifications are optional; tick the box in the bell to enable them.

### Since you were away

When you come back to a project, a short summary lists what was recorded since your last visit: checkpoints, verification runs, rollbacks, and work reaching Done. Each line names the record it comes from. *Got it* marks the summary as read.

### Agent Control Center

When agents are on, the page starts with a map in three columns: the agents on this machine (ready or not, on or off for this project, managed or your own terminal session), the sessions (state, what the agent is doing now, since when, and which item it works on), and the work and worktrees (the item, any queue as a chain, and every worktree). Lines link each agent to its sessions, a session to its item, and an item to the worktree it changes; every link is also written on the node. Selecting a node opens its details beside the map: for a session, **Activity**, **Rules & permissions** (pending requests with Allow once, Allow for this session and Deny) and **Controls** (the existing stop, end, resume and conversation actions); for a queue, its existing controls; for a worktree, its changed files. A working session with no recorded activity for 10 minutes reads **Quiet for N min**, and a starting one with none for 2 minutes reads **Not responding yet**. These are labels only: nothing is stopped or retried because of them. Parallel lanes are shown as off unless they are enabled. Below the map: a status-only timeline, the sessions with their item, provider and state (open, stop, end, resume), lanes and queues, and an event log that keeps the last 200 events in memory only. Below that, the **Worktrees** section lists every Git worktree of the project. For each one it shows:

- its branch;
- the work item recorded as active there;
- its last recorded activity;
- its changed files.

It warns when the same file is changed in more than one worktree.

- **A worktree is a checkout, not an agent session.** The console cannot tell who, if anyone, is working in it, and does not claim to.
- **Git is read without writes.** The worktrees come from Git's own files, and changed files from `git --no-optional-locks status`. Reading them never touches `.git/index`.
- **Lanes (1.5.0)** created by Parallel work are worktrees too. They appear here and in the Agent Control Center as "Project · lane"; see [`execution-modes.md`](execution-modes.md).

To run several agents safely, give each one its own worktree and a different work item. See [Concurrency](#several-agents-and-the-workspace-lock).

### Verification

**Verification** lists every recorded verification run of the project's recent work: its id (V-###), the work item, passed or failed, the summary where one was recorded, the exact command and the time. It only shows what was recorded; it runs nothing.

### Settings

Settings are grouped: **Appearance** (theme, density, sidebar, language), **Agents**, **Project**, **Team mode**, **This machine** (agent install, sign-in and test; subscription only, never API keys) and **Advanced** (services by hand, stack, commands).

### Analytics

Only what YallaFlow records:

- work reaching Done per week;
- the median time from request to Done;
- the verification pass rate;
- open work by station.

YallaFlow does not record time per station or waiting time, so the console does not show them.

## Ticket Hub (1.6.0)

**Ticket Hub** (مركز التذاكر) in the sidebar holds the tickets a person approved for development (see [Tracker Inbox](tracker-inbox.md)). It has two tabs.

**Tickets** (`#/tickets`):

- A strip with each ticket source: its logo, name, board and state (connected, reading, needs your token, board needed, unreachable).
- A filter by source when there are several, and a switch between **Waiting** and **Linked**.
- **Waiting to be pulled.** Each ticket shows its type and priority, and how it became ready:
  - **Approved · Enforced** when the tracker enforces the approval (Tasks Sys).
  - **Configured** when a status or label marks it ready. That is never shown as an approval.
- **Pull into YallaFlow** runs `yallaflow inbox pull`, with `--source` when there are several sources. It picks the ticket up, imports it with its attachments, and opens the new work item.
- **Linked to work.** Pulled tickets with their work item and the last tracker update. This list comes from the project's own records, so it shows even when the tracker cannot be reached.
  - **Retry** re-sends a failed update.
  - **Decide readiness…** records a person's ticket-readiness decision for a ticket that waits for one. It needs a note and an explicit confirmation, and is recorded as a console decision.
- **Other states.**
  - Without a board, a **Choose this project's board** card.
  - Without your token, a note pointing to Sources.
  - With nothing set up, **Connect a ticket source**.
  - If one source fails, a note for that source; the others still show.

**Sources** (`#/tickets/sources`) keeps setup apart from ticket work:

- Each source shows its address, your account (personal), the project board (`config.yaml`, shared), how approval works, whether pick-up is exclusive, and write-back.
- **Change board**, **Replace token** and **Disconnect** open the Tasks Sys setup: your token first, then the project board.
- **Jira** has its own card: connect with your site address, Atlassian email and API token, then choose the Jira project and the status that means ready from lists read from your Jira site (other status names and assign-on-pull are under the same step; choosing another project reloads its statuses). If the lists cannot be read, the fields accept typed values. The card shows the address, your account, the project, the ready status and how a pull behaves. Jira issues are listed with their key and read **Ready (status)**, never **Approved**; a note under the list says that a Jira pull is not exclusive.
- GitHub Issues, Azure DevOps Boards and GitLab Issues are shown as **Not available yet**, with no controls.

The page is read when you open it or press **Refresh**; it is never polled.

On a work item pulled from a tracker, the **Ticket** tab shows the link, whether the item still holds the ticket, and every update YallaFlow sent. **Update the ticket now** runs `yallaflow tracker sync`, and **Release the ticket to Ready** runs `yallaflow tracker release`. When the item becomes DONE or is closed, the running console updates the ticket by itself: it runs the same `yallaflow tracker sync` once for that state, under the same rules (write-back on, the item still holds the ticket, the same tracker). If that fails, the error shows in the Ticket tab and the console does not retry by itself; use **Update the ticket now** to try again. A read-only console shows these pages but cannot pull, update, choose a board, connect or decide readiness.

## Create work

**＋ Create work** in the top bar (or in the welcome of an empty project) opens one short form:

- **Project**, when the console shows more than one.
- **What do you need?** The requirement in your own words.
- **What kind of work?** *Let my agent decide* (the default) or feature, bug, change, investigation. When you pick a type, choose its size: *Small* (bounded), *Large* (architectural) or *Exploratory* (spike). Nothing is preselected, and YallaFlow itself says which combinations exist.
- **Files (optional).** A BRD or other requirement document: PDF, Word, Excel, PowerPoint, OpenDocument, RTF, Markdown or text, CSV/JSON/YAML, or an image (PNG, JPEG, GIF, WebP). Each file can be up to 50 MB, YallaFlow's own limit for a file it can still read as text.

You can also paste a screenshot with **Ctrl+V** inside the request form (or your platform's paste shortcut). Images appear as removable previews alongside selected files. Nothing uploads until you submit.

**Edit request** offers the same file picker and screenshot paste while the work is still editable: pending classification or untouched INTAKE. Existing sources and request history are preserved. If text saves but an attachment fails, the dialog says so and keeps the failed file for retry; a retry does not resave unchanged text or upload successful files again. Work that has started, is on hold, closed or done cannot receive attachments through this edit form. The server checks that condition again when it saves the file (`intake add --before-start`, under the workspace lock).

Agent replies support headings, lists, bold text, inline and fenced code, tables and HTTP(S) links. Raw HTML is shown as text, and embedded images are not loaded.

**What happens.**

- **Same commands as the CLI.** The console runs YallaFlow's own commands, exactly as an agent would: `start`, then `route` when you chose a type, then `intake add` for each file. The same validation, workspace lock and audit apply, and nothing else writes.
- **Unclassified requests.** If you left the type to your agent, the item waits in **New** until the agent classifies it.
- **After creating.** The item page opens with its real next step. Continue in Claude Code or Codex by asking your agent to *continue PF-0042*. No agent starts on its own.
- **Creating never activates.** A work item created in the console never becomes the checkout's active work item, even when nothing else is active. Creation and activation are separate actions (see [Active work](#active-work)).
- **Who created it.** The item records that it was created from the console by the local user, with the identity **not verified**. Attached files are recorded the same way.
- **What happened to each file.** After creating with files, the form lists every file with its result:
  - **text readable** (Markdown, text, CSV and similar);
  - **text extracted** (PDF and office documents);
  - **original kept, no text**: images and other preserve-only formats, or a document whose text could not be extracted, with the reason.
  The item's Attachments tab shows the same.
- **Safe to retry.**
  - The form sends one request ID. If the connection drops and you press Create again, you get the same item, not a second one.
  - If a file can't be attached, the item is still created and the form says which file failed and why. A busy workspace can be retried, and a file that is already attached is never added twice.
- **Brownfield projects.** In an existing codebase whose project understanding isn't approved yet, YallaFlow refuses new work and the form shows why. Your agent starts that understanding first.

Everything else still goes through the CLI or your agent. Approving a review, answering a question, or running a command never happens from the console. The next-step card names what is needed, and *For developers* holds the command.

## Active work

Each checkout has one **active work item**: the one `guide`, `status` and `brief` show when no ID is given. An agent can always work on any item by its ID.

- **Without `--keep-active`.** `yallaflow start` and the other create commands make the new item active, as before.
- **With `--keep-active -- <request>`** (what the console uses). The new item is never made active, whether or not another item is active. Its record says which item stayed active, if any.
- **Deferred items never take focus on their own.** Routing, advancing or checkpointing such an item leaves the active item unchanged.
- **Switching is explicit.** `yallaflow activate <id>` makes an item the active one and prints which item it replaced.

## A board for a team

A shared board fills up quickly. Four things keep it readable:

- **Whose work.** In a Shared Project the toolbar has a person filter: **Everyone**, **Mine**, or one teammate. "Mine" is work created from your checkout or with your Git email. A single-user project records no creator, so the filter is not shown there.
- **Groups.** A group is a label on a work item, such as "Attendance". Set it from a card's **⋯** menu (**Groups…**) or with `yallaflow work label`. The toolbar then filters by one group, or by "No group". A ticket pulled from the Tracker Inbox brings its tracker labels as its first groups.
- **Archive.** Finished or closed work with no activity for 7 days is left out of the board. The **Archive** switch, which appears with the number of archived items, shows it again. The Work index always lists everything.
- **Ticket number.** A card for a pulled ticket shows `#<number>` under the work id. It opens the ticket in the tracker, and the search box finds the card by that number.

The person and the group you chose are remembered per project in your browser.

## Managing work (1.4.0)

Unless the console was started with `--read-only`, a work item's page has an action bar, and every card on the board has a **⋯** menu. Each action runs YallaFlow's own command, so every rule Core applies to the CLI applies here.

| Action | Same as |
|---|---|
| Make it active | `yallaflow activate <id>` |
| Advance | `yallaflow advance <id>` |
| Put on hold… / Resume | `yallaflow work hold <id> --reason …` / `yallaflow work resume <id>` |
| Groups… (card menu) | `yallaflow work label <id> --add … --remove …` |
| Close without delivery… | `yallaflow work close <id> --outcome … --reason … [--by …]` |
| Reopen… | `yallaflow reopen <id> [--to …] --reason …` (DONE work to a stage; closed work at its preserved stage) |
| Edit request… | `yallaflow request revise <id> --text … --reason …` (before work starts: unclassified or still in INTAKE with no checkpoint activity) |
| Answer… | `yallaflow question answer <id> --id Q-### --answer …` |

- **Blocked actions explain themselves.** When Core refuses, for example because a checkpoint is pending, the item is on hold, or a gate is waiting, the console shows Core's own reason and the next valid step. It never decides a move itself.
- **Edit request loads the full text.** Save the revised text with a reason, or cancel to leave it unchanged. Earlier versions and attachments are preserved; the classified title and workflow stay the same. If work starts while the editor is open, saving is refused.
- **The first hold or close** in a project shows Core's warning that the project will then require YallaFlow 1.4.0 or newer. It goes ahead only after you tick the confirmation.
- **Drag and drop on the Flow proposes a move.**
  - **On the next station:** the card runs **Move to the next stage**, one Core step, and Core may refuse with its reason. On the work item page this button is hidden while the current stage's work is not recorded yet; the line under the actions says why, in plain words (YallaFlow's blocker texts are shown in Arabic in the Arabic console). Moving the stage never makes the agent work: send the agent a message in the chat.
  - **On an earlier station (DONE work only):** Change, Verify or Remember offers **Reopen** to implementation, verification or review.
  - **Anywhere else:** the drop is not accepted. While you drag, the allowed stations are outlined and the others dimmed.

### Review-gate decisions (local user, identity not verified)

When a gate waits for review (for example the specification or the plan), the item page offers **Review and decide**.
- **What it shows first:**
  - the material the gate is about: the specification or plan text, design or discovery notes, and the requirements with their acceptance criteria;
  - the latest verification;
  - open questions and other warnings;
  - the gate's history.
- **Reading:** the material is shown as formatted text (headings, lists, criteria), with the template's headings in Arabic in the Arabic console, a contents row to jump between sections, and **Expand** for a full-screen view (remembered in this browser).
- **How you decide:** choose **Approve** or **Request changes** (or a quick note that fills the note and picks the decision), write a **mandatory note**, and tick **I reviewed the … and this is my decision**. The button stays disabled until both are done. The server still refuses a decision on material that changed after it was shown.
- **Recording:** YallaFlow's own `approve`/`feedback` command records it, with the provenance **`console, identity not verified`**: the console as the channel, the host, and your Git `user.name` as a *claimed* name.
- **CLI decisions are unchanged:** they are recorded exactly as before, without provenance. `yallaflow work show` prints the provenance of console decisions.
- **Refused, with nothing recorded,** when:
  - the gate was decided or re-requested since you opened the review;
  - its material changed since then;
  - you submit the same decision twice.
- **Project understanding (the baseline).** On the baseline's page, under the draft, **Your decision** offers **Approve understanding** and **Request changes**, with a mandatory note and the same tick.
  - It runs YallaFlow's own `baseline approve` / `baseline feedback --changes-requested`. Approving makes the facts the project memory.
  - When the draft has areas that were not inspected, facts that are not settled, or no declared coverage, the form names them and asks for a second tick before approving. It is never blocked for that.
  - Refused, with nothing recorded, when the draft changed since it was shown, or it is no longer waiting for review (decided in a terminal, by your agent or in another tab).
  - The record says where it came from in the decision note: *Decided in the YallaFlow console by the local user (identity not verified; host …; claimed Git name …)*. YallaFlow keeps the structured console provenance off the baseline gate, so a project shared with teammates on an older version stays valid.
  - Approving in the chat with your agent, or with `yallaflow baseline approve`, works as before.
- **Not available here:** legacy reconciliation keeps its own commands.

> **Limitation.** This is an explicit local-user decision, not a verified identity.
> - Anyone holding this console's per-run link on this machine can record a decision.
> - An agent that can run shell commands could still run `yallaflow approve` itself, as it always could. The Agent Contract forbids that.
> - The Agent Workspace and agents never reach console decisions.
> - YallaFlow never records a console decision as verified or authenticated.
> - **Changes outside the console.** The staleness check runs in the console's own write queue. A command run directly in a terminal at the same instant, or an edit to `work.md`, is not excluded in the moment between the check and the recording.
> - **What's stored.** A console decision stores the host name and your Git `user.name`. In a Shared Project, `reviews.yaml` is committed, so both reach Git history.

## Agent Workspace (1.3.0, opt-in)

With `yallaflow console --agents`, a work item gets an **Agent** panel for working with Codex (managed sessions on your ChatGPT login). The chat opens as a floating window from the corner button (its dot shows working, ready or waiting for your approval); each board card has a chat icon that opens the item with a "where is it" question in the box, and suggestions that fit the item's stage only fill the box. In a normal console started without the flag, the chat says the Agent Workspace is off and offers **Enable agents for this session** (with a confirmation): it lasts for this console run only, starts no session and activates no work item. The same dialog offers a separate, unchecked **Also allow Claude Code (experimental)**; see [`agents-claude-experimental.md`](agents-claude-experimental.md). A `--read-only` console never enables it. Activating a work item and starting a session stay two separate, explicit actions. See [`agents.md`](agents.md).

**Setup** is where a project gets running. It has three sections.
- **Stack:** what the project is built with, from repository files. Each entry has its file, `.env` files are never read, and **Rescan** says what changed since the last scan.
- **Run the project**, in four steps (PF-0072):
  1. **Analyze project.** A read-only scan of the project and up to 3 parent folders inside your home folder: the Docker stack that mounts the project, its services, ports and `*.localhost` domains, and what is running now. It never opens `.env` and runs nothing it finds. What was not scanned, and why, is listed, and what could not be inspected is **unresolved**. **Ask the agent to complete the plan** prepares a request in the project chat; you press Send, and the agent can only propose.
  2. **Review and save.** Each proposed service shows its command, folder, ports, links, confidence, evidence, conflicts and **Shared** scope. **Save selected** writes untrusted definitions; anything outside the project goes to your personal file only.
  3. **Trust each service.** **Review and trust** shows the effective configuration and the files the trust is bound to (and what it does not cover), then you tick «I reviewed the command and files above, and I trust this service». Anything blocking must be resolved first.
  4. **Start project / Stop project.**
     - Start project starts trusted services only.
     - A stack already running outside YallaFlow is left alone.
     - A busy port is reported with its owner.
     - **Stop project never stops shared services** (databases, a stack serving other projects); stopping one is a separate action with an explicit confirmation (a ticked box) that lists who else may be affected.
  - **Open** next to a running service opens its app (its `*.localhost` links, or its port) in a new tab. Other repository suggestions and **Add a service yourself** are folded below.
- **Agents:**
  - Codex and Claude Code on this machine (version, subscription login, problems), and the agents you choose for this project.
  - The choice is saved in `.yallaflow/local/agents.json` (git-ignored) and applied whenever the console opens. It is never applied in `--read-only`.
  - With Claude Code on, a checklist shows each connection step with its fix: launch files, channel, hooks, permission mode.

When you add an existing project for the first time, Setup opens as a short guide: scan the stack, choose services, choose agents. The scan and the steps you finished are kept in `.yallaflow/local/setup.json` (git-ignored). You can skip the guide, and it can be run again.

The corner chat button is on every project page (Workspace, Agent Control Center, Runtime & services, Project knowledge, Analytics and the others), and the page decides what the chat is about. On a work item page it is that item's chat. On the other pages it is the **project chat** ("Agent · Project"): its session is not tied to a work item, its suggestions are project questions (where the project stands, what is waiting for you, what is stuck), and the agent routes any change you ask for there to a work item first. There is still one agent session per checkout: a session running on a work item shows on project pages as a link to that item, and a project session shows on an item page labelled as the project chat. When an agent stops in the middle of a work item, the item's chat offers to continue with another agent (see [`agents.md`](agents.md#when-an-agent-stops-in-the-middle-of-a-work-item)).

**Letting the agent run.** The message the console prepares to start or continue a work item asks for the whole job: classify, understand, plan, implement, verify and finish, without stopping for status updates, and stop only for a decision only you can make. At the bottom of the chat there is one action for what is needed from you now: **Review and decide** when a review gate waits, **Answer the question** for an open question, **Continue** (it sends «Continue … to the end; stop only if you need a decision from me») when the agent stopped with nothing pending, and nothing while it works. Other suggestions are folded under **Other suggestions**, and consecutive agent steps show as one line that opens to the details. The console never sends Continue on its own.

**When the agent needs you on another page.** If the agent waits for your approval or your reply on a work item while you are on the Workspace board or list, that item's card and line show it, and a call-out above the corner chat button (for example «PF-0004: the agent needs your approval») opens that item's chat. A new work item's card shows **Start**, which opens its chat with the whole-job message.

**Switching agents (one agent per project folder).** Only one agent session works in a checkout at a time. From the work item that needs the agent:
- an idle Codex session on another item shows **End the PF-x session and work here**: it ends that session (it stays under earlier sessions, to resume later) and shows the agent picker here; while Codex is working, the page says to wait;
- with Claude Code connected, **Use Codex for this item** explains that Claude Code must close first: type `/exit` in its terminal. As soon as it disconnects, the chat switches to Codex with a prepared first message. The console never just unlinks Claude Code for this, because Claude Code would keep running and could still edit files.

### The conversation is kept (1.5.4)

- **Nothing disappears during a long reply.** A streamed reply is one entry, however many pieces it arrives in.
- **Saved on this machine.** The chat comes back after a page reload or a console restart, and stays readable after its session ends. See [`agents.md`](agents.md#what-is-stored) for where it is saved and its limit.
- **Older messages load on demand.** **Load earlier messages** appears when saved messages are not loaded yet. If loading fails, the chat says so and offers **Try again**; a failed load never means deleted messages.
- **Your reading position is yours.** While you read older messages the chat does not jump to the end; **New messages ↓** takes you there.
- **Only tool steps fold.** Your messages and the agent's replies are always shown whole. A group of steps opens to its details and stays open.
- **You decide what is kept.** Below the chat, **This chat is saved on this machine** says where it is kept and lets you turn saving off (for every project on this machine) or delete this project's saved chat after a confirmation. Turning saving off deletes nothing. See [`agents.md`](agents.md#what-is-stored).

## Running work: Queue, Parallel, Review & Merge (1.5.0)

With agents enabled, the Workspace's **List** can run several work items:

- **Queue:** one agent, one item after another, each in a new session.
- **Parallel:** each item in its own lane, a Git worktree beside the project with its own agent.

The **Agents** tab lists every running and queued task across projects, with its controls:
- pause, continue, skip, retry, reorder;
- cancel after the current item or right away;
- move the remaining items to the other agent.

A finished lane offers **Review & merge**: readiness checks, the files to commit (each with a tick), the merge plan, and one confirmation. After the merge, the card shows **MERGED & VERIFIED** and offers **Clean up**. Nothing is approved, merged or deleted without your click. See [`execution-modes.md`](execution-modes.md).

## Security

- **Listening and requests.** The server listens on `127.0.0.1` only and requires the per-run token (401). It refuses a foreign `Host` (421) and a foreign `Origin` (403). Reads are `GET`/`HEAD`.
- **Writes.** `POST` is accepted only on fixed routes: Create Work (and attaching a file to the item that request created), work-item actions and gate decisions, runtime trust/start/stop/restart and adding a service, the New Project Wizard (plan, create, attaching a planned file), registering a project, enabling agents for the run, Git init, and (1.5.0) the execution actions: run, queue and lane controls, enabling Shared Project Mode from the parallel sheet, Review & Merge (approve, continue, abandon, send back) and lane Clean up. Every action that commits, merges, enables Shared Project Mode or deletes a lane folder requires an explicit confirmation in the request. A write also needs:
  - the console's own `Origin` (a missing one is refused);
  - the exact content type (415);
  - a size limit: 64 KB of JSON, and 50 MB per file (413).
  `--read-only` answers every `POST` with 405.
- **No cross-site writes.** The token travels in an `Authorization` header, never a cookie, so another website can't send a request as you.
- **No shell.** Your text reaches YallaFlow as a single argument, never through a shell.
- **Uploaded files.** They are written to a private temporary folder (mode 0700), handed to `intake add`, and the folder is removed afterwards, even on failure.
- Data is addressed by ID only. No request path is resolved into the file system, and a source's preserved original is served only from inside its own source folder. The one exception is the folder chooser (`GET /api/fs/dirs`, not in `--read-only`). It lists directory names only, never files, and only under these roots (this replaces the earlier home-only rule):
  - your home folder;
  - **Windows:** local drives (`C:`, `D:`, …). *Not verified on real Windows yet.*
  - **macOS:** volumes under `/Volumes` that `mount` reports as local. If that cannot be read, no volume is offered.
  - **Linux:** real folders (not links) under `/media/<user>`, `/run/media/<user>` and `/mnt` whose filesystem is a known local type in `/proc/mounts` (ext4, xfs, btrfs, exfat, ntfs, …). Anything else, including FUSE mounts, automount points and WSL's `/mnt/c`, is not offered.
  - **Never:** network locations. A UNC path (`\\server\share`) is refused before the file system is touched, and a mapped network drive is not offered.
  - A requested path must already be, as written, under one of these roots; nothing else on the machine is touched or probed. Every rule is then applied again to the resolved path, so a link or a Windows junction is judged by where it leads, and a link whose target is a network path is not followed. A folder inside your home folder that sits on a known network filesystem is refused too. Hidden folders are never browsed.
  - A short list of system folders at a Windows drive root (`Windows`, `Program Files`, `ProgramData`, `$Recycle.Bin`, …) is left out. **This is a courtesy by name, not a security boundary:** any other folder on a local drive is listed by name, and access to other users' folders is left to the operating system.
  - Browsing reads nothing from a project. The preview (stack, files that would change) runs only when you press **Set up YallaFlow here** on one folder, and nothing is written without the reviewed preview and your tick.
  - A folder that cannot be opened is reported with its cause (not found, drive not available, no permission, network folder, system folder); the picker stays where it was.
  - What a holder of the console link can now do that they could not before: list folder names on local drives and volumes, ask for the preview of one such folder (stack names, manifest file names, a file count), and connect a project there. They could already read every project's records and message a running agent.
  - Why the change: the console's protection against other websites is its request checks (loopback only, its own `Host`, its own `Origin`, the per-run token in a header), which are unchanged and tested on these routes. The home-only rule was an extra limit on what a holder of the console link could list; it made projects on another drive impossible to add from the console.
  - Unchanged: **Run** discovery still scans up to 3 parent folders *inside your home folder* only, so for a project on another drive the parent folders are not scanned.
- The page loads nothing from other origins. Scripts run under `script-src 'self'`, and previews are served with a sandbox policy and `nosniff`.
- The console reads through the same `yallaflow snapshot --json` and `work show --json` commands your agent uses, so it sees exactly what YallaFlow reports.

## Several agents and the workspace lock

From 1.2.0, every YallaFlow command that writes takes a short workspace lock (`.yallaflow/local/lock`). Two agents in the same checkout can therefore never interleave writes or get the same ID.

- **Who waits.** A command that finds the lock taken waits up to 60 s (`YALLAFLOW_LOCK_TIMEOUT_MS`), then stops without changing anything.
- **Who never waits.** Read commands, dry runs and the console never take the lock.
- **Exceptions.** `verify` takes it only to record a finished run. `intake ticket --fetch` takes it only after the network fetch.
- **Crashes.** A lock left by a process that is gone (it exited, crashed, or was replaced after a reboot or pid reuse) is removed by the next command. In a single-user workspace it never shows in `git status`.
- **Inspecting the lock.** `yallaflow doctor` reports it. `yallaflow doctor --clear-lock` removes a stale one, or an hour-old one whose holder cannot be identified. It never removes a lock held by a process positively identified as alive.

Still, the safest way to run several agents is one worktree per agent and one work item per agent. The **Worktrees** page then shows each checkout's recorded state, and warns when two of them change the same file.

## For scripts: the read contract

The console uses three machine-readable commands you can use too:

- `yallaflow snapshot --json` returns every work item with its stations, steps, state, completion, blocker, and next action. Schema: `yallaflow.snapshot/1`.
- `yallaflow overview --json` returns the project itself: understanding state, memory facts with freshness, the evidence-based stack, modules and coverage. Schema: `yallaflow.overview/1`.
- `yallaflow work show <id> --json` returns one item's request, sources, checkpoints, history, questions, requirements, criteria with convergence, verification runs, knowledge review, and children. Schema: `yallaflow.work/1`.

Both print exactly one JSON document. A failure is `{"error":{"code","message"}}` with exit code 1. The JSON Schemas ship in `resources/schemas/`. Within a schema version, fields are only ever added.
