import { loadTrackerLink } from './ledger.js';
import { gateStatus, loadReviews } from '../reviews/store.js';
import { TICKET_READINESS_GATE } from './readiness.js';

// PF-0219: a pulled ticket whose readiness YallaFlow could not trust (see readiness.js) waits
// for a person's ticket-readiness decision before it is routed into engineering work, in
// every interaction mode. Returns the refusal text, or null when nothing is waiting.
export async function ticketReadinessBlocker(root, workId) {
  const link = await loadTrackerLink(root, workId).catch(() => null);
  if (link?.approval?.status !== 'needs-human') return null;
  const { ledger } = await loadReviews(root, workId);
  const status = gateStatus(ledger, TICKET_READINESS_GATE);
  if (status === 'approved') return null;
  const why = link.approval.reason ? ` (${link.approval.reason})` : '';
  return `${workId} comes from a ticket whose readiness is a configured marker YallaFlow cannot accept by itself${why}. A person confirms it is ready for development: yallaflow approve ${workId} --stage ${TICKET_READINESS_GATE} --note "<their words>" (or yallaflow feedback ${workId} --stage ${TICKET_READINESS_GATE} --changes-requested). An agent never approves this on its own.`;
}
