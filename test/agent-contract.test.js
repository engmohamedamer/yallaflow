// v0.3.6 agent-contract versioning: AGENT.md written by earlier YallaFlow versions is
// detected (never rewritten on detection) and upgraded only by the deliberate,
// idempotent `yallaflow agent refresh`, which preserves user-authored content.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import { workspacePath } from '../src/core/workspace.js';
import { AGENT_CONTRACT_VERSION, agentContractBody, inspectAgentContract, renderAgentContractBlock } from '../src/agent/contract.js';

const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const fixture = (name) => readFile(fileURLToPath(new URL(`./fixtures/agent-contract/${name}`, import.meta.url)), 'utf8');

function run(root, args, expectOk = true) {
  const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });
  if (expectOk) assert.equal(result.status, 0, `${args.join(' ')}: ${result.stderr || result.stdout}`);
  return result;
}

async function workspaceWithAgent(content) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'yallaflow-agent-'));
  run(root, ['init', '--type', 'greenfield']);
  const file = path.join(workspacePath(root), 'AGENT.md');
  if (content !== undefined) await writeFile(file, content);
  return { root, file };
}

test('a new workspace gets a versioned, current agent contract and no warnings', async () => {
  const { root, file } = await workspaceWithAgent();
  const content = await readFile(file, 'utf8');
  assert.match(content, new RegExp(`^<!-- yallaflow-agent-contract:begin version=${AGENT_CONTRACT_VERSION} sha256=[0-9a-f]{64}`));
  assert.match(content, /## Project memory sequence/);
  assert.match(content, /<!-- yallaflow-agent-contract:end -->\n$/);
  assert.equal((await inspectAgentContract(root)).state, 'current');
  assert.doesNotMatch(run(root, ['doctor']).stdout, /AGENT\.md agent contract/);
  assert.doesNotMatch(run(root, ['status']).stdout, /Agent contract:/);
  assert.match(run(root, ['agent', 'status']).stdout, /Agent contract \(\.yallaflow\/AGENT\.md\): current/);
});

for (const [name, label] of [['v0.3.5.md', 'v0.3.5'], ['v0.3.4.md', 'v0.1–v0.3.4']]) {
  test(`an unmodified ${label} AGENT.md is detected read-only and replaced only by refresh`, async () => {
    const legacy = await fixture(name);
    const { root, file } = await workspaceWithAgent(legacy);
    assert.deepEqual(await inspectAgentContract(root), { state: 'legacy-generated', installed: AGENT_CONTRACT_VERSION, legacy: label });

    const doctor = run(root, ['doctor']);
    assert.match(doctor.stdout, new RegExp(`WARN AGENT\\.md agent contract: predates versioned agent contracts \\(unmodified ${label} template\\); run \`yallaflow agent refresh\``));
    assert.match(doctor.stdout, /Workspace healthy\./);
    assert.match(run(root, ['status']).stdout, /Agent contract: predates versioned agent contracts/);
    run(root, ['agent', 'status']);
    run(root, ['agent', 'refresh', '--dry-run']);
    assert.equal(await readFile(file, 'utf8'), legacy); // detection and dry-run never mutate

    assert.match(run(root, ['agent', 'refresh']).stdout, new RegExp(`Did replace the unmodified ${label} generated AGENT\\.md`));
    const refreshed = await readFile(file, 'utf8');
    assert.equal(refreshed, renderAgentContractBlock());
    assert.match(refreshed, /--type uncaptured-artifact/);
    assert.equal((await inspectAgentContract(root)).state, 'current');

    assert.match(run(root, ['agent', 'refresh']).stdout, new RegExp(`already at agent contract v${AGENT_CONTRACT_VERSION}; nothing changed`));
    assert.equal(await readFile(file, 'utf8'), refreshed); // idempotent
  });
}

test('a customized pre-v0.3.6 AGENT.md is never silently replaced; --preserve-existing keeps it verbatim', async () => {
  const custom = `${await fixture('v0.3.5.md')}\n## Team rules\n\nAlways run \`composer test\` before claiming done.\n`;
  const { root, file } = await workspaceWithAgent(custom);
  assert.equal((await inspectAgentContract(root)).state, 'legacy-customized');

  const refused = run(root, ['agent', 'refresh'], false);
  assert.notEqual(refused.status, 0);
  assert.match(refused.stderr, /refusing to replace it silently[\s\S]*--preserve-existing[\s\S]*No files were changed\./);
  assert.equal(await readFile(file, 'utf8'), custom);

  const preview = run(root, ['agent', 'refresh', '--preserve-existing', '--dry-run']);
  assert.match(preview.stdout, /Would install the managed contract and keep the previous content verbatim/);
  assert.equal(await readFile(file, 'utf8'), custom);

  run(root, ['agent', 'refresh', '--preserve-existing']);
  const upgraded = await readFile(file, 'utf8');
  assert.ok(upgraded.startsWith(renderAgentContractBlock()));
  assert.match(upgraded, /## Preserved project instructions/);
  assert.ok(upgraded.includes(custom.trimEnd()));
  assert.equal((await inspectAgentContract(root)).state, 'current');
  run(root, ['agent', 'refresh', '--preserve-existing']);
  assert.equal(await readFile(file, 'utf8'), upgraded); // idempotent
});

test('an outdated managed block is updated in place; content outside the block is untouched', async () => {
  const before = '# Project notes\n\nDeploys happen on Thursdays.\n\n';
  const after = '\n## Local conventions\n\nUse Arabic UI strings from lang/ar.\n';
  const { root, file } = await workspaceWithAgent(`${before}${renderAgentContractBlock(0, '# Old contract\n\nOld rules.\n')}${after}`);
  assert.equal((await inspectAgentContract(root)).state, 'outdated');
  assert.match(run(root, ['doctor']).stdout, new RegExp(`WARN AGENT\\.md agent contract: outdated \\(v0 → v${AGENT_CONTRACT_VERSION}\\)`));
  assert.match(run(root, ['agent', 'refresh']).stdout, /update only the YallaFlow-managed block/);
  assert.equal(await readFile(file, 'utf8'), `${before}${renderAgentContractBlock()}${after}`);
});

test('hand edits inside the managed block are detected and preserved, never overwritten', async () => {
  const block = renderAgentContractBlock().replace('## Core rules', '## Core rules\n\nOur extra rule: never touch billing/.');
  const { root, file } = await workspaceWithAgent(block);
  assert.equal((await inspectAgentContract(root)).state, 'modified');
  assert.notEqual(run(root, ['agent', 'refresh'], false).status, 0);
  assert.equal(await readFile(file, 'utf8'), block);
  run(root, ['agent', 'refresh', '--preserve-existing']);
  const refreshed = await readFile(file, 'utf8');
  assert.match(refreshed, /## Preserved project instructions[\s\S]*Our extra rule: never touch billing\//);
  assert.equal((await inspectAgentContract(root)).state, 'current');
});

test('a contract from a newer YallaFlow is not downgraded', async () => {
  const { root, file } = await workspaceWithAgent(renderAgentContractBlock(AGENT_CONTRACT_VERSION + 1, agentContractBody()));
  const before = await readFile(file, 'utf8');
  const refused = run(root, ['agent', 'refresh'], false);
  assert.match(refused.stderr, /refusing to downgrade/);
  assert.equal(await readFile(file, 'utf8'), before);
});

test('a missing AGENT.md is recreated by refresh', async () => {
  const { root, file } = await workspaceWithAgent();
  await rm(file);
  assert.equal((await inspectAgentContract(root)).state, 'missing');
  run(root, ['agent', 'refresh']);
  assert.equal(await readFile(file, 'utf8'), renderAgentContractBlock());
});

// Contract v2 (v0.3.6): direct classified commands require --scope. Workspaces whose
// AGENT.md carries the real v1 managed block (fixture captured from the v1 template)
// must be detected as outdated and upgraded in place.
test('agent contract (v2+) teaches scope-required direct commands', async () => {
  assert.ok(AGENT_CONTRACT_VERSION >= 2);
  const body = agentContractBody();
  assert.match(body, /yallaflow feature\|bug\|investigate\|change\|refactor\|release\|operation "<title>" --scope <spike\|bounded\|architectural>/);
  assert.match(body, /--scope is required; never guess or default a scope/);
  assert.match(body, /If the type or scope is not already known, use yallaflow start and classify with yallaflow route instead/);
  assert.match(body, /do not force or work around it/);
});

test('a v1 managed contract is reported outdated, read-only, by agent status, status, and doctor', async () => {
  const v1 = await fixture('v1-managed.md');
  assert.match(v1, /^<!-- yallaflow-agent-contract:begin version=1 /);
  const { root, file } = await workspaceWithAgent(v1);
  const v = AGENT_CONTRACT_VERSION;
  assert.deepEqual(await inspectAgentContract(root), { state: 'outdated', installed: v, version: 1 });
  const status = run(root, ['agent', 'status']).stdout;
  assert.match(status, /Agent contract \(\.yallaflow\/AGENT\.md\): outdated/);
  assert.match(status, new RegExp(`Installed package contract: v${v}`));
  assert.match(status, /Workspace contract: v1/);
  assert.match(status, new RegExp(`outdated \\(v1 → v${v}\\); run \`yallaflow agent refresh\``));
  assert.match(run(root, ['doctor']).stdout, new RegExp(`WARN AGENT\\.md agent contract: outdated \\(v1 → v${v}\\)`));
  assert.match(run(root, ['status']).stdout, new RegExp(`Agent contract: outdated \\(v1 → v${v}\\)`));
  run(root, ['agent', 'refresh', '--dry-run']);
  assert.equal(await readFile(file, 'utf8'), v1);
});

test('refresh upgrades a v1 block to the installed contract in place, preserves custom instructions, and is idempotent', async () => {
  const before = '# Team instructions\n\nNever run migrations against production from an agent session.\n\n';
  const after = '\n## Local conventions\n\nArabic UI strings live in lang/ar.\n';
  const { root, file } = await workspaceWithAgent(`${before}${await fixture('v1-managed.md')}${after}`);
  assert.match(run(root, ['agent', 'refresh']).stdout, new RegExp(`update only the YallaFlow-managed block \\(content outside it unchanged\\) \\(agent contract v${AGENT_CONTRACT_VERSION}\\)`));
  const upgraded = await readFile(file, 'utf8');
  assert.equal(upgraded, `${before}${renderAgentContractBlock()}${after}`);
  assert.match(upgraded, /--scope is required; never guess or default a scope/);
  assert.equal((await inspectAgentContract(root)).state, 'current');
  assert.match(run(root, ['agent', 'refresh']).stdout, new RegExp(`already at agent contract v${AGENT_CONTRACT_VERSION}; nothing changed`));
  assert.equal(await readFile(file, 'utf8'), upgraded);
});

test('a hand-edited v1 block is still never overwritten without --preserve-existing', async () => {
  const edited = (await fixture('v1-managed.md')).replace('## Core rules', '## Core rules\n\nTeam rule: billing/ is off-limits.');
  const { root, file } = await workspaceWithAgent(edited);
  assert.equal((await inspectAgentContract(root)).state, 'modified');
  assert.notEqual(run(root, ['agent', 'refresh'], false).status, 0);
  assert.equal(await readFile(file, 'utf8'), edited);
  run(root, ['agent', 'refresh', '--preserve-existing']);
  const refreshed = await readFile(file, 'utf8');
  assert.ok(refreshed.startsWith(renderAgentContractBlock()));
  assert.match(refreshed, /## Preserved project instructions[\s\S]*Team rule: billing\/ is off-limits\./);
});

test('the installed CLI refuses to downgrade a newer contract', async () => {
  const newer = AGENT_CONTRACT_VERSION + 1;
  const { root, file } = await workspaceWithAgent(renderAgentContractBlock(newer, agentContractBody()));
  const before = await readFile(file, 'utf8');
  assert.equal((await inspectAgentContract(root)).state, 'newer');
  assert.match(run(root, ['agent', 'refresh'], false).stderr, new RegExp(`newer YallaFlow contract \\(v${newer}\\); refusing to downgrade it to v${AGENT_CONTRACT_VERSION}`));
  assert.equal(await readFile(file, 'utf8'), before);
});

// Contract v3 (v0.3.7): legacy context reconciliation, state ownership, fresh-agent
// brief. The fixture is the exact v2 managed block v0.3.6 generated (a YaSchools-style
// workspace upgraded to v0.3.6), which must upgrade in place.
test('agent contract (v3+) teaches reconciliation, immutable history, and state ownership', async () => {
  assert.ok(AGENT_CONTRACT_VERSION >= 3);
  const body = agentContractBody();
  assert.match(body, /not canonical current truth until it is reconciled; migration is not reconciliation/);
  assert.match(body, /never on wording similarity alone; do not semantically merge facts/);
  assert.match(body, /new, merge-with, reconfirms, supersedes, disputes, skip \(with a reason\), or limitation/);
  assert.match(body, /leave the candidate undecided and record a question/);
  assert.match(body, /never rewrite historical work \(baseline\.yaml, knowledge\.yaml, earlier work\.md\)/);
  assert.match(body, /Never edit YallaFlow-owned structured or history state directly when a supported command exists/);
  for (const file of ['meta.yaml', 'progress.yaml', 'knowledge.yaml', 'reviews.yaml', 'baseline.yaml', 'discovery.yaml', 'reconciliation.yaml', 'context/index.yaml', 'evidence/']) {
    assert.ok(body.includes(file), `contract names CLI-owned ${file}`);
  }
  assert.match(body, /run yallaflow brief first/);
  assert.match(body, /merge-with collapses two or more legacy candidates that are the same statement into one canonical fact \(its target is another RC-#### candidate\)/);
  assert.match(body, /reconfirms records one more historical observation of a truth already represented/);
  assert.match(body, /Relate a candidate to an existing CTX fact with reconfirms, supersedes, or disputes, never merge-with/);
});

test('a real v0.3.6 (v2) managed block upgrades to the installed contract in place and keeps project text', async () => {
  const v2 = await fixture('v2-managed.md');
  assert.match(v2, /^<!-- yallaflow-agent-contract:begin version=2 /);
  const extra = '\n## YaSchools notes\n\nCodeception runs from the repository root.\n';
  const { root, file } = await workspaceWithAgent(`${v2}${extra}`);
  assert.deepEqual(await inspectAgentContract(root), { state: 'outdated', installed: AGENT_CONTRACT_VERSION, version: 2 });
  assert.match(run(root, ['doctor']).stdout, new RegExp(`WARN AGENT\\.md agent contract: outdated \\(v2 → v${AGENT_CONTRACT_VERSION}\\)`));
  run(root, ['agent', 'refresh']);
  assert.equal(await readFile(file, 'utf8'), `${renderAgentContractBlock()}${extra}`);
  assert.equal((await inspectAgentContract(root)).state, 'current');
});

// Contract v4 (v0.3.8): delivery convergence — requirement identity, evidence-backed
// convergence (verification ≠ review ≠ convergence), change impact. The fixture is the
// exact v3 managed block v0.3.7 generated, which must upgrade in place.
test('agent contract v4+ teaches requirement identity, convergence, and change impact', async () => {
  assert.ok(AGENT_CONTRACT_VERSION >= 4);
  const body = agentContractBody();
  assert.match(body, /## Delivery intent and convergence sequence/);
  assert.match(body, /Verification asks whether the recorded technical checks pass; code review asks whether the implementation is technically acceptable; convergence asks whether the delivered implementation satisfies the approved requirements and acceptance criteria/);
  assert.match(body, /yallaflow requirement record <work-id> --file <requirements\.json>/);
  assert.match(body, /satisfied, partial, missing, or contradicts/);
  assert.match(body, /accepted \(with a reason\) or removed/);
  assert.match(body, /never invent intent the user did not express/);
  assert.match(body, /yallaflow impact assess <work-id> --file <impact\.json>/);
  assert.match(body, /work-delivery records, not project facts/);
  for (const file of ['requirements.yaml', 'convergence.yaml', 'impact.yaml']) assert.ok(body.includes(file), `contract names CLI-owned ${file}`);
});

test('a real v0.3.7 (v3) managed block upgrades to the current contract in place and keeps project text', async () => {
  const v3 = await fixture('v3-managed.md');
  assert.match(v3, /^<!-- yallaflow-agent-contract:begin version=3 /);
  const extra = '\n## Project notes\n\nRun the PHP suite with composer test.\n';
  const { root, file } = await workspaceWithAgent(`${v3}${extra}`);
  assert.deepEqual(await inspectAgentContract(root), { state: 'outdated', installed: AGENT_CONTRACT_VERSION, version: 3 });
  assert.match(run(root, ['upgrade', 'plan']).stdout, /Refresh the Agent Contract/);
  run(root, ['agent', 'refresh']);
  assert.equal(await readFile(file, 'utf8'), `${renderAgentContractBlock()}${extra}`);
  assert.equal((await inspectAgentContract(root)).state, 'current');
});

test('v0.3.9: agent contract v5 teaches Brownfield onboarding, the app-code vs read-only distinction, documents, NEEDS CARE, and Git-free freshness', async () => {
  assert.ok(AGENT_CONTRACT_VERSION >= 5);
  const body = agentContractBody();
  assert.match(body, /## Brownfield onboarding sequence/);
  assert.doesNotMatch(body, /## Brownfield baseline sequence/);
  assert.match(body, /yallaflow inspect gives a bounded, read-only repository inventory/);
  // Refinement D: "do not change application code" is not "read-only".
  assert.match(body, /"Do not change application code" and "read-only \/ do not write anything" are different instructions/);
  assert.match(body, /onboarding YallaFlow workspace writes are authorized and need no further permission: yallaflow baseline start, registering material documents with yallaflow intake add, completing the repository-baseline checkpoint, and yallaflow baseline draft/);
  assert.match(body, /explicitly asks for a completely read-only or no-write operation, do not mutate \.yallaflow either/);
  // v7 (v0.3.10-internal.3): approval stays the developer's; the Agent records an explicit approval only.
  assert.match(body, /Approval is the developer's decision, never yours: only when they explicitly approve it in the conversation \(for example they reply "Approve"\) record it with yallaflow baseline approve <work-id> --note/);
  assert.match(body, /Never infer approval from silence, a general "ok", or an instruction to get on with other work/);
  // Material documents (M3).
  assert.match(body, /yallaflow intake add <baseline-work-id> <path> and read its extracted text with yallaflow source show SRC-#### --content/);
  assert.match(body, /A document is evidence of what the document says, not proof of what the code does/);
  // Durable vs transient, freshness without Git, NEEDS CARE (M5/M4).
  assert.match(body, /Transient runtime state .* is never a durable fact/);
  assert.match(body, /SHA-256 content hash, which works without Git/);
  assert.match(body, /UNKNOWN means there is no verification point .* and does not mean stale/);
  assert.match(body, /NEEDS CARE: facts that are unresolved, disputed, MAY_BE_STALE, or STALE_EVIDENCE/);
  assert.match(body, /It is not a risk list/);
});

test('v0.3.9: a real v0.3.8 (v4) managed block is reported outdated, never rewritten on read, and upgrades to v5 only on explicit refresh', async () => {
  const v4 = await fixture('v4-managed.md');
  assert.match(v4, /^<!-- yallaflow-agent-contract:begin version=4 /);
  const extra = '\n## Project notes\n\nKeep this text.\n';
  const { root, file } = await workspaceWithAgent(`${v4}${extra}`);
  assert.deepEqual(await inspectAgentContract(root), { state: 'outdated', installed: AGENT_CONTRACT_VERSION, version: 4 });
  for (const args of [['brief'], ['status'], ['doctor'], ['upgrade', 'status'], ['upgrade', 'plan'], ['agent', 'status'], ['inspect']]) run(root, args);
  assert.equal(await readFile(file, 'utf8'), `${v4}${extra}`, 'read commands never rewrite AGENT.md');
  run(root, ['agent', 'refresh']);
  assert.equal(await readFile(file, 'utf8'), `${renderAgentContractBlock()}${extra}`);
  assert.equal((await inspectAgentContract(root)).state, 'current');
});

// PF-0228 (owner-approved recommendation A from PF-0226): agents name work items by the ID a
// command printed, never a guessed one, and do not lean on the shared active item.
test('agent contract: work item identity — capture the printed ID, never guess, name the item when sessions share a checkout', async () => {
  const { agentContractBody } = await import('../src/agent/contract.js');
  const body = agentContractBody();
  assert.match(body, /Work item identity\. Every command that creates a work item \(yallaflow start, the direct classified commands, file intake, intake ticket, inbox pull\) prints its ID/);
  assert.match(body, /Capture that exact ID and pass it explicitly to every later command for the item/);
  assert.match(body, /Never guess or derive a work item ID/);
  assert.match(body, /The checkout's active work item is shared by every session in that checkout/);
  assert.match(body, /record a ruling on that item that explains the mistaken write; never edit its records by hand/);
});
