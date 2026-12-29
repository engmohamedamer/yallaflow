# Changelog

All notable changes to YallaFlow are documented here. The format loosely follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

**1.0.0 is the first public release**, published to npm as `yallaflow`. From 1.0.0 the package follows Semantic Versioning with the compatibility promise in [`docs/releasing.md`](docs/releasing.md#semantic-versioning-and-the-10-compatibility-promise). Every earlier version below is an **internal prerelease**: git-tagged, never published to npm, and kept here as history.

## [Unreleased]

## [1.6.1] - 2026-12-30 — Team board, ticket work and Jira Cloud

### Added
- **Jira Cloud as a ticket source.** A project can list a Jira project in `requirements.sources` (`provider: jira`). Issues in the status the team chose (default `Ready for Dev`) show in `yallaflow inbox list` and the Ticket Hub with their key; `inbox show` and Preview read one; `inbox pull VULT-12` imports it with comments and attachments, moves it to the in-progress status, assigns it to you (`assignOnPull`, on by default) and notes the work item on the issue. `tracker sync | comment | transition | release` work on the linked issue. A status is readiness, never an approval: who set it is read from the issue history, and the ticket-readiness decision applies when that was your own account or is unknown. Jira has no exclusive pick-up, and the pull says so. Connect with `yallaflow tracker connect <site> --provider jira --email …` or the Jira card in Ticket Hub → Sources (site, email, API token; saved for you only), and choose the project with `yallaflow tracker map <KEY> --provider jira`. Checked against a local stand-in for Jira Cloud; see [Tracker Inbox](docs/tracker-inbox.md#jira-cloud).
- **The Jira setup card lists your projects and statuses.** After you connect, the console reads the projects your account can see and the chosen project's statuses, so the project and the ready, in-progress, in-review and done statuses are picked from lists. If the lists cannot be read, the fields accept typed values.
- `yallaflow tracker disconnect --provider tracker-api|jira` removes one saved sign-in and leaves the other. The console's Disconnect does the same for its own card.
- **Ticket Hub: a waiting ticket is a card you can read before pulling it.** Each card shows the number, title, priority, type and groups, who it is assigned to, and who approved it. **Preview** opens the whole ticket (description, attachments by name, people's comments) with **Pull** beside it; nothing is written. The same from the CLI: `yallaflow inbox show <ticket>`. When the task system does not say who a ticket is assigned to, the page says so instead of hiding the "Assigned to me" switch without a word.
- **Ticket Hub uses the width.** The Tickets and Sources tabs sit beside the heading, sources and filters share one toolbar, and on a wide screen the waiting tickets and the linked ones are side by side.
- **Finished work opens on a Result tab.** What was asked, what was done (the recorded checkpoint summaries, in full and as points), the checks that passed, what was saved to project memory, and whether the ticket was updated.
- **The outcome comment on a ticket says what was done**, from the same recorded summaries. Tickets already up to date are not commented again.

- **Team board.** In a Shared Project the Workspace and the Work index can show one person's work: **Mine** (created from this checkout, or with the same Git email) or a teammate by name. The choice is remembered per project in the browser.
- **Archive.** Finished or closed work with no activity for 7 days leaves the Workspace board. The **Archive** switch shows it again, and the Work index still lists everything.
- **Ticket number on cards.** A work item pulled from a tracker ticket shows `#<number>` on its card and in the list, as a link to the ticket. Search finds an item by that number.
- **Groups.** `yallaflow work label <work-id> --add NAME` / `--remove NAME` puts work items in named groups, at any stage. Cards show their groups, the Workspace filters by one group, and a card's **⋯** menu has **Groups…**. A ticket pulled from the Tracker Inbox starts with its tracker labels as groups.
- `yallaflow snapshot --json` items carry `labels`, `owner` (`name`, `key`, `mine`; Shared Projects only, never an email) and `ticket` (`id`, `key`, `url`, `tracker`). The fields are additive in `yallaflow.snapshot/1`.
- **My tickets first.** When the tracker says who a ticket is assigned to, the Ticket Hub opens on **Assigned to me** and offers **All**; each ticket shows its assignee. `yallaflow inbox list --mine` does the same in a terminal. Tasks Sys reports it with `assigned_to_me`; with a tracker that does not, every ticket is listed as before.
- **Audio attachments play.** A voice note or other audio file attached to a ticket (ogg, opus, mp3, m4a, aac, wav, webm) opens with a player in the console. Before, it was preserved but had no preview.
- A pull names the attachments that could not be downloaded (`attachmentsMissing` in `inbox pull --json`, a line in the terminal, a notice in the console), and two attachments with the same file name are both kept.
- **The ticket on the work item.** The Ticket tab reads the ticket from the task system on request and shows its current column, assignee and comments, with **People** apart from **Automatic** (YallaFlow's and the system's). `yallaflow tracker ticket <work-id>` does the same in a terminal.
- **Comment from YallaFlow.** **Add a comment…** on the Ticket tab, or `yallaflow tracker comment`, files the comment with people's comments, under the developer's name.
- **Bring new content in.** `yallaflow tracker refresh <work-id>`, or **Bring new content into the work item**, imports the ticket as it is now as a new source revision, with only the attachments the work item does not have. With nothing new it says so.
- **Link existing work.** `yallaflow tracker link <work-id> <ticket>`, or **Link to a ticket…** in a card's menu, picks an approved ticket up for a work item that already exists, with the same checks as a pull.
- **Move to a chosen column.** `yallaflow tracker columns <work-id>` lists the board's columns and `yallaflow tracker move <work-id> --column <id|name>` moves the held ticket there. The Ready column is refused: a ticket goes back there by releasing it. The Ticket tab has the same control.
- **A failed ticket update explains itself.** The Ticket tab says which step failed, the tracker's reason, what fixes it (for a missing column role: who assigns it and where) and offers **Try again**.
- The newer task-system features (comment origin, columns, move, `assigned_to_me`) need the Tasks Sys update of 2026-12. Against an older one YallaFlow says the feature is missing, and tells automatic comments apart by their fixed texts.
- **A clean linked list.** In the Ticket Hub, **Linked to work** shows the tickets of open work only. **Show finished** brings the finished ones back and says how many of them still have a ticket update that did not complete. No record is removed.

### Fixed

- **A ticket's outcome comment is posted once.** When `yallaflow tracker sync` added its comment but could not move the ticket (for example the board has no column with the In review role), every later attempt posted the comment again, and the console tries again each time it starts. A retry now repeats only the move. `--force` still posts the outcome again on purpose.
- The console no longer tries to update a ticket from a computer that has no token for the project's tracker. Before, the attempt could only fail, and the failure was written into the shared work record.

## [1.6.0] - 2026-12-02 — Command Center, Ticket Hub and Project Intelligence

A redesigned console (Workspace board, work item page, Agent Control Center), approved tracker tickets in the Ticket Hub, and Project knowledge as a Project Intelligence Center: architecture, business flows, modules and technology from your own code, plus knowledge review that agents help with and you decide.

### Added
- **Project Intelligence Center in the console** (PF-0238, PF-0239). Project knowledge now has six sections:
  - **Overview:** the approved product description (purpose, users, capabilities, applications, constraints, risks, open questions) and knowledge health.
  - **Architecture:** an interactive map of modules, data stores and external services, derived from imports. Folders an approved business module covers merge into one node, and every relationship is labelled detected, verified fact, approved inference or unresolved. It has zoom, keyboard navigation, an inspector and Copy as Mermaid.
  - **Business flows:** approved flows and agent drafts, with a lane diagram per actor, per-step basis and evidence, steps whose code changed, Approve/Reject, Update this flow and Mermaid export.
  - **Modules:** approved business modules apart from detected folders.
  - **Technology stack:** each technology once, with declared versus imported dependencies and their evidence.
  - **Knowledge management:** the statement and why it needs attention first, with the Git diff folded.
  - **Agent help.** Generate project intelligence, generate business flows and agent-assisted review send one explicit request to your agent: a review plan reads each changed file once and shows a token estimate first. The console shows progress and partial results. You apply or decline proposals one by one or in a batch, and approve drafts one by one or in a batch. When no agent session can take the request, the console says so and gives you the request to copy. Nothing runs when the page opens.
  - **Permissions.** Agents may run the intelligence commands that only read or record a draft or proposal without asking. Approving drafts, applying or declining proposals, and `context diff --reveal` always ask.
  - **Review sessions.** A manual review session no longer shows as "agent's turn". The Agent Control Center shows an agent working on a knowledge session. The tray, Pending actions and the item page agree on session status.
- **Project Intelligence Core** (PF-0236, PF-0237).
  - `yallaflow intelligence [--json]`: modules, their dependencies from imports (JavaScript/TypeScript, Python, PHP, Go), detected services and integrations, and declared versus imported dependencies, computed from code on every call and never stored.
  - Business flows, modules and the product overview as structured project facts. Agents draft them (`knowledge draft`); a person approves them (`knowledge approve-draft`). `context related <path>` and `brief` give them to agents as context.
  - Agent-assisted review: `knowledge review-plan` groups stale facts by shared changed file; agents record proposals (`knowledge propose-review`) bound to the evidence revisions they read; a person applies them one by one or in a batch (`knowledge apply-proposal`), and a proposal whose evidence changed since is refused.
  - Narrow evidence fingerprints for `path#Symbol` and `path:12-40`: edits elsewhere in the file no longer mark the fact stale. They are kept once project memory is schema v3 (it holds structured knowledge or a retired fact).
- **Ticket sources in `config.yaml`** (PF-0216, PF-0217). A project can list its ticket sources under `requirements.sources[]`, each with a portable `id`, the tracker address, its board (`scope`), its approval kind and write-back. The older `providers["tracker-api"]` entry keeps working unchanged. `yallaflow tracker sources` shows each source's state on this computer (ready, needs your token, needs a board, invalid), and `tracker map --source <id>` sets a source's board. Saved tokens are kept per tracker address; the token file changes format only when you save a second address. Internally, the Inbox now reaches a tracker only through a small ticket-source module, the groundwork for other providers.
- **Ticket Hub** (PF-0220). The console's **Approved tickets** page is now the **Ticket Hub** (مركز التذاكر), built from the approved previews.
  - **Tickets tab.** A strip with each source's logo, board and state; a filter by source; approval chips (*Enforced* or *Configured*); and a **Linked to work** list read from the project's own records (so it shows offline), with **Retry** for a failed ticket update and a **Decide readiness** action that needs a note and an explicit confirmation.
  - **Sources tab.** Setup is kept apart from ticket work: each source's address, your token (personal), the board (shared), approval and pick-up rules, and the two-step Tasks Sys setup. GitHub Issues, Jira, Azure DevOps Boards and GitLab Issues are shown as **Not available yet** and cannot be used.
- **Approval and readiness** (PF-0219). A pulled ticket now records what made it ready. *Enforced approval* means the tracker decides and YallaFlow's token cannot approve (Tasks Sys). *Configured readiness* means a status or label the project chose; it is recorded with who set it and is never called "approved". When configured readiness was set by YallaFlow's own account, nobody is known to have set it, or the project asks every time (`readiness.approval: human-in-yallaflow`), the pulled work item waits for a person's new **ticket-readiness** decision (`yallaflow approve <id> --stage ticket-readiness`) before it can be routed, in every interaction mode. Tasks Sys behaves exactly as before.
- **Several ticket sources in one project** (PF-0218). `inbox list` shows each source's approved tickets side by side, and a source that cannot be read is reported without hiding the others. `inbox pull <ticket> --source <id>` names the source when there are several. A pulled ticket's link records its source, and comments, moves and syncs (including the console's automatic sync and `finish`'s reminder) go to that source. Older links keep working through their tracker address.
- **Connect the task system from the console** (PF-0200). On **Approved tickets**, **Tasks Sys → Configure** takes the task system link and your personal token once. YallaFlow checks it, then saves it for you only in your user settings (never in the project), with write-back on. No environment variable or `config.yaml` edit is needed. From a terminal: `yallaflow tracker connect <link>` (token on stdin), `tracker connection`, `tracker disconnect`. A project's `config.yaml` entry still wins.
- **Tracker Inbox** (PF-0199). A ticket becomes YallaFlow work only after a person approves it for development in the team's tracker. Full guide: [docs/tracker-inbox.md](docs/tracker-inbox.md).
  - **Protocol.** Any tracker that implements the new **Engineering Tracker Protocol v1** works. TaskManagment is the first.
  - **Commands.** `yallaflow inbox list` shows the approved tickets nobody has picked up. `yallaflow inbox pull <ticket>` picks one up in the tracker, imports it and its attachments as sources, and creates a pending work item linked to it in `work/<id>/tracker.json`. `yallaflow tracker sync|comment|transition|release|status` keeps the ticket current.
  - **Rules.** A ticket is picked up before anything is created, so a lost race creates nothing, and the claim is released if creating the work item fails. A ticket is pulled once per project. Writing to the tracker is off unless the project turns it on (`writeBack`). Every tracker update is recorded, and a tracker failure never changes the work item.
  - **`finish`.** It stays read-only and names `tracker sync` when a DONE item's ticket has not been told yet.
  - **Console.** A new **Approved tickets** page with **Pull into YallaFlow**, and a **Ticket** tab on the work item with **Update the ticket now** and **Release**. The running console updates the ticket by itself once a pulled item becomes DONE or is closed (PF-0205); a failure is shown and not retried until you press the button.
  - **Security.** The token comes from the environment variable, or from your saved connection for the same tracker, and goes only to the configured tracker. A POST never follows a redirect. Comments are built from fixed templates and secrets are redacted.
- **Operation work type** (PF-0199). `yallaflow operation "<title>" --scope bounded|architectural` handles approved changes to shared or production data.
  - **Stages.** INTAKE → PRECHECK → PLAN → EXECUTION → VERIFICATION → DONE. Spike is refused.
  - **Plan review.** It is always the developer's decision, in every interaction mode. Writing is allowed only in EXECUTION.
  - **The `data-operation` skill** (Skill Registry v10) requires an exact target, a read-only count of the affected rows, a backup and rollback plan, approval of the exact plan, backup evidence before execution, one transaction, a verification query and a report. Items already in progress keep the skills they were created with.
- **Project Knowledge** (PF-0222 to PF-0224, PF-0230 to PF-0233).
  - **One count everywhere.** The overview, brief and console use the same rule for facts that need care (unresolved, disputed, may be stale, stale evidence). `context list --json` gives the console's fact browser every fact, filtered and paged on the server.
  - **Evidence review.** `context show --json` lists each evidence file with its status, recorded revision and change size. `context diff <CTX> <path>` shows the change since the fact was verified, 400 lines per page, with truncation stated. Secret values are masked unless `--reveal`; `.env` and key files are refused as before; paths outside the project, symlinks that leave it and binary files are never shown as text. When the recorded revision is not available, it shows the current file and says so. Nothing is stored or sent anywhere.
  - **Knowledge review sessions.** `knowledge session start` opens one tracked `knowledge-review` item for one fact or many. It never takes the active work item and never authorizes code edits. `knowledge confirm` is refused until every changed evidence file was reviewed at its current content; `correct`, `dispute` and `retire` record the other outcomes. Full guide: [docs/project-memory.md](docs/project-memory.md#knowledge-review-sessions-160).
  - **Console.** On **Project knowledge**, **Review** opens a fact's evidence and its change page by page, with **Still true**, **Correct**, **Dispute** and **Retire**. A tray shows the open review session with **Finish review**. Sessions stay off the Workspace board and appear in the work index and **Pending actions**.
  - **Retired facts.** A fact that is no longer true and has no replacement can be retired (`knowledge retire`, or `knowledge propose --retires`). It keeps its history, reason and work item, and leaves counts, needs care, the projection, brief and handoff.
- **Agent contract v13.** It adds an Operation sequence and a Tracker Inbox sequence, and names `tracker.json` as CLI-owned state. It also tells agents to pass the work item ID that a command printed, never a guessed or remembered one, because other sessions may share the checkout.

### Compatibility
- **Context schema v3** (PF-0232, PF-0237). `context/index.yaml` moves to schema v3 only when it holds a 1.6.0 record: a retired fact or a business-flow, module or product fact. Projects without them keep v1 or v2 (a symbol or range fingerprint alone never moves the ledger to v3). YallaFlow 1.5.x and earlier refuse a v3 ledger with their existing message ("written by a newer YallaFlow… nothing was read or changed"). Work knowledge ledgers holding drafts or retirements are knowledge schema v3.
- **Shared Projects: minimum version 1.6.0 on the first 1.6.0-only staged change** (PF-0237). YallaFlow 1.5.x skips staged knowledge it cannot read when it integrates shared memory, without saying so. The first staged retirement or structured change therefore asks for `--accept-minimum-version 1.6.0` (the console asks you to confirm) and raises `yallaflow.minimumVersion`, so older versions refuse to change the project instead of losing the change. Single-checkout projects are not raised.
- **Package version 1.6.0** in this build (not published).

### Changed
- **Console redesign: Control Room+** (PF-0191). The console is laid out as a sidebar (Home, Needs you, then the project's Workspace, Work, Agents & worktrees, Overview, Run & services, Verification, Insights and Settings; collapsible to an icon rail) and a status bar with three live instruments (Needs you, Agents running, Last check), search and jump (Ctrl K / ⌘K), and five bottom tabs on phones. **Needs you** shows a card for every decision only you can make, with the exact command, and opens the existing decision path. Home and Workspace show the next step, agents and open work; the work item has a checkpoint trace drawn from recorded data only; **Agents** lists sessions, lanes, queues and an in-memory event log; **Run & services** shows a services health table and the exact command, folder and environment names (never values) before you approve; a new **Verification** page lists every recorded run; **Settings** are grouped (Appearance, Agents, Project, Team mode, This machine, Advanced); New project and the first-run welcome were restyled. Fonts are self-hosted IBM Plex Sans/Mono, IBM Plex Sans Arabic and Noto Naskh Arabic (OFL); the theme follows the system unless you choose one. No server behaviour, route, approval rule or page security policy changed, and no dependency was added.
- **Command Center (direction B · Canvas)** (PF-0198, on top of Control Room+).
  - **Sidebar.** Three core places (**Workspace**, **Agent Control Center**, **Runtime & services**), then **Supporting** (Pending actions, Verification, Project knowledge, Analytics, Settings). A project card at the top switches projects. The Project tab bar is gone because it repeated the sidebar.
  - **Agent Control Center.** A map links the agents on this machine to their sessions, and the sessions to the work and worktrees they change, with a details panel (Activity, Rules & permissions, Controls).
  - **Runtime & services.** A **Canvas | List** switch. The canvas draws the services by zone with an arrow for each dependency, plus suggestions from the last analysis. Its details panel holds the existing service controls, log and trust review.
  - **Workspace.** It leads with a compact next-action bar and a summary row. Empty stations fold. A card opens a quick look.
  - **Work item page.** A lifecycle rail and a control column.
  - **New labels.** Items show their branch or worktree when it is known. Sessions show **Quiet for N min** or **Not responding yet**; these are labels only.
  - **Accent.** The accent colour is indigo.
  - No server behaviour, route, approval, permission, trust, queue or merge rule changed.
- **Arabic copy in one register.** The console's Arabic is rewritten in a plain middle register with one term per concept (for example مهمة for a work item, المجلد, نافذة الأوامر, المحادثة, ادمج يدويًا). Review & merge readiness lines read in the console's own Arabic.
- **Accessibility.** A skip link to the main content, visible focus everywhere, dialogs that keep and return focus, translated accessible names, polite announcements of the live counts, and reduced motion respected. Text and focus colours meet WCAG AA contrast in both themes.

### Fixed
- **Tracker Inbox list** (PF-0215). The list says when the tracker holds more approved tickets than it shows (`"more": true` in `--json`), instead of cutting off silently at the limit. Linked work is now found with one pass over the work items.
- **Tracker Inbox board isolation** (PF-0211). With only a personal connection, or a `config.yaml` entry without `boardId`, the Inbox listed approved tickets from every board the token could see, in every project. Now a project lists and pulls only from the board it is linked to. Without a board, `inbox list` and `inbox pull` refuse (`TRACKER_BOARD_REQUIRED`) before any network call. `inbox pull` refuses a ticket from another board before picking it up (`TRACKER_BOARD_MISMATCH`). The new `yallaflow tracker map <board link>`, or **Choose this project's board** on **Approved tickets**, checks the board with your own token and writes only the tracker entry in `config.yaml` (no token), so the team shares the board and each developer keeps their own token. Saved tokens keep working; nobody connects again. `tracker connect` no longer reports a ticket count across boards.
- **Tracker attachments with a saved connection** (PF-0210). When the token came from **Configure** or `yallaflow tracker connect` rather than the environment variable, `inbox pull` imported the ticket but skipped its attachments, and `intake ticket tracker:<n> --fetch` ignored the saved connection. Both now use the same token as the Inbox.

## [1.5.5] - 2026-11-18 — Windows first hour, safe updates, branch health

Fixes what broke in the first real Windows 11 trial of 1.5.4, adds the Run Manager on Windows, a project health check, a safe way to refresh YallaFlow's own files in an existing project, and a read-only Branch Health report. Existing workspaces load unchanged; nothing is migrated.

### Fixed
- **Installing Codex from the console on Windows** (PF-0172). The install and sign-in steps passed npm an empty environment on Windows (even `Path` was dropped), so npm could not expand its own `${APPDATA}` setting and reported a folder such as `C:\WINDOWS\system32\${APPDATA}\npm`. They now get the Windows system variables they need, npm's folder is read where the install runs (your home folder), a folder that still contains a variable or is not absolute is refused (`NPM_PREFIX_UNRESOLVED`), writability is checked for real on Windows, and the approval is also bound to the npm that runs it. The install runs in the console without an administrator terminal and without a window; Cancel ends npm and everything it started. A failed or cancelled install shows its last output, and an install that finished while Codex is still not found says where npm put it.
- **A tool installed while the console runs is found by Recheck on Windows** (PF-0173). Tool checks, the New Project wizard, agent setup and new agent sessions add the folders of the current machine and user `Path` from the registry (read with `reg.exe`, never written). Finding a tool and running it use the same environment. A tool sitting in its usual folder but not on `PATH` is reported as such, not as "not found".
- **A second console says so** (PF-0173). When port 4747 is taken by an earlier YallaFlow console, the new one says that the other is still running (with the `PATH` it started with) instead of moving to 4748 silently.
- **Answering the agent's question reaches the agent** (PF-0174). **Answer the question** records the answer and, when the item's own Codex session is idle, sends it to the agent in the same action. The toast says what really happened: delivered and working again, agent busy, no session, another item, or failed. A task whose question was answered without a new turn waits for your reply; it never shows as working before the agent works.
- **Settings and the unfinished New Project form survive a different port** (PF-0175). The draft (`new-project-draft.json`) and the folder chooser's recent folders (`preferences.json`) are kept beside `console.json`, not only in the browser, whose storage is per port. First-run setup now counts as complete only when a project actually joins the console.
- **The Claude Code launch command works from any folder on macOS and Linux** (PF-0182). The command the console shows to copy named its launch files relative to the project, so pasted into a new macOS Terminal (which opens in your home folder) Claude Code looked for its settings in the home folder. It now starts with `cd '<project>' &&` and names both files by their full path. The Windows command is unchanged (run it in the project folder; PowerShell would expand parts of a folder name placed in it).

### Added
- **Run Manager on Windows** (PF-0176). Discover, trust, start, stop, restart and read the logs of local development services on Windows, including npm-based ones (`npm run dev`) started through their `.cmd` shim without a shell. A process is YallaFlow's only while its pid and its creation time match the run record, read from Windows' process table with one fixed, read-only query; if that table cannot be read, nothing is stopped. **Stop on Windows is forceful**: the service's identity is checked again, it and each process it started are ended one by one, each only while its creation time still matches (a pid Windows gave to another program is never touched), and anything still running is reported, never claimed stopped. If the process list cannot be read, nothing is stopped and the record is kept. Services keep running when the console stops and are found again when it restarts. **Docker Compose services are not started, stopped or restarted on Windows** in this release (`RUNTIME_COMPOSE_WINDOWS`); other services stay usable.
- **Waiting states named with the item** (PF-0174): "Waiting for your input — PF-0001", "Waiting for your review — …". The Verification tab says why there is no run yet (waiting for your answer, current stage) instead of a bare "No verification recorded yet".
- **CI on Windows, macOS and Ubuntu** (PF-0178). A new `CI` workflow runs the full suite on Ubuntu and a platform suite (`npm run test:platform`, including a lifecycle test with real processes) on real Windows, macOS and Ubuntu runners; the release workflow runs the same platform job before it publishes.
- **Project health check** (PF-0183). `yallaflow health [--json]` answers **Healthy**, **Update available**, **Repairable**, **Needs manual review** or **Unsafe to update**, with a next step for each finding. It checks the agent contract and bootstrap blocks, links that leave the project, project/version and memory-schema compatibility, every `yallaflow doctor` integrity check (work history, ledgers, project memory, sources, evidence links), projection drift, legacy context waiting for reconciliation and an interrupted refresh. It is read-only and takes no lock.
- **Safe refresh of YallaFlow's own files** (PF-0183). `yallaflow refresh check | preview | apply | restore | backups`: **Check for updates**, **Preview changes**, **Refresh YallaFlow integration**. Only text YallaFlow can prove it wrote is changed: the hash-recorded managed block of `.yallaflow/AGENT.md` (or a byte-identical generated template of an earlier release) and the bootstrap blocks of `AGENTS.md`/`CLAUDE.md`; text outside them, work records, ledgers, project memory, decisions, sources and settings are never touched, and Git is never run. A hand-edited block needs `--resolve FILE=keep|preserve`; a newer, malformed or linked file is refused; either stops the refresh before anything is written. Every changed file is backed up first (`.yallaflow/local/backups/`, git-ignored) with a manifest, the result is verified, a second run changes nothing, and `restore` undoes a refresh (and refuses a file changed since); it only writes the three managed files, only from a backup this checkout made. An interrupted refresh is reported by `health`.
- **Branch Health** (PF-0184). `yallaflow branches [--json]` answers, for a flow such as `feature/* → dev → qc → prod` with hotfixes `prod → hotfix/* → prod`: is dev ready for QC, is QC ready for production, is a production hotfix missing from QC or dev, would a promotion or back-merge conflict (files listed), are local branches ahead of, behind or diverged from their upstream, and how old the last fetch is. Suggestions are printed, never run. It never merges, cherry-picks, rebases, resets, checks out, fetches or pushes, and leaves the working tree, index and refs untouched; the conflict preview runs `git merge-tree` (Git 2.38+) with a temporary object store. A clean preview is not proof that a promotion is safe to deploy, and every report says so. A local branch behind its upstream gives *Check first*, anything that could not be checked gives *Unknown*, uncommitted changes are not read, and a partial clone never downloads anything. The flow is detected from branch names, or saved with `yallaflow branches configure --flow dev,qc,prod` (an optional `branches` block in `config.yaml` that older versions ignore). CLI only in this release.

### Changed
- **The Run page never hides itself** (PF-0177). The "Linux and macOS only" page is gone. Discovery, definitions, plans, trust and logs show on every system; an empty project shows "No services yet"; what a system cannot do is named on the page and its buttons are not offered. `yallaflow runtime list --json` and the console's runtime status carry `capabilities` (`lifecycle`, `compose`, `gracefulStop`, `verified`), an additive field.
- Answer delivery lives in `src/agents/answer.js` (PF-0179), keeping provider knowledge in `src/agents/`.
- **Code-review hardening** (PF-0181): no `taskkill /T` anywhere (installs, setup jobs and services are ended process by process with creation-time checks); the Windows process list is read without blocking the console; services get a hidden console of their own; registry `Path` entries must carry a drive letter or a UNC share; the Codex install runs the npm the reviewed plan named; the answer text sent to the agent must carry the recorded answer.

### Documentation
- `docs/updating-projects.md`: the health check, the safe refresh, and Branch Health. `docs/cli.md` lists `health`, `refresh` and `branches`.
- `docs/onboarding-manual-validation.md` gains section **W**: the 15-step Windows 11 first-hour journey as a normal user (install Codex, sign in, test, install Git and Recheck, create, run a task, answer a question, build a runnable app, discover, trust, start, open, stop and restart, check for orphaned processes, restart the console and reconnect). `docs/runtime.md` and `docs/agents.md` describe the Windows behaviour.

### Versioning note
1.5.5 is a patch number for a release that adds backward-compatible features (Semantic Versioning would make it 1.6.0); the version was chosen deliberately. Nothing is removed or changed incompatibly: existing commands, flags, exit codes and workspace files behave as before, `capabilities` in the runtime JSON and the `branches` block in `config.yaml` are additive, and no Agent Contract, bootstrap, Skill Registry, knowledge-policy or schema version changes. The `1.6.0-rc.1` candidate prepared earlier was never published; its content is part of this release.

### Verification status by system
- **Linux:** full suite, the real-process lifecycle test and an install smoke test of the packed release.
- **Windows and macOS:** the platform suite (`npm run test:platform`: the real-process lifecycle test, the Windows process and PATH rules, health and refresh, Branch Health) runs on GitHub's Windows and macOS runners in CI and in the release workflow. The rest of the Windows and macOS behaviour is covered by simulated platform data. **Nobody has yet run this release on a real Windows or macOS machine**: the console in a browser, installing and signing in to Codex, the Windows Run Manager with real projects, and the Claude Code launch on macOS are designed for and tested in CI, not yet seen on a real machine. The checklist for that is `docs/onboarding-manual-validation.md` section W.

### Known issues
- Load-dependent test flakiness persists (PF-0167): `test/console-execution.test.js` "Queue end to end" and, once in this cycle, `test/agent-bridge.test.js` (the simulated agent's third permission answer read before it was written). Both pass alone and on re-run; the code they cover was not changed for them.
- On Windows the Run Manager reads the process list through PowerShell (`Get-CimInstance Win32_Process`). On a machine where that is blocked by policy, services are not started from YallaFlow (their identity could not be recorded) and nothing is stopped.
- Whether a Windows service and the programs it starts open no window, and keep running after the console window is closed, is designed for but not yet seen on a real machine (checklist W11, W15).
- "Delivered" for an answer means the Codex session accepted the message and started its turn; an error later in that turn is shown in the chat, not in the toast.
- A read-only console does not record itself, so a second console reports its port as used by another program.
- `health`, `refresh` and `branches` are command-line only; the console does not show them yet.
- Branch Health's conflict preview needs Git 2.38 or later (older Git: the rest of the report still works). While computing a preview, Git may refresh the timestamp of an existing object it reads again; no content, ref, index entry or file changes.

## [1.5.4] - 2026-11-18 — Your first hour, your way

A first hour that starts from what you want to do, a chat that keeps the conversation, a Run page that says why a service does not start, and a clearer All projects page. Existing workspaces load unchanged.

### Added
- **Create, Manage or Monitor** (PF-0161, PF-0162). With no project yet, the console asks what you want to do. Create and Manage are agent-first: the panel shows whether an agent is ready on this machine and opens its setup in place. Generating starter code from a fixed template, or continuing without a ready agent, are labelled **Advanced** options. A returning user with a ready usual agent sees no setup prompts.
- **Monitor only** (PF-0161). A mode of one existing YallaFlow project, saved in your console list and never in the project. The server refuses every write, agent action and queue action for it (`405 MONITOR_ONLY`), and opening it writes nothing inside it. Switching to Manage and back asks for confirmation.
- **Your preferences** (PF-0159). Language, theme, last-used folder, usual agent and first-run choice are kept in `preferences.json` beside `console.json`, readable only by you. Only known settings are stored; no credential can be saved there.
- **Agents on this machine** (PF-0160). Settings → Agents and the first-run panel show, per agent, the program, the sign-in (your subscription, never an API key) and the console's connection. Your usual agent is preselected for a new project but turned on only when you confirm it. Claude Code stays experimental and is shown as not verified on Windows.
- **The conversation is kept** (PF-0165). A long streamed reply is one entry, so earlier messages are no longer pushed out. The chat is saved per checkout in `.yallaflow/local/agent-chat` (git-ignored), comes back after a reload or restart, stays readable after its session ends, and loads older messages on demand without moving your reading position. Saving can be turned off for every project on this machine (existing history is kept until you delete it); deleting this project's saved chat asks first. Redaction of saved text is best effort.
- **Run says why a service does not start** (PF-0166). Dependency readiness is ready, needs setup (with the exact install command, run only when you confirm) or unknown (explained, never blocking). **Start it anyway** skips only that check for that service. A taken port names its owner and offers a free one; the line of the log that explains a failure is shown; every change says whether it is saved for this machine or shared in the repository; a service is edited from its card.

### Changed
- **New Project: missing tools block creation** (PF-0157, PF-0158). A generator is not started while a tool it needs is missing (`NEW_PROJECT_PREREQUISITES`). The console shows how to get each tool on Windows, macOS and Linux, a **Recheck** button and **Create an empty project instead**. YallaFlow installs none of these tools. The Advanced override works only when the generator's own program is present and skips no other check. Tools are found and started through one cross-platform layer shared with agent detection (Windows `.cmd` shims, an allow-listed environment).
- **New Project keeps your choices** (PF-0163) across a reload or console restart, and an interrupted creation continues from its saved plan without repeating finished steps.
- **All projects is a clear overview** (PF-0168, PF-0169). Three cards per row (two on tablets, one on phones), each as tall as its content. A card shows one status, its open and done counts, the current work item, only live agent rows, project memory health, the last activity and one next action taken from the project's real state. The unlabelled mini charts and the circular percentage are gone. Click the card or **Open project** to open it; **Open folder**, **Copy path** and **Remove** (same confirmation) are in a keyboard-accessible **⋯** menu. Search by name or path, filter by status (each project counts once, so the filters add up to All), and order by latest activity or by what needs attention, without reordering while you work. An empty **Needs you** is a single line.
- **Pages open faster** (PF-0170). A page draws as soon as the project's records arrive; the overview, readiness and run status fill in afterwards. The loading text is now a spinner, still under reduced motion.

### Documentation
- First-run journey, Monitor only, preferences, missing-tool blocking and resume, cross-platform notes, and a manual validation checklist for real Windows and macOS machines (PF-0164, `docs/onboarding-manual-validation.md`).

### Known issues
- **Intermittent test failures under the load of the full suite** (PF-0167). Two tests can fail when the whole suite runs, and pass when run on their own. The code they cover was not changed in this cycle. Until they are fixed, the full suite is not reported as fully passing.
  - `test/agent-claude-experimental.test.js`, "claude (simulated): channel server registers, relays chat, replies, permissions, hooks; bridge token protected": the check that a request answered in Claude Code is closed as `elsewhere` gets `deny` instead. Passed 3 of 3 runs alone.
  - `test/console-execution.test.js`, "Queue end to end: two items run one after the other through the real bridge…": `condition not met in time`. Passed 3 of 3 runs alone.
  - Last two full runs (2026-11-17): 1417 tests, 1415 pass, 1 skipped, 1 failed each time (the Claude Code test in one run, the Queue test in the other). On 2026-11-18 the Queue test failed once more in a full run and passed 3 of 3 alone.

**Windows and macOS** behaviour in this release (tool and agent launch, prerequisites, drives and volumes) is tested with simulated platform data only, not yet on real machines.

Parallel execution and Automated Merge stay disabled, as in 1.5.0.

## [1.5.3] - 2026-11-15 — A clearer start

The console of 1.5.2, with a clearer start on an existing project and steadier agent sessions. Existing workspaces load unchanged; the new baseline fields are optional.

### Added
- **Approve the project understanding from the console** (PF-0147). The draft's page has a **Your decision** form: approve it, or request changes with a note. It follows the same rules as the other review gates:
  - only a draft that awaits review can be decided;
  - a draft that changed since you opened it asks you to reload;
  - gaps the draft names must be acknowledged before approval.

  The agent still never approves on your behalf.
- **Project Brief** (PF-0151, PF-0152). A baseline draft can carry a short plain-language brief: what the project is, who uses it, what it does, and what is worth knowing. Every line cites facts or limitations of the same draft, and YallaFlow refuses a line that cites nothing. The console shows the brief first in the review and, once approved, at the top of the Overview. Each line opens the facts it cites; stale or disputed facts are marked. A draft without a brief works as before.
- **Suggested first tasks** (PF-0153). The agent may record up to three suggestions with the draft, each citing its evidence. After approval the Workspace shows them beside your own first request. Choosing one opens **Create work** filled in. Nothing is created until you press Create.
- **Understanding progress** (PF-0150). While the project understanding is being prepared, the readiness line shows its step, the facts recorded so far, the last activity and whether an agent is working, with a way to recover when none is.
- **A first request when you add a project** (PF-0149). The folder preview says what happens next and that no project command is run. You can write your first request there; it is handed to the agent together with the project-understanding ask.
- **Browse local drives and mounted volumes** (PF-0146). The folder picker is no longer limited to your home folder. It lists, read-only: local Windows drives, `/media`, `/run/media` and `/mnt` on Linux, and local volumes on macOS. Network and UNC paths are refused, rules are applied again after links are resolved, and an error stays where it happened instead of sending you back to Home. See `docs/console.md` for the limits.
- **Windows: agents are found and started** (PF-0148). Detection follows `PATH` and `PATHEXT`, npm `.cmd` shims are resolved to their target without a shell, the terminal opens PowerShell, and hook commands are written for Windows. **This is not yet verified on a real Windows machine**; macOS volume detection is equally unverified.
- **QC results on the work item** (PF-0143). A work item with recorded QC shows a QC tab and can open its report.

### Changed
- **Claude Code sessions say whether the console can reach them** (PF-0145, experimental). Each connection is checked once. **Send** works only after Claude Code acknowledges the check, and every message shows its own delivery state. When the check gets no answer (for example an organization with channels turned off), the chat switches to **Terminal mode**: **Copy for terminal**, paste into Claude Code, and the console follows the work through hooks. No message is sent twice.
- **One Start/Stop control on the Run page** (PF-0144). The project button follows the project's state: Start, Stop, **Start the rest**, or the reason nothing can start. Each service shows one quiet control.
- **Fixes and gaps from a real zero-to-delivery run** (PF-0143):
  - the Agents form keeps what you typed across live updates, and `~` works in the new-project path;
  - Start names the agent it starts;
  - an agent stopped by a usage limit shows as needing you, on the card, in the bell and on the Workspace;
  - a queue says what it waits for;
  - the Answer dialog shows the question's text;
  - a missing PHP `pdo_sqlite` is reported as a prerequisite with an install hint.

### Fixed
- **The chat box is no longer prefilled with "work on … to the end" while the item waits for your answer or review** (PF-0154). Text you typed is kept.
- **The Workspace greeting no longer fades in again on every live update** (PF-0155). Entrance motion plays when a page opens, not when it refreshes.

Parallel execution and Automated Merge stay disabled, as in 1.5.0.

## [1.5.2] - 2026-11-12 — An easier first hour

The same console, smoother and easier to set up. Everything below is in the existing design; no new framework.

### Added
- **Connect an existing project from the console** (PF-0123). **Add an existing project** now also accepts a folder without YallaFlow, such as an existing Laravel codebase:
  - a preview lists exactly what `yallaflow init` would create or change (`.yallaflow/`, a managed block in `CLAUDE.md`/`AGENTS.md` with your text kept), plus the detected stack;
  - after you confirm, the console runs the same `yallaflow init`, with its rollback;
  - the project opens with project understanding as its next step;
  - uncommitted work is never touched.
- **A better folder picker** (PF-0123). It has:
  - a breadcrumb with Up (Backspace);
  - a path field (`~/…` works);
  - recent locations and a filter;
  - a label on each folder: YallaFlow project, existing code with a hint such as Laravel or Node.js, or empty;
  - one clear action for the selected folder;
  - **New folder** when choosing a new project's location.

  Browsing stays inside your home folder and never shows hidden folders.
- **Agent setup on this machine** (PF-0123, PF-0124). **Setup & run → Agents** shows Codex (CLI, adapter, ChatGPT sign-in, connection) and offers one step at a time:
  - **Install** shows the exact command, pinned to the tested versions (`@openai/codex` 0.167.0, `@agentclientprotocol/codex-acp` 2.5.0). It waits for your approval and never uses sudo.
  - **Sign in with ChatGPT** uses Codex's own device code.
  - **Test the connection** runs a handshake only: no session, nothing in a project.

  Claude Code is shown as experimental. When Codex is not ready, the Workspace shows one dismissible line.
- **Project readiness** (PF-0123). While something a project needs is missing, the Workspace and Project pages show what it is and the next step. The server enforces the same rule as the CLI:
  - an existing codebase needs an approved project understanding before new work (the same `PROJECT_UNDERSTANDING_REQUIRED`);
  - queue runs also need a ready agent;
  - new (Greenfield) projects, setup, agent sessions and read-only use are never blocked.

### Changed
- **One Project page, three tabs** (PF-0132). The header is now **Workspace · Project · More**:
  - **Workspace:** the Flow and the List, with a switch that remembers your choice;
  - **Project:** **Overview**, **Run** and **Settings** as tabs, replacing the separate Project and Setup & run pages;
  - **More:** Insights, Worktrees.

  Every older link still opens the matching page or tab.
- **Agents live inside Projects** (PF-0132). **All projects** starts with **Needs you**, the agent requests from every project, and each project card shows its running agents. The separate Agents page is gone; its link opens this inbox.
- **A project switcher in the header** (PF-0127) replaces the plain list: the project's name, a readiness dot, and a menu with your projects, **Add an existing project**, **New project** and **All projects**. It works from the keyboard.
- **Team or Solo, always visible** (PF-0132). Beside the switcher, the header shows Team or Solo and the current branch. It turns amber when you work Solo away from the integration branch, and the Workspace explains why. Team mode is an optional step in New project and a section in Settings.
- **Choose the project's agent first** (PF-0133). A project is ready for new work after you choose its agent, Codex or Claude Code (experimental), and that agent is ready. The choice is saved for the project on this machine, and you can change it under **Settings → Agents**.
- **Getting the app running is one guided flow in the Run tab** (PF-0136):
  1. the agent, or a quick scan, proposes the services;
  2. one card shows every exact command, and one approval covers the ones you selected;
  3. **Approve and start the app**.

  Nothing runs before you approve, and a command that changes later asks for your approval again. Advanced editing stays in **Settings**.
- **A service already running outside YallaFlow shows as running** (PF-0140), not stopped. Start project skips it and says so, and when the whole app is already up, approving only records the commands.
- **Project understanding reads as its own steps** (PF-0135, PF-0140). A baseline shows prepare, draft and your review instead of workflow stations. The draft itself is on its page, so you review what you approve.
- **Claude Code in the console chat** (PF-0134). The chat opens on the project's chosen agent. **Connect** opens a terminal in the project folder with the launch command, so you only confirm in Claude Code; copying the command is the fallback. A one-line note covers Team and Enterprise accounts.
- **The folder picker works like a file dialog** (PF-0139). One click selects a folder and a double click opens it. The arrows move the selection and Enter opens. The footer button acts on the selected folder. When you connect a folder that has no Git repository, the preview offers `git init` as a tick box, and it reports a repository found in a folder above.
- **Project cards** have **Open**, **Open folder** and **Copy path** (PF-0128), and the Workspace opens with a compact greeting and one stats bar.
- **Smaller notices** (PF-0130, PF-0131, PF-0137). "Since you were last here" and the live handoff toast show the work ID as a link with its outcome; the full title is the tooltip.
- **The ＋ in the Flow's New column** opens Create work, from the keyboard too.
- **Run:** a failed service shows its last log lines with Restart, Full log and Ask the agent.
- **Station names fit** on common screen widths, and arrows follow the reading direction in Arabic.

### Fixed
- **Clicks, typing and scrolling survive live updates.** The console no longer rebuilds an unchanged page, and it waits while you are clicking.
- **Copy says "copied" only when it really copied.** When the browser refuses, the console tries a second method, then shows the text selected for ⌘C or Ctrl+C.
- **Setup's services step** now sees saved services. It always said "No services for now".
- **A work item whose agent was started in a terminal** shows as running or waiting for you (PF-0135). It showed Start and "new".
- **Disconnect from YallaFlow works for Claude Code without a linked session** (PF-0138). It failed with "No Claude Code session is linked", so the project could not be removed until Claude Code was closed.

### Security
- **`yallaflow init`, `agent setup` and `agent refresh` never write through a symbolic link outside the project** (PF-0125). A repository could make init append its block to a file outside the project through a `CLAUDE.md` or `AGENTS.md` link, for example to `~/.bashrc`. A dangling link could make it create a file elsewhere, and a linked `.yallaflow/AGENT.md` could do the same through `agent refresh`.
  - **Refused, with nothing written:** these links, links into another folder, links to something that isn't a regular file, and a linked `.yallaflow`.
  - **Still supported:** `CLAUDE.md` linked to `AGENTS.md` next to it.
  - **How files are written:** through a temporary file and a rename, so a link swapped in later is never followed. Read-only files stay read-only. A failed init's rollback restores only the files it recorded.

### Internal
- **Tailwind CSS v4** utilities (prefix `tw:`, no reset) are built during development into the committed `resources/console/tw.css`, which ships as-is. CI requires the stylesheet freshness test and checks the packed file.
- **Tests:**
  - new ones for readiness, connect, agent setup, redraws and copy;
  - the Node engines test checks the shipped dependency tree; development tools are checked against their own build floor (Node 20.19).

Parallel execution and Automated Merge stay disabled, as in 1.5.0.

## [1.5.1] - 2026-11-10 — Steadier console

### Fixed
- **The console no longer re-renders every second** after an agent finishes a task while its session stays open (PF-0115). The finished task was recorded again on every check, and each write triggered the next refresh. It is now recorded once. The task shows as finished with the session still open until that session ends.

### Changed
- **A larger chat window.** A button in the agent chat's header (⤢ / ⤡) enlarges the chat for following long conversations, and restores it (PF-0116). The browser remembers the choice. On a phone, the chat stays full width.
- **Team mode on the Overview is a clear card** (PF-0118). It shows:
  - what Shared Project Mode means, in plain words;
  - whether it is on;
  - the current and integration branches;
  - one clear button. **Turn on team mode…** shows what changes before you confirm.

### Internal
- A console test that sometimes failed under load now waits for both the request and the task state (PF-0117).

Parallel execution and Automated Merge stay disabled, as in 1.5.0.

## [1.5.0] - 2026-11-10 — Queue your work

Run one task now, or queue several and let them run one after another, while you stay in control of every approval. Review a finished parallel task and merge it by hand with the exact steps. The Overview shows your branch and Shared Project Mode (PF-0112, PF-0113).

**Enabled:**
- Run Now
- Queue
- Review and manual merge
- Shared Project Mode console improvements

**Disabled in this release:**
- **Parallel execution.** It stays off until a real-agent test confirms that a lane's agent cannot change your repository's shared Git settings or the Codex settings the console loads.
- **Automated Merge.** It stays off until its checks can run on exactly the merged content apart from files a lane's agent controls.

### Added
- **Queue.** Select work items on the Work page and run them one after another with one agent, each in a new session.
  - The next item starts only when the current one is DONE in YallaFlow and its session has fully ended.
  - A tool approval, a review gate, a question, a stop, a failure or a usage limit pauses the queue until you act.
  - If the project's agent configuration (`.codex/`) changed since the queue began, the next session does not start on its own.
  - **The Agents tab** lists every running and queued task, with these controls: pause, continue, skip, retry, reorder, cancel, and move the rest to the other agent.
- **Review and manual merge** for a lane's finished task. Review shows:
  - readiness;
  - the changed files;
  - conflicts;
  - secret-looking content anywhere in the lane's commits;
  - the commands the agent ran (never run by YallaFlow);
  - the exact Git steps to merge by hand.

  YallaFlow commits and merges nothing itself in this release.
- **Approval wait per project.** Choose 5, 15, 30 or 60 minutes in Setup → Agents. The default is 5. When the wait expires, the request is denied.
- **Overview: branch and Shared Project Mode** (PF-0113). The current branch and Shared Project Mode status are shown, and Shared Project Mode can be turned on with the same preview and confirmation.
  - **New Work** recommends Shared Project Mode when you work from a feature branch.
  - **Work items** are shown title first, with copyable canonical IDs.
- **`yallaflow doctor`** always runs collision diagnostics and detects duplicate project-memory IDs (PF-0113).
- **CLI:** `yallaflow execution checks set|show` (declared merge checks, for when Automated Merge is enabled) and `yallaflow integration show`.
- **Docs:** [`execution-modes.md`](docs/execution-modes.md), [`upgrading-to-v1.5.0.md`](docs/upgrading-to-v1.5.0.md), and a Git operations section in [`security.md`](docs/security.md#review--merge-and-git).

### Changed
- **Agent Contract v12.** It names `integration.yaml` as YallaFlow-owned state. It also adds rules against commits, merges and Git configuration changes in managed lanes; these rules are behavioral guidance only. Run `yallaflow agent refresh`.
- **Minimum version.** Declaring merge checks (`yallaflow execution checks set`) raises the project's minimum version to 1.5.0, after your confirmation.
- **Every Git command YallaFlow starts** turns off repository-configured fsmonitor and hooks, and recursion into submodules.

### Security
- **Independent review before release.** Reviewers working on isolated copies checked the execution layer:
  - four reviewers in the first round;
  - three re-verification passes;
  - one final focused review.

  Every reproduced finding was fixed with a regression test, or its feature was turned off for this release. That is why Parallel and Automated Merge are disabled.
- YallaFlow never pushes, pulls, fetches, rebases, resets, reverts, stashes, cleans, checks out or deletes branches.
- **`yallaflow integration record` is turned off** with Automated Merge: nothing records MERGED & VERIFIED in 1.5.0.

### Known limitations
- **The real two-agent Codex end-to-end test is still pending**; it gates Parallel. Run Now and Queue use the same Codex integration as 1.4.2.
- **Claude Code is assisted:** the console cannot start it, and Claude Team or Enterprise logins have console channels off unless the organization enables them.

## [1.4.2] - 2026-11-09 — A console that works with you

Start a project and a task in a few clicks, let the agent run until it needs you, and see what it needs from any page. Reviews read like documents, confirmations are single ticks, and the console tells you plainly whose turn it is.

### Added
- **Remove a project from the console's Projects page** (PF-0081). Each project card has a ✕ button, and so does each unavailable saved folder. After you confirm, the project leaves the running console and the saved list right away, with no restart. Its files and `.yallaflow` records are never touched, and you can add it back with **Add an existing project**. Removal is refused while an agent session or a Claude Code channel is live in that project. `yallaflow console remove` still works.
- **Project memory health on each project card** (PF-0082). Each card shows how many facts the project's memory holds, how many need revalidation, and how many are disputed or unresolved. When nothing needs care, it says so. A project without memory yet says why: a new project, or project understanding not approved.
- **Choose the agent while creating a project** (PF-0086). The New project wizard's Environment step offers no agent, Codex, or Claude Code when it is available, and shows whether each is ready on this machine. After creation the choice is saved for the project and the agent is connected. No session starts on its own.
- **"Something else" in the wizard's stack step** (PF-0087). Name a stack that is not in the list, such as Flutter or Django. The project is created empty and no command runs; the stack you named is recorded, and the first work item asks your agent to set it up with you. On the command line: `yallaflow new plan --stack empty --custom-stack TEXT`.
- **The stack step in Arabic** (PF-0087): each stack's description and trade-offs.

- **A progress bar while a project is created** (PF-0090): how many steps are done and what is left, each step's state, and for a long step that it can take minutes, with the latest log line. At the end the page stays on **The project is ready**, with what was created and one button, instead of jumping to another page.
- **Start here on a new project's Overview** (PF-0091): one next step with one button: **Start with the agent** (opens the first work item with the chat and a drafted first message), or **Choose an agent**.

- **Switch agents from the work item that needs one** (PF-0103). An idle Codex session on another item can be ended with one button, and the agent picker appears here. With Claude Code connected, **Use Codex for this item** tells you to close Claude Code in its terminal and continues with Codex and a prepared first message as soon as it disconnects. A working agent is waited for, never interrupted.
- **The agent runs until it needs you** (PF-0105). Starting or continuing a work item now prepares one instruction for the whole job, stopping only for a decision only you can make, instead of «Where is … now?». The chat shows one action for what is needed: Review and decide, Answer the question, or Continue; other suggestions are folded, and the agent's steps are grouped into one line.
- **The agent's call is visible from anywhere** (PF-0106). When the agent waits for your approval or your reply on a work item, that item's card says so plainly (a highlighted card, an agent line, and «See what it needs» or «Watch the agent» in place of Start; PF-0108), its work line shows a badge, and a solid call-out beside the corner chat button opens that item's chat directly. The «Created» window after Create work can now be closed.
- **«Start» on new cards** (PF-0107): a new work item's card on the Flow board opens its chat with the whole-job message.
- **Start the next item in one click** (PF-0110). When the item holding the Codex session is finished, another item's chat offers «Start PF-x with Codex»: it ends the old session, starts one here and sends the whole-job message shown on the button. A finished item no longer shows «waits for you».
### Changed
- **The console's top menu follows daily use** (PF-0089): Flow, Work, Setup & run, Overview, Insights, Worktrees. The Setup tab and its page now have the same name.
- **A clearer work item page** (PF-0092). When the console agent is on, the next-step card has a **Continue with the agent here** button; the terminal phrase stays as a hint. Edit request, Put on hold and Close without delivery moved under **⋯ More**.
- **The wizard remembers what you chose** (PF-0084). After creation the console scans the new project's stack, so Setup no longer asks for it. While project memory is still empty, the project card shows the stack and environment chosen at creation. The first work item asks the agent to record the stack, environment and goal as project knowledge when it finishes. Creation itself never writes project memory.
- **One checkbox instead of typing the project name** (PF-0085). A plan that installs dependencies or runs package scripts now asks you to tick one box confirming that it downloads dependencies and runs scripts on this machine. Create stays disabled until you do. The server still requires this explicit confirmation and the plan's full hash.

- **Clearer next steps on a work item** (PF-0093). The stage button is now **Move to the next stage** and is hidden while the current stage's work is not recorded, since moving a stage never makes the agent work. Work that is the agent's turn reads as such instead of «idle». YallaFlow's blocker texts are shown in plain Arabic in the Arabic console. In the chat, suggestions are labelled as filling the box, and a line says when the agent has finished and is waiting for you.

- **An easier Review and decide window** (PF-0097). The material reads like a document: formatted headings and lists (the standard headings in Arabic), a contents row, acceptance criteria as a numbered list, and a wide window with **Expand** for full screen, where the material and a fixed side column with the decision sit next to each other (PF-0098). Instead of typing the gate name, you tick one box: «I reviewed the specification, and this is my decision». Quick notes fill the note for you. The last typed confirmations are gone too (PF-0101): trusting a service and stopping or restarting a shared service are each one ticked box. Trust is still bound to the exact definition you reviewed.

- **After a review decision, the agent is one Send away** (PF-0100). Recording a decision opens the chat with a ready message: «I approved the specification. Continue with the next step.», or, for requested changes, your note and «Revise it and bring it back for review». Nothing is sent until you press Send. Chat suggestions now follow the real stage (design, specification, plan, or moving on after an approval), and a finished stage reads «This stage is finished. Tell the agent to continue» instead of a raw command.
### Fixed
- In the wizard's stack step, choosing a card in another group left the earlier card highlighted (PF-0087).
- The status at the top of the agent chat stayed «working» after the agent's turn ended (PF-0095). It now follows the session, and a line in the chat says plainly whether the agent is working, waiting for your approval, or waiting for your reply. While it works, the line also says for how long and what its last step was, refreshed every 30 seconds (PF-0096).
- **Review and decide** refused a required review that YallaFlow had never formally requested («not requested, so there is nothing to decide»), although the work item was waiting on it and `yallaflow approve` accepts it (PF-0099). The console now decides it too, but only for the review the item is actually waiting on.
- **Messages from the console never reached Claude Code on a Claude Team account, without any error** (PF-0102). The cause is on Claude's side: Team and Enterprise organizations have channels off unless an Owner enables them, and Claude Code then drops the messages. YallaFlow now warns about a Team or Enterprise login in Setup → Agents and in the chat, and reports a message that Claude Code never started on (no hook within 60 seconds) instead of showing «working» forever.
- Running `test/new-project.test.js` directly with `node --test` wrote plans and console registrations into the developer's own `~/.config/yallaflow` (PF-0094). `npm test` already isolated the config (since 1.3.0); the file now isolates itself too.

## [1.4.1] - 2026-11-08 — Project Setup and Run

Set the project up once, then run it from one page. The agent works out how an existing project really runs, you review and trust each service once, then press **Start project**. Plus a visual tour, a README that shows the console, and an Arabic website.

### Added
- **A README intro that shows YallaFlow at work** (PF-0076): a logo, a problem-then-solution opening, an animated hero built from real screens, and clear Install and tour links. The npm, license and node badges now come from badgen.net, because shields' npm badges timed out through GitHub's image proxy.
- **A visual tour of the console in English and Arabic** (PF-0074): [`docs/tour.md`](docs/tour.md) and [`docs/tour.ar.md`](docs/tour.ar.md). Twelve real screens go from the New project wizard and a simple request (Create work → Done) to Setup and Run. They are captured from a disposable demo project by [`research/docs-tour/capture.mjs`](research/docs-tour/capture.mjs). The README now opens with the console, a visual Install, and a visual Upgrade.
- **The website in Arabic** (PF-0075): [engmohamedamer.github.io/yallaflow/ar/](https://engmohamedamer.github.io/yallaflow/ar/), right to left, with a language switch. Both pages show the console with real screens, what's new in 1.4.1, and Install and Upgrade steps.
- **Project setup on the console's Setup page** (PF-0069). Three sections:
  - **Stack:** a scan of repository evidence, never `.env`. **Rescan** says what changed since the last scan.
  - **Run:**
    - **Start project** starts every trusted service in dependency order, waiting for each to be ready. Untrusted services are listed with what to review, and a failure stops the sequence. **Stop project** stops only what YallaFlow started.
    - **Open** links each running service to `http://127.0.0.1:<port>`, plus an optional `open` path in the runtime profile.
  - **Agents:**
    - detection of Codex and Claude Code on this machine;
    - a per-project choice saved in `.yallaflow/local/agents.json` (git-ignored), applied whenever the console opens and never in `--read-only`;
    - Claude Code turned on or off for one project while the console runs;
    - a connection checklist with fixes.
- **First-time project setup.** Adding an existing project opens a short guide: scan the stack, choose services, choose agents. The scan and the finished steps are kept in `.yallaflow/local/setup.json` (git-ignored). It can be skipped and run again.
- **`yallaflow runtime start --all`.**
- **Analyze Project → Review and save → Trust → Start** (PF-0072). Setup works out how an existing project really runs, including a Docker stack defined in a parent folder, its database and its `*.localhost` domains.
  - **Analyze** is read-only:
    - it reads the repository, up to 3 parent folders inside home, and the vhost folders those stacks mount;
    - it observes `docker ps` and listening ports;
    - it never opens `.env` or keeps environment values;
    - its plan states what was scanned and what was not, with what could not be inspected marked unresolved.
  - **Ask the agent to complete the plan.** A request is prepared in the project chat; the agent can only propose (`yallaflow runtime plan propose --file`, validated).
  - **Save** writes untrusted definitions. **Trust** is a separate step that shows the effective configuration and the files it is bound to. **Start** runs trusted services only.
  - New commands: `yallaflow runtime analyze`, `runtime plan show|propose|save|discard`, `runtime review <id>`.
- **Shared infrastructure is protected** (PF-0072). Shared means databases, a stack defined outside the project, or mounts and vhosts serving other projects. It is judged from current evidence, never from the stored marker alone.
  - Stop project never stops it.
  - Stopping or restarting it needs `--confirm-shared` or a typed confirmation that lists who else may be affected.
- **A stack already running outside YallaFlow** is never started, attached to or stopped. A busy port is reported with its owner, and that service and its dependants are skipped.
- **Personal services may run from a folder outside the repository**, inside the home folder, in `.yallaflow/local/runtime.yaml` only. They also get `links` to `*.localhost` app addresses.

### Changed
- **Setup leads with running the project** (PF-0073).
  - Once services are saved, the page opens on the run control: one state, **Start project** / **Stop project**, Open links, and a compact row per service. Configuration folds away beneath.
  - Before that, it is a three-step guide, and **Ask the agent** comes first. The agent runs the analysis itself, and its proposal arrives preselected while the page waits for it. The quick scan is the fallback.
  - Opened sections stay open across the page's refresh. Save, trust and start remain your actions.
- **Runtime trust also covers the Dockerfiles of Compose build contexts, and fails closed** (PF-0072). A Compose file the reader cannot read with certainty blocks trust and start until it is resolved. Examples: anchors, merge keys, flow mappings, `include`/`extends`, or a build folder an `.env` could change. If the trusted configuration changes while a service starts, YallaFlow stops only the process it has just started; a shared service is left running and reported. Status says what changed (fields, or which files).
- **The Claude Code launch command starts with a first prompt** (`Run yallaflow brief…`). Claude Code's `SessionStart` hook carries no permission mode, so the console used to wait until you typed something. The mode is now reported at once.
- **The chat's agent picker** links to Setup → Agents when an agent is off or not ready for the project.

### Fixed
- **The Setup result message follows the current language** (PF-0077). Before, the message from Save, Start project and Stop project stayed in the language that was active when you pressed the button, so after switching between Arabic and English it was left untranslated.

## [1.4.0] - 2026-11-08 — Engineering workspace

Work lifecycle, console work management, Project Overview, a development runtime manager, a New Project Wizard, and a console agent chat that can continue stopped work with another agent. Agent Contract v11 (`yallaflow agent refresh`). Upgrade notes: [`docs/upgrading-to-v1.4.0.md`](docs/upgrading-to-v1.4.0.md).

### Added
- **Project chat on every console page** (PF-0067). The floating agent chat follows the page: a work item page is that item's chat; Overview, Flow, Work, Setup, Worktrees and Insights share one project chat that is not tied to a work item, with project-level suggestions. One session per checkout still holds, and each page says where the running session belongs.
- **Continue a stopped work item with another agent** (console, PF-0066). When an agent stops (usage limit with its retry time, error, crash, ended, Claude Code disconnected), the item's chat says why and offers to continue with another ready agent or from a terminal. The old session is ended first, nothing switches on its own, and the continue message is prepared, never sent for you. The item lists which agent sessions worked on it and how each stopped.
- **Hold and resume work** (`yallaflow work hold|resume`).
  - A temporary hold keeps the stage, checkpoints, requirements and evidence.
  - Resume returns the item to the same state, and does not activate it.
- **Close without delivery** (`yallaflow work close --outcome cancelled|superseded|duplicate`).
  - Closed work is never DONE, delivered, verified or completed, and project completion leaves it out.
  - Reopen closed work with `yallaflow reopen <id> --reason`.
- **Lifecycle status separate from the workflow stage.**
  - Data: the `meta.lifecycle` block and the `work/<id>/lifecycle.yaml` audit ledger.
  - Snapshot: Flow states `held` and `closed` and a `lifecycle` field, an additive extension of `yallaflow.snapshot/1`.
  - Commands: `status`, `brief`, `guide` and `work show` label the lifecycle; `doctor` checks it.
- **One central guard.** Held or closed work refuses every progress command, and names the command that lifts it.
- **Console work management.**
  - **Actions:** a work item's page and the board's **⋯** menu run YallaFlow's own commands (activate, advance, hold, resume, close, reopen, edit request, answer).
  - **Explanations:** blocked actions show Core's reason and the next step.
  - **Drag and drop:** dropping on the Flow only proposes a move, and Core decides.
- **Review-gate decisions in the console.**
  - **Explicit local-user decisions:** you type the gate name and a mandatory note after seeing the gate's material.
  - **Recorded with provenance `console, identity not verified`** by the unchanged `approve`/`feedback` commands. CLI decisions are recorded as before.
  - **Protected:** stale and duplicate submissions record nothing.
  - **Exposure:** the work read contract exposes gates and their provenance additively.
- **Work-history reconciliation** (`yallaflow history …`). Diverged branches that allocated the same work or memory IDs are reconciled without renumbering or rewriting.
  - **Preserved lineage.** The other side's colliding records are kept byte-identically under their original IDs in a read-only lineage with a hashed manifest. Knowledge enters the ledger only through the normal commands, with a verified mapping.
  - **Safety.** Dry-run, atomic and idempotent import, a hash-verified doctor check, and a guarded rollback. See [`docs/history.md`](docs/history.md).
- **New Project Wizard** (`yallaflow new …` and the console's **New project** page). See [`docs/new-project.md`](docs/new-project.md).
  - **Stacks.** Laravel, React/Vue with Vite, Next.js, NestJS or Empty, each an official generator pinned to an exact version, or a recommendation from your own agent.
  - **Plan first.** A plan with the exact commands is reviewed and confirmed by its hash before anything runs.
  - **Safe creation.** Staged generation is moved only into an absent destination; failures keep staging and the log.
  - **After creation.** Core `init` records the wizard provenance, so the project is Greenfield with its generated code not reviewed. A first work item is created for Claude Code or Codex.
- **New-project journey in the console** (first acceptance round, PF-0057/PF-0058):
  - A four-step stepper (idea, stack, environment, review & create) instead of a single form. The idea step keeps your description, requirements and attachments; the first work item gets a short title and your words, with nothing invented.
  - A folder chooser limited to your home folder (directories only), and **Add an existing project**.
  - **Create the project** is bound to the exact reviewed plan (full hash); typing a hash prefix is no longer needed in the console. A plan that installs dependencies asks for the project name.
  - Environment choice (Docker recorded as planned, local tools, later) with a tool check, and optional `git init` (no remote, no commit). `yallaflow new plan` gains `--description`, `--requirements`, `--environment`, `--git` and `--attachment`.
  - The finished project is added to the console (no duplicates; a safe retry if that fails) and its Overview opens with a setup checklist.
  - **Enable Codex for this session** in a normal console; the Agent panel explains when agents are off or not ready. **Add a service yourself** and **Add this service** on Setup; **Initialize Git** on the Overview and Worktrees.
  - The console starts with no saved project (except `--read-only`), so the first project can be created from the browser.
  - Unclassified work opens on its request; the Flow explains empty stations for new work.
- **Agent chat as a floating window** (PF-0059): a corner button with the session state; a chat icon on each board card; stage-aware suggestions that only fill the message box. A failed Codex turn (for example a usage limit) now ends the turn and is explained in plain words instead of a stuck "Working…".
- **Console requests and agent replies** (PF-0061, PF-0063, PF-0064):
  - **Edit a request before work starts.** While an item is still new (pending routing, or INTAKE with no checkpoint activity), its request can be edited from the console; files pasted or picked while editing are attached through `yallaflow intake add --before-start`, which re-checks the same rule under the workspace lock.
  - **Paste screenshots** into Create Work and Edit request, with previews, removal, and a retry that keeps only the files that failed.
  - **Formatted agent replies.** Headings, lists, tables, code and `http(s)` links in agent messages are rendered from escaped text; your own messages stay literal.
  - **Clearer cards and pages.** A compact Flow greeting, a clearer card hierarchy with the chat next to the card actions, and an Overview with formatted, expandable facts.
- **Claude Code as an experimental agent** (PF-0060): the chat's picker offers Codex and Claude Code (experimental). Claude Code joins a session you start yourself; it is off by default and turned on per console run only by an explicit choice (or `--experimental-claude`). The Claude connection files are now part of the package. Anthropic's written confirmation is still pending.
- **Development runtime manager** (`yallaflow runtime …` and the console's **Setup** tab). See [`docs/runtime.md`](docs/runtime.md).
  - **Profiles.** Reviewed services in `.yallaflow/runtime.yaml`, with personal overrides in the git-ignored `.yallaflow/local/runtime.yaml`. Suggestions come from Laravel, Node.js and Docker Compose evidence and never run.
  - **Trust.** Personal and git-ignored, bound to the effective command, folder, environment names, ports and checkout, and renewed after any change.
  - **Operations.** Start, Stop, Restart, Status and Logs. States are stopped, starting, running, failed and unknown/unmanaged, recomputed from the live process.
  - **Safety.** Argv only, a minimal environment plus named variables, refusal when a port is held by someone else, stop only by matching pid and start time (never by port or name), a per-service lock, and services that survive console restarts. The only network code is a `127.0.0.1` port probe.
- **Project Overview** (`yallaflow overview [--json]`, schema `yallaflow.overview/1`, and the console's **Overview** tab). It is read-only.
  - **Stack from repository evidence.** Frameworks, runtimes and package managers declared in manifests, plus lockfiles and Docker Compose/Dockerfile images and source-file languages. Each entry carries its file, a locator and a basis: `declared` (a file says so, not proof of use), `detected` (a file is present) or `inferred` (counted). `.env` files and compose `environment` values are never read. Modules are grouped by manifest folder, and multiple Node.js lockfiles are flagged.
  - **Understanding from project memory.** Purpose, architecture, stack, data and integration facts with their confidence and mechanical freshness, memory counts, and inventory coverage, including when the scan was truncated.
  - **Guided onboarding.** The project-understanding state (needed, discovery in progress, awaiting your review, established, or new-project intent) with the request to give your agent. Flow and Work show it until understanding is established. The console never starts, drafts or approves a baseline.

### Changed
- **Faster CLI start** (PF-0062): command modules load only when their command runs, and the test suite uses Node's compile cache.
- Runtime trust now includes package/composer script definitions, directly executed shell scripts and selected Compose files; application code remains outside the fingerprint.
- Insights counts New work and no longer counts closed work as open; it shows "No verification runs yet" instead of 0%, and explains empty charts.
- Empty projects no longer mention generated code (plan, completion message and the Greenfield understanding label); paths in displayed commands are shell-quoted.
- **Agent Contract v11:** agents hold, close, resume or reopen work only when the developer explicitly asks, and never progress held or closed work. Refresh with `yallaflow agent refresh`.
- **Compatibility.** The first hold or close in a project asks for confirmation (`--accept-minimum-version 1.4.0`). It then records that the project requires YallaFlow >= 1.4.0, atomically with the change.
  - **Older CLIs** (1.1.x–1.3.x, verified) still read such a project and refuse to change it.
  - **Untouched:** projects that never hold or close work.

### Fixed
- **Agent chat errors are shown.** A refused message or agent action used to disappear when the panel reloaded the session state, so a send could fail silently. The error now stays visible and the typed message is put back.
- **Claude Code (experimental) waits for its permission mode.** Until Claude Code reports its permission mode, the panel says so and offers no Send, instead of looking ready while messages are refused.

## [1.3.0] - 2026-11-07 — Agent Workspace

Opt-in. Uses only the developer's existing Codex (ChatGPT) subscription: no API keys, no API billing, no credential handling. Codex is the supported provider. A Claude Code connection is not included, pending Anthropic's confirmation. Guide: [`docs/agents.md`](docs/agents.md).

### Added
- **Agent Workspace** in the console (`yallaflow console --agents`).
  - **What it is.** One panel on the work item for chatting with a coding agent, following its activity, and answering its tool-permission requests, next to YallaFlow's own Flow.
  - **Capability-driven.** The panel offers a control only when the provider can perform it.
- **Codex managed sessions.** They run through the user-installed Codex ACP adapter on the user's own ChatGPT login and support:
  - start, streaming replies and follow-up messages;
  - Allow once / Allow for session / Deny;
  - automatic denial of unanswered requests;
  - Stop, End, and resume after console restarts or adapter crashes.
  - **Safeguards.** API-key environment variables are removed from the adapter, start is refused without a ChatGPT login, and full-access modes are never offered.
- **`yallaflow agents detect`** (read-only provider detection).
- **Session records** in `.yallaflow/local/agent-sessions/` (git-ignored). **Make it active** in the panel runs `yallaflow activate` explicitly; nothing auto-activates.
- **Safety guarantees.**
  - **Codex process cleanup.** Ending a session ends the adapter's process group, plus, on Linux, every process the adapter started. If anything survives, the panel and the terminal list it; a clean stop is never claimed.
  - **One agent console per checkout,** across console processes (`.yallaflow/local/agent-console.lock`).
  - **Allow for session** selects only Codex's session-scoped option, never a persistent rule. Deny is always one-time.
  - **Race-free local writes on Linux.** Writes under `.yallaflow/local/` resolve their folders through opened handles, so a swapped symbolic link cannot redirect them.

### Fixed
- The console's bell badge and warning chip now meet WCAG AA contrast in light and dark themes.
- Opening an existing or newly created work item loads its Agent Workspace immediately, without waiting for a workspace-change event.
- Streamed replies keep Stop, End and the message composer in place so incoming chunks do not interrupt interaction. Explicit activation waits for the refreshed work state before rendering the panel.

## [1.2.0] - 2026-11-06 — Flow Console, read contract & workspace lock

Backward compatible. The Agent Contract, bootstrap blocks, Skill Registry, Knowledge Policy, and all workspace schema versions are unchanged. No new runtime dependency. Guide: [`docs/console.md`](docs/console.md). Upgrade notes: [`docs/upgrading-to-v1.2.0.md`](docs/upgrading-to-v1.2.0.md).

### Added

- **`yallaflow console`**: a local, read-only web console.
  - **The flow.** New → Understand → Decide → Change → Verify → Remember → Done.
  - **Each work item.** Its next step from YallaFlow's own verdict, its station chain with what each station handed off, and a Delivery view (acceptance criteria with convergence and the verification runs cited as evidence).
  - **Attachments.** The request, plus previews of preserved originals.
  - **Attention.** A list of what waits for a person, with optional browser notifications, and a "since you were away" summary built from recorded entries.
  - **Worktrees.** Each Git worktree with its recorded state and changed files, and a warning when two change the same file. Worktrees are never presented as agent sessions.
  - **Insights.** From recorded data only.
  - **Display.** Arabic RTL and English, light and dark, reduced motion.
  - **One action: Create Work.** A requirement in your own words, an optional type and size (or "let my agent decide"), and optional files (up to 50 MB each, Core's text-extraction limit). The console runs Core's own `start`, `route` and `intake add`. It never makes the new item active, records "created from the console, identity not verified", and turns a retried request into the same item. It reports what YallaFlow could do with each file (text readable, text extracted, or original kept without text, with the reason). If a file fails, the created item is kept and the failure is reported. `--read-only` turns creation off.
  - **Everything else is read-only.** It never approves, answers, runs commands or starts an agent, and every other action place names the CLI command.
  - **Local and private.** Loopback only, with a per-run token, Host/Origin checks, ID-addressed data, a strict CSP, and sandboxed previews. Writes are `POST` on the two Create Work routes only, and need the console's own Origin, the exact content type, and size limits.
- **`yallaflow console add [DIR] | remove DIR | list`**: a user-level project list (mode 0600), never inside a repository. Saved projects that are gone are shown as unavailable.
- **`yallaflow snapshot [--json]`** and **`yallaflow work show <id> [--json]`**: the versioned read contract (schemas `yallaflow.snapshot/1`, `yallaflow.work/1` in `resources/schemas/`).
  - **Computed by Core.** The five Flow stations, the item state (`new`, `active`, `you`, `fail`, `paused`, `done`), and the completion %.
  - **Evidence-aware.** Verify finishes only with a fresh successful run and, where required, current convergence. A reopened checkpoint brings its station back. Nothing short of DONE reaches 100%.
  - **Errors.** A failure is one JSON document, `{"error":{"code","message"}}`, with exit code 1.
- **Workspace write lock** (`.yallaflow/local/lock`), so several agents can safely use one checkout.
  - **Who takes it.** Every writing command. `verify` takes it only to record a finished run, and `intake ticket --fetch` only after its network fetch. Read-only commands, dry runs and the console never take it.
  - **Waiting.** Up to 60 s (`YALLAFLOW_LOCK_TIMEOUT_MS`), then a clear "busy" error that changes nothing.
  - **Recovery.**
    - The lock is created atomically and is never empty.
    - It is stale when its holder is gone: dead, zombie, pid reused, rebooted, or taken before the last boot.
    - It is removed by atomic rename-claim, nonce-checked.
- **`yallaflow doctor --clear-lock`**, and `doctor` reports a held, stale or unreadable lock.
- **`yallaflow start --keep-active -- <request>`** creates a work item without making it active, whether or not another item is active (it is recorded as deferred). Routing or progress on a deferred item never moves the focus. Without the option `start` behaves as before.
- **`yallaflow activate <work-id>`**, the explicit way to switch the active work item.
- **`doctor` names probable work-ID collisions.** When records fail because two branches created the same plain work or source ID and a Git merge combined them, `doctor` lists the signals and the commits that added each side. It is read-only and never repairs anything.

### Changed

- **Atomic state files.** Structured state files are written atomically (unique temp file, then rename, keeping the file's permissions).
- **`verify`.** It prints the verified command's output before recording, and waits up to 5 minutes for the lock instead of discarding a finished run.
- **Single-user workspaces.** They still keep no `.yallaflow/local/` directory between commands. A lock left there by a crash is git-ignored and removed by the next command.
- **Help.** The help text lists the new commands.

### Fixed

- **One damaged work item no longer hides a project.** `snapshot --json` lists it under a new `invalid` array with Core's own message. It is never counted as open, done or proven work, and its records are left untouched. `work show` on it fails with `WORK_ITEM_INVALID`.
- **The console tells three failures apart:** the console is unreachable (offline), the link lacks its token, or YallaFlow reported a problem in the project's records.
- **Empty and finished projects.** A project with no work shows a welcome instead of an empty 0% board. When all recorded work is done, the console says exactly that, not "project 100%". The overall percentage now covers open recorded work only (`openCompletion`).
- **Idle work** is shown in a neutral style, never as waiting for you or blocked.
- `source show --content` (and the console) refuse an extracted-text path that leaves the source's own directory.
- Two YallaFlow commands writing at the same moment could lose a work item or allocate the same ID. A race test of 16 parallel starts collided in 20 of 20 rounds on 1.1.0, and in 0 of 20 with the lock.

## [1.1.0] - 2026-10-19 — Connected Requirements & Optional AI Quality Delivery

Three optional, independent capabilities. Projects that do not use them see no change: no new configuration, files, dependencies, background services, or network access. Guide: [`docs/connected-requirements-and-quality.md`](docs/connected-requirements-and-quality.md).

### Added

- **Connected Requirements** — `yallaflow intake ticket` imports a GitHub Issue, Jira issue, or Azure DevOps work item into the existing lifecycle, as a new pending intake or attached to existing work (`--work`).
  - **Offline by default.** It reads the raw payload the agent obtained with its own integration: `gh issue view --json`, the REST issue, a Jira REST/MCP result, or an Azure DevOps work item. A provider-neutral normalized ticket is also accepted.
  - **The ticket becomes an ordinary immutable source.** The original payload is preserved. A rendered Markdown view starts with an untrusted-content banner and carries locators (`[description]`, `[ac:N]`, `[comment:<id>]`). Acceptance criteria come from a dedicated field or an "Acceptance Criteria" section (heading, bold label, or plain `Acceptance Criteria:` line; bullets, `1.`/`1)`/`1-` items, or prose), bot comments are excluded, and each attachment becomes its own source (`--attachment`).
  - **Re-imports and DONE work.** A re-import creates a new source that names the previous one. DONE work needs `--reason`, and impact is raised when intent is already fixed, exactly as with `intake add`.
  - **Traceability.** Requirements cite tickets through the existing `{"type":"source","source":"SRC-####","locator":"ac:2"}` provenance.
  - **Optional `--fetch [--attachments]`.** References are `github:owner/repo#N`, `jira:KEY-N`, `ado:org/project#N`, or the ticket URL. Requests are read-only `GET` with a timeout and a size cap. Credentials come only from environment variables (`GITHUB_TOKEN`/`GH_TOKEN`, `JIRA_EMAIL`+`JIRA_API_TOKEN` or `JIRA_PAT`, `AZURE_DEVOPS_EXT_PAT`); credentials go only over https to the hosted tracker (`api.github.com`, `*.atlassian.net`, `dev.azure.com`, `*.visualstudio.com`) or to a host you configured explicitly in `requirements.providers` (the only way to use GitHub Enterprise, Jira Data Center, Azure DevOps Server, or http) — a ticket URL alone never decides where a token goes. They never follow a cross-origin redirect, and are never stored or printed. This is YallaFlow's only network access, loaded lazily by this one command.
  - **Optional config.** `requirements.providers.<github|jira|azure-devops>` holds base URLs for GitHub Enterprise, Jira sites, and Azure DevOps Server. Credential keys there are rejected.
- **Optional AI QC** — `yallaflow qc plan|record|status`, on request only, for routed work at any stage (DONE included) without rerouting or reopening it.
  - **Plans.** Scenarios trace to active acceptance criteria, and uncovered criteria are reported. Exploratory charters are supported.
  - **Results.** The agent drives Playwright (`playwright-cli` preferred, Playwright MCP supported) or runs existing Playwright tests through `yallaflow verify` (`origin: yallaflow-verified`).
  - **Honesty rules.** `passed` needs executed steps plus an artifact or a passed verification run; `failed` needs the actual behavior and reproducible steps; `blocked`/`not-run` need a reason. A violating record is rejected with nothing written.
  - **Policies.** Advisory (default) reports failures and never blocks. Strict is opt-in through the plan or `quality.qc.policy`; it grants *quality approval* only when every required scenario last passed against its current definition, and that is reported separately. A project-wide `strict` is a floor that a plan cannot weaken (the stricter of plan and current config governs). DONE semantics are unchanged.
  - **Separation from verification.** QC records live in `work/<id>/quality/qc.json`, separate from the `V-###` verification ledger. Convergence may cite `qc:QC-001#S-01`: only a passed scenario supports `satisfied`, and a later failure makes the finding stale.
- **Optional Smart Demo & recording** — `yallaflow demo propose|approve|record|status`, on request only and independent of QC.
  - **Proposals.** Scenarios are prioritized and criteria-linked, each with an audience (business or developer), a rationale, its steps, and whether to record it, plus the items deliberately left out.
  - **Approval before recording.** The developer's explicit approval is recorded in their words and bound to that exact proposal (`--only` approves a subset). Recording against an unapproved or changed proposal is refused.
  - **Several videos per scope.** One video per feature or audience is normal. Demo status and reports track which approved scenarios have been shown across all recordings, so nothing shown in another video is reported as missing.
  - **Video is optional** (Playwright `video-start` / `video-chapter` / `video-stop`). Every run carries a fixed "not test evidence" disclaimer, and `demo:` citations are refused as acceptance evidence.
- **Local artifacts and reports.**
  - Videos, screenshots, and traces are copied into `work/<id>/quality/media/`, in a new folder per record (never reused, so evidence recorded on another branch is never overwritten), with SHA-256 and size. Identical files within a record are stored once. `doctor` and `qc`/`demo status` warn when stored media no longer matches its hash.
  - In Shared Projects, QC and demo record IDs are branch-safe (`QC-<tag>-0001`). IDs duplicated by a merge are warned about, and citing them is refused.
  - A YallaFlow-written `quality/.gitignore` keeps all generated artifacts out of Git: media and `report.md`/`report.html`. Only `qc.json`/`demo.json` are committed. `quality.media.commit: true` opts in to committing media (the YallaFlow-managed rule follows the setting; a file without YallaFlow's header is left alone). Files already tracked are never untracked automatically; `doctor` names them with the one-time `git rm -r --cached` command. A clone without the local media is told so by `qc status`/`demo status`.
  - `quality/report.md` and a standalone `quality/report.html` (static, inline CSS, no scripts, no external requests) are regenerated after every write. Links are relative and resolve locally, and missing or changed media is flagged.
  - A non-local target needs `--allow-remote`, credentials embedded in target URLs are refused, and text records are redacted.
- **On-demand skills** — Skill Registry v9 adds `invocation: 'on-demand'` and the skills `requirement-import`, `ai-qc`, and `smart-demo`. They are never part of a workflow policy: every required chain is identical to v8. `yallaflow skill <id> --work <id>` serves them for any routed work item. QC and demo records stamp the exact skill version and hash they followed.
- **Plain requests work.** "Test this", "check the booking flow in the browser", "record a video for the client": the agent maps them to QC or Smart Demo itself, and never starts either because work was finished or a QC run passed. The skills explain native browser dialogs (confirm/alert/prompt) with Playwright CLI.
- `finish` adds quality lines (QC outcome, quality approval, demo summary, report path) only for work that used QC or a demo. They never change readiness.

### Changed

- **Agent Contract v10.** Covers importing tickets as sources, treating ticket and attachment text as untrusted data, using QC and demos only on explicit request, never claiming an unexecuted pass, and recording a demo only after the developer approves its scope. Existing projects upgrade with `yallaflow agent refresh`, which also updates an unedited v10 block written by a pre-release 1.1.0 build. The bootstrap block stays v3.
- **The CLI no longer crashes when its output is piped into a reader that closes early** (`| head`, `| grep -q`). It used to exit with an unhandled EPIPE.
- **`verify` captures up to 64 MiB of output** (was Node's 1 MiB default, which killed verbose suites and recorded them as failed).
- **`doctor` validates** the optional `requirements` and `quality` config blocks and the QC/demo ledgers.

### Compatibility

- MINOR release. No workspace or file schema changed (`source.json` stays v2, `config.yaml` v1/v2). New ledgers start at schema v1. There are still four runtime dependencies, and Playwright is never a YallaFlow dependency. Knowledge Policy v1 and the Shared Project minimum (`0.3.10-internal.1`) are unchanged.
- A 1.0.x CLI keeps reading a workspace that used every new capability; this is tested against the real v1.0.1. A workspace that used none of them keeps the 1.0.x shape. See [`docs/upgrading-to-v1.1.0.md`](docs/upgrading-to-v1.1.0.md).

## [1.0.1] - 2026-10-15 — Route engineering work before the first edit

### Fixed

- **Work-routing bypass.** In 1.0.0 an agent could load project memory, edit application code without a work item, and then offer YallaFlow tracking as optional. The only edit rule was "do not modify code while guidance says it is not authorized", and that rule says nothing when no work item exists. **Agent Contract v9** now requires a routed work item, at a stage whose guidance authorizes modification, before the first intentional edit to source, tests, migrations, configuration, or any other engineering artifact. The developer never has to ask for this.
  - An active work item that covers the request is reused, never duplicated.
  - Small changes route as bounded work: in the default adaptive mode, no specification or plan review and no lengthy specification. Review gates that a project's interaction mode enables still apply, and the agent never approves them itself.
  - Operational help (dev server, logs, `git status`) still needs no work item.
  - The agent never asks whether to track a change, and never offers tracking after the fact.
  - Edits already made without a work item are recovered: kept, disclosed, routed, and recorded as a ruling. They are verified fresh and never backdated.
- **Bootstrap block v3** in `CLAUDE.md`/`AGENTS.md` carries the same precondition as a numbered step.
- `yallaflow brief`, when no work is active, says to route an engineering change before its first edit.

### Compatibility

- Existing projects upgrade explicitly with `yallaflow agent refresh`, which rewrites only the YallaFlow-managed blocks. Nothing is rewritten on read, and work items and project memory are untouched. A 1.0.0 CLI reports a v9 contract as newer and never downgrades it. See [`docs/upgrading-to-v1.0.1.md`](docs/upgrading-to-v1.0.1.md), which also covers recovery of untracked changes.
- Skill Registry v8, Knowledge Policy v1, and all workspace/schema versions are unchanged. The Shared Project minimum stays `0.3.10-internal.1`.
- The contract is guidance, not a technical lock: YallaFlow cannot stop a direct file write by itself. Git drift detection and optional provider hooks are possible follow-ups.

## [1.0.0] - 2026-10-13 — First public release

Give AI your project, not just your prompt.

YallaFlow is an AI-agnostic engineering governance layer for coding agents: durable project memory, adaptive workflows, and evidence-backed delivery. You describe the intent; YallaFlow supplies the project.

```bash
npm install -g yallaflow
cd your-project
yallaflow init
```

Then open Claude Code or Codex and describe what you want.

### What you get

- **One-command onboarding.** `yallaflow init` sets up `.yallaflow/` and connects Claude Code and Codex by adding a small pointer to `CLAUDE.md` and `AGENTS.md`, keeping anything already there.
- **Automatic agent bootstrapping.** Every session orients itself from project state. Nobody has to say "use YallaFlow", choose a workflow, or carry the project in the prompt.
- **Brownfield project understanding.** On an existing repository, the first meaningful request triggers one deep, evidence-backed understanding of the project — focused by that request — which the developer reviews. Reply "Approve" and the original request continues. No engineering work starts on a project YallaFlow does not yet understand.
- **Greenfield support.** A new project is never scanned; understanding grows from the product intent, supplied requirements, and approved decisions.
- **Durable, evidence-backed project memory.** Facts carry status, provenance, evidence, and freshness. Memory evolves by reconfirming, superseding, or disputing facts — history is never rewritten.
- **Purpose-aware discovery.** "We will redesign the UI without changing business behavior" focuses discovery where that goal needs it; the purpose stays work intent, never a project fact.
- **Freshness and precise revalidation.** Evidence is content-hashed; stale or disputed knowledge is revalidated where it changed instead of rescanning the repository. Understand once, revalidate precisely.
- **An adaptive work lifecycle.** Features, bugs, investigations, changes, refactors, and releases each get a workflow proportional to their type and scope, with pinned, immutable skill instructions.
- **Verification and delivery convergence.** "Done" requires fresh verification evidence; feature work is also checked against its approved requirements and acceptance criteria.
- **Evidence-backed DONE.** `yallaflow finish` checks lifecycle, knowledge review, and integrity before the agent says the work is ready.
- **Source and SRS intake.** Text, Office/OpenDocument, PDF, and image inputs are preserved as immutable, traceable sources with safe text extraction (no macros, scripts, or external fetches).
- **Agent and session continuity.** Close the chat, switch agents; the engineering state lives with the project (`brief`, `resume`, `handoff`).
- **Shared Projects through Git.** A team shares one reviewed project understanding through ordinary commits, with branch-safe work and source IDs, branch-local knowledge deltas, one canonical integration point, and a read-only CI gate (`yallaflow shared check`). Developers work with Git; agents work with YallaFlow.
- **Conversational human approvals.** Review gates such as the project baseline are approved in the agent conversation and recorded with the developer's own words; the agent never approves on its own.
- **Secret redaction.** Recognizable secret values are redacted before anything is persisted to YallaFlow state; your own files and preserved originals are never modified.
- **Local-first, no YallaFlow cloud.** No server, no account, no telemetry, no LLM calls. YallaFlow never commits, pushes, or merges for you.

### Why 1.0 now

The product has been exercised through real Brownfield projects, fresh-user onboarding, self-dogfooding (YallaFlow's own development, including this release, is governed by YallaFlow), multiple coding agents, and multi-developer pilot use. Its CLI surface, durable workspace format, and Behavior Contract model are now stable enough to promise standard Semantic Versioning compatibility.

### Compatibility

- 1.0.0 is the `0.3.10-internal.4` runtime, unchanged: Agent Contract v8, bootstrap block v2, Skill Registry v8, Knowledge Policy v1, and all workspace/schema versions are the same. Upgrading from `0.3.10-internal.4` needs no action; earlier prerelease workspaces are read as-is — see [`docs/upgrading-to-v1.0.md`](docs/upgrading-to-v1.0.md).
- Shared Projects that require `>= 0.3.10-internal.1` accept 1.0.0.
- Requires Node.js >= 20.16.0. Windows is not verified yet. Known dependency advisory: one moderate, mitigated `file-type` advisory via `officeparser` (see [`docs/security.md`](docs/security.md#dependencies)).

### Release changes

- `package.json`: removed `"private": true`; added license, repository, homepage, bugs, keywords, and `publishConfig.access: public`. Package version `1.0.0`.
- npm publishing through GitHub Actions with npm Trusted Publishing and provenance (`.github/workflows/release.yml`); no long-lived npm token. Each release is validated (tag = version, on `main`), tested on Node 20, 22, and 24, smoke-tested from the packed tarball, and published at most once. `1.0.0` itself is published manually by the package owner, because npm configures trusted publishers in an existing package's settings (see `docs/releasing.md`).
- Documentation: npm as the primary install, the 1.0 compatibility promise (`docs/releasing.md`), `docs/upgrading-to-v1.0.md`, and updated installation, security, limitations, roadmap, CLI, and Shared Project CI examples.

## [0.3.10-internal.4] - 2026-10-12 — Pilot hardening

**Internal prerelease. Not published to npm.** Focused hardening from a real Brownfield pilot, on top of the immutable `0.3.10-internal.3`. Developed as a YallaFlow-governed work item in YallaFlow's own repository, which now has an approved self-baseline.

- **Pre-baseline engineering gate.** In a Brownfield project without approved understanding (including while a draft awaits approval), normal engineering work is refused before anything is written.
  - `start "<request>"`, `feature`/`bug`/`investigate`/`change`/`refactor`/`release`, `intake <file>`, and `route` fail with `PROJECT_UNDERSTANDING_REQUIRED` (exit 1), create no work item or source, and name `yallaflow baseline start --objective "<the request>"` (or the current baseline step) as the next valid action.
  - A read-only question is engineering work too: understand deeply once, revalidate precisely afterwards.
  - Read-only orientation, the baseline lifecycle, `intake add` to the baseline, and source reads stay available. Greenfield and approved Brownfield projects are unchanged.
  - Work created before the gate by an earlier release keeps the internal.3 write gate and cannot be routed until the baseline is approved.
- **The original request survives the baseline.** It becomes the baseline objective. After approval, `baseline approve` and `brief` name it as the next work (`yallaflow start "<request>"`) until a later work item exists, so the agent continues it without asking again and without a second repository-wide discovery.
- **Durable secret redaction.**
  - One sanitizer (`src/security/redact.js`) runs at YallaFlow's persistence boundary: structured state, the context ledger and its projection, work records, ADRs, verification logs and command lines, and extracted source text.
  - It covers secret-named assignments, Authorization/Bearer/Basic values, cookies, private keys, URL credentials, and well-known token formats. `DB_PASSWORD=real-secret` is stored as `DB_PASSWORD=<redacted>`; `.env` stays valid evidence.
  - It is conservative and idempotent. Developer files and preserved source originals are never modified; `intake` warns when a captured original appears to contain secrets.
- **PROJECT.md is a real projection.** Once project memory holds a current fact, the untouched init starter prompts are retired; human-written sections stay and nothing is invented. `doctor` warns when an earlier approval left them; `yallaflow context render` repairs it.
- **Baseline coverage transparency.** `baseline draft` accepts an optional `coverage: { "inspected": [...], "sampled": [...] }` (an additive `baseline.yaml` field). `baseline draft`/`status`/`show` print inspected, sampled, not inspected, unavailable, and unresolved coverage plus the repository paths the evidence cites against the inventory, and never claim completeness.
- **Working-tree evidence provenance.** In a Git work tree, newly normalized repository evidence records `workingTree: head | modified | untracked` (an additive evidence field). Content hashes still decide freshness and work without Git, and the projection output is unchanged.
- **Agent Contract v8** covers:
  - the pre-baseline refusal and the original request as the baseline objective, continued automatically after approval;
  - transient operational assistance (Docker, dev server, logs, `git status`, processes) versus project-semantic engineering work;
  - declared coverage, and never copying secret values into YallaFlow state.
- **Skill Registry v8** ships `repository-baseline` instruction **v4**. v3 is archived byte-for-byte, so work pinned to v7 keeps v3.
- **Docs.**
  - The README and the practical guide explain the Brownfield first request (fix or question), approval, and continuation, plus the operational-help exception.
  - The CLI, security, limitations, upgrade, installation, and releasing docs are updated.
- Package `0.3.10-internal.4`. No persisted schema version changes: config, context ledger, knowledge, baseline, purpose, and source schemas are unchanged. Bootstrap block v2 is unchanged. The frozen internal.3 CLI reads an internal.4 workspace.

## [0.3.10-internal.3] - 2026-10-12 — One setup command

**Internal prerelease. Not published to npm.** A runtime onboarding fix on top of the immutable `0.3.10-internal.2`.

- **`yallaflow init` installs the agent bootstrap for both first-party agents** (`CLAUDE.md` for Claude, `AGENTS.md` for Codex), so `init` is the only setup command.
  - It reuses the `agent setup` installer: existing content is kept byte-for-byte and only the managed block is added or updated; a symlinked shared file gets one block.
  - A hand-edited, newer, or malformed block makes `init` refuse before writing anything.
  - A failure after the workspace was created rolls back `.yallaflow/` and every agent file it touched.
  - `yallaflow agent setup claude|codex` remains, for recovery and manual control.
- **Conversational baseline approval.** The agent presents the project understanding; the developer replies (e.g. "Approve"); the agent records that explicit approval with `baseline approve --note "<their words>"`. It never approves on its own judgment or infers approval. This ships as Agent Contract **v7** and `repository-baseline` instruction **v3** under Skill Registry **v7**; work pinned to v6 keeps instruction v2 (archived byte-for-byte).
- `init` output points to the agent ("open Claude Code or Codex and describe the work"); baseline next-step text describes the conversational approval.
- **Docs.**
  - The README and `docs/using-yallaflow.md` lead with install → `yallaflow init` → describe the work, task-first ("Fix invoice totals."), with the purpose-specific understanding request as an optional deeper step.
  - Commands are separated into developer / maintainer / manual-advanced, and the maintainer and developer team roles are shown explicitly.
  - Raw baseline commands remain only in the CLI, workflows, and guide references.
- Package `0.3.10-internal.3`. Config, context, knowledge, and source schemas are unchanged. Bootstrap block v2 is unchanged.

## [0.3.10-internal.2] - 2026-10-12 — Shared Project Intelligence (corrective re-release)

**Internal prerelease. Not published to npm.** The published `v0.3.10-internal.1` tag is immutable. This corrective release reconciles it with two documentation commits that landed on `main` after v0.3.9 ("docs: simplify first-use experience", "docs: clarify AI coding session in first-use flow"). The runtime behavior is identical to `0.3.10-internal.1` below; only the package version changes.

- The README keeps the rewritten first-use structure and adds the v0.3.10 messaging:
  - the setup line removes the need to say "Use YallaFlow";
  - real work on an existing project triggers the baseline automatically, and code changes wait for its approval;
  - the purpose-aware "Understand this project" example;
  - a "Working as a team" section and `yallaflow finish`;
  - links to Shared Projects and the upgrade guide.
- `docs/using-yallaflow.md` (new on `main`) is kept and updated for v0.3.10: install tag, automatic orientation, the Brownfield gate and discovery lens, the finish protocol, a team section, and commands.
- The install commands point at `v0.3.10-internal.2`. A Shared Project still requires `>= 0.3.10-internal.1` (unchanged).

## [0.3.10-internal.1] - 2026-10-12 — Shared Project Intelligence

**Internal prerelease. Not published to npm.**

> **Understand once. Share automatically. Revalidate precisely.** Developers work with Git; agents work with YallaFlow.

Two connected goals: understand an existing project deeply once, and let a whole engineering team reuse and evolve that understanding through ordinary Git work, without learning YallaFlow internals. Before this release, the sequential ID model was single-writer: two developers branching from the same base both allocated `PF-0043`, `SRC-0012`, and `CTX-0058`, and both rewrote the one ledger file.

#### Added — First-use project bootstrap
- `PROJECT_UNDERSTANDING_REQUIRED` is derived mechanically (`src/baseline/understanding.js`). `brief`, `start`, `route`, `guide`, and the direct work commands report it for a Brownfield project without approved understanding, so the agent runs the baseline first and then continues the request.
- **First-use Brownfield write gate.** While a project recorded as Brownfield has no approved understanding:
  - no work item can enter or continue an application-writing stage (`advance`), and `reopen --to implementation` is refused;
  - `guide`, `handoff`, `resume`, and `status` report write access NOT AUTHORIZED, and the NEXT VALID ACTION is the next baseline step (start → discovery → draft → human approval).
  - It reuses the existing baseline lifecycle; diagnosis and read-only work proceed, and Greenfield is never gated.
- An approved baseline unlocks normal work; fresh developers read approved memory and never re-baseline. Greenfield is never scanned.

#### Added — Purpose-aware discovery
- `baseline start --objective TEXT [--preserve TEXT]... [--focus TEXT]...` and `purpose set|show` record a discovery lens and preservation intent in `work/<id>/purpose.yaml`. These are work intent and never project truth; baseline approval never promotes them.
- There are three discovery modes: `bootstrap`, `intent`, and `freshness`.
- `CORE_COVERAGE` defines the canonical core of a first baseline. The `repository-baseline` and `context-discovery` skill texts teach the core, the lens, and the modes; no CLI keyword matching is involved.

#### Added — Shared Project Mode
- `yallaflow shared enable [--integration-branch B] [--dry-run]` is an explicit, one-time maintainer step.
  - It inspects Git tracking, project understanding, memory health and schema, adapters, and source sizes. It refuses an unhealthy, non-Git, or gitignored workspace.
  - The integration branch comes from `origin/HEAD` or `init.defaultBranch`, or must be named. It is never assumed to be `main` and no remote is contacted.
  - It writes config schema v2, `yallaflow.minimumVersion`, and `.yallaflow/.gitignore` (`local/`), and moves the active-work pointer to `.yallaflow/local/`. It never commits or pushes.
- No join command. Personal runtime state (`local/identity.yaml`, `local/state/current.yaml`) is gitignored; project truth is shared.
- **Branch-safe IDs** (`src/core/ids.js`):
  - `PF-<clone tag>-####` and `SRC-<clone tag>-####`. The per-checkout sequence is remembered in `local/identity.yaml`, so a branch switch or stash never reuses a number, and a copied checkout gets a new tag.
  - CTX IDs are allocated only at canonical integration.
  - Every hardcoded `PF-`/`SRC-` pattern (41 sites) now uses one definition. Legacy IDs stay readable forever.
- **Memory base** (`work/<id>/memory.yaml`): a deterministic content fingerprint of the ledger plus per-fact fingerprints, the Git actor, the clone tag, and the branch. It works without Git.
- **Work-local memory delta**:
  - On a feature branch, `knowledge promote` stages a reviewed context candidate (`staged`, a completed disposition: DONE does not wait).
  - Relations carry `factFingerprint` captured at proposal; staging refuses a fact that changed since.
  - ADRs stay direct (work-scoped paths).
- **Canonical integration**: `yallaflow shared integrate [--dry-run]` runs on the integration branch only.
  - One atomic ledger write, deterministic (same merge → identical files), and idempotent (an interrupted run finishes its bookkeeping without re-applying).
  - Exact duplicates become extra origins.
  - A changed referenced fact (`changed-since-base`) or competing supersede/dispute claims (`competing-update`) block; they are never guessed.
  - Provenance runs fact → work and candidate → actor, memory base, and integration record.
- The single-writer guard in `mutateContextLedger` refuses every canonical write (baseline approval, reconciliation apply, adoption) off the integration branch in a Shared Project.
- `yallaflow shared status [--verbose]`: a concise, read-only, checkout-scoped summary.
- `yallaflow shared check`: a provider-neutral, read-only CI gate. It makes no network or LLM calls and exits 1 with actionable output. GitHub Actions, Azure Pipelines, and GitLab examples are in `docs/shared-projects.md`.

#### Added — Finish protocol and developer language
- `yallaflow finish [work-id] [--verbose]` is a read-only completion check: lifecycle, integrity, compatibility, and shared-memory drift. It prints "Implemented and verified. … Ready to push." with no internal IDs; the agent steps and the `--verbose` audit stay available.
- `handoff` and `resume` show the memory base and staged or integrated knowledge; `knowledge promote` reports staging.

#### Added — Version consistency
- A Shared Project records `yallaflow.minimumVersion`. Every state-changing command stops before mutation on an incompatible CLI; `brief`, `doctor`, `upgrade status`, and `shared check` report `Installed … · Project requires …`. There is no self-update.

#### Added — Doctor / integrity
- Shared Project failures:
  - incompatible version, and config schema and shape;
  - sequential IDs created after sharing;
  - local state committed, or shared paths gitignored;
  - shared state stored under `local/`;
  - malformed memory records or actor metadata, and impossible memory bases;
  - staged deltas referencing missing CTX facts, and staged candidates without delta records;
  - canonical memory written without an integration record.
- Warnings: pending deltas needing reconciliation, incomplete integration bookkeeping, identical sources captured in parallel, sources above the size threshold, and a still-tracked `state/current.yaml`.

#### Changed
- Agent Contract **v6** and provider bootstrap block **v2**: automatic orientation, understanding first, purpose-aware discovery, the Shared Project sequence, the finish protocol, and developer language. The state ownership list includes `memory.yaml`, `purpose.yaml`, and `local/`.
- `brief` adds `Project understanding:` and, in a Shared Project, one shared line (integration branch, current branch, memory fingerprint, pending integrations, versions). The primary concern covers an incompatible version, blocked deltas, and integration-branch work.
- Generated `context/*.md` and `work.md` templates end with a single newline (the v0.3.9 `git diff --check` known issue).
- README, architecture, CLI, workflows, project-memory, installation, security, limitations, and roadmap docs; new `docs/shared-projects.md` and `docs/upgrading-to-v0.3.10.md`.

#### Versions
- Package `0.3.10-internal.1`; Agent Contract v6; bootstrap block v2.
- Config schema v2 only for Shared Projects (v1 unchanged).
- **Knowledge ledger schema v2.** It is written only when a ledger holds Shared Project shapes (`staged`, `stagedAt`, `relation.factFingerprint`). The frozen v0.3.9 reader rejects those fields, so v2 makes it refuse ("must use version 1") instead of misreading; every other ledger stays v1 and byte-readable by v0.3.9.
- **Skill Registry v6 with immutable instructions.**
  - The audit found that pins never covered instruction bytes: `yallaflow skill` served the installed text, and v0.3.9 had already refined `repository-baseline` in place under v5.
  - Every released instruction version now has fixed bytes and a SHA-256 (`src/skills/instructions.js`). Registry v1–v5 pin instruction v1 (the v0.3.9 bytes, archived); v6 pins `repository-baseline` and `context-discovery` v2.
  - `yallaflow skill <id> [--work <work-id>]` (default: the active work's pin) serves the exact pinned version. Editing a released version fails `doctor`.
- Context ledger and source schemas are unchanged.
- Checkout tags are 10 Crockford-base32 characters (50 bits, `crypto.randomBytes`).

#### Deliberately not in scope
Hosted/cloud YallaFlow, accounts, RBAC, invitations, real-time locks, a daemon, automatic commit/push/pull/rebase/merge, tracker integration, sprints, task assignment, dashboards, LLM calls or embeddings in the CLI, semantic auto-resolution, and the v0.4 execution engine.

## [0.3.9-internal.1] - 2026-09-29 — Frictionless Project Onboarding & Context UX

**Internal prerelease. Not published to npm.** Three problems drove this release:

- **APD was classified Greenfield.** On an APD-shaped repository (no root manifest and no Git; two nested Angular portals on Angular 16 and 8; Spring Boot backend modules; container files; design PDFs), v0.3.8's `init` recorded `greenfield`, so no baseline was ever proposed.
- **A bare `.git` meant Brownfield.** An empty `git init` directory was classified Brownfield.
- **The brief led with bookkeeping.** A fresh session's `brief` described YallaFlow's own state before it described the project.

> **Give the agent the project first.** YallaFlow inventories deterministically; the Agent interprets; a human approves the baseline.

#### Added — Bounded repository inventory (`src/inventory/`)
- `inventoryRepository(root)` is an in-memory, deterministic walk:
  - Breadth-first over code-point-sorted entries. It never follows symlinks and skips `IGNORED_DIRECTORIES` (VCS, `.yallaflow`, dependency installs, build output, caches, IDE state).
  - Bounded by `INVENTORY_MAX_DEPTH` (16; a pre-freeze refinement over the originally reviewed 6, for deep Java/package trees) and `INVENTORY_MAX_ENTRIES` (50,000). Truncation is reported.
  - Records recognized manifests at any depth, recognized source files counted by extension, documentation candidates, container/CI files, and Git presence.
  - Reads only manifest and container/CI bytes (size-capped) and is never persisted.
- Documentation candidates use intake's package-owned formats: new `DOCUMENT_FORMAT_EXTENSIONS` / `TEXT_DOCUMENT_EXTENSIONS` in `src/intake/constants.js`, derived from `EXTENSION_FORMATS`. Each candidate is labelled with its intake handling; `.odg` and `.epub` are marked *preserve-only, no text extraction*.
- Deterministic framework/version hints from manifest text:
  - `@angular/core`, `react`, `vue`, `next`, `@nestjs/core`, `vite` (package.json).
  - `laravel/framework`, `yiisoft/yii2` (composer.json).
  - Spring Boot: the Maven `spring-boot-starter-parent`, a `spring-boot-dependencies` BOM (with a same-file `${property}` resolved), a bare `org.springframework.boot` reference, or the Gradle plugin.
  - A major version is shown only when the declared version is a literal. No semantic labels. Malformed manifests are reported, never thrown.

#### Added — `yallaflow inspect`
- Read-only, text-only, and works with or without a workspace; writes nothing.
- Prints:
  - the classification with its reasons;
  - Git presence;
  - workspace state, including a recorded kind that differs from the inventory's;
  - scan bounds and truncation;
  - manifests with hints;
  - source-file counts;
  - bounded documentation candidates;
  - container/CI configuration;
  - one next action (`init`, `baseline start`, the next baseline step, or `brief`).

#### Changed — Brownfield classification (intentional correction)
- `init` and `detectProjectKind` classify from the inventory. Brownfield means one of:
  - a recognized manifest **and** at least one recognized source file;
  - at least `BROWNFIELD_SOURCE_FILE_THRESHOLD` (10) recognized source files;
  - meaningful container/CI configuration, i.e. at least one non-whitespace line that is not a full-line `#` or `//` comment, in `Dockerfile*`, compose files, `.gitlab-ci.yml`, `azure-pipelines.yml`, `bitbucket-pipelines.yml`, `Jenkinsfile`, `.circleci/config.yml`, or `.github/workflows/*.yml|yaml`.
- Otherwise the project is Greenfield. A bare `.git` and an `npm init`-only `package.json` are Greenfield now. The wider manifest list (`requirements.txt`, Gradle, .NET, Flutter, Ruby, …) is discoverable, but on its own never classifies. `--type` still overrides.
- `init` prints the classification reason. A new Brownfield `init` writes nested manifest hints into `tech-stack.md` under an *init-time deterministic bootstrap snapshot — NOT approved project memory* label. Root-level stack lines are unchanged, and existing workspaces are never rewritten.

#### Changed — Frictionless Brownfield onboarding (no new workflow)
- `init`, `inspect`, and `brief` point a Brownfield workspace without project memory to `yallaflow baseline start`.
- `brief`, `inspect`, and `baseline status` share one read-only `baselineNextStep`: discovery checkpoint → draft → changes requested → awaiting human review. Nothing approves a baseline automatically.
- `baseline start` and `baseline draft` name the inventory, source registration (`intake add` + `source show --content`), and human approval.

#### Changed — Project-first brief
- `brief` reads Project → Work → YallaFlow and is capped at 45 lines (`BRIEF_MAX_LINES`).
- Current-fact text is shown in fixed area order with fixed caps:

  | Area | Facts shown |
  |---|---|
  | Project | 3 |
  | Tech Stack | 3 |
  | Architecture | 3 |
  | Database | 2 |
  | Integrations | 2 |
  | Environments | 2 |
  | Conventions | count + 1 sample |
  | Business Rules | count + 1 sample |

  Facts appear in fact-ID order. Summaries are whitespace-normalized and truncated with an ellipsis only beyond about 160 Unicode code points.
- **NEEDS CARE** (up to 5, via the shared `needsCare`) lists exactly the non-superseded facts that are unresolved, disputed, `MAY_BE_STALE`, or `STALE_EVIDENCE`. It is labelled as mechanical state/freshness, not a risk assessment. Such facts also carry `[needs care]` in their area entry. There is no ledger field and no schema change.
- Without project memory, `brief` shows the inventory headline and the baseline step. Package, contract, and bootstrap share one line.

#### Changed — Freshness guidance
- `context status` explains hash-based freshness only when the workspace has no Git commit to compare against:
  - file evidence is still checked by SHA-256 content hash (a changed file becomes MAY_BE_STALE, a missing one STALE_EVIDENCE);
  - directory evidence is UNKNOWN, which is not stale.

  The Git-backed output is unchanged.
- The `repository-baseline` skill text (Skill Registry unchanged) adds:
  - starting from `inspect`;
  - material documents;
  - durable vs. transient runtime state;
  - Git-free freshness;
  - the distinction between application-code and YallaFlow-workspace writes.

#### Changed — Agent Contract v5
- A **Brownfield onboarding sequence** replaces the baseline sequence. "Do not change application code" authorizes the onboarding YallaFlow writes (`baseline start`, `intake add`, the checkpoint, `baseline draft`); an explicit read-only / no-write request forbids `.yallaflow` writes too. A human always approves the baseline.
- Material-document discovery and source use are part of that sequence.
- NEEDS CARE semantics, with an explicit "not a risk list".
- Content-hash freshness without Git, and UNKNOWN is not stale.
- Transient runtime state is never a durable fact.
- The start sequence says `brief` is project-first.

#### Fixed — pre-freeze independent review
Each fix has a regression test.
- **Brief line cap.** The 45-line cap counts physical lines: embedded newlines in stored text (such as a pasted multi-line request) are collapsed, and the primary concern, next command, and contract pointer are reserved, so they are never truncated away.
- **Malformed baseline ledgers.** A malformed baseline or progress ledger no longer crashes `brief` or `inspect`; both point to `yallaflow doctor`, as v0.3.8's brief did.
- **Unreadable container/CI files** are reported as unreadable, not as empty.
- **Unresolvable Maven versions.** An unresolvable Maven `${property}` version is kept as declared (without a major version); resolution reads project-level `<properties>` only, not profile properties.
- **Bounded snapshot.** The nested hints written into `tech-stack.md` are capped at 40.
- **A committed workspace survives `git clone`.** This was found by the required fresh-clone acceptance check.
  - `init` creates empty `work/`, `decisions/`, and `releases/` directories, which Git does not store. A clone of a fresh workspace therefore failed `doctor`, and `listWork`/`nextWorkId` tried to read an absent `work/`.
  - These lazy directories (`LAZY_WORKSPACE_DIRS`) are now valid when absent, like `sources/`: `doctor` reports them as "absent — created when first needed", `work/` listing returns nothing, and the first work item recreates `work/`.
  - `doctor` still fails when a lazy path exists but is not a directory, or when `work/` is missing while `state/current.yaml` names active work.
  - No `.gitkeep` files are added; the product accepts the cloned state.
- **Container/CI hints match the classification.** `tech-stack.md`'s repository hints at `init` come from the same inventory that classifies the project: meaningful `Dockerfile`/`Dockerfile.*`/`*.Dockerfile`, Docker Compose, GitHub Actions, GitLab CI, Azure Pipelines, Bitbucket Pipelines, Jenkins, and CircleCI files, grouped by kind with their paths. Empty or comment-only files are not hinted. Before this fix, a root `Dockerfile` could make a project Brownfield while the hints said "No CI/container marker detected yet". The kind comes from the file name and location only, and nothing new is persisted.
- **Gradle comments** are ignored.
- **JSON manifests.** A BOM-prefixed JSON manifest parses. A parse failure reports a fixed reason and never echoes manifest content.

#### Documentation
- `docs/upgrading-to-v0.3.9.md`.
- An "Updating YallaFlow" procedure in `docs/installation.md`: install the target version, `--version`, `upgrade status|plan`, explicit `agent refresh`, `doctor`, commit. There is no self-update or network version check.
- Acceptance Scenario C (APD-shaped onboarding).
- Updated CLI reference, workflows, guide, architecture, project memory, limitations, and roadmap.

#### Compatibility
- Read commands on v0.3.5–v0.3.8 workspaces mutate zero bytes (tested, including `inspect` and `brief` on a v0.3.8-shaped workspace with a v4 contract).
- The recorded project kind is never rewritten.
- A v4 `AGENT.md` is reported as outdated and changes only through `yallaflow agent refresh`.
- No workspace schema changed, so v0.3.8 can still operate on a v0.3.9 workspace. After `agent refresh`, v0.3.8 reports the v5 block as *newer* and refuses to downgrade it.

#### Versions
- Package `0.3.9-internal.1`; Agent Contract **v5**.
- Skill Registry v5 (unchanged); provider bootstrap block v1 (unchanged).
- Context ledger, baseline, sources, reviews, delivery ledgers, knowledge policy, config, and state are all unchanged. See [`docs/upgrading-to-v0.3.9.md`](docs/upgrading-to-v0.3.9.md).

## [0.3.8-internal.1] - 2026-09-28 — Delivery Convergence & Agent Continuity

**Internal prerelease. Not published to npm.** Passing tests did not prove that the delivered implementation matched the approved intent; a requirement source attached mid-implementation left an approved specification and plan standing; and a cold Codex or Claude session still relied on the developer to point it at YallaFlow.

> **Verification ≠ review ≠ convergence. The Agent determines semantic meaning; YallaFlow validates and records it.**

#### Added — Requirement and acceptance-criterion identity (`src/delivery/requirements.js`)
- `yallaflow requirement record <work-id> --file requirements.json`, `requirement list`, `requirement show`. Work-scoped, Agent-proposed `REQ-###`/`AC-###` (cross-work `PF-####/AC-###`) in `work/<id>/requirements.yaml` (`schemaVersion: 1`), each a short statement with provenance (`request`, `specification` section, linked `source`, answered `question`) and a status (`active`, `withdrawn`/`deferred` with a reason, kept visible). Upsert with whole-file validation and zero mutation on any error: ID formats, duplicates, unknown parents, unlinked sources, missing questions, an active criterion under an inactive requirement, an active requirement without an active criterion. IDs are never reused (nor zero-padded twins such as `AC-0001` beside `AC-001`); revisions keep the previous content in history. A criterion a not-yet-DONE decomposed child answers for cannot be withdrawn or deferred on the parent. No implementation or convergence status is stored here.
- Completing the intent checkpoint (`specification`, else `requirement-clarification`) of a delivery-convergence contract requires at least one active criterion. Refused on DONE work.
- Decomposition: when the parent owns a requirements ledger, child references must resolve against it (bare or `PF-####/`-qualified) and the coverage universe is derived from its active set at read time (never copied into `decomposition.yaml`); references no longer active are reported. A child answers for the parent's criteria assigned to it (read through, never copied) and cannot record its own ledger. Parents without a ledger keep the v0.3.4 free-form labels.

#### Added — Convergence ledger and delivery gate (`src/delivery/convergence.js`)
- `yallaflow convergence record|status|show`. Append-only `work/<id>/convergence.yaml` (`schemaVersion: 1`) assessments `CV-###`: per criterion one Agent-declared finding — `satisfied`, `partial`, `missing`, `contradicts` — with a reason and evidence (repository paths with content hash and commit, `verification:V-###`, runtime/user observations, references, or a child's `convergence:PF-####/CV-###`). `satisfied` needs more than free-text references and cannot rest on a failed run; `convergence:` evidence must be a direct child's satisfied finding for that criterion and goes stale with it; `.yallaflow/` paths are not evidence; convergence is recorded only once verification is complete. Unrequested behavior `UR-###`: `open`, `accepted` (reason), `removed` (reason); accepted items stay in history. Findings are stored exactly as declared and never converted or deleted.
- Current convergence is derived per active criterion from its latest finding; a finding is stale when recorded before a reopen/revision or an impact that invalidated convergence, when its criterion was revised later, when a cited repository file changed or disappeared, or when it cites verification from before the latest invalidation.
- New Skill Registry v5 skill `delivery-convergence` (capability `converge`), pinned for `feature` (bounded, architectural) and `change` architectural only. DONE for those contracts requires the checkpoint, every active criterion currently satisfied, no open unrequested behavior, no pending impact, and every pinned checkpoint completed; blockers list each gap and the next valid action. SPEC_READY/PLAN_READY are unchanged. `CASCADE_CHAIN` is now implementation → verification → delivery-convergence → code-review, so reopen (to implementation or verification), revision, and a failing verification after the verification checkpoint was completed invalidate convergence; revising `delivery-convergence` alone keeps the verification freshness boundary. A gap recorded after the checkpoint was completed returns it to `in_progress`, audited.

#### Added — Change impact (`src/delivery/impact.js`, `src/delivery/assess.js`)
- A source attached (`intake add`) or requirements changed (`requirement record`) once the intent is fixed on in-flight work (the intent checkpoint completed, or any later checkpoint already started, so revising the intent checkpoint back does not bypass it) raises a pending `IM-###` in `work/<id>/impact.yaml` (`schemaVersion: 1`); further triggers join it. While pending, `advance`, checkpoint completion, and `convergence record` are refused and guidance withholds write authorization.
- `yallaflow impact status|assess`. The Agent gives every completed stage an `affected`/`unaffected` verdict with a reason. Deterministic rules: an affected post-implementation stage makes every later one affected; any affected stage, or a changed acceptance criterion, makes convergence affected. Affected checkpoints are revised through `checkpoint revise`'s path (history, stage correction to the earliest affected stage, gate invalidation, verification freshness boundary). No evidence is deleted. DONE work is unchanged (recovered source; reopen for new intent).

#### Added — First-party agent bootstrap (`src/agent/bootstrap.js`)
- `yallaflow agent setup codex|claude [--preserve-existing] [--dry-run]` adds one thin, versioned (v1), hash-checked block to the repository-root `AGENTS.md` (Codex) or `CLAUDE.md` (Claude, via Claude Code's documented `@.yallaflow/AGENT.md` import): the session-start sequence and a pointer, never a copy of the contract. Existing content is preserved byte-for-byte (the block is appended); idempotent; hand-edited blocks need `--preserve-existing`; newer blocks are never downgraded. `agent status` reports each provider's state from markers alone (a `CLAUDE.md` symlinked to `AGENTS.md` is reported as shared); `agent refresh` also updates unmodified, outdated blocks; `brief`, `upgrade status|plan`, and `doctor` (warnings) report them. Provider knowledge is confined to `src/agent/` and the agent command surface.
- Agent Contract v4: the delivery intent and convergence sequence; delivery state is work-delivery state, not project memory.

#### Changed — Reporting and integrity
- `guide`, `resume`, and `handoff` show one compact delivery block (requirement/criteria counts, convergence counts, blocking criteria, open unrequested behavior, pending impact) from `src/delivery/summary.js`, and `brief` its first two lines for the active work; `status` notes a pending impact. A pending impact becomes the primary unresolved objective and closes the write gate.
- `doctor` delivery integrity: errors for malformed ledgers, duplicate IDs, unknown requirement/criterion references, impossible statuses, unsupported `satisfied`, missing verification runs or child assessments, unlinked provenance, delivery state on work without a delivery contract, impact revisions without the audited progress entry, DONE with a pending impact, and completion states the findings never supported; warnings for convergence that was current but has gone stale since (evidence drift, a criterion revised later) — DONE history is never rewritten.
- Ownership: `requirements.yaml`, `convergence.yaml`, `impact.yaml` are CLI-owned; the repository-root bootstrap blocks are projections.
- The context ledger's atomic write (temp file + rename) is now a shared helper; the delivery ledgers use it.

#### Fixed
- `reopen --to review` no longer moves the verification freshness boundary: it re-reviews what was already implemented and verified. Previously it left a completed verification checkpoint that `doctor` then failed.
- Pre-freeze independent review of the new delivery model closed paths where supported commands produced a state `doctor` failed, or where stale or unrelated proof counted as current convergence. The resulting rules are listed above: intent stays fixed once downstream work exists (revising the intent checkpoint no longer bypasses impact assessment); a parent cannot withdraw a criterion an in-flight child answers for; child-convergence evidence must be a direct child's satisfied finding and goes stale with it; convergence requires completed verification; the decomposition coverage universe is derived rather than copied; YallaFlow state files are not evidence; zero-padded ID twins are refused; a `CLAUDE.md` symlinked to `AGENTS.md` is not reported as malformed. Each has a regression test.

#### Compatibility
- A v0.3.7 CLI can operate on a workspace later used by v0.3.8 without understanding Registry v5 convergence requirements: it can complete v0.3.8-routed feature work without convergence, which v0.3.8's `doctor` then reports as a failure. During the internal prerelease phase, upgrade every YallaFlow CLI operating on the same workspace together. No downgrade path.

#### Versions
- Package `0.3.8-internal.1`; Agent Contract v4; Skill Registry v5; new delivery ledgers `schemaVersion: 1`; provider bootstrap block v1. Knowledge policy and every existing schema are unchanged. Work pinned to registry ≤ v4 keeps its behavior; nothing is migrated on read. See [`docs/upgrading-to-v0.3.8.md`](docs/upgrading-to-v0.3.8.md).

## [0.3.7-internal.1] - 2026-09-24 — Context Reconciliation & Upgrade Intelligence

**Internal prerelease. Not published to npm.** Driven by the clean YaSchools v0.3.5 → v0.3.6 upgrade: `context adopt --dry-run` correctly found 53 legacy context sections, but some described the same durable truth from different work items (PF-0001 BF-013 and PF-0002 K-002 both state which root Codeception suites are enabled). Blind adoption would have created two current facts for one truth.

> **Migration is not reconciliation. Old knowledge is reviewed before it becomes current truth.** The Agent reasons; YallaFlow validates and applies; a human reviews.

#### Added — Legacy knowledge reconciliation (`src/reconciliation/`)
- `yallaflow context reconcile start|status|show|plan|preview|approve|feedback|apply`. `start` creates one read-only reconciliation work item (reusing the ordinary work lifecycle, like Brownfield Baseline) whose plan, `work/<id>/reconciliation.yaml` (`schemaVersion: 1`), freezes every legacy item as a stable `RC-####` candidate. Each candidate keeps its original work item, BF/K identifier, area, wording, confidence, provenance, evidence, recorded time, and legacy Markdown location. Legacy items are read from the structured records (approved `baseline.yaml` facts; promoted, non-decision `knowledge.yaml` candidates that never became a CTX fact), never from prose. Historical work is never rewritten; temporary migration state never enters `context/index.yaml`.
- Explicit Agent-declared relationships per candidate, recorded from a JSON file (`plan --file`, upserted, `"pending"` clears). The actions and their targets:
  - `new`
  - `merge-with`: collapse legacy candidates that are the same statement into one fact; target another `RC-####` only.
  - `reconfirms`: one more historical observation of a truth already represented; target a `CTX-####` or `RC-####`, same area required.
  - `supersedes` and `disputes`: target an `RC-####` or `CTX-####`.
  - `skip`: reason required.
  - `limitation`: type and reason required; kept as a work-scoped discovery limitation.

  History records `merged` vs `reconfirmed`, and preview labels every member with its action. A candidate that becomes a fact may set a clearer canonical summary or area. Whole-file validation with zero mutation on any error: unknown RC/CTX, self-relations, merge and supersession cycles, two successors or two disputes for one fact, supersede and dispute on one fact, targets that are undecided or not fact-producing, relations the ledger has moved past, and changes to already-applied decisions.
- Works with or without an existing v0.3.6 ledger: a legacy candidate can reconfirm, supersede, or dispute `CTX-0001` directly (and candidates merged with it land on `CTX-0001` too). The v0.3.6 ledger never has to be deleted.
- Deterministic exact-duplicate flag only (`exactDuplicateOf`: same area, NFC/whitespace/case-normalized summary, same evidence) plus `sameStatementAs CTX-####` for identical wording. Both are reported and never acted on. No fuzzy matching, embeddings, similarity scores, or LLM calls.
- Hash-bound human review through the existing `reviews.yaml` gate ledger (new `reconciliation` gate, outside every interaction-mode preset). `approve` requires the `context-reconciliation` checkpoint and a valid plan, and records a SHA-256 fingerprint of every candidate and decision. Any later plan change sends it back to review. A hand edit makes `apply` refuse and `doctor` fail. The generic `yallaflow approve --stage reconciliation` is refused.
- `preview` (read-only) runs the exact apply logic against an in-memory ledger copy (`simulateContextLedger`). It shows resulting current-fact counts, per-area totals, new facts with the CTX IDs apply will assign, merge groups with all origins, facts joined into existing CTX facts, supersessions, disputes, limitations, skips, pending items, and which legacy sections will be retired or kept.
- `apply` validates the whole plan against the live ledger first, then writes canonical memory in one atomic ledger write through the single ledger writer, so a merge group is never half-applied. Projection failure stays recoverable through `context render`. Retry and repeated apply are idempotent (no duplicate facts, origins, history, or limitations). The approved subset applies while undecided candidates stay pending; later rounds join facts earlier rounds produced. The reconciliation work item becomes DONE when the last candidate is applied, and `advance` cannot complete it around the plan.
- Unresolved ambiguity uses the existing questions ledger (`question add <reconciliation-id>`), never a guess. `status`, `handoff`, `resume`, and `brief` show progress and blockers without listing every candidate.
- New skill `context-reconciliation` (capability `reconcile`).

#### Changed — Context ledger schema v2 and multi-origin facts
- **Storage contract.** Context ledger schema v2 records each fact's provenance only in `origins` (every historical work item that established it, introducing origin first), with optional `reconciliation` references (`{ workId, candidate }`) and a new history action, `merged`. Schema v1 keeps the single `origin`. The two fields are never both present.
- **Reads.** v0.3.7 reads v1 as-is (no migration on read) and refuses any newer schema up front with an *upgrade YallaFlow* message. `upgrade status` reports the workspace's context schema, including one that is newer than supported.
- **Writes.** A mutation writes the lowest schema that can represent the result. Ordinary work on a v1 ledger keeps it v1, and therefore v0.3.6-readable, byte-stable for untouched facts. Content that needs v2 (multi-origin, reconciliation) moves it to v2, which `context reconcile apply` requires explicitly. The ledger is never downgraded, and conversion keeps each key's position.
- **v0.3.6 on a v2 ledger.** `doctor` fails on `schemaVersion must be 1` and every write refuses. Some v0.3.6 read-only commands predate any read-side version check (see the upgrade notes).
- Doctor rejects divergent or cross-schema provenance: both fields present, `origins` in v1, `origin` in v2, reconciliation data or `merged` history in v1, or an empty `origins`. Joining an existing fact (`attachOrigin`) adds provenance only; evidence, verification point, state, and freshness are untouched. Ledger validation rejects duplicate origins within a fact and one origin claimed by two facts ("applied twice"). `context show`, `context history`, and the Markdown projection list all origins; single-origin rendering is byte-for-byte unchanged.

#### Changed — Legacy Markdown ownership
- A reconciled legacy section that is byte-for-byte what v0.3.5 generated from its own structured record (exact regeneration; only the timestamp value is a wildcard) is archived verbatim in `work/<id>/legacy-context.md`, then removed from the durable document. Any hand edit, even inside a bullet value, keeps the section in place, and it is reported for review. Unreconciled sections stay until reconciled.

#### Changed — `context adopt` (safety)
- `context adopt --dry-run` is unchanged (read-only) and now says whether direct adoption is available. `context adopt` imports only when provably duplicate-free (exactly one legacy item and no current facts). Otherwise it is refused with zero mutation and points to `context reconcile start`. There is no `--force`.

#### Added — Upgrade intelligence and fresh-agent orientation
- `yallaflow upgrade status` / `upgrade plan`: one read-only, deterministic assessment aggregating the existing doctor report (refactored into a shared `collectDoctorReport`), agent-contract state, project memory, pending legacy facts, reconciliation progress, sources, work history, and Git durability, with an ordered list of deliberate commands. There is no automatic "upgrade everything" command.
- `yallaflow brief`: a concise, read-only orientation for a fresh Agent (agent contract, active and most recent work, project memory, pending reconciliation and its blockers, sources, primary next concern, next command). It never dumps context and points to `resume`/`handoff`/`context reconcile` rather than replacing them.

#### Added — YallaFlow state ownership
- Explicit ownership model (`src/core/ownership.js`, documented in project-memory.md): CLI-owned structured and history state, generated projections, the shared `work.md` (Agent writes narrative sections; CLI-appended lifecycle records are history), and human-owned settings. Every file a full lifecycle writes is classified (tested). `doctor` warns deterministically when a CLI-recorded Routing Decision in `work.md` no longer matches `meta.yaml`. There is no filesystem locking, and `.yallaflow` is not made read-only.

#### Added — Doctor reconciliation integrity
- Errors: malformed plan or invalid action; missing candidate origin (work item, baseline fact, or knowledge candidate); unknown RC/CTX targets; self-relations and cycles; conflicting relations; an approval that no longer matches the plan or its gate; an applied candidate whose CTX lineage is missing or points elsewhere; a skip/limitation candidate that also appears in the ledger; ledger lineage naming a reconciliation that does not record it; orphaned plans; more than one open reconciliation; DONE/applied mismatches; a reconciled legacy section still presented as current truth.
- Warnings: relations the ledger has since moved past; an interrupted apply; reconciled or adopted legacy sections kept because they were hand-edited; unreconciled legacy context (now pointing to `context reconcile start`).
- Baseline integrity accepts a legacy baseline fact settled by reconciliation (merged, disputed, skipped, or recorded as a limitation).

#### Changed — Agent Contract v3 (`AGENT_CONTRACT_VERSION` 2 → 3)
- New sections: *Legacy context reconciliation sequence* (reconcile before trusting; evidence-based relationships only; ask instead of guessing; never approve on the human's behalf; never rewrite historical work) and *YallaFlow state ownership*. The start sequence now begins with `yallaflow brief`. A v2 block is reported `outdated (v2 → v3)` and upgraded in place by `agent refresh`. The Claude/Codex adapters were updated to match.

#### Versions
- Package `0.3.7-internal.1`. Agent Contract v3 (behavior change). Skill Registry v4 (new skill; work pinned to v3 keeps its skills). Context ledger schema **1 → 2**, written only when content requires it (v0.3.6 cannot read v2; every v1 ledger stays valid and is never migrated on read). Reconciliation plan `schemaVersion: 1` (new).

#### Tests
- 508 tests, up from 450. New suites: `context-schema` (v1 → v2 storage contract, divergent provenance, newer-schema refusal, and mixed-version behavior against the real frozen v0.3.6 CLI extracted from its tag), `reconciliation`, `reconciliation-pilot` (the YaSchools upgrade class end to end, with an Agent-authored plan fixture), `upgrade-intelligence`, `state-ownership`, and `v037-compatibility`, which runs against a workspace fixture generated by the frozen v0.3.6 CLI (`test/fixtures/v0.3.6-workspace/`). Three v0.3.6 `context adopt` tests were rewritten to assert the new safety model (refusal with zero mutation, trivial adoption, and the same imports through reconciliation). Version-specific assertions follow the new contract and registry versions.

## [0.3.6-internal.1] - 2026-09-23 — Living Project Memory & Context Integrity

**Internal prerelease. Not published to npm.** Driven by the real YaSchools Brownfield pilot, which proved the baseline → reviewed durable context → fresh agent reuse → scoped investigation → knowledge promotion → bounded implementation → verification loop, and exposed that project knowledge goes stale as the repository evolves.

> **Work records preserve history. Project memory preserves current understanding.**

#### Positioning
- YallaFlow is now described as *an AI-agnostic engineering governance layer for coding agents, providing durable project memory, adaptive workflows, and evidence-backed delivery* (`package.json` description, README, architecture, roadmap, agent adapters, generated `AGENT.md`). Adaptive Spec-Driven Development remains the workflow philosophy — "when the work needs it, not ceremony for every task". A fifth core rule: **Revalidate before trusting stale knowledge.**

#### Added — Canonical project-context ledger (`src/context/`)
- **GAP-MEMORY-001/002/003:** one canonical structured source of truth for durable project knowledge, `.yallaflow/context/index.yaml` (JSON-compatible YAML, `schemaVersion: 1`), with exactly one writer (`mutateContextLedger`: validate → apply → validate → atomic ledger write via temp-file + rename → re-render the projection). Ledger and projection are not one transaction: a rendering failure leaves canonical knowledge intact, `doctor` reports the drift, `context render` repairs it, and retrying `knowledge promote`/`baseline approve` is idempotent (no duplicated facts, history, or lineage). Facts have stable `CTX-####` IDs, an area (the existing context kinds), a **state** (`current`/`superseded`/`disputed`) kept separate from **confidence** (`confirmed`/`inferred`/`unresolved`), provenance (`repository`/`runtime`/`user-confirmed`), the originating work item + candidate or baseline fact, structured evidence, a verification point (time + Git commit), supersession lineage, and an event history. Created lazily by the first write; reads never create it.
- Evidence normalization: existing repository paths (optionally `path#symbol` / `path:12-40`) record location, a sha256 content hash, and the current Git commit — never file contents (no secrets copied); `runtime:…`, `verification:V-###` (validated against the work item's verification ledger), and `user:…` evidence; anything else is a free-text reference without a verification point.
- **Markdown projection:** `PROJECT.md` and `context/*.md` each hold one managed block (`<!-- yallaflow-context:begin -->`…`end`) rendered deterministically from current facts, with disputed facts under an explicit "Disputed project knowledge" warning and superseded facts never shown. Content outside the block (human notes, bootstrap hints, v0.3.5 sections) is preserved byte-for-byte.
- Knowledge promotion and Brownfield Baseline approval now both feed the ledger (replacing the v0.3.5 append-only `appendMarkedSection` primitive) — still one mechanism per document.

#### Added — Knowledge evolution
- `yallaflow knowledge propose … --supersedes|--reconfirms|--disputes CTX-####` (plus optional `--confidence`, `--provenance`): the Agent declares the relationship; YallaFlow validates that the fact exists and the transition is legal, never inferring semantic equivalence (GAP-MEMORY-001, PART 12). On promotion: *supersede* creates a new current fact and marks the old one superseded with two-way lineage; *reconfirm* keeps the same fact and summary, replaces its evidence and verification point, and keeps the prior evidence in history (no duplicate); *dispute* marks the fact disputed with the conflicting evidence until it is reconfirmed or superseded. Evolution requires resolvable (non-reference) evidence. A fact can never gain two current successors. Historical work records are never edited (GAP-MEMORY-002).
- Candidates record their declared `relation` and resulting `factId`; v0.3.5 candidates without these fields remain valid.

#### Added — Freshness, change impact, and context commands
- **GAP-MEMORY-005/006:** mechanical freshness per fact — `FRESH` (evidence unchanged since verification), `MAY_BE_STALE` (changed — revalidate; never "false"), `STALE_EVIDENCE` (evidence gone), `UNKNOWN` (no verification point). Content-hash based for files (works with or without Git), Git-diff based for directory evidence. Nothing is ever rewritten, invalidated, or superseded automatically.
- New read-only commands: `yallaflow context status` (per-area current / may-be-stale / stale-evidence / disputed / unresolved / superseded counts and the facts to revalidate), `context list [--area] [--all]`, `context show <CTX-id>`, `context history <CTX-id>` (lineage + events), `context affected [--since REF] [path …]` (path → fact mapping only). Explicit maintenance: `context render` (regenerate managed blocks), `context adopt [--dry-run]` (v0.3.5 upgrade).
- `handoff`/`resume` show a compact "Relevant project context" block (totals, stale/disputed facts, and stale facts this work's candidates relate to) — never the whole ledger.

#### Added — Discovery limitations (GAP-MEMORY-004)
- `yallaflow limitation add [work-id] --type TYPE --area AREA --summary TEXT --reason TEXT` / `limitation list`: work-scoped records in `work/<id>/discovery.yaml` (created only on first add) of what an investigation could not inspect (`not-inspected`, `unavailable`, `out-of-scope`, `runtime-unavailable`, `insufficient-evidence`). Baseline drafts accept a `limitations` array, shown by `baseline show/status`, never promoted. `knowledge propose` refuses a candidate restating a limitation of the same work item; a baseline fact may not restate one of its own limitations; `doctor` fails if one reaches the ledger.

#### Changed — Sparse workspace (GAP-WORKSPACE-001/002)
- New work items (all creation paths: `start`/`intake`, direct `feature`/`bug`/…, decomposition children, `baseline start`) no longer create empty `attachments/`, `evidence/`, or `execution/`. `evidence/` is created by the first `verify`. **Decision:** `execution/` had no producer or consumer and is reserved for a future structured execution-artifact feature; `attachments/` had no writer (intake stores originals in workspace `sources/`). Existing directories stay valid and are never deleted.

#### Added — Durable user-provided artifacts
- Pilot finding: a bounded change requested with text + a UI screenshot kept the screenshot only in conversation memory. Audit showed the existing `SRC-####` source model and `yallaflow intake add <work-id> <file>` already capture any file (images as `original-only`) immutably and link it to an existing work item, so no competing attachment system was added. Gaps closed: the Agent contract (`## Sources, evidence, and generated artifacts`), `requirement-clarification` skill, and agent adapters now require registering *material* user-provided artifacts the Agent can access; `handoff`/`resume` list each linked source with the path to its preserved original; `doctor` fails on a missing source, a one-way link, or a preserved original that is missing or no longer matches its capture checksum; a new limitation type `uncaptured-artifact` (area `requirement`) records an artifact the Agent could not access instead of implying it was preserved. Source vs evidence vs generated artifact is now defined in the docs. `attachments/` is retired in favor of `sources/`.

#### Fixed — Pre-freeze integrity pass
- **Lifecycle invariant:** any state reachable through supported commands now satisfies `doctor`. An investigation could reach DONE with its pinned `verification` checkpoint pending, and read-only work could complete `verification` without evidence — both states `doctor` rejects. DONE now requires the pinned verification checkpoint for every workflow, and completing it requires fresh successful evidence for all work. A failing `verify` after the checkpoint was completed returns it to `in_progress` via the audited revision path; `verify` on DONE work is refused (reopen path, or a new work item for workflows that cannot be reopened). `doctor` was not weakened. Two existing tests that drove the contradictory paths now satisfy the proof requirement.
- **Ledger/projection crash recovery:** the ledger file is now written atomically (temp file + rename); a projection failure after the ledger write reports that canonical knowledge is intact and points to `yallaflow context render`; `knowledge promote` and `baseline approve` are idempotent on retry (`appliedTransition`), so a retry never duplicates facts, history, or lineage. Documentation no longer calls ledger + projection "atomic".

#### Changed — Direct work commands require --scope and create routed work
- **Breaking:** `yallaflow feature|bug|investigate|change|refactor|release <title>` now requires `--scope` and creates normal routed work through one canonical path, `createRoutedWork` (= `start` → `route`: decision and policy validated before any write), so direct-created work gets the same workflow, pinned Behavior Contract, Skill Registry version, read-only policy, knowledge policy, and initial stage as agent-routed work. Without `--scope` the command creates nothing and suggests `--scope` or `yallaflow start` — scope is never defaulted. The legacy contract-less `createWorkItem` was removed from product code; existing contract-less items stay readable.

#### Added — Agent contract upgrades
- Versioned, managed agent-contract block in `AGENT.md` (`AGENT_CONTRACT_VERSION` 2; v1 was superseded before release — v2 adds that direct classified commands require an explicit `--scope`, that agents must never guess a scope, must use `yallaflow start` + `route` when type/scope are unknown, and must not force unsupported type/scope combinations; a v1 block is reported `outdated (v1 → v2)` and upgraded in place by `agent refresh`). `doctor`/`status` warn when guidance predates the installed contract, without mutating anything. New `yallaflow agent status` and `yallaflow agent refresh [--preserve-existing] [--dry-run]`: updates only the managed block, replaces pre-v0.3.6 files only when byte-identical to a known generated template (v0.1–v0.3.4, v0.3.5), never silently replaces customized guidance, never downgrades, and is idempotent.

#### Added — Recovered sources
- `yallaflow intake add <work-id> <file> --reason TEXT`: attaching a source to DONE work requires a reason and records `linkedAt`, `workStatusAtLink: DONE`, `relationship: recovered-source`; the work stays DONE, `work.md` is untouched (append-only `progress.md` entry only), and `handoff`/`resume`/`source show` label it as not available during the original execution. Every new link records its timing and relationship. `doctor` checks recovered-link audit metadata.

#### Documentation — Product positioning and user docs
- README restructured as a concise front door around "Give AI your project, not just your prompt." and the engineering-governance-layer identity (durable project memory, adaptive workflows, evidence-backed delivery); Adaptive Spec-Driven Development kept as the methodology, no longer the sole product description. Added a "What YallaFlow is not" section and a documentation map.
- New docs: `docs/workflows.md` (Greenfield, Brownfield, Bug, Investigation, Bounded change, task with a screenshot/file, cross-agent handoff, context freshness — every sequence executed against the CLI), `docs/cli.md` (complete CLI reference), `docs/guide.md` (feature guide, moved and updated from the README), `docs/project-memory.md` (living context, freshness, and sources vs evidence vs generated artifacts vs discovery limitations), `docs/upgrading-to-v0.3.6.md`, `docs/security.md` (security and trust model), `docs/limitations.md`, and `docs/installation.md` (isolated/global CLI install; never add YallaFlow as a dependency of a legacy application, where npm can rewrite an old lockfile).
- Stale documentation corrected (Skill Registry version, release-policy version table now including the agent-contract version, contribution principles, pilot guide); consistency scan: all documented commands/flags exist, all links resolve, no obsolete `.projectflow`, verification syntax, or eager-directory workspace trees.
- Test hygiene: the legacy contract-less work fixture moved to `test-support/legacy-work.js` (outside Node's default `test/` discovery; not packaged), so the suite reports only real tests.

#### Changed — Workflow UX (GAP-WORKFLOW-001)
- `guide` ends with `CURRENT OBJECTIVE` / `BLOCKER` / `NEXT VALID ACTION` (+ whether advancing is allowed now), and `advance` reports the next boundary after each transition — both from one shared, read-only-capable resolver (`evaluateAdvance`) that `advance` itself enforces. `guide` never requests a review gate. `advance` error messages and stage transitions are unchanged.

#### Changed — Guidance (GAP-VERIFY-001, PART 18)
- Generated `AGENT.md` gains a **Project memory sequence** (before/during/after work), evidence forms, and verification guidance; skills `context-discovery`, `repository-baseline`, and `verification` and both agent adapters updated: prefer argv verification (`verify <id> -- <executable> [args…]`), `--shell` only for real shell operators; failed attempts stay in the append-only ledger. No change to verification behavior.

#### Doctor / integrity
- Context integrity errors: malformed ledger/fact fields, duplicate IDs, unknown or one-directional supersession lineage, cycles, impossible lifecycle states, missing origin work items, malformed evidence metadata or provenance, projection drift or a superseded fact still projected, and a discovery limitation recorded as a fact. Freshness (`MAY_BE_STALE`/`STALE_EVIDENCE`), disputed facts, and unadopted v0.3.5 context are warnings — stale knowledge is not corruption. Doctor never repairs.
- Baseline integrity accepts either a ledger fact originating from each approved `BF-###` (v0.3.6 or adopted) or its v0.3.5 marker.

#### Compatibility
- **No migration on read.** v0.3.5 workspaces open, report, and pass `doctor` unchanged. The ledger is created by the next baseline approval or promotion; legacy sections coexist with the managed block. `yallaflow context adopt` is the explicit, opt-in upgrade: it reads approved `baseline.yaml` facts and promoted `knowledge.yaml` candidates (work records untouched), creates adopted facts with `UNKNOWN` freshness, removes only legacy sections that exactly match the v0.3.5 template, and reports hand-edited ones.
- Rendered context uses `**Confidence:**`/`**State:**` in place of v0.3.5's `**Status:**` label (three baseline assertions updated accordingly). A second approved baseline is still refused (PART 23) — living memory replaces baseline refresh.
- Skill Registry stays at v3 (guidance text only); knowledge policy stays at v1.

#### Tests
- 123 new deterministic tests (450 total): context ledger, promotion, supersede/reconfirm/dispute, freshness and change impact, discovery limitations, sparse workspace, v0.3.5 compatibility and adoption, doctor context integrity, next-valid-action UX, and durable user-provided artifacts (`test/durable-artifacts.test.js`), investigation lifecycle consistency, ledger/projection failure recovery, agent-contract detection/refresh and the v1 → v2 contract upgrade, recovered sources, direct-command routing (`test/direct-commands.test.js`), and a four-scenario CLI-only YaSchools pilot regression (`test/pilot-regression-v4.test.js`).

## [0.3.5-internal.1] - 2026-09-22 — Brownfield Baseline & Execution Resilience

**Internal prerelease. Not published to npm.** Every finding here comes from real human pilots: a greenfield SRS/file-intake run, full project decomposition and feature-by-feature execution, mid-feature and cross-provider agent handoff, reopen-after-DONE recovery, brownfield repository discovery with no existing docs, and brownfield feature implementation with durable-knowledge reuse.

#### Added — Brownfield Baseline (`src/baseline/`)
- `yallaflow baseline start`: creates (or idempotently resumes) a read-only, investigation-type work item dedicated to repository baseline discovery — reusing the existing work-item/checkpoint/read-only-investigation lifecycle rather than a second work engine. One new, additive Skill Registry entry (`repository-baseline`; `REGISTRY_VERSION` 2→3 — existing pinned v2 contracts are unaffected).
- `yallaflow baseline draft <work-id> --file <baseline.json>`: records a structured, evidence-backed draft once the `repository-baseline` checkpoint is completed. Every fact carries an area, a confidence level (`confirmed` / `inferred` / `unresolved`), evidence references, and a provenance (`repository` / `runtime` / `user-confirmed`) — prior chat/model memory is never accepted as evidence.
- `yallaflow baseline status|show [work-id]`: read-only inspection of the current draft/approval state and its facts.
- `yallaflow baseline approve [work-id] [--note TEXT]` / `yallaflow baseline feedback [work-id] --changes-requested [--note TEXT]`: reuses the existing v0.3.4 review-gate ledger (`reviews.yaml`, a new `'baseline'` gate) for durable awaiting_review/approved/changes_requested history — approval is the only thing that promotes facts into durable docs; a requested change never lets a stale draft through.
- Two new knowledge kinds, `project` (→ `PROJECT.md`) and `tech-stack` (→ `context/tech-stack.md`), added to the existing knowledge-promotion machinery (`src/knowledge/promotion.js`) rather than a second promotion path — confirmed/inferred/unresolved facts alike are written through the same idempotent, marker-guarded append primitive ordinary work-scoped knowledge candidates already use, so there is exactly one mechanism per durable document regardless of which pipeline produced the content. Deterministic bootstrap content (`yallaflow init`'s tech-stack hints) is preserved, never overwritten.
- **Repeated-baseline safety** (pre-freeze hardening): `yallaflow baseline start` is refused outright once a baseline has already been approved (`"An approved Brownfield Baseline already exists. Baseline refresh is not supported in this release..."`), with zero workspace mutation on refusal — v0.3.5 does not implement baseline refresh, and a second baseline would either silently duplicate promoted context sections or need overwrite semantics this milestone doesn't define. Still-in-progress (draft, not yet approved) baselines remain safely resumable, unchanged.

#### Added — CLI safety and correction
- **GAP-CLI-001 fixed**: `<command> --help`/`-h` is now checked once, centrally, before any command branch runs — `yallaflow start --help` (previously created a pending work item from the literal text `--help`) and `yallaflow verify --help` (previously attempted to execute `--help` as a verification command) can no longer mutate state. Applied consistently across every namespace, including nested sub-actions (`baseline draft --help`, `request revise --help`, `verify list --help`, ...) via a per-namespace usage table, not scattered per-branch checks.
- **Help parsing corrected to respect payload boundaries** (pre-freeze hardening): the initial fix scanned every token in a command's arguments for `--help`/`-h`, which was too broad — it could swallow a `--help` meant for a *verified* command, e.g. `yallaflow verify PF-0001 -- node --help` would show YallaFlow's own help instead of running `node --help` as the verification. Corrected so the help scan never crosses a command's own documented `--` separator (`verify`'s payload boundary): everything after `--` is the child process's literal argv, always, never inspected for YallaFlow help intent. A `--help`/`-h` that arrives as part of an option's *value* (`start "Fix --help handling"`, `request revise --text "Document --help behavior"`) was never at risk either way, since the scan only ever matches a token that IS exactly `--help`/`-h`, never a substring.
- **GAP-CLI-002 fixed**: `yallaflow request revise <work-id> --text TEXT --reason TEXT` — the supported, auditable way to correct a pending/unrouted work item's raw request. Only valid before routing; preserves full revision history (`meta.requestHistory`) and never touches file-backed sources.
- **GAP-INIT-001 fixed**: `yallaflow init` now also checks whether `.yallaflow` is tracked by Git (index or HEAD) even when missing from the working tree, refusing to silently reinitialize a blank workspace over prior tracked history. No destructive auto-reset; the error names the restore path.

#### Changed — Verification execution model
- **GAP-VERIFY-001/002 fixed**: `yallaflow verify [work-id] -- <executable> [args...]` now executes with `shell: false` by default — argv boundaries (including arguments containing spaces) are preserved exactly, never reconstructed into a shell string. Explicit `--shell "<command>"` remains available for genuine shell syntax (pipes, redirection); `--script <path>` executes a script file directly. `stdio: ['inherit', 'pipe', 'pipe']` fixes previously-detached stdin while still capturing stdout/stderr into the evidence log.
- The verification ledger gains additive fields (`executionMode`, `executable`, `args`, `displayCommand`); existing `V-00N` runs and legacy (pre-v0.3.3) single-record files remain fully readable, unmigrated. `yallaflow verify list` now shows each run's execution mode.
- This is a deliberate breaking change to `verify`'s no-separator legacy fallback (removed) — every invocation must now name its mode (`--`, `--shell`, or `--script`) explicitly, closing exactly the "silent shell reinterpretation" gap the pilot hit.

#### Added — Handoff, interaction, and completion clarity
- **GAP-HANDOFF-001 fixed**: `handoff`/`resume` now surface a `PRIMARY UNRESOLVED OBJECTIVE` line (from the most recent reopen reason, checkpoint-revision reason, or active write-authorization blocker, whichever is most recent) before generic context, via a small shared resolver (`src/behavior/objective.js`) — reused by both commands rather than duplicated.
- **GAP-UX-002 addressed**: a `DONE` work item's output now explicitly states it is one work item, not necessarily the whole project; a decomposed parent's handoff/progress reports "Project NOT complete: N/M required children DONE" until the parent itself reaches `DONE`.
- **GAP-UX-003 addressed**: `resume`/`handoff` surface an informational note (branch, dirty/clean, changed/untracked counts already existed; now also a recommendation) when a `DONE` work item's Git tree is dirty — never an enforcement, never an automatic commit.
- **GAP-UX-001, GAP-ROUTE-001, GAP-QUESTION-001 addressed via guidance**, not new mechanisms: `AGENT.md`'s generated contract, `resources/skills/requirement-clarification.md`, and `resources/skills/design-exploration.md` were updated to (a) not re-ask for confirmation once a review gate is already approved, (b) make routing/scope guidance risk-aware (financial, security/privacy, authorization, data-model, cross-module, integration-contract, and irreversibility considerations — the Agent still classifies; YallaFlow still only validates), and (c) sharpen the business-vs-architecture question distinction with concrete examples.

#### Doctor / integrity
- New checks: an approved baseline missing its promoted context/PROJECT.md content; malformed baseline facts; malformed `requestHistory` entries; a verification run with malformed execution metadata (unknown `executionMode`, missing `args`/`executable`); and a workspace-level check for `.yallaflow` being neither Git-tracked nor gitignored. Reports only; doctor never auto-repairs, consistent with existing checks.

#### Node runtime — engines contract corrected (pre-freeze hardening)
- A pilot's `EBADENGINE` warning during `npm install` was traced to a genuine mismatch, not merely an untested one: `pdfjs-dist@6.3.289` officially required Node `>=22.13.0`, while YallaFlow declared `>=20`. A compatibility polyfill and a passing Node-20 smoke test proved *observed* compatibility but did not make the dependency *officially* support Node 20 — the engines declaration itself was untruthful.
- Resolved by pinning `pdfjs-dist` to **`5.4.624`** (both the direct dependency and the `overrides` entry), the latest release that officially declares `engines.node: ">=20.16.0 || >=22.3.0"` **and** predates every known pdfjs-dist advisory affecting this dependency tree: [GHSA-hq66-cqwq-w95j](https://github.com/advisories/GHSA-hq66-cqwq-w95j) (`>=5.6.83, <6.2.108`), [GHSA-wgrm-67xf-hhpq](https://github.com/advisories/GHSA-wgrm-67xf-hhpq) (`<=4.1.392`), and [GHSA-7jg2-jgv3-fmr4](https://github.com/advisories/GHSA-7jg2-jgv3-fmr4) (`<2.0.550`) — `5.4.624` falls in none of these ranges.
- **YallaFlow's own `engines.node` tightened from `>=20` to `>=20.16.0`.** The first pass of this fix left the declaration at the looser `>=20`; the general dependency-tree scan below then correctly caught that `pdfjs-dist@5.4.624` itself only supports `>=20.16.0`, a narrower floor than YallaFlow was claiming — someone on Node 20.0–20.15 would have satisfied YallaFlow's own contract while still failing pdfjs-dist's. `>=20.16.0` is now the exact, agreed floor across the whole runtime dependency tree, not merely a round number.
- `npm install` on a satisfying Node version now produces **no `EBADENGINE` warning at all** for any runtime dependency — verified by auditing every installed package's own `engines.node` field programmatically, not just pdfjs-dist's. The `Promise.withResolvers` shim in `src/intake/extractors/pdf.js` is kept only as harmless, no-op defense-in-depth (`5.4.624` doesn't need it) in case a future upgrade reintroduces the dependency.
- `test/node-compatibility.test.js` now scans the entire installed dependency tree for any `engines.node` that YallaFlow's own declared floor (read from `package.json`, not hard-coded) doesn't satisfy, asserts the exact pinned version/engines string, and still exercises real PDF extraction end to end. Universal-intake/PDF regressions re-verified against the new pinned version.

#### Compatibility — two distinct claims, not one
This release makes both a **workspace/schema** compatibility claim and a **CLI behavior** claim, and they are not the same thing:
- **Workspace/schema: backward compatible, no migration-on-read.** Greenfield projects, existing v0.1–v0.3.4 workspaces, PF IDs, intake/source records, the knowledge workflow, the verification ledger (schema v1/v2, now also read alongside the additive v0.3.5 execution-metadata fields), reopen, resume, decomposition, interaction modes/review gates, questions, readiness, and handoff's read-only behavior are all unaffected and read exactly as before.
- **CLI behavior: one intentional, safety-motivated exception.** `yallaflow verify`'s **documented** syntax (`yallaflow verify [work-id] -- <executable> [args...]`, plus the new explicit `--shell`/`--script` modes) continues to work exactly as before and is the form every test and doc has ever used. The **undocumented** legacy fallback — treating a bare `yallaflow verify <text with no `--`>` as an implicit shell command — was intentionally removed; it was never documented CLI surface, only ever an artifact of the old shell-based implementation, and keeping it would mean silently reinterpreting argv as shell syntax, exactly the class of bug this release fixes (GAP-VERIFY-001). This is called out explicitly rather than folded into "fully additive," since it is not additive.

#### Doctor severity
- The `.yallaflow`-tracking check introduced above is **informational (`WARN`)**, not a health failure: YallaFlow does not mandate a Git or team workflow, so this alone never makes an otherwise-healthy workspace report unhealthy or exit non-zero. Genuine structural corruption (a missing/malformed durable file, a lifecycle contradiction) remains a hard `FAIL`, unchanged.

## [0.3.4-internal.1] - 2026-09-20 — Work Decomposition, Review Gates & Agent Handoff

**Internal prerelease. Not published to npm.** The Nice Day pilot's second lesson: one architectural work item covering an entire project produced a single implementation session too large to review, verify, or hand off cleanly. This milestone makes that decomposition — which the agent was already doing mentally — explicit, durable, and governed by YallaFlow, without YallaFlow ever inventing the split itself. `Agent orchestrates. YallaFlow governs.`

#### Added — Work decomposition (`src/decomposition/`)
- `yallaflow decompose propose <parent-id> --file <decomposition.json>`: once a work item reaches `PLAN_READY` (reusing the existing readiness model — no new "ready" concept), the Agent submits a structured proposal (`children: [{ key, title, type, scope, required, requirements, acceptanceCriteria, dependsOn }]`, plus optional `requirementsUniverse`/`acceptanceCriteriaUniverse`). YallaFlow validates structure, self-dependencies, unknown dependencies, and dependency cycles, and persists it — it never invents feature boundaries or performs semantic requirement splitting.
- `yallaflow decompose validate <parent-id>`: re-validates the stored proposal and reports requirements/acceptance-criteria traceability coverage (referenced, cross-cutting/duplicated — reported, not rejected, since a requirement may legitimately span several children — and unassigned, only when a universe was declared).
- `yallaflow decompose execute <parent-id>`: the one explicit, one-time boundary between planning and executing. Creates a normal, fully routed YallaFlow work item per child (own work type, scope, pinned Behavior Contract, checkpoints, verification, review, knowledge, DONE — no separate lightweight task engine), then advances the parent into its write stage. Never runs implicitly as a side effect of `propose`/`validate`.
- `yallaflow decompose status <parent-id>`: read-only decomposition state, child progress, and traceability report.
- `yallaflow progress <parent-id>`: required/optional child counts and a `✓ done / → active / ○ ready / ⊘ blocked` view, with a `completed / required` count — no misleading percentage.
- `yallaflow next <parent-id>`: reports every dependency-unblocked child; it never picks one — prioritization stays with the Agent.
- Canonical ownership model: the parent's `decomposition.yaml` is the single source of truth for the child graph (keys, requirements/AC references, `dependsOn`, `required`); each child's own `meta.yaml`/`progress.yaml`/evidence remain its own lifecycle's single source of truth (just `parent`/`decompositionKey` back-references) — no duplicated, competing state.
- A decomposed parent's `IMPLEMENTATION`-stage exit gate is replaced by "every required child is DONE" (its own `implementation` checkpoint is never meant to complete — the children are the implementation); its `VERIFICATION`/`code-review`/knowledge stages are unchanged, for a final project-level pass.

#### Added — Interaction modes & review gates (`src/behavior/interaction.js`, `src/reviews/`)
- Durable per-project interaction policy in `config.yaml` (`interaction: { profile, mode, gates }`), set at `yallaflow init [--mode autonomous|adaptive|gated]` (default **adaptive** — the developer-oriented default from PART 8). A mode only selects a *default* gate preset; any of the 8 named gates (`discovery, clarification, design, specification, plan, decomposition, implementation, verification`) can be overridden per project.
  - `autonomous`: no optional gates. `adaptive`: `specification`, `plan`, `decomposition` stop for review; routine technical boundaries proceed automatically. `gated`: every boundary stops.
  - Hard safety checks (checkpoint completion, verification evidence, knowledge review, dependency-completion for children) are never routed through the gate system and so can never be weakened by any mode.
- `yallaflow approve <work-id> --stage GATE [--note TEXT]` / `yallaflow feedback <work-id> --stage GATE --changes-requested [--note TEXT]`: durable review state (`awaiting_review` / `approved` / `changes_requested`) in `.yallaflow/work/<id>/reviews.yaml`, with full history — workflow evidence, not an authentication claim.
- A blocked transition auto-requests review the first time it's hit and reports an actionable error (e.g. `specification review is awaiting_review in the current interaction mode — awaiting approval before execution. Run \`yallaflow approve ... \`.`).
- Review freshness: a material revision to specification/plan/implementation/verification (via `checkpoint revise`, `reopen`, or a re-`decompose propose` after approval) invalidates that gate's approval — and every downstream gate in the same dependency chain — back to `awaiting_review`, with the prior approval preserved in history, never deleted.

#### Added — Agent handoff
- `yallaflow handoff [work-id]`: a single, compact, read-only report for a new agent/session with no access to prior chat history — title/parent, type/scope/stage/readiness, completed/pending/blocked skills, open questions, review gates awaiting approval, latest verification, knowledge-review status, read-only Git summary (branch, clean/dirty, changed/untracked counts — never mutated), write authorization, and next objective; for a decomposed parent, also child DONE/active/blocked/ready counts, next executable candidates, and unresolved traceability gaps. Built from the same shared resolvers `guide`/`resume` already use (`loadWorkProgress`, `evaluateReadiness`, `buildBehaviorGuidance`, `discoverGitState`) rather than a fourth lifecycle interpretation.
- `resume` → "what should I continue doing"; `guide` → "what workflow/skill behavior applies"; `handoff` → "compact complete context for another agent/session." Distinct, non-overlapping responsibilities.

#### Changed
- `yallaflow advance [work-id]` and `yallaflow verify [work-id] -- <command>` now accept an optional explicit work item, mirroring `checkpoint`/`guide`/`ready`/`resume` — required for a decomposed child to be advanced/verified without becoming the workspace's single "active" focus.
- `doctor` gained decomposition/review integrity checks: a child referencing a missing parent, a parent referencing a missing/uncreated child, a required child incorrectly considered complete (parent DONE while a required child isn't), decomposition execution started without a required approval, and a completed checkpoint whose required review isn't approved. Reports only; never auto-repairs.

#### Compatibility
- Fully additive: a work item with no `parent`, no `decomposition.yaml`, behaves exactly as in v0.3.3. No migration-on-read; existing v0.1–v0.3.3 workspaces, reopen behavior, the verification ledger, source intake, and the knowledge workflow are unaffected.
- Session-level interaction-mode overrides (a temporary "work autonomously until PLAN_READY" instruction on top of the project default) are explicitly **not** implemented this milestone — only the durable project policy is — per this milestone's own scope guidance to land the project policy first and treat session override as follow-up.

## [0.3.3-internal.1] - 2026-09-20 — Workflow Integrity & Recovery

**Internal prerelease. Not published to npm.** Closes the workflow-integrity defects (GAP-REC-001 through GAP-REC-005) surfaced by the first full human pilot, where DONE work could not be safely reopened, checkpoint revisions could leave `meta.status` contradicting the checkpoint ledger, `IMPLEMENTATION`/`VERIFICATION` could be left without their own checkpoint completed, verification evidence was overwritten on every `verify` call, and `resume <work-id>` ignored the given ID. No feature decomposition, team mode, or model/provider work is included — this milestone is entirely about making existing single-work-item state trustworthy.

#### Added
- `yallaflow reopen <work-id> --to implementation|verification|review --reason "..."`: the only supported way to reactivate DONE work. Resets the checkpoints downstream of the reopen target to `pending` (and `implementation` itself to `in_progress`), marks a freshness boundary (`meta.lastInvalidationAt`) so stale evidence can never satisfy a later completion gate, resets a completed knowledge review to pending only when reopening to `implementation`, and records the event in a new `meta.lifecycleHistory` array. Fully audit-only otherwise: no evidence, checkpoint history, or knowledge candidate is ever deleted.
- `yallaflow verify list [work-id]`: lists every recorded verification run. `evidence/verification.json` is now an append-only ledger (`schemaVersion: 2`, `runs: [...]`, ids `V-001`, `V-002`, ...); each `yallaflow verify -- <command>` appends a new run (and its own `V-00N-verification.log`) instead of overwriting the previous one.
- `yallaflow resume <work-id>` now actually inspects the given work item instead of silently falling back to the active one. Inspecting a non-active item is clearly labeled and never mutates `state/current.yaml` — `yallaflow resume` (no argument) is unaffected.
- `doctor` gained lifecycle-integrity checks: DONE with an incomplete `implementation`/`verification`/`code-review` checkpoint, a completed `verification` checkpoint with no (or stale, or failed) evidence, and DONE with an incomplete required knowledge review. Reported as actionable `FAIL` lines; never auto-repaired.
- `meta.completionHistory` records every DONE transition (timestamp + the verification run ids that satisfied it), so a work item that reaches DONE a second time preserves, rather than overwrites, the first completion.

#### Changed — workflow-integrity fixes (breaking within 0.x; see `docs/releasing.md`)
- **Stage-exit gates are now generalized, not just architectural.** Leaving the `IMPLEMENTATION`/`EXECUTION` stage now requires the `implementation` checkpoint to be `completed` (when the Behavior Contract includes it), and leaving `VERIFICATION` now requires the `verification` checkpoint to be `completed`, for every workflow — not only the architectural-feature pre-implementation chain. Reaching `DONE` additionally requires the `code-review` checkpoint to be `completed` when the contract includes it (no workflow defines a distinct `REVIEW` stage, so this is enforced at the existing `VERIFICATION → DONE` gate, alongside the pre-existing verification-evidence and knowledge-review checks).
- **`checkpoint revise` now cascades downstream.** Revising `implementation`, `verification`, or `code-review` resets whichever of the later two are `completed` back to `pending` (correction history preserved; pre-implementation design/spec checkpoint revisions are unaffected — they still only correct `meta.status` backward, matching the existing "stage vs. delivery readiness are independent" behavior). `checkpoint revise` on a `DONE` work item is now rejected with instructions to use `yallaflow reopen` instead of silently mutating completed execution state.
- Completing `verification` now also requires its evidence to postdate the most recent implementation reopen/revision (`meta.lastInvalidationAt`), and completing `code-review` now requires `verification` to already be `completed`.
- `yallaflow verify`'s console output now includes the run id (`Verification PASSED (exit 0) — V-001.`).

#### Fixed
- GAP-REC-001 (no supported reopen path) — resolved via `yallaflow reopen`.
- GAP-REC-002 (checkpoint revision could contradict `meta.status`/readiness) — resolved: revision always reconciles stage and marks a freshness boundary through one shared resolver (`core/transitions.js` + `core/workflows.js`'s generalized `requiredSkillForStage`/`stageForSkill`).
- GAP-REC-003 (incomplete IMPLEMENTATION/VERIFICATION exit gate) — resolved via the generalized stage-exit gate above.
- GAP-REC-004 (verification evidence overwritten) — resolved via the append-only verification ledger.
- GAP-REC-005 (`resume <work-id>` ignored its argument) — resolved.

#### Compatibility
- A pre-existing single-record `evidence/verification.json` (no `schemaVersion`) remains fully readable and is never rewritten by a read; it is normalized in memory to run `V-001` and only becomes an on-disk v2 ledger once a *new* `yallaflow verify` appends to it.
- Existing v0.1–v0.3.2 workspaces, DONE work, progress ledgers, knowledge, questions, and registry v2 contracts are read exactly as before — no migration-on-read, no destructive rewrite.

## [0.3.0-internal.2] - 2026-09-19 — Universal File Intake

**Internal prerelease. Not published to npm.** Closes out the file-intake architecture: one `yallaflow intake <file>` command now handles plain text, Office/OpenDocument documents, PDF, and images, instead of only the narrow plain-text set from `0.3.0-internal.1`.

#### Added
- Format detection (`src/intake/detect.js`) by content signature (magic bytes), not extension alone. A file wrongly named `.docx`/`.pdf`/`.rtf` is detected as a mismatch and preserved as generic binary rather than parsed as if it were valid.
- Extensible adapter registry (`src/intake/registry.js` + `src/intake/adapters/{text,office,rtf,pdf,image,binary}.js`): one adapter per format family; adding a format means adding a registry entry and an adapter, never a switch statement in CLI code.
- Office/OpenDocument extraction for `.docx .pptx .xlsx .rtf .odt .ods .odp`, with a structured pass for `.xlsx` (real sheet names, markdown grid tables via `src/intake/extractors/xlsx.js`) and `.pptx` (`# Slide N` sections via `src/intake/extractors/pptx.js`); `.rtf` via a small first-party control-word stripper (`src/intake/extractors/rtf.js`).
- PDF extraction (`src/intake/extractors/pdf.js`), per page (`# Page N` sections), with document title/producer metadata where present. Documented limitation: word order within a line follows the PDF content stream, not necessarily visual reading order — most noticeable for RTL scripts.
- Images (`.png .jpg .jpeg .webp .gif .bmp .tif .tiff .svg`) accepted as sources with cheap header metadata (format, dimensions for PNG/GIF/BMP/JPEG/SVG where trivial to read). No OCR or vision understanding is performed or claimed.
- Generic binaries, recognized-but-not-yet-implemented `.odg`/`.epub`, and dangerous containers (`.zip .tar .gz .tgz .7z .rar`, never auto-unpacked) are now accepted as `original-only` sources instead of being rejected.
- Graceful degradation: a corrupt file of an otherwise-supported format, or a file over the extraction size limit, is preserved as `original-only` with a printed warning and a reason recorded in `metadata`, instead of failing the whole intake or silently truncating.
- `yallaflow intake <file> [<file> ...] [--title TITLE]` accepts multiple sources in one command; `yallaflow intake add <work-id> <file> [<file> ...]` attaches sources to an existing pending or routed work item. Chosen over a recursive `intake-dir` command as the simpler, safer public UX (no hidden-file/`.git`/`node_modules` traversal rules to get right).
- `yallaflow source show <id> --content` now explains "no text representation is available" for `original-only` sources instead of dumping binary bytes; `yallaflow source list`/`show` and `guide`/`resume`/`status` display detected format and content availability (`native text` / `extracted text available` / `original preserved, no text extracted`).

#### Changed
- `source.json` schema bumped to v2: adds `detectedFormat` and `contentAvailability`; splits `original` (path/sha256/sizeBytes of the preserved file) from `representation` (path/sizeBytes of `extracted.txt`, present only when `contentAvailability` is `extracted`). v1 records from `0.3.0-internal.1` remain fully readable — `loadSourceText()` abstracts the version difference away from display code — and are never migrated or rewritten.

#### Security
- No macro, embedded-script, or OLE-object execution; no external link/content fetching; archives are never auto-unpacked.
- Zip-based formats (`.docx/.pptx/.xlsx/.odt/.ods/.odp`) are read through `yauzl` with an entry-count cap and a cumulative decompressed-byte cap, refusing to continue rather than risking a decompression bomb.
- Every stored file name is validated against path traversal (`assertSafeSourceName`, `assertWithinDirectory`) before it is ever used to build a filesystem path.
- PDF parsing runs pdfjs-dist with `isEvalSupported: false`, no worker thread, no font loading, and no auto-fetch, and never touches its sandbox/scripting module — embedded PDF JavaScript is never evaluated.
- A hard-coded `Promise.withResolvers` shim (not a dependency) lets the patched pdfjs-dist major version run on our documented Node ≥20 baseline; see "Parser decisions" below for why the version matters.

#### Parser decisions

New runtime dependencies (all MIT-licensed except pdfjs-dist, which is Apache-2.0):

| Package | Version pinned | Why |
| --- | --- | --- |
| `officeparser` | `5.2.2` (exact) | Broadest single library covering `.docx/.pptx/.xlsx/.odt/.ods/.odp` text extraction cleanly, including correct Arabic/Unicode handling (verified against a real Arabic DOCX). Pinned below its `6.x`/`7.x`/`8.x` lines deliberately: those versions add `tesseract.js` (OCR) as a **hard**, non-optional dependency — a heavyweight addition this release explicitly declines to introduce without separate justification (per the milestone brief). `5.2.2` has no OCR dependency. |
| `pdfjs-dist` | `6.3.289`, forced via a package.json `overrides` entry | `officeparser@5.2.2` declares `pdfjs-dist: ^5.3.31` for its own (unused-by-us) PDF path. That range resolves to a version affected by [GHSA-hq66-cqwq-w95j](https://github.com/advisories/GHSA-hq66-cqwq-w95j) — arbitrary JavaScript execution on a malicious PDF (high severity) — which is unacceptable given "never execute embedded scripts." `6.3.289` is patched. Since `officeparser`'s own PDF code path is incompatible with pdfjs-dist 6.x's API (verified directly — it throws), YallaFlow never calls it; PDF intake goes through our own first-party adapter using the forced, patched version instead. The override means only one (patched) pdfjs-dist copy is ever installed. |
| `@xmldom/xmldom` | `^0.8.10` | Already a transitive dependency of `officeparser`; depended on directly for our own `.xlsx`/`.pptx` structured extraction (parsing `workbook.xml`/`sheetN.xml`/`slideN.xml`). Mature, MIT, no known advisories. |
| `yauzl` | `^3.1.3` | Already a transitive dependency of `officeparser`; depended on directly, with our own entry-count/decompressed-size caps, for the same structured extraction. Mature, MIT, no known advisories. |

**Evaluated and explicitly not adopted:** `file-type` (for our own format-signature detection) — the version range compatible with the rest of this dependency tree carries a moderate-severity DoS advisory ([GHSA-5v7r-6r5c-r473](https://github.com/advisories/GHSA-5v7r-6r5c-r473), an infinite loop on malformed ASF/WMV input). `officeparser` still depends on it internally for its own Buffer-input format sniffing (verified this still fails safely — a corrupted/mismatched buffer produces a clean error, not a hang), so the advisory remains in the dependency tree (`npm audit` reports it) but is never reached by code this project calls directly: our own format detection (`src/intake/detect.js`) is a small, first-party magic-byte check covering only the specific formats this project supports, deliberately avoiding the vulnerable range for anything we invoke ourselves.

**Runtime note:** `pdfjs-dist@6.x` declares `engines.node: >=22.13.0` and uses `Promise.withResolvers` natively; this repository's baseline is Node ≥20, so `src/intake/extractors/pdf.js` applies a minimal, well-known polyfill for that one method. `npm install` prints an `EBADENGINE` warning as a result — expected, non-blocking, and verified working on Node 20.19 throughout this milestone's testing and dogfooding.

## [0.3.0-internal.1] - 2026-09-19 — File Intake Foundation

**Internal prerelease. Not published to npm.** The first v0.3 capability: a coding agent (or human) with an existing requirements file no longer has to paste it into a prompt.

#### Added
- Intake Adapter boundary (`src/intake/`): a source (today, a local file) is turned into a provider-neutral Normalized Intake Contract — `{ sourceType, sourceName, contentType, rawText, capturedAt, metadata }` — independent of workspace storage and routing, so a future tracker/message adapter can produce the same shape.
- `yallaflow intake <file> [--title TITLE]`: reads a local file, copies it byte-for-byte into `.yallaflow/sources/SRC-####/`, records a validated `source.json` (content type, capture timestamp, SHA-256 checksum, linked work IDs), and creates a pending work item referencing it via `meta.sources` (an array — a work item is never structurally limited to one source). Supported types: `.md`, `.txt`, `.json`, `.yaml`, `.yml`, `.csv`; anything else is rejected with a clear, literal list — never a silent guess.
- `yallaflow source list` and `yallaflow source show <id> [--content]` for inspecting captured sources.
- `guide`, `resume`, and `status` show a `Source:` line whenever a work item has one, before and after routing.
- Re-ingesting identical content never overwrites a prior source (a new `SRC-####` is always allocated), with a checksum-match warning printed instead.
- `yallaflow doctor` reports how many sources are present, tolerating an absent `sources/` directory.

#### Compatibility
- `yallaflow start "<text>"` is completely unchanged; `createPendingIntake`'s new `options` parameter is additive and optional.
- Workspaces without a `sources/` directory remain fully valid; no read command (`doctor`, `source list`, `guide`, `resume`, `status`) ever creates it — only `yallaflow intake` does, lazily, on first use.

## [0.2.0-internal.1] - 2026-09-19 — Internal Pilot Baseline

**Internal prerelease. Not published to npm.** This is the reproducible baseline handed to the human internal pilot after Core froze and passed its standalone engineering dogfood. It brings together: Adaptive Spec-Driven Development with provider-agnostic work-type/scope routing; a versioned Skill Registry and pinned Behavior Contracts; a dedicated `specification` behavior distinct from design and planning; a structured questions ledger for business and architecture decisions; durable skill checkpoints with audited correction history; a delivery-readiness model (`SPEC_READY` / `PLAN_READY` / `DONE`) kept independent of workflow stage; verification gates; `resume`; knowledge promotion and ADRs; and backward-compatible handling of every earlier workspace shape (v0.1 through v0.2.5). Milestone-level detail below.

### v0.2.6 — Core Freeze & Release Readiness

No runtime changes. This milestone synchronized public documentation with the accepted v0.2.5 runtime and established release/versioning policy ahead of publishing.

#### Changed
- Rewrote `README.md` and `docs/architecture.md` to document the specification skill, structured questions/decision ledger, checkpoint revision and history, and the delivery readiness model (`SPEC_READY` / `PLAN_READY` / `DONE`).
- Added a canonical domain-terminology reference to `docs/architecture.md`.
- Updated `docs/roadmap.md`: corrected a stale, never-implemented "optional `yf` CLI alias" claim under v0.2; added the v0.2.6 entry; reframed v0.3 as "Real-World Intake & Agent Integration" with concrete planned themes.
- Updated `CONTRIBUTING.md` with principles covering the specification skill, questions ledger, checkpoint correction/history, and readiness model.
- Updated `resources/agents/claude/README.md` and `resources/agents/codex/README.md` to reference `yallaflow question` and `yallaflow ready`.

#### Added
- `docs/releasing.md`: versioning model (package vs. Skill Registry vs. knowledge-policy vs. workspace-schema versions) and a maintainer release checklist.
- This file.

### v0.2.5 — Core Revision & Specification Layer

Findings from a standalone greenfield dogfood run against v0.2.4 drove this revision. All items below are implemented and covered by the automated test suite.

#### Added
- Dedicated, read-only `specification` skill (capability `specify`), distinct from design and planning, added to Skill Registry v2 and to the architectural-feature Behavior Contract between `design-exploration` and `implementation-planning`.
- Stage-gated lifecycle: a workflow stage can only be exited once the checkpoint it requires is `completed`, closing the previously independent drift between workflow stage and checkpoint state.
- Audited checkpoint correction: `yallaflow checkpoint revise <work-id> --skill SKILL --status pending|in_progress|blocked --reason TEXT`, appending a `{ skill, from, to, reason, changedAt }` entry to the progress ledger's history. A correction can move the workflow stage backward without discarding other completed checkpoints.
- Structured, work-scoped decision ledger: `.yallaflow/work/<id>/questions.yaml`, with `yallaflow question add|list|answer|resolve`, `business`/`architecture` categories, and a `material` flag that blocks specification/plan readiness while open.
- Delivery readiness model: `yallaflow ready [work-id]` reports `SPEC_READY`, `PLAN_READY`, or `DONE` readiness derived from checkpoint and question state, independent of workflow stage. `yallaflow advance` now explains exactly which checkpoint or unresolved decision is blocking a transition instead of failing silently.
- Knowledge source distinction: `yallaflow knowledge propose --source design-spec|implementation-runtime`. `design-spec` knowledge may be reviewed and promoted at a stable `SPEC_READY`/`PLAN_READY` endpoint without implementation verification evidence; `implementation-runtime` knowledge still requires the normal verification gate.
- Concise work titles: `yallaflow route ... --title "<title>"`, shown in `status`/`resume`/`guide` instead of the full raw request. The raw request remains preserved unmodified.
- Namespace `--help` for `checkpoint`, `question`, and `knowledge`.

#### Changed
- Skill Registry bumped to version 2 (9 built-in skills). Work routed before this change keeps its pinned registry v1 contract unchanged.

### v0.2 — Behavior Engine

#### Added
- Agent-supplied intent + scope routing contract, with durable, auditable routing decisions.
- Deterministic workflow policy resolver mapping work type + scope to required capabilities.
- Versioned Skill Registry and Behavior Contracts pinned to routed work items.
- Deterministic behavior guidance (`yallaflow guide`) and write-authorization gates.
- Durable skill checkpoints (`yallaflow checkpoint`) and resumable progress (`yallaflow resume`).
- Work-scoped evidence references and local execution rulings.
- Formal transition validator (`yallaflow advance`) and a structured verification-evidence schema (`yallaflow verify`).
- Explicit knowledge candidates, review, traceable context promotion, and ADR creation (`yallaflow knowledge`).
- Agent behavior scenario tests.

### v0.1 — Foundation

#### Added
- Initial CLI: `init`, `start`, `feature`, `bug`, `investigate`, `change`, `status`, `resume`, `doctor`.
- Greenfield/brownfield workspace model with deterministic repository bootstrap hints.
- Persistent project memory and work registry under `.yallaflow/`.
- Work ledgers and a read-only investigation guard.
- Package-owned workflow contracts.
