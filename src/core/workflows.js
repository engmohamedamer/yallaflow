import { WRITE_STAGES } from '../behavior/constants.js';

export const WORKFLOWS = {
  feature: ['INTAKE', 'DISCOVERY', 'CLARIFICATION', 'SPEC', 'PLAN', 'IMPLEMENTATION', 'VERIFICATION', 'DONE'],
  bug: ['INTAKE', 'REPRODUCE', 'EVIDENCE', 'TRACE', 'HYPOTHESIS', 'ROOT_CAUSE', 'FIX_PLAN', 'IMPLEMENTATION', 'VERIFICATION', 'DONE'],
  investigation: ['INTAKE', 'QUESTION', 'DISCOVERY', 'EVIDENCE', 'HYPOTHESIS', 'FINDINGS', 'CONCLUSION', 'DONE'],
  change: ['INTAKE', 'CURRENT_BEHAVIOR', 'REQUESTED_DELTA', 'IMPACT_ANALYSIS', 'ACCEPTANCE_CRITERIA', 'PLAN', 'IMPLEMENTATION', 'VERIFICATION', 'DONE'],
  refactor: ['INTAKE', 'DISCOVERY', 'BEHAVIOR_BASELINE', 'PLAN', 'IMPLEMENTATION', 'VERIFICATION', 'DONE'],
  release: ['INTAKE', 'PRECHECK', 'PLAN', 'EXECUTION', 'VERIFICATION', 'DONE'],
  // v1.6.0: an approved data operation. PRECHECK establishes the exact target, the
  // read-only impact count and the backup/rollback plan (data-operation checkpoint);
  // PLAN is always a human gate (behavior/interaction.js ALWAYS_HUMAN_GATES).
  operation: ['INTAKE', 'PRECHECK', 'PLAN', 'EXECUTION', 'VERIFICATION', 'DONE'],
  // v1.6.0 (PF-0231): a knowledge review session. REVIEW is where facts are confirmed,
  // corrected, disputed or retired; VERIFICATION records the memory consistency check.
  'knowledge-review': ['INTAKE', 'REVIEW', 'VERIFICATION', 'DONE']
};

// Pre-write stages whose exit requires a checkpoint for the operation workflow (the
// write and verification stages are handled generically below).
const OPERATION_STAGE_SKILLS = Object.freeze({
  INTAKE: 'context-discovery',
  PRECHECK: 'data-operation',
  PLAN: 'implementation-planning'
});

const KNOWLEDGE_REVIEW_STAGE_SKILLS = Object.freeze({ INTAKE: 'context-discovery' });

function stageSkillsFor(meta) {
  if (usesArchitecturalReadiness(meta)) return ARCHITECTURAL_STAGE_SKILLS;
  if ((meta.workflow ?? meta.type) === 'operation') return OPERATION_STAGE_SKILLS;
  if ((meta.workflow ?? meta.type) === 'knowledge-review') return KNOWLEDGE_REVIEW_STAGE_SKILLS;
  return null;
}

const ARCHITECTURAL_FEATURE_V2 = Object.freeze([
  'INTAKE',
  'DISCOVERY',
  'CLARIFICATION',
  'DESIGN',
  'SPECIFICATION',
  'PLAN',
  'IMPLEMENTATION',
  'VERIFICATION',
  'DONE'
]);

const ARCHITECTURAL_STAGE_SKILLS = Object.freeze({
  DISCOVERY: 'context-discovery',
  CLARIFICATION: 'requirement-clarification',
  DESIGN: 'design-exploration',
  SPECIFICATION: 'specification',
  PLAN: 'implementation-planning'
});

export function usesArchitecturalReadiness(meta) {
  return (meta.workflow ?? meta.type) === 'feature' &&
    meta.scope === 'architectural' &&
    meta.behaviorContract?.registryVersion >= 2 &&
    meta.behaviorContract.skills?.includes('specification');
}

export function workflowStagesFor(meta) {
  if (usesArchitecturalReadiness(meta)) return [...ARCHITECTURAL_FEATURE_V2];
  const workflow = meta.workflow ?? meta.type;
  const stages = WORKFLOWS[workflow];
  if (!stages) throw new Error(`Unknown workflow type: ${workflow}`);
  return [...stages];
}

export function nextStageForWork(meta, current) {
  const stages = workflowStagesFor(meta);
  const index = stages.indexOf(current);
  if (index < 0) throw new Error(`Stage ${current} is not valid for ${meta.workflow ?? meta.type}`);
  return stages[index + 1] ?? null;
}

// Generalizes the architectural pre-implementation stage/skill mapping to cover the
// implementation and verification checkpoints for every workflow: those two skills use
// fixed, well-known ids (see src/skills/registry.js) and their stage is always the
// workflow's own write stage (WRITE_STAGES) or the literal 'VERIFICATION' stage, so no
// per-workflow stage-name table is needed for them the way the architectural, pre-write
// stages require.
export function requiredSkillForStage(meta, stage, contractSkills = []) {
  const workflow = meta.workflow ?? meta.type;
  const writeStages = WRITE_STAGES[workflow] ?? [];
  if (writeStages.includes(stage) && contractSkills.includes('implementation')) return 'implementation';
  if (stage === 'VERIFICATION' && contractSkills.includes('verification')) return 'verification';
  const stageSkills = stageSkillsFor(meta);
  if (stageSkills && contractSkills.includes(stageSkills[stage])) return stageSkills[stage];
  if (usesArchitecturalReadiness(meta)) return ARCHITECTURAL_STAGE_SKILLS[stage] ?? null;
  return null;
}

export function stageForSkill(meta, skillId) {
  const workflow = meta.workflow ?? meta.type;
  const writeStages = WRITE_STAGES[workflow] ?? [];
  if (skillId === 'implementation' && writeStages.length) return writeStages[0];
  if (skillId === 'verification' && workflowStagesFor(meta).includes('VERIFICATION')) return 'VERIFICATION';
  const stageSkills = stageSkillsFor(meta);
  if (stageSkills) return Object.entries(stageSkills).find(([, value]) => value === skillId)?.[0] ?? null;
  return null;
}

export function nextStage(type, current) {
  const stages = WORKFLOWS[type];
  if (!stages) throw new Error(`Unknown workflow type: ${type}`);
  const index = stages.indexOf(current);
  if (index < 0) throw new Error(`Stage ${current} is not valid for ${type}`);
  return stages[index + 1] ?? null;
}
