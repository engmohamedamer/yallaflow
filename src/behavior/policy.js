import { SCOPES, WORK_TYPES } from './constants.js';

// 'converge' (v0.3.8, Skill Registry v5) is part of the policy only where the work
// carries an approved-intent contract worth proving: features, and architectural
// changes. Bounded changes, bugs, refactors, releases, and investigations deliberately
// do not require delivery convergence.
const POLICIES = {
  feature: {
    bounded: ['discover', 'clarify', 'implement', 'verify', 'converge'],
    architectural: ['discover', 'clarify', 'brainstorm', 'specify', 'plan', 'implement', 'verify', 'converge', 'review']
  },
  bug: {
    spike: ['discover', 'systematic-debugging', 'verify'],
    bounded: ['discover', 'systematic-debugging', 'implement', 'verify'],
    architectural: ['discover', 'systematic-debugging', 'plan', 'implement', 'verify', 'review']
  },
  investigation: {
    spike: ['discover', 'systematic-debugging', 'verify'],
    bounded: ['discover', 'systematic-debugging', 'verify'],
    architectural: ['discover', 'systematic-debugging', 'verify']
  },
  change: {
    bounded: ['discover', 'clarify', 'plan', 'implement', 'verify'],
    architectural: ['discover', 'clarify', 'brainstorm', 'plan', 'implement', 'verify', 'converge', 'review']
  },
  refactor: {
    bounded: ['discover', 'plan', 'implement', 'verify'],
    architectural: ['discover', 'brainstorm', 'plan', 'implement', 'verify', 'review']
  },
  release: {
    bounded: ['discover', 'plan', 'implement', 'verify', 'review'],
    architectural: ['discover', 'plan', 'implement', 'verify', 'review']
  },
  // v1.6.0: no spike — a data operation is never exploratory. Read-only questions about
  // data are investigations.
  operation: {
    bounded: ['discover', 'operate', 'plan', 'implement', 'verify'],
    architectural: ['discover', 'operate', 'plan', 'implement', 'verify', 'review']
  },
  // v1.6.0 (PF-0231): a knowledge review session changes project memory only, through the
  // knowledge commands; it never edits code. Bounded only: one session, one or many facts.
  'knowledge-review': {
    bounded: ['discover', 'verify']
  }
};

export function resolveWorkflowPolicy(workType, scope) {
  if (!WORK_TYPES.includes(workType)) {
    throw new Error(`work_type must be one of: ${WORK_TYPES.join(', ')}; received ${JSON.stringify(workType)}.`);
  }
  if (!SCOPES.includes(scope)) {
    throw new Error(`scope must be one of: ${SCOPES.join(', ')}; received ${JSON.stringify(scope)}.`);
  }

  const requiredCapabilities = POLICIES[workType][scope];
  if (!requiredCapabilities && workType === 'operation') {
    throw new Error(
      'Unsupported routing combination: operation + spike. A data operation changes real records and is never exploratory: ' +
      'route it as operation + bounded (or architectural for wide or cross-system changes); a read-only question about the data is investigation + spike.'
    );
  }
  if (!requiredCapabilities && workType === 'knowledge-review') {
    throw new Error('Unsupported routing combination: knowledge-review + ' + scope + '. A knowledge review session is always bounded; start one with yallaflow knowledge session start.');
  }
  if (!requiredCapabilities) {
    throw new Error(
      `Unsupported routing combination: ${workType} + ${scope}. ` +
      'Exploratory work that does not authorize production changes should be routed as investigation + spike.'
    );
  }

  const readOnly = workType === 'investigation' || workType === 'knowledge-review' || (workType === 'bug' && scope === 'spike');
  const workflow = workType === 'knowledge-review' ? 'knowledge-review' : readOnly ? 'investigation' : workType;
  return {
    workflow,
    initialStage: 'INTAKE',
    requiredCapabilities: [...requiredCapabilities],
    readOnly
  };
}
