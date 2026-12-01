import { lifecycleLabel, lifecycleOf } from '../core/lifecycle.js';
import path from 'node:path';
import { exists } from '../utils/fs.js';
import { findProjectRoot, getCurrentState, listWork, loadWorkMetaOrThrow, workspacePath } from '../core/workspace.js';
import { latestVerification } from '../core/evidence.js';
import { loadWorkKnowledge } from '../knowledge/store.js';
import { loadContextLedger } from '../context/ledger.js';
import { collectDoctorReport } from './doctor.js';
import { checkProjectCompatibility, describeCompatibility, loadSharedPolicy } from '../shared/config.js';
import { currentBranch, uncommittedPaths } from '../shared/git.js';
import { diffAgainstBase, loadWorkMemory, planSharedIntegration } from '../shared/memory.js';
import { shortFingerprint, ledgerFingerprint } from '../shared/fingerprint.js';

// `yallaflow finish [work-id]` (v0.3.10) — the Agent's completion protocol in one
// read-only answer to "may I tell the developer this is ready to push?".
//
// The default output is for the developer: plain outcome language, no internal IDs.
// --verbose adds the audit detail (work, verification, staged knowledge, memory base).
// Exit code 1 when the work is not ready. YallaFlow never commits or pushes.
export async function finishCommand(requestedWorkId, { verbose = false } = {}) {
  const root = await findProjectRoot();
  if (!root) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
  const state = await getCurrentState(root);
  let workId = requestedWorkId ?? state.activeWork;
  if (!workId) {
    const recent = (await listWork(root)).sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0];
    workId = recent?.id;
  }
  if (!workId) throw new Error('No work item to finish. Provide a work ID: yallaflow finish <work-id>.');
  const meta = await loadWorkMetaOrThrow(root, workId);
  const report = await assessFinish(root, meta);

  for (const line of report.developer) console.log(line);
  if (!report.ready && report.agent.length) {
    console.log('\nFor the agent:');
    for (const step of report.agent) console.log(`  - ${step}`);
  } else if (report.ready && report.followUp?.length) {
    // 1.6.0 (PF-0199): steps outside YallaFlow's own state (the tracker ticket). They never
    // change readiness; finish itself stays read-only and never talks to the tracker.
    console.log('\nFor the agent:');
    for (const step of report.followUp) console.log(`  - ${step}`);
  }
  if (verbose) {
    console.log('\nDetail:');
    for (const line of report.detail) console.log(`  ${line}`);
  }
  if (!report.ready) process.exitCode = 1;
}

// Optional quality delivery (v1.1.0). Reported only when QC or a demo was requested
// for this work item; it never changes readiness — quality approval (strict QC) is a
// separate signal from task completion, and work that never used QC is untouched.
async function qualityLines(root, meta, detail) {
  const lines = [];
  if (!await exists(path.join(workspacePath(root), 'work', meta.id, 'quality'))) return lines;
  const { evaluateQc, loadQcLedger, loadQualitySettings } = await import('../quality/qc.js');
  const qc = await loadQcLedger(root, meta.id);
  if (qc.exists) {
    const view = evaluateQc(qc.ledger, meta, { configPolicy: (await loadQualitySettings(root)).qcPolicy });
    detail.push(`qc: plan ${view.plan?.id ?? '-'}, ${view.runs} run(s), policy ${view.policy ?? '-'}`);
    if (view.policy === 'strict') {
      lines.push(view.approval.granted
        ? 'Quality approval (strict QC): granted — every required scenario passed.'
        : `Quality approval (strict QC): not granted — ${view.approval.reasons.join('; ')}. This is separate from the task being done.`);
    } else if (view.failures.length) {
      lines.push(`AI QC (advisory) found ${view.failures.length} scenario(s) not passing: ${view.failures.map((scenario) => `${scenario.id} ${scenario.latest.status}`).join(', ')}. Reported only — completion is not blocked.`);
    } else if (view.runs) {
      lines.push('AI QC (advisory): every recorded scenario passed.');
    }
  }
  const { currentApproval, loadDemoLedger } = await import('../quality/demo.js');
  const demo = await loadDemoLedger(root, meta.id);
  if (demo.exists) {
    const latest = demo.ledger.runs.at(-1);
    detail.push(`demo: ${demo.ledger.proposals.length} proposal(s), ${demo.ledger.runs.length} run(s)`);
    // Say where the video is only as far as this machine can tell (existence; no hashing).
    const videoHere = latest?.video ? await exists(path.join(workspacePath(root), 'work', meta.id, 'quality', latest.video.path)) : false;
    if (latest) lines.push(`Smart Demo ${latest.id}: ${latest.scenarios.filter((result) => result.status === 'shown').length} scenario(s) shown${latest.video ? (videoHere ? ', with a video on this machine' : ', with a recorded video that is not on this machine') : ''}. A demo is not test evidence.`);
    else if (!currentApproval(demo.ledger)) lines.push('Smart Demo: the proposed scope is awaiting your approval; nothing has been recorded.');
  }
  lines.push(await exists(path.join(workspacePath(root), 'work', meta.id, 'quality', 'report.md'))
    ? `Quality report (generated locally; ignored by Git by default): .yallaflow/work/${meta.id}/quality/report.md (and report.html).`
    : 'QC/demo records are in this work item\'s qc.json/demo.json; there is no local quality report on this machine (reports are generated locally and not committed).');
  return lines;
}

export async function assessFinish(root, meta) {
  const developer = [];
  const agent = [];
  const detail = [`work: ${meta.id} (${meta.type ?? 'pending'} / ${meta.scope ?? '-'}) at ${meta.status ?? 'PENDING'}`];
  let ready = true;
  const block = (developerLine, agentStep) => {
    ready = false;
    if (developerLine && !developer.includes(developerLine)) developer.push(developerLine);
    if (agentStep) agent.push(agentStep);
  };

  const compat = await checkProjectCompatibility(root);
  if (!compat.compatible) {
    block(`This project needs a newer YallaFlow (${describeCompatibility(compat)}). Please install a compatible version, then ask me to continue.`, null);
    return { ready, developer, agent, detail };
  }

  if (lifecycleOf(meta) !== 'open') {
    block(`${meta.id} is ${lifecycleLabel(meta)}; it is not finished and is not being worked on.`, lifecycleOf(meta) === 'on_hold' ? `only if the developer asks: yallaflow work resume ${meta.id}` : `only if the developer asks: yallaflow reopen ${meta.id} --reason "..."`);
  } else if (meta.routingStatus === 'pending' || meta.status !== 'DONE') {
    block('Not finished yet — the task is still in progress.', `yallaflow guide ${meta.id} (current stage: ${meta.status ?? 'awaiting routing'})`);
  } else {
    const verification = await latestVerification(root, meta.id);
    if (verification) detail.push(`verification: ${verification.id ?? 'recorded'} ${verification.success ? 'passed' : 'failed'} at ${verification.verifiedAt}`);
  }

  const doctor = await collectDoctorReport(root);
  const failures = doctor.checks.filter(([, ok]) => !ok).map(([name]) => name);
  if (failures.length) block('Project state has an integrity problem I need to fix first.', `yallaflow doctor (${failures.length} failing check(s), e.g. ${failures[0]})`);

  const policy = await loadSharedPolicy(root);
  let knowledgeLine = 'The project knowledge is up to date.';
  if (policy.enabled) {
    const { ledger } = await loadContextLedger(root);
    const { record } = await loadWorkMemory(root, meta.id);
    if (record) {
      const diff = diffAgainstBase(record.contextBase, ledger);
      detail.push(`memory base: ${shortFingerprint(record.contextBase.ledgerFingerprint)} → current ${shortFingerprint(ledgerFingerprint(ledger))}${diff.unchanged ? ' (unchanged)' : ` (${diff.changed.length} changed, ${diff.added.length} added since this work began)`}`);
    }
    const { plan } = await planSharedIntegration(root);
    const mine = plan.items.filter((item) => item.workId === meta.id);
    const blocked = mine.filter((item) => item.action === 'blocked');
    for (const item of mine) detail.push(`staged ${item.candidateId}: ${item.action}${item.blockers.length ? ` — ${item.blockers.map((entry) => entry.message).join('; ')}` : ''}`);
    if (blocked.length) {
      block('Shared project knowledge changed while this task was in progress. I need to revalidate it against the current project memory before this is ready to push.',
        `revalidate ${blocked.map((item) => item.candidateId).join(', ')} of ${meta.id}: yallaflow knowledge reject ${meta.id} --candidate <K-###> --reason "...", then propose against the current fact (yallaflow context show <CTX-id>) and promote again`);
    } else if (mine.length) {
      if (currentBranch(root) === policy.integrationBranch) {
        block(null, 'yallaflow shared integrate (this checkout is the integration branch)');
        if (!developer.length) developer.push('Almost done — the new project knowledge still has to be added to the shared project memory.');
      } else {
        knowledgeLine = 'New project knowledge from this task will join the shared project memory after it is merged.';
      }
    }
    const knowledge = await loadWorkKnowledge(root, meta);
    const integrated = knowledge.ledger.candidates.filter((candidate) => candidate.status === 'promoted' && candidate.factId).length;
    if (integrated) detail.push(`integrated knowledge: ${integrated} candidate(s)`);
  }

  if (ready) {
    developer.push(`${meta.readOnly ? 'Completed and verified' : 'Implemented and verified'}. ${knowledgeLine}`);
    // An unreadable quality ledger (hand edit, merge conflict) never breaks finish.
    developer.push(...await qualityLines(root, meta, detail).catch(() => ['Optional QC/demo records for this work could not be read (run yallaflow doctor). Completion is not affected.']));
    const dirty = uncommittedPaths(root);
    if (dirty?.length) developer.push(`${dirty.length} changed file(s) are not committed yet — commit them, then push.`);
    developer.push('Ready to push.');
  }
  const followUp = ready ? await trackerFollowUp(root, meta, developer, detail).catch(() => []) : [];
  return { ready, developer, agent, detail, followUp };
}

// A DONE item pulled from a tracker with write-back on whose ticket has not been told yet.
// Read-only: reads tracker.json and config.yaml, never the network.
async function trackerFollowUp(root, meta, developer, detail) {
  const { loadTrackerLink } = await import('../tracker/ledger.js');
  const link = await loadTrackerLink(root, meta.id);
  if (!link) return [];
  detail.push(`tracker: ticket #${link.ticket.id} at ${link.tracker.origin}${link.claim ? ` (picked up as ${link.claim.ref})` : ' (not held)'}, last sync ${link.lastSync?.at ?? 'never'}`);
  const { connectionForLink, resolveConnections } = await import('../tracker/connections.js');
  const settings = connectionForLink(await resolveConnections(root).catch(() => []), link)?.settings ?? null;
  if (!settings?.writeBack || !link.claim || settings.origin !== link.tracker.origin) return [];
  if (link.lastSync?.stage === 'DONE' && link.lastSync?.lifecycle === 'open') return [];
  developer.push(`The tracker ticket #${link.ticket.id} has not been updated with this result yet.`);
  return [`yallaflow tracker sync ${meta.id} (comments the outcome on ticket #${link.ticket.id} and moves it to ${settings.doneState.replace('_', ' ')})`];
}
