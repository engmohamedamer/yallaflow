# PF-0191 — Apply the approved Control Room+ design (research/ui-ux-next/concept-mix) to the production Console, in stages, preserving all functionality, trust boundaries, AR/EN/RTL, no runtime dependencies, strict CSP and no build step

## Raw Request

Apply the approved Control Room+ design (research/ui-ux-next/concept-mix) to the production Console, in stages, preserving all functionality, trust boundaries, AR/EN/RTL, no runtime dependencies, strict CSP and no build step

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow feature --scope architectural`.
**Timestamp:** 2026-11-27T14:36:00.414Z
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

- Owner approved the Control Room+ design (research/ui-ux-next/concept-mix, PF-0190) on 2026-11-27: "approve the last change and apply it, i like control room +".
- Console today: resources/console/app.js (5,956 lines, one IIFE, whole-page innerHTML render() at app.js:5104 with keep-focus/scroll hacks), app.css (1,455 lines) + tw.css (Tailwind, dev-only build:css). index.html served with a strict PAGE_CSP; static files whitelisted in UI_FILES (src/console/server.js:56-66).
- Views map (app.js:5124): projects, map, lines, item, overview, run/setup, settings, new, team, insights; topbar(r) at app.js:250-279 holds brand, project picker, tabs, Create work, Live chip, bell (needs()), language, theme.
- Tests: 33 test/console-*.test.js files, ~2,280 assertions; 24 files read app.js source and many assert exact markup regexes, so any visual restructure changes tests intentionally.
- Data available today (read-only audit):
  * Needs you: assembled in the browser by needs() (app.js:2165) from agent pending, execution inbox, items in you/fail; runtime commands awaiting trust live only in /api/p/<id>/runtime (not in needs()).
  * Next action: per item nextAction/blocker/waitingFor (src/flow/snapshot.js:167-209); per project readiness steps (src/console/readiness.js); no guide endpoint.
  * Checkpoint trace: /api/p/<id>/work/<WID> gives checkpoints {skill, station, status, startedAt, completedAt, summary, evidence}, history, verification, gates; no actor on checkpoints.
  * Agents timeline: session history {provider, workId, startedAt, endedAt, status} (src/agents/bridge.js:537-603) and execution tasks with start/end/state (src/execution/manager.js:486-511); no per-time-span stage record.
  * Work receipts: agent events tool.started/updated {kind, title} (src/agents/events.js); no +/- line counts or structured file lists.
  * Home: /api/projects + per-project snapshot/overview (N+1) + execution lanes.


## Architecture / Technical Decisions

Classify only relevant decisions as confirmed, proposed, unresolved, or not applicable.

## Design

Approach: evolve the existing console in place, in stages; not a rewrite and no framework.
- Keep: the data layer, every /api route and the WRITE_ROUTE/AGENT_ROUTE allow-lists, event delegation with data-* hooks, form keep-alive, all trust gates (note + tick, exact command approval, merge confirmation that never pushes, no auto conflict resolution, subscription-only agents), monitor-only/read-only modes, AR/EN with RTL.
- Change: the visual tokens and shell (labelled collapsible sidebar, 3-instrument status bar, Ctrl/Cmd+K palette, phone bottom tabs), and the composition of Home, Workspace, Work item and Agents to match concept-mix.
- Data honesty: the agents timeline shows sessions/tasks as time spans coloured by status (stage colouring only where checkpoints give real timestamps); work receipts show the tool kind and title, without +/- counts (the data does not have them); "Needs you" adds runtime commands awaiting approval by reading the existing runtime endpoint. No new write routes. Server changes are limited to whitelisting new self-hosted font files.
- Fonts: IBM Plex Sans, IBM Plex Sans Arabic, IBM Plex Mono and Noto Naskh Arabic (titles), woff2, OFL 1.1, subset where practical, served from resources/console/fonts.
- Alternatives rejected: a full rewrite (too much risk against 2,280 assertions and the trust boundaries); a framework or build step (violates the no-runtime-dependency/no-build constraints).


## Specification

### Goal and Scope

Apply the approved Control Room+ design to the production Console in seven staged, separately verified steps, preserving every existing capability and trust boundary. Out of scope: new backend capabilities (stage-time history, diff line counts, a guide endpoint), version bump (done at release), commits/push.


### Actors and Permissions

### Functional Requirements and Business Rules

### Workflows and Lifecycle

### Data and Integrations

### Validation and Error Behavior

### Security and Privacy

### UI / Screens

Stage 1 Foundation: Plex/Naskh fonts, light+dark tokens (theme follows system unless chosen), contrast fixes (focus ring and chip.fail from docs/ux/01), comfortable density default with compact option.
Stage 2 Shell: sidebar (Home, Needs you; project: Workspace, Work, Agents with Conversation / Queue & parallel / Review & merge; Proof & runtime: Verification, Services, Memory; Settings) collapsible to an icon rail; status bar Needs you / Agents running / Last check; Ctrl/Cmd+K palette (screens, projects, items, actions); phone bottom tabs; language and theme in settings and the user menu.
Stage 3 Home + Workspace: next-step card with "Why this?", Needs-you decision cards ("Only you can decide this", exact command shown), agent one-line rows with a remembered "Show timeline", open work list, getting-started checklist for first-time users.
Stage 4 Work: list + detail split, checkpoint trace header, activity as one-line expandable receipts with permission requests inline as decision cards.
Stage 5 Agents: sessions timeline, lanes/queue, event log; Review & merge restyled.
Stage 6 Services, Verification, Memory/Overview, Settings, Insights, Team, New project/onboarding as the guided welcome.
Stage 7 Polish: Arabic copy in the middle register on every touched string, RTL/bidi pass, accessibility pass (keyboard, focus return, aria-live, contrast measured on rendered pages), phone/tablet pass, docs and screenshots.


### Acceptance Criteria

See requirements.yaml (REQ/AC). Summary: every current capability is still reachable; all trust gates behave as before; AR/EN/RTL and light/dark render correctly; no new runtime dependency, no build step for users, strict CSP unchanged; full npm test green after each stage; rendered screens match the concept-mix layout.


### Unresolved Items

- Resolved 2026-11-27 by the owner: one 1.6.0 release after all stages; branch feature/control-room-plus.


## Implementation Plan

Per stage: implement -> update the intentionally changed markup assertions (behaviour, route and trust assertions stay unchanged) -> npm test green -> render key screens AR/EN light/dark desktop/phone in headless Chrome and review -> checkpoint. Stages 1-2 first because every later screen depends on tokens and the shell. Tailwind tw.css rebuilt in a scratch copy if utilities change (node_modules is read-only). Real Windows/macOS checks via the existing CI platform run at release.

Stage order and checkpoints (one implementation checkpoint revision note per stage):
1. Foundation: resources/console/fonts (Plex Sans, Plex Sans Arabic, Plex Mono, Noto Naskh Arabic woff2 + OFL), UI_FILES whitelist in src/console/server.js, tokens and contrast fixes in app.css, system theme default, density preference.
2. Shell: replace topbar(r) with sidebar + status bar + palette + phone tabs in app.js; keep project picker, Create work, Live chip, bell/needs drawer, language and theme reachable.
3. Home (viewProjects) and Workspace (viewMap/viewLines): next-step card, decision cards (needs() + runtime trust), agent rows + timeline toggle, open work.
4. Work item (viewItem): list + detail, checkpoint trace from work detail, receipts from agentEntries/groupSteps.
5. Agents (agent workspace, execution lanes, review & merge).
6. Run/services, verification, overview/memory, settings, insights, team, new/onboarding.
7. Copy (middle-register Arabic), RTL/bidi, accessibility, phone/tablet, docs (docs/ console pages, README screenshots).
Each stage: npm test green; headless Chrome screenshots of affected screens (AR/EN, light/dark, 1440 and 390 px) against a scratch project with fixture data, never a private project.


## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result

## Stage log

- 2026-11-27 Stages 1-2 (foundation + shell) implemented: IBM Plex/Noto Naskh fonts (OFL, whitelisted in UI_FILES; Readex removed), Control Room+ tokens mapped onto existing token names, system theme default, contrast fixes (focus ring 5.90 light / 9.36 dark; chip.fail 5.76 / 6.29; 70 checks pass), sidebar + rail, 3-instrument status bar, Ctrl/Cmd+K palette, phone tabs + More sheet, aria-live counts. test/console-ia.test.js header-tabs test rewritten to the sidebar. Full suite: 1,485 pass / 0 fail once; a later run had the known load-flaky queue end-to-end test fail, which passes alone (7/7). Not yet: needs drawer, Services/Verification badges, tw.css rebuild (no utilities changed).
- 2026-11-27 Stage 3 (Home + Workspace) implemented: decisions() cards with "Only you can decide this" reusing existing gate/answer/permission hooks, runtime commands joined into Needs you (link to #/run, never inline approval), next-step card (decision -> failed check -> readiness -> current item), agent rows + remembered status-only timeline, open-work list with List/Board (station map kept), getting-started checklist, side cards. New test/console-control-room.test.js (5 tests); console-ia and console-projects-page updated for the removed inboxSection. Full suite 1,489 pass / 1 fail (known load-flaky queue e2e, passes alone) / 2 skipped. Agent rows/timeline checked with browser-mocked agent data only. Follow-up for stage 7: AR timeline status label truncation.
- 2026-11-27 Stage 4 (Work + work item) implemented: list pane beside the item (hidden <1100px), item header, now banner reusing gate/answer/baseline/fail/chat hooks (nextCard removed), checkpoint trace from recorded checkpoints/gates/verification/history only (no actor; untimed rows get no bar), station chips, ARIA tabs for detail sections, one-line expandable receipts grouped by kind (no line counts), inline permission decision cards with unchanged data-agent-perm hooks, #/lines restyled. AR timeline chip truncation fixed. 5 tests added to console-control-room.test.js; console-first-run assertion updated for actionBar(it, { banner: true }). Full suite 1,495 pass / 0 fail / 2 skipped. Not done: inline Activity tab (conversation stays in its window), plan in Request tab (no data).
- 2026-11-27 Stage 5 (Agents) implemented: #/team rebuilt as the power-user view (header counts of running agents and waiting decisions, subscription line, status-only sessions timeline always open and scrolling in its own box on phones, sessions roster table reusing data-chat-item / data-x-open / data-x-act cancel+end / data-agent-resume / data-copy handoff message, lanes & queues cards, worktrees), a collapsible event log dock on #/team only (in-memory, 200 entries, fed from the existing /api/events stream, collapsed by default and remembered, polite live line throttled to 1.5 s), queue/parallel/clean-up/review sheets restyled as one panel look with unchanged ticks and data-* hooks, Review & merge in sections with a worded reason when merge is disabled (conflict: resolve in your editor or send back; never automatic; never pushes), conversation window header with provider, item and status chip (full screen on phones). Lane, run and merge controls are hidden when read-only. No server change. 3 tests added to console-control-room.test.js; console-project-chat header assertions updated. Full suite 1,498 pass / 0 fail / 2 skipped (an earlier run had the load-flaky queue e2e fail; console-execution alone 7/7). Browser checks with mocked agents only: 22/22.
- 2026-11-27 Stage 6 (Run & services, Verification, Memory, Settings, Insights, New project/welcome) implemented: project pages get the Control Room+ head (breadcrumb, page title and purpose; readiness and folder beside it; tabs kept); Run shows a services health table (service with shared/outside/where-saved labels, state chip in words, port, exact command, actions; every data-rt/review/logs/edit/port/install/reset/start-all/stop-all/analyze/plan hook unchanged; cards on phones) and the approval card shows the exact command, folder and env names (names only) in plain view; per-service trust still waits for its tick (the bulk approval card keeps its existing no-tick flow). New client view #/verify lists every recorded run (V-###, item, passed/failed, summary where recorded, command, time) read through the existing work-detail route for items whose snapshot has runs (latest 40 items); sidebar/sheet/palette link it. Overview: understanding panel heading, key-number tiles, table headers. Settings grouped: Appearance (theme incl. follow-system, density, sidebar, language — same setTheme/setLang/toggleDensity/toggleSide), Agents, Project, Team mode, This machine (Codex install/sign-in/test + machine job, rescan, subscription-only line), Advanced (services by hand, stack, commands). Insights head and tiles. New project: head with New/Existing folder, wizard unchanged beside "What happens". First run: guided welcome (start new / set up existing folder / monitor a team project, each saying what it writes) with the agent line; folder picker (drives/roots, Windows) untouched. No server change. Tests: 4 added to console-control-room.test.js; assertions updated in console-ia (project head, settings nav, SECTION_ID), console-run-flow (settings nav label), console-first-journey (welcome titles, intentgrid rows). Full suite 1,502 pass / 0 fail / 2 skipped. Browser checks on scratch consoles: 17/17 (approval card command/cwd/env, trust tick, no writes, settings persist, welcome→folder preview tick→setup scan step, new-project plan, read-only no actions on 6 screens).
- 2026-11-27 Stage 7 (polish) implemented: middle-register Arabic copy pass over app.js (about 1,317 of 2,807 Arabic literals changed; one term per concept — مهمة, المجلد, نافذة الأوامر, المحادثة, التثبيت, تابع/استأنف, ادمج يدويًا, stations تحقّق/تذكّر; glossary added to docs/ux/05 §7.1); Review & merge readiness lines mapped to the console's own Arabic in the client (SERVER_AR, 22 shapes from src/execution/review.js; others fall back to the server's Arabic copy, then English; src/ unchanged); skip link to <main id="main">, Tab focus trap in every open modal dialog, translated accessible names on the language/theme menu items, breadcrumb label no longer reuses the lane term; sidebar surface spans the page height; "3 من 5 تعمل" health count; status bar Last check opens #/verify; one teamLabel() for #/team (Worktrees while agents are off); roster as cards up to 1100px (tablet overflow fixed), item section tabs wrap above 640px, waiting callout hidden on phones (the chat button carries its label), RTL alignment of LTR values in the approval card; dark --mute raised to #949DAE (chip.todo 4.42 → ≥ 4.85 on tinted rows). Docs: docs/console.md navigation, Agents & worktrees, Verification, Settings; CHANGELOG Unreleased (1.6.0). Tests: new test/console-copy-a11y.test.js (8: colloquial ban, glossary forms, server-message mapping, skip link, landmarks, last check/teamLabel, sidebar surface/reduced motion); pinned Arabic assertions updated in 16 test files. Full suite 1,510 pass / 0 fail / 2 skipped (an earlier run had only the load-flaky queue e2e fail). Browser: keyboard/dialog/RTL walk 18/18, Review & merge AR 6/6, rendered contrast on 11 screens × 2 themes × 2 languages with no text below 4.5:1, no console errors, no page overflow at 390/834/1440. Not done: server-sent Arabic copies (src/execution/arabic.js) remain colloquial.
