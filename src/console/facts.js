// PF-0223: the console's fact browser. Every project-memory fact is reachable: the server reads
// the canonical `context list --json --all` through the runner (read-only, like the overview) and
// filters and pages it here, so the page never receives the whole ledger at once.
// Statuses follow the Core: needs care = unresolved, disputed, may be stale or stale evidence,
// each fact once (src/context/summary.js needsCare).

export const FACT_STATUSES = Object.freeze(['care', 'stale', 'unresolved', 'disputed', 'fresh', 'unknown', 'active', 'superseded', 'all']);
export const PAGE_SIZES = Object.freeze([10, 25, 50, 100]);
const MAX_QUERY = 200;

// Active = current or disputed; history = superseded or retired (src/context/constants.js isActiveFact).
const isActive = (fact) => fact.state !== 'superseded' && fact.state !== 'retired';
const MATCH = {
  care: (fact) => isActive(fact) && fact.flags.length > 0,
  stale: (fact) => isActive(fact) && (fact.freshness === 'may-be-stale' || fact.freshness === 'stale-evidence'),
  unresolved: (fact) => isActive(fact) && fact.confidence === 'unresolved',
  disputed: (fact) => fact.state === 'disputed',
  fresh: (fact) => isActive(fact) && fact.freshness === 'fresh',
  unknown: (fact) => isActive(fact) && fact.freshness === 'unknown',
  active: isActive,
  superseded: (fact) => !isActive(fact),
  all: () => true
};

// The query as the page sends it, made safe: unknown values fall back to the defaults.
export function factQuery(params, areas = []) {
  const get = (key) => (typeof params?.get === 'function' ? params.get(key) : params?.[key]) ?? '';
  const status = FACT_STATUSES.includes(get('status')) ? get('status') : 'care';
  const area = areas.includes(get('area')) ? get('area') : 'all';
  const size = PAGE_SIZES.includes(Number(get('size'))) ? Number(get('size')) : 25;
  const page = Math.max(1, Math.min(10_000, Number.parseInt(get('page'), 10) || 1));
  const q = String(get('q')).slice(0, MAX_QUERY).trim();
  // PF-0238: facts whose repository evidence lies under a path (a module's folder).
  const rawPath = String(get('path')).slice(0, 300).trim().replace(/\/+$/, '');
  const pathPrefix = rawPath && !rawPath.split('/').includes('..') ? rawPath : '';
  return { status, area, size, page, q, ...(pathPrefix ? { path: pathPrefix } : {}) };
}

// Search covers the ID, the text, the evidence (paths and descriptions) and the origin work items.
function matchesText(fact, q) {
  if (!q) return true;
  const needle = q.toLowerCase();
  const hay = [fact.id, fact.summary, ...fact.evidence.map((e) => e.text), ...fact.origins.map((o) => o.workId ?? '')].join('\n').toLowerCase();
  return needle.split(/\s+/).every((word) => hay.includes(word));
}

export function filterFacts(document, query) {
  const facts = Array.isArray(document?.facts) ? document.facts : [];
  const under = (fact) => !query.path || fact.evidence.some((entry) => { const ref = String(entry.path ?? entry.text ?? '').replace(/[#:].*$/, ''); return ref === query.path || ref.startsWith(`${query.path}/`); });
  const inArea = facts.filter((fact) => (query.area === 'all' || fact.area === query.area) && under(fact));
  const counts = Object.fromEntries(FACT_STATUSES.map((status) => [status, inArea.filter(MATCH[status]).length]));
  const areaCounts = {};
  for (const fact of facts.filter(MATCH[query.status])) areaCounts[fact.area] = (areaCounts[fact.area] ?? 0) + 1;
  const matched = inArea.filter(MATCH[query.status]).filter((fact) => matchesText(fact, query.q));
  const pages = Math.max(1, Math.ceil(matched.length / query.size));
  const page = Math.min(query.page, pages);
  return {
    schema: 'yallaflow.console-facts/1',
    query: { ...query, page },
    total: matched.length,
    pages,
    counts,
    areaCounts,
    areas: Array.isArray(document?.areas) ? document.areas : [],
    facts: matched.slice((page - 1) * query.size, page * query.size)
  };
}

export async function readFacts(root, runner, params) {
  let document;
  try {
    document = await runner.readFresh(root, ['context', 'list', '--json', '--all']);
  } catch (error) {
    document = { error: { code: error.code ?? 'FACTS_UNAVAILABLE', message: error.message } };
  }
  if (!document || document.error || !Array.isArray(document.facts)) {
    const message = document?.error?.message ?? 'The project memory could not be read.';
    return { schema: 'yallaflow.console-facts/1', error: { code: document?.error?.code ?? 'FACTS_UNAVAILABLE', message }, total: 0, pages: 1, counts: {}, areaCounts: {}, areas: [], facts: [] };
  }
  return filterFacts(document, factQuery(params, document.areas ?? []));
}

// PF-0230: one fact with its evidence (for review), and one evidence file's change. Read-only;
// the content goes to the developer's own browser and is never cached or logged.
const FACT_ID = /^CTX-\d{4,}$/;
export async function readFactDetail(root, runner, factId) {
  if (!FACT_ID.test(String(factId))) return { error: { code: 'INVALID', message: 'Name a fact by its ID (CTX-####).' } };
  try {
    return await runner.readFresh(root, ['context', 'show', factId, '--json']);
  } catch (error) {
    return { error: { code: error.code ?? 'FACT_UNAVAILABLE', message: error.message } };
  }
}

export async function readEvidenceDiff(root, runner, factId, params) {
  if (!FACT_ID.test(String(factId))) return { error: { code: 'INVALID', message: 'Name a fact by its ID (CTX-####).' } };
  const get = (key) => params?.get?.(key) ?? '';
  const file = String(get('path'));
  if (!file || file.length > 1000 || file.includes('\0')) return { error: { code: 'INVALID', message: 'Name one evidence file.' } };
  const offset = String(Math.max(0, Number.parseInt(get('offset'), 10) || 0));
  const args = ['context', 'diff', factId, file, '--json', '--offset', offset];
  if (get('reveal') === '1') args.push('--reveal');
  try {
    return await runner.readFresh(root, args);
  } catch (error) {
    return { error: { code: error.code ?? 'EVIDENCE_UNAVAILABLE', message: error.message } };
  }
}
