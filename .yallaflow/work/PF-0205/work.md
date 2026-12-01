# PF-0205 — The console updates the tracker ticket by itself: when a work item pulled from the tracker becomes DONE (or is closed), the running console runs yallaflow tracker sync for it once, with the same rules as the manual button (write-back on, ticket still held, same tracker); a failure is shown and not retried until the item changes or the developer presses Update the ticket now

## Raw Request

The console updates the tracker ticket by itself: when a work item pulled from the tracker becomes DONE (or is closed), the running console runs yallaflow tracker sync for it once, with the same rules as the manual button (write-back on, ticket still held, same tracker); a failure is shown and not retried until the item changes or the developer presses Update the ticket now

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** change
**Scope:** bounded
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow change --scope bounded`.
**Timestamp:** 2026-12-01T09:16:06.598Z
**Workflow:** change
**Required capabilities:** discover, clarify, plan, implement, verify
**Behavior contract:** registry v9
**Skills:** context-discovery, requirement-clarification, implementation-planning, implementation, verification
**Read-only:** no

## Intake

## Known Facts

## Open Questions

## Requirement

## Business Rules

## Acceptance Criteria

## Discovery

- Owner (2026-12-01, agent session): "the console shuld send updates to the ticket" — answer to whether a finished ticket should update itself.
- src/commands/finish.js trackerFollowUp: finish is read-only and only names `yallaflow tracker sync <id>` as an agent follow-up for a DONE item whose ticket was not synced (write-back on, ticket held, same origin).
- src/commands/tracker.js sync: comments the outcome; DONE → doneState transition, closed → release back to Ready; skips when the digest is unchanged; failures are recorded in tracker.json and never change the work item.
- src/console/inbox.js trackerAction runs the same CLI through runner.write (the "Update the ticket now" button). src/console/server.js watch() fires on every .yallaflow change (debounced).
- src/tracker/config.js: a console connection (PF-0200) implies writeBack true; a config.yaml entry needs writeBack: true.

## Specification / Expected Behavior

- The running console (not read-only, not a monitored project) checks linked work items after each workspace change and at start. For an item whose tracker.json holds the ticket, whose tracker settings allow write-back to the same origin, and that is DONE (open) or closed while its last sync does not record that state, it runs `yallaflow tracker sync <id>` once through the project's write queue.
- One attempt per item and state per console run: a failure is not retried automatically (it stays in tracker.json and the ticket tab, and the manual button still works); a new state tries again.
- Intermediate stages are not posted. finish, the CLI and the agent rules are unchanged.

## Implementation Plan

1. src/console/autosync.js: dueForSync(root) lists items needing a sync (reads tracker.json, meta, tracker config; no network); createAutoSync(runner) runs each once per item+state, one at a time per project.
2. src/console/server.js: call it from the workspace watcher and at start for managed projects when the console is not read-only.
3. resources/console/app.js: ticket tab copy says the console updates the ticket by itself when the work finishes.
4. Tests in test/console-tracker-autosync.test.js; docs (docs/console.md, CHANGELOG.md).

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
