// PF-0219: enforced approval vs configured readiness. A configured marker is never treated as
// an approval; when YallaFlow's own account set it, or nobody is known to have set it, or the
// project asks every time, a person confirms readiness inside YallaFlow before routing.
// The configured source here is a test stand-in registered through the test seam; no
// configured provider ships yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { readYaml, writeYaml } from '../src/core/yaml.js';
import { workspacePath } from '../src/core/workspace.js';
import { decideReadiness, describeReadiness } from '../src/tracker/readiness.js';
import { registerSource } from '../src/tracker/sources/index.js';
import { inboxPullCommand } from '../src/commands/inbox.js';
import { freshProject, run } from '../test-support/optional.js';

test('decideReadiness: enforced, accepted, needs-human and not-ready', () => {
  const enforced = { ready: true, kind: 'enforced', by: 'Sara', at: '2026-12-01T10:00:00Z', evidence: 'tracker approval field' };
  assert.equal(decideReadiness({ readiness: enforced }).status, 'enforced');
  assert.equal(decideReadiness({ readiness: { ...enforced, ready: false } }).status, 'not-ready');
  const label = { ready: true, kind: 'configured', by: 'omar-h', at: '2026-12-01T09:00:00Z', evidence: 'label ready-for-dev' };
  assert.equal(decideReadiness({ readiness: label, automationActor: 'yallaflow-bot' }).status, 'accepted');
  const self = decideReadiness({ readiness: { ...label, by: 'YallaFlow-Bot' }, automationActor: 'yallaflow-bot' });
  assert.equal(self.status, 'needs-human');
  assert.match(self.reason, /YallaFlow's own account/);
  assert.equal(decideReadiness({ readiness: { ...label, by: null } }).status, 'needs-human', 'no actor, no acceptance');
  assert.equal(decideReadiness({ readiness: label, policy: 'human-in-yallaflow' }).status, 'needs-human');
  assert.equal(decideReadiness({ readiness: { ...label, ready: false } }).status, 'not-ready');
  assert.doesNotMatch(describeReadiness(decideReadiness({ readiness: label })), /Approved/);
  assert.match(describeReadiness(decideReadiness({ readiness: label })), /configured rule, not an approval: set by omar-h/);
  assert.match(describeReadiness(decideReadiness({ readiness: enforced })), /^Approved for development: Sara/);
});

// A stand-in for a future provider whose readiness is a label: Tasks Sys-shaped payloads,
// read-only (no claim or write-back), and an automation account named yallaflow-bot.
function labelSource(tickets) {
  const taskOf = (raw) => raw.task ?? raw;
  return {
    id: 'test-labels',
    label: 'Test Labels',
    capabilities: { list: true, claim: false, comment: false, transition: false, release: false, attachments: false, readiness: 'configured', actor: true, cursor: false },
    readyCap: 50,
    async resolveSettings(entry) {
      return { provider: 'test-labels', name: entry.name ?? 'Labels', origin: new URL(entry.baseUrl).origin, baseUrl: entry.baseUrl, boardId: entry.boardId ?? null, writeBack: false, doneState: 'in_review' };
    },
    hasCredential: () => true,
    async whoami() { return 'yallaflow-bot'; },
    async listReady() { return { tickets: [...tickets.values()].map((task) => task), next: null }; },
    async getTicket(_conn, id) { return { task: tickets.get(Number(id)) }; },
    readinessOf(_conn, raw) {
      const task = taskOf(raw);
      return { ready: task.labels.includes('ready-for-dev'), kind: 'configured', by: task.labeledBy ?? null, at: task.labeledAt ?? null, evidence: 'label ready-for-dev' };
    },
    externalId: (raw) => String(taskOf(raw).id),
    scopeOf: (raw) => ({ boardId: taskOf(raw).board.id }),
    inScope: (conn, raw) => taskOf(raw).board.id === conn.settings.boardId
  };
}

function labelTicket(id, extra = {}) {
  return { id, key: `L-${id}`, title: `Label ticket ${id}`, board: { id: 5, name: 'Labels' }, labels: ['ready-for-dev'], labeledBy: 'omar-h', labeledAt: '2026-12-01T09:00:00Z', is_archived: false, claim: null, approval: null, description: 'Fix the checkout button.', comments: [], attachments: [], ...extra };
}

async function pull(root, ticket, source = 'labels') {
  const lines = [];
  const log = console.log;
  const cwd = process.cwd();
  console.log = (...args) => lines.push(args.join(' '));
  process.chdir(root);
  process.exitCode = undefined;
  try {
    await inboxPullCommand(String(ticket), { json: true, source });
  } finally {
    console.log = log;
    process.chdir(cwd);
  }
  const failed = process.exitCode === 1;
  process.exitCode = undefined;
  return { failed, json: JSON.parse(lines.join('\n')) };
}

const routeArgs = (id) => ['route', id, '--type', 'change', '--scope', 'bounded', '--confidence', 'high', '--reason', 'Checkout fix.'];

test('configured readiness: a human-set label is accepted without being called approved; an automation-set or unknown marker waits for a person', async () => {
  const tickets = new Map([[11, labelTicket(11)], [12, labelTicket(12, { labeledBy: 'yallaflow-bot' })], [13, labelTicket(13, { labeledBy: null, labeledAt: null })], [14, labelTicket(14, { labels: ['triage'] })]]);
  const unregister = registerSource(labelSource(tickets));
  try {
    const root = await freshProject();
    const file = path.join(workspacePath(root), 'config.yaml');
    const config = await readYaml(file);
    config.requirements = { sources: [{ id: 'labels', provider: 'test-labels', baseUrl: 'https://labels.example.com', scope: { boardId: 5 }, readiness: { kind: 'configured', approval: 'actor-evidence' } }] };
    await writeYaml(file, config);

    // A label set by a named person: accepted, recorded as configured readiness, no gate.
    const human = await pull(root, 11);
    assert.equal(human.failed, false, JSON.stringify(human.json));
    assert.deepEqual(human.json.pulled.readiness, { kind: 'configured', status: 'accepted', by: 'omar-h', reason: null });
    assert.equal(human.json.pulled.claimed, false, 'no claim capability, nothing claimed');
    const humanWork = human.json.pulled.work;
    const humanLink = await readYaml(path.join(workspacePath(root), 'work', humanWork, 'tracker.json'));
    assert.deepEqual({ kind: humanLink.approval.kind, status: humanLink.approval.status, by: humanLink.approval.by }, { kind: 'configured', status: 'accepted', by: 'omar-h' });
    const sourceText = await readFile(path.join(workspacePath(root), 'sources', human.json.pulled.source, 'extracted.txt'), 'utf8');
    assert.match(sourceText, /Ready for development \(configured rule, not an approval\): set by omar-h/);
    assert.doesNotMatch(sourceText, /Approved for development/);
    assert.equal(run(root, routeArgs(humanWork), { ok: false }).status, 0, 'routes normally');

    // A label YallaFlow's own account set, and one with no known actor: a person must confirm.
    for (const [ticket, reason] of [[12, /own account \(yallaflow-bot\)/], [13, /does not say who set/]]) {
      const waiting = await pull(root, ticket);
      assert.equal(waiting.failed, false, JSON.stringify(waiting.json));
      assert.equal(waiting.json.pulled.readiness.status, 'needs-human');
      assert.match(waiting.json.pulled.readiness.reason, reason);
      const workId = waiting.json.pulled.work;
      if (ticket === 13) {
        const text = await readFile(path.join(workspacePath(root), 'sources', waiting.json.pulled.source, 'extracted.txt'), 'utf8');
        assert.match(text, /set by an unknown account/);
        assert.match(text, /the tracker gave no time; the pull time is shown/);
      }
      const reviews = await readYaml(path.join(workspacePath(root), 'work', workId, 'reviews.yaml'));
      assert.equal(reviews.gates['ticket-readiness'].status, 'awaiting_review');
      const refused = run(root, routeArgs(workId), { ok: false });
      assert.notEqual(refused.status, 0);
      assert.match(refused.stderr, /A person confirms it is ready for development: yallaflow approve .* --stage ticket-readiness/);
      assert.match(run(root, ['guide', workId]).stdout, /BLOCKER:[\s\S]*ticket-readiness/);
      run(root, ['approve', workId, '--stage', 'ticket-readiness', '--note', 'Owner: yes, this is ready for development.']);
      assert.equal(run(root, routeArgs(workId), { ok: false }).status, 0, 'routes after the person decided');
    }

    // A ticket whose label does not match the rule is refused before anything is created.
    const notReady = await pull(root, 14);
    assert.equal(notReady.failed, true);
    assert.equal(notReady.json.error.code, 'not_ready');
  } finally {
    unregister();
  }
});

test('human-in-yallaflow policy: every configured ticket waits for a person, even with a human actor', async () => {
  const unregister = registerSource(labelSource(new Map([[21, labelTicket(21)]])));
  try {
    const root = await freshProject();
    const file = path.join(workspacePath(root), 'config.yaml');
    const config = await readYaml(file);
    config.requirements = { sources: [{ id: 'labels', provider: 'test-labels', baseUrl: 'https://labels.example.com', scope: { boardId: 5 }, readiness: { kind: 'configured', approval: 'human-in-yallaflow' } }] };
    await writeYaml(file, config);
    const result = await pull(root, 21);
    assert.equal(result.json.pulled.readiness.status, 'needs-human');
    assert.match(result.json.pulled.readiness.reason, /confirm every ticket/);
    assert.notEqual(run(root, routeArgs(result.json.pulled.work), { ok: false }).status, 0);
  } finally {
    unregister();
  }
});
