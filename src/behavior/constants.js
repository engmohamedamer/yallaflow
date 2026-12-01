export const WORK_TYPES = Object.freeze([
  'feature',
  'bug',
  'investigation',
  'change',
  'refactor',
  'release',
  // v1.6.0 (Skill Registry v10): an approved data operation on a shared or production
  // environment (add, edit or delete records) with an always-human plan gate.
  'operation',
  // v1.6.0 (PF-0231): a tracked knowledge review session — confirm, correct, dispute or retire
  // project-memory facts. Read-only for code; created by `yallaflow knowledge session start`.
  'knowledge-review'
]);

export const SCOPES = Object.freeze(['spike', 'bounded', 'architectural']);

export const CONFIDENCE_LEVELS = Object.freeze(['low', 'medium', 'high']);

export const CAPABILITIES = Object.freeze([
  'discover',
  'clarify',
  'brainstorm',
  'specify',
  'systematic-debugging',
  'plan',
  'implement',
  'verify',
  'converge',
  'review',
  'baseline',
  'reconcile',
  // v1.1.0 on-demand capabilities: owned by on-demand skills and never part of any
  // workflow policy (behavior/policy.js), so no lifecycle ever requires them.
  'import',
  'qc',
  'demo',
  // v1.6.0 (Skill Registry v10): the data-operation skill's precheck (exact target,
  // read-only impact count, backup and rollback plan). Required only by 'operation'.
  'operate'
]);

export const WRITE_STAGES = Object.freeze({
  feature: Object.freeze(['IMPLEMENTATION']),
  bug: Object.freeze(['IMPLEMENTATION']),
  change: Object.freeze(['IMPLEMENTATION']),
  refactor: Object.freeze(['IMPLEMENTATION']),
  release: Object.freeze(['EXECUTION']),
  operation: Object.freeze(['EXECUTION'])
});
