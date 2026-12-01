// PF-0231: `yallaflow knowledge session|review-evidence|confirm|correct|dispute`. Thin CLI
// layer over src/knowledge/session.js; every change is recorded in the named review session.
import { findProjectRoot } from '../core/workspace.js';
import { readFile } from 'node:fs/promises';
import { acknowledgeEvidence, addFacts, applyProposals, approveDrafts, confirmFact, correctFact, declineProposal, disputeFact, draftKnowledge, finishSession, proposeReview, rejectDraft, retireFact, sessionStatus, startSession } from '../knowledge/session.js';
import { reviewPlan } from '../knowledge/review-plan.js';

async function requireRoot() {
  const root = await findProjectRoot();
  if (!root) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
  return root;
}
const out = (json, value, lines) => (json ? process.stdout.write(`${JSON.stringify(value)}\n`) : lines.forEach((line) => console.log(line)));
const stagedLine = (result) => (result.staged ? ' (staged as this session\'s shared-memory delta; it integrates on the integration branch)' : '');

export async function knowledgeSessionCommand(sub, options = {}) {
  const root = await requireRoot();
  if (sub === 'start') {
    const { meta, created, review } = await startSession(root, { title: options.title, facts: options.facts ?? [], fresh: options.fresh, purpose: options.purpose ?? 'review' });
    return out(options.json, { id: meta.id, created, stage: meta.status, purpose: review.purpose, facts: review.facts }, [
      created ? `Created ${meta.id}: knowledge ${review.purpose === 'intelligence' ? 'intelligence' : 'review'} session (${meta.status}).` : `Using ${review.purpose === 'intelligence' ? 'intelligence' : 'review'} session ${meta.id} (${meta.status}).`,
      review.facts.length ? `Facts: ${review.facts.join(', ')}` : 'No facts named yet.',
      `Pass ${meta.id} explicitly to every review command.`
    ]);
  }
  if (sub === 'add') {
    const review = await addFacts(root, options.workId, options.facts ?? []);
    return out(options.json, { id: options.workId, facts: review.facts }, [`${options.workId} facts: ${review.facts.join(', ')}`]);
  }
  if (sub === 'status') {
    const status = options.workId ? await sessionStatus(root, options.workId) : await sessionStatus(root, null, { purpose: options.purpose ?? 'review' });
    if (!status) return out(options.json, { session: null }, [`No open knowledge ${options.purpose === 'intelligence' ? 'intelligence' : 'review'} session.`]);
    return out(options.json, status, [
      `${status.id} — ${status.title ?? 'Knowledge review'} (${status.stage})`,
      `Facts: ${status.facts.join(', ') || 'none yet'}`,
      `Reviewed files: ${status.acknowledgements.filter((ack) => ack.method !== 'partial').length} · changes recorded: ${status.actions.length}`,
      ...status.actions.map((action) => `  ${action.at} ${action.action} ${action.factId ?? action.candidateId ?? ''}${action.newFactId ? ` → ${action.newFactId}` : ''}`),
      ...(status.proposals.length ? [`Agent proposals: ${status.progress.pending} awaiting you · ${status.progress.applied} applied · ${status.progress.declined} declined · ${status.progress.refused} refused`, ...status.proposals.filter((entry) => entry.status === 'pending').map((entry) => `  ${entry.id} ${entry.factId} ${entry.verdict} — ${entry.reasoning.slice(0, 160)}`)] : []),
      ...(status.drafts.length ? [`Drafts: ${status.progress.draftsPending} awaiting you · ${status.progress.draftsApproved} approved`, ...status.drafts.filter((entry) => entry.status === 'proposed').map((entry) => `  ${entry.id} ${entry.kind} — ${entry.name ?? entry.summary.slice(0, 120)}`)] : [])
    ]);
  }
  if (sub === 'finish') {
    const { run, review } = await finishSession(root, options.workId);
    return out(options.json, { id: options.workId, verification: run.id, actions: review.actions.length }, [`${options.workId}: memory check passed (${run.id}); ${review.actions.length} change(s) recorded. The review session is complete (DONE).`]);
  }
  throw new Error('Usage: yallaflow knowledge session start|add|status|finish');
}

export async function knowledgeReviewCommand(action, workId, factId, options = {}) {
  const root = await requireRoot();
  if (!workId || !factId) throw new Error(`Usage: yallaflow knowledge ${action} <session-id> <CTX-id> ...`);
  if (action === 'review-evidence') {
    const { ack, counts } = await acknowledgeEvidence(root, workId, factId, options.path, { revision: options.revision, full: options.full, attest: options.attest, base: options.base });
    return out(options.json, { ack, counts }, [`${workId}: ${ack.path} reviewed for ${factId} (${ack.method})${counts ? '' : ' — a partial view does not count toward confirmation; view the whole change (--full) or attest (--attest)'}.`]);
  }
  if (action === 'confirm') {
    const result = await confirmFact(root, workId, factId, { note: options.note });
    return out(options.json, { factId, candidate: result.candidate.id, staged: result.staged }, [`${factId} confirmed in ${workId}: reconfirmed with today's evidence${stagedLine(result)}.`]);
  }
  if (action === 'correct') {
    const result = await correctFact(root, workId, factId, { summary: options.summary, evidence: options.evidence ?? [] });
    return out(options.json, { factId, candidate: result.candidate.id, newFactId: result.candidate.factId ?? null, staged: result.staged }, [`${factId} corrected in ${workId}${result.candidate.factId ? `: replaced by ${result.candidate.factId}` : ''}; the old fact stays in history${stagedLine(result)}.`]);
  }
  if (action === 'dispute') {
    const result = await disputeFact(root, workId, factId, { reason: options.reason, evidence: options.evidence ?? [] });
    return out(options.json, { factId, candidate: result.candidate.id, staged: result.staged }, [`${factId} disputed in ${workId}${stagedLine(result)}.`]);
  }
  if (action === 'retire') {
    const result = await retireFact(root, workId, factId, { reason: options.reason, evidence: options.evidence ?? [] });
    return out(options.json, { factId, candidate: result.candidate.id, staged: result.staged }, [`${factId} retired in ${workId}: it is no longer current knowledge and stays in history${stagedLine(result)}.`]);
  }
  throw new Error(`Unknown knowledge action ${action}.`);
}

// PF-0237: drafts, review proposals and review planning.
export async function knowledgeIntelligenceCommand(action, positionals, options = {}) {
  const root = await requireRoot();
  const [workId, ...ids] = positionals;
  if (action === 'review-plan') {
    const plan = await reviewPlan(root, { facts: options.fact ?? [], area: options.area, pathPrefix: options.path, evidencePath: options['evidence-path'], stale: options.stale });
    return out(options.json, plan, [
      `${plan.totals.facts} fact(s) to review cite ${plan.totals.files} changed or missing file(s); ${plan.totals.sharedFiles} are shared, so ${plan.totals.readsSaved} repeated read(s) are avoided.`,
      `Estimated input: about ${plan.totals.estimatedInputTokens.toLocaleString('en-US')} tokens (an estimate, not a measurement).`,
      ...plan.files.map((group) => `  ${group.path} [${group.status}${group.secret ? ', secret file: not read' : ''}${group.changedLines !== null ? `, ${group.changedLines} diff line(s)` : ''}] → ${group.facts.join(', ')}`),
      ...(plan.unchangedFacts.length ? [`No changed evidence (disputed or named): ${plan.unchangedFacts.join(', ')}`] : [])
    ]);
  }
  if (!workId) throw new Error(`Usage: yallaflow knowledge ${action} <session-id> ...`);
  if (action === 'draft') {
    if (!options.file) throw new Error('Usage: yallaflow knowledge draft <session-id> --file <body.json> [--supersedes CTX-####]');
    let body;
    try {
      body = JSON.parse(await readFile(options.file, 'utf8'));
    } catch (error) {
      throw new Error(`${options.file} is not readable JSON: ${error.message}`);
    }
    const { candidate } = await draftKnowledge(root, workId, body, { supersedes: options.supersedes });
    return out(options.json, { id: candidate.id, kind: candidate.body.kind, name: candidate.body.name ?? null, status: candidate.status }, [`${workId}: draft ${candidate.id} recorded (${candidate.body.kind}${candidate.body.name ? `: ${candidate.body.name}` : ''}). It becomes project knowledge only when the developer approves it.`]);
  }
  if (action === 'approve-draft') {
    if (!ids.length) throw new Error('Usage: yallaflow knowledge approve-draft <session-id> <K-###>... [--note TEXT]');
    const results = await approveDrafts(root, workId, ids, { note: options.note });
    if (results.some((entry) => !entry.ok)) process.exitCode = 1;
    return out(options.json, { results }, results.map((entry) => (entry.ok ? `${entry.candidateId} approved${entry.factId ? ` → ${entry.factId}` : ''}${entry.staged ? ' (staged)' : ''}.` : `${entry.candidateId} not approved: ${entry.error}`)));
  }
  if (action === 'reject-draft') {
    if (ids.length !== 1) throw new Error('Usage: yallaflow knowledge reject-draft <session-id> <K-###> --reason TEXT');
    await rejectDraft(root, workId, ids[0], { reason: options.reason });
    return out(options.json, { candidateId: ids[0], rejected: true }, [`${ids[0]} rejected.`]);
  }
  if (action === 'propose-review') {
    if (ids.length !== 1) throw new Error('Usage: yallaflow knowledge propose-review <session-id> <CTX-id> --verdict valid|correct|dispute|retire --reasoning TEXT [--summary TEXT] [--evidence REF]...');
    const proposal = await proposeReview(root, workId, ids[0], { verdict: options.verdict, reasoning: options.reasoning, summary: options.summary, evidence: options.evidence ?? [] });
    return out(options.json, proposal, [`${workId}: proposal ${proposal.id} for ${proposal.factId} (${proposal.verdict}) recorded. Nothing changes until the developer applies it.`]);
  }
  if (action === 'apply-proposal') {
    if (!ids.length) throw new Error('Usage: yallaflow knowledge apply-proposal <session-id> <P-###>... [--note TEXT]');
    const results = await applyProposals(root, workId, ids, { note: options.note });
    if (results.some((entry) => !entry.ok)) process.exitCode = 1;
    return out(options.json, { results }, results.map((entry) => (entry.ok ? `${entry.id} applied: ${entry.factId} ${entry.verdict}${entry.staged ? ' (staged)' : ''}.` : `${entry.id} not applied: ${entry.error}`)));
  }
  if (action === 'decline-proposal') {
    if (ids.length !== 1) throw new Error('Usage: yallaflow knowledge decline-proposal <session-id> <P-###> --reason TEXT');
    const entry = await declineProposal(root, workId, ids[0], { reason: options.reason });
    return out(options.json, entry, [`${entry.id} declined.`]);
  }
  throw new Error(`Unknown knowledge action ${action}.`);
}
