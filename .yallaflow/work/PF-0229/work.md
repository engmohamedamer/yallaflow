# PF-0229 — Session isolation technical investigation: stable session identity across agents and CLI processes, session-to-work-item binding, per-session active work, ownership and handoff, cross-session mutation warnings, collaboration, restart and recovery, worktrees and lanes, parallel and queued execution, manual CLI compatibility, and the execution manager and AgentBridge boundaries; proposal only, no architecture change

## Raw Request

Session isolation technical investigation: stable session identity across agents and CLI processes, session-to-work-item binding, per-session active work, ownership and handoff, cross-session mutation warnings, collaboration, restart and recovery, worktrees and lanes, parallel and queued execution, manual CLI compatibility, and the execution manager and AgentBridge boundaries; proposal only, no architecture change

## Routing

**Status:** pending

The coding agent must classify this request using the YallaFlow routing contract.

## Routing Decision

**Status:** routed
**Work type:** investigation
**Scope:** architectural
**Confidence:** high
**Reason:** Explicitly classified by the user: `yallaflow investigate --scope architectural`.
**Timestamp:** 2026-12-01T14:16:42.976Z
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

## Findings

## Conclusion

## Discovery

Read-only study, 2026-12-01. It continues PF-0226. Citations are to the working tree.

**Exists today**
- **No session identity reaches the CLI.**
  - The console sets no YallaFlow variable for agents. Codex gets `toolEnvironment(this.env)` (src/agents/bridge.js:764, src/agents/codex.js:48-53). Claude Code is started by the user, and the console only shows its launch command (src/agents/claude.js:1-4, src/agents/claude-files.js `launchCommand`).
  - Identifiers do exist: bridge record id (bridge.js:801, 962), Codex ACP `sessionId` (codex.js:169), Claude hook `session_id` (resources/agents/claude-hook.mjs:96, `ClaudeLink.boundSession` src/agents/claude.js:263-292), checkout clone tag (src/shared/identity.js:10-23), git actor (identity.js:100-111).
- **Session to work item binding exists only in the console's runtime files.** The bridge holds one session slot per project with `record.workId` (bridge.js:134, 736, 801). The execution manager claims an item in runs.json, then runs `yallaflow activate <id>` and starts the session (src/execution/manager.js:322-348). The CLI never learns which session acts.
- **activeWork is one value per checkout.**
  - Writers: routing.js:116-122, 163-177, 227-234; transitions.js:61-66, 258-263, 360-362; baseline/store.js:78, 254; reconciliation/store.js:201, 597; lifecycle.js:164.
  - Readers fall back to it in checkpoint, verify, limitation, question, knowledge, intake, purpose, ready, skill, guide, resume, handoff, finish, and the cli lifecycle guard. finish additionally falls back to the most recent item (finish.js:25-28).
  - handoff and resume are read-only.
  - In a single-user workspace, state/current.yaml is tracked in Git (workspace.js:186-192).
- **No owner or assignee on meta.yaml.**
  - `lifecycle.by` names a superseding work item, not a person.
  - The tracker claim is per item, against the tracker (src/tracker/ledger.js).
  - src/core/ownership.js describes file ownership, not work ownership.
- **One central place for a check.** Every CLI write, the console's included, goes through main() in src/cli.js:569-597. `assertLifecycleForCommand` (cli.js:525-538) already resolves target ids from argv (`targetWorkIds` cli.js:514-523), falls back to activeWork, and runs under the workspace lock.
- **Lanes already isolate.** They are separate worktrees with their own `.yallaflow/local`, active work and clone tag (src/execution/lanes.js; identity.js:56-58). The queue is sequential per checkout (manager.js:286-287). The collision risk is several sessions in one checkout: a console Codex session, a user-run Claude Code, another CLI agent, and a human.
- **Recovery.** A Codex record id and workId survive resume (bridge.js:812-833). A new Claude stream resets `boundSession`, and a re-bind needs chat-id proof (claude.js:86-90, 268-276).
- **Compatibility.** meta.yaml is read and written whole, so extra keys survive older writers. Older versions would ignore any new guard. There is a precedent for a deliberate version raise: hold/close needs `--accept-minimum-version` (lifecycle.js), checked via checkProjectCompatibility (src/shared/config.js:296-311).

## Findings: technical proposal for owner approval (not implemented)

1. **Session identity.** `YALLAFLOW_SESSION=<provider>:<stable id>`.
   - Console Codex: the bridge record id, which survives resume. It is set in the adapter env.
   - Claude Code: the launch command prefix, or the existing SessionStart hook mapping the hook session_id.
   - Plain terminal: no variable, which means a "manual" session.
   - It must be **tested per provider** whether the agent's shell tool passes the variable to commands it runs (Codex sandbox env policy, Claude Bash); this is unverified. It is a guardrail, not a security boundary: an agent can unset it.
2. **Binding.**
   - Stored in `.yallaflow/local/sessions/<session>.yaml`: `{workId, boundAt, via: start|activate|queue|handoff}`. It is written by start, route, activate and reopen when a session id is set, and by the bridge and queue when they start a task.
   - Only under gitignored local/, never in tracked meta.
   - It is soft and never permanent: `yallaflow handoff <id> --to <session|any>` and `--release` transfer or free an item explicitly.
3. **Per-session active work.**
   - getCurrentState resolves the session's binding first, then the checkout activeWork, which humans, status and the console keep using.
   - Use meta.status as the single stage truth instead of the cached state.stage.
4. **Warning and enforcement.** `assertSessionForCommand` goes beside the lifecycle guard in cli.js and covers every write path.
   - An explicit id bound to another live session prints a warning, records a line in progress.md, and proceeds.
   - An **inferred** id that comes from the shared activeWork and does not match the session's own binding is refused. That is the case behind both incidents.
   - `--ack-other-session` (or `YALLAFLOW_ACK_SESSION=1`) proceeds and records who acted.
   - `config.yaml sessions.enforce: true` turns warnings into refusals.
5. **Collaboration.**
   - A binding may be shared (several sessions, or `any`).
   - Queue and lane agents act on behalf of the developer who started the run. The bridge passes that developer's session.
   - A manual human session is warned, never refused unless enforcement is on.
6. **Recovery.**
   - Bindings are keyed by the stable id (Codex record id; Claude session_id re-bound through the existing chat-id proof).
   - Liveness uses a TTL or the lock-style liveness check.
   - Stale bindings degrade to warnings, and `doctor` lists and clears them.
7. **Compatibility.**
   - With no session variable and no bindings, behaviour is unchanged.
   - All new state lives under local/.
   - No minimum-version raise unless enforcement must hold across older CLIs.

**Open questions for the owner:**
- warn-by-default versus enforce-by-default;
- whether user-run agents outside the console should call a `yallaflow session begin`;
- whether Shared Projects should record a claim in tracked meta (it would need a minimum-version raise).

**Recommended next step:** a small spike that measures whether the variable reaches agent-run commands, for Codex in the console and for Claude Code in the terminal. Only then build items 2 to 4.

## Specification / Expected Behavior

## Implementation Plan

## Verification Evidence

## Decisions / Rulings

## Knowledge Updates

## Result
