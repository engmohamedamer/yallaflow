import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { lifecycleOf } from '../core/lifecycle.js';
import { listVerificationRuns } from '../core/evidence.js';
import { loadWorkProgress } from '../core/progress.js';
import { evaluateConvergence } from '../delivery/convergence.js';
import { redactSecrets } from '../security/redact.js';
import { SAFE_GIT } from '../utils/git-safety.js';

// What YallaFlow writes on a ticket (1.6.0, PF-0199). Every comment comes from a fixed
// template filled with YallaFlow's own records (work title, stage, verification counts,
// convergence, branch, and for DONE work the summaries of the checkpoints that did it); nothing is copied from the ticket, and secret-looking values are
// redacted before anything leaves the machine.
const MAX_COMMENT = 4000;

function currentBranch(root) {
  const result = spawnSync('git', [...SAFE_GIT, 'rev-parse', '--abbrev-ref', 'HEAD'], { cwd: root, encoding: 'utf8' });
  const name = result.status === 0 ? result.stdout.trim() : '';
  return name && name !== 'HEAD' ? name : null;
}

// The facts a sync reports, and a digest so an unchanged state is never posted twice.
export async function collectSyncFacts(root, meta) {
  const runs = await listVerificationRuns(root, meta.id).catch(() => []);
  const passed = runs.filter((run) => run.status === 'passed' || run.success === true).length;
  let convergence = null;
  try {
    const result = await evaluateConvergence(root, meta);
    if (result.required) convergence = { satisfied: result.counts.satisfied, total: result.criteria.length, converged: result.converged };
  } catch {
    convergence = null;
  }
  const lifecycle = lifecycleOf(meta);
  const facts = {
    workId: meta.id,
    title: meta.title,
    type: meta.type ?? null,
    stage: meta.status ?? meta.stage ?? null,
    lifecycle,
    closedAs: lifecycle === 'closed' ? meta.lifecycle?.outcome ?? null : null,
    verification: { runs: runs.length, passed, failed: runs.length - passed },
    convergence,
    branch: currentBranch(root)
  };
  const digest = createHash('sha256').update(JSON.stringify(facts)).digest('hex').slice(0, 16);
  // PF-0248: what was done, for the comment. Deliberately outside the digest: the digest says
  // whether the outcome changed, and adding text to it would comment again on every ticket
  // that is already up to date.
  return { facts, digest, done: facts.stage === 'DONE' ? await doneNotes(root, meta) : [] };
}

// The recorded summaries of the checkpoints that did the work (not the ones that read,
// planned, checked or reviewed it). Empty when none is recorded.
const THE_WORK = new Set(['systematic-debugging', 'implementation', 'data-operation']);
export async function doneNotes(root, meta) {
  try {
    const progress = await loadWorkProgress(root, meta);
    return progress.contract.skills
      .filter((skill) => THE_WORK.has(skill))
      .map((skill) => progress.ledger.skills[skill])
      .filter((entry) => entry?.status === 'completed' && typeof entry.summary === 'string' && entry.summary.trim())
      .map((entry) => entry.summary.trim().slice(0, 1200));
  } catch {
    return [];
  }
}

export function outcomeLine(facts) {
  if (facts.lifecycle === 'closed') return `Closed without delivery${facts.closedAs ? ` (${facts.closedAs})` : ''}.`;
  if (facts.lifecycle === 'on_hold') return 'On hold.';
  if (facts.stage === 'DONE') return 'Implemented and verified.';
  return `In progress — stage ${facts.stage ?? 'unknown'}.`;
}

export function syncComment(facts, { project, done = [] } = {}) {
  const lines = [`YallaFlow ${facts.workId}${project ? ` (${project})` : ''}: ${outcomeLine(facts)}`, '', `Work: ${facts.title}`];
  if (facts.type) lines.push(`Type: ${facts.type}`);
  if (done.length) lines.push('', 'What was done:', ...done.map((note) => `- ${note}`), '');
  if (facts.verification.runs) lines.push(`Verification: ${facts.verification.passed} passed${facts.verification.failed ? `, ${facts.verification.failed} failed attempt(s) kept in the ledger` : ''}.`);
  else lines.push('Verification: none recorded yet.');
  if (facts.convergence) lines.push(`Acceptance criteria satisfied: ${facts.convergence.satisfied} of ${facts.convergence.total}.`);
  if (facts.branch) lines.push(`Branch: ${facts.branch}`);
  return redactSecrets(lines.join('\n')).slice(0, MAX_COMMENT);
}

export function pulledComment({ workId, project }) {
  return redactSecrets(`Pulled into YallaFlow as ${workId}${project ? ` (${project})` : ''}. Progress will be reported here.`).slice(0, MAX_COMMENT);
}

export function cleanComment(text) {
  const body = redactSecrets(String(text ?? '')).trim();
  if (!body) throw new Error('--body must not be empty.');
  return body.slice(0, MAX_COMMENT);
}
