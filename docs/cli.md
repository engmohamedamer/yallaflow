# CLI Reference

YallaFlow 1.0.0. Every command also answers `--help` / `-h` (at any position, including sub-actions such as `yallaflow knowledge propose --help`) without changing any state. `[work-id]` defaults to the active work item.

## Workspace

| Command | Purpose |
|---|---|
| `yallaflow init [--name NAME] [--type greenfield\|brownfield] [--mode autonomous\|adaptive\|gated]` | Create `.yallaflow/`. Type is detected from the bounded repository inventory when omitted (Brownfield: a recognized manifest plus at least one recognized source file, at least 10 recognized source files, or meaningful container/CI configuration; a bare `.git` or a manifest alone is Greenfield); `--type` overrides. A new Brownfield init writes repository hints for the meaningful container/CI files the inventory found (Dockerfile, Docker Compose, CI, grouped by kind with paths) and a labelled init-time snapshot of nested manifest framework hints into `context/tech-stack.md` (not approved project memory). Mode defaults to `adaptive`. Refuses to overwrite an existing, legacy `.projectflow/`, or Git-tracked-but-missing workspace. Also installs the thin agent bootstrap for both first-party agents (CLAUDE.md, AGENTS.md) through the same installer as `agent setup`: existing content kept, only the managed block added; refuses with nothing written when a block is hand-edited, newer, or malformed; rolls back the workspace and agent files if installation fails. |
| `yallaflow status` | All work items, stages, write access; warns if `AGENT.md` predates the installed agent contract. |
| `yallaflow doctor` | Read-only integrity report: workspace files, ledgers, lifecycle consistency, project-context ledger, projection drift, source checksums, reconciliation plans and lineage, legacy sections presented as current truth, delivery state (requirement/criterion references, convergence findings and evidence, impact revisions, a DONE or completed-convergence state the recorded findings never supported). Freshness (including convergence evidence that changed after it was recorded), agent-contract and bootstrap-block, hand-edited legacy sections, work.md lifecycle-record drift, and Git-tracking notes are warnings. Exit code 1 on structural failures. |
| `yallaflow brief` | Fresh-agent orientation, read-only and project-first (at most 45 lines). **Project:** current-fact text in fixed area order and caps (Project 3, Tech Stack 3, Architecture 3, Database 2, Integrations 2, Environments 2, Conventions and Business Rules a count plus one sample), fact-ID order, summaries on one line (≈160 code points); **NEEDS CARE** (up to 5) — facts that are unresolved, disputed, MAY_BE_STALE, or STALE_EVIDENCE, i.e. mechanically known state/freshness, not a risk assessment; without project memory, the inventory headline and the baseline step. **Work:** active and most recent work, delivery line, sources, legacy reconciliation. **YallaFlow:** package, agent contract, bootstrap blocks, integrity. Then the primary next concern and the command to run next. |
| `yallaflow inspect` | Read-only, bounded, deterministic repository inventory (text only; works without a workspace; writes and persists nothing). Classification with reasons; Git presence; scan bounds and truncation; manifests at any depth within bounds with framework/version hints (`@angular/core`, `react`, `vue`, `next`, `@nestjs/core`, `vite`, `laravel/framework`, `yiisoft/yii2`, Spring Boot) — a major version only when the declared version is a literal; recognized source-file counts; documentation candidates in the formats intake supports, each with its intake handling (preserve-only formats marked), listed but never read; container/CI configuration; one next action (`init`, `baseline start`, the next baseline step, or `brief`). |
| `yallaflow upgrade status` | Read-only upgrade assessment: installed version, legacy structures, agent contract, canonical and pending legacy facts, reconciliation progress, sources, work history, integrity, Git durability, recommended next action. |
| `yallaflow upgrade plan` | The ordered upgrade steps as deliberate commands. Never migrates or repairs anything itself. |
| `yallaflow health [--json]` | (1.5.5) Read-only project health check. One answer — **Healthy**, **Update available**, **Repairable**, **Needs manual review** or **Unsafe to update** (the most serious finding wins) — with a next step for each finding. Checks the agent contract and bootstrap blocks (outdated, missing, edited by hand, malformed, from a newer YallaFlow), links inside `.yallaflow/` or at managed paths that leave the project or dangle, project/version and memory-schema compatibility, doctor's integrity checks (work history, ledgers, project memory, sources, evidence links), projection drift, legacy context waiting for reconciliation, and an interrupted refresh. Writes nothing, takes no lock. Exit code 1 for *Needs manual review* or *Unsafe to update*. Schema `yallaflow.health/1`. See [`updating-projects.md`](updating-projects.md). |
| `yallaflow refresh check\|preview\|apply\|restore\|backups` | (1.5.5) **Check for updates**, **Preview changes**, **Refresh YallaFlow integration**. Only `.yallaflow/AGENT.md` and the `AGENTS.md`/`CLAUDE.md` bootstrap blocks, and only text YallaFlow can prove it wrote (hash-recorded block, or a known generated template); text outside the blocks is never changed. A hand-edited block needs `--resolve FILE=keep\|preserve`; a newer, malformed or linked file is refused; any of these stops the refresh before anything is written. `apply` backs up every file first (`.yallaflow/local/backups/`), verifies afterwards, and is idempotent; `--add-missing` also adds a bootstrap block that is not set up. `restore [backup-id]` undoes a refresh (refused for a file changed since). `check`, `preview` and `backups` are read-only. Never runs Git. |
| `yallaflow branches [--json]` | (1.5.5) Read-only **Branch Health** for a promotion flow such as `feature/* → dev → qc → prod` with hotfixes `prod → hotfix/* → prod`. For each step: *Up to date*, *Ready* (Git expects no conflict; fast-forward noted), *Sync first* (the next branch has changes this one lacks) or *Potential conflict* (files listed). Also: production changes missing from earlier branches (cherry-picks recognised) with a back-merge conflict preview, `hotfix/*` branches missing downstream, local branches ahead of / behind / diverged from their upstream, and how old the last fetch is. Suggestions are printed, never run. Never merges, cherry-picks, rebases, resets, checks out, fetches or pushes; the conflict preview uses `git merge-tree` with a temporary object store (Git 2.38+). A clean preview is not proof that a promotion is safe to deploy. Works in any Git repository; the flow is detected from branch names unless configured. Schema `yallaflow.branches/1`. |
| `yallaflow branches configure --flow dev,qc,prod [--hotfix PATTERN] [--remote NAME]` · `--clear` | (1.5.5) Save the flow in `.yallaflow/config.yaml` (`branches` block; older YallaFlow versions ignore it). |
| `yallaflow --version` | Package version. |
| `yallaflow overview [--json]` | (1.4.0) Read-only. The project itself: project-understanding state and the request to give your agent, approved memory facts (purpose, architecture, stack, data, integrations) with confidence and freshness, memory counts, the technology stack from repository evidence (each entry `declared`, `detected` or `inferred`, with its file), modules by manifest folder with lockfile conflicts, and inventory coverage. Never reads `.env` files or compose `environment` values, never runs anything. Schema `yallaflow.overview/1`. |
| `yallaflow intelligence [--json]` | (1.6.0) Read-only, derived from code on every call and never stored. Modules grouped by source root (detected from the folder layout, not business domains), dependencies between them from import statements (JavaScript/TypeScript, Python, PHP with composer PSR-4, Go), each edge labelled `detected` with sample files; declared dependencies with whether any source file imports them; datastores, caches, queues, search and integrations detected from known packages; facts linked to modules by their evidence paths. Reads only source-extension files (capped at 8,000 files and 256 KB each); skips ignored directories, test fixtures and symbolic links; never reads `.env`. Schema `yallaflow.intelligence/1`. |
| `yallaflow history plan\|import\|list\|show\|map\|remove` | (1.4.0) Work-history reconciliation for diverged branches. `plan` is a read-only dry-run. `import` preserves the other side's colliding records byte-identically under their original IDs in `.yallaflow/lineages/<label>/`, atomically and idempotently, never overwriting. `map` records a verified identity mapping, and `remove` is the rollback. See [`history.md`](history.md). |
| `yallaflow new catalog\|recommend\|plan\|show\|list\|create\|discard` | (1.4.0) New Project Wizard. You review a plan (destination, pinned official generator, exact commands with their network and install effects, expected structure), then confirm with `create --confirm <hash prefix>` (the console confirms with the full plan hash). `plan` also takes `--description`, `--requirements`, `--environment docker|local|later`, `--git` and `--attachment SHA256:SIZE:NAME`. Generation is staged and moved only into an absent destination. Then come Core `init` with wizard provenance (Greenfield; generated code not reviewed) and a first work item. See [`new-project.md`](new-project.md). |
| `yallaflow runtime status\|suggest\|analyze\|plan\|review\|add\|remove\|trust\|start\|stop\|restart\|logs` | (1.4.0; `start --all` since PF-0069; `analyze`, `plan show\|propose\|save\|discard`, `review`, `--confirm-shared` since PF-0072) Local development services from the reviewed `.yallaflow/runtime.yaml` (personal overrides in `.yallaflow/local/runtime.yaml`). A service runs only after `trust`, which is renewed after any change. Argv only, a minimal environment plus named variables, and stop only for processes YallaFlow started and can identify. `--json` output uses schema `yallaflow.runtime/1`. `analyze` is read-only and stores a plan; `plan save` writes untrusted definitions (a person only); trust is separate; Stop never stops shared infrastructure without `--confirm-shared`. See [`runtime.md`](runtime.md). |
| `yallaflow snapshot [--json]` | Read-only. Every work item's place in the flow: the five stations (Understand, Decide, Change, Verify, Remember) with their real stages and checkpoints as steps, state (`new`, `active`, `you`, `fail`, `paused`, `done`), completion %, the blocker, the next valid action, the latest verification, and recorded timestamps. Stations and completion are evidence-aware: Verify finishes only with a fresh successful run and, where required, current convergence, and nothing short of DONE reaches 100%. Without `--json` it prints a short summary. Schema `yallaflow.snapshot/1` (`resources/schemas/`). |
| `yallaflow work show <work-id> [--json]` | Read-only. One item's full detail: the request, sources, checkpoints with summaries and times (each with its station), revisions and reopens, questions, requirements, acceptance criteria with convergence status and evidence, verification runs, knowledge review, and decomposition children. Schema `yallaflow.work/1`. |
| `yallaflow console [--port N] [--no-open] [--project DIR]... [--poll] [--read-only]` | A local web console on `127.0.0.1` (per-run token; Ctrl-C stops it). It shows the flow, work items, delivery evidence, attachments, worktrees, and insights. Its one action is Create Work, which runs `start --keep-active`, `route` and `intake add`. `--read-only` turns creation off. See [`console.md`](console.md). |
| `yallaflow console --agents` | (1.3.0) Enable the Agent Workspace: Codex managed sessions on your ChatGPT login. Cannot be combined with `--read-only`. See [`agents.md`](agents.md). |
| `yallaflow agents detect` | (1.3.0) Read-only: whether Codex and the Codex ACP adapter are installed, and their versions. |
| `yallaflow console add [DIR]` · `console remove DIR` · `console list` | The console's saved project list: a user-level file (mode 0600), never inside a repository. It holds folder paths only. |
| `yallaflow doctor --clear-lock` | Removes a stale workspace lock: its holder is gone, or it is unreadable after 30 s, or it is an hour old and its holder cannot be identified. It never removes a lock held by a process positively identified as alive. |

**JSON contract.**
- `snapshot --json` and `work show --json` print exactly one JSON document. A work item whose records fail validation is listed under `invalid` (`{id, title, code: "WORK_ITEM_INVALID", message}`) instead of `items`, never counted, and `work show` on it fails with `WORK_ITEM_INVALID`. `openCompletion` is the average completion of open items (`null` when none is open).
- A failure is `{"error":{"code":"…","message":"…"}}` with exit code 1 (for example `WORK_NOT_FOUND`).
- Each document names its `schema`. Within a schema version, fields are only added; a breaking change gets a new schema version.

**Workspace lock (1.2.0).**
- Every command that can write `.yallaflow/` holds `.yallaflow/local/lock` while it runs.
- Read-only commands, dry runs, `init`, help and the console never take it. `verify` takes it only to record a finished run. `intake ticket --fetch`, `inbox` and `tracker` take it only around their writes, never during network calls.
- A writer that finds the lock taken waits up to 60 s (`YALLAFLOW_LOCK_TIMEOUT_MS`), then stops, names the holder, and changes nothing.
| `yallaflow finish [work-id] [--verbose]` | The Agent's completion protocol, read-only: may the developer be told the work is ready to push? Checks lifecycle (DONE), workspace integrity, project compatibility, and — in a Shared Project — whether shared memory changed under the work's staged knowledge. Default output is developer language with no internal IDs (`Implemented and verified. … Ready to push.`); exact steps for the agent follow only when not ready; `--verbose` adds the audit (work, verification, memory base, staged/integrated knowledge). Exit code 1 when not ready. Never commits or pushes. |

In a Shared Project (`config.yaml` `yallaflow.minimumVersion`), every state-changing command first checks the installed version and stops with `Installed: … · Project requires: >= … — INCOMPATIBLE` and no change; read-only orientation and integrity commands still run.

## Project understanding and discovery purpose

| Command | Purpose |
|---|---|
| `yallaflow baseline start [--objective TEXT] [--preserve TEXT]... [--focus TEXT]...` | Start (or resume) the Brownfield baseline, optionally with a discovery lens: what the understanding is for, what must be preserved, and where to go deeper. Prints the canonical core coverage. |
| `yallaflow purpose set [work-id] --objective TEXT [--mode bootstrap\|intent\|freshness] [--preserve TEXT]... [--focus TEXT]...` | Record or replace (with history) a work item's discovery purpose in `work/<id>/purpose.yaml`. Work intent only — never promoted into project memory. |
| `yallaflow purpose show [work-id]` | Show it. |

`brief`, `status`, and `guide` report `PROJECT_UNDERSTANDING_REQUIRED` for an existing (Brownfield) project without approved understanding. **Pre-baseline engineering gate (internal.4):** until the baseline is approved — including while a draft awaits review — `start "<request>"`, the direct work commands (`feature`, `bug`, `investigate`, `change`, `refactor`, `release`), `intake <file>` for new work, and `route` refuse with `PROJECT_UNDERSTANDING_REQUIRED` (exit 1), create nothing, and print the NEXT VALID ACTION — `yallaflow baseline start --objective "<the request>"`, or the current baseline step. Read-only orientation (`brief`, `inspect`, `status`, `doctor`, `agent status`, `context` reads, `source` reads, `skill`), the baseline lifecycle, and `intake add <baseline-id>` stay available. Work that already existed (created by an earlier release) still cannot enter or continue an application-writing stage (`advance` and `reopen --to implementation` refuse; write access reports NOT AUTHORIZED). After `baseline approve`, the original request (the baseline objective) is named as the next work — by `baseline approve` and by `brief` until a later work item exists. Greenfield projects and Brownfield projects with approved understanding are never scanned or gated.

## Shared Projects

See [`shared-projects.md`](shared-projects.md).

| Command | Purpose |
|---|---|
| `yallaflow shared enable [--integration-branch BRANCH] [--dry-run]` | One-time, explicit maintainer step. Inspects and explains (Git tracking, project understanding, memory health and schema, integration branch from `origin/HEAD` or `init.defaultBranch` when locally available — otherwise required, agent adapters, source sizes, required version), refuses an unhealthy or non-Git workspace, then writes `config.yaml` schema v2, `.yallaflow/.gitignore` (`local/`), and moves the active-work pointer to `.yallaflow/local/`. Never commits or pushes. |
| `yallaflow shared status [--verbose]` | Read-only: integration and current branch, version requirement, actor (from `git config`), memory fingerprint, open work and pending integrations in this checkout, integrity. Never claims to see unfetched or unmerged branches. |
| `yallaflow shared check` | Provider-neutral, read-only CI gate (exit code 1 on failure; no network, no LLM): doctor integrity plus Shared Project integrity, and whether every pending memory delta integrates safely against the checked-out memory. |
| `yallaflow shared integrate [--dry-run] [--verbose]` | The one canonical memory integration boundary — integration branch only (`--dry-run` previews anywhere). Applies every safe staged update in one atomic, deterministic ledger write; holds blocked ones (changed referenced fact, competing updates) for reconciliation (exit code 1). Idempotent. Never commits. |

In a Shared Project, `yallaflow knowledge promote` stages a reviewed context candidate as the work's memory delta (on the integration branch it integrates immediately); work and source IDs are branch-safe (`PF-<tag>-####`, `SRC-<tag>-####`).

## Intake and routing

| Command | Purpose |
|---|---|
| `yallaflow start ["<request>"]` | Without text: show intents. With text: create a pending, unclassified work item preserving the raw request. |
| `yallaflow start --keep-active [--via console --request-id ID] -- "<request>"` | (1.2.0) Same, but the new item is never made active (whether or not another item is active): it is recorded as deferred, and routing or progress on it never moves the focus. `--via console` records an unverified console attestation; `--request-id` returns the item already created for that ID instead of a duplicate. The options are recognized only as leading tokens closed by `--`; without `--` every word is request text, as before. |
| `yallaflow activate <work-id>` | (1.2.0) Make the item this checkout's active work item (the explicit focus switch); prints the item it replaced. Refuses DONE or unknown items. |
| `yallaflow intake <file> [<file> ...] [--title TITLE]` | Capture files as immutable `SRC-####` sources and create one pending work item. |
| `yallaflow intake add <work-id> <file> [<file> ...] [--reason TEXT] [--via console]` | Attach sources to existing work. `--via console` (1.2.0) records that the file was attached from the console, identity not verified. `--reason` is required for DONE work (recorded as a recovered source). On delivery-convergence work whose approved intent is already fixed, it also raises a pending impact assessment (see [Delivery convergence](#delivery-convergence-and-change-impact)). |
| `yallaflow intake ticket <payload-file> --provider github\|jira\|azure-devops [--work <work-id>] [--reason TEXT] [--attachment <file>]... [--title TITLE] [--max-comments N]` | Import a tracker ticket (GitHub Issues, Jira, Azure DevOps) the agent obtained with its own integration — offline. The original payload is preserved; a rendered, bannered Markdown view carries the locators requirements cite (`[description]`, `[ac:N]`, `[comment:<id>]`). Without `--work`: a new pending work item; with it: attached like `intake add` (DONE needs `--reason`; impact when intent is fixed). A normalized ticket (`"yallaflowTicket": 1`) needs no `--provider`. Re-imports create a new source naming the previous one. See [Connected Requirements](connected-requirements-and-quality.md#connected-requirements). |
| `yallaflow inbox list [--json] [--limit N]` | 1.6.0 Tracker Inbox: approved, unclaimed tickets from the board this project is linked to (`requirements.providers["tracker-api"].boardId`, Engineering Tracker Protocol). Read-only. Without a board it refuses (`TRACKER_BOARD_REQUIRED`) and never lists every board. See [Tracker Inbox](tracker-inbox.md). |
| `yallaflow inbox show <ticket> [--source ID] [--json]` | One approved ticket of the project's board in full: description, comments (people's apart from automatic ones) and attachment names. Read-only; nothing is picked up or imported. |
| `yallaflow inbox pull <ticket> [--title TITLE] [--json]` | Pick up an approved ticket (when `writeBack` is on), import it and its attachments as sources, create a pending work item linked in `work/<id>/tracker.json`, and note it on the ticket. Refuses an unapproved, archived, already claimed, or already pulled ticket, and a ticket from another board (`TRACKER_BOARD_MISMATCH`); a failure after the claim releases it. |
| `yallaflow tracker sources [--json]` | This project's ticket sources (`requirements.sources[]` and the legacy `providers["tracker-api"]` entry) with their state on this computer: ready, needs-token, needs-scope or invalid. Read-only; never prints a token. |
| `yallaflow tracker map <board link \| board id> [--source ID] [--json]` | Link this project to one tracker board. Checks the board with your own token, then writes only `requirements.providers["tracker-api"]` (`baseUrl`, `boardId`, `writeBack`) in `config.yaml`, shared with the team. Never writes a token. |
| `yallaflow tracker connect <Jira site> --provider jira --email EMAIL` | Save your Jira Cloud sign-in (the API token is read from stdin) after checking it with Jira's account call. User-level file, mode 0600; never in the project. `tracker disconnect --provider jira` removes it and leaves a Tasks Sys token alone. |
| `yallaflow tracker map <Jira project key \| link> --provider jira [--source ID] [--ready-status NAME] [--in-progress-status NAME] [--in-review-status NAME] [--done-status NAME] [--assign-on-pull true\|false] [--json]` | Make a Jira project this project's ticket source. Checks the project and the ready status with your account, then writes a `provider: jira` entry in `requirements.sources`. Never writes a credential. See [Tracker Inbox](tracker-inbox.md#jira-cloud). |
| `yallaflow tracker status\|sync\|comment\|transition\|release <work-id> …` | Write-back to a pulled ticket: `sync` comments the outcome (DONE → moves to `doneState`; closed → releases), never posting an unchanged state twice; `comment --body`, `transition --state in_progress\|in_review\|done`, `release --reason`. Every attempt is recorded in `tracker.json`; a tracker failure never changes the work item. |
| `yallaflow operation <title> --scope bounded\|architectural` | 1.6.0: route an approved change to shared or production data. Stages INTAKE → PRECHECK → PLAN → EXECUTION → VERIFICATION → DONE; the plan review is always human; skill `data-operation`. |
| `yallaflow intake ticket <ref> --fetch [--attachments] [--work <work-id>] …` | The only command that uses the network: read-only `GET` to the tracker API, credentials from environment variables only (`GITHUB_TOKEN`/`GH_TOKEN`, `JIRA_EMAIL`+`JIRA_API_TOKEN` or `JIRA_PAT`, `AZURE_DEVOPS_EXT_PAT`), never stored. Refs: `github:owner/repo#N`, `jira:KEY-N`, `ado:org/project#N`, `tracker:N` (the configured Engineering Tracker, token from its `tokenVariable` or your saved connection), or the ticket URL. `--attachments` downloads attachments as their own sources. |
| `yallaflow source list` · `yallaflow source show <source-id> [--content]` | Inspect sources, their linked work, and (optionally) available text. |
| `yallaflow request revise <work-id> --text TEXT --reason TEXT` | Correct a request before work starts (unrouted or untouched INTAKE); history is kept. |
| `yallaflow route <work-id> --type TYPE --scope SCOPE --confidence LEVEL --reason REASON [--title TITLE]` | Apply the agent's classification: pins the Behavior Contract, workflow, read-only and knowledge policy. |
| `yallaflow feature\|bug\|investigate\|change\|refactor\|release "<title>" --scope SCOPE` | Direct classified work through the same path as `start` → `route`. `--scope` is required; nothing is created without it. |

Types: `feature`, `bug`, `investigation`, `change`, `refactor`, `release`. Scopes: `spike`, `bounded`, `architectural` (not every pair is supported, e.g. no `feature` spike). Confidence: `low`, `medium`, `high`.

## Behavior and progress

| Command | Purpose |
|---|---|
| `yallaflow guide [work-id]` | Pinned contract, skill progress, write authorization, open questions, and CURRENT OBJECTIVE / BLOCKER / NEXT VALID ACTION. Read-only. |
| `yallaflow skill <skill-id>` | Package-owned instructions for a skill. |
| `yallaflow checkpoint [work-id] --skill SKILL --start` | Mark a skill in progress. |
| `yallaflow checkpoint [work-id] --skill SKILL --complete --summary TEXT [--evidence REF ...]` | Complete a skill. |
| `yallaflow checkpoint [work-id] --skill SKILL --status pending\|in_progress\|completed\|blocked [--summary TEXT] [--evidence REF]` | Explicit status (blocked requires a summary). |
| `yallaflow checkpoint revise [work-id] --skill SKILL --status pending\|in_progress\|blocked --reason TEXT [--summary TEXT]` | Audited correction; refused on DONE work. |
| `yallaflow checkpoint [work-id] --ruling DECISION --ruling-reason WHY --cost-if-wrong IMPACT` | Record a task-local ruling. |
| `yallaflow advance [work-id]` | Move to the next stage if every gate is satisfied; otherwise explain the blocker. Reports the next valid action. |
| `yallaflow ready [work-id]` | Delivery readiness: `SPEC_READY`, `PLAN_READY`, `DONE`. |
| `yallaflow resume [work-id]` | What to continue. With an ID: read-only inspection, active work unchanged. |
| `yallaflow handoff [work-id]` | Compact, read-only context for another agent or session. |
| `yallaflow work hold <work-id> --reason TEXT [--accept-minimum-version 1.4.0]` · `work resume <work-id> [--note TEXT]` · `work close <work-id> --outcome cancelled\|superseded\|duplicate --reason TEXT [--by <work-id>] [--accept-minimum-version 1.4.0]` | (1.4.0) Lifecycle status, separate from the stage: put work on hold and resume it unchanged, or close it without delivery (never DONE). The first hold/close asks to confirm that the project will require YallaFlow >= 1.4.0. See [`guide.md`](guide.md#on-hold-and-closed-work-140). |
| `yallaflow work label <work-id> [--add NAME]... [--remove NAME]... [--json]` | Groups: short labels that keep similar work together for review and testing (for example every attendance task). Stored in the work item and shared through Git. Names match without regard to case, are limited to 40 characters, and an item can be in at most 10 groups. A group never changes a stage, so it can be set on held, closed and DONE work. Without flags it lists the item's groups. |
| `yallaflow reopen <work-id> --reason TEXT` | (1.4.0) Reopen **closed** work at its preserved stage, audited. |
| `yallaflow reopen <work-id> --to implementation\|verification\|review --reason REASON` | Reactivate DONE work auditably. Resets the post-implementation chain from the target (implementation → verification → delivery-convergence → code-review); evidence and convergence history are kept, and reopening to implementation or verification makes them stale. Reopening to review resets only code review and leaves verification and convergence current. |

`yallaflow skill <skill-id> [--work <work-id>]` prints the exact, immutable instruction version a work item's Behavior Contract pinned (default: the active work item when it pins the skill; otherwise the installed registry). For an on-demand skill it prints the installed version for any routed work item (any stage, DONE included) without changing it.

Skills (Skill Registry v9): `context-discovery`, `requirement-clarification`, `design-exploration`, `specification`, `implementation-planning`, `systematic-debugging`, `implementation`, `verification`, `delivery-convergence`, `code-review`, `repository-baseline`, `context-reconciliation`; on-demand (never part of a workflow, used only on request): `requirement-import`, `ai-qc`, `smart-demo`. Work pinned to an earlier registry version keeps its recorded skills.

## Verification

| Command | Purpose |
|---|---|
| `yallaflow verify [work-id] -- <executable> [args...]` | Argv mode (default, preferred): no shell, exact arguments. |
| `yallaflow verify [work-id] --shell "<command>"` | Shell mode, only when pipes/redirection/`&&` are needed. |
| `yallaflow verify [work-id] --script <path>` | Execute a script file directly. |
| `yallaflow verify list [work-id]` | Every recorded run (`V-###`), passed and failed. |

A mode is always required. Runs are appended to `work/<id>/evidence/`. Refused on DONE work. A failure after the verification checkpoint was completed returns that checkpoint to `in_progress`.

## Questions and reviews

| Command | Purpose |
|---|---|
| `yallaflow question add [work-id] --category business\|architecture --text TEXT [--proposal TEXT] [--non-material]` | Record a structured decision question. |
| `yallaflow question list [work-id]` | List questions. |
| `yallaflow question answer [work-id] --id Q-001 --answer TEXT` | Answer. |
| `yallaflow question resolve [work-id] --id Q-001 [--resolution TEXT]` | Resolve. |
| `yallaflow approve <work-id> --stage GATE [--note TEXT]` | Approve a review gate. |
| `yallaflow feedback <work-id> --stage GATE --changes-requested [--note TEXT]` | Request changes. |

Gates: `discovery`, `clarification`, `design`, `specification`, `plan`, `decomposition`, `implementation`, `verification` (plus `baseline`, managed by the baseline commands, and `reconciliation`, managed only by `context reconcile approve|feedback` — the generic `approve --stage reconciliation` is refused).

## Decomposition

| Command | Purpose |
|---|---|
| `yallaflow decompose propose <parent-id> --file <decomposition.json>` | Record the agent's child breakdown (requires `PLAN_READY`). |
| `yallaflow decompose validate <parent-id>` | Check dependencies and traceability. |
| `yallaflow decompose execute <parent-id>` | Create routed child work items. |
| `yallaflow decompose status <parent-id>` · `yallaflow progress <parent-id>` · `yallaflow next <parent-id>` | Child status, counts, and dependency-unblocked candidates. |

## Brownfield baseline

| Command | Purpose |
|---|---|
| `yallaflow baseline start` | Create (or resume) the baseline work item (read-only for application code). Prints the onboarding steps: `inspect`, `intake add` for material documents, the `repository-baseline` checkpoint, `baseline draft`, then human review and approval. Refused once a baseline is approved. |
| `yallaflow baseline draft <work-id> --file <baseline.json>` | Record facts, discovery limitations, and (optional, internal.4) declared `coverage: { "inspected": [...], "sampled": [...] }` (requires the `repository-baseline` checkpoint). Secret values are redacted before anything is persisted. |
| `yallaflow baseline status [work-id]` · `yallaflow baseline show [work-id]` | Review the draft; `status` names the next baseline step. Both print **Discovery coverage**: declared inspected and sampled areas, not-inspected/out-of-scope and unavailable limitations, unresolved facts, and how many distinct repository paths the evidence cites against the inventory — never a completeness claim. `show` also marks cited files with uncommitted working-tree changes or untracked content. |
| `yallaflow baseline approve [work-id] [--note TEXT]` | Promote facts into the project-context ledger. Only on the developer's explicit approval: the Agent presents the draft, and when the developer approves in the conversation it records that approval here with `--note` (their words); it never approves on its own judgment. No interaction mode approves automatically. |
| `yallaflow baseline feedback [work-id] --changes-requested [--note TEXT]` | Request changes. |

## Project knowledge and memory

| Command | Purpose |
|---|---|
| `yallaflow knowledge propose [work-id] --kind KIND --source design-spec\|implementation-runtime --summary TEXT --evidence REF [...]` | Propose a candidate. Optional: `--supersedes\|--reconfirms\|--disputes\|--retires CTX-####`, `--confidence confirmed\|inferred\|unresolved`, `--provenance repository\|runtime\|user-confirmed`; for `--kind decision`: `--context --decision --reason --cost-if-wrong` or `--from-ruling N`. |
| `yallaflow knowledge list [work-id]` | Candidates and review status. |
| `yallaflow knowledge promote [work-id] --candidate ID` | Promote into project memory (or an ADR). |
| `yallaflow knowledge reject [work-id] --candidate ID --reason TEXT` | Reject. |
| `yallaflow knowledge review [work-id] --none` | Record that no durable knowledge was found. |
| `yallaflow knowledge session start [--title TEXT] [--fact CTX-####]... [--new] [--json]` | Reuse the open knowledge review session or create one (a `knowledge-review` work item that never takes the active work item). Prints `Created PF-…` or `Using review session PF-…`. |
| `yallaflow knowledge session add <session> --fact CTX-####...` · `session status [<session>] [--json]` · `session finish <session>` | Add facts; show acknowledgements and changes; finish (refuses an empty session, records a `context status` memory check, moves to DONE). |
| `yallaflow knowledge review-evidence <session> <CTX-id> <path> --revision sha256:… [--full\|--attest] [--base COMMIT]` | Record that a changed evidence file was reviewed at that revision. Refused if the file changed since. Without `--full` or `--attest` the review is partial and does not count. |
| `yallaflow knowledge confirm <session> <CTX-id> [--note TEXT]` | Reconfirm a stale fact. Refused until every changed evidence file has a counting review at its current revision, and for missing evidence, disputed or superseded facts. |
| `yallaflow knowledge correct <session> <CTX-id> --summary TEXT --evidence REF...` · `knowledge dispute <session> <CTX-id> --reason TEXT --evidence REF...` | Supersede or dispute the fact, recorded in the session. |
| `yallaflow knowledge retire <session> <CTX-id> --reason TEXT [--evidence REF]...` | Retire a fact that is no longer true and has no replacement. It stays in history and leaves active knowledge. The first retirement moves the ledger to schema v3. |
| `yallaflow knowledge session start --purpose intelligence [--json]` | (1.6.0) Opens (or reuses) the intelligence session where agents record drafts of business flows, modules and the product overview. |
| `yallaflow knowledge draft <session> --file <body.json> [--supersedes CTX-####]` | (1.6.0) Records an agent draft of structured knowledge (see project-memory.md). Pending until a person approves it; every cited path must exist. |
| `yallaflow knowledge approve-draft <session> <K-###>... [--note TEXT]` / `reject-draft <session> <K-###> --reason TEXT` | (1.6.0) A person's decision on drafts. Approval promotes (or, in a Shared Project, stages) the draft as a fact. |
| `yallaflow knowledge review-plan [--stale] [--fact CTX-####]... [--area AREA] [--path PREFIX] [--evidence-path PATH] [--json]` | (1.6.0) Read-only. Groups the facts to review by shared changed evidence file, with diff sizes and an input-token estimate. |
| `yallaflow knowledge propose-review <session> <CTX-id> --verdict valid\|correct\|dispute\|retire --reasoning TEXT [--summary TEXT] [--evidence REF]...` | (1.6.0) An agent's review proposal, bound to the evidence revisions it read. Changes nothing. |
| `yallaflow knowledge apply-proposal <session> <P-###>... [--note TEXT]` / `decline-proposal <session> <P-###> --reason TEXT` | (1.6.0) A person applies proposals (one or a batch) or declines one. A proposal whose fact or evidence changed since it was made is refused. |
| `--accept-minimum-version 1.6.0` (knowledge commands) | (1.6.0) Shared Projects only: confirms that the first staged retirement or structured change raises the project's minimum YallaFlow version to 1.6.0. |
| `yallaflow context status` | Per-area current / may-be-stale / stale-evidence / disputed / unresolved / superseded counts and facts to revalidate. In a workspace without a Git commit to compare against, also explains that file evidence is still checked by SHA-256 content hash and that directory evidence is UNKNOWN (not stale). Read-only. |
| `yallaflow context list [--area AREA] [--all]` | Current facts with freshness; `--all` includes superseded. |
| `yallaflow context show <CTX-id>` · `yallaflow context history <CTX-id>` | One fact in detail; its lineage and events. Repository evidence shows its working-tree provenance when recorded (committed HEAD content, uncommitted changes, or untracked file). `--json` gives `yallaflow.fact-detail/1` with each evidence file's status, revision and change size. |
| `yallaflow context diff <CTX-id> <path> [--offset N] [--reveal] [--json]` | Read-only. The change in one of the fact's repository evidence files since it was verified, 400 lines per page. Secret values are masked unless `--reveal`; secret files (`.env`, keys), paths outside the project and binary files are refused or not shown as text. When the recorded revision is unavailable it shows the current file and says so. |
| `yallaflow context related <path>... [--json]` | (1.6.0) Read-only. Active facts, business flows and modules first, whose evidence (or module paths) touch the given paths: what an agent reads before changing them. |
| `yallaflow context affected [--since REF] [path ...]` | Facts whose evidence paths changed (working tree, since a ref, or given paths). |
| `yallaflow context adopt [--dry-run]` | `--dry-run` lists legacy v0.3.5 items not yet governed (read-only). Without it, imports only when provably duplicate-free (one legacy item, no current facts); otherwise refused — use reconciliation. |
| `yallaflow context render` | Regenerate managed Markdown blocks from the ledger. Once project memory holds current facts it also retires PROJECT.md's untouched init starter prompts (human-written sections stay); `doctor` warns while they remain. |
| `yallaflow limitation add [work-id] --type TYPE --area AREA --summary TEXT --reason TEXT` · `yallaflow limitation list [work-id]` | Work-scoped discovery limitations. |

Knowledge kinds: `architecture`, `database`, `integration`, `environment`, `convention`, `business-rule`, `project`, `tech-stack`, `decision`. Limitation types: `not-inspected`, `unavailable`, `out-of-scope`, `runtime-unavailable`, `insufficient-evidence`, `uncaptured-artifact`. Limitation areas: the eight context areas plus `requirement`, `testing`, `security`, `other`.

## Legacy context reconciliation

`[work-id]` defaults to the open reconciliation work item.

| Command | Purpose |
|---|---|
| `yallaflow context reconcile start` | Create (or resume) the read-only reconciliation work item; every pending legacy item becomes a stable `RC-####` candidate. Refused when nothing is pending. |
| `yallaflow context reconcile status [work-id]` | Progress, decisions by action, review state, open questions, pending candidates, blockers, next action. |
| `yallaflow context reconcile show [work-id] [--candidate RC-####]` | Candidates with origin, wording, evidence, legacy location, flags, and decision. |
| `yallaflow context reconcile plan [work-id] --file <decisions.json>` | Record Agent decisions (`{"decisions":[{"candidate","action","target","reason","summary","area","limitationType"}]}`; upserted; `"action":"pending"` clears). Whole file rejected on any invalid relation. Invalidates a prior approval. |
| `yallaflow context reconcile preview [work-id]` | Read-only: resulting current memory (counts, areas, new facts with their future CTX IDs, merges, supersessions, disputes, limitations, skips, pending, legacy Markdown impact). |
| `yallaflow context reconcile approve [work-id] [--note TEXT]` | Human approval bound to the plan's content fingerprint (requires the `context-reconciliation` checkpoint). |
| `yallaflow context reconcile feedback [work-id] --changes-requested [--note TEXT]` | Request changes. |
| `yallaflow context reconcile apply [work-id]` | Apply the approved, decided candidates in one atomic ledger write; archive and retire generated legacy sections; idempotent. DONE once every candidate is applied. |

Actions: `new`; `merge-with` (target `RC-####` only — collapse candidates that are the same statement); `reconfirms` (target `CTX-####` or `RC-####`, same area — one more observation of a truth already represented); `supersedes`, `disputes` (target `RC-####` or `CTX-####`); `skip` (reason); `limitation` (`limitationType` + reason). Applying writes context schema v2. See [upgrading-to-v0.3.7.md](upgrading-to-v0.3.7.md#4-reconcile-legacy-project-context).

## Delivery convergence and change impact

Applies to work whose pinned Behavior Contract includes `delivery-convergence` (Skill Registry v5+): `feature` (bounded, architectural) and `change` architectural. Other work, and work routed before v0.3.8, is unaffected — these commands report *not applicable* and write nothing. Read commands never mutate; `record`/`assess` validate the whole file first and change nothing on any error.

| Command | Purpose |
|---|---|
| `yallaflow requirement record <work-id> --file <requirements.json>` | Record Agent-extracted requirements (`REQ-###`) and acceptance criteria (`AC-###`): `{"requirements":[{"id","statement","provenance":[...],"status","reason"}],"acceptanceCriteria":[{"id","requirement","statement","provenance":[...],"status","reason"}]}`. Upsert by ID; omitted entries are unchanged; revisions keep the previous content in history. Provenance: `{"type":"request"}`, `{"type":"specification","section":"..."}`, `{"type":"source","source":"SRC-####","locator":"..."}`, `{"type":"question","question":"Q-###"}`. Status `active`, `withdrawn`, or `deferred` (the last two need a reason). Every active requirement needs an active criterion. Refused on DONE work and on decomposed children that answer for their parent's criteria. Once the intent is fixed — the intent checkpoint completed, or any later checkpoint already started — a change raises a pending impact. A criterion a not-yet-DONE decomposed child answers for cannot be withdrawn or deferred on the parent. |
| `yallaflow requirement list <work-id>` | Requirements, criteria (own, or assigned from the parent), and each criterion's current convergence. |
| `yallaflow requirement show <work-id> <REQ-###\|AC-###>` | One entry: statement, status, provenance, history, and (for a criterion) its current finding and staleness. |
| `yallaflow convergence record <work-id> --file <convergence.json>` | Append assessment `CV-###`: `{"summary","findings":[{"criterion","status","reason","evidence":[...]}],"unrequested":[{"id?","summary","evidence","disposition","reason"}]}`. Status `satisfied`, `partial`, `missing`, `contradicts`; every finding needs a reason and evidence; `satisfied` needs more than free-text references and cannot rest on a failed run. Evidence: repository paths, `verification:V-###`, `qc:QC-001#S-01` (one QC scenario result; only a passed one supports `satisfied`, and a later non-passing result makes the finding stale), `runtime:`/`user:` text, `convergence:PF-####/CV-###` (a child's assessment), or a reference. `demo:` citations are refused — a demo is not acceptance evidence. Unrequested behavior (`UR-###`, allocated when `id` is omitted): `open`, `accepted` (reason), `removed` (reason). Allowed once the verification checkpoint is completed, never on DONE or while an impact is pending. `convergence:` evidence must cite a direct decomposition child's assessment that recorded this criterion as satisfied, and goes stale when the child's current finding does. Paths under `.yallaflow/` are not accepted as evidence. A gap recorded after the `delivery-convergence` checkpoint was completed returns it to `in_progress`. |
| `yallaflow convergence status <work-id>` | Counts per status (and stale), open unrequested behavior, blockers, next valid action. |
| `yallaflow convergence show <work-id> [CV-###\|AC-###\|UR-###]` | All assessments, one assessment, or one criterion's/item's history. |
| `yallaflow impact status <work-id>` | Assessed impacts and the pending one: its triggers and every completed stage that needs a verdict, with a JSON template. |
| `yallaflow impact assess <work-id> --file <impact.json>` | `{"impact":"IM-###","summary","stages":{"<skill>":{"verdict":"affected\|unaffected","reason":"..."}}}` — one verdict per completed stage. Rules: an affected post-implementation stage makes every later one affected; any affected stage, or a changed acceptance criterion, makes `delivery-convergence` affected. Affected checkpoints are revised through the audited `checkpoint revise` path (stage correction, gate invalidation, verification freshness boundary); no evidence is deleted. |

A pending impact blocks `advance`, checkpoint completion, and `convergence record`, and withholds write authorization in `guide`. DONE requires the `delivery-convergence` checkpoint, every active criterion currently satisfied (not stale), no open unrequested behavior, and no pending impact.

## Optional quality: AI QC and Smart Demo

On request only; independent of each other; usable on any routed work item at any stage (DONE included) without rerouting, reopening, or changing it; separate from verification evidence. Nothing here starts a browser, a server, or a test — the Agent drives Playwright (CLI or MCP) and these commands validate and record. Records live in `work/<id>/quality/`; artifacts are copied with SHA-256 into `quality/media/` (git-excluded by default; `quality.media.commit: true` tracks them); `report.md` and a standalone `report.html` are regenerated after every write. A non-local target needs `--allow-remote`. See [AI QC and Smart Demo](connected-requirements-and-quality.md#ai-qc).

| Command | Purpose |
|---|---|
| `yallaflow qc plan <work-id> --file <plan.json>` | Record plan `QP-###`: `{"policy?":"advisory\|strict","target?":{"baseUrl"},"scenarios":[{"id":"S-01","kind":"functional\|exploratory","title","criteria":["AC-###"],"required?","charter?","steps?","rationale?"}]}`. Functional scenarios cover active acceptance criteria (or give a rationale when the work has none); exploratory ones need a charter. Reports criteria with no scenario. Runs nothing. |
| `yallaflow qc record <work-id> --file <result.json> [--allow-remote]` | Record run `QC-###`: `{"tool":"playwright-cli\|playwright-mcp\|playwright-test\|other","origin":"agent-driven\|yallaflow-verified","verificationRun?":"V-###","target?","scenarios":[{"id","status":"passed\|failed\|blocked\|not-run","steps","expected","actual","artifacts":[paths],"notes","reason"}],"limitations":[...]}`. Honesty rules: `passed` needs executed steps plus an artifact or a passed `verificationRun`; `failed` needs `actual` and steps; `blocked`/`not-run` need a reason. Any violation rejects the file and writes nothing. |
| `yallaflow qc status <work-id>` | Latest result per planned scenario, uncovered criteria, and the policy outcome: advisory failures (never blocking) or strict quality approval (GRANTED only when every required scenario last passed; separate from DONE). Read-only. |
| `yallaflow demo propose <work-id> --file <scope.json>` | Record proposal `DP-###`: `{"target?","scenarios":[{"id":"D-01","title","audience":"business\|developer","priority":1,"criteria?","rationale","steps","record?","data?"}],"excluded?":[{"title","reason"}]}` — shown in priority order. Records nothing else. |
| `yallaflow demo approve <work-id> --note TEXT [--only D-01,D-02]` | Record the developer's explicit approval of the latest proposal, in their words, bound to its SHA-256. Never on the Agent's own judgment. |
| `yallaflow demo record <work-id> --file <result.json> [--allow-remote]` | Record run `DM-###`: `{"tool","audience?","video?":path,"scenarios":[{"id","status":"shown\|skipped\|failed","notes","artifacts"}],"limitations"}`. Refused unless the current proposal is approved and every scenario is in the approved scope. Video optional. Every run carries the "not test evidence" disclaimer. |
| `yallaflow demo status <work-id>` | Proposal, approval, and runs. Read-only. |

`finish` adds quality lines only for work that used QC or a demo; they never change readiness.

## Execution and integration (1.5.0)

Review & Merge in the console uses these commands; you rarely run them by hand. See [`execution-modes.md`](execution-modes.md).

| Command | Purpose |
|---|---|
| `yallaflow execution checks set --file <checks.json> [--accept-minimum-version 1.5.0]` | Declare the project's required merge checks (`[{ "name": "tests", "argv": ["npm", "test"] }]`, argv only, no shell) in `config.yaml` `execution.mergeChecks`. They run on every merged result before the target branch moves. Required when the project has Git hooks or CI. The first write raises the project's minimum version to 1.5.0, with your confirmation. |
| `yallaflow execution checks show` | Read-only: the declared merge checks. |
| `yallaflow integration record <work-id> --file <record.json> [--accept-minimum-version 1.5.0]` | Append a MERGED & VERIFIED record to `work/<id>/integration.yaml` (target branch and commits, approved tree, checks run, knowledge integration). Written by Review & Merge after the post-merge checks and knowledge integration succeed; agents never write it. The merge commit must exist, carry the recorded tree, and be contained in the target branch. |
| `yallaflow integration show <work-id> [--json]` | Read-only: the work item's integration records. |

## Agent contract

| Command | Purpose |
|---|---|
| `yallaflow agent status` | Is `.yallaflow/AGENT.md` at the installed agent-contract version, and which provider bootstrap blocks are set up (and current)? Read-only. |
| `yallaflow agent refresh [--preserve-existing] [--dry-run]` | Deliberate, idempotent update of the managed block; customized guidance is kept only with `--preserve-existing`. Also updates installed provider bootstrap blocks that are unmodified and outdated; anything else is reported, never forced. |
| `yallaflow agent setup <codex\|claude> [--preserve-existing] [--dry-run]` | Add a thin, versioned YallaFlow bootstrap block to the provider's repository-root session file (`codex` → `AGENTS.md`, `claude` → `CLAUDE.md`). The block holds only the session-start sequence and a pointer to `.yallaflow/AGENT.md` (for Claude, an `@.yallaflow/AGENT.md` import); it never restates the contract. Existing content is kept byte-for-byte (the block is appended); idempotent; a hand-edited block is refused unless `--preserve-existing`; a newer block is never downgraded. `init` already does this for both providers; use it to re-create or repair a pointer. |
