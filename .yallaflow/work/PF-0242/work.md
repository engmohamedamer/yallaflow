# PF-0242 — Workspace board for teams: person filter, archive of finished work, ticket number on cards, and work groups (labels)

## Raw Request

Workspace board for teams: person filter, archive of finished work, ticket number on cards, and work groups (labels)

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** bounded
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow feature --scope bounded`.
**Timestamp:** 2026-12-29T10:10:41.194Z
**Workflow:** feature
**Required capabilities:** discover, clarify, implement, verify, converge
**Behavior contract:** registry v10
**Skills:** context-discovery, requirement-clarification, implementation, verification, delivery-convergence
**Read-only:** no

## Intake

## Known Facts

## Open Questions

## Requirement

REQ-001 person filter, REQ-002 archive of finished work, REQ-003 ticket number on cards, REQ-004 work groups (labels). Recorded in requirements.yaml.

Choices I made where the request left room (rulings in the ledger):
- "Mine" means the item was created from this checkout (clone tag) or by the same Git email.
- The archive is a view, not a new state: finished or closed items with no activity for 7 days leave the board and are shown again with one switch. The Work index keeps listing everything.
- A group is a label stored on the work item (shared with the team through Git). A pulled ticket brings its tracker labels as its first groups.

## Business Rules

## Acceptance Criteria

## Discovery

Request (owner, 2026-12-29, relaying the development team; SRC-0123 shows a Shared Project board with 38 open items from four checkouts): the board is crowded; they want an archive or a way to hide work, a filter for the tasks of the person who has the console open, the Amasi board ticket number on each card, and a way to group similar tasks (for example every "attendance" task) for review and testing.

What the code shows:
- The board is `stationBoard()` / `pchip()` in resources/console/app.js; filters are `flt` + `vis()` (search, state, type). Finished items stay in the Done column forever (4 shown, "+N more").
- Snapshot items come from `collectItem()` in src/flow/snapshot.js. They carry no creator, no ticket and no label today.
- In a Shared Project each work item has work/<id>/memory.yaml `createdBy {actor {name,email}, cloneTag, branch}` (src/shared/memory.js). This checkout's tag is in local/identity.yaml. A single-user project has neither, so a person filter has nothing to show there.
- A pulled ticket is linked in work/<id>/tracker.json (`ticket {id,key,url,title}`, `tracker {name,origin}`); only the item page shows it.
- meta.yaml has no unknown-field validation; work lifecycle commands live under `yallaflow work`; the console runs CLI commands through src/console/actions.js `actionArgs`.
- Console tests extract fragments of app.js and run them in node:vm; the snapshot is checked against resources/schemas/snapshot-1.schema.json.

## Specification / Expected Behavior

## Implementation Plan

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result

## Source Added

**Source ID:** SRC-0123
**Type:** file
**Name:** board-crowded.jpeg

Raw source preserved in: `.yallaflow/sources/SRC-0123/board-crowded.jpeg`. Read it directly; it is not duplicated here.
