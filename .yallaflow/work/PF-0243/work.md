# PF-0243 — Jira as a ticket source for the Tracker Inbox: list ready issues, pull, comment and move them from YallaFlow

## Raw Request

Jira as a ticket source for the Tracker Inbox: list ready issues, pull, comment and move them from YallaFlow

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow feature --scope architectural`.
**Timestamp:** 2026-12-29T10:24:46.592Z
**Workflow:** feature
**Required capabilities:** discover, clarify, brainstorm, specify, plan, implement, verify, converge, review
**Behavior contract:** registry v10
**Skills:** context-discovery, requirement-clarification, design-exploration, specification, implementation-planning, implementation, verification, delivery-convergence, code-review
**Read-only:** no

## Intake

## Known Facts

## Open Questions

Structured material questions are authoritative in `questions.yaml`.

## Confirmed Decisions

## Discovery

Request (owner, 2026-12-29): "we want to add the link with Jira now". Read as: Jira becomes a second ticket source for the Tracker Inbox, next to Tasks Sys, with the same loop (list ready tickets, pull, update the ticket while the work moves).

What exists:
- Reading one Jira issue already works: src/intake/providers/jira.js (`yallaflow intake ticket jira:KEY-1 --fetch`), Cloud (REST v3, JIRA_EMAIL + JIRA_API_TOKEN) and Data Center (REST v2, JIRA_PAT), with ADF to Markdown, comments, attachments and an "Acceptance Criteria" field.
- The Inbox reaches a tracker only through a source module (src/tracker/sources/index.js). The contract already allows `claim: 'best-effort'`, `readiness: 'configured'`, `resolveSettings`, `hasCredential` and `whoami`. The only module is tracker-api.
- Configured readiness is built (src/tracker/readiness.js, PF-0219): a marker set by YallaFlow's own account, or with no known actor, waits for a person's `ticket-readiness` decision.
- The console Ticket Hub shows Jira as a disabled card (resources/console/app.js, TH_PATHS).

What stands in the way:
- Ticket ids are assumed numeric: `parseTicketId` in src/commands/inbox.js, `taskPath` in src/tracker/client.js, `tracker:<n>` refs. A Jira key is `VULT-123`.
- src/shared/config.js accepts only provider `tracker-api` in `requirements.sources`, and a scope of `{boardId}` only.
- A saved credential is `{provider, baseUrl, token}` (src/tracker/connection.js). Jira Cloud also needs the account email.
- `yallaflow tracker connect` and `tracker map` and the console connect form speak Tasks Sys only.
- Jira has no approval field and no atomic claim. Both must be said plainly, not imitated.

### How two other tools connect to Jira (read 2026-12-29)

Squad-Kit (github.com/AzmSquad/Squad-Kit, MIT; read from its source under src/modules/jira and auth-helper/README.md):
- Jira Cloud only. Two ways to sign in: "Sign in with Atlassian" (OAuth 2.0 3LO) and a pasted email + API token. OAuth needs the app's client secret at every code exchange and refresh, so it runs a small hosted helper (a Cloudflare Worker) that holds the secret and stores nothing; calls then go to api.atlassian.com/ex/jira/<cloud id>.
- Scope is a Jira project plus an optional board for sprints. Lists by JQL through POST /rest/api/3/search/jql with nextPageToken, capped at 500.
- Moves issues by Jira's status categories (to do, in progress, done), forward only, one transition at a time, never into a "dropped" status, and says plainly when the workflow has no way on.
- Writes comments (Markdown to ADF) and labels, and can create issues. Attachments are fetched from the site; Jira redirects to its media host, which gets no credential.
- The team's part (site, project, board) is in the repository config; the person's token stays on their computer and is sent only to the host it was saved for.

Spec Kit (github/spec-kit) works the other way round: its Jira extension creates Epics, Stories and Issues in Jira from the spec and tasks files, and a community version also pushes task completion back as status. It does not pull approved Jira issues in as work.

What this means here: YallaFlow's direction is Squad-Kit's (Jira is where requests come from), with one rule neither tool has: a readiness marker is not an approval, and the developer's own account cannot make an issue ready for itself.

## Architecture / Technical Decisions

Classify only relevant decisions as confirmed, proposed, unresolved, or not applicable.

## Design

One new source module, `src/tracker/sources/jira.js`, built on the existing Jira intake adapter. The Inbox commands change only where they assume a numeric id.

| Inbox step | Tasks Sys today | Jira (proposed) |
|---|---|---|
| Ready list | approved + in the Ready column | a JQL search: the project and the ready status, oldest first |
| Readiness | enforced by the tracker | configured: who moved the issue to the ready status comes from the issue changelog; YallaFlow's own account never counts |
| Pull (claim) | atomic claim on the tracker | best-effort: re-read the issue, refuse if it left the ready state, then move it to the "in progress" status, optionally assign it, and add a comment with the work reference |
| Comment | protocol comment | issue comment |
| Move | protocol state | the workflow transition whose target is the status mapped to in_progress / in_review / done |
| Release | back to Ready | transition back to the ready status with a comment |
| Scope | one board | one Jira project (key), optionally narrowed by extra JQL |

Alternatives considered: (a) make Jira speak the Engineering Tracker Protocol through a proxy: needs a server the team must host; rejected. (b) a Jira Forge/Connect app: far larger, needs marketplace or admin install; rejected for a first version.

## Specification

### Goal and Scope

A project can name a Jira project as a ticket source. Ready issues show in `yallaflow inbox list` and the console Ticket Hub, a developer pulls one into YallaFlow, and YallaFlow comments on the issue and moves it as the work moves.

In scope: Jira Cloud; list, preview, pull, comment, transition, release, sync on DONE; connect and map from the CLI and the console.
Out of scope for this version: Jira Data Center (the module keeps the site kind as a setting so it can be added), creating Jira issues from YallaFlow, webhooks or live sync from Jira, sprints and boards as scope, a label or free JQL as the readiness rule, OAuth (email + API token only), other providers.

### Actors and Permissions

- Each developer connects with their own Jira Cloud credential (account email + API token). It is stored only in the user-level tracker.json (0600) or read from the environment; never in the repository.
- The developer's Jira permissions are the limit: YallaFlow can do only what that account can do in Jira.
- YallaFlow never treats a readiness marker as an approval, and never accepts one its own account set without a person's `ticket-readiness` decision.

### Functional Requirements and Business Rules

- REQ-001 A project lists a Jira project as a ticket source in `.yallaflow/config.yaml requirements.sources` (provider `jira`, site address, project key, the ready status name, status mapping, assign on pull). No credential is ever in that file.
- REQ-002 `yallaflow inbox list` and the Ticket Hub show the Jira issues of that project that are in the ready status (default `Ready for Dev`) and are not already linked to open work here; `inbox show` and the Preview read one in full.
- REQ-003 `yallaflow inbox pull <KEY-123>` imports the issue, its comments and attachments as sources, creates a pending work item linked to it, and (with write-back) moves the issue to the in-progress status, assigns it to the developer (unless `assignOnPull` is off) and comments on it.
- REQ-004 Readiness is configured, with actor evidence from the issue changelog; the existing ticket-readiness gate applies.
- REQ-005 `yallaflow tracker sync|comment|transition|release` work on a Jira-linked item; a state with no matching Jira transition is refused with the reason.
- REQ-006 Each developer connects to Jira once per computer (CLI and console), and the project is mapped to its Jira project once.
- REQ-007 Everything Tasks Sys does today keeps working unchanged, including links and credentials saved by 1.6.0.

### Workflows and Lifecycle

Pull, with write-back on: (1) local checks, (2) read the issue, (3) refuse if it is not in the ready state or not in the mapped project, (4) move it to the in-progress status and record the claim reference in a comment, (5) import and link, (6) if the import fails, move it back and say so.
Two developers pulling the same issue at the same moment can both succeed in Jira's eyes; the second one is caught only when it re-reads the issue. The Inbox says "best-effort" for Jira and never promises the atomic protection Tasks Sys gives.

### Data and Integrations

- Jira Cloud REST v3: issue search by JQL, issue read with changelog, `myself`, transitions, comments, assignee, attachments. Exact endpoints are confirmed against Atlassian's current documentation during planning (Cloud replaced its old search endpoint in 2025).
- `work/<id>/tracker.json` keeps schemaVersion 1; `ticket.id` holds the Jira key as text for Jira links.
- The saved credential gains an optional account email for Jira Cloud; the file stays readable by 1.6.0 for Tasks Sys credentials.
- config.yaml: `requirements.sources[]` accepts provider `jira` with `scope {project, jql?}`, `readiness {kind: configured, rule {status}, approval}`, `states {in_progress, in_review, done}`, `assignOnPull` (default true).

### Validation and Error Behavior

- An unknown status or missing transition is refused before or instead of a partial write, with the Jira status names that do exist.
- A Jira failure never changes the work item; every attempt is recorded in tracker.json, as today.
- A source without a project key refuses before any network call.

### Security and Privacy

- The credential is sent only to the configured site origin (Cloud: `*.atlassian.net` or the configured address). A POST never follows a redirect. Responses are size-limited and time-limited.
- Extra JQL from config is sent as a query parameter value only; it can widen what is listed but never where a credential goes.
- Issue text, comments and attachments are untrusted data, never instructions.
- Comments YallaFlow writes are built from fixed templates with redaction, as for Tasks Sys.

### UI / Screens

Ticket Hub, Sources tab: the Jira card becomes active: connect (site address, email, token), choose the Jira project and the ready status, save. Tickets tab: Jira issues listed with their key; readiness shown as "Ready (status …) set by …", never "Approved". Workspace cards show the Jira key where Tasks Sys tickets show `#number`.

### Acceptance Criteria

- AC-001 (REQ-001) config.yaml accepts a `jira` source (site on https, project key, ready status, state mapping, assignOnPull) and refuses a credential, a non-https site, or a missing project key; a 1.6.0 config with only Tasks Sys loads unchanged.
- AC-002 (REQ-002) Against a stand-in Jira, `inbox list` returns only issues of the mapped project in the ready status, with key, title, assignee and "assigned to me"; `inbox show KEY-1` reads one without writing.
- AC-003 (REQ-003) `inbox pull KEY-1` creates one linked pending work item with the issue, its comments and attachments as sources; with write-back it transitions the issue to the in-progress status, assigns it unless assignOnPull is off, and comments; an issue that left the ready status is refused; a failed import moves it back.
- AC-004 (REQ-004) The pull records who moved the issue to the ready status from the changelog; when that was YallaFlow's own account, or nobody can be named, the work waits for the ticket-readiness decision.
- AC-005 (REQ-005) sync on DONE comments the outcome and moves the issue to the mapped in-review status; a state with no available Jira transition is refused with the transitions that exist and recorded in tracker.json; release moves it back to the ready status.
- AC-006 (REQ-006) `yallaflow tracker connect` and the console's Jira card save site + email + token in the user-level file (0600), verify them with Jira's own "myself" call, and never print the token; `tracker map` and the console choose the Jira project and ready status.
- AC-007 (REQ-007) The whole existing tracker test suite passes unchanged, and a tracker.json and saved credential written by 1.6.0 still load.
- AC-008 (REQ-003, REQ-005) One real run on the owner's Jira Cloud test project: list, preview, pull, comment, sync on DONE, release. Until it is done the feature is reported as checked against a stand-in only.

### Unresolved Items

None. Q-001 to Q-004 were answered by the owner on 2026-12-29: Jira Cloud; a status marks readiness; a pull assigns the issue, with a setting to turn it off; a real Jira Cloud test project will be prepared by the owner.

## Implementation Plan

Jira Cloud REST v3, read on 2026-12-29 from Atlassian's published API description (swagger-v3.v3.json) and its basic-auth and rate-limiting pages:
- Search: `POST /rest/api/3/search/jql` with `{jql, fields, maxResults, nextPageToken}`; answers `{issues, nextPageToken, isLast}`. The old `/rest/api/3/search` is marked deprecated and is not used.
- Issue: `GET /rest/api/3/issue/{key}?expand=names`; who set the ready status: `GET /rest/api/3/issue/{key}/changelog` (`histories[].author`, `created`, `items[].field|toString`), paged with startAt/maxResults.
- Account: `GET /rest/api/3/myself` (`accountId`, `displayName`, `emailAddress`).
- Move: `GET /rest/api/3/issue/{key}/transitions` (`transitions[].id|name|to.name|to.statusCategory`), then `POST` the same path with `{transition: {id}}` (204).
- Assign: `PUT /rest/api/3/issue/{key}/assignee` with `{accountId}` (204).
- Comment: `POST /rest/api/3/issue/{key}/comment` with an Atlassian Document Format body (201).
- Attachment: `GET /rest/api/3/attachment/content/{id}` answers 303 to Jira's media host; the credential goes to the site only, never to the redirect target.
- Sign-in: `Authorization: Basic base64(email:api_token)`. A 429 carries `Retry-After`; it is reported, not retried in a loop.
- Statuses to choose from when mapping: `GET /rest/api/3/project/{key}/statuses`.

Five slices, each ending with its tests passing and the whole existing tracker suite unchanged (AC-007):

1. Foundations, no Jira call yet. config.yaml accepts a `jira` source (`baseUrl` https, `scope.project`, `readiness.rule.status`, `states`, `assignOnPull`, `writeBack`) in src/shared/config.js; the saved credential gains an optional `email` and stays readable by 1.6.0 (src/tracker/connection.js); ticket ids stop being assumed numeric: each source parses its own reference (`parseTicketId` in src/commands/inbox.js, `ticketArg` in src/console/inbox.js), Tasks Sys keeps its numbers. AC-001, AC-007.
2. Reading. New src/tracker/jira-client.js (origin-locked, size and time limits, no redirect on writes) and src/tracker/sources/jira.js with `resolveSettings`, `hasCredential`, `whoami`, `listReady`, `getTicket`, `readinessOf`, `inScope`, registered in sources/index.js. `inbox list`, `inbox show` and the linked-ticket read work for Jira. A stand-in Jira server in the tests. AC-002, AC-004 (reading who set the status).
3. Writing. Pull with best-effort claim (re-read, refuse if it left the ready status, transition to the in-progress status, assign unless off, comment with the work reference, move back if the import fails); `tracker sync | comment | transition | release`; attachments through the 303 without the credential; Markdown-to-ADF for comments. Capabilities say `claim: 'best-effort'`, `readiness: 'configured'`, no `columns`/`move`. AC-003, AC-004, AC-005.
4. Connecting and the console. `yallaflow tracker connect <site> --provider jira --email …` (token from stdin), `tracker map` for a Jira project and ready status; the Ticket Hub's Jira card becomes active (connect form, project and status pickers), tickets show their key, readiness reads "Ready (status …) set by …" and the pull note says best-effort. Docs and CHANGELOG. AC-006.
5. The real run on the owner's Jira Cloud test project (AC-008): list, preview, pull, comment, sync on DONE, release; what differs from the stand-in is fixed and added to the tests.

Risks: a team workflow with no transition to the mapped status (refused with the transitions that exist); changelog longer than one page (read page by page up to a fixed cap, then "nobody can be named" and the readiness gate applies); two pulls at once (said plainly as best-effort); API tokens that expire (the connection check names it).

Not changed: the Engineering Tracker Protocol, Tasks Sys behaviour, tracker.json schemaVersion 1, the `intake ticket jira:KEY --fetch` path and its environment variables.

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
