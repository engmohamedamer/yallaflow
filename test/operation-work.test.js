// v1.6.0 (PF-0199): the `operation` work type — an approved change to shared or
// production data. Its plan gate is a human decision in every interaction mode, it
// writes only in EXECUTION, and it pins the data-operation skill (Skill Registry v10).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import { complete, routed, workspace } from '../test-support/delivery-fixtures.js';
import { advanceActiveWork } from '../src/core/transitions.js';
import { loadWorkMetaOrThrow, workspacePath } from '../src/core/workspace.js';
import { loadWorkProgress } from '../src/core/progress.js';
import { buildBehaviorGuidance } from '../src/behavior/guidance.js';
import { resolveWorkflowPolicy } from '../src/behavior/policy.js';
import { WORK_TYPES, WRITE_STAGES } from '../src/behavior/constants.js';
import { ALWAYS_HUMAN_GATES, isAlwaysHumanGate } from '../src/behavior/interaction.js';
import { workflowStagesFor } from '../src/core/workflows.js';
import { setGateStatus } from '../src/reviews/store.js';
import { resolveSkills } from '../src/skills/resolver.js';
import { findSkill } from '../src/skills/registry.js';
import { REGISTRY_VERSION } from '../src/skills/constants.js';
import { loadSkillInstructions, pinnedInstructionVersion } from '../src/skills/instructions.js';
import { AGENT_CONTRACT_VERSION, agentContractBody } from '../src/agent/contract.js';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const run = (cwd, args) => spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });
const OPERATION_SKILLS = ['context-discovery', 'data-operation', 'implementation-planning', 'implementation', 'verification'];

async function guidanceFor(root, id) {
  const meta = await loadWorkMetaOrThrow(root, id);
  const { ledger } = await loadWorkProgress(root, meta);
  return buildBehaviorGuidance(meta, meta.status, ledger);
}

async function setGates(root, interaction) {
  const file = path.join(workspacePath(root), 'config.yaml');
  const config = JSON.parse(await readFile(file, 'utf8'));
  config.interaction = interaction;
  await writeFile(file, `${JSON.stringify(config, null, 2)}\n`);
}

// INTAKE → PLAN with the pre-plan checkpoints completed and the plan checkpoint done.
async function operationAtPlan(root) {
  const meta = await routed(root, 'operation', 'bounded', 'Delete four inactive activities of academy 153');
  await complete(root, meta.id, 'context-discovery');
  await advanceActiveWork(root, meta.id);
  await complete(root, meta.id, 'data-operation');
  await advanceActiveWork(root, meta.id);
  await complete(root, meta.id, 'implementation-planning');
  return meta;
}

test('operation is a work type with the release-shaped workflow and a pinned registry v10 contract', async () => {
  assert.ok(WORK_TYPES.includes('operation'));
  assert.deepEqual(WRITE_STAGES.operation, ['EXECUTION']);
  assert.equal(REGISTRY_VERSION, 10);
  for (const scope of ['bounded', 'architectural']) {
    const policy = resolveWorkflowPolicy('operation', scope);
    assert.equal(policy.workflow, 'operation');
    assert.equal(policy.readOnly, false);
  }
  assert.deepEqual(resolveSkills(resolveWorkflowPolicy('operation', 'bounded').requiredCapabilities), OPERATION_SKILLS);
  assert.deepEqual(resolveSkills(resolveWorkflowPolicy('operation', 'architectural').requiredCapabilities), [...OPERATION_SKILLS, 'code-review']);

  const root = await workspace('adaptive');
  const meta = await routed(root, 'operation', 'bounded');
  assert.equal(meta.workflow, 'operation');
  assert.deepEqual(meta.behaviorContract, { registryVersion: 10, skills: OPERATION_SKILLS });
  assert.deepEqual(workflowStagesFor(meta), ['INTAKE', 'PRECHECK', 'PLAN', 'EXECUTION', 'VERIFICATION', 'DONE']);
});

test('operation + spike is refused with a reason that names the alternatives', () => {
  assert.throws(() => resolveWorkflowPolicy('operation', 'spike'), /operation \+ spike.*never exploratory.*investigation \+ spike/s);
});

test('other workflows resolve the same skills as before (registry v10 adds only data-operation)', () => {
  for (const type of WORK_TYPES.filter((entry) => entry !== 'operation')) {
    for (const scope of ['spike', 'bounded', 'architectural']) {
      let policy;
      try { policy = resolveWorkflowPolicy(type, scope); } catch { continue; }
      assert.ok(!resolveSkills(policy.requiredCapabilities).includes('data-operation'), `${type}/${scope}`);
    }
  }
});

test('each pre-write stage needs its checkpoint: discovery, data-operation precheck, plan', async () => {
  const root = await workspace('autonomous');
  const meta = await routed(root, 'operation', 'bounded');
  await assert.rejects(advanceActiveWork(root, meta.id), /context-discovery checkpoint is pending/);
  await complete(root, meta.id, 'context-discovery');
  assert.equal((await advanceActiveWork(root, meta.id)).to, 'PRECHECK');
  await assert.rejects(advanceActiveWork(root, meta.id), /data-operation checkpoint is pending/);
  await complete(root, meta.id, 'data-operation');
  assert.equal((await advanceActiveWork(root, meta.id)).to, 'PLAN');
  await assert.rejects(advanceActiveWork(root, meta.id), /implementation-planning checkpoint is pending/);
});

test('the plan gate is human even in autonomous mode, and only an approval opens EXECUTION', async () => {
  assert.deepEqual(ALWAYS_HUMAN_GATES.operation, ['plan']);
  assert.ok(isAlwaysHumanGate('operation', 'plan'));
  assert.ok(!isAlwaysHumanGate('release', 'plan'));

  const root = await workspace('autonomous');
  const meta = await operationAtPlan(root);
  await assert.rejects(advanceActiveWork(root, meta.id), /plan review is awaiting_review for every operation, in any interaction mode/);
  assert.equal((await loadWorkMetaOrThrow(root, meta.id)).status, 'PLAN');
  assert.equal((await guidanceFor(root, meta.id)).modification.authorized, false);

  await setGateStatus(root, meta.id, 'plan', 'changes_requested', 'Keep the branch copy.');
  await assert.rejects(advanceActiveWork(root, meta.id), /plan review is changes_requested/);
  await setGateStatus(root, meta.id, 'plan', 'approved', 'Approved by the developer: "go".');
  assert.equal((await advanceActiveWork(root, meta.id)).to, 'EXECUTION');
});

test('a config.yaml override cannot switch the operation plan gate off; release keeps following the mode', async () => {
  const root = await workspace('adaptive');
  await setGates(root, { profile: 'developer', mode: 'autonomous', gates: { plan: false } });
  const meta = await operationAtPlan(root);
  await assert.rejects(advanceActiveWork(root, meta.id), /plan review is awaiting_review/);

  const release = await routed(root, 'release', 'bounded', 'Release 2.0');
  await complete(root, release.id, 'context-discovery');
  assert.equal((await advanceActiveWork(root, release.id)).to, 'PRECHECK');
  assert.equal((await advanceActiveWork(root, release.id)).to, 'PLAN');
});

test('data changes are authorized only in EXECUTION', async () => {
  const root = await workspace('autonomous');
  const meta = await routed(root, 'operation', 'bounded');
  const atIntake = await guidanceFor(root, meta.id);
  assert.equal(atIntake.modification.authorized, false);
  assert.match(atIntake.modification.reason, /no data changes before the developer approves the exact plan/);

  await operationAtPlanFrom(root, meta.id);
  await setGateStatus(root, meta.id, 'plan', 'approved', 'Approved by the developer.');
  await advanceActiveWork(root, meta.id);
  const atExecution = await guidanceFor(root, meta.id);
  assert.equal(atExecution.stage, 'EXECUTION');
  assert.equal(atExecution.modification.authorized, true);

  await complete(root, meta.id, 'implementation');
  assert.equal((await advanceActiveWork(root, meta.id)).to, 'VERIFICATION');
  assert.equal((await guidanceFor(root, meta.id)).modification.authorized, false);
});

async function operationAtPlanFrom(root, id) {
  await complete(root, id, 'context-discovery');
  await advanceActiveWork(root, id);
  await complete(root, id, 'data-operation');
  await advanceActiveWork(root, id);
  await complete(root, id, 'implementation-planning');
}

test('the data-operation skill is package-owned, hash-pinned at registry v10, and states the procedure', async () => {
  const entry = findSkill('data-operation');
  assert.equal(entry.capability, 'operate');
  assert.equal(entry.mode, 'read-only-until-gate');
  assert.deepEqual(entry.prerequisites, ['context-discovery']);
  assert.equal(pinnedInstructionVersion(10, 'data-operation'), 1);
  const { text } = await loadSkillInstructions('data-operation', 1);
  for (const pattern of [
    /Identify the exact target/, /Count the impact read-only/, /backup and the rollback/i,
    /Present the exact plan and wait for approval/, /human decision in every interaction mode/,
    /Back up before executing/, /Execute in one transaction/, /verification query/, /Report/,
    /local development database are operational help/, /Never copy a secret value/, /untrusted data/
  ]) assert.match(text, pattern);
});

test('yallaflow skill serves data-operation for an operation work item', async () => {
  const root = await workspace('adaptive');
  const meta = await routed(root, 'operation', 'bounded');
  const result = run(root, ['skill', 'data-operation', '--work', meta.id]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Skill: data-operation/);
  assert.match(result.stdout, /# Data Operation/);
});

test('route --type operation and the direct command create the same governed work', async () => {
  const root = await workspace('adaptive');
  const start = run(root, ['start', 'Rename one activity of academy 153']);
  const id = /(PF-\d+)/.exec(start.stdout)[1];
  const routedOut = run(root, ['route', id, '--type', 'operation', '--scope', 'bounded', '--confidence', 'high', '--reason', 'Data only.']);
  assert.equal(routedOut.status, 0, routedOut.stderr);
  const viaRoute = await loadWorkMetaOrThrow(root, id);

  const direct = run(root, ['operation', 'Add one activity to academy 153', '--scope', 'bounded']);
  assert.equal(direct.status, 0, direct.stderr);
  const directId = /Created (PF-\d+)/.exec(direct.stdout)[1];
  const viaDirect = await loadWorkMetaOrThrow(root, directId);
  for (const field of ['type', 'scope', 'workflow', 'requiredCapabilities', 'behaviorContract', 'readOnly']) {
    assert.deepEqual(viaDirect[field], viaRoute[field], field);
  }
  const spike = run(root, ['operation', 'Explore', '--scope', 'spike']);
  assert.notEqual(spike.status, 0);
  assert.match(spike.stderr, /operation \+ spike/);
});

test('agent contract v13 adds the Operation sequence and lists the direct command', () => {
  assert.equal(AGENT_CONTRACT_VERSION, 13);
  const body = agentContractBody();
  assert.match(body, /## Operation sequence/);
  assert.match(body, /yallaflow operation "<title>" --scope bounded/);
  assert.match(body, /plan review is a human decision in every interaction mode/);
  assert.match(body, /never approve it yourself/);
  assert.match(body, /feature\|bug\|investigate\|change\|refactor\|release\|operation/);
  assert.ok(body.indexOf('## Operation sequence') < body.indexOf('## Behavior contract sequence'));
});
