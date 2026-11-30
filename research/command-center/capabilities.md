# What exists today and what the prototypes propose (PF-0197)

The prototypes mark controls with three labels. To show or hide them, turn on **Marks** in the prototype bar.

| Mark | Meaning |
|---|---|
| **Exists** | The console does this today. A redesign would only change how it looks. |
| **Proposed** | A UI-only change built on data the console already has. It needs no new server behaviour. |
| **Needs engineering** | It needs new server, agent or workflow work, or it ships disabled. The prototypes show these controls disabled and never present them as working. |

This is a read-only inventory of the 1.5.5 code plus the uncommitted 1.6.0 branch. `app` means `resources/console/app.js` and `server` means `src/console/server.js`. Line numbers are approximate and are dated 2026-11-30.

## Agents

| Capability | Status | Where |
|---|---|---|
| Detect Codex (`codex`, `codex-acp` ≥ 2.5) and Claude Code (≥ 2.1.234 with a claude.ai subscription; API-key logins are refused) | Exists | `src/agents/detect.js:160-190`, `src/agents/claude-detect.js:9-45` |
| Install, sign in and verify Codex from the console | Exists | server:582-591 |
| Agent choice per project, plus the bootstrap block in AGENTS.md / CLAUDE.md | Exists | server:703-745, `src/agent/bootstrap.js:26-30` |
| Claude connection: a check that must answer "ok" within 60 s, falling back to Terminal mode (copy/paste) | Exists | `src/agents/claude.js:32-34,131`, `bridge.js:726` |
| Codex is managed: start, stop turn, end, resume and send. Claude is a user session: send only | Exists | `src/agents/events.js:10-23` |
| Modes `read-only` and `workspace-write`. Full access and bypass are always refused | Exists | `events.js:26-29`, `bridge.js:738` |
| **One session per checkout**, across all providers (`SESSION_ACTIVE`) | Exists (a limit) | `bridge.js:732-735` |
| Several sessions per agent at once | **Needs engineering**: only possible through parallel lanes, which are off | `server:129-130` |
| Permissions: allow once, allow for the session, deny, with an auto-deny wait (5 min by default; 5/15/30/60) | Exists | `bridge.js:77,455` |
| Session rules: exact, yallaflow, read-only, run to finish, each with Stop. Kept in memory, for this session only | Exists | `src/agents/grants.js:18`, app:1640-1670 |
| Steering: send a message to the running session; Continue sends "go on" | Exists | app:1949 |
| Event log: last 200 events, in memory | Exists | app:5871-5895 |
| Mark a session "stale" or "unresponsive" from the time of its last event | Proposed (UI only) | — |
| UI for the decision log (`.yallaflow/local/agent-sessions/decisions.jsonl`) | Proposed (the file exists; it has no UI) | `bridge.js:619-627` |

## Execution

| Capability | Status | Where |
|---|---|---|
| Sequential queue: create from multi-select, reorder, pick provider, pause after each task, confirm | Exists | app:1247-1283 |
| Queue run controls: pause after current, continue, cancel after current, cancel now, switch the rest to the other provider; per task: resume, retry, skip, ↑/↓ | Exists | `src/execution/manager.js:401-466` |
| Parallel lanes (`<repo>.lanes/<slug>`, branch `yf/<slug>`, at most 4, need Shared Project Mode) | **Needs engineering**: ships disabled, behind `YALLAFLOW_EXPERIMENTAL_PARALLEL=1` | `src/execution/lanes.js` |
| Automated merge | **Needs engineering**: ships disabled | `src/execution/merge.js:37,121,158` |
| Review & merge readiness, conflicts, changed-file list with include ticks and secret warnings, steps to merge by hand | Exists | app:1427-1475 |

## Work item

| Capability | Status | Where |
|---|---|---|
| Create (with type and size, or let the agent decide), with attachments | Exists | `src/console/create.js:71-112` |
| Activate, advance, revise request, answer a question, hold, resume, close, reopen | Exists | `src/console/actions.js:50-77` |
| Gates: approve or request changes, with a note and an explicit tick | Exists | `actions.js:235-257` |
| Checkpoint trace on the stations, and the Criteria / Request / Verification / Attachments / Questions / Memory / History tabs | Exists | app:1093-1173, 2530-2560 |
| Branch or worktree shown on the item | Proposed (the data exists on the project and on lanes) | — |
| Quick-look side drawer | Proposed (the item page exists) | — |
| Assign an agent to one item | **Needs engineering**: the agent is chosen per project or per run | — |
| Diff view | **Needs engineering**: only changed file paths are available | app:5851-5855 |

## Runtime & services

| Capability | Status | Where |
|---|---|---|
| Discovery and suggestions. Saved services start untrusted | Exists | server:758-760 |
| Trust bound to the definition hash, with reasons (never, changed, blocked, moved) | Exists | `src/runtime/trust.js:1-25` |
| Approval card showing the exact command, the folder and **env names only** | Exists | app:3937 |
| Start, stop, restart, Start all, Stop all, edit, change port, install prerequisites, reset override | Exists | server:763-775 |
| `dependsOn` started first and waited for until ready | Exists | `src/runtime/supervisor.js:328-359` |
| Shared services are never stopped by Stop project; stopping one needs confirmation | Exists | `supervisor.js:543-544` |
| Logs: last 200 lines on demand, with Refresh. State polled every 3 s while the page is open | Exists | app:4104-4111 |
| Live log streaming, or one merged log view across services | **Needs engineering** (needs a server stream) | — |
| Collect config edits behind a diff and apply them all at once | Proposed (edits exist today, one at a time) | — |
| OS capabilities (lifecycle, compose, graceful stop, verified) | Exists | `supervisor.js:55-64` |
| Services already running outside YallaFlow are shown as "Outside YallaFlow" | Exists | app:3986-3989 |

## Numbers the prototypes may show

These are recorded: item created, completed and last-activity times; a station-based completion %; per item, verification runs (total, passed) and the latest run (id, success, time); verification run id, success, command, time and summary; checkpoint and gate times; queue task start and end times and attempt; how long a lane has been working; permission expiry.

These are **not available to the console**, so the prototypes do not show them: run duration, exit code (recorded by the CLI but not sent to the console), time per station, waiting time, tokens or cost, CPU or memory.
