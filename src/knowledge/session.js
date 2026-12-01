// PF-0231: knowledge review sessions. One tracked `knowledge-review` work item covers one fact or
// a batch: the developer (console or terminal) or an agent reviews changed evidence, then
// confirms, corrects, disputes or retires facts. Every change still goes through the canonical
// knowledge propose/promote path (history, Shared Project staging, redaction unchanged); this
// module adds the session record (work/<id>/review.yaml) and the Core confirmation guard.
//
// The guard: a fact whose evidence changed can be confirmed only after every changed file was
// reviewed at its current content. A review is bound to the file's sha256 (from `context diff`);
// if the file changes again, the review no longer counts. A partial view never counts unless the
// developer attests to reviewing the change another way. Nothing clears a staleness warning
// except the recorded reconfirmation.
import { spawnSync } from 'node:child_process';
import { readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { exists, ensureDir } from '../utils/fs.js';
import { readYaml, writeYamlAtomic } from '../core/yaml.js';
import { workspacePath, loadWorkMetaOrThrow } from '../core/workspace.js';
import { createRoutedWork } from '../behavior/routing.js';
import { checkpointWork } from '../core/progress.js';
import { advanceActiveWork } from '../core/transitions.js';
import { listVerificationRuns, nextVerificationRunId, recordVerification } from '../core/evidence.js';
import { lifecycleOf } from '../core/lifecycle.js';
import { redactSecrets } from '../security/redact.js';
import { decisionProvenance } from '../reviews/store.js';
import { findFact, loadContextLedger } from '../context/ledger.js';
import { evidenceStatus } from '../context/freshness.js';
import { hashFile } from '../context/evidence.js';
import { proposeKnowledge, loadWorkKnowledge, rejectKnowledge, requireCandidate } from './store.js';
import { normalizeEvidenceRefs } from '../context/evidence.js';
import { factFingerprint } from '../shared/fingerprint.js';
import { isActiveFact } from '../context/constants.js';
import { STRUCTURED_AREAS, bodyEvidence, bodySummary, validateBody } from './structured.js';
import { assertFeatureMinimumAccepted } from '../shared/feature-minimum.js';
import { promoteKnowledge } from './promotion.js';

export const REVIEW_FILE = 'review.yaml';
export const REVIEW_SCHEMA = 1;
// PF-0237: a session's purpose — `review` (facts) or `intelligence` (agent drafts of product,
// module and business-flow knowledge). One open session per purpose.
export const SESSION_PURPOSES = Object.freeze(['review', 'intelligence']);
export const PROPOSAL_VERDICTS = Object.freeze(['valid', 'correct', 'dispute', 'retire']);
const MAX_REASONING = 2000;
const cli = fileURLToPath(new URL('../cli.js', import.meta.url));
const MAX_TEXT = 1000;
const FACT_ID = /^CTX-\d{4,}$/;

const reviewPath = (root, workId) => path.join(workspacePath(root), 'work', workId, REVIEW_FILE);
const text = (value, label, { required = true } = {}) => {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean && required) throw new Error(`${label} is required.`);
  if (clean.length > MAX_TEXT) throw new Error(`${label} is limited to ${MAX_TEXT} characters.`);
  return clean;
};

export async function loadReview(root, workId) {
  const file = reviewPath(root, workId);
  if (!await exists(file)) return { schemaVersion: REVIEW_SCHEMA, workId, purpose: 'review', facts: [], acknowledgements: [], actions: [], proposals: [], drafts: [] };
  const ledger = await readYaml(file);
  if (ledger?.schemaVersion !== REVIEW_SCHEMA) throw new Error(`${REVIEW_FILE} for ${workId} uses an unknown schema (run yallaflow doctor).`);
  return { purpose: 'review', proposals: [], drafts: [], ...ledger };
}
async function saveReview(root, workId, ledger) {
  await writeYamlAtomic(reviewPath(root, workId), ledger);
}

async function sessionMeta(root, workId) {
  const meta = await loadWorkMetaOrThrow(root, workId);
  if ((meta.workflow ?? meta.type) !== 'knowledge-review') throw new Error(`${workId} is not a knowledge review session. Start one with yallaflow knowledge session start.`);
  if (lifecycleOf(meta) !== 'open') throw new Error(`${workId} is ${lifecycleOf(meta).replace('_', ' ')}.`);
  return meta;
}
async function openSessionMeta(root, workId) {
  const meta = await sessionMeta(root, workId);
  if (meta.status !== 'REVIEW') throw new Error(`${workId} is at ${meta.status}; facts are reviewed in REVIEW.`);
  return meta;
}

// The newest open review session of this checkout, if any (one session serves many facts).
export async function findOpenSession(root, { purpose = 'review' } = {}) {
  const dir = path.join(workspacePath(root), 'work');
  if (!await exists(dir)) return null;
  let best = null;
  for (const id of await readdir(dir)) {
    const file = path.join(dir, id, 'meta.yaml');
    if (!await exists(file)) continue;
    const meta = await readYaml(file).catch(() => null);
    if (!meta || (meta.workflow ?? meta.type) !== 'knowledge-review' || !['INTAKE', 'REVIEW'].includes(meta.status) || lifecycleOf(meta) !== 'open') continue;
    if (purpose && ((await loadReview(root, meta.id).catch(() => null))?.purpose ?? 'review') !== purpose) continue;
    if (!best || String(meta.createdAt) > String(best.createdAt)) best = meta;
  }
  return best;
}

async function factOrThrow(root, factId) {
  if (!FACT_ID.test(String(factId))) throw new Error(`${JSON.stringify(factId)} is not a fact ID (CTX-####).`);
  const { ledger } = await loadContextLedger(root);
  const fact = findFact(ledger, factId);
  if (!fact) throw new Error(`Project context fact ${factId} was not found.`);
  return fact;
}

const provenanceNow = () => decisionProvenance();

// Starts a review session, or reuses the open one. Never takes the checkout's active work item.
export async function startSession(root, { title, facts = [], fresh = false, purpose = 'review' } = {}) {
  if (!SESSION_PURPOSES.includes(purpose)) throw new Error(`--purpose must be one of: ${SESSION_PURPOSES.join(', ')}.`);
  for (const id of facts) await factOrThrow(root, id);
  let meta = fresh ? null : await findOpenSession(root, { purpose });
  let created = false;
  if (!meta) {
    const name = text(title, 'title', { required: false }) || (purpose === 'intelligence' ? 'Project intelligence' : 'Knowledge review');
    meta = await createRoutedWork(root, name, { work_type: 'knowledge-review', scope: 'bounded', confidence: 'high', reason: 'Knowledge review session (yallaflow knowledge session start).', title: name }, { keepActive: true });
    created = true;
  }
  const review = await loadReview(root, meta.id);
  if (created) review.purpose = purpose;
  for (const id of facts) if (!review.facts.includes(id)) review.facts.push(id);
  await saveReview(root, meta.id, review);
  if (meta.status === 'INTAKE') {
    await checkpointWork(root, meta.id, { skillId: 'context-discovery', status: 'completed', summary: review.facts.length ? `Review session for ${review.facts.join(', ')}.` : 'Review session opened; facts are added as they are reviewed.' });
    await advanceActiveWork(root, meta.id);
    meta = await loadWorkMetaOrThrow(root, meta.id);
  }
  return { meta, created, review };
}

export async function addFacts(root, workId, facts) {
  await openSessionMeta(root, workId);
  for (const id of facts) await factOrThrow(root, id);
  const review = await loadReview(root, workId);
  for (const id of facts) if (!review.facts.includes(id)) review.facts.push(id);
  await saveReview(root, workId, review);
  return review;
}

// Records that the developer reviewed one changed evidence file at a given revision.
export async function acknowledgeEvidence(root, workId, factId, evidencePath, { revision, full = false, attest = false, base = null } = {}) {
  await openSessionMeta(root, workId);
  const fact = await factOrThrow(root, factId);
  const entry = (fact.evidence ?? []).find((item) => item.type === 'repository' && item.path === evidencePath);
  if (!entry) throw new Error(`${evidencePath} is not repository evidence of ${factId}.`);
  if (!/^sha256:[0-9a-f]{64}$/.test(String(revision))) throw new Error('--revision must be the sha256 of the file as you viewed it (context diff reports it as revision.currentHash).');
  let current;
  try {
    current = await hashFile(path.join(root, evidencePath));
  } catch {
    throw new Error(`${evidencePath} no longer exists; a missing file cannot be reviewed. Correct or retire ${factId} instead.`);
  }
  if (current !== revision) throw new Error(`${evidencePath} changed after you viewed it. View the change again, then review it.`);
  const method = attest ? 'attested' : full ? 'full' : 'partial';
  const review = await loadReview(root, workId);
  if (!review.facts.includes(factId)) review.facts.push(factId);
  const ack = { factId, path: evidencePath, revision, base: base ?? entry.gitCommit ?? null, method, at: new Date().toISOString(), ...(provenanceNow() ? { provenance: provenanceNow() } : {}) };
  review.acknowledgements.push(ack);
  await saveReview(root, workId, review);
  return { ack, counts: method !== 'partial' };
}

// What a confirmation still needs, without changing anything (the console shows this too).
export async function confirmationReadiness(root, workId, factId, { extraAcks = [] } = {}) {
  const fact = await factOrThrow(root, factId);
  const review = await loadReview(root, workId);
  review.acknowledgements = [...review.acknowledgements, ...extraAcks];
  const needed = [];
  const missing = [];
  for (const entry of fact.evidence ?? []) {
    if (entry.type !== 'repository') continue;
    const status = await evidenceStatus(root, entry);
    if (status === 'missing') missing.push(entry.path);
    if (status !== 'changed') continue;
    const current = await hashFile(path.join(root, entry.path)).catch(() => null);
    const counted = current !== null && review.acknowledgements.some((ack) => ack.factId === factId && ack.path === entry.path && ack.method !== 'partial' && ack.revision === current);
    if (!counted) needed.push(entry.path);
  }
  return { fact, needed, missing };
}

function reference(entry) {
  if (entry.type === 'repository') return `${entry.path}${entry.symbol ? `#${entry.symbol}` : entry.range ? `:${entry.range}` : ''}`;
  if (entry.type === 'runtime') return `runtime:${entry.description}`;
  if (entry.type === 'user-confirmed') return `user:${entry.description}`;
  return null; // free-text references are not re-cited as evidence
}

async function recordAction(root, workId, action) {
  const review = await loadReview(root, workId);
  if (action.factId && !review.facts.includes(action.factId)) review.facts.push(action.factId);
  review.actions.push({ ...action, at: new Date().toISOString(), ...(provenanceNow() ? { provenance: provenanceNow() } : {}) });
  await saveReview(root, workId, review);
}

async function proposeAndPromote(root, workId, input) {
  // PF-0237 review: refuse before anything is written when a Shared Project would need the 1.6.0 raise.
  if (input.retires || STRUCTURED_AREAS.includes(input.kind)) await assertFeatureMinimumAccepted(root);
  const proposed = await proposeKnowledge(root, workId, { source: 'implementation-runtime', ...input });
  let promoted;
  try {
    promoted = await promoteKnowledge(root, workId, proposed.candidate.id);
  } catch (error) {
    // A refused change leaves no open candidate behind in the session.
    const message = error instanceof Error ? error.message : String(error);
    await rejectKnowledge(root, workId, proposed.candidate.id, `Not applied: ${message.split('\n')[0].slice(0, 400)}`).catch(() => {});
    throw error;
  }
  return { candidate: promoted.candidate, staged: Boolean(promoted.staged), blocked: Boolean(promoted.blocked), target: promoted.target };
}

// Confirm: the Core guard, then a reconfirmation with today's evidence.
export async function confirmFact(root, workId, factId, { note, extraAcks = [] } = {}) {
  await openSessionMeta(root, workId);
  const cleanNote = redactSecrets(text(note, '--note', { required: false }));
  const { fact, needed, missing } = await confirmationReadiness(root, workId, factId, { extraAcks });
  if (fact.state !== 'current') throw new Error(`${factId} is ${fact.state}; only a current fact can be confirmed.${fact.state === 'disputed' ? ' Settle the dispute by correcting it, or confirm through a new review after resolving it.' : ''}`);
  if (missing.length) throw new Error(`${factId} cites evidence that no longer exists (${missing.join(', ')}). It cannot be confirmed; correct or retire it.`);
  if (needed.length) throw new Error(`${factId} cannot be confirmed yet: review the change in ${needed.join(', ')} first (yallaflow context diff ${factId} <path>, then yallaflow knowledge review-evidence ${workId} ${factId} <path> --revision <sha256> --full). A review counts only for the file's current content.`);
  // Only reviews that count for the files' current content are cited.
  const acknowledgements = [...(await loadReview(root, workId)).acknowledgements, ...extraAcks];
  const reviewed = [];
  for (const ack of acknowledgements) {
    if (ack.factId !== factId || ack.method === 'partial' || !ack.revision) continue;
    if (ack.revision === await hashFile(path.join(root, ack.path)).catch(() => null)) reviewed.push(ack);
  }
  const changedPaths = [...new Set(reviewed.map((ack) => ack.path))];
  const evidence = (fact.evidence ?? []).map(reference).filter(Boolean);
  const viaProposal = [...new Set(reviewed.filter((ack) => ack.method === 'agent-proposal').map((ack) => ack.proposal))];
  const statement = changedPaths.length
    ? `user:${viaProposal.length ? `approved agent review ${viaProposal.join(', ')} of` : 'reviewed'} changes in ${changedPaths.join(', ')} since ${(reviewed[0].base ?? 'the recorded revision').slice(0, 12)} (review session ${workId})${cleanNote ? `: ${cleanNote}` : ''}`
    : `user:confirmed in review session ${workId}${cleanNote ? `: ${cleanNote}` : ''}`;
  evidence.push(redactSecrets(statement));
  const result = await proposeAndPromote(root, workId, { kind: fact.area, summary: fact.summary, evidence, reconfirms: factId });
  if (extraAcks.length) {
    const saved = await loadReview(root, workId);
    saved.acknowledgements.push(...extraAcks);
    await saveReview(root, workId, saved);
  }
  await recordAction(root, workId, { action: 'confirmed', factId, candidateId: result.candidate.id, reviewed: changedPaths, ...(cleanNote ? { note: cleanNote } : {}), ...(result.staged ? { staged: true } : {}) });
  return result;
}

export async function correctFact(root, workId, factId, { summary, evidence = [] } = {}) {
  await openSessionMeta(root, workId);
  const fact = await factOrThrow(root, factId);
  if (!['current', 'disputed'].includes(fact.state)) throw new Error(`${factId} is ${fact.state}; only an active fact can be corrected.`);
  const result = await proposeAndPromote(root, workId, { kind: fact.area, summary: text(summary, '--summary'), evidence, supersedes: factId });
  await recordAction(root, workId, { action: 'corrected', factId, candidateId: result.candidate.id, newFactId: result.candidate.factId ?? null, ...(result.staged ? { staged: true } : {}) });
  return result;
}

export async function disputeFact(root, workId, factId, { reason, evidence = [] } = {}) {
  await openSessionMeta(root, workId);
  const fact = await factOrThrow(root, factId);
  if (fact.state !== 'current') throw new Error(`${factId} is ${fact.state}; only a current fact can be disputed.`);
  const result = await proposeAndPromote(root, workId, { kind: fact.area, summary: text(reason, '--reason'), evidence, disputes: factId });
  await recordAction(root, workId, { action: 'disputed', factId, candidateId: result.candidate.id, ...(result.staged ? { staged: true } : {}) });
  return result;
}

// Retire (PF-0232): no longer true and nothing replaces it. The reason is the candidate's
// summary; the evidence defaults to a user statement naming this session.
export async function retireFact(root, workId, factId, { reason, evidence = [] } = {}) {
  await openSessionMeta(root, workId);
  const fact = await factOrThrow(root, factId);
  if (!['current', 'disputed'].includes(fact.state)) throw new Error(`${factId} is ${fact.state}; only an active fact can be retired.`);
  const why = text(reason, '--reason');
  const cited = evidence.length ? evidence : [redactSecrets(`user:retired in review session ${workId}: ${why}`)];
  const result = await proposeAndPromote(root, workId, { kind: fact.area, summary: why, evidence: cited, retires: factId });
  await recordAction(root, workId, { action: 'retired', factId, candidateId: result.candidate.id, ...(result.staged ? { staged: true } : {}) });
  return result;
}

// Finish: a recorded memory consistency check (`context status`), then DONE.
export async function finishSession(root, workId) {
  const meta = await sessionMeta(root, workId);
  if (meta.status === 'DONE') throw new Error(`${workId} is already complete.`);
  const review = await loadReview(root, workId);
  if (review.proposals?.some((entry) => entry.status === 'pending')) throw new Error(`${workId} has agent proposals awaiting your decision (${review.proposals.filter((entry) => entry.status === 'pending').map((entry) => entry.id).join(', ')}). Apply or decline them first.`);
  const pendingDrafts = (await loadWorkKnowledge(root, meta)).ledger.candidates.filter((candidate) => candidate.status === 'proposed');
  if (pendingDrafts.length) throw new Error(`${workId} has drafts awaiting your decision (${pendingDrafts.map((candidate) => candidate.id).join(', ')}). Approve or reject them first.`);
  if (!review.actions.length) throw new Error(`${workId} recorded no change. Nothing to finish; close it without delivery with yallaflow work close ${workId} --outcome cancelled --reason "nothing to review".`);
  if (meta.status === 'REVIEW') await advanceActiveWork(root, workId);
  const startedAt = new Date().toISOString();
  const result = spawnSync(process.execPath, [cli, 'context', 'status'], { cwd: root, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });
  const finishedAt = new Date().toISOString();
  const evidenceDir = path.join(workspacePath(root), 'work', workId, 'evidence');
  await ensureDir(evidenceDir);
  const logName = `${await nextVerificationRunId(root, workId)}-verification.log`;
  await writeFile(path.join(evidenceDir, logName), redactSecrets(`${result.stdout ?? ''}${result.stderr ?? ''}`), 'utf8');
  const run = await recordVerification(root, workId, { command: 'yallaflow context status', executionMode: 'argv', executable: process.execPath, args: [cli, 'context', 'status'], displayCommand: 'yallaflow context status', success: result.status === 0, exitCode: result.status, startedAt, finishedAt, log: logName });
  if (!run.success) throw new Error(`The project-memory check failed (${run.id}); the session stays open. See .yallaflow/work/${workId}/evidence/${logName}.`);
  await checkpointWork(root, workId, { skillId: 'verification', status: 'completed', summary: `Memory consistency check passed (${run.id}) after ${review.actions.length} recorded change(s).`, evidence: [`verification:${run.id}`] });
  const transition = await advanceActiveWork(root, workId);
  return { run, transition, review };
}

export async function sessionStatus(root, workId, { purpose = 'review' } = {}) {
  const meta = workId ? await sessionMeta(root, workId) : await findOpenSession(root, { purpose });
  if (!meta) return null;
  const review = await loadReview(root, meta.id);
  const knowledge = await loadWorkKnowledge(root, meta);
  const drafts = knowledge.ledger.candidates.filter((candidate) => candidate.body).map((candidate) => ({ id: candidate.id, kind: candidate.body.kind, name: candidate.body.name ?? null, summary: candidate.summary, status: candidate.status, supersedes: candidate.relation?.type === 'supersedes' ? candidate.relation.factId : null, factId: candidate.factId ?? null, createdAt: candidate.createdAt, ...(candidate.rejectionReason ? { rejectionReason: candidate.rejectionReason } : {}), body: candidate.body }));
  const proposals = review.proposals ?? [];
  return {
    id: meta.id, title: meta.title ?? meta.titleHint ?? null, stage: meta.status, createdAt: meta.createdAt, purpose: review.purpose ?? 'review',
    facts: review.facts, acknowledgements: review.acknowledgements, actions: review.actions, candidates: knowledge.ledger.candidates.length,
    proposals, drafts,
    progress: {
      facts: review.facts.length,
      proposed: new Set(proposals.filter((entry) => entry.status !== 'replaced').map((entry) => entry.factId)).size,
      pending: proposals.filter((entry) => entry.status === 'pending').length,
      applied: proposals.filter((entry) => entry.status === 'applied').length,
      declined: proposals.filter((entry) => entry.status === 'declined').length,
      refused: proposals.filter((entry) => entry.status === 'refused').length,
      draftsPending: drafts.filter((entry) => entry.status === 'proposed').length,
      draftsApproved: drafts.filter((entry) => ['promoted', 'staged'].includes(entry.status)).length
    }
  };
}


// ---------- PF-0237: agent drafts of structured knowledge ----------

// Every reference that names a path must exist in the project: a draft never cites a file
// that is not there. runtime:, verification:V-### and user: references are kept as they are.
async function assertResolvable(root, workId, refs) {
  const normalized = await normalizeEvidenceRefs(root, refs, { workId, verificationRuns: await listVerificationRuns(root, workId) }).catch((error) => { throw new Error(`Evidence: ${error.message}`); });
  const unknown = refs.filter((ref, index) => normalized[index]?.type === 'reference');
  if (unknown.length) throw new Error(`These evidence references do not exist in the project: ${unknown.slice(0, 8).join(', ')}. Cite existing paths (path, path#Symbol, path:12-40), runtime:, verification:V-### or user:.`);
}

// Records an agent draft (a pending candidate). It enters project memory only when a person
// approves it (approveDrafts).
export async function draftKnowledge(root, workId, input, { supersedes = null } = {}) {
  await openSessionMeta(root, workId);
  const { area, body } = validateBody(input);
  if (supersedes) {
    const fact = await factOrThrow(root, supersedes);
    if (!isActiveFact(fact)) throw new Error(`${supersedes} is ${fact.state}; only an active fact can be updated.`);
    if (fact.area !== area) throw new Error(`${supersedes} is ${fact.area} knowledge; a ${body.kind} draft cannot replace it.`);
  }
  const evidence = bodyEvidence(body);
  if (!evidence.length) throw new Error(`A ${body.kind} draft must cite evidence (steps, entry points, dependencies or body.evidence).`);
  await assertResolvable(root, workId, evidence);
  const uncertain = (body.steps ?? []).some((step) => ['inferred', 'question'].includes(step.basis));
  const proposed = await proposeKnowledge(root, workId, { source: 'implementation-runtime', kind: area, summary: bodySummary(body), evidence, body, confidence: uncertain ? 'inferred' : 'confirmed', ...(supersedes ? { supersedes } : {}) });
  const review = await loadReview(root, workId);
  review.drafts = [...(review.drafts ?? []), { candidateId: proposed.candidate.id, kind: body.kind, name: body.name ?? null, supersedes: supersedes ?? null, at: new Date().toISOString(), ...(provenanceNow() ? { provenance: provenanceNow() } : {}) }];
  await saveReview(root, workId, review);
  return { candidate: proposed.candidate };
}

export async function approveDrafts(root, workId, candidateIds, { note } = {}) {
  const meta = await openSessionMeta(root, workId);
  const cleanNote = redactSecrets(text(note, '--note', { required: false }));
  const results = [];
  for (const candidateId of candidateIds) {
    try {
      const candidate = requireCandidate((await loadWorkKnowledge(root, meta)).ledger, candidateId);
      if (!candidate.body) throw new Error(`${candidateId} is not a structured draft.`);
      if (candidate.status !== 'proposed') throw new Error(`${candidateId} is already ${candidate.status}.`);
      const promoted = await promoteKnowledge(root, workId, candidateId, undefined, { draftApproval: true });
      await recordAction(root, workId, { action: 'approved-draft', candidateId, kind: candidate.body.kind, factId: promoted.candidate.factId ?? null, ...(cleanNote ? { note: cleanNote } : {}), ...(promoted.staged ? { staged: true } : {}) });
      results.push({ candidateId, ok: true, factId: promoted.candidate.factId ?? null, staged: Boolean(promoted.staged) });
    } catch (error) {
      results.push({ candidateId, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return results;
}

export async function rejectDraft(root, workId, candidateId, { reason } = {}) {
  const meta = await openSessionMeta(root, workId);
  const why = redactSecrets(text(reason, '--reason'));
  const candidate = requireCandidate((await loadWorkKnowledge(root, meta)).ledger, candidateId);
  if (!candidate.body) throw new Error(`${candidateId} is not a structured draft.`);
  await rejectKnowledge(root, workId, candidateId, why, undefined, { draftDecision: true });
  await recordAction(root, workId, { action: 'rejected-draft', candidateId, kind: candidate.body.kind, reason: why });
  return { candidateId };
}

// ---------- PF-0237: agent review proposals ----------

async function evidenceRevisions(root, fact, refs = []) {
  const paths = new Set((fact.evidence ?? []).filter((entry) => entry.type === 'repository').map((entry) => entry.path));
  // The proposal's own repository evidence is bound too (PF-0237 review).
  for (const entry of refs.length ? await normalizeEvidenceRefs(root, refs, { verificationRuns: [] }).catch(() => []) : []) if (entry.type === 'repository') paths.add(entry.path);
  const revisions = [];
  for (const file of paths) revisions.push({ path: file, hash: await hashFile(path.join(root, file)).catch(() => null) });
  return revisions;
}

// The agent's assessment of one fact, bound to the evidence it read. It changes nothing.
export async function proposeReview(root, workId, factId, { verdict, reasoning, summary, evidence = [] } = {}) {
  await openSessionMeta(root, workId);
  const fact = await factOrThrow(root, factId);
  if (!isActiveFact(fact)) throw new Error(`${factId} is ${fact.state}; only active knowledge is reviewed.`);
  if (!PROPOSAL_VERDICTS.includes(verdict)) throw new Error(`--verdict must be one of: ${PROPOSAL_VERDICTS.join(', ')}.`);
  const why = redactSecrets(text(reasoning, '--reasoning', { required: true }).slice(0, MAX_REASONING));
  const refs = evidence.map((ref) => text(ref, '--evidence')).filter(Boolean);
  let replacement;
  if (verdict === 'correct') {
    replacement = redactSecrets(text(summary, '--summary (the corrected statement)'));
    if (!refs.length) throw new Error('A correction proposal needs --evidence for the corrected statement.');
  }
  if (verdict === 'dispute' && !refs.length) throw new Error('A dispute proposal needs the conflicting --evidence.');
  if (verdict === 'valid' && fact.state !== 'current') throw new Error(`${factId} is ${fact.state}; propose a correction or retirement instead.`);
  if (refs.length) await assertResolvable(root, workId, refs);
  const review = await loadReview(root, workId);
  review.proposals = review.proposals ?? [];
  for (const entry of review.proposals) if (entry.factId === factId && entry.status === 'pending') entry.status = 'replaced';
  const id = `P-${String(review.proposals.length + 1).padStart(3, '0')}`;
  const proposal = {
    id, factId, verdict, reasoning: why,
    ...(replacement ? { summary: replacement } : {}),
    evidence: refs.map((ref) => redactSecrets(ref)),
    factFingerprint: factFingerprint(fact),
    revisions: await evidenceRevisions(root, fact, refs),
    status: 'pending',
    at: new Date().toISOString(),
    ...(provenanceNow() ? { provenance: provenanceNow() } : {})
  };
  review.proposals.push(proposal);
  if (!review.facts.includes(factId)) review.facts.push(factId);
  await saveReview(root, workId, review);
  return proposal;
}

async function setProposal(root, workId, id, fields) {
  const review = await loadReview(root, workId);
  const entry = (review.proposals ?? []).find((item) => item.id === id);
  Object.assign(entry, fields);
  await saveReview(root, workId, review);
  return entry;
}

// Applies proposals a person approved, one by one; each result is reported and a refused one
// does not stop the others. A proposal is refused when its fact or any evidence file it was
// bound to changed since the agent read it.
export async function applyProposals(root, workId, ids, { note } = {}) {
  await openSessionMeta(root, workId);
  const cleanNote = redactSecrets(text(note, '--note', { required: false }));
  const results = [];
  for (const id of ids) {
    const proposal = ((await loadReview(root, workId)).proposals ?? []).find((entry) => entry.id === id);
    if (!proposal) { results.push({ id, ok: false, error: `${id} is not a proposal of ${workId}.` }); continue; }
    if (proposal.status !== 'pending') { results.push({ id, ok: false, error: `${id} is ${proposal.status}.` }); continue; }
    const fact = await factOrThrow(root, proposal.factId).catch(() => null);
    const decided = { decidedAt: new Date().toISOString(), ...(provenanceNow() ? { decidedBy: provenanceNow() } : {}) };
    if (!fact || factFingerprint(fact) !== proposal.factFingerprint) {
      await setProposal(root, workId, id, { status: 'refused', refusal: `${proposal.factId} changed after the agent reviewed it; ask for a new review.`, ...decided });
      results.push({ id, ok: false, refused: true, error: `${proposal.factId} changed after the agent reviewed it; ask for a new review.` });
      continue;
    }
    const now = await evidenceRevisions(root, fact, proposal.evidence ?? []);
    const moved = proposal.revisions.filter((entry) => now.find((item) => item.path === entry.path)?.hash !== entry.hash).map((entry) => entry.path);
    if (moved.length) {
      await setProposal(root, workId, id, { status: 'refused', refusal: `Evidence changed after the agent read it: ${moved.join(', ')}. Ask for a new review.`, ...decided });
      results.push({ id, ok: false, refused: true, error: `Evidence changed after the agent read it: ${moved.join(', ')}. Ask for a new review.` });
      continue;
    }
    try {
      let result;
      if (proposal.verdict === 'valid') {
        const extraAcks = [];
        for (const entry of fact.evidence ?? []) {
          if (entry.type !== 'repository' || await evidenceStatus(root, entry) !== 'changed') continue;
          const revision = proposal.revisions.find((item) => item.path === entry.path)?.hash ?? null;
          // Folder or hashless evidence cannot be bound to what the agent read: a person reviews it.
          if (!revision) throw new Error(`${entry.path} has no content revision the proposal could be bound to (a folder or an unhashed file). Review it yourself, then confirm.`);
          extraAcks.push({ factId: fact.id, path: entry.path, revision, base: entry.gitCommit ?? null, method: 'agent-proposal', proposal: id, at: decided.decidedAt, ...(provenanceNow() ? { provenance: provenanceNow() } : {}) });
        }
        result = await confirmFact(root, workId, fact.id, { note: cleanNote || `agent proposal ${id}: ${proposal.reasoning}`.slice(0, 1000), extraAcks });
      } else if (proposal.verdict === 'correct') {
        result = await correctFact(root, workId, fact.id, { summary: proposal.summary, evidence: proposal.evidence });
      } else if (proposal.verdict === 'dispute') {
        result = await disputeFact(root, workId, fact.id, { reason: proposal.reasoning.slice(0, 1000), evidence: proposal.evidence });
      } else {
        result = await retireFact(root, workId, fact.id, { reason: proposal.reasoning.slice(0, 1000), evidence: proposal.evidence });
      }
      await setProposal(root, workId, id, { status: 'applied', candidateId: result.candidate.id, ...(result.candidate.factId && result.candidate.factId !== fact.id ? { newFactId: result.candidate.factId } : {}), ...(result.staged ? { staged: true } : {}), ...decided });
      results.push({ id, ok: true, factId: fact.id, verdict: proposal.verdict, candidateId: result.candidate.id, staged: Boolean(result.staged) });
    } catch (error) {
      results.push({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return results;
}

export async function declineProposal(root, workId, id, { reason } = {}) {
  await openSessionMeta(root, workId);
  const why = redactSecrets(text(reason, '--reason'));
  const proposal = ((await loadReview(root, workId)).proposals ?? []).find((entry) => entry.id === id);
  if (!proposal) throw new Error(`${id} is not a proposal of ${workId}.`);
  if (proposal.status !== 'pending') throw new Error(`${id} is ${proposal.status}.`);
  const entry = await setProposal(root, workId, id, { status: 'declined', declineReason: why, decidedAt: new Date().toISOString(), ...(provenanceNow() ? { decidedBy: provenanceNow() } : {}) });
  await recordAction(root, workId, { action: 'declined-proposal', factId: proposal.factId, proposal: id, reason: why });
  return entry;
}
