# Upgrading to 1.6.0

1.6.0 is a backward-compatible minor release. It adds:

- **A redesigned console.** A sidebar with three core places (**Workspace**, **Agent Control Center**, **Runtime & services**) and supporting pages (Pending actions, Ticket Hub, Verification, Project knowledge, Analytics, Settings), a new work item page, and a status bar with search and jump (Ctrl K / ⌘K). [Console](console.md#navigation-control-room-160)
- **Project knowledge as a Project Intelligence Center**, with six sections: Overview, Architecture, Business flows, Modules, Technology stack and Knowledge management. [Console](console.md#project-knowledge-160)
- **Structured knowledge.** Agents draft business flows, modules and a product description; a person approves them. `yallaflow intelligence` computes modules and their dependencies from code on every call and stores nothing.
- **Knowledge review sessions** and **agent-assisted review**: review stale facts with their evidence and its Git diff, mark them still true, correct, dispute or retire them, and let an agent propose the outcome first. [Project memory](project-memory.md#knowledge-review-sessions-160)
- **Retired facts**: a fact that is no longer true and has no replacement.
- **Narrow evidence fingerprints** for `path#Symbol` and `path:12-40`.
- **Tracker Inbox and Ticket Hub**: tickets a person approved in the team's tracker, pulled into YallaFlow on request. [Tracker Inbox](tracker-inbox.md)
- **The `operation` work type** for approved changes to shared or production data.

## Steps

```bash
npm install -g yallaflow@1.6.0
yallaflow --version      # 1.6.0
yallaflow upgrade status # read-only
yallaflow agent refresh  # Agent Contract v12 -> v13
yallaflow doctor
```

Then restart the console (`Ctrl-C`, then `yallaflow console`) so the browser loads the new pages.

`agent refresh` keeps any text you added outside the managed contract block. If someone hand-edited the managed block, it refuses, says so and changes nothing.

**What does not change:**

- **No migration.** Existing work items, project memory, sources and evidence load as before. Nothing is rewritten when you upgrade.
- **Older projects keep their schema.** `context/index.yaml` stays at v1 or v2, and work knowledge ledgers stay at v1 or v2, until the project uses a 1.6.0-only record (see below).
- **No new runtime dependency.** YallaFlow still calls no AI model and sends no telemetry. Agent help on Project knowledge sends one request to your own agent session, and only when you press the button.
- **No server, route, approval, trust, queue or merge rule changed** with the console redesign. Old console links (`#/map`, `#/team`, `#/item/<id>`, `#/setup` and the others) still open the matching page.

## What changes in behavior

- **Agent Contract v13.** It adds an Operation sequence and a Tracker Inbox sequence, names `tracker.json` as CLI-owned state, and tells agents to pass the work item ID a command printed, never a guessed or remembered one. `brief` reports the older contract until you run `yallaflow agent refresh`.
- **Skill Registry v10** adds the `data-operation` skill for the new `operation` work type. Work items already in progress keep the skills they were created with.
- **Context schema v3, only when needed.** `context/index.yaml` moves to schema v3 the first time the project holds a 1.6.0 record:
  - a retired fact (`knowledge retire`, or `knowledge propose --retires`);
  - an approved business flow, module or product fact (`knowledge approve-draft`).

  A symbol or range fingerprint alone never moves the ledger to v3; below v3 those fingerprints are not kept. A work item's knowledge ledger becomes knowledge schema v3 when it holds a draft or a retirement.
- **Older YallaFlow refuses v3.** YallaFlow 1.5.x and earlier stop with their existing message ("written by a newer YallaFlow… nothing was read or changed"). Upgrade every machine and CI job that reads the project before anyone retires a fact or approves structured knowledge.
- **Shared Projects: minimum version 1.6.0 on the first such change.** YallaFlow 1.5.x would skip a staged knowledge change it cannot read when it integrates shared memory, without saying so. So the first staged retirement or structured change asks you to confirm `--accept-minimum-version 1.6.0` (in the console, a confirm tick) and raises `yallaflow.minimumVersion` in `config.yaml` to 1.6.0. From then on, older versions refuse to change the project instead of losing the change. Single-checkout projects are not raised.
- **New files.** These appear only when you use the feature:
  - `context/modules.md` and `context/business-flows.md`, the projection of approved modules and flows;
  - `work/<id>/review.yaml` for a knowledge review session;
  - `work/<id>/tracker.json` for a work item pulled from the Tracker Inbox;
  - `requirements.sources[]` in `config.yaml` when you list ticket sources. The older `providers["tracker-api"]` entry keeps working.
- **Tracker tokens stay personal.** A token saved from **Ticket Hub → Configure** or `yallaflow tracker connect` goes to your user settings, never into the project.

## The console after the upgrade

| Before 1.6.0 | In 1.6.0 |
| --- | --- |
| Workspace · Project · More, with Overview, Run and Settings tabs | A sidebar: **Workspace**, **Agent Control Center**, **Runtime & services**, then Pending actions, Ticket Hub, Verification, Project knowledge, Analytics and Settings |
| Project Overview | **Project knowledge**: Overview, Architecture, Business flows, Modules, Technology stack, Knowledge management |
| Agents tab | **Agent Control Center**: a map from agents to sessions to the work and worktrees they change, and a sessions timeline |
| Run tab | **Runtime & services**, with a Canvas or List view of the services |
| (none) | **Ticket Hub**, with Tickets and Sources tabs |
| Work item page | A lifecycle rail, the item in the middle and a control column |

## Mixed versions

- Single-checkout projects: a 1.5.x CLI keeps working on the project until the ledger moves to schema v3. After that it refuses with "written by a newer YallaFlow" and changes nothing.
- Shared Projects: upgrade every teammate's CLI and CI first. After the first staged retirement or structured change, the project requires 1.6.0.
