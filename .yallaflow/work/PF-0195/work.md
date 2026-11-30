# PF-0195 — Session permission grants and run-to-finish for bounded work

## Raw Request

Console agent sessions: cut permission friction with developer-granted session rules (allow a command or yallaflow commands for this session), and a run-to-finish mode for bounded work where the developer approves the scope once

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** feature
**Scope:** architectural
**Confidence:** high
**Reason:** The console would answer agent permission requests on the developer's behalf from rules the developer grants (session-scoped command grants, and a run-to-finish scope for bounded work). That changes the authorization boundary between the developer, the console and the agent, so it needs a specification and the owner's review before any code.
**Timestamp:** 2026-11-28T11:40:08.072Z
**Workflow:** feature
**Required capabilities:** discover, clarify, brainstorm, specify, plan, implement, verify, converge, review
**Behavior contract:** registry v9
**Skills:** context-discovery, requirement-clarification, design-exploration, specification, implementation-planning, implementation, verification, delivery-convergence, code-review
**Read-only:** no

## Intake

## Known Facts

- Source: the owner's first-use trial (2026-11-28). A tip calculator needed 10 permission approvals and a small brownfield baseline plus one feature needed 14, in Codex's workspace-write mode. Several were read-only (`cat`, `node --version`, `yallaflow inspect`, `--help`).
- The prompts come from Codex (codex-acp), not from YallaFlow. The console only relays them (`src/agents/codex.js` onRequest → `src/agents/bridge.js` askPermission).
- For commands, Codex offers no session-scoped option: the card shows Allow once / Deny only. For file edits it offers `allow_for_session`, already shown as "Allow for session" (`SESSION_SCOPED_OPTIONS`).
- Documented principle today: "YallaFlow keeps no decision for later reuse" (`bridge.js:442`; docs/agents.md "Allow for session relies on Codex"). An unanswered request is denied after 5 minutes (D15).
- An approved command runs with the access Codex asked for, which can be outside Codex's sandbox. Approving `yallaflow verify -- <test command>` runs the project's (agent-written) code that way.

## Open Questions

Structured material questions are authoritative in `questions.yaml`.

## Confirmed Decisions

- The owner approved addressing the permission friction and a "run to finish" mode in the session (2026-11-28: "اعتمد كل التحسينات ونفذها مباشرة"). Because it changes the authorization boundary, the specification below needs the owner's explicit review before any code.

## Discovery

See Known Facts. Areas touched: `src/agents/bridge.js` (permission entries, decisions, records), `src/agents/codex.js` (options, tool scope), `src/agents/events.js` (permission events), `resources/console/app.js` (permission cards, chat), docs/agents.md, docs/limitations.md. The Claude Code channel (`src/agents/claude.js`) relays requests from hooks with a different shape.

## Architecture / Technical Decisions

- Proposed: grants live in the console process memory, per agent session, and are never written to disk. They end with the session.
- Proposed: a request matching a grant is answered by the console with Codex's **allow once** option, never a persistent Codex rule (`accept_execpolicy_amendment`, network or MCP "always" options are never chosen).
- Proposed: matching works on the command YallaFlow already extracts (`toolScope`), parsed into argv. Anything with shell operators (`|`, `;`, `&&`, `||`, `>`, `<`, `$(`, backticks) never matches a family grant.

## Design

Options considered:

1. **Ask Codex for fewer prompts** (another approval policy). Not available through codex-acp's modes without moving to a full-access mode, which YallaFlow refuses. Rejected.
2. **Console-held session grants (chosen).** The developer grants a narrow rule from a permission card; the console answers matching requests for the rest of the session and shows each one.
3. **Pre-approve everything for bounded work.** Too wide: would approve any command the agent decides to run. Rejected; "run to finish" is built from the same narrow grants instead.

## Specification

### Goal and Scope

Cut repeated permission prompts in console agent sessions without letting the agent do more than the developer chose, and let bounded work run to `yallaflow finish` with one confirmation.

In scope: Codex sessions started from the console and the Claude Code channel (owner decision Q-003). Out of scope: YallaFlow review gates (they stay human decisions and are never answered by a grant), persistent or cross-session rules.

### Actors and Permissions

- **Developer:** the only one who creates or ends a grant, by an explicit click on a permission card or the run-to-finish confirmation.
- **Console:** answers a matching request with "allow once" on the developer's behalf, and records it as decided by a grant.
- **Agent (Codex or Claude Code):** unchanged; it still asks, and anything not matching a grant still reaches the developer.

### Functional Requirements and Business Rules

- **REQ-001 — Allow this exact command for the session.** A command permission card offers "Allow this command for this session". Later requests with the identical command (same argv, same working folder) are allowed without asking until the session ends.
- **REQ-002 — Allow YallaFlow commands for the session.** When the command's program is `yallaflow`, the card also offers "Allow YallaFlow commands for this session". It covers every `yallaflow` command **except** `yallaflow verify` (it runs other programs). `yallaflow verify` is covered only by Run to finish (REQ-004).
- **REQ-003 — Allow read-only commands for the session.** When the command is one of a fixed read-only list, the card offers "Allow read-only commands for this session". The list: `cat`, `head`, `tail`, `wc`, `ls`, `stat`, `grep`, `rg`, `find` (without `-exec`, `-execdir`, `-delete`, `-ok`, `-fprint*`), `git status|log|diff|show|branch|rev-parse`, `<program> --version`, `<program> --help`, `node --version`, `npm --version`. Every path argument must resolve inside the project folder or the system temporary folder (owner decision Q-002). For Claude Code, its Read, Grep and Glob tools count as read-only when their path is inside those folders.
- **REQ-004 — Run to finish.** For a work item routed with scope `bounded`, the chat offers "Run to finish". One confirmation lists exactly what it allows: file edits inside the project folder and the temporary folder, YallaFlow commands (REQ-002), `yallaflow verify <id> -- <program> …` in argv form only, never `--shell` (owner decision Q-001), and read-only commands (REQ-003). For Claude Code, file edits are its Edit, Write and MultiEdit tools with a path inside those folders. It sends the usual "work to the end" message. It ends when the item is DONE, the session ends, the developer stops it, or the item is rerouted to another scope.
- **REQ-005 — Visible and revocable.** Every request a grant answers appears in the chat as one line ("Allowed by your session rule: …"). The chat lists the active rules, each with "Stop". Stopping a rule or the session ends it at once.
- **Rule:** a grant never matches a request with shell operators, a network or MCP permission, a persistent-rule-only option, or a path outside the allowed folders. Those still ask.
- **Rule:** a grant never answers a YallaFlow review gate, a baseline approval, or a question; it only answers Codex tool permissions.

### Workflows and Lifecycle

Grant states: active → ended (session ended, developer stopped it, run-to-finish target reached). Nothing survives a console restart. Resuming a session starts with no grants.

### Data and Integrations

- Grants: in-memory list on the session `{ id, kind: exact|yallaflow|read-only|run-to-finish, createdAt, workId? }`.
- Each auto-answered request is recorded like any decision, with `by: "grant"` and the grant id, in the existing local, git-ignored session records.
- Codex is answered only with its `allow_once` option. Claude Code is answered with its one-time `allow` verdict for that request id.
- **Claude Code requests** carry a tool name and an input preview, not a guaranteed full input. A request matches a grant only when the preview is complete, parseable JSON that names the command (Bash) or the path (file tools). A truncated or unparseable preview never matches and is asked.

### Validation and Error Behavior

- A request that cannot be parsed (no command, unknown shape) never matches.
- If Codex does not offer `allow_once` for a request, the grant does not apply and the developer is asked.
- If the console cannot show the request (browser closed), unmatched requests still time out as denied (D15 unchanged).

### Security and Privacy

- No grant is persisted, shared, or applied to another session, project, or provider.
- Read-only grants are limited to the project and temporary folders, so they never cover `~/.ssh`, `~/.config` or other secrets.
- docs/agents.md and docs/limitations.md state the new rule replacing "YallaFlow keeps no decision for later reuse".

### UI / Screens

- Permission card: the existing Allow once / Allow for session / Deny, plus the applicable grant buttons (REQ-001..003) under "More".
- Chat: an "Active rules" strip when any rule is active; one line per auto-allowed request.
- Chat for a bounded item: "Run to finish" next to Send, opening the confirmation (REQ-004).

### Acceptance Criteria

- **AC-001:** After "Allow this command for this session", the identical command is allowed without a card; a different command still shows a card.
- **AC-002:** After "Allow YallaFlow commands", `yallaflow status` and `yallaflow checkpoint …` are allowed; `yallaflow verify …` still asks; `yallaflow status | cat` still asks. Under Run to finish, `yallaflow verify PF-0001 -- node --test` is allowed and `yallaflow verify PF-0001 --shell "…"` still asks.
- **AC-003:** After "Allow read-only commands", `cat src/x.js` in the project is allowed; `cat ~/.ssh/id_rsa`, `find . -delete` and `rm x` still ask.
- **AC-004:** "Run to finish" on a bounded item completes the trial's tip-calculator flow with no card for edits inside the project, YallaFlow commands and read-only commands; any other request still asks.
- **AC-005:** Every auto-allowed request shows a chat line and is recorded with `by: "grant"`; "Stop" ends the rule and the next matching request asks again; ending the session ends all rules.
- **AC-006:** No grant answers a review gate, a question, a network/MCP request, or a request without an `allow_once` option; nothing is persisted across sessions.
- **AC-007:** The same rules apply to Claude Code channel requests: a complete Bash preview of an allowed command is answered allow; a truncated or unparseable preview still asks; Read/Grep/Glob inside the project are allowed by a read-only rule, outside it they ask.

### Unresolved Items

None. Owner decisions (2026-11-28, in the agent session): Q-001 Run to finish allows `yallaflow verify` in argv form only; Q-002 read-only rules cover the project and temporary folders only; Q-003 Codex and Claude Code together in this release.

## Implementation Plan

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
