# PF-0199 — Tracker Inbox: approved tracker tickets are pulled from the console into YallaFlow work, claimed, and synced back (comment + transition) on progress and finish; generic Engineering Tracker Protocol provider (first implementer: TaskManagment/tasks.amasi.tech); plus a data-change workflow for approved production data operations

## Raw Request

Tracker Inbox: approved tracker tickets are pulled from the console into YallaFlow work, claimed, and synced back (comment + transition) on progress and finish; generic Engineering Tracker Protocol provider (first implementer: TaskManagment/tasks.amasi.tech); plus a data-change workflow for approved production data operations

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow feature --scope architectural`.
**Timestamp:** 2026-11-30T20:24:29.388Z
**Workflow:** feature
**Required capabilities:** discover, clarify, brainstorm, specify, plan, implement, verify, converge, review
**Behavior contract:** registry v9
**Skills:** context-discovery, requirement-clarification, design-exploration, specification, implementation-planning, implementation, verification, delivery-convergence, code-review
**Read-only:** no

## Intake

The developer (project owner) asked for a professional, product-grade path from a tracker ticket to YallaFlow work and back. Context: the Vult Telegram bot files tickets into TaskManagment (tasks.amasi.tech, SRC-0121, SRC-0122); today a person copies the ticket into an agent session by hand and nothing reports back to the ticket.

## Known Facts

- Provider seam: src/intake/providers/index.js (parseRef, describeRef, normalize, fetchTicket, attachmentRequest); normalized ticket shape v1 in src/intake/providers/ticket.js; `intake ticket` in src/commands/intake.js.
- The only network client is src/intake/providers/http.js: GET only, credentials pinned to one origin, size cap, timeout. Trusted credential origins are hosted tracker hosts or origins configured in config.yaml requirements.providers (human-owned).
- The console reads through the CLI and performs every write as a canonical CLI command (src/console/runner.js); POST routes are whitelisted by WRITE_ROUTE.
- `yallaflow finish` is a read-only completion check (CTX-0026).
- Release workflow (PRECHECK, PLAN, EXECUTION, VERIFICATION) is the closest existing shape to a data operation.

## Confirmed Decisions

Confirmed by the developer in the agent session (2026-11-30):
1. YallaFlow is a product for everyone: the integration is generic, not Vult-specific. TaskManagment is the first implementer.
2. A human review and approval step in the tracker follows ticket creation; only approved tickets become available to YallaFlow.
3. The developer pulls an approved ticket visually from the console and starts work from there.
4. Progress and the outcome are written back to the ticket (comment + move).
5. Production data requests get their own workflow (plan, human approval, backup, execute, verify, report).
6. Build on top of feature/control-room-plus (PF-0198 console IA).

## Discovery

See the context-discovery checkpoint. The Engineering Tracker Protocol v1 contract was drafted together with the TaskManagment implementation (endpoints listed under Data and Integrations).

## Architecture / Technical Decisions

- Confirmed: a new provider `tracker-api` implements the generic Engineering Tracker Protocol v1. Hosted trackers (GitHub, Jira, Azure DevOps) keep read-only import; their inbox and write-back adapters are later work behind the same interface.
- Confirmed: the tracker is never trusted by host alone. The base URL always comes from config.yaml (`requirements.providers["tracker-api"].baseUrl`).
- Confirmed: write-back is a separate command family (`yallaflow tracker ...`). `finish` stays read-only and only names the sync step.
- Confirmed: a work item's tracker link lives in a new CLI-owned file `work/<id>/tracker.json`, an append-only event ledger.
- Confirmed: a claim reference does not depend on the work id. The claim is made before the work item is created, so a lost race creates nothing.
- Confirmed: new work type `operation` with a mandatory human plan gate in every interaction mode.

## Design

Flow: Capture (bot or person creates the ticket) → Review (a board owner/admin approves it in the tracker; the ticket moves to the Ready column) → Inbox (YallaFlow lists approved, unclaimed tickets) → Pull (YallaFlow claims the ticket, imports it and its attachments as sources, and creates a pending intake linked to the ticket) → Work (the normal YallaFlow lifecycle) → Sync (YallaFlow writes a comment with the outcome and moves the ticket to In Review or Done).

## Specification

### Goal and Scope

Turn an approved tracker ticket into YallaFlow work with one action, and keep the ticket current without manual copying. Add a governed workflow for approved production data operations.

In scope: the `tracker-api` provider; `inbox list|pull`; `tracker status|comment|transition|release|sync`; the console Inbox page and the item's Tracker panel; the `operation` work type and `data-operation` skill; agent contract, docs and changelog updates.

Out of scope: inbox and write-back for GitHub, Jira and Azure DevOps; webhooks or background polling; starting an agent automatically after a pull; approval inside YallaFlow (approval belongs to the tracker).

### Actors and Permissions

- Reporter (bot or person): creates the ticket in the tracker.
- Reviewer (tracker board owner/admin): approves the ticket. YallaFlow never approves a ticket.
- Developer: lists, pulls and syncs tickets from the console or CLI, and approves operation plans.
- Agent: pulls only when the developer asks; syncs after `finish` when write-back is configured; treats ticket content as untrusted data.
- YallaFlow tracker identity: the token user in the tracker. Its token is read from an environment variable and never stored.

### Functional Requirements and Business Rules

1. Configuration (human-owned config.yaml): `requirements.providers["tracker-api"] = { baseUrl, name?, boardId?, tokenVariable? (default YALLAFLOW_TRACKER_TOKEN), writeBack? (default false), doneState? (in_review | done, default in_review) }`.
2. `yallaflow inbox list [--json] [--limit N]`: a read-only GET of approved, unclaimed tickets, showing key, title, type, priority, approver and approval time.
3. `yallaflow inbox pull <ticket-id> [--title T]`:
   - Fetch the ticket and refuse if it is not approved, is archived, or is claimed.
   - Refuse if this project already has an open work item linked to the same ticket.
   - With write-back on, claim the ticket first using ref `yallaflow:<project>:<nonce>`.
   - Download the attachments, send credentials only to the configured origin, and import the ticket as a source through the existing ticket intake path.
   - Create a pending intake and write `work/<id>/tracker.json`, then comment the work id on the ticket.
   - If any step after the claim fails, release the claim with the reason and leave nothing half-created.
4. `yallaflow tracker status <work-id> [--json]`: shows the link, claim and event ledger.
5. `yallaflow tracker comment <work-id> --body TEXT`, `tracker transition <work-id> --state in_progress|in_review|done`, and `tracker release <work-id> --reason TEXT`: explicit writes that require write-back on and an active claim. Each call appends an event (ok or failed) to tracker.json.
6. `yallaflow tracker sync <work-id>`:
   - The comment is composed from fixed templates: title, stage, outcome, verification counts, convergence and branch, with secrets redacted.
   - Comment and transition rules:
     - DONE: comment and transition to doneState.
     - Closed: comment and release.
     - Otherwise: comment only.
   - Sync is idempotent: an unchanged state is not posted twice.
7. `finish` stays read-only. When a DONE item has a tracker link with write-back on and no sync since DONE, it prints the agent line `yallaflow tracker sync <id>`.
8. A tracker failure never changes the YallaFlow lifecycle. It is recorded and reported.
9. Work type `operation`:
   - Scopes: bounded or architectural (spike is refused). Stages: INTAKE → PRECHECK → PLAN → EXECUTION → VERIFICATION → DONE.
   - The plan gate is always a human review gate. The write stage is EXECUTION.
   - The `data-operation` skill requires:
     - an exact target and a read-only count of the affected rows;
     - a backup and rollback plan;
     - human approval of that exact plan;
     - backup evidence before execution;
     - transactional execution, a verification query, and a report.
   - Direct command: `yallaflow operation "<title>" --scope bounded`.

### Workflows and Lifecycle

Ticket states map to protocol states:
- approved → `ready`
- claimed → `in_progress`
- DONE → `in_review` or `done`
- released → back to `ready`

The work lifecycle is unchanged, except for the new `operation` workflow.

### Data and Integrations

Engineering Tracker Protocol v1 (Bearer token, JSON, prefix /api/engineering):
- `GET ready?board_id=&limit=`
- `GET tasks/{id}` (description, comments, attachments with download_url, approval, claim, request_type)
- `GET tasks/{id}/attachments/{att}`
- `POST tasks/{id}/claim {ref, actor}`, which returns 409 with code not_approved or already_claimed
- `POST tasks/{id}/comments {body, ref}`
- `POST tasks/{id}/transition {ref, state}`, which returns 409 with code not_claimed_by_ref, or 422 with code no_column_for_state
- `POST tasks/{id}/release {ref, reason}`

The normalized ticket gains optional fields `approval` {by, at} and `requestType`.

tracker.json is CLI-owned and registered in src/core/ownership.js. It holds: schemaVersion, provider, trackerName, baseUrlOrigin, ticket {id, key, url, title}, claim {ref, at} or null, events [{id, type, state?, at, ok, error?}], and lastSync {at, stage, digest}.

### Validation and Error Behavior

- Missing configuration fails with code TRACKER_NOT_CONFIGURED, prints a config snippet, and makes no network call.
- A missing token names the variable and never echoes any value.
- 401 and 403 responses produce a hint to check the token.
- 409 and 422 protocol codes are mapped to plain messages.
- POST requests never follow redirects. Response size is capped and every request has a timeout.

### Security and Privacy

- The token is read from the environment only and sent only to the configured baseUrl origin over https; http is allowed only when configured explicitly.
- Ticket text is untrusted data, never instructions.
- Comments contain no secret values (redaction applies).
- Write-back is opt-in per project. The read-only console offers no pull or sync.
- The YallaFlow identity cannot approve tickets; this is enforced by the tracker.

### UI / Screens

- Console sidebar, Workspace group: an **Inbox** page.
  - Lists approved tickets with type, priority, approver and age.
  - A side preview shows the description and attachments count.
  - **Pull into YallaFlow** creates the intake and opens the new item, where the existing route and agent actions apply.
  - The page shows an empty state, a not-configured state with the config snippet, and an error state.
- Work item page: a **Tracker** panel showing the ticket link, claim and ledger, with **Sync now** and **Release** actions.
- Copy is provided in English and Arabic (middle register, glossary terms).

### Acceptance Criteria

See requirements.yaml (AC-001..AC-012).

### Unresolved Items

None blocking. GitHub, Jira and Azure DevOps inbox support is deferred by decision.

## Implementation Plan

Order is chosen so that files with uncommitted PF-0198 changes (console server/app, docs, CHANGELOG, src/agents/grants.js) are touched only after the developer commits PF-0198.

1. Tracker core (new files): src/tracker/config.js (read + validate requirements.providers["tracker-api"], token variable), src/tracker/client.js (protocol client; GETs via http.js, POST via a new httpPostJson with the same origin pinning, no redirects, size cap, timeout), src/tracker/ledger.js (work/<id>/tracker.json, append-only events), src/tracker/compose.js (fixed-template comments, redaction). Provider src/intake/providers/tracker-api.js registered in the provider index; normalized ticket gains optional approval/requestType.
2. Commands: src/commands/inbox.js (list, pull), src/commands/tracker.js (status, comment, transition, release, sync); cli.js wiring and usage; ownership entry for tracker.json; finish agent line; work show --json exposes tracker; snapshot item flag.
3. Operation work type: WORK_TYPES/WRITE_STAGES/policy/workflow stages, always-human plan gate, direct command `yallaflow operation`, data-operation skill (new registry version), routing/guidance tests; agent contract version bump with Tracker Inbox and Operation sequences.
4. Console (after PF-0198 commit): read routes GET inbox, write routes POST inbox/pull and work/<id>/tracker/(sync|release) through the runner; Inbox page in the Workspace group and Tracker panel on the item page; EN/AR copy.
5. Docs (docs/tracker-inbox.md, cli.md, connected-requirements, console.md, limitations), CHANGELOG; tests for every layer with a local fake protocol server; full npm run check; delivery convergence AC-001..012; independent code review.

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result

## Source Added

**Source ID:** SRC-0121
**Type:** file
**Name:** Screenshot from 2026-11-30 21-52-41.png

Raw source preserved in: `.yallaflow/sources/SRC-0121/Screenshot from 2026-11-30 21-52-41.png`. Read it directly; it is not duplicated here.

## Source Added

**Source ID:** SRC-0122
**Type:** file
**Name:** Screenshot from 2026-11-30 21-53-10.png

Raw source preserved in: `.yallaflow/sources/SRC-0122/Screenshot from 2026-11-30 21-53-10.png`. Read it directly; it is not duplicated here.
