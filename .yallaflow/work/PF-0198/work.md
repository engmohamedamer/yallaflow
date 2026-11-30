# PF-0198 — Apply Command Center direction B (Canvas) to the production console: sidebar IA (Workspace, Agent Control Center, Runtime & Services; supporting Pending actions, Verification, Project knowledge, Analytics, Settings), refined Workspace, new Agent Control Center relationship map, Runtime & Services service graph with inspector, work item drawer plus full page, branch/worktree on items and stale/unresponsive session states; no server behaviour, approval or trust rule changes

## Raw Request

Apply Command Center direction B (Canvas) to the production console: sidebar IA (Workspace, Agent Control Center, Runtime & Services; supporting Pending actions, Verification, Project knowledge, Analytics, Settings), refined Workspace, new Agent Control Center relationship map, Runtime & Services service graph with inspector, work item drawer plus full page, branch/worktree on items and stale/unresponsive session states; no server behaviour, approval or trust rule changes

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow feature --scope architectural`.
**Timestamp:** 2026-11-30T18:52:14.870Z
**Workflow:** feature
**Required capabilities:** discover, clarify, brainstorm, specify, plan, implement, verify, converge, review
**Behavior contract:** registry v9
**Skills:** context-discovery, requirement-clarification, design-exploration, specification, implementation-planning, implementation, verification, delivery-convergence, code-review
**Read-only:** no

## Intake

## Known Facts

## Open Questions

Structured material questions are authoritative in `questions.yaml`.

## Confirmed Decisions

## Discovery

- Owner decision (2026-11-30, in session): direction **B · Canvas** from research/command-center/ (PF-0197); sidebar IA approved; work item as drawer plus full page approved; optional items "do the right thing" → include branch/worktree on items and stale/unresponsive session labels (UI only); defer live log streaming (needs a server stream).
- Capability inventory: research/command-center/capabilities.md (file:line references). Pages affected: topbar()/sidebar (app.js ~322-400), viewMap/viewLines (~804-850), viewItem (~1176) and its tabs (~2530), viewTeam (~5760, sessions/lanes/queues/worktrees/event log), viewRun (~3977, health table, approvals, discovery, overrides, logs).
- Data already in the console: per-session events with timestamps (app.js ~1860-1874 computes since/last step), lanes with branch and path (execView), project branch (projectGit), runtime services with dependsOn, shared, trust, state, ports, open links; discovery suggestions.
- One session per checkout today; Parallel and Automated merge ship disabled; Claude is a user session (send only).

## Architecture / Technical Decisions

Classify only relevant decisions as confirmed, proposed, unresolved, or not applicable.

## Design

Approved visual direction: research/command-center/direction-b (B · Canvas). The production console keeps its stack (plain JS, no build, strict CSP, no runtime dependency) and its existing routes; this work changes layout and presentation only.

## Specification

### Goal and Scope

Apply direction B to the production console. In scope: the sidebar IA, the refined Workspace, a new Agent Control Center (#/team), Runtime & Services (#/run) as a service graph with an inspector, the work item as a quick-look drawer plus a redesigned full page, branch/worktree shown on items, and stale/unresponsive session labels.

Out of scope (explicit exclusions): any server, route-API, approval, permission, trust, queue or merge behaviour change; live log streaming or a merged log view; staged config edits; several sessions per agent; per-item agent assignment; a diff view; enabling parallel lanes or automated merge. Supporting pages (Pending actions panel, Verification, Project knowledge, Analytics, Settings) keep their content; only their place in the navigation changes.

### Actors and Permissions

The developer at the console. Read-only consoles keep hiding every action, as today. Decisions that only the developer can make (gates, questions, permissions, runtime command approvals) keep their current confirmation rules (note + explicit tick, typed gate name, approval card).

### Functional Requirements and Business Rules

- REQ-001 Sidebar: project card on top; core group Workspace (#/map), Agent Control Center (#/team), Runtime & Services (#/run); a labelled Supporting group with Pending actions (opens the existing Needs-you panel, with its count), Verification (#/verify), Project knowledge (#/overview), Analytics (#/insights), Settings (#/settings); All projects in the footer. «المهام» becomes «مساحة العمل». Tablet icon rail and phone bottom tabs (Workspace, Agents, Runtime, Pending, More) follow the same IA; the palette and the More sheet use the same names. No destination appears twice.
- REQ-002 Workspace keeps the seven stations, board and list views, search and filters, and the #/lines full list. Refinements: a Next action bar built from pending decisions (existing decision path), one compact summary row (agents running, runtime up/total, last verification, project knowledge needing care) linking to their pages, every station at the same fixed width ratio with empty stations shorter (owner decision 2026-12-01), cards with type, state (glyph + word), agent if one works on it, branch/worktree when it is not the main checkout, verification badge and a ⋯ menu of the item's existing actions.
- REQ-003 Agent Control Center (#/team) as a relationship map: column 1 agents on this machine and their link to this project (detected, version, sign-in, bootstrap, Claude channel / Terminal mode); column 2 sessions (status, now doing, since, mode, stale/unresponsive label); column 3 work and worktrees (the item each session works on with its station, the queue as a chain with its existing controls, worktrees and lanes; disabled parallel lanes as a dashed "off in this release" node). Connector lines show agent → session → item/worktree. Selecting any node opens an inspector with tabs Activity, Rules & permissions, Controls, offering only existing actions. A pending permission request appears on its session node and in the inspector with the existing Allow once / Allow for this session / Deny and the auto-deny time. The event log, past sessions (resume), lanes & queues, worktree overlap warnings and Review & merge stay reachable on the page.
- REQ-004 Runtime & Services (#/run): a health bar (plain sentence, N of M up, Open app, Start all, Stop project), a Canvas | List switch (List is the existing services table), a service graph grouped by Compose stack / App / Tools / outside YallaFlow with dependsOn arrows and state rings, and discovery suggestions as dashed nodes. Selecting a service opens an inspector with Overview (state, port, open link, command, folder, env names), Logs (last 200 lines + Refresh, as today), Trust (the existing approval card) and Config (existing edit, port change, prerequisites, override reset). Phones always show the list. Shared-service and dependency rules, confirmations and OS capability messages are unchanged.
- REQ-005 Work item: clicking a card or a session/item node opens a quick-look drawer (id, title, type/size, station and state, the Now line with its one primary action, agent/session, branch/worktree, latest verification, Open full page). The full page (#/item/<id>) gets a lifecycle rail with the existing checkpoint trace, the existing tabs in the centre, and a control column (agent & execution, queue position, branch/worktree, gate decision, the item's existing actions).
- REQ-006 Branch/worktree on items: from data the console already has (project branch; lane branch and folder when an item runs in a lane). Shown on cards, the drawer, the full page and session nodes. Never guessed: when unknown it is not shown.
- REQ-007 Session liveness labels (UI only, no automatic action): a session that is starting with no event for 2 minutes reads "Not responding yet"; a session that is working with no event for 10 minutes reads "Quiet for N min". Labels come from the last event time already in the console and clear on the next event.
- REQ-008 Direction B visual language on these pages: indigo accent, soft neutral surfaces, panels used sparingly, a subtle dot grid only on canvas areas, status as glyph + word, Arabic RTL with the canvas mirrored, commands/paths/branches/ids kept LTR; light and dark themes; reduced motion respected.
- REQ-009 Existing behaviour is preserved: every existing capability stays reachable, no server file under src/ changes, and existing tests keep passing (updated only where they pin old markup or labels).

### Workflows and Lifecycle

No workflow, stage or lifecycle rule changes. Every action calls the same API it calls today.

### Data and Integrations

No new API, field or file. The map and graph are computed in the browser from /api/execution, the agent session data, the snapshot and the runtime status the console already loads.

### Validation and Error Behavior

Load errors keep today's error bars. If execution or runtime data cannot be read, the map/graph shows the error and the list remains available. Connectors are decorative (aria-hidden) and are recomputed on render and resize; every relationship is also written as text on the node.

### Security and Privacy

Env values are never shown (names only, as today). Approval cards keep the exact command, folder and env names. No secret appears in the graph, inspector or drawer. CSP stays strict (no inline script, no external resource).

### UI / Screens

Reference: research/command-center/direction-b (screens workspace, agents, item, runtime; states default, empty, blocked, failed, approval). Accessibility: every node is a focusable button with an accessible name that states its relationships; inspector tabs are a tablist; arrow keys move within a column; dialogs keep and return focus; WCAG AA contrast in both themes.

### Acceptance Criteria

- AC-001 (REQ-001) The sidebar, phone tabs, More sheet and palette show the approved IA in AR and EN; every existing route is reachable; no destination is listed twice.
- AC-002 (REQ-002) Workspace shows the seven stations with board/list, search and filters at a fixed, equal width ratio; empty stations keep their width and are shorter; the Next action bar opens the existing decision path; the summary row links to its pages.
- AC-003 (REQ-003) With a running Codex session on an item in a queue, the map shows agent → session → item → worktree connected, the queue chain with its controls, and the inspector offers only existing actions; with Parallel off the lanes node reads off.
- AC-004 (REQ-003) A pending permission request is shown on its session node and decided from the inspector with the existing three decisions and auto-deny time.
- AC-005 (REQ-004) Runtime shows the health bar, the graph with dependsOn arrows and zones, suggestions as dashed nodes, and the inspector tabs; List shows the existing table; phones show the list.
- AC-006 (REQ-004) Starting, stopping, restarting, trusting and the shared-service confirmation behave exactly as before (same API calls and confirmations), and no env value appears anywhere.
- AC-007 (REQ-005) A card or node opens the drawer with Open full page; the full page shows the lifecycle rail with the checkpoint trace, the existing tabs and the control column.
- AC-008 (REQ-006) Branch/worktree appears on cards, drawer, full page and session nodes when known, and is absent when unknown.
- AC-009 (REQ-007) A working session with no event for 10 minutes reads "Quiet for N min" and a starting session with no event for 2 minutes reads "Not responding yet"; both clear on the next event; no action is taken automatically.
- AC-010 (REQ-008) All redesigned pages work in AR/EN, light/dark, at 1440, 834 and 390 px with no horizontal page scroll, connectors mirrored in RTL, keyboard reachable, and no CSP violation.
- AC-011 (REQ-009) The full test suite passes; no server file under src/ changes.

### Unresolved Items

- Q: Fonts. The prototype used Inter and Vazirmatn; production already self-hosts IBM Plex Sans/Mono, IBM Plex Sans Arabic and Noto Naskh Arabic (PF-0191). Proposed: keep the production fonts and apply B's layout, colours and components (no new font files). Recorded as a question for the owner.

## Implementation Plan

Draft (becomes final after the specification is approved). Each stage ends with the full test suite and a browser check in AR/EN, light/dark, 1440/834/390.

1. Sidebar IA and names (REQ-001): topbar() core/supporting groups, footer, phone tabs, More sheet, palette, page titles and breadcrumbs; tests that pin labels.
2. Shared pieces: graph layout helper (columns of focusable nodes + an SVG connector layer recomputed on render/resize, mirrored in RTL, aria-hidden), inspector panel with tablist, drawer component, liveness label helper (REQ-007), branch/worktree helper (REQ-006). Tokens for B (indigo accent, canvas dot grid) in app.css.
3. Workspace (REQ-002): Next action bar, summary row, folded empty stations, cards with ⋯ menu and branch/agent, drawer on card click.
4. Agent Control Center (REQ-003): map columns from detect/settings, agent sessions and /api/execution; queue chain with existing controls; lanes/worktrees; inspector tabs; permission on node; existing event log, past sessions, merge review kept below the map.
5. Runtime & Services (REQ-004): health bar, Canvas | List, graph zones and dependsOn arrows, suggestions, inspector Overview/Logs/Trust/Config reusing the existing handlers; list on phones.
6. Work item (REQ-005): drawer content and the full page layout (lifecycle rail, tabs, control column).
7. Regression and review: tests for the new structure (IA, liveness thresholds, branch helper, no env values, no new API calls), CSP check, contrast check, independent code review, delivery convergence against AC-001..AC-011.

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
