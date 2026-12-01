# PF-0202 — Agent sessions allow safe yallaflow commands by default: a yallaflow rule active from session start, any yallaflow <command> --help, and read-only yallaflow commands (doctor without --clear-lock, health, branches, upgrade status/plan, refresh check/preview/backups, shared status/check, work show, verify list); commands that decide for the developer or change the project keep asking

## Raw Request

Agent sessions allow safe yallaflow commands by default: a yallaflow rule active from session start, any yallaflow <command> --help, and read-only yallaflow commands (doctor without --clear-lock, health, branches, upgrade status/plan, refresh check/preview/backups, shared status/check, work show, verify list); commands that decide for the developer or change the project keep asking

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** change
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow change --scope architectural`.
**Timestamp:** 2026-12-01T00:21:11.716Z
**Workflow:** change
**Required capabilities:** discover, clarify, brainstorm, plan, implement, verify, converge, review
**Behavior contract:** registry v9
**Skills:** context-discovery, requirement-clarification, design-exploration, implementation-planning, implementation, verification, delivery-convergence, code-review
**Read-only:** no

## Intake

## Known Facts

## Open Questions

## Requirement

## Business Rules

## Acceptance Criteria

## Discovery

- Owner (2026-12-01, session screenshot): the agent keeps asking to run yallaflow commands (one exact rule per `yallaflow <command> --help`); it should have yallaflow permission by default.
- src/agents/grants.js: rule kind `yallaflow` (PF-0195) exists but is created only when the developer picks it on a request card; its allow list (YF_ANY, YF_SUB) omits `<command> --help` and read-only commands such as doctor, health, branches, upgrade, refresh check/preview/backups, shared status/check, work show, verify list. Decision and project-changing commands are excluded on purpose.
- src/cli.js:577: any exact `--help`/`-h` in a command's scope prints help and never runs it (test/cli-help-safety.test.js).
- src/agents/bridge.js: SessionRules are in memory per session key (ruleSessionKey); liveRule() matches requests against them.

## Specification / Expected Behavior

Scope: the agent runs the yallaflow commands it needs for its own work without asking each time. Out of scope: commands that decide for the developer or change the project setup, tracker writes (including `tracker sync`), `verify` runs, and every non-yallaflow command (unchanged).

- REQ-001 Every agent session (Codex or Claude Code) starts with the `yallaflow` rule active, listed in the session rules strip as "YallaFlow work commands (default)" with its Stop button. Stopping it ends it for that session only; it is not added again in that session. Rules stay in memory only.
- REQ-002 The `yallaflow` rule also allows: any yallaflow command with an exact `--help`/`-h` argument before any `--`; `doctor` without `--clear-lock`; `health`; `branches` without `configure`; `upgrade status|plan`; `refresh check|preview|backups`; `shared status|check`; `work show`; `verify list`.
- REQ-003 Everything else keeps asking as today: approve, feedback, answer, question answer/resolve, work hold/resume/close, reopen, baseline approve/feedback, intake, inbox pull, tracker sync/comment/transition/release/connect/disconnect, shared enable/integrate, refresh apply/restore, branches configure, doctor --clear-lock, verify runs, and any --file outside the project or temporary folder.

Security: no new kind of permission; the rule kind, matching and file-path check exist (PF-0195). Human decisions and project-changing commands are never auto-allowed. Each request allowed by the rule is still logged.

Acceptance criteria:
- AC-001 (REQ-001) A new Codex session and a newly connected Claude Code session list the default yallaflow rule; `yallaflow guide PF-1` is allowed without a card; after Stop the same request asks again in that session.
- AC-002 (REQ-002) `yallaflow doctor --help`, `refresh --help`, `history --help`, `approve --help`, `health`, `shared status`, `work show PF-1` are allowed by the rule.
- AC-003 (REQ-003) `approve PF-1 --stage plan`, `feedback …`, `work close …`, `tracker sync PF-1`, `inbox pull 12`, `refresh apply`, `doctor --clear-lock`, `verify PF-1 -- npm test`, `intake x.pdf`, and `approve PF-1 -- --help` still ask.
- AC-004 (REQ-001..003) The full test suite passes; existing session-rule tests keep passing.

## Implementation Plan

1. src/agents/grants.js: extend yallaflowAllowed with an exact --help/-h (before any `--`) path and the read-only commands of REQ-002 (doctor without --clear-lock, health, branches without configure, upgrade status|plan, refresh check|preview|backups, shared status|check, work show, verify list); keep the --file folder check.
2. src/agents/bridge.js: seed a `yallaflow` rule labelled "YallaFlow work commands (default)" the first time a session key is seen (liveRule and the rules listing), at most once per session key, so Stop stays effective; broadcast rules.changed.
3. Tests in test/session-rules.test.js for AC-001..AC-003; full suite (AC-004).
4. docs/agents.md: the default rule and what still asks.

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
