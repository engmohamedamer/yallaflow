# PF-0226 — Work item isolation between agent sessions: can a session accidentally act on another session's work item (two incidents on 2026-12-01: PF-0210 advanced by the wrong session; V-001 recorded on PF-0222 by the wrong session)?

## Raw Request

Work item isolation between agent sessions: can a session accidentally act on another session's work item (two incidents on 2026-12-01: PF-0210 advanced by the wrong session; V-001 recorded on PF-0222 by the wrong session)?

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** investigation
**Scope:** spike
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow investigate --scope spike`.
**Timestamp:** 2026-12-01T13:33:20.631Z
**Workflow:** investigation
**Required capabilities:** discover, systematic-debugging, verify
**Behavior contract:** registry v10
**Skills:** context-discovery, systematic-debugging, verification
**Read-only:** yes

## Intake

## Known Facts

## Open Questions

## Investigation Question

## Evidence

## Findings

## Conclusion

## Discovery

**Incidents (2026-12-01).**
1. Session yallaflow-dd ran `yallaflow advance PF-0210` meaning its own new item (PF-0214). PF-0210 belonged to yallaflow-81 and was already DONE, so nothing changed (ledger checked).
2. Session yallaflow-81 assumed its new bug would be PF-0222 and ran `verify`, `checkpoint` and `advance` with that id. PF-0222 belonged to yallaflow-dd. V-001 (failed, unrelated test) was appended to PF-0222's evidence ledger; checkpoints, stage and progress were unchanged. Explained by a ruling on PF-0222.
Both came from **guessing the next sequential id** while another session in the same checkout was creating items, instead of reading the id that `start`/`change`/`bug` printed.

**What the code does.**
- No session ↔ work-item binding exists. Commands take an explicit id and act on any existing item: `advanceActiveWork` (src/core/transitions.js:29-45), `checkpoint` (src/commands/checkpoint.js:9,26), `verify` (src/commands/verify.js:52,154). Nothing records which session owns an item.
- Without an id, commands use `state.activeWork` (`.yallaflow/state/current.yaml`, one per checkout; `.yallaflow/local/state/current.yaml` in a Shared Project). Two sessions in one checkout share it, so an id-less command can act on the other session's active item.
- Ids are sequential per checkout (`nextWorkId`, src/core/workspace.js:147-153). Shared Project Mode tags ids per checkout (`allocateCheckoutId`, src/shared/identity.js), which separates checkouts, not sessions in the same checkout.
- What does protect: lifecycle guards (held/closed refuse progress, `assertProgressAllowed`); a DONE item cannot advance; stage gates need the item's own checkpoints; ledgers are append-only, so a wrong write is visible and never erases history; a repeated `--complete` is a no-op ("Checkpoint already completed; no changes recorded", src/core/progress.js:256-257).
- What does not: `verify`, `checkpoint --ruling`, `limitation add`, `question add`, `knowledge propose` (and promote, when the target is near completion) and `advance` (when the target's own checkpoints allow it) all accept another session's item.
- The console's agent bridge binds one agent session to one work item (`session.record.workId`, src/agents/bridge.js:707-712), but that binding is not passed to the CLI the agent runs, so the CLI cannot check it. Parallel lanes (separate worktrees) isolate by checkout.

**Conclusion.** The current protection is not sufficient for several agent sessions sharing one checkout. It limits damage (append-only, stage gates) but does not prevent a mistaken write. Two different sessions made the same mistake on the same day.

**Options for the owner (not implemented; architecture change needs approval).**
- A. Contract only: agents must use the id printed by start/route/direct commands and never guess the next one; `guide` and `finish` already print the id. Cheapest; relies on agents.
- B. Soft session binding: work items record the creating session (an opaque `YALLAFLOW_SESSION` value the console bridge and the agent bootstrap can set). A mutating command from a different session prints a warning and needs `--other-session` to proceed. Missing value (plain terminal) keeps today's behaviour.
- C. Per-session active work: keep `activeWork` per session id when one is set, so id-less commands never pick up another session's item.
Recommended: A now (contract text), B + C as one small Core change after approval.

## Specification / Expected Behavior

## Implementation Plan

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
