# PF-0237 — Project Intelligence Core: structured module, business-flow and product knowledge (agent drafts, human approval, schema v3), agent-assisted review proposals bound to evidence revisions with individual and batch approval, review planning grouped by shared evidence, narrow symbol and range evidence fingerprints, and the Shared Project minimum-version guard for 1.6.0-only staged changes

## Raw Request

Project Intelligence Core: structured module, business-flow and product knowledge (agent drafts, human approval, schema v3), agent-assisted review proposals bound to evidence revisions with individual and batch approval, review planning grouped by shared evidence, narrow symbol and range evidence fingerprints, and the Shared Project minimum-version guard for 1.6.0-only staged changes

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow feature --scope architectural`.
**Timestamp:** 2026-12-01T18:12:10.960Z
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

- Project memory: `src/context/ledger.js` (schema v1–v3; v3 only when a retired fact exists), `src/knowledge/store.js` (candidates, relations), `src/knowledge/promotion.js`, `src/knowledge/session.js` (PF-0231 review sessions: acknowledgements bound to sha256, the confirm guard).
- Evidence: `src/context/evidence.js` already parses `path#Symbol` and `path:12-40` but stores only a file-level `contentHash`; `src/context/freshness.js` compares file hashes, so any change to a large file marks every citing fact (259 of 407 citations here).
- Shared Projects: YallaFlow 1.5.5 `collectPendingDeltas` skips a work item whose knowledge.yaml it cannot validate (`continue`), so a staged 1.6.0-only change (retire, structured fact, fingerprint) is silently left out of `shared integrate` by 1.5.x. The existing force-update mechanism is `config.yaml yallaflow.minimumVersion` (checked by every version since 0.3.10) with an explicit `--accept-minimum-version` confirmation (`src/core/lifecycle.js`).
- Console agent sessions: Codex is started by the console (`bridge.startCodex`, `bridge.message`); Claude Code is user-started and receives console messages over the channel. Agents record through `yallaflow` commands.
- Research and owner decisions: research/project-intelligence/report.md §5–7, phase-2-plan.md; the owner's brief of 2026-12-01 (Project Intelligence Center end to end).

## Architecture / Technical Decisions

Classify only relevant decisions as confirmed, proposed, unresolved, or not applicable.

- Confirmed (owner): no separate intelligence store. Meaning is stored as project-memory facts; code-derived views are computed (PF-0236).
- Proposed: three structured kinds carried by an optional `body` on facts and candidates: `product` (area project), `module` (new area), `business-flow` (new area). Freshness, history, supersede, dispute, retire, Shared staging and redaction are reused unchanged; a flow's step evidence is the fact's evidence.
- Proposed: context schema v3 now means "uses 1.6.0 records": a retired fact, a fact with a body, a fact in a new area, or evidence with a fingerprint. Written only when needed; older versions refuse it with their existing message.
- Proposed: agent drafts are pending knowledge candidates in a knowledge session (purpose `intelligence`); approval is promotion by a human. Agent review proposals live in the session's review.yaml and are applied only by a human, bound to the evidence revisions the agent read.
- Proposed: in a Shared Project, the first staged 1.6.0-only change raises `minimumVersion` to 1.6.0 after explicit confirmation (`--accept-minimum-version 1.6.0`), so 1.5.x refuses instead of skipping it. The package version becomes 1.6.0 locally (not published).

## Design

## Specification

### Goal and Scope

Give the Project Intelligence Center a Core that stores approved business meaning (product overview, modules, business flows) as project memory, lets agents draft it and propose knowledge-review outcomes without ever applying them, and narrows evidence freshness to the symbol or range a fact depends on. Out of scope: the console page (separate items), execution-architecture or session-identity changes.

### Actors and Permissions

- Agent: drafts structured knowledge (`knowledge draft`), records review proposals (`knowledge propose-review`), reads plans (`knowledge review-plan`). Never approves or applies.
- Developer (console or terminal): approves or rejects drafts, applies or declines proposals one by one or in a batch. Console decisions carry the provenance "console, identity not verified".

### Functional Requirements and Business Rules

1. Structured bodies (validated, capped, secrets redacted):
   - `business-flow`: name, purpose, actors[], preconditions[], entryPoints[{label, ref}], steps[{id, actor, action, evidence[], basis code|documented|inferred|question, next[], decision?}], alternatives[], failures[], rules[{text, factId?}], modules[], apis[], entities[].
   - `module`: name, responsibility, capabilities[], paths[], entryPoints[], apis[], entities[], dependsOn[{module, reason, evidence[]}], flows[], constraints[], questions[].
   - `product`: purpose, users[{name, description}], capabilities[], applications[{name, description, path?}], constraints[], risks[], questions[].
   A fact's evidence is the union of its body's evidence references; every step and relationship must cite at least one valid reference or be marked `inferred`/`question`.
2. `knowledge draft <session> --file <body.json> [--supersedes CTX-####]` records a pending candidate (never promoted). `knowledge approve-draft <session> <K-###...>` promotes; `knowledge reject-draft <session> <K-###> --reason` rejects. Updating an approved flow or module is a draft that supersedes it.
3. `knowledge propose-review <session> <CTX-####> --verdict valid|correct|dispute|retire --reasoning TEXT [--summary TEXT] [--evidence REF]...` records P-### with the sha256 of every repository evidence file at proposal time and the fact's fingerprint. correct needs a summary and evidence; dispute needs evidence.
4. `knowledge apply-proposal <session> <P-###...> [--note]` applies each proposal through confirm/correct/dispute/retire. It is refused per proposal if the fact changed or any bound file changed since the proposal. An applied `valid` proposal counts as the review of the changed files (method `agent-proposal`, bound to the same revisions), so the developer does not reread the diff; the confirmation evidence names the proposal. `knowledge decline-proposal <session> <P-###> --reason`.
5. `knowledge review-plan [--fact ...] [--area A] [--path PREFIX] [--stale] --json` groups facts by shared changed evidence file (each file read once), with changed-line counts and an input-size estimate.
6. Sessions get a purpose (`review` default, `intelligence`); one open session per purpose. Session status reports facts, proposals (pending/applied/declined/refused), drafts and progress.
7. Fingerprints: evidence recorded or reconfirmed as `path#Symbol` or `path:a-b` stores `fingerprint` (sha256 of the symbol's text or the range's lines). A matching fingerprint is unchanged even if the rest of the file changed; a range whose lines moved is found again by content; a symbol that cannot be found is stale evidence. Evidence without a fingerprint keeps the file-level rule; nothing existing is upgraded silently.
8. Agent context: `context show` prints bodies; `brief` lists approved flows and modules; `context related <path...>` lists active facts (including flows and modules) whose evidence touches those paths; the agent contract says to read related flows before changing them.
9. Shared Project guard: staging a candidate that needs schema v3 in a Shared Project whose minimumVersion is below 1.6.0 is refused with an explanation unless `--accept-minimum-version 1.6.0` is given; the raise and the staging are written together.

### Workflows and Lifecycle

Draft (pending candidate) → approved (promoted fact, FRESH) → may be stale when cited code changes → agent revalidation proposal → human applies (reconfirm, supersede, dispute, retire). Proposals: pending → applied | declined | refused (revision changed).

### Data and Integrations

context/index.yaml (schema v3 when needed): optional `body` on facts; areas add `module`, `business-flow`; evidence may carry `fingerprint`. knowledge.yaml candidates may carry `body`. review.yaml adds `proposals[]` and `purpose`. Projection adds context/modules.md and context/business-flows.md. No network, no new dependency.

### Validation and Error Behavior

Unknown body fields, missing names, steps without evidence that are not inferred/question, more than 60 steps, text over 1,000 characters, unknown references (module/fact IDs that do not exist) are refused with a message naming the field. Every refusal changes nothing.

### Security and Privacy

Bodies and proposals pass through secret redaction before they are written. Evidence references follow the existing path rules (inside the project, no symlink escape); .env stays citable by path only. Fingerprinting reads only the cited file. Approval is human-only by contract; console provenance is recorded.

### UI / Screens

Not in this item (console items follow).

### Acceptance Criteria

See requirements.yaml (REQ-001..006, AC-001..012).

### Unresolved Items

None blocking.

## Implementation Plan

1. `src/knowledge/structured.js`: body schemas, validation, redaction, evidence extraction; areas and projection targets in `src/knowledge/constants.js`; ledger FACT_FIELDS `body`, validation, `requiresSchemaV3` extension; candidate `body` in store/promotion; projection of flows/modules; `context show` and brief output.
2. `src/knowledge/session.js`: purposes, drafts (draft/approve/reject), proposals (propose-review/apply/decline) with revision binding, `agent-proposal` acknowledgement; `src/commands/knowledge-session.js` and cli wiring.
3. `src/knowledge/review-plan.js`: grouping by changed evidence with diff stats.
4. `src/context/fingerprint.js`: symbol finder (JS/TS/Python/PHP/Go function, class, method, const) and range anchor; evidence normalization records it; freshness uses it.
5. Shared guard in promotion staging plus `--accept-minimum-version 1.6.0`; package version 1.6.0 (tests that pin it updated).
6. `context related`; agent contract paragraph; docs (project-memory.md, cli.md), CHANGELOG.
7. Tests per criterion, including the frozen 1.5.5 CLI refusing v3 and refusing a raised minimum version.

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
