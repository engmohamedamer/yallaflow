import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readText, exists } from '../utils/fs.js';
import { loadWorkProgress } from './progress.js';
import { getConfig, workspacePath, WORKSPACE_DIR } from './workspace.js';
import { loadWorkKnowledge } from '../knowledge/store.js';
import { latestVerification, listVerificationRuns } from './evidence.js';
import { isAlwaysHumanGate, resolveInteractionPolicy, SKILL_TO_GATE } from '../behavior/interaction.js';
import { gateStatus, loadReviews } from '../reviews/store.js';
import { childProgressView, loadDecomposition, validateChildren } from '../decomposition/store.js';
import { stageForSkill, workflowStagesFor } from './workflows.js';
import { loadBaseline } from '../baseline/store.js';
import { CONTEXT_TARGETS } from '../knowledge/constants.js';
import { appliedTransition, loadContextLedger, originKey } from '../context/ledger.js';
import { listReconciliations, settledOriginKeys } from '../reconciliation/store.js';
import { hashFile } from '../context/evidence.js';
import { loadSource, sourceChecksum, sourceOriginalPath } from './sources.js';
import { validateLimitation } from '../limitations/store.js';
import { BASELINE_AREAS, BASELINE_FACT_SOURCES, BASELINE_FACT_STATUSES } from '../baseline/constants.js';
import { SAFE_GIT } from '../utils/git-safety.js';

// The single place that answers "does this work item's durable state contradict
// itself" — consumed by `doctor` today. advance/guide/resume/ready already share the
// same underlying primitives (loadWorkProgress, evaluateReadiness, buildBehaviorGuidance)
// that this function also builds on, so integrity checking reuses rather than
// duplicates the stage/checkpoint/verification/knowledge interpretation logic that
// already lives in transitions.js, progress.js, readiness.js, and knowledge/store.js.
//
// Named contradictions map onto YallaFlow's actual stage vocabulary (no workflow
// defines a distinct REVIEW stage — see the code-review DONE gate in transitions.js):
//   A: stage DONE, implementation checkpoint incomplete
//   B: stage VERIFICATION, implementation checkpoint incomplete
//   C: stage DONE, verification checkpoint incomplete (VERIFICATION → DONE is this
//      workflow's REVIEW-equivalent exit gate)
//   D: stage DONE, code-review checkpoint or required knowledge review incomplete
//   E: verification checkpoint completed but no valid verification evidence exists
// A and B are skipped for a decomposed parent (status executing/complete): its
// 'implementation' checkpoint is never meant to complete — its required children are
// the implementation (see decomposition-graph checks below).
// 1.4.0 lifecycle block (PF-0041): well-formed, never on DONE work.
export function checkLifecycleIntegrity(meta) {
  const lifecycle = meta.lifecycle;
  if (lifecycle === undefined) return [];
  const issues = [];
  if (!lifecycle || typeof lifecycle !== 'object' || !['on_hold', 'closed'].includes(lifecycle.state)) {
    return [`${meta.id}: lifecycle must be on_hold or closed (absent when open); found ${JSON.stringify(lifecycle)}.`];
  }
  if (meta.status === 'DONE') issues.push(`${meta.id}: DONE work cannot be ${lifecycle.state === 'closed' ? 'closed' : 'on hold'}.`);
  if (typeof lifecycle.since !== 'string' || typeof lifecycle.reason !== 'string' || !lifecycle.reason.trim()) issues.push(`${meta.id}: lifecycle needs since and a non-empty reason.`);
  if (lifecycle.state === 'closed') {
    if (!['cancelled', 'superseded', 'duplicate'].includes(lifecycle.outcome)) issues.push(`${meta.id}: closed work needs an outcome (cancelled, superseded, duplicate).`);
    if (lifecycle.outcome !== 'cancelled' && !lifecycle.by) issues.push(`${meta.id}: ${lifecycle.outcome} work must name the item it was ${lifecycle.outcome} by.`);
  }
  return issues;
}

// 1.4.0: console gate decisions carry provenance; it must say exactly what it is.
async function checkDecisionProvenance(root, meta) {
  const issues = [];
  let ledger;
  try {
    ledger = (await loadReviews(root, meta.id)).ledger;
  } catch {
    return issues;
  }
  const allowed = new Set(['via', 'identity', 'host', 'claimedGitName']);
  for (const [gate, entry] of Object.entries(ledger.gates ?? {})) {
    for (const record of [entry, ...(entry.history ?? [])]) {
      const provenance = record?.provenance;
      if (provenance === undefined) continue;
      const wellFormed = provenance && typeof provenance === 'object'
        && Object.keys(provenance).every((field) => allowed.has(field))
        && provenance.via === 'console' && provenance.identity === 'not verified'
        && typeof provenance.host === 'string' && provenance.host.length > 0
        && (provenance.claimedGitName === null || provenance.claimedGitName === undefined || typeof provenance.claimedGitName === 'string')
        && !['baseline', 'reconciliation'].includes(gate);
      if (!wellFormed) issues.push(`${meta.id}: ${gate} gate decision provenance must be exactly { via: 'console', identity: 'not verified', host, claimedGitName } and never on the baseline or reconciliation; found ${JSON.stringify(provenance)}.`);
    }
  }
  return issues;
}

export async function checkWorkIntegrity(root, meta) {
  const lifecycleIssues = [...checkLifecycleIntegrity(meta), ...(await checkDecisionProvenance(root, meta))];
  if (meta.routingStatus === 'pending') return lifecycleIssues;
  const stage = meta.status;
  const progress = await loadWorkProgress(root, meta);
  const { contract, ledger } = progress;
  const issues = [];

  const { exists: hasDecomposition, ledger: decomposition } = await loadDecomposition(root, meta.id);
  const isDecomposedParent = hasDecomposition && ['executing', 'complete'].includes(decomposition.status);

  const implementationStatus = ledger.skills.implementation?.status ?? 'pending';
  if (contract.skills.includes('implementation') && !isDecomposedParent) {
    if (stage === 'DONE' && implementationStatus !== 'completed') {
      issues.push(`${meta.id}: stage is DONE but implementation checkpoint is ${implementationStatus}.`);
    }
    if (stage === 'VERIFICATION' && implementationStatus !== 'completed') {
      issues.push(`${meta.id}: stage is VERIFICATION but implementation checkpoint is ${implementationStatus}.`);
    }
  }

  const verificationStatus = ledger.skills.verification?.status ?? 'pending';
  if (contract.skills.includes('verification')) {
    if (stage === 'DONE' && verificationStatus !== 'completed') {
      issues.push(`${meta.id}: stage is DONE but verification checkpoint is ${verificationStatus}.`);
    }
    if (verificationStatus === 'completed') {
      const verification = await latestVerification(root, meta.id);
      if (!verification) {
        issues.push(`${meta.id}: verification checkpoint is completed but no verification evidence exists.`);
      } else if (!verification.success) {
        issues.push(`${meta.id}: verification checkpoint is completed but the latest recorded evidence failed.`);
      } else if (meta.lastInvalidationAt && !(verification.verifiedAt > meta.lastInvalidationAt)) {
        issues.push(`${meta.id}: verification checkpoint is completed but its evidence predates a later implementation reopen/revision.`);
      }
    }
  }

  if (stage === 'DONE') {
    if (contract.skills.includes('code-review') && ledger.skills['code-review']?.status !== 'completed') {
      issues.push(`${meta.id}: stage is DONE but code-review checkpoint is ${ledger.skills['code-review']?.status ?? 'pending'}.`);
    }
    if (meta.knowledgePolicy?.reviewRequired === true) {
      const knowledge = await loadWorkKnowledge(root, meta);
      if (knowledge.ledger.reviewStatus !== 'reviewed') {
        issues.push(`${meta.id}: stage is DONE but project knowledge review is ${knowledge.ledger.reviewStatus}.`);
      }
    }
  }

  if (meta.parent) {
    const parentFile = path.join(workspacePath(root), 'work', meta.parent, 'meta.yaml');
    if (!await exists(parentFile)) issues.push(`${meta.id}: references parent ${meta.parent}, which does not exist.`);
  }

  if (hasDecomposition) {
    issues.push(...await checkDecompositionIntegrity(root, meta, decomposition));
  }

  if (meta.baseline) {
    issues.push(...await checkBaselineIntegrity(root, meta));
  }

  if (meta.requestHistory) {
    issues.push(...checkRequestHistoryIntegrity(meta));
  }

  issues.push(...await checkVerificationMetadataIntegrity(root, meta));
  issues.push(...await checkSourceLinkIntegrity(root, meta));

  const config = await getConfig(root);
  const policy = resolveInteractionPolicy(config);
  const { ledger: reviewLedger } = await loadReviews(root, meta.id);
  for (const [skillId, gateName] of Object.entries(SKILL_TO_GATE)) {
    // 1.6.0: an operation's plan gate is human in every mode, so it is checked even when the mode turns it off.
    if (!policy.gates[gateName] && !isAlwaysHumanGate(meta.workflow ?? meta.type, gateName)) continue;
    if (!stageForSkill(meta, skillId)) continue; // this workflow never gates this skill's stage exit
    if (ledger.skills[skillId]?.status !== 'completed') continue;
    const status = gateStatus(reviewLedger, gateName);
    if (status === 'approved') continue;
    // A completed checkpoint whose review is still pending is the designed waiting state
    // while the work stays at the gated stage (advance requests the review and refuses to
    // leave the stage until approval). Only work that moved past the gate without an
    // approval is inconsistent.
    const stages = workflowStagesFor(meta);
    const gated = stages.indexOf(stageForSkill(meta, skillId));
    const current = stages.indexOf(meta.status);
    if (gated >= 0 && current >= 0 && current <= gated) continue;
    issues.push(`${meta.id}: ${gateName} checkpoint is completed but its review is ${status}, and the work has moved past that gate.`);
  }

  issues.unshift(...lifecycleIssues);
  return issues;
}

async function checkDecompositionIntegrity(root, meta, decomposition) {
  const issues = [];
  const structural = validateChildren(decomposition.children);
  issues.push(...structural.map((entry) => `${meta.id}: decomposition ${entry}`));

  if (!['executing', 'complete'].includes(decomposition.status)) return issues;

  for (const child of decomposition.children) {
    if (!child.workId) {
      issues.push(`${meta.id}: decomposition child ${child.key} was never created despite status ${decomposition.status}.`);
      continue;
    }
    const childFile = path.join(workspacePath(root), 'work', child.workId, 'meta.yaml');
    if (!await exists(childFile)) issues.push(`${meta.id}: decomposition references child ${child.workId}, which does not exist.`);
  }

  if (meta.status === 'DONE') {
    const view = await childProgressView(root, decomposition);
    const incomplete = view.filter((child) => child.required !== false && child.state !== 'done');
    if (incomplete.length) {
      issues.push(`${meta.id}: parent is DONE but required child ${incomplete.map((child) => child.workId ?? child.key).join(', ')} is not DONE.`);
    }
  }

  const config = await getConfig(root);
  const policy = resolveInteractionPolicy(config);
  if (policy.gates.decomposition) {
    const { ledger: reviewLedger } = await loadReviews(root, meta.id);
    if (gateStatus(reviewLedger, 'decomposition') !== 'approved') {
      issues.push(`${meta.id}: decomposition execution started without required review approval.`);
    }
  }
  return issues;
}

async function checkBaselineIntegrity(root, meta) {
  const issues = [];
  const { exists: hasBaseline, ledger } = await loadBaseline(root, meta.id);
  if (!hasBaseline) return issues;

  for (const fact of ledger.facts) {
    if (!BASELINE_AREAS.includes(fact.area)) issues.push(`${meta.id}: baseline fact ${fact.id} has unknown area ${JSON.stringify(fact.area)}.`);
    if (!BASELINE_FACT_STATUSES.includes(fact.status)) issues.push(`${meta.id}: baseline fact ${fact.id} has unknown status ${JSON.stringify(fact.status)}.`);
    if (!BASELINE_FACT_SOURCES.includes(fact.source)) issues.push(`${meta.id}: baseline fact ${fact.id} has unknown source ${JSON.stringify(fact.source)}.`);
    if (!Array.isArray(fact.evidence) || !fact.evidence.length) issues.push(`${meta.id}: baseline fact ${fact.id} has no evidence references.`);
  }

  for (const [index, entry] of (ledger.limitations ?? []).entries()) {
    for (const problem of validateLimitation(entry, `${meta.id}: baseline limitation ${entry?.id ?? index + 1}`)) issues.push(problem);
  }

  // An approved fact is promoted when the canonical ledger holds a fact originating
  // from it (v0.3.6+, or adopted), or — for a v0.3.5 approval never adopted — when its
  // legacy append-only marker is present in the target document.
  if (ledger.status === 'approved') {
    const { ledger: context } = await loadContextLedger(root);
    // v0.3.7: represented anywhere in the ledger's lineage (introducing or contributing
    // origin, or a reconciled dispute), or deliberately kept out of project memory by an
    // applied reconciliation (skip / limitation) — settled, not missing.
    const settled = settledOriginKeys(await listReconciliations(root));
    const ledgerOk = Array.isArray(context.facts);
    for (const fact of ledger.facts) {
      const origin = { workId: meta.id, baselineFactId: fact.id };
      if ((ledgerOk && appliedTransition(context, origin)) || settled.has(originKey(origin))) continue;
      const relative = CONTEXT_TARGETS[fact.area];
      const marker = `<!-- yallaflow-baseline:${meta.id}:${fact.id} -->`;
      const file = path.join(workspacePath(root), relative);
      if (!await exists(file) || !(await readText(file)).includes(marker)) {
        issues.push(`${meta.id}: baseline is approved but fact ${fact.id} was never promoted into ${relative}.`);
      }
    }
  }
  return issues;
}

function checkRequestHistoryIntegrity(meta) {
  const issues = [];
  if (!Array.isArray(meta.requestHistory)) {
    issues.push(`${meta.id}: requestHistory must be an array.`);
    return issues;
  }
  meta.requestHistory.forEach((entry, index) => {
    const label = `${meta.id}: requestHistory[${index}]`;
    if (!entry || typeof entry !== 'object') { issues.push(`${label} must be an object.`); return; }
    for (const field of ['previousRequest', 'reason', 'revisedAt']) {
      if (typeof entry[field] !== 'string' || !entry[field].trim()) issues.push(`${label} has an invalid or missing ${field}.`);
    }
  });
  return issues;
}

// Sources are immutable original inputs: every source a work item references must
// exist, link back to the work item, and still match the checksum recorded at capture.
export async function checkSourceLinkIntegrity(root, meta) {
  const issues = [];
  for (const ref of meta.sources ?? []) {
    if (ref.relationship === 'recovered-source' && (ref.workStatusAtLink !== 'DONE' || typeof ref.reason !== 'string' || !ref.reason.trim() || !ref.linkedAt)) {
      issues.push(`${meta.id}: recovered source ${ref.id} is missing its audit metadata (linkedAt, workStatusAtLink DONE, reason).`);
    }
    let record;
    try {
      record = await loadSource(root, ref.id);
    } catch {
      issues.push(`${meta.id}: references source ${ref.id}, which does not exist.`);
      continue;
    }
    if (!record.linkedWork.includes(meta.id)) issues.push(`${meta.id}: references source ${ref.id}, but ${ref.id} does not link back to ${meta.id}.`);
    const original = sourceOriginalPath(root, record);
    if (!await exists(original)) {
      issues.push(`${meta.id}: source ${ref.id}'s preserved original is missing.`);
    } else if (`sha256:${sourceChecksum(record)}` !== await hashFile(original)) {
      issues.push(`${meta.id}: source ${ref.id}'s preserved original no longer matches its recorded checksum (sources are immutable; capture a new version with \`yallaflow intake add\`).`);
    }
  }
  return issues;
}

async function checkVerificationMetadataIntegrity(root, meta) {
  const issues = [];
  const runs = await listVerificationRuns(root, meta.id);
  for (const run of runs) {
    if (run.executionMode === undefined) continue; // legacy run, nothing to validate
    if (!['argv', 'shell', 'script'].includes(run.executionMode)) {
      issues.push(`${meta.id}: verification run ${run.id} has unknown executionMode ${JSON.stringify(run.executionMode)}.`);
    }
    if (run.executionMode === 'argv' && !Array.isArray(run.args)) {
      issues.push(`${meta.id}: verification run ${run.id} is argv mode but has no args array.`);
    }
    if (!run.executable || typeof run.executable !== 'string') {
      issues.push(`${meta.id}: verification run ${run.id} is missing its executable.`);
    }
  }
  return issues;
}

// Workspace-level (not per-work-item) check: `.yallaflow` is durable project state and
// is expected to be committed like any other project file. Neither tracked nor
// deliberately gitignored suggests accidental drift, not a deliberate choice — reported
// only, never repaired, and skipped entirely outside a Git repository.
export function checkWorkspaceIntegrity(root) {
  const issues = [];
  const insideRepo = spawnSync('git', [...SAFE_GIT, 'rev-parse', '--is-inside-work-tree'], { cwd: root, encoding: 'utf8' });
  if (insideRepo.status !== 0) return issues;
  const tracked = spawnSync('git', [...SAFE_GIT, 'ls-files', '--', WORKSPACE_DIR], { cwd: root, encoding: 'utf8' });
  const ignored = spawnSync('git', [...SAFE_GIT, 'check-ignore', '-q', WORKSPACE_DIR], { cwd: root });
  const isTracked = tracked.status === 0 && tracked.stdout.trim().length > 0;
  const isIgnored = ignored.status === 0;
  if (!isTracked && !isIgnored) {
    issues.push(`${WORKSPACE_DIR} exists but is neither tracked by Git nor gitignored; project state is not shared/durable across clones until it is committed or deliberately ignored.`);
  }
  return issues;
}
