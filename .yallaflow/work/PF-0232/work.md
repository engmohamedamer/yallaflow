# PF-0232 — Retired facts: a dedicated retired state with reason, actor, time and work item; excluded from active knowledge and agent context; kept in history; ledger schema 3 written only when a project retires a fact, with the existing minimum-version confirmation, so older YallaFlow never misreads it; shared-project integration

## Raw Request

Retired facts: a dedicated retired state with reason, actor, time and work item; excluded from active knowledge and agent context; kept in history; ledger schema 3 written only when a project retires a fact, with the existing minimum-version confirmation, so older YallaFlow never misreads it; shared-project integration

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow feature --scope architectural`.
**Timestamp:** 2026-12-01T14:20:43.131Z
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

- Fact states are current, superseded and disputed (src/context/constants.js:33). About 20 places treat "not superseded" as active, among them:
  - freshness.js:38,65,76; summary.js:16,93; ledger.js:97; projection.js:156,177;
  - baseline/understanding.js:30; commands/shared.js:142; commands/context.js:80,112;
  - overview/collect.js:79; console/facts.js:11; shared/memory.js:72,113,394; knowledge/store.js:359.
- **Compatibility, reviewed before choosing a mechanism.**
  - loadContextLedger refuses only a newer ledger schemaVersion (ledger.js:60-66) and does not validate states on load. So YallaFlow 1.5.5 would load a retired fact and count it as active. That is a silent misreading.
  - New ledgers start at schema v1 and move to v2 only when their content requires it (ledger.js:142-150), and older CLIs refuse a newer schema with "written by a newer YallaFlow… nothing was read or changed" (unsupportedSchemaMessage).
  - The project minimum version (config.yaml yallaflow.minimumVersion, raised with --accept-minimum-version for hold/close, src/core/lifecycle.js:59-141) stops older CLIs before any mutation.
- Shared integration plans relation actions (src/shared/memory.js:47 INTEGRATION_ACTIONS, planIntegration ~197). Fingerprints cover the whole fact (src/shared/fingerprint.js:32).

## Architecture / Technical Decisions

Classify only relevant decisions as confirmed, proposed, unresolved, or not applicable.

## Design

## Specification

### Goal and Scope

A tracked retirement for a fact that is no longer true and has no replacement. Source: research/project-intelligence/phase-2-plan.md §2 and the owner's Phase 2 decision 1 of 2026-12-01.


### Actors and Permissions

### Functional Requirements and Business Rules

- **New state `retired`.** A fact enters it only through `knowledge propose --retires CTX-#### --summary <reason>` and promote. Within a review session (PF-0231) that is `knowledge retire <session> <CTX> --reason TEXT`.
  - It records `retired: { reason, at, workId, candidateId }` and a history event `{ action: 'retired', at, workId, candidateId, reason }`. Session provenance stays in review.yaml.
- **Only an active fact can be retired.** A current or disputed fact can; a superseded or retired fact is refused.
- **A retired fact cannot be reconfirmed, superseded or disputed.**
- **A retired fact is never active knowledge.** It is excluded from:
  - counts, needs care and revalidate lists;
  - brief and context status totals;
  - the PROJECT.md and context/*.md projections;
  - agent context (handoff and resume lines);
  - overview areas;
  - Shared memory "added" detection;
  - baseline understanding counts.
- **It stays visible in history.** `context list --all` and `context show/history`, and freshness is HISTORICAL. context status reports "N retired (historical)" beside "superseded (historical)".
- **One shared rule.** A helper `isActiveFact(fact)` (state not superseded and not retired) replaces the ad-hoc `state !== 'superseded'` checks.

### Workflows and Lifecycle

### Data and Integrations

- **Compatibility, without forcing upgrades.**
  - Ledger schema v3 adds the retired state. A ledger is written as v3 only when it contains a retired fact; otherwise it stays v1/v2 exactly as today.
  - YallaFlow 1.6.0 reads v1, v2 and v3. Older versions meet a v3 ledger with their existing refusal ("written by a newer YallaFlow… nothing was read or changed"), so they can never miscount a retired fact. Projects that never retire anything are unaffected.
  - **No project minimum-version raise.** The schema refusal already covers every reader of project memory, and a minimum version would also block unrelated older-CLI work. This is the smallest mechanism that prevents misreading.
- **Shared Project.**
  - On a feature branch the retirement is staged in the work's memory delta (relation type retires).
  - `shared integrate` gains the action `retired`, with the same base-fingerprint check as supersede (changed-since-base, competing-update).
  - Integrating it writes schema v3 to canonical memory.

### Validation and Error Behavior

A reason is required (1–1000 characters). Retiring a superseded or retired fact is refused with its state. Retire needs a work item at a knowledge-review stage, like every promotion. Nothing is written on refusal.


### Security and Privacy

The reason is redacted by the existing ledger writer. No new file or network access.


### UI / Screens

### Acceptance Criteria

Recorded as AC-001..AC-006 (requirement record).


### Unresolved Items

## Implementation Plan

1. constants: FACT_STATES and HISTORY_ACTIONS gain retired; CONTEXT_SCHEMA_VERSION 3, SUPPORTED [1, 2, 3]; isActiveFact helper.
2. ledger.js: ops.retire, validation of retired facts, and schema promotion to v3 only when a retired fact exists.
3. knowledge store and promotion: relation type `retires` (propose --retires), promoteContext → ops.retire, staging, and planIntegration action `retired` in shared/memory.js.
4. Replace every active-fact check with isActiveFact; projections, summary, freshness HISTORICAL, overview, console facts filter (retired under history), context status line.
5. CLI: `knowledge propose --retires`, help, and `knowledge retire <session>` (with PF-0231).
6. test/knowledge-retire.test.js: retire and exclusions everywhere, history kept, v1/v2 ledgers unchanged until a retire, v3 written after it, a simulated older reader refused, shared staging and integration with a competing update, invalid retires refused.
7. Docs: docs/knowledge.md and the CHANGELOG compatibility note.

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
