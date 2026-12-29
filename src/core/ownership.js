import path from 'node:path';
import { exists, readText } from '../utils/fs.js';
import { workspacePath } from './workspace.js';
import { BOOTSTRAP_PROVIDERS } from '../agent/bootstrap.js';
import { SOURCE_ID_SOURCE, WORK_ID_SOURCE } from './ids.js';
import { redactSecrets } from '../security/redact.js';

// Who may write each part of .yallaflow/ (v0.3.7). The invariant: an Agent never
// edits YallaFlow-owned structured or history state directly when a supported CLI
// operation exists — it runs the operation. This is guidance plus deterministic
// integrity checks (doctor), deliberately not filesystem locking: .yallaflow stays
// ordinary, reviewable, Git-tracked project files.
//
//   cli        structured state and append-only history; written only by CLI commands
//   projection generated from canonical state; regenerate (context render / agent refresh), never hand-edit
//   shared     Agent/human-authored narrative with CLI-appended lifecycle records inside it
//   human      deliberate human-owned settings and content
export const STATE_OWNERSHIP = Object.freeze([
  { path: 'work/<id>/meta.yaml', owner: 'cli', via: 'start, route, intake, advance, reopen, baseline, context reconcile, work label', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/meta\\.yaml$`) },
  { path: 'work/<id>/lifecycle.yaml', owner: 'cli', via: '1.4.0 work hold, work resume, work close, reopen (closed work): append-only lifecycle audit ledger', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/lifecycle\\.yaml$`) },
  { path: 'work/<id>/progress.yaml', owner: 'cli', via: 'checkpoint, checkpoint revise', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/progress\\.yaml$`) },
  { path: 'work/<id>/progress.md', owner: 'cli', via: 'append-only lifecycle log written by every lifecycle command', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/progress\\.md$`) },
  { path: 'work/<id>/knowledge.yaml', owner: 'cli', via: 'knowledge propose|promote|reject|review', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/knowledge\\.yaml$`) },
  // PF-0231: a knowledge review session's acknowledgements and actions.
  { path: 'work/<id>/review.yaml', owner: 'cli', via: 'knowledge session|review-evidence|confirm|correct|dispute|retire', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/review\\.yaml$`) },
  { path: 'work/<id>/reviews.yaml', owner: 'cli', via: 'approve, feedback, baseline approve|feedback, context reconcile approve|feedback', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/reviews\\.yaml$`) },
  { path: 'work/<id>/questions.yaml', owner: 'cli', via: 'question add|answer|resolve', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/questions\\.yaml$`) },
  { path: 'work/<id>/baseline.yaml', owner: 'cli', via: 'baseline draft|approve|feedback', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/baseline\\.yaml$`) },
  { path: 'work/<id>/discovery.yaml', owner: 'cli', via: 'limitation add (and applied reconciliation limitations)', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/discovery\\.yaml$`) },
  { path: 'work/<id>/decomposition.yaml', owner: 'cli', via: 'decompose propose|validate|execute', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/decomposition\\.yaml$`) },
  { path: 'work/<id>/reconciliation.yaml', owner: 'cli', via: 'context reconcile start|plan|approve|feedback|apply', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/reconciliation\\.yaml$`) },
  { path: 'work/<id>/legacy-context.md', owner: 'cli', via: 'context reconcile apply (verbatim archive of retired legacy sections)', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/legacy-context\\.md$`) },
  { path: 'work/<id>/requirements.yaml', owner: 'cli', via: 'requirement record', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/requirements\\.yaml$`) },
  { path: 'work/<id>/convergence.yaml', owner: 'cli', via: 'convergence record (append-only assessments)', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/convergence\\.yaml$`) },
  { path: 'work/<id>/impact.yaml', owner: 'cli', via: 'intake add / requirement record (raise), impact assess', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/impact\\.yaml$`) },
  { path: 'work/<id>/evidence/', owner: 'cli', via: 'verify (append-only verification ledger and logs)', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/evidence/`) },
  { path: 'work/<id>/quality/', owner: 'cli', via: 'qc plan|record, demo propose|approve|record (optional quality ledgers qc.json/demo.json, hashed local media, generated report.md/report.html)', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/quality/`) },
  { path: 'context/index.yaml', owner: 'cli', via: 'baseline approve, knowledge promote, context reconcile apply, context adopt', pattern: /^context\/index\.yaml$/ },
  { path: 'sources/SRC-####/', owner: 'cli', via: 'intake, intake add (immutable originals + source.json metadata)', pattern: new RegExp(`^sources/${SOURCE_ID_SOURCE}/`) },
  { path: 'state/current.yaml', owner: 'cli', via: 'start, route, advance, reopen, baseline, context reconcile', pattern: /^state\/current\.yaml$/ },
  { path: 'decisions/ADR-*.md', owner: 'cli', via: 'knowledge promote (decision candidates)', pattern: /^decisions\/ADR-[^/]+\.md$/ },
  { path: 'PROJECT.md / context/*.md managed block', owner: 'projection', via: 'context render (regenerated from context/index.yaml); content outside the block is human-owned and preserved byte-for-byte', pattern: /^(PROJECT\.md|context\/[a-z-]+\.md)$/ },
  { path: 'AGENT.md managed block', owner: 'projection', via: 'agent refresh; content outside the block is project-owned', pattern: /^AGENT\.md$/ },
  { path: 'work/<id>/work.md', owner: 'shared', via: 'Agent writes the narrative sections (discovery notes, specification, plan, findings, result); CLI-appended records (Routing Decision, Source Added, Request Revised) are lifecycle history — never edit them', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/work\\.md$`) },
  { path: 'work/<id>/memory.yaml', owner: 'cli', via: 'Shared Project: work creation (memory base), knowledge promote (staged memory delta), shared integrate (integration record)', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/memory\\.yaml$`) },
  { path: 'work/<id>/integration.yaml', owner: 'cli', via: '1.5.0 integration record (Review & Merge: append-only MERGED & VERIFIED record, written by the console after every post-merge step succeeded)', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/integration\\.yaml$`) },
  { path: 'work/<id>/tracker.json', owner: 'cli', via: '1.6.0 inbox pull (link to the tracker ticket), tracker comment|transition|release|sync (append-only ledger of tracker updates)', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/tracker\\.json$`) },
  { path: 'work/<id>/purpose.yaml', owner: 'cli', via: 'purpose set, baseline start --objective (discovery purpose and preservation intent; never project truth)', pattern: new RegExp(`^work/${WORK_ID_SOURCE}/purpose\\.yaml$`) },
  { path: 'local/identity.yaml', owner: 'cli', via: 'Shared Project: created on first branch-safe ID allocation (this checkout only; gitignored, never committed)', pattern: /^local\/identity\.yaml$/ },
  { path: 'local/state/current.yaml', owner: 'cli', via: 'Shared Project: this developer\'s active-work focus (gitignored, never committed)', pattern: /^local\/state\/current\.yaml$/ },
  { path: 'local/lock', owner: 'runtime', via: 'v1.2.0 workspace write lock: held by every mutating command only while it runs, then removed (never committed); a stale one is cleared by doctor --clear-lock', pattern: /^local\/lock$/ },
  { path: 'local/agent-bridge.json', owner: 'runtime', via: 'v1.3.0 Agent Workspace: written by `yallaflow console --agents` with the experimental channel enabled (port and per-run bridge token, mode 0600) and removed when the console stops; never committed', pattern: /^local\/agent-bridge\.json$/ },
  { path: 'local/agent-console.lock', owner: 'runtime', via: 'v1.3.0 Agent Workspace: held by `yallaflow console --agents` while it runs, so one console owns agent sessions per checkout (process identity only); removed when the console stops, reclaimed when its holder is gone; never committed', pattern: /^local\/agent-console\.lock$/ },
  { path: 'local/agent-sessions/<record>', owner: 'runtime', via: 'v1.3.0 Agent Workspace: agent session link records and permission decisions (no transcripts, no credentials); personal, never committed', pattern: /^local\/agent-sessions\/[^/]+$/ },
  { path: 'local/agent/<file>', owner: 'runtime', via: 'v1.3.0: agent connection files written by the `yallaflow agents` command or the console; personal, never committed', pattern: /^local\/agent\/[^/]+$/ },
  { path: 'lineages/', owner: 'cli', via: '1.4.0 history import (immutable manifest and byte-identical preserved records), history map (append-only mappings.yaml), history remove (rollback): read-only history, never active work', pattern: /^lineages\// },
  { path: 'runtime.yaml', owner: 'human', via: '1.4.0 reviewed developer configuration (like config.yaml): the shared, secret-free service profile, written by `runtime add|remove` or by hand; changing it never runs anything and ends command trust', pattern: /^runtime\.yaml$/ },
  { path: 'local/tracker-ops/<work-id>', owner: 'runtime', via: '1.6.0 Tracker Inbox: a marker held by one `yallaflow tracker` command per work item while it talks to the tracker, then removed; a stale one (over 5 minutes) is cleared; never committed', pattern: /^local\/tracker-ops\/[^/]+(?:\/.*)?$/ },
  { path: 'local/runtime.yaml', owner: 'human', via: '1.4.0 personal service overrides, written by `runtime add|remove --local` or by hand; never committed', pattern: /^local\/runtime\.yaml$/ },
  { path: 'local/runtime/<file>', owner: 'runtime', via: '1.4.0 runtime start: service logs (trust, run records and locks live in the user config folder, outside the repository); never committed', pattern: /^local\/runtime\// },
  { path: 'local/.gitignore', owner: 'runtime', via: 'v1.2.0: written with the workspace lock only when local/ did not exist (single-user workspaces), so a crash-left lock stays out of git status; removed with the lock', pattern: /^local\/\.gitignore$/ },
  { path: '.gitignore', owner: 'human', via: 'written once by shared enable (ignores local/); keep the local/ rule', pattern: /^\.gitignore$/ },
  { path: 'config.yaml', owner: 'human', via: 'deliberate project settings (interaction mode, gate overrides)', pattern: /^config\.yaml$/ }
]);

// Files YallaFlow may write outside .yallaflow/ (v0.3.8), relative to the repository
// root. Only the managed bootstrap block is YallaFlow's; the rest of each file belongs
// to the project and is never rewritten.
export const REPOSITORY_OWNERSHIP = Object.freeze(Object.values(BOOTSTRAP_PROVIDERS).map((provider) => ({
  path: `${provider.file} managed bootstrap block`,
  owner: 'projection',
  via: `agent setup ${provider.id}, agent refresh; content outside the block is project-owned`,
  pattern: new RegExp(`^${provider.file.replace('.', '\\.')}$`)
})));

export function ownershipOf(relative, { base = 'workspace' } = {}) {
  const table = base === 'repository' ? REPOSITORY_OWNERSHIP : STATE_OWNERSHIP;
  return table.find((entry) => entry.pattern.test(relative.split('\\').join('/'))) ?? null;
}

// Deterministic tamper check for the one CLI-appended work.md record whose exact
// content is recoverable from meta.yaml: the Routing Decision written by `route`.
// Conservative by design — only work items whose work.md carries the heading are
// checked, so earlier layouts and decomposed children are never flagged.
export async function checkWorkRecordOwnership(root, meta) {
  if (meta.routingStatus !== 'routed' || !meta.routedAt || meta.baseline || meta.reconciliation || meta.parent) return [];
  const file = path.join(workspacePath(root), 'work', meta.id, 'work.md');
  if (!await exists(file)) return [];
  const content = await readText(file);
  if (!content.includes('\n## Routing Decision\n')) return [];
  const expected = `\n## Routing Decision\n\n**Status:** routed\n**Work type:** ${meta.type}\n**Scope:** ${meta.scope}\n**Confidence:** ${meta.routingConfidence}\n**Reason:** ${meta.routingReason}\n**Timestamp:** ${meta.routedAt}\n`;
  // Redaction-invariant (v0.3.10-internal.4): a record written before redaction existed
  // still matches meta.yaml once either side has had a secret value redacted.
  if (content.includes(expected) || redactSecrets(content).includes(redactSecrets(expected))) return [];
  return [`${meta.id}: work.md's CLI-recorded Routing Decision no longer matches meta.yaml (edited by hand?). Lifecycle records in work.md are history written by YallaFlow; change classification only through supported commands.`];
}
