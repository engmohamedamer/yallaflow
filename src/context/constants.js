import { CONTEXT_TARGETS } from '../knowledge/constants.js';

// Ledger storage contract (context/index.yaml):
//   1 — v0.3.6: each fact records one `origin`. Readable by v0.3.6 and later.
//   2 — v0.3.7: each fact records `origins` (every historical work item that
//       established it) and may carry reconciliation references and `merged` history.
//       v0.3.6 cannot consume it (its reader requires schemaVersion 1).
//   3 — 1.6.0: a fact may be `retired` (no longer true, no successor). Written only when a
//       retired fact exists, so a project that never retires anything stays readable by
//       older versions; older versions refuse a v3 ledger instead of counting a retired
//       fact as active.
// A ledger is written at the lowest version that can represent its content and is
// never downgraded; there is no migration on read.
export const CONTEXT_SCHEMA_V1 = 1;
export const CONTEXT_SCHEMA_V2 = 2;
export const CONTEXT_SCHEMA_V3 = 3;
export const SUPPORTED_CONTEXT_SCHEMAS = Object.freeze([CONTEXT_SCHEMA_V1, CONTEXT_SCHEMA_V2, CONTEXT_SCHEMA_V3]);
export const CONTEXT_SCHEMA_VERSION = CONTEXT_SCHEMA_V3; // newest this CLI reads and writes

// Canonical project-memory areas are exactly the durable context targets knowledge
// promotion and Brownfield Baseline already write into (knowledge/constants.js) — the
// ledger introduces no second area vocabulary.
export const CONTEXT_AREAS = Object.freeze(Object.keys(CONTEXT_TARGETS));

export const AREA_LABELS = Object.freeze({
  project: 'Project',
  'tech-stack': 'Tech Stack',
  architecture: 'Architecture',
  database: 'Database',
  integration: 'Integrations',
  environment: 'Environments',
  convention: 'Conventions',
  'business-rule': 'Business Rules',
  module: 'Modules',
  'business-flow': 'Business Flows'
});

// Semantic truth state (is this what the project currently believes?) is deliberately
// separate from confidence (how strongly was it established when recorded?).
// 'retired' (schema v3): no longer true and nothing replaces it; kept as history only.
export const FACT_STATES = Object.freeze(['current', 'superseded', 'disputed', 'retired']);
export const HISTORICAL_FACT_STATES = Object.freeze(['superseded', 'retired']);
// Active knowledge: what the project currently believes (current, or current but disputed).
// The one rule every reader uses, so a retired fact never counts as project knowledge.
export const isActiveFact = (fact) => Boolean(fact) && !HISTORICAL_FACT_STATES.includes(fact.state);
export const CONFIDENCE_LEVELS = Object.freeze(['confirmed', 'inferred', 'unresolved']);

// 'unspecified' exists only for facts whose evidence is entirely free-text references
// (legacy candidates, adopted v0.3.5 knowledge) — never chosen explicitly.
export const PROVENANCE_VALUES = Object.freeze(['repository', 'runtime', 'user-confirmed']);
export const FACT_PROVENANCE_VALUES = Object.freeze([...PROVENANCE_VALUES, 'unspecified']);

export const EVIDENCE_TYPES = Object.freeze(['repository', 'runtime', 'user-confirmed', 'reference']);

export const RELATION_TYPES = Object.freeze(['supersedes', 'reconfirms', 'disputes', 'retires']);

export const V1_HISTORY_ACTIONS = Object.freeze([
  'introduced', 'adopted', 'reconfirmed', 'superseded', 'disputed', 'dispute-resolved'
]);
// Schema v2 adds 'merged': a reconciliation candidate collapsed into this fact.
export const V2_HISTORY_ACTIONS = Object.freeze([...V1_HISTORY_ACTIONS, 'merged']);
// Schema v3 adds 'retired'.
export const HISTORY_ACTIONS = Object.freeze([...V2_HISTORY_ACTIONS, 'retired']);

// Mechanical freshness only — computed from evidence vs. the current working tree,
// never stored and never a semantic judgment. MAY_BE_STALE does not mean false.
export const FRESHNESS = Object.freeze({
  FRESH: 'fresh',
  MAY_BE_STALE: 'may-be-stale',
  STALE_EVIDENCE: 'stale-evidence',
  UNKNOWN: 'unknown',
  HISTORICAL: 'historical'
});

export const FRESHNESS_LABELS = Object.freeze({
  fresh: 'FRESH',
  'may-be-stale': 'MAY_BE_STALE',
  'stale-evidence': 'STALE_EVIDENCE',
  unknown: 'UNKNOWN',
  historical: 'HISTORICAL'
});

export const FACT_ID_PATTERN = /^CTX-\d{4,}$/;

// Discovery limitations describe what an investigation could not inspect — they are
// work-scoped records, never project facts (see limitations/store.js).
export const LIMITATION_SCHEMA_VERSION = 1;
export const LIMITATION_TYPES = Object.freeze([
  'not-inspected',
  'unavailable',
  'out-of-scope',
  'runtime-unavailable',
  'insufficient-evidence',
  // A material user-provided artifact (e.g. a screenshot shared in conversation) whose
  // bytes/path the Agent could not access, so it could not be registered as a source.
  'uncaptured-artifact'
]);
export const LIMITATION_AREAS = Object.freeze([...CONTEXT_AREAS, 'requirement', 'testing', 'security', 'other']);
