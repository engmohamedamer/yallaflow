import { TRANSITION_STATES } from '../config.js';
import { createTrackerClient } from '../client.js';

// Tasks Sys and any tracker that speaks the Engineering Tracker Protocol v1 (PF-0216).
// The first TicketSource: a thin shape over tracker/client.js. Approval is enforced by the
// tracker itself (an owner or admin approves; the YallaFlow token cannot), and a claim is
// atomic on the tracker, so only one person or checkout can pick a ticket up.
export const id = 'tracker-api';
export const label = 'Tasks Sys';
export const capabilities = Object.freeze({
  list: true,
  claim: 'atomic',
  comment: true,
  transition: TRANSITION_STATES,
  release: true,
  attachments: 'same-origin',
  readiness: 'enforced',
  actor: true,
  cursor: false
});
// The protocol returns at most 50 tickets per ready list and has no cursor.
export const readyCap = 50;

function client(conn, options = {}) {
  return createTrackerClient(conn.settings, options);
}

export async function listReady(conn, { limit = 25 } = {}, options) {
  return { tickets: await client(conn, options).ready({ limit }), next: null };
}

export async function getTicket(conn, externalId, options) {
  return client(conn, options).task(Number(externalId));
}

function taskOf(raw) {
  return raw?.task && typeof raw.task === 'object' ? raw.task : raw;
}

// Enforced approval: the tracker's own approval field, with who approved and when.
export function readinessOf(_conn, raw) {
  const task = taskOf(raw);
  const approval = task?.approval && typeof task.approval === 'object' && task.approval.at ? task.approval : null;
  return { ready: Boolean(approval), kind: 'enforced', by: approval?.by ?? null, at: approval?.at ?? null, evidence: approval ? 'tracker approval field' : null };
}

export function externalId(raw) {
  return String(taskOf(raw).id);
}

// The board a ticket is on (PF-0211: a project lists and pulls from one board only).
export function scopeOf(raw) {
  const board = taskOf(raw)?.board;
  return board?.id === undefined || board?.id === null ? null : { boardId: Number(board.id), name: board.name ?? null };
}

export function inScope(conn, raw) {
  const scope = scopeOf(raw);
  return Boolean(scope && conn.settings.boardId && scope.boardId === conn.settings.boardId);
}

export async function claim(conn, ticketId, ref, actor, options) {
  return client(conn, options).claim(Number(ticketId), ref, actor);
}

export async function comment(conn, ticketId, body, ref, options) {
  return client(conn, options).comment(Number(ticketId), body, ref);
}

export async function transition(conn, ticketId, ref, state, options) {
  return client(conn, options).transition(Number(ticketId), ref, state);
}

export async function release(conn, ticketId, ref, reason, options) {
  return client(conn, options).release(Number(ticketId), ref, reason);
}
