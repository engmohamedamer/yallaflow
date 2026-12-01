# PF-0231 — Knowledge review sessions: a lightweight tracked knowledge-review work type (one session for one or many facts, off the Workspace board), knowledge confirm with a Core guard bound to reviewed evidence fingerprints (rejected if evidence changed again), knowledge correct and dispute through the existing replacement and dispute mechanisms

## Raw Request

Knowledge review sessions: a lightweight tracked knowledge-review work type (one session for one or many facts, off the Workspace board), knowledge confirm with a Core guard bound to reviewed evidence fingerprints (rejected if evidence changed again), knowledge correct and dispute through the existing replacement and dispute mechanisms

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow feature --scope architectural`.
**Timestamp:** 2026-12-01T14:20:42.718Z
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

- Knowledge changes go through proposeKnowledge/promoteKnowledge (src/knowledge/store.js:75, src/knowledge/promotion.js:24). They are gated by assertKnowledgeReviewAllowed (store.js:196): a stage near completion plus fresh verification, except for investigations.
- Reconfirm replaces evidence with re-normalized entries (fresh hashes) and keeps the old ones in history. Supersede and dispute already exist (src/context/ledger.js).
- Work types and policies: src/behavior/constants.js and policy.js. Workflows: src/core/workflows.js. Capabilities resolve to registry skills generically (src/skills/resolver.js), and only the existing discover and verify are needed (registry stays v10).
- createRoutedWork(root, request, decision, { keepActive: true }) creates routed work without taking the checkout's active item (src/behavior/routing.js:59).
- PF-0230 `context diff` returns revision.currentHash (sha256 of the current file) and base, for binding a review.

## Architecture / Technical Decisions

Classify only relevant decisions as confirmed, proposed, unresolved, or not applicable.

## Design

## Specification

### Goal and Scope

Tracked knowledge review sessions with confirm (guarded), correct and dispute. Retire is PF-0232; console routes and UI are PF-0233. Source: research/project-intelligence/phase-2-plan.md and the owner's Phase 2 decisions of 2026-12-01.


### Actors and Permissions

The developer, in the console or a terminal, and agents. Every action is recorded with the session work item; console actions add the existing console provenance (identity not verified). No action applies an agent proposal by itself.


### Functional Requirements and Business Rules

- **Work type `knowledge-review`.** Scope bounded only. Policy: discover, verify. Read-only for code: no write stage, and guidance never authorizes code edits. Workflow INTAKE → REVIEW → VERIFICATION → DONE. Knowledge disposition is allowed in REVIEW, VERIFICATION and DONE, without the fresh-code-verification rule.
- **`knowledge session start [--title] [--fact CTX]... [--new]`.**
  - Reuses the checkout's open session ("Using review session PF-…") or creates one ("Created PF-…"); one session serves one fact or many.
  - Creating never takes the active work item, records the discovery checkpoint (the facts named) and advances to REVIEW.
- **`knowledge review-evidence <session> <CTX> <path> --revision <sha256> [--full|--attest]`.**
  - Recorded only for repository evidence of the fact, and only when `--revision` equals the file's current hash. Otherwise it is refused: the file changed after it was viewed.
  - `--full` means every page of the change was viewed; `--attest` means reviewed another way. Without either, the acknowledgement is partial and does not count.
- **`knowledge confirm <session> <CTX> [--note]`.**
  - Every changed evidence file needs a counting acknowledgement whose revision equals the file's current hash; a file changed again after review is refused.
  - Missing evidence cannot be confirmed. Disputed or superseded facts are refused.
  - On success it proposes and promotes `--reconfirms`: repository evidence re-cited (new hashes, old evidence kept in history), runtime and user evidence kept, plus `user: reviewed changes in <paths> since <base> (review session <id>)`.
- **`knowledge correct <session> <CTX> --summary --evidence...`** supersedes.
- **`knowledge dispute <session> <CTX> --reason --evidence...`** disputes.
- **`knowledge session finish <session>`.** Refuses an empty session. Otherwise it records a verification run of `yallaflow context status`, completes verification and moves the session to DONE.
- **`knowledge session status [<session>] [--json]`.**


### Workflows and Lifecycle

### Data and Integrations

`work/<id>/review.yaml` (new, CLI-owned): facts, acknowledgements {fact, path, revision, base, method full|attest|partial, at, provenance}, actions {action, fact, candidate, result fact, at, provenance}. The ledger schema is unchanged for these actions. In a Shared Project, promotions are staged on feature branches as today.


### Validation and Error Behavior

Every refusal names the fact and file and what to do next (view again, correct or retire). Nothing is written on refusal.


### Security and Privacy

No file content is stored: acknowledgements keep hashes and paths only. Summaries and notes are redacted by the existing ledger writers.


### UI / Screens

### Acceptance Criteria

Recorded as AC-001..AC-006 (requirement record).


### Unresolved Items

## Implementation Plan

1. Type, policy and workflow: WORK_TYPES, POLICIES, WORKFLOWS, domain types, guidance, isKnowledgeReviewStage and assertKnowledgeReviewAllowed.
2. src/knowledge/session.js: start/reuse, review.yaml, acknowledgements, confirm guard, correct, dispute, finish, status. Register review.yaml in src/core/ownership.js.
3. CLI subcommands, help text and read-only actions.
4. test/knowledge-review-session.test.js covering the guard cases, one session for many facts, correct and dispute, no active-item takeover, finish, Shared staging and provenance.
5. Docs: docs/knowledge.md and the CLI reference.

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
