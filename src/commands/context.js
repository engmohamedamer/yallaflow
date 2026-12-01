import { findProjectRoot } from '../core/workspace.js';
import { gitChangedPaths, gitHead } from '../core/git.js';
import { factOrigins, findFact, lineageOf, loadContextLedger, validateContextLedger } from '../context/ledger.js';
import { factFreshness, factsAffectedByPaths } from '../context/freshness.js';
import { writeContextProjection } from '../context/projection.js';
import { adoptLegacyContext, adoptionRefusal } from '../context/adopt.js';
import { findActiveReconciliation, pendingLegacyCandidates } from '../reconciliation/store.js';
import { describeWorkingTree, formatEvidence } from '../context/evidence.js';
import { EvidenceError, evidenceDiff, factDetail } from '../context/evidence-view.js';
import { describe, summarizeProjectContext } from '../context/summary.js';
import { CONTEXT_AREAS, FRESHNESS_LABELS, isActiveFact } from '../context/constants.js';
import { renderBody } from '../knowledge/structured.js';

async function requireRoot() {
  const root = await findProjectRoot();
  if (!root) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
  return root;
}

// Read-only. Never scans the repository beyond hashing the files facts cite.
export async function contextStatusCommand() {
  const root = await requireRoot();
  const summary = await summarizeProjectContext(root);
  console.log('Project Context');
  if (!summary.exists) {
    console.log('\nNo canonical project-context ledger yet (.yallaflow/context/index.yaml).');
    console.log('It is created by the first approved baseline, promoted knowledge candidate, or applied reconciliation.');
    await printLegacyStatus(root, true);
    return;
  }
  for (const entry of summary.areas) {
    console.log(`\n${entry.label}`);
    console.log(`  ${entry.current} current`);
    if (entry.mayBeStale) console.log(`  ${entry.mayBeStale} may be stale`);
    if (entry.staleEvidence) console.log(`  ${entry.staleEvidence} stale evidence`);
    if (entry.disputed) console.log(`  ${entry.disputed} disputed`);
    if (entry.unresolved) console.log(`  ${entry.unresolved} unresolved`);
    if (entry.superseded) console.log(`  ${entry.superseded} superseded (historical)`);
    if (entry.retired) console.log(`  ${entry.retired} retired (historical)`);
  }
  const { totals } = summary;
  console.log(`\nTotals: ${totals.current} current · ${totals.disputed} disputed · ${totals.superseded} superseded (historical)${totals.retired ? ` · ${totals.retired} retired (historical)` : ''}`);
  console.log(`Freshness: ${totals.fresh} fresh · ${totals.mayBeStale} may be stale · ${totals.staleEvidence} stale evidence · ${totals.unknown} unknown (no verification point)`);
  // Contextual (v0.3.9): only where there is no Git commit to compare against, which is
  // exactly when freshness behaves differently from the Git-backed case.
  if (!gitHead(root)) {
    console.log('This workspace is not Git-backed (no Git commit to compare evidence against):');
    console.log('  - repository file evidence is still checked by SHA-256 content hash: a changed file becomes MAY_BE_STALE, a missing file STALE_EVIDENCE;');
    console.log('  - directory evidence has no content hash, so without Git it is UNKNOWN (no verification point) — UNKNOWN does not mean stale.');
  }
  if (summary.revalidate.length) {
    console.log(`\nNext: ${summary.revalidate.length} fact(s) should be revalidated before relying on them for affected work.`);
    for (const fact of summary.revalidate) console.log(`  ${describe(fact, summary.freshness.get(fact.id))}`);
    console.log('Revalidate with targeted rediscovery, then `yallaflow knowledge propose --reconfirms|--supersedes|--disputes CTX-####`.');
  } else {
    console.log('\nNo facts currently need revalidation.');
  }
  await printLegacyStatus(root, false);
}

// Legacy v0.3.5 knowledge is counted from the structured work records (not Markdown),
// minus whatever is already governed or deliberately settled by reconciliation.
async function printLegacyStatus(root, noLedger) {
  const pending = await pendingLegacyCandidates(root);
  const active = await findActiveReconciliation(root);
  if (active) {
    console.log(`\nLegacy context reconciliation in progress: ${active.meta.id} (${pending.length} legacy item(s) not yet reconciled).`);
    console.log(`Next: yallaflow context reconcile status ${active.meta.id}`);
  } else if (pending.length) {
    console.log(`\n${pending.length} v0.3.5 context section(s) are not yet governed by the ledger.`);
    console.log(`Next: yallaflow context reconcile start${noLedger ? ' (inspect first with `yallaflow context adopt --dry-run`)' : ''}`);
  }
}

export const CONTEXT_LIST_SCHEMA = 'yallaflow.context-list/1';

// PF-0223: one fact as the console's fact browser reads it — the stored record's readable
// parts plus its live freshness and the needs-care flags (the same rule as brief NEEDS CARE).
async function factView(root, fact) {
  const freshness = await factFreshness(root, fact);
  const flags = [];
  if (isActiveFact(fact)) {
    if (fact.confidence === 'unresolved') flags.push('unresolved');
    if (fact.state === 'disputed') flags.push('disputed');
    if (freshness.status === 'stale-evidence') flags.push('stale-evidence');
    if (freshness.status === 'may-be-stale') flags.push('may-be-stale');
  }
  return {
    id: fact.id,
    area: fact.area,
    state: fact.state,
    confidence: fact.confidence ?? null,
    provenance: fact.provenance ?? null,
    summary: String(fact.summary ?? ''),
    freshness: freshness.status,
    changed: freshness.changed,
    missing: freshness.missing,
    flags,
    evidence: (fact.evidence ?? []).map((entry) => ({ type: entry.type ?? null, path: entry.path ?? null, text: formatEvidence(entry) })),
    origins: factOrigins(fact).map((origin) => ({ workId: origin.workId ?? null, candidateId: origin.candidateId ?? null, baselineFactId: origin.baselineFactId ?? null })),
    verifiedAt: fact.verifiedAt ?? null,
    verifiedAtCommit: fact.verifiedAtCommit ?? null,
    supersedes: fact.supersedes ?? [],
    supersededBy: fact.supersededBy ?? null,
    retired: fact.retired ?? null,
    createdAt: fact.createdAt ?? null,
    updatedAt: fact.updatedAt ?? null
  };
}

export async function contextListCommand({ area, all, json = false } = {}) {
  const root = await requireRoot();
  if (area && !CONTEXT_AREAS.includes(area)) throw new Error(`--area must be one of: ${CONTEXT_AREAS.join(', ')}.`);
  const { ledger } = await loadContextLedger(root);
  const facts = ledger.facts.filter((fact) => (!area || fact.area === area) && (all || isActiveFact(fact)));
  if (json) {
    const views = [];
    for (const fact of facts) views.push(await factView(root, fact));
    process.stdout.write(`${JSON.stringify({ schema: CONTEXT_LIST_SCHEMA, generatedAt: new Date().toISOString(), areas: CONTEXT_AREAS, facts: views })}\n`);
    return;
  }
  if (!facts.length) {
    console.log(all ? 'No project context facts.' : 'No current project context facts.');
    return;
  }
  for (const fact of facts) {
    const freshness = await factFreshness(root, fact);
    console.log(`${fact.id} [${fact.area}] ${fact.state}/${fact.confidence} ${FRESHNESS_LABELS[freshness.status]} — ${fact.summary}`);
  }
}

export async function contextShowCommand(factId, { json = false } = {}) {
  const root = await requireRoot();
  const { ledger } = await loadContextLedger(root);
  const fact = findFact(ledger, factId);
  if (!fact) throw new Error(`Project context fact ${factId} was not found.`);
  if (json) return process.stdout.write(`${JSON.stringify(await factDetail(root, ledger, fact))}\n`);
  const freshness = await factFreshness(root, fact);
  console.log(`${fact.id} — ${fact.summary}`);
  console.log(`Area: ${fact.area}`);
  console.log(`State: ${fact.state}${fact.state === 'disputed' ? ' (not settled truth)' : ''}`);
  console.log(`Confidence: ${fact.confidence}`);
  console.log(`Provenance: ${fact.provenance}`);
  const [origin, ...others] = factOrigins(fact);
  console.log(`Introduced by: ${describeOrigin(origin)}`);
  if (others.length) {
    console.log('Also established by:');
    for (const extra of others) console.log(`  - ${describeOrigin(extra)}`);
  }
  console.log(`Verified: ${fact.verifiedAt}${fact.verifiedAtCommit ? ` at commit ${fact.verifiedAtCommit}` : ' (no Git verification point)'}`);
  console.log(`Freshness: ${FRESHNESS_LABELS[freshness.status]}`);
  if (freshness.changed.length) console.log(`  changed since verification: ${freshness.changed.join(', ')}`);
  if (freshness.missing.length) console.log(`  missing: ${freshness.missing.join(', ')}`);
  console.log('Evidence:');
  for (const entry of fact.evidence) console.log(`  - ${formatEvidence(entry)}${describeWorkingTree(entry)}`);
  if (fact.note) console.log(`Note: ${fact.note}`);
  if (fact.body) {
    console.log(`${fact.body.kind === 'business-flow' ? 'Business flow' : fact.body.kind === 'module' ? 'Module' : 'Product'}${fact.body.name ? `: ${fact.body.name}` : ''}`);
    for (const line of renderBody(fact.body)) console.log(line.replace(/\*\*/g, ''));
  }
  if (fact.supersedes?.length) console.log(`Supersedes: ${fact.supersedes.join(', ')}`);
  if (fact.supersededBy) console.log(`Superseded by: ${fact.supersededBy}`);
  if (fact.retired) console.log(`Retired: ${fact.retired.reason} (${fact.retired.workId ?? 'unknown work'}${fact.retired.candidateId ? ` ${fact.retired.candidateId}` : ''} at ${fact.retired.at}). It is history, not current knowledge.`);
  if (fact.dispute) {
    const raisedBy = fact.dispute.raisedBy ?? {};
    console.log(`Dispute: ${fact.dispute.summary} (raised by ${raisedBy.workId ?? 'unknown'}${raisedBy.candidateId ? ` ${raisedBy.candidateId}` : ''} at ${fact.dispute.raisedAt})`);
    for (const entry of fact.dispute.evidence) console.log(`  - ${formatEvidence(entry)}`);
  }
  if (freshness.status === 'may-be-stale' || freshness.status === 'stale-evidence') {
    console.log('\nMAY_BE_STALE does not mean false: supporting evidence changed after verification. Revalidate before relying on it.');
  }
}

// PF-0230: one evidence file's change since the fact's recorded revision, a page at a time.
// Read-only; content goes to the developer's own terminal or console and nowhere else.
export async function contextDiffCommand(factId, evidencePath, { offset, limit, reveal = false, json = false } = {}) {
  const root = await requireRoot();
  const { ledger } = await loadContextLedger(root);
  const fact = findFact(ledger, factId);
  if (!fact) throw new Error(`Project context fact ${factId} was not found.`);
  let result;
  try {
    result = await evidenceDiff(root, fact, evidencePath, { offset, limit, reveal });
  } catch (error) {
    if (!json || !(error instanceof EvidenceError)) throw error;
    process.stdout.write(`${JSON.stringify({ error: { code: error.code, message: error.message } })}\n`);
    process.exitCode = 1;
    return;
  }
  if (json) return process.stdout.write(`${JSON.stringify(result)}\n`);
  if (result.note) console.log(result.note);
  for (const line of result.lines) console.log(line);
  if (result.truncated) console.log(`… ${result.remaining} more line(s): add --offset ${result.offset + result.lines.length}`);
  if (result.masked) console.log(`${result.masked} line(s) had secret-looking values masked; --reveal shows them.`);
}

function describeOrigin(origin) {
  const id = origin.candidateId ? ` (${origin.candidateId})` : origin.baselineFactId ? ` (baseline ${origin.baselineFactId})` : '';
  const via = origin.reconciliation ? `, reconciled in ${origin.reconciliation.workId} ${origin.reconciliation.candidate}` : '';
  return `${origin.workId}${id}${origin.adopted ? ` — adopted from v0.3.5 context${via}` : ''}`;
}

export async function contextHistoryCommand(factId) {
  const root = await requireRoot();
  const { ledger } = await loadContextLedger(root);
  const fact = findFact(ledger, factId);
  if (!fact) throw new Error(`Project context fact ${factId} was not found.`);
  const lineage = lineageOf(ledger, factId);
  console.log(`Lineage (oldest → newest): ${lineage.map((entry) => `${entry.id} [${entry.state}]`).join(' → ')}`);
  for (const entry of lineage) {
    console.log(`\n${entry.id} [${entry.state}] ${entry.summary}`);
    for (const event of entry.history) {
      const who = [event.workId, event.candidateId, event.baselineFactId, event.reconciliation && `via ${event.reconciliation.workId} ${event.reconciliation.candidate}`].filter(Boolean).join(' ');
      const detail = event.supersedes ? ` supersedes ${event.supersedes}` : event.supersededBy ? ` by ${event.supersededBy}` : event.resolution ? ` (${event.resolution})` : event.reason ? `: ${event.reason}` : event.summary ? `: ${event.summary}` : '';
      console.log(`  ${event.at} ${event.action}${detail}${who ? ` — ${who}` : ''}`);
    }
  }
}

// Mechanical change-impact: which non-superseded facts cite a changed path. No
// semantic judgment, no mutation.
// PF-0237: the active knowledge (business flows and modules included) whose evidence touches the
// given paths or anything beneath them — what an agent reads before changing those files.
export async function contextRelatedCommand(paths = [], { json = false } = {}) {
  const root = await requireRoot();
  if (!paths.length) throw new Error('Usage: yallaflow context related <path> [<path>...] [--json]');
  const { ledger } = await loadContextLedger(root);
  const wanted = paths.map((value) => value.replace(/^\.\//, '').replace(/\/+$/, ''));
  const touches = (ref) => wanted.some((value) => ref === value || ref.startsWith(`${value}/`) || value.startsWith(`${ref}/`));
  const related = [];
  for (const fact of ledger.facts.filter(isActiveFact)) {
    const refs = [...new Set((fact.evidence ?? []).filter((entry) => entry.type === 'repository').map((entry) => entry.path))];
    const modulePaths = fact.body?.kind === 'module' ? fact.body.paths ?? [] : [];
    const matched = [...refs, ...modulePaths].filter(touches);
    if (!matched.length) continue;
    related.push({ id: fact.id, area: fact.area, kind: fact.body?.kind ?? null, name: fact.body?.name ?? null, summary: fact.summary, freshness: (await factFreshness(root, fact)).status, via: [...new Set(matched)] });
  }
  const order = { 'business-flow': 0, module: 1 };
  related.sort((a, b) => (order[a.area] ?? 2) - (order[b.area] ?? 2) || a.id.localeCompare(b.id));
  if (json) return process.stdout.write(`${JSON.stringify({ schema: 'yallaflow.context-related/1', paths: wanted, facts: related })}\n`);
  if (!related.length) return console.log('No active project knowledge cites these paths.');
  for (const entry of related) console.log(`${entry.id} [${entry.area}] ${FRESHNESS_LABELS[entry.freshness]} — ${entry.name ?? entry.summary.slice(0, 160)} (via ${entry.via.slice(0, 4).join(', ')})`);
  console.log('\nRead the business flows and modules above (yallaflow context show <CTX-id>) before changing them.');
}

export async function contextAffectedCommand({ since, paths = [] } = {}) {
  const root = await requireRoot();
  const changed = new Set(paths);
  if (since || !paths.length) {
    const fromGit = gitChangedPaths(root, since ?? 'HEAD');
    if (fromGit === null) {
      if (!paths.length) throw new Error(`Could not read changed paths from Git${since ? ` since ${since}` : ''}. Pass paths explicitly: yallaflow context affected <path> [...]`);
    } else {
      for (const entry of fromGit) changed.add(entry);
    }
  }
  const changedPaths = [...changed].sort();
  console.log(`Changed paths${since ? ` since ${since}` : ''}: ${changedPaths.length ? '' : 'none'}`);
  for (const entry of changedPaths) console.log(`  ${entry}`);
  const { ledger } = await loadContextLedger(root);
  const affected = factsAffectedByPaths(ledger, changedPaths);
  console.log(`\nAffected knowledge: ${affected.length ? '' : 'none'}`);
  for (const { fact, paths: matched } of affected) {
    const freshness = await factFreshness(root, fact);
    console.log(`  ${fact.id} [${fact.area}] ${FRESHNESS_LABELS[freshness.status]} — ${fact.summary} (via ${matched.join(', ')})`);
  }
  if (affected.length) console.log('\nRevalidate these before relying on them; YallaFlow does not decide whether they are still true.');
}

export async function contextAdoptCommand({ dryRun } = {}) {
  const root = await requireRoot();
  const result = await adoptLegacyContext(root, { dryRun });
  if (!result.items.length) {
    console.log(`Nothing to adopt${result.alreadyAdopted ? ` (${result.alreadyAdopted} legacy item(s) already adopted)` : ''}.`);
    return;
  }
  if (dryRun) {
    console.log(`Would adopt ${result.items.length} legacy fact(s) into .yallaflow/context/index.yaml:`);
    for (const item of result.items) console.log(`  ${item.origin.workId} ${item.origin.baselineFactId ?? item.origin.candidateId} [${item.area}] ${item.summary}`);
    console.log('\nWork records (baseline.yaml, knowledge.yaml) are never modified.');
    const refusal = await adoptionRefusal(root, result);
    console.log(refusal
      ? `Direct adoption is not available: ${refusal}`
      : 'This adoption is provably duplicate-free (one legacy item, no current facts); run without --dry-run to adopt, or reconcile it with `yallaflow context reconcile start`.');
    return;
  }
  console.log(`Adopted ${result.facts.length} legacy fact(s): ${result.facts.map((fact) => fact.id).join(', ')}`);
  console.log(`Legacy Markdown sections replaced by the managed projection: ${result.removed.length}`);
  if (result.leftInPlace.length) {
    console.log('Hand-edited legacy sections left in place (review and remove manually):');
    for (const entry of result.leftInPlace) console.log(`  ${entry.relative}: ${entry.marker}`);
  }
  console.log('Adopted facts have UNKNOWN freshness until reconfirmed with fresh evidence.');
}

// Explicit repair of managed Markdown blocks from the canonical ledger. Content
// outside the managed blocks is never touched — except PROJECT.md's untouched init
// starter prompts, which are retired once project memory exists (v0.3.10-internal.4).
export async function contextRenderCommand() {
  const root = await requireRoot();
  const { exists, ledger } = await loadContextLedger(root);
  if (!exists) {
    console.log('No canonical project-context ledger yet; nothing to render.');
    return;
  }
  const errors = validateContextLedger(ledger);
  if (errors.length) throw new Error(`The project context ledger is invalid; refusing to render:\n${errors.map((entry) => `- ${entry}`).join('\n')}`);
  await writeContextProjection(root, ledger);
  console.log('Project context Markdown projection regenerated from .yallaflow/context/index.yaml.');
}
