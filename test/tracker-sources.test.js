// PF-0216: ticket sources. The Inbox reaches a tracker only through a source module; a write
// the source cannot do is refused in plain words, never emulated.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES, connectionFor, requireCapability, sourceById } from '../src/tracker/sources/index.js';
import { normalizeTrackerConfig } from '../src/tracker/config.js';

test('the registry names Tasks Sys with enforced approval and an atomic claim', () => {
  assert.deepEqual(Object.keys(SOURCES), ['tracker-api', 'jira']);
  const source = sourceById('tracker-api');
  assert.equal(source.label, 'Tasks Sys');
  assert.equal(source.capabilities.readiness, 'enforced');
  assert.equal(source.capabilities.claim, 'atomic');
  assert.equal(source.readyCap, 50);
  assert.throws(() => sourceById('github'), (error) => error.code === 'TRACKER_PROVIDER_UNKNOWN');
});

test('readiness, identity and scope come from the tracker payload', () => {
  const source = sourceById('tracker-api');
  const conn = connectionFor(normalizeTrackerConfig({ baseUrl: 'https://tasks.example.com', boardId: 2 }));
  const approved = { task: { id: 420, board: { id: 2, name: 'Payments' }, approval: { by: 'Sara', at: '2026-12-01T10:00:00Z' } } };
  assert.deepEqual(source.readinessOf(conn, approved), { ready: true, kind: 'enforced', by: 'Sara', at: '2026-12-01T10:00:00Z', evidence: 'tracker approval field' });
  assert.equal(source.readinessOf(conn, { task: { id: 1, approval: null } }).ready, false);
  assert.equal(source.externalId(approved), '420');
  assert.equal(source.inScope(conn, approved), true);
  assert.equal(source.inScope(conn, { task: { id: 9, board: { id: 3 } } }), false);
  assert.equal(source.inScope(conn, { task: { id: 9 } }), false, 'a ticket with no board is never in scope');
});

test('a missing capability is refused with a plain reason', () => {
  const limited = { label: 'Example', capabilities: { comment: true, transition: ['in_review'], release: false } };
  assert.equal(requireCapability(limited, 'comment'), true);
  assert.doesNotThrow(() => requireCapability(limited, 'transition', 'in_review'));
  assert.throws(() => requireCapability(limited, 'transition', 'done'), (error) => error.code === 'TRACKER_NOT_SUPPORTED' && /Example does not support transition to done/.test(error.message));
  assert.throws(() => requireCapability(limited, 'release'), (error) => error.code === 'TRACKER_NOT_SUPPORTED');
});
