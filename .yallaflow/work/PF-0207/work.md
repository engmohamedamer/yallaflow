# PF-0207 — Investigate external ticket integration (Tasks Sys / Tracker Inbox) and multi-provider readiness; research report only, no code changes

## Raw Request

Investigate external ticket integration (Tasks Sys / Tracker Inbox) and multi-provider readiness; research report only, no code changes

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** investigation
**Scope:** bounded
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow investigate --scope bounded`.
**Timestamp:** 2026-12-01T10:37:05.836Z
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

- V-001: node --test test/tracker-inbox.test.js test/console-tracker-autosync.test.js test/ticket-intake.test.js — 46/46 pass.
- Tasks Sys server read-only at ~/Amasi/DockerApps/tasks (92878a9): routes/api.php, EngineeringTaskController, TaskApprovalController, EngineeringTokenController, EngineeringWorkflow, config/engineering.php.
- Provider docs used: developer.atlassian.com (jira rate-limiting, webhooks, OAuth scopes, attachments), learn.microsoft.com (azure devops rate limits, work items update, WIQL, updates list, attachments), docs.github.com (REST rate limits, GraphQL limits, issues, issue events, fine-grained PAT permissions, Projects API, webhooks), docs.gitlab.com (gitlab.com rate limits, REST, issues, resource label events, markdown uploads, labels, PATs).

## Findings

Full report: research/ticket-hub/README.md (saved under PF-0208).
- Two layers: provider-neutral intake (registry: github, jira, azure-devops, tracker-api) and a Tasks-Sys-only Tracker Inbox (src/tracker/*, commands/inbox.js, commands/tracker.js, console/inbox.js, console/autosync.js).
- One connection per machine user and one tracker per project; with the user connection every project lists approved tickets from all boards the token's user belongs to (boardId null).
- Defect: attachments of a pulled ticket are not downloaded when the token comes from the saved connection (tracker-api attachmentRequest reads config.baseUrl and env only; `new URL('')` throws Invalid URL). Not covered by tests.
- Status sync is one-way outbound; no inbound updates; no retries by design; ready list capped at 50 without a cursor.
- docs/tracker-inbox.md Security section still says env-only token (drift since PF-0200).

## Conclusion

Recommend option B: a small TicketSource contract plus a connection registry (v1 connection migrated as `tasks-sys`), readiness policy with enforced/convention provenance, capability flags; reuse intake adapters. Fix the attachment defect and per-project board scoping first. Awaiting the owner's decisions (report section 11).

## Discovery

## Specification / Expected Behavior

## Implementation Plan

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
