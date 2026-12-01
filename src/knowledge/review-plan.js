// PF-0237: review planning. Groups the facts to review by the changed evidence files they share,
// so an agent (or a person) reads each changed file once instead of once per fact. Read-only:
// it computes freshness and diff sizes and writes nothing. Secret files are counted, never read.
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { loadContextLedger } from '../context/ledger.js';
import { factFreshness } from '../context/freshness.js';
import { FRESHNESS, isActiveFact } from '../context/constants.js';
import { evidenceDiff, SECRET_FILE } from '../context/evidence-view.js';

export const REVIEW_PLAN_SCHEMA = 'yallaflow.review-plan/1';
const CHARS_PER_TOKEN = 4;
const NEEDS_REVIEW = new Set([FRESHNESS.MAY_BE_STALE, FRESHNESS.STALE_EVIDENCE]);

// selection: { facts?: [], area?, pathPrefix?, evidencePath?, stale?: true }
export async function reviewPlan(root, selection = {}) {
  const { ledger } = await loadContextLedger(root);
  const wanted = new Set(selection.facts ?? []);
  const chosen = [];
  for (const fact of ledger.facts.filter(isActiveFact)) {
    if (wanted.size && !wanted.has(fact.id)) continue;
    if (selection.area && fact.area !== selection.area) continue;
    const paths = (fact.evidence ?? []).filter((entry) => entry.type === 'repository').map((entry) => entry.path);
    if (selection.pathPrefix && !paths.some((value) => value === selection.pathPrefix || value.startsWith(`${selection.pathPrefix.replace(/\/+$/, '')}/`))) continue;
    if (selection.evidencePath && !paths.includes(selection.evidencePath)) continue;
    const freshness = await factFreshness(root, fact);
    const needs = NEEDS_REVIEW.has(freshness.status) || fact.state === 'disputed';
    if ((selection.stale || !wanted.size) && !needs) continue;
    chosen.push({ fact, freshness });
  }
  for (const id of wanted) if (!ledger.facts.some((fact) => fact.id === id && isActiveFact(fact))) throw new Error(`${id} is not active project knowledge.`);

  const files = new Map();
  const unchangedFacts = [];
  for (const { fact, freshness } of chosen) {
    const touched = [...freshness.changed, ...freshness.missing];
    if (!touched.length) unchangedFacts.push(fact.id);
    for (const file of touched) {
      const group = files.get(file) ?? { path: file, status: freshness.missing.includes(file) ? 'missing' : 'changed', facts: [], changedLines: null, bytes: null, secret: SECRET_FILE.test(file), kind: null };
      group.facts.push(fact.id);
      files.set(file, group);
    }
  }
  let estimateChars = 0;
  for (const group of files.values()) {
    if (group.secret || group.status === 'missing') continue;
    const fact = chosen.find((entry) => entry.fact.id === group.facts[0]).fact;
    try {
      const diff = await evidenceDiff(root, fact, group.path, { offset: 0, limit: 1 });
      group.kind = diff.kind;
      group.changedLines = diff.totalLines ?? null;
    } catch {
      group.kind = 'unavailable';
    }
    group.bytes = (await stat(path.join(root, group.path)).catch(() => ({ size: 0 }))).size;
    // the diff plus a bounded look at the surrounding file
    estimateChars += Math.min(group.bytes, 40_000) + Math.min(group.changedLines ?? 0, 3000) * 60;
  }
  const groups = [...files.values()].sort((a, b) => b.facts.length - a.facts.length || a.path.localeCompare(b.path));
  const citations = groups.reduce((sum, group) => sum + group.facts.length, 0);
  return {
    schema: REVIEW_PLAN_SCHEMA,
    facts: chosen.map(({ fact, freshness }) => ({ id: fact.id, area: fact.area, state: fact.state, freshness: freshness.status, summary: String(fact.summary ?? '').slice(0, 300), changed: freshness.changed, missing: freshness.missing })),
    files: groups,
    unchangedFacts,
    totals: {
      facts: chosen.length,
      files: groups.length,
      sharedFiles: groups.filter((group) => group.facts.length > 1).length,
      citations,
      readsSaved: Math.max(0, citations - groups.length),
      estimatedInputTokens: Math.round((estimateChars + chosen.length * 400) / CHARS_PER_TOKEN)
    }
  };
}
