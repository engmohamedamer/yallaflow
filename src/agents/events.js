// The provider-neutral contract between the Agent Bridge and the console (v1.3.0):
// `yallaflow.agent-event/1` events and per-provider capability records. The UI renders
// only what a capability record allows; nothing here is provider-specific UI.
import { redactSecrets } from '../security/redact.js';

export const AGENT_EVENT_SCHEMA = 'yallaflow.agent-event/1';

// What each provider integration can actually do. Verified behavior is documented in
// research/agent-interaction/CAPABILITY_MATRIX.md; this table must never promise more.
export const CAPABILITIES = Object.freeze({
  codex: Object.freeze({
    ownership: 'managed',
    start: true, stop: true, end: true, resume: true, send: true, streamTokens: true,
    relayPermissions: true, allowForSession: true, observeTools: true, setMode: true,
    modes: ['read-only', 'workspace-write']
  }),
  claude: Object.freeze({
    ownership: 'user-session',
    start: false, stop: false, end: false, resume: false, send: true, streamTokens: false,
    relayPermissions: true, allowForSession: false, observeTools: true, setMode: false,
    modes: []
  })
});

// Modes the bridge never selects or offers, whatever a provider advertises.
const FORBIDDEN_MODE = /full-access|bypass|dangerous|yolo|skip/i;
export function isForbiddenMode(mode) {
  return typeof mode === 'string' && FORBIDDEN_MODE.test(mode);
}

let sequence = 0;
export function agentEvent(type, fields = {}) {
  return { schema: AGENT_EVENT_SCHEMA, seq: ++sequence, at: new Date().toISOString(), type, ...fields };
}

const short = (value, max = 300) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

// PF-0194: why a tool failed, so the chat can say more than "failed". Only for a failed tool,
// only the end of its text output (where the error usually is), at most 240 characters, and
// with recognizable secret values redacted. Everything else about tools stays title + status.
export function failureReason(update = {}) {
  const parts = [];
  for (const item of Array.isArray(update.content) ? update.content : []) {
    const text = item?.content?.type === 'text' ? item.content.text : item?.type === 'text' ? item.text : null;
    if (typeof text === 'string') parts.push(text);
  }
  const raw = update.rawOutput;
  if (raw && typeof raw === 'object') {
    for (const key of ['stderr', 'formatted_output', 'aggregated_output', 'output', 'error', 'message']) if (typeof raw[key] === 'string') { parts.push(raw[key]); break; }
  } else if (typeof raw === 'string') parts.push(raw);
  const text = parts.join('\n').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const tail = text.length > 240 ? `…${text.slice(-239)}` : text;
  return redactSecrets(tail);
}

// ACP `session/update` → agent-event/1. Text is kept (it is what the user reads); tool
// details are reduced to a title and status.
export function fromAcpUpdate(params) {
  const update = params?.update ?? {};
  switch (update.sessionUpdate) {
    case 'agent_message_chunk':
      return agentEvent('message.delta', { role: 'agent', text: update.content?.type === 'text' ? String(update.content.text ?? '') : '' });
    case 'agent_thought_chunk':
      return agentEvent('thought.delta', { text: update.content?.type === 'text' ? String(update.content.text ?? '') : '' });
    case 'tool_call':
      return agentEvent('tool.started', { toolCallId: String(update.toolCallId ?? ''), kind: update.kind ?? 'other', title: short(update.title, 200), status: update.status ?? 'pending' });
    case 'tool_call_update': {
      const reason = update.status === 'failed' ? failureReason(update) : null;
      return agentEvent('tool.updated', { toolCallId: String(update.toolCallId ?? ''), status: update.status ?? null, ...(update.title ? { title: short(update.title, 200) } : {}), ...(reason ? { reason } : {}) });
    }
    case 'plan':
      return agentEvent('plan.updated', { entries: (update.entries ?? []).map((entry) => ({ content: short(entry.content, 200), status: entry.status ?? 'pending' })) });
    case 'current_mode_update':
      return agentEvent('mode.changed', { mode: String(update.currentModeId ?? '') });
    default:
      return null; // usage, session info, command lists: not shown
  }
}

// Permission options in a provider-neutral form (ACP option kinds).
export function permissionOptions(options = []) {
  return options
    .filter((option) => ['allow_once', 'allow_always', 'reject_once', 'reject_always'].includes(option.kind))
    .map((option) => ({ id: String(option.optionId), kind: option.kind }));
}
