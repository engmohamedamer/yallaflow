// `yallaflow overview --json` (1.4.0): one read-only document about the project itself:
// what it is (approved project memory), what it is built with (repository evidence),
// how current that understanding is, and where onboarding stands. Nothing is written,
// nothing is executed, and no baseline is started or approved here.
import path from 'node:path';
import { readYaml } from '../core/yaml.js';
import { workspacePath } from '../core/workspace.js';
import { PACKAGE_VERSION } from '../version.js';
import { factOrigins, loadContextLedger } from '../context/ledger.js';
import { factFreshness, needsRevalidation } from '../context/freshness.js';
import { CONTEXT_AREAS, FRESHNESS } from '../context/constants.js';
import { assessProjectUnderstanding, UNDERSTANDING } from '../baseline/understanding.js';
import { BRIEF_LISTS, findBaselineWork, loadBaseline, pendingOriginalRequest } from '../baseline/store.js';
import { classifyProject, inventoryRepository } from '../inventory/inventory.js';
import { detectStack } from '../inventory/stack.js';

export const OVERVIEW_SCHEMA = 'yallaflow.overview/1';
// PF-0222: every project-memory area, so no counted fact is left out of the page.
const SUMMARY_AREAS = CONTEXT_AREAS;
const PER_AREA_LIMIT = 12;

// What the developer asks the agent, per understanding state. The console shows the words;
// the CLI command stays behind "For developers". Nothing here runs a command.
const GUIDANCE = Object.freeze({
  [UNDERSTANDING.REQUIRED]: { ask: 'Establish project understanding for this repository.', command: 'yallaflow baseline start --objective "<your first request>"' },
  [UNDERSTANDING.IN_PROGRESS]: { ask: 'Continue the project-understanding discovery.', command: null },
  [UNDERSTANDING.AWAITING_REVIEW]: { ask: 'Show me the project-understanding draft so I can review it.', command: null },
  [UNDERSTANDING.ESTABLISHED]: { ask: null, command: 'yallaflow context status' },
  [UNDERSTANDING.GREENFIELD]: { ask: 'Here is what we are building: <product goal and first requirements>.', command: null },
  PROJECT_UNDERSTANDING_UNAVAILABLE: { ask: 'Check the project records with yallaflow doctor.', command: 'yallaflow doctor' }
});

export async function collectOverview(root, { now = new Date().toISOString() } = {}) {
  const config = await readYaml(path.join(workspacePath(root), 'config.yaml')).catch(() => ({}));
  const kind = config.project?.kind ?? null;

  let inventory = null;
  let classification = null;
  let inventoryError = null;
  try {
    inventory = await inventoryRepository(root);
    classification = classifyProject(inventory);
  } catch (error) {
    inventoryError = String(error.message);
  }

  let understanding;
  try {
    understanding = await assessProjectUnderstanding(root, { kind, inventoryKind: classification?.kind ?? null });
  } catch (error) {
    understanding = { state: 'PROJECT_UNDERSTANDING_UNAVAILABLE', label: 'Project understanding could not be read.', detail: String(error.message), facts: null };
  }
  const guidance = GUIDANCE[understanding.state] ?? GUIDANCE.PROJECT_UNDERSTANDING_UNAVAILABLE;
  understanding = {
    state: understanding.state,
    label: understanding.label,
    facts: understanding.facts ?? null,
    baselineId: understanding.baselineId ?? null,
    detail: understanding.detail ?? null,
    ask: guidance.ask,
    command: understanding.command ?? guidance.command
  };

  // PF-0152: baseline fact id → the project-memory fact it became, with its live freshness.
  const fromBaseline = new Map();
  // PF-0222: the same definitions as `context status` and `brief`, so the console and the CLI agree.
  //   facts and current: every active (non-superseded) fact, disputed included (`current` keeps its
  //     schema-1 meaning; `context status` calls "current" only current - disputed)
  //   disputed: by state
  //   fresh, mayBeStale, staleEvidence, unknown: freshness, one per active fact (they sum to facts)
  //   unresolved: by confidence (overlaps freshness)
  //   needsCare: each fact once — unresolved, disputed, may be stale or stale evidence (summary.needsCare)
  //   toRevalidate: disputed or stale evidence or may be stale (freshness.needsRevalidation)
  const memory = { available: true, facts: 0, current: 0, fresh: 0, mayBeStale: 0, staleEvidence: 0, unknown: 0, disputed: 0, unresolved: 0, needsCare: 0, toRevalidate: 0, superseded: 0, retired: 0, error: null };
  const areas = Object.fromEntries(SUMMARY_AREAS.map((area) => [area, { total: 0, needsCare: 0, facts: [] }]));
  try {
    const { ledger } = await loadContextLedger(root);
    for (const fact of ledger.facts) {
      if (fact.state === 'superseded') { memory.superseded += 1; continue; }
      if (fact.state === 'retired') { memory.retired += 1; continue; }
      const result = await factFreshness(root, fact);
      const freshness = result.status;
      const introduced = factOrigins(fact)[0];
      if (introduced?.baselineFactId) fromBaseline.set(`${introduced.workId}:${introduced.baselineFactId}`, { id: fact.id, state: fact.state, freshness });
      memory.facts += 1;
      memory.current += 1;
      if (fact.state === 'disputed') memory.disputed += 1;
      if (fact.confidence === 'unresolved') memory.unresolved += 1;
      if (freshness === FRESHNESS.FRESH) memory.fresh += 1;
      else if (freshness === FRESHNESS.MAY_BE_STALE) memory.mayBeStale += 1;
      else if (freshness === FRESHNESS.STALE_EVIDENCE) memory.staleEvidence += 1;
      else memory.unknown += 1;
      const care = fact.confidence === 'unresolved' || fact.state === 'disputed' || freshness === FRESHNESS.MAY_BE_STALE || freshness === FRESHNESS.STALE_EVIDENCE;
      if (care) memory.needsCare += 1;
      if (needsRevalidation(fact, result)) memory.toRevalidate += 1;
      const bucket = areas[fact.area];
      if (!bucket) continue;
      bucket.total += 1;
      if (care) bucket.needsCare += 1;
      if (bucket.facts.length < PER_AREA_LIMIT) {
        bucket.facts.push({ id: fact.id, summary: String(fact.summary ?? ''), state: fact.state, confidence: fact.confidence ?? null, freshness });
      }
    }
  } catch (error) {
    Object.assign(memory, { available: false, error: String(error.message) });
  }

  const stack = inventory ? await detectStack(root, inventory) : { entries: [], modules: [], unread: [] };
  const brief = memory.available ? await approvedBrief(root, fromBaseline).catch(() => null) : null;
  const firstTasks = memory.available ? await firstTasksAfterApproval(root, fromBaseline).catch(() => null) : null;

  return {
    schema: OVERVIEW_SCHEMA,
    generatedAt: now,
    yallaflowVersion: PACKAGE_VERSION,
    project: {
      name: config.project?.name ?? path.basename(root),
      kind,
      shared: Boolean(config.shared?.enabled),
      // 1.4.0: provenance of a project created by the New Project Wizard (generated code not reviewed).
      origin: config.project?.origin ?? null,
      classification: classification ? { kind: classification.kind, reasons: classification.reasons } : null
    },
    understanding,
    memory,
    ...(brief ? { brief } : {}),
    ...(firstTasks ? { firstTasks } : {}),
    areas,
    stack: { entries: stack.entries, components: stackComponents(stack), unread: stack.unread },
    modules: stack.modules.map((module) => (isFixturePath(module.path) ? { ...module, fixture: true } : module)),
    coverage: inventory
      ? {
          available: true,
          scannedEntries: inventory.scanned.entries,
          scannedDirectories: inventory.scanned.directories,
          truncated: inventory.truncated.entries || inventory.truncated.depthLimitedDirectories > 0,
          depthLimitedDirectories: inventory.truncated.depthLimitedDirectories,
          skipped: { ...inventory.skipped },
          sourceFiles: inventory.sourceFiles.total,
          documents: inventory.documents.total,
          manifests: inventory.manifests.length,
          git: inventory.git,
          error: null
        }
      : { available: false, error: inventoryError }
  };
}

// PF-0224: test fixtures are sample projects inside the tests, not modules of this project.
const FIXTURE_DIR = /(^|\/)(fixtures?|__fixtures__)(\/|$)/;
export function isFixturePath(file) {
  return typeof file === 'string' && FIXTURE_DIR.test(file);
}
const BASIS_RANK = { declared: 0, detected: 1, inferred: 2 };
// PF-0224: one row per technology (component + kind), with every source that names it. The raw
// `entries` stay one per source, as before (Setup compares scans by them). A language named only
// by a dependency (TypeScript in package.json) has no file count: `count` stays null, never undefined.
export function stackComponents(stack) {
  const rows = new Map();
  for (const entry of stack.entries ?? []) {
    if (isFixturePath(entry.path)) continue;
    const key = `${String(entry.kind).toLowerCase()}\u0000${String(entry.component).toLowerCase()}`;
    const row = rows.get(key) ?? { component: entry.component, kind: entry.kind, basis: entry.basis, declared: [], count: null, sources: [] };
    if (BASIS_RANK[entry.basis] < BASIS_RANK[row.basis]) row.basis = entry.basis;
    if (entry.declared && !row.declared.includes(entry.declared)) row.declared.push(entry.declared);
    if (Number.isInteger(entry.count)) row.count = (row.count ?? 0) + entry.count;
    row.sources.push({ path: entry.path ?? null, locator: entry.locator ?? null });
    rows.set(key, row);
  }
  return [...rows.values()];
}

// PF-0152: the approved baseline's brief, read through project memory. The brief itself is
// never a second source of truth: each line is shown with the current facts it cites. A line
// whose cited facts changed (evidence may be stale, or the fact is disputed) is marked; a line
// whose cited facts were all superseded is left out, because nothing current supports it.
async function approvedBrief(root, fromBaseline) {
  const work = await findBaselineWork(root);
  if (!work) return null;
  const { exists, ledger } = await loadBaseline(root, work.id);
  if (!exists || ledger.status !== 'approved' || !ledger.brief) return null;
  const stale = new Set([FRESHNESS.MAY_BE_STALE, FRESHNESS.STALE_EVIDENCE]);
  const view = (line) => {
    if (!line) return null;
    const current = (line.facts ?? []).map((id) => fromBaseline.get(`${work.id}:${id}`)).filter(Boolean);
    const limitations = (line.limitations ?? []).length;
    if (!current.length && !limitations) return null;
    return {
      text: line.text,
      facts: current.map((fact) => fact.id),
      ...(limitations ? { limitations } : {}),
      ...(current.some((fact) => fact.state === 'disputed') ? { care: 'disputed' } : current.some((fact) => stale.has(fact.freshness)) ? { care: 'may-be-stale' } : {})
    };
  };
  const lists = Object.fromEntries(BRIEF_LISTS.map((name) => [name, (ledger.brief[name] ?? []).map(view).filter(Boolean)]));
  return {
    baselineId: work.id,
    approvedAt: ledger.approvedAt ?? null,
    summary: view(ledger.brief.summary),
    ...lists,
    coverage: { declared: Boolean(ledger.coverage), inspected: ledger.coverage?.inspected?.length ?? 0, sampled: ledger.coverage?.sampled?.length ?? 0, notInspected: (ledger.limitations ?? []).length }
  };
}

// PF-0153: what the developer can start with once the understanding is approved: their own
// first request (recorded as the baseline's objective), then the agent's suggestions, each
// read through the current facts it cites. A suggestion with nothing current behind it is
// left out. These are proposals only; the console creates work only when the developer does.
async function firstTasksAfterApproval(root, fromBaseline) {
  const work = await findBaselineWork(root);
  if (!work) return null;
  const { exists, ledger } = await loadBaseline(root, work.id);
  if (!exists || ledger.status !== 'approved') return null;
  const stale = new Set([FRESHNESS.MAY_BE_STALE, FRESHNESS.STALE_EVIDENCE]);
  const suggestions = (ledger.suggestions ?? []).map((entry) => {
    const current = (entry.facts ?? []).map((id) => fromBaseline.get(`${work.id}:${id}`)).filter(Boolean);
    const limitations = (entry.limitations ?? []).length;
    if (!current.length && !limitations) return null;
    return {
      title: entry.title, why: entry.why, type: entry.type ?? null, facts: current.map((fact) => fact.id),
      ...(limitations ? { limitations } : {}),
      ...(current.some((fact) => fact.state === 'disputed') ? { care: 'disputed' } : current.some((fact) => stale.has(fact.freshness)) ? { care: 'may-be-stale' } : {})
    };
  }).filter(Boolean);
  const original = await pendingOriginalRequest(root).catch(() => null);
  return { baselineId: work.id, request: original?.objective ?? null, suggestions };
}
