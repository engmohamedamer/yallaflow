# PF-0241 — Clean up test temp folders on exit

## Raw Request

Tests leave temp folders in /tmp forever (~100k dirs, 33GB). Make the test preload give each test process its own TMPDIR and delete it when the process exits.

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** bug
**Scope:** bounded
**Confidence:** high
**Reason:** One preload file change; tests create temp dirs via os.tmpdir() and never remove them
**Timestamp:** 2026-12-05T23:41:27.231Z
**Workflow:** bug
**Required capabilities:** discover, systematic-debugging, implement, verify
**Behavior contract:** registry v10
**Skills:** context-discovery, systematic-debugging, implementation, verification
**Read-only:** no

## Intake

## Known Facts

## Open Questions

## Reproduction

## Evidence

## Hypothesis

## Root Cause

## Discovery

## Specification / Expected Behavior

## Implementation Plan

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
