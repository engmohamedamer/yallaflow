// PF-0220: the Ticket Hub in the console. Linked tickets come from local records (works
// offline); a ticket-readiness decision needs a note and an explicit confirmation and is
// recorded as a console decision; future providers are shown but never actionable.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { readYaml } from '../src/core/yaml.js';
import { workspacePath } from '../src/core/workspace.js';
import { newTrackerLink, saveTrackerLink } from '../src/tracker/ledger.js';
import { ensureGateRequested } from '../src/reviews/store.js';
import { createdWork, freshProject, run } from '../test-support/optional.js';

const settings = { provider: 'tracker-api', name: 'Labels', origin: 'https://labels.example.com', writeBack: false };

// A pulled ticket whose configured readiness waits for a person (as inbox pull records it).
async function waitingTicket(root) {
  const id = createdWork(run(root, ['start', 'Ticket L-7: checkout button']).stdout);
  const link = newTrackerLink({ settings, source: { id: 'labels', provider: 'tracker-api' }, ticket: { id: 7, key: 'L-7', title: 'Checkout button', url: null }, claim: null, workId: id });
  link.approval = { kind: 'configured', status: 'needs-human', by: 'yallaflow-bot', at: null, evidence: 'label ready-for-dev', reason: "the readiness marker was set by YallaFlow's own account (yallaflow-bot)" };
  await saveTrackerLink(root, id, link);
  await ensureGateRequested(root, id, 'ticket-readiness');
  return id;
}

test('console: linked tickets from local records, and a ticket-readiness decision with a note and confirmation', async () => {
  const { startConsoleServer } = await import('../src/console/server.js');
  const root = await freshProject();
  const workId = await waitingTicket(root);
  const server = await startConsoleServer({ roots: [root], port: 0, trackerAutoSync: false });
  const readOnly = await startConsoleServer({ roots: [root], port: 0, readOnly: true });
  try {
    const auth = (s) => ({ Authorization: `Bearer ${s.token}` });
    const projectOf = async (s) => (await (await fetch(`${s.url}api/projects`, { headers: auth(s) })).json()).projects[0].id;
    const id = await projectOf(server);
    const linked = await (await fetch(`${server.url}api/p/${id}/tracker/linked`, { headers: auth(server) })).json();
    assert.equal(linked.items.length, 1);
    assert.deepEqual({ work: linked.items[0].workId, source: linked.items[0].source, stage: linked.items[0].stage, decision: linked.items[0].readinessDecision, kind: linked.items[0].approval.kind }, { work: workId, source: 'labels', stage: 'PENDING', decision: 'awaiting_review', kind: 'configured' });

    const decide = (s, pid, body) => fetch(`${s.url}api/p/${pid}/work/${workId}/tracker/readiness`, { method: 'POST', headers: { ...auth(s), Origin: new URL(s.url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await decide(server, id, { decision: 'approve', note: 'Ready.' })).status, 422, 'an explicit confirmation is required');
    assert.equal((await decide(server, id, { decision: 'approve', confirmed: true, note: '' })).status, 422, 'a note is required');
    assert.equal((await decide(server, id, { decision: 'merge', confirmed: true, note: 'x' })).status, 422);
    assert.equal((await decide(readOnly, await projectOf(readOnly), { decision: 'approve', confirmed: true, note: 'Ready.' })).status, 405);
    const ok = await decide(server, id, { decision: 'approve', confirmed: true, note: 'Owner: the label is right, ready for development.' });
    assert.equal(ok.status, 200, await ok.clone().text());
    const reviews = await readYaml(path.join(workspacePath(root), 'work', workId, 'reviews.yaml'));
    assert.equal(reviews.gates['ticket-readiness'].status, 'approved');
    assert.match(JSON.stringify(reviews.gates['ticket-readiness']), /console/);
    assert.equal((await decide(server, id, { decision: 'approve', confirmed: true, note: 'again' })).status, 200, 'a repeated approval is recorded again by Core, never silently changed');
    const after = await (await fetch(`${server.url}api/p/${id}/tracker/linked`, { headers: auth(server) })).json();
    assert.equal(after.items[0].readinessDecision, 'approved');
    assert.equal(run(root, ['route', workId, '--type', 'change', '--scope', 'bounded', '--confidence', 'high', '--reason', 'Checkout fix.'], { ok: false }).status, 0, 'routes after the decision');
  } finally {
    await server.close();
    await readOnly.close();
  }
});

test('console: a decision is refused for a ticket that does not wait for one', async () => {
  const { startConsoleServer } = await import('../src/console/server.js');
  const root = await freshProject();
  const id = createdWork(run(root, ['start', 'Ticket 9']).stdout);
  await saveTrackerLink(root, id, newTrackerLink({ settings, ticket: { id: 9, key: '9', title: 'Nine' }, claim: null, workId: id }));
  const server = await startConsoleServer({ roots: [root], port: 0, trackerAutoSync: false });
  try {
    const auth = { Authorization: `Bearer ${server.token}` };
    const pid = (await (await fetch(`${server.url}api/projects`, { headers: auth })).json()).projects[0].id;
    const response = await fetch(`${server.url}api/p/${pid}/work/${id}/tracker/readiness`, { method: 'POST', headers: { ...auth, Origin: new URL(server.url).origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ decision: 'approve', confirmed: true, note: 'Ready.' }) });
    assert.equal(response.status, 409);
    assert.match(await response.text(), /does not wait for a readiness decision/);
  } finally {
    await server.close();
  }
});

test('the page is the Ticket Hub, with Tickets and Sources tabs and future providers that cannot be used', async () => {
  const app = await readFile(new URL('../resources/console/app.js', import.meta.url), 'utf8');
  assert.match(app, /A\('مركز التذاكر', 'Ticket Hub'\)/);
  assert.doesNotMatch(app, /A\('التذاكر المعتمدة', 'Approved tickets'\)/);
  assert.match(app, /href="#\/tickets\/sources"/);
  for (const name of ['GitHub Issues', 'Jira', 'Azure DevOps Boards', 'GitLab Issues']) assert.ok(app.includes(`'${name}'`), name);
  // A future provider card has a badge and text only: no button, input or link.
  const card = /data-future-provider="\$\{id\}">([\s\S]*?)<\/section>/.exec(app)?.[1] ?? '';
  assert.ok(card.includes('Not available yet'));
  assert.doesNotMatch(card, /<button|<input|<a /);
  assert.match(app, /aria-disabled="true" data-future-provider/);
});
