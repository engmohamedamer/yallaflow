// PF-0236/PF-0238: the Project Intelligence document. Derived views (src/intelligence/derive.js)
// joined with project memory: approved product, module and business-flow facts (PF-0237) with
// per-step freshness, project facts for the overview, knowledge health, the consolidated stack,
// and an architecture graph whose every node and relationship carries its basis:
//   detected   from code (imports, manifests, compose files)
//   verified   from an approved, confirmed, fresh fact
//   inferred   from an approved fact recorded as inferred (an agent's inference a person approved)
//   unresolved from a fact that is unresolved, disputed or whose evidence changed
// Project memory stays the only store; this module computes and returns, and never writes.
import { loadContextLedger } from '../context/ledger.js';
import { FRESHNESS, isActiveFact } from '../context/constants.js';
import { evidenceStatus, factFreshness } from '../context/freshness.js';
import { inventoryRepository } from '../inventory/inventory.js';
import { detectStack } from '../inventory/stack.js';
import { stackComponents } from '../overview/collect.js';
import { deriveIntelligence } from './derive.js';

export const INTELLIGENCE_SCHEMA = 'yallaflow.intelligence/1';

// Repository paths a fact cites (path, path#symbol, path:12-40 → path).
export function factPaths(fact) {
  return (fact.evidence ?? []).filter((entry) => entry?.type === 'repository' && typeof entry.path === 'string').map((entry) => entry.path.replace(/[#:].*$/, ''));
}

const refKey = (entry) => `${entry.path}${entry.symbol ? `#${entry.symbol}` : entry.range ? `:${entry.range}` : ''}`;

async function refStatuses(root, fact) {
  const byRef = new Map();
  for (const entry of fact.evidence ?? []) {
    if (entry.type !== 'repository') continue;
    byRef.set(refKey(entry), await evidenceStatus(root, entry));
  }
  return byRef;
}
function statusOf(refs, byRef) {
  const statuses = (refs ?? []).map((ref) => byRef.get(ref) ?? (byRef.get(String(ref).replace(/[#:].*$/, '')) ?? 'unchecked'));
  if (!statuses.length) return 'none';
  if (statuses.includes('missing')) return 'missing';
  if (statuses.includes('changed')) return 'changed';
  if (statuses.every((value) => value === 'unchanged')) return 'unchanged';
  return 'unchecked';
}

export function relationBasis(fact, freshness) {
  if (!fact) return 'detected';
  if (fact.state === 'disputed' || fact.confidence === 'unresolved' || freshness === FRESHNESS.MAY_BE_STALE || freshness === FRESHNESS.STALE_EVIDENCE) return 'unresolved';
  if (fact.confidence === 'inferred') return 'inferred';
  return 'verified';
}

export async function collectIntelligence(root, { now = new Date().toISOString() } = {}) {
  let facts = [];
  let memoryError = null;
  const structured = { product: null, modules: [], flows: [] };
  const health = { active: 0, fresh: 0, mayBeStale: 0, staleEvidence: 0, unknown: 0, disputed: 0, unresolved: 0, needsCare: 0, retired: 0, superseded: 0, lastVerifiedAt: null, lastUpdatedAt: null, byArea: {} };
  try {
    const { ledger } = await loadContextLedger(root);
    for (const fact of ledger.facts) {
      if (fact.state === 'retired') { health.retired += 1; continue; }
      if (!isActiveFact(fact)) { health.superseded += 1; continue; }
      const fresh = await factFreshness(root, fact);
      const freshness = fresh.status;
      health.active += 1;
      if (freshness === FRESHNESS.FRESH) health.fresh += 1;
      else if (freshness === FRESHNESS.MAY_BE_STALE) health.mayBeStale += 1;
      else if (freshness === FRESHNESS.STALE_EVIDENCE) health.staleEvidence += 1;
      else health.unknown += 1;
      if (fact.state === 'disputed') health.disputed += 1;
      if (fact.confidence === 'unresolved') health.unresolved += 1;
      const care = fact.confidence === 'unresolved' || fact.state === 'disputed' || freshness === FRESHNESS.MAY_BE_STALE || freshness === FRESHNESS.STALE_EVIDENCE;
      if (care) health.needsCare += 1;
      const area = (health.byArea[fact.area] ??= { active: 0, needsCare: 0 });
      area.active += 1;
      if (care) area.needsCare += 1;
      if (!health.lastVerifiedAt || String(fact.verifiedAt) > health.lastVerifiedAt) health.lastVerifiedAt = fact.verifiedAt ?? null;
      if (!health.lastUpdatedAt || String(fact.updatedAt) > health.lastUpdatedAt) health.lastUpdatedAt = fact.updatedAt ?? null;
      const base = { id: fact.id, area: fact.area, state: fact.state, confidence: fact.confidence ?? null, freshness, changed: fresh.changed, missing: fresh.missing, summary: String(fact.summary ?? ''), verifiedAt: fact.verifiedAt ?? null, basis: relationBasis(fact, freshness) };
      facts.push({ ...base, paths: [...new Set(factPaths(fact))] });
      if (!fact.body) continue;
      const byRef = await refStatuses(root, fact);
      if (fact.body.kind === 'business-flow') {
        structured.flows.push({ ...base, body: fact.body, steps: fact.body.steps.map((step) => ({ id: step.id, evidence: statusOf(step.evidence, byRef) })) });
      } else if (fact.body.kind === 'module') {
        structured.modules.push({ ...base, body: fact.body, dependsOn: (fact.body.dependsOn ?? []).map((dep) => ({ module: dep.module, evidence: statusOf(dep.evidence, byRef) })) });
      } else if (fact.body.kind === 'product' && (!structured.product || String(fact.updatedAt) > String(structured.product.updatedAt))) {
        structured.product = { ...base, body: fact.body, updatedAt: fact.updatedAt };
      }
    }
  } catch (error) {
    memoryError = String(error.message);
    facts = [];
  }
  const derived = await deriveIntelligence(root, { facts });

  let components = [];
  try {
    const inventory = await inventoryRepository(root);
    components = stackComponents(await detectStack(root, inventory));
  } catch {
    components = [];
  }

  // Architecture graph.
  const nodes = [];
  const edges = [];
  const moduleFactFor = (modulePath) => structured.modules.find((entry) => (entry.body.paths ?? []).some((value) => modulePath === value || modulePath.startsWith(`${value}/`) || value.startsWith(`${modulePath}/`)));
  // Folders an approved business module covers merge into one node for that module; other
  // folders stay as detected technical modules.
  const nodeOf = new Map();
  for (const module of derived.modules.filter((entry) => entry.kind === 'code')) {
    const approved = moduleFactFor(module.path);
    if (approved) {
      const id = `fact:${approved.id}`;
      let node = nodes.find((entry) => entry.id === id);
      if (!node) {
        node = { id, label: approved.body.name, layer: 'module', basis: approved.basis, path: approved.body.paths?.[0] ?? module.path, paths: [], app: module.app, files: 0, languages: {}, entryPoints: [], facts: [], module: approved.id, dependencyData: 'none', folders: [] };
        nodes.push(node);
      }
      node.folders.push(module.path);
      node.paths.push(module.path);
      node.files += module.files;
      for (const [language, count] of Object.entries(module.languages)) node.languages[language] = (node.languages[language] ?? 0) + count;
      node.entryPoints = [...node.entryPoints, ...module.entryPoints].slice(0, 12);
      node.facts = [...new Set([...node.facts, approved.id, ...module.facts])];
      if (module.dependencyData === 'imports') node.dependencyData = 'imports';
      nodeOf.set(module.id, id);
      continue;
    }
    nodes.push({ id: module.id, label: module.name, layer: 'module', basis: 'detected', path: module.path, app: module.app, files: module.files, languages: module.languages, entryPoints: module.entryPoints, facts: module.facts, module: null, dependencyData: module.dependencyData });
    nodeOf.set(module.id, module.id);
  }
  for (const module of structured.modules) {
    if (nodes.some((node) => node.module === module.id)) continue;
    nodes.push({ id: `fact:${module.id}`, label: module.body.name, layer: 'module', basis: module.basis, path: module.body.paths?.[0] ?? null, files: null, facts: [module.id], module: module.id });
  }
  for (const external of derived.externals) {
    nodes.push({ id: external.id, label: external.label, layer: ['database', 'cache', 'queue', 'search', 'storage'].includes(external.kind) ? 'data' : 'external', kind: external.kind, basis: 'detected', sources: external.sources, facts: [] });
  }
  const has = (id) => nodes.some((node) => node.id === id);
  const merged = new Map();
  const addDetected = (from, to, weight, samples) => {
    if (!from || !to || from === to || !has(from) || !has(to)) return;
    const key = `${from}\u0000${to}`;
    const edge = merged.get(key) ?? { from, to, weight: 0, basis: 'detected', samples: [] };
    edge.weight += weight;
    for (const sample of samples ?? []) if (edge.samples.length < 3) edge.samples.push(sample);
    merged.set(key, edge);
  };
  for (const edge of derived.edges) addDetected(nodeOf.get(edge.from), nodeOf.get(edge.to), edge.weight, edge.samples);
  for (const external of derived.externals) for (const user of external.usedBy) addDetected(nodeOf.get(user), external.id, 1, external.sources.filter((source) => source.path?.startsWith(user)).slice(0, 2));
  edges.push(...merged.values());
  const nodeForModuleName = (name) => {
    const fact = structured.modules.find((entry) => entry.body.name.toLowerCase() === String(name).toLowerCase());
    if (!fact) return null;
    return nodes.find((node) => node.module === fact.id)?.id ?? null;
  };
  for (const module of structured.modules) {
    const from = nodes.find((node) => node.module === module.id)?.id;
    for (const dep of module.body.dependsOn ?? []) {
      const to = nodeForModuleName(dep.module) ?? (has(dep.module) ? dep.module : null);
      if (!from || !to || from === to) continue;
      const evidence = module.dependsOn.find((entry) => entry.module === dep.module)?.evidence;
      edges.push({ from, to, weight: 1, basis: evidence === 'changed' || evidence === 'missing' ? 'unresolved' : module.basis, fact: module.id, reason: dep.reason ?? null });
    }
  }

  return {
    schema: INTELLIGENCE_SCHEMA,
    generatedAt: now,
    health,
    structured,
    projectFacts: facts.filter((fact) => fact.area === 'project' && !structured.product?.id?.includes(fact.id)).map(({ paths, ...rest }) => rest),
    facts: facts.map(({ paths, ...rest }) => ({ ...rest, paths })),
    derived,
    stack: { components, dependencies: derived.dependencies, externals: derived.externals },
    architecture: { nodes, edges },
    memoryError
  };
}
