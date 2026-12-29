// Ticket readiness (PF-0219). Two kinds, never confused:
//   enforced    the tracker itself decides who may approve, and YallaFlow's token cannot
//               (Tasks Sys). Recorded as an approval, with who and when.
//   configured  a status, label or field the project chose. It is readiness, not an
//               approval: it is recorded with its actor and evidence and never called
//               "approved".
// YallaFlow and its agents never approve their own work. A configured ticket needs a
// person's ticket-readiness decision inside YallaFlow when the policy asks for it every
// time (human-in-yallaflow), when the marker was set by the automation identity, or when no
// trustworthy actor is known.
export const READINESS_KINDS = Object.freeze(['enforced', 'configured']);
export const READINESS_POLICIES = Object.freeze(['actor-evidence', 'human-in-yallaflow']);
export const DEFAULT_READINESS_POLICY = 'actor-evidence';
export const TICKET_READINESS_GATE = 'ticket-readiness';

function same(a, b) {
  return typeof a === 'string' && typeof b === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase();
}

// readiness: a source's readinessOf() answer {ready, kind, by, at, evidence}.
// policy: the source entry's readiness.approval (configured only).
// automationActor: the account YallaFlow uses on that tracker (source whoami), or null.
// → {status: not-ready | enforced | accepted | needs-human, kind, by, at, evidence, reason}
export function decideReadiness({ readiness, policy = DEFAULT_READINESS_POLICY, automationActor = null } = {}) {
  const kind = readiness?.kind === 'configured' ? 'configured' : 'enforced';
  const base = { kind, by: readiness?.by ?? null, at: readiness?.at ?? null, evidence: readiness?.evidence ?? null };
  if (!readiness?.ready) return { ...base, status: 'not-ready', reason: kind === 'enforced' ? 'not approved for development in the tracker' : 'the configured readiness rule does not match' };
  if (kind === 'enforced') return { ...base, status: 'enforced', reason: null };
  if (policy === 'human-in-yallaflow') return { ...base, status: 'needs-human', reason: 'this project asks a person to confirm every ticket in YallaFlow' };
  if (!base.by) return { ...base, status: 'needs-human', reason: 'the tracker does not say who set the readiness marker' };
  if (readiness.own === true) return { ...base, status: 'needs-human', reason: `the readiness marker was set by YallaFlow's own account (${base.by ?? automationActor ?? 'this account'})` };
  if (automationActor && same(base.by, automationActor)) return { ...base, status: 'needs-human', reason: `the readiness marker was set by YallaFlow's own account (${automationActor})` };
  return { ...base, status: 'accepted', reason: null };
}

// One line for people: an approval only when the tracker enforced it.
export function describeReadiness(decision) {
  if (!decision) return null;
  if (decision.kind === 'enforced') return decision.by || decision.at ? `Approved for development: ${decision.by ?? 'unknown reviewer'}${decision.at ? ` — ${decision.at}` : ''} (enforced by the tracker)` : 'Approved for development (enforced by the tracker)';
  const who = decision.by ? `set by ${decision.by}` : 'set by an unknown account';
  const human = decision.status === 'needs-human' ? ` — needs a person's ticket-readiness decision in YallaFlow (${decision.reason})` : '';
  return `Ready by a configured rule, not an approval: ${who}${decision.at ? ` — ${decision.at}` : ''}${decision.evidence ? ` (${decision.evidence})` : ''}${human}`;
}
