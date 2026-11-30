# PF-0200 — Connect the tracker from the console (link + token, once per user)

## Raw Request

Tracker connection from the console: on the Approved tickets page a Tasks Sys icon opens Configure, where the developer enters the tracker link and token once; no env var or config.yaml editing

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** bounded
**Confidence:** high
**Reason:** Follow-up to PF-0199 (DONE): replaces env-var/config.yaml setup with a one-time Configure dialog in the console. One user-level connection file (outside the repo, owner-only permissions) plus a console route and dialog; tracker protocol, pull and sync logic unchanged. Token handling is security-relevant but contained: stored only in the user's own config dir, never in .yallaflow or output.
**Timestamp:** 2026-11-30T22:41:09.039Z
**Workflow:** feature
**Required capabilities:** discover, clarify, implement, verify, converge
**Behavior contract:** registry v9
**Skills:** context-discovery, requirement-clarification, implementation, verification, delivery-convergence
**Read-only:** no

## Intake

## Known Facts

## Open Questions

## Requirement

## Business Rules

## Acceptance Criteria

## Discovery

## Specification / Expected Behavior

## Implementation Plan

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
