# PF-0219 — Ticket readiness policy: distinguish enforced approval from configured readiness per ticket source, record approval provenance (kind, actor, time, evidence) on pulled tickets, and require a human ticket-readiness decision inside YallaFlow when the readiness marker was set by the automation identity or no trustworthy actor evidence exists (Phase 2 item 5)

## Raw Request

Ticket readiness policy: distinguish enforced approval from configured readiness per ticket source, record approval provenance (kind, actor, time, evidence) on pulled tickets, and require a human ticket-readiness decision inside YallaFlow when the readiness marker was set by the automation identity or no trustworthy actor evidence exists (Phase 2 item 5)

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** change
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow change --scope architectural`.
**Timestamp:** 2026-12-01T12:59:27.115Z
**Workflow:** change
**Required capabilities:** discover, clarify, brainstorm, plan, implement, verify, converge, review
**Behavior contract:** registry v10
**Skills:** context-discovery, requirement-clarification, design-exploration, implementation-planning, implementation, verification, delivery-convergence, code-review
**Read-only:** no

## Intake

## Known Facts

## Open Questions

## Requirement

## Business Rules

## Acceptance Criteria

## Discovery

## Specification / Expected Behavior

Source of intent: the owner's approved decisions of 2026-12-01 (approval and readiness) and the approved Phase 2 plan, section 5 (research/ticket-hub/phase-2-plan.md).

**Readiness kinds.** Each ticket source declares one:
- `enforced`: the tracker decides (Tasks Sys).
- `configured`: a status, label or field the project chose (future providers).

**Decision.** `decideReadiness({ readiness, policy, automationActor })` in `src/tracker/readiness.js` returns one of:
- `not-ready`: the pull is refused, as today.
- `enforced`: the tracker approved it.
- `accepted`: configured readiness set by a named person who is not the automation identity, under the `actor-evidence` policy.
- `needs-human`: configured readiness under the `human-in-yallaflow` policy, or set by the automation identity, or with no actor.

Configured readiness is never labelled "approved".

**Recording.** The link (`tracker.json`) gets `approval: { kind, status, by, at, evidence }`. The ticket source metadata `approval` also carries `kind`. Rendering:
- enforced: "Approved for development: X — time".
- configured: "Ready by a configured rule (not an approval): set by X".

**Human decision.** For `needs-human`, the pull still creates the pending intake work item, but requests the new `ticket-readiness` gate. `yallaflow route` refuses that item, in every interaction mode (`reviewGateBlocker` with `alwaysHuman`), until a person runs `yallaflow approve <id> --stage ticket-readiness --note "<their words>"`. `guide` names the same blocker. The agent contract gains one line: never approve `ticket-readiness` on your own.

**Policy config.**
- A source entry may say `readiness: { kind: 'configured', rule: {...}, approval: 'actor-evidence' | 'human-in-yallaflow' }`, only for a provider whose capability is `configured`.
- `tracker-api` stays `enforced`, and validation refuses anything else for it.
- The default approval mode is `actor-evidence`.

**Not in scope.** No provider with configured readiness ships. The configured path is exercised in tests through a test-only source registered via a documented seam (`registerSource`, used only by tests). A source may also provide `resolveSettings(entry, env)` and `whoami(conn)`, which is how a future provider plugs into connection resolution and identifies its automation account.

## Implementation Plan

1. `src/tracker/readiness.js`: `decideReadiness`, `READINESS_POLICIES`, and the text helpers.
2. `src/tracker/sources/index.js`: `registerSource` (test seam), the optional `resolveSettings` and `whoami` in the contract. `connections.js` uses `source.resolveSettings` for providers other than `tracker-api`.
3. `shared/config.js`: validate `readiness.kind` and `readiness.approval`. Allow `configured` only for providers listed as configured-capable (none ship).
4. `inbox.js` pull: compute the decision after the board and approval checks. Store `approval` on the link and pass `kind` into the ticket metadata. For `needs-human`, request the `ticket-readiness` gate inside `onCreated`, and report it in the output (JSON `pulled.readiness`).
5. `behavior/interaction.js`: add `ticket-readiness` to `GATE_NAMES` (off by default; enforced through `alwaysHuman` only when the link needs it).
6. `commands/route.js` and the guide blockers: refuse or name the pending `ticket-readiness` gate for a linked work item whose `approval.status` is `needs-human` and not yet approved.
7. Ticket rendering and metadata: approval `kind` and `evidence`.
8. Agent contract v13, Tracker Inbox sequence: the agent never approves `ticket-readiness`.
9. Tests:
   - unit tests for `decideReadiness`;
   - an in-process pull with a test configured source: automation actor and no actor lead to the gate and a refused route, and `approve` then lets it route; a human actor is accepted with no gate; `human-in-yallaflow` always requires the gate;
   - the Tasks Sys enforced path is unchanged.

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
