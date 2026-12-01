// PF-0233: Project knowledge actions from the console. A thin layer over the Core commands of
// PF-0231/PF-0232 (knowledge session, review-evidence, confirm, correct, dispute, retire): the
// Core enforces every rule (the confirmation guard, legal transitions, Shared staging); this
// module validates the request shape, starts or reuses the one open review session (using the
// ID the Core prints), and passes the console provenance (identity not verified) to the child
// process only. Nothing here reads file content or stores anything itself.
import os from 'node:os';
import { DECISION_PROVENANCE_ENV } from '../reviews/store.js';
import { isWorkId } from '../core/ids.js';
import { claimedGitName } from './actions.js';
import { HttpError } from './create.js';

export const KNOWLEDGE_ACTIONS = Object.freeze(['review', 'confirm', 'correct', 'dispute', 'retire', 'finish', 'approve-draft', 'reject-draft', 'apply-proposal', 'decline-proposal']);
// PF-0238: decisions on agent drafts and proposals name the session and the items explicitly.
const DECISIONS = new Set(['approve-draft', 'reject-draft', 'apply-proposal', 'decline-proposal']);
const CANDIDATE_ID = /^K-\d{3,}$/;
const PROPOSAL_ID = /^P-\d{3,}$/;
const MAX_BATCH = 100;
const FACT_ID = /^CTX-\d{4,}$/;
const REVISION = /^sha256:[0-9a-f]{64}$/;
const MAX_TEXT = 1000;
const MAX_EVIDENCE = 10;

const cliText = (result) => (result.stderr || result.stdout || '').trim().split('\n').filter((line) => line.trim()).slice(0, 12).join('\n') || `yallaflow exited with ${result.status}`;

function text(value, label, { required = true } = {}) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (!clean && required) throw new HttpError(400, 'BAD_REQUEST', `${label} is required.`);
  if (clean.length > MAX_TEXT) throw new HttpError(400, 'BAD_REQUEST', `${label} is limited to ${MAX_TEXT} characters.`);
  if (clean.includes('\0')) throw new HttpError(400, 'BAD_REQUEST', `${label} is not valid text.`);
  return clean;
}

function evidenceList(value) {
  const list = Array.isArray(value) ? value : [];
  if (list.length > MAX_EVIDENCE) throw new HttpError(400, 'BAD_REQUEST', `At most ${MAX_EVIDENCE} evidence references.`);
  return list.map((entry) => text(entry, 'An evidence reference')).filter(Boolean);
}

// The open review session, or null (read-only).
export async function readKnowledgeSession(root, runner, purpose = 'review') {
  try {
    const status = await runner.readFresh(root, ['knowledge', 'session', 'status', '--json', ...(purpose === 'intelligence' ? ['--purpose', 'intelligence'] : [])]);
    return { session: status?.session === null ? null : status };
  } catch (error) {
    return { session: null, error: { code: error.code ?? 'SESSION_UNAVAILABLE', message: error.message } };
  }
}

// → the Core arguments for one action, after the session ID is known.
function actionArgs(action, session, body) {
  const fact = body.fact;
  if (action === 'finish') return ['knowledge', 'session', 'finish', session, '--json'];
  if (DECISIONS.has(action)) {
    const pattern = action.endsWith('draft') ? CANDIDATE_ID : PROPOSAL_ID;
    const ids = Array.isArray(body.ids) ? body.ids.map(String) : [];
    if (!ids.length || ids.length > MAX_BATCH || ids.some((id) => !pattern.test(id))) throw new HttpError(400, 'BAD_REQUEST', `Name the ${action.endsWith('draft') ? 'drafts (K-###)' : 'proposals (P-###)'} to decide, at most ${MAX_BATCH}.`);
    if (action.startsWith('reject') || action.startsWith('decline')) {
      if (ids.length !== 1) throw new HttpError(400, 'BAD_REQUEST', 'Decide one item at a time with a reason.');
      return ['knowledge', action, session, ids[0], `--reason=${text(body.reason, 'The reason')}`, '--json'];
    }
    const note = text(body.note, 'The note', { required: false });
    return ['knowledge', action, session, ...ids, ...(note ? [`--note=${note}`] : []), ...(body.acceptMinimumVersion === true ? ['--accept-minimum-version', '1.6.0'] : []), '--json'];
  }
  if (!FACT_ID.test(String(fact ?? ''))) throw new HttpError(400, 'BAD_REQUEST', 'Name the fact by its ID (CTX-####).');
  if (action === 'review') {
    const file = text(body.path, 'The evidence file');
    if (!REVISION.test(String(body.revision ?? ''))) throw new HttpError(400, 'BAD_REQUEST', 'Send the revision the change was viewed at (revision.currentHash).');
    if (!['full', 'attest'].includes(body.method)) throw new HttpError(400, 'BAD_REQUEST', 'method must be full (every page was viewed) or attest (reviewed another way).');
    return ['knowledge', 'review-evidence', session, fact, file, '--revision', body.revision, `--${body.method}`, '--json'];
  }
  if (action === 'confirm') {
    const note = text(body.note, 'The note', { required: false });
    return ['knowledge', 'confirm', session, fact, ...(note ? [`--note=${note}`] : []), '--json'];
  }
  if (action === 'correct') {
    const evidence = evidenceList(body.evidence);
    if (!evidence.length) throw new HttpError(400, 'BAD_REQUEST', 'A correction needs at least one evidence reference.');
    return ['knowledge', 'correct', session, fact, `--summary=${text(body.summary, 'The corrected statement')}`, ...evidence.map((ref) => `--evidence=${ref}`), '--json'];
  }
  if (action === 'dispute') {
    const evidence = evidenceList(body.evidence);
    if (!evidence.length) throw new HttpError(400, 'BAD_REQUEST', 'A dispute needs the conflicting evidence.');
    return ['knowledge', 'dispute', session, fact, `--reason=${text(body.reason, 'The reason')}`, ...evidence.map((ref) => `--evidence=${ref}`), '--json'];
  }
  if (action === 'retire') {
    const evidence = evidenceList(body.evidence);
    return ['knowledge', 'retire', session, fact, `--reason=${text(body.reason, 'The reason')}`, ...evidence.map((ref) => `--evidence=${ref}`), '--json'];
  }
  throw new HttpError(404, 'NOT_FOUND', 'Unknown knowledge action.');
}

const parse = (stdout) => {
  try {
    return JSON.parse(String(stdout).trim().split('\n').at(-1));
  } catch {
    return null;
  }
};

export async function runKnowledgeAction(root, action, input, runner) {
  if (!KNOWLEDGE_ACTIONS.includes(action)) throw new HttpError(404, 'NOT_FOUND', 'Unknown knowledge action.');
  const body = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  if (body.session !== undefined && body.session !== null && !isWorkId(String(body.session))) throw new HttpError(400, 'BAD_REQUEST', 'Invalid review session.');
  if ((action === 'finish' || DECISIONS.has(action)) && !body.session) throw new HttpError(400, 'BAD_REQUEST', 'Name the session.');
  const provenance = JSON.stringify({ via: 'console', host: os.hostname(), claimedGitName: claimedGitName(root) });
  const env = { [DECISION_PROVENANCE_ENV]: provenance };
  actionArgs(action, 'PF-0000', body); // validates the request before any session is started
  return runner.exclusive(root, async (exec) => {
    let session = body.session ?? null;
    let started = false;
    if (!session) {
      // Starts the open session or reuses it; the ID is the one the Core prints.
      const facts = FACT_ID.test(String(body.fact ?? '')) ? ['--fact', body.fact] : [];
      const start = await exec(['knowledge', 'session', 'start', '--json', ...facts], { env });
      if (start.status !== 0) throw new HttpError(409, 'REFUSED', cliText(start));
      const doc = parse(start.stdout);
      if (!doc || !isWorkId(String(doc.id))) throw new HttpError(500, 'SESSION_UNKNOWN', 'The review session could not be identified; nothing else was recorded.');
      session = doc.id;
      started = doc.created === true;
    }
    const args = actionArgs(action, session, body);
    if (body.acceptMinimumVersion === true && !args.includes('--accept-minimum-version') && ['confirm', 'correct', 'dispute', 'retire'].includes(action)) args.splice(args.length - 1, 0, '--accept-minimum-version', '1.6.0');
    const result = await exec(args, { env });
    // Batch decisions report each item; a partial failure is not a refusal of the whole batch.
    if (result.status !== 0 && DECISIONS.has(action) && !action.startsWith('reject') && !action.startsWith('decline')) {
      const doc = parse(result.stdout);
      if (doc?.results) return { ok: doc.results.every((entry) => entry.ok), action, session, started, partial: true, recorded: 'console, identity not verified', result: doc, ...(doc.results.some((entry) => /--accept-minimum-version/.test(entry.error ?? '')) ? { code: 'CONFIRM_MINIMUM_VERSION' } : {}) };
    }
    if (result.status !== 0) {
      const message = cliText(result);
      if (/--accept-minimum-version 1\.6\.0/.test(message)) throw new HttpError(409, 'CONFIRM_MINIMUM_VERSION', message);
      throw new HttpError(409, 'REFUSED', message);
    }
    return { ok: true, action, session, started, recorded: 'console, identity not verified', result: parse(result.stdout) ?? { output: result.stdout.trim().split('\n').filter(Boolean) } };
  });
}

// PF-0238: the Project Intelligence document (yallaflow intelligence --json), cached briefly per
// project; `fresh` recomputes it (the page's Refresh). Nothing runs an agent.
const intelligenceCache = new Map();
const INTELLIGENCE_TTL_MS = 30_000;
export async function readIntelligence(root, runner, { fresh = false } = {}) {
  const hit = intelligenceCache.get(root);
  if (!fresh && hit && Date.now() - hit.at < INTELLIGENCE_TTL_MS) return { ...(await hit.value), cached: true };
  const value = runner.readFresh(root, ['intelligence', '--json']);
  intelligenceCache.set(root, { at: Date.now(), value });
  value.catch(() => intelligenceCache.delete(root));
  return value;
}
export function dropIntelligence(root) {
  intelligenceCache.delete(root);
}

// PF-0238: the review plan for a selection (read-only).
const AREA = /^[a-z][a-z-]{1,30}$/;
const PATH = /^[A-Za-z0-9_./@-][A-Za-z0-9_./@ -]{0,299}$/;
export async function readReviewPlan(root, runner, params) {
  const args = ['knowledge', 'review-plan', '--json'];
  const facts = params.getAll('fact').filter((id) => FACT_ID.test(id)).slice(0, 500);
  for (const id of facts) args.push('--fact', id);
  if (params.get('stale') === '1' || !facts.length) args.push('--stale');
  const area = params.get('area');
  if (area && AREA.test(area)) args.push('--area', area);
  const prefix = params.get('path');
  if (prefix && PATH.test(prefix) && !prefix.split('/').includes('..')) args.push('--path', prefix);
  const evidence = params.get('evidencePath');
  if (evidence && PATH.test(evidence) && !evidence.split('/').includes('..')) args.push('--evidence-path', evidence);
  try {
    return await runner.readFresh(root, args);
  } catch (error) {
    throw new HttpError(409, 'PLAN_UNAVAILABLE', error.message);
  }
}
