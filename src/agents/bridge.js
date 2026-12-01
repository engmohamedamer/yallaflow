// Agent Bridge (v1.3.0): the console's thin layer between the browser and agent sessions.
// - One managed session per checkout (project root), whatever the provider or work item.
// - Permission requests wait for the user; unanswered ones are denied after a timeout.
// - Session records and permission decisions live in .yallaflow/local/agent-sessions/
//   (git-ignored). Transcripts stay with the provider; credentials are never touched.
// - It never activates work, approves gates, or writes .yallaflow outside local/.
import { toolEnvironment } from '../utils/fresh-path.js';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { lstat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { safeAppendFile, safeLocalDir, safeRemove, safeWriteFile } from './local-files.js';
import { CodexSession, DEFAULT_CODEX_MODE } from './codex.js';
import { loadClaude } from './experimental.js';
import { CAPABILITIES, agentEvent, isForbiddenMode } from './events.js';
import { detectProviders } from './detect.js';
import { acquireCheckoutLock, lockedError, readCheckoutLock } from './checkout-lock.js';
import { Transcript } from './transcript.js';
import { readFileSync } from 'node:fs';
import { SessionRules, classify, offeredRules } from './grants.js';

// PF-0195: a stable id per session slot object, so rules never carry over to a new slot.
const SLOT_IDS = new WeakMap();
function slotId(slot) {
  if (!SLOT_IDS.has(slot)) SLOT_IDS.set(slot, randomBytes(6).toString('hex'));
  return SLOT_IDS.get(slot);
}

const RECORD_ID = /^[0-9a-f]{12}$/;
// PF-0143 (B4): providers word it differently (usage_limit_reached, "hit your usage limit").
const LIMIT = /usage[ _-]?limit|rate limit|quota|try again (?:at|in)/i;
// Only a provider's own limit wording corrects an earlier error stop (never a reply that merely
// talks about rate limiting).
const LIMIT_AFTER = /usage[ _-]?limit|try again (?:at|in) \d/i;

// Why a session stopped, saved in its record so the console can offer to continue the work
// item with another agent even after a restart (PF-0066). The provider's text is kept short.
export function stopFrom(reason, detail = '') {
  const text = String(detail ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (reason === 'error' && LIMIT.test(text)) {
    const retry = /try again (?:at|in) ([^.\n)]{1,60})/i.exec(text);
    return { reason: 'usage_limit', detail: text, retryAt: retry ? retry[1].trim() : null, at: new Date().toISOString() };
  }
  return { reason, detail: text, retryAt: null, at: new Date().toISOString() };
}
// PF-0112: what a permission request touches, when the provider says so (file paths, the
// command), bounded in size. Shown on approval cards; never used to decide anything.
export function permissionScope(request, root = null) {
  // Paths inside the checkout are shown relative to it (real codex-acp sends absolute paths).
  const relative = (entry) => (root && entry.startsWith(`${root}${path.sep}`) ? entry.slice(root.length + 1) : entry);
  // Review L9: whatever does not fit is counted and said, never silently dropped.
  const all = Array.isArray(request.paths) ? [...new Set(request.paths.filter((entry) => typeof entry === 'string' && entry.trim()).map((entry) => relative(entry).slice(0, 300)))] : [];
  const paths = all.slice(0, 50);
  const full = typeof request.command === 'string' && request.command.trim() ? request.command.trim() : null;
  const command = full ? full.slice(0, 4000) : null;
  return { ...(paths.length ? { paths } : {}), ...(all.length > paths.length ? { morePaths: all.length - paths.length } : {}), ...(command ? { command } : {}), ...(full && full.length > command.length ? { commandCut: full.length - command.length } : {}) };
}
// PF-0112 release rule (owner, 2026-11-10): Codex loads a project's .codex/config.toml (sandbox,
// MCP servers, hooks) for trusted folders. A fingerprint of that folder (every entry's path, type
// and content, links not followed; 'none' when absent) lets a queue refuse to start the next
// session after an earlier one changed it.
export async function projectConfigFingerprint(root) {
  const { createHash } = await import('node:crypto');
  const { lstat, readdir, readFile, readlink } = await import('node:fs/promises');
  const base = path.join(root, '.codex');
  if (!(await lstat(base).catch(() => null))) return 'none';
  const hash = createHash('sha256');
  const walk = async (entry) => {
    const info = await lstat(entry);
    hash.update(`\0${path.relative(base, entry)}\0${info.isDirectory() ? 'd' : info.isSymbolicLink() ? 'l' : 'f'}\0`);
    if (info.isSymbolicLink()) hash.update(await readlink(entry));
    else if (info.isDirectory()) for (const name of (await readdir(entry)).sort()) await walk(path.join(entry, name));
    else hash.update(await readFile(entry));
  };
  await walk(base);
  return hash.digest('hex');
}
export const DEFAULT_PERMISSION_TIMEOUT_MS = 5 * 60_000;

function localDir(root) {
  return path.join(root, '.yallaflow', 'local');
}

// .yallaflow/local is personal runtime state; make sure Git ignores it in any workspace.
// Symbolic links on the way are refused (see local-files.js).
export async function ensureLocalIgnored(root) {
  const dir = await safeLocalDir(root, '.yallaflow', 'local');
  try {
    await readFile(path.join(dir, '.gitignore'), 'utf8');
  } catch {
    await safeWriteFile(dir, '.gitignore', '*\n', 0o644);
  }
  return dir;
}

const sameToken = (given, expected) => {
  const a = Buffer.from(String(given));
  const b = Buffer.from(String(expected));
  return a.length === b.length && timingSafeEqual(a, b);
};
const conflict = (message) => Object.assign(new Error(message), { status: 409, code: 'SESSION_ACTIVE' });

export function bridgeFile(root) {
  return path.join(localDir(root), 'agent-bridge.json');
}

export class AgentBridge {
  // `claude` turns the experimental Claude connection on for every project (the
  // --experimental-claude flag); `claudeFor` names the projects whose saved choice turns it on
  // (PF-0069). enableClaude/disableClaude change one project while the console runs.
  constructor({ projects, broadcast, claude = false, claudeFor = [], env = process.env, runActivate, permissionTimeoutMs, port, saveChat = () => true }) {
    this.env = env;
    this.saveChat = saveChat; // PF-0165: the developer's choice to keep the chat on disk (read when an entry starts)
    this.claudeEnabled = claude;
    this.claudeFor = new Set(claudeFor);
    this.broadcast = broadcast;
    this.runActivate = runActivate;
    this.port = port;
    this.timeoutMs = permissionTimeoutMs ?? (Number(env.YALLAFLOW_AGENT_PERMISSION_TIMEOUT_MS) || DEFAULT_PERMISSION_TIMEOUT_MS);
    // An explicit override (option or environment) wins over a project's saved wait (D15).
    this.timeoutOverride = permissionTimeoutMs !== undefined || Boolean(Number(env.YALLAFLOW_AGENT_PERMISSION_TIMEOUT_MS));
    this.projects = new Map(projects.map((project) => [project.id, this.entry(project)]));
  }

  entry(project) {
    // PF-0165: the chat transcript of this checkout: merged in memory, saved under
    // .yallaflow/local/agent-chat (created only when an agent event is written).
    const transcript = new Transcript({
      dirFor: async () => { await ensureLocalIgnored(project.root); return safeLocalDir(project.root, '.yallaflow', 'local', 'agent-chat'); },
      readDir: async () => ((await lstat(path.join(project.root, '.yallaflow', 'local', 'agent-chat')).catch(() => null))?.isDirectory() ? safeLocalDir(project.root, '.yallaflow', 'local', 'agent-chat') : null),
      saving: () => this.saveChat() !== false
    });
    return {
      ...project,
      session: null, // { provider, record, impl }
      pending: new Map(),
      rules: new SessionRules(), // PF-0195: this checkout's session rules (memory only)
      transcript,
      events: transcript.events, // the same list: merged, newest last
      claude: null,
      claudeOn: false,
      bridgeToken: null,
      approvalWaitMs: null, // PF-0112 D15: this project's saved approval wait (null: the default)
      owner: null, // the checkout lock while this console holds it
      holder: null // who holds it when another console does
    };
  }

  // A project added to the running console (PF-0057). Like open(), it writes nothing into
  // the project unless the experimental Claude bridge is on.
  async addProject(project) {
    if (this.projects.has(project.id)) return;
    const entry = this.entry(project);
    this.projects.set(project.id, entry);
    if (this.claudeEnabled || this.claudeFor.has(entry.id)) await this.enableClaude(entry.id);
  }

  // A project taken off the running console (PF-0081). Refused while an agent session is
  // live or starting, or a Claude Code channel is connected; otherwise it lets go of the
  // checkout (lock and Claude connection file) and forgets the project.
  async removeProject(projectId) {
    const project = this.projects.get(projectId);
    if (!project) return;
    // PF-0138: Claude Code that is only connected (no linked session) and idle is let go here;
    // only a real session, or Claude Code in the middle of a turn, refuses the removal.
    if (project.session) throw conflict('An agent session is running in this project. End it first, then remove the project.');
    if (project.claude?.streamBusy() && project.claude.status === 'working') throw conflict('Claude Code is working in this project. Wait for it to finish, or stop it in Claude Code, then remove the project.');
    if (project.claudeOn) await this.disableClaude(projectId);
    if (project.session || project.claude?.streamBusy()) throw conflict('An agent session is running in this project. End it first, then remove the project.');
    this.denyPending(project, null, 'project removed from the console');
    await project.transcript.flush();
    if (project.owner) {
      await project.owner.release().catch(() => {});
      project.owner = null;
    }
    this.projects.delete(projectId);
  }

  claudeOnFor(projectId) {
    return Boolean(this.projects.get(projectId)?.claudeOn);
  }
  anyClaude() {
    for (const project of this.projects.values()) if (project.claudeOn) return true;
    return false;
  }

  // On and off for one project run one at a time, in order (security review, PF-0069).
  claudeStep(project, fn) {
    const next = (project.claudeChain ?? Promise.resolve()).then(fn);
    project.claudeChain = next.catch(() => {});
    return next;
  }

  // Turns the Claude connection on for one project: a fresh bridge token, its link, and the
  // bridge file once this console owns the checkout (PF-0069).
  enableClaude(projectId) {
    const project = this.project(projectId);
    return this.claudeStep(project, async () => {
      if (project.claudeOn) return { claude: true, already: true };
      this.ClaudeLink ??= (await loadClaude()).ClaudeLink;
      await ensureLocalIgnored(project.root);
      project.bridgeToken = randomBytes(24).toString('hex');
      project.claude = this.newClaudeLink(project);
      project.claudeOn = true;
      if (await this.claimCheckout(project)) await this.writeBridgeFile(project);
      return { claude: true, already: false };
    });
  }

  // Turns it off. The token and the flag go first, before anything awaits, so no channel,
  // hook or connect gets in meanwhile; then a linked session is unlinked, open requests are
  // denied, the channel is dropped, the bridge file goes, and the checkout is released when
  // no session needs it.
  disableClaude(projectId) {
    const project = this.project(projectId);
    return this.claudeStep(project, async () => {
      if (!project.claudeOn) return { claude: false, already: true };
      project.claudeOn = false;
      project.bridgeToken = null;
      const link = project.claude;
      if (project.session?.provider === 'claude') await this.disconnectClaude(projectId).catch(() => {});
      this.denyPending(project, 'claude', 'Claude Code turned off for this project');
      link?.detach();
      if (project.claude === link) project.claude = null;
      if (project.owner) {
        await safeRemove(localDir(project.root), 'agent-bridge.json').catch(() => {});
        if (!project.session) {
          await project.owner.release().catch(() => {});
          project.owner = null;
        }
      }
      return { claude: false, already: false };
    });
  }

  // The connection checklist for Setup → Agents (PF-0069). Read-only.
  claudeChecklist(projectId) {
    const project = this.project(projectId);
    const link = project.claude;
    const mode = link?.permissionMode ?? null;
    return {
      on: project.claudeOn,
      owner: Boolean(project.owner),
      lockedBy: project.holder ? lockedError(project.holder).message : null,
      channelConnected: Boolean(link?.streamBusy()),
      channel: link?.channelState ?? 'none',
      lastHookAt: link?.lastHookAt ? new Date(link.lastHookAt).toISOString() : null,
      mode,
      modeState: !mode ? 'unknown' : isForbiddenMode(mode) ? 'refused' : ['auto', 'acceptEdits'].includes(mode) ? 'auto-approves' : 'allowed',
      linked: project.session?.provider === 'claude'
    };
  }

  async writeBridgeFile(project) {
    if (!project.claudeOn || !project.owner) return;
    await safeWriteFile(await ensureLocalIgnored(project.root), 'agent-bridge.json', JSON.stringify({ port: this.port, token: project.bridgeToken, pid: process.pid }));
  }

  // ----- lifecycle -----
  async open() {
    // Development builds only: the Claude connection is loaded on demand (see experimental.js).
    // Opening the console writes nothing into a project: the checkout is claimed only when
    // a session starts, or for the Claude bridge file of a project with Claude on.
    for (const project of this.projects.values()) {
      if (this.claudeEnabled || this.claudeFor.has(project.id)) await this.enableClaude(project.id);
    }
  }

  // One agent console per checkout, across processes. A checkout another live console owns
  // is retried on every action, so it frees up as soon as that console stops.
  claimCheckout(project) {
    // One claim at a time per project: overlapping claims in this process would otherwise
    // see this console's own new lock and report it as another console's.
    project.claiming ??= this.claimNow(project).finally(() => { project.claiming = null; });
    return project.claiming;
  }

  async claimNow(project) {
    if (project.owner) {
      // Still ours? The file may have been removed (git clean, rm) or taken over.
      const current = await readCheckoutLock(project.root).catch(() => null);
      if (current?.nonce === project.owner.nonce) return true;
      if (current && !current.stale) {
        project.owner = null;
        project.holder = current;
        return false;
      }
      project.owner = null; // gone or stale: claim it again below
    }
    const result = await acquireCheckoutLock(project.root, { port: this.port });
    if (!result.acquired) {
      project.holder = result.holder;
      return false;
    }
    project.owner = result;
    project.holder = null;
    // Only the owner publishes the Claude bridge file, so it is never overwritten by
    // another console.
    await this.writeBridgeFile(project);
    return true;
  }

  async ensureOwner(project) {
    if (!(await this.claimCheckout(project))) throw lockedError(project.holder);
  }

  // → [{ project, cleanup }] for sessions whose processes could not all be ended.
  async close() {
    const incomplete = [];
    for (const project of this.projects.values()) {
      this.denyPending(project, null, 'shutdown');
      let cleanup = null;
      if (project.session?.starting) cleanup = await this.stopStarting(project, 'console stopped');
      else if (project.session?.provider === 'codex' && project.session.impl) cleanup = await this.finishCodex(project, 'console stopped');
      if (cleanup && !cleanup.complete) incomplete.push({ project: project.name ?? project.root, cleanup });
      project.claude?.detach();
      await project.transcript.flush(); // PF-0165: the last chunks reach the saved transcript
      if (project.owner) {
        if (project.claudeOn) await safeRemove(localDir(project.root), 'agent-bridge.json').catch(() => {});
        await project.owner.release();
        project.owner = null;
      }
    }
    return incomplete;
  }

  project(id) {
    const project = this.projects.get(id);
    if (!project) throw Object.assign(new Error('Unknown project.'), { status: 404, code: 'NOT_FOUND' });
    return project;
  }

  projectByBridgeToken(token) {
    for (const project of this.projects.values()) if (project.bridgeToken && sameToken(token, project.bridgeToken)) return project;
    return null;
  }
  // Proof for the channel/hook server check: HMAC(token, nonce) for the project whose token
  // fingerprint matches. It reveals nothing that helps forge a token or a proof.
  bridgeProof(id, nonce) {
    if (!/^[0-9a-f]{16}$/.test(id) || !/^[0-9a-f]{32}$/.test(nonce)) return null;
    for (const project of this.projects.values()) {
      if (!project.bridgeToken) continue;
      if (createHash('sha256').update(project.bridgeToken).digest('hex').slice(0, 16) !== id) continue;
      return createHmac('sha256', project.bridgeToken).update(`yallaflow-bridge:${nonce}`).digest('hex');
    }
    return null;
  }


  emit(project, event) {
    // PF-0165: numbered, merged (a streamed reply is one entry) and saved; the page still
    // receives every chunk as it arrives.
    project.transcript.add(event);
    this.broadcast(project.id, event);
    // PF-0112: the Execution Manager observes the same events; a listener never affects the session.
    for (const listener of this.listeners ?? []) {
      try {
        listener(project.id, event);
      } catch {
        // an observer's failure is its own
      }
    }
  }

  // PF-0112: observers of agent events (the Execution Manager). Returns an unsubscribe function.
  subscribe(listener) {
    (this.listeners ??= new Set()).add(listener);
    return () => this.listeners.delete(listener);
  }

  // PF-0112 D15: the approval wait for one project (5, 15, 30 or 60 minutes; default 5).
  timeoutFor(project) {
    return this.timeoutOverride || !project.approvalWaitMs ? this.timeoutMs : project.approvalWaitMs;
  }
  setApprovalWait(projectId, minutes) {
    const project = this.project(projectId);
    project.approvalWaitMs = [5, 15, 30, 60].includes(minutes) ? minutes * 60_000 : null;
  }

  // PF-0112: whether this console owns the checkout (the agent-console lock). Read-only.
  // The project-level agent configuration fingerprint of a checkout (see projectConfigFingerprint).
  projectConfigFingerprint(root) {
    return projectConfigFingerprint(root);
  }

  ownsCheckout(projectId) {
    return Boolean(this.projects.get(projectId)?.owner);
  }

  // PF-0112: claims the checkout for this console (the same claim a session start makes);
  // throws CHECKOUT_LOCKED when another live console owns it.
  async claimFor(projectId) {
    await this.ensureOwner(this.project(projectId));
  }

  // ----- PF-0112: a provider-neutral face for the Execution Manager -----
  // Provider knowledge stays here (AC-108): the manager asks what a provider can do instead
  // of naming one. A provider the console can start (`start`) runs queued tasks by itself;
  // one it cannot (Claude Code, a user session) is assisted.
  providers() {
    return Object.keys(CAPABILITIES);
  }
  defaultProvider() {
    return Object.keys(CAPABILITIES).find((provider) => CAPABILITIES[provider].start) ?? null;
  }
  providerCapabilities(provider) {
    return CAPABILITIES[provider] ?? null;
  }
  providerLabel(provider) {
    return { codex: 'Codex', claude: 'Claude Code' }[provider] ?? String(provider);
  }
  checkMode(provider, mode) {
    if (provider === 'codex') this.checkCodexMode(mode);
  }
  async startManaged(projectId, provider, { workId, mode }) {
    if (provider !== 'codex') throw Object.assign(new Error(`${this.providerLabel(provider)} sessions are started by you, not by the console.`), { status: 409, code: 'ASSISTED' });
    return this.startCodex(projectId, { workId, mode });
  }
  async resumeManaged(projectId, provider, recordId, { mode }) {
    if (provider !== 'codex') throw Object.assign(new Error(`${this.providerLabel(provider)} sessions are resumed by you, not by the console.`), { status: 409, code: 'ASSISTED' });
    return this.resumeCodex(projectId, recordId, { mode });
  }

  // PF-0112: a cheap, synchronous look at one checkout for the Agents view and inbox:
  // the session, its open requests, the agent's last step and since when it works.
  glance(projectId) {
    const project = this.projects.get(projectId);
    if (!project) return null;
    const session = this.sessionSummary(project);
    let lastStep = null;
    let workingSince = null;
    for (let index = project.events.length - 1; index >= 0; index--) {
      const event = project.events[index];
      if (event.restored) break; // history from an earlier console run says nothing about now
      if (!lastStep && ['tool.started', 'tool.updated', 'permission.requested'].includes(event.type) && event.title) lastStep = { title: event.title, at: event.at };
      if (!workingSince && ['turn.started', 'message.sent'].includes(event.type)) workingSince = event.at;
      if (event.type === 'turn.ended' && !workingSince) break;
      if (lastStep && workingSince) break;
    }
    return {
      session,
      pending: [...project.pending.values()].map((entry) => entry.request),
      rules: this.rulesView(project),
      lockedBy: project.holder && !project.owner ? lockedError(project.holder).message : null,
      userSessions: Boolean(project.claudeOn), // Claude Code (a user-started session) is on for this project
      lastStep,
      workingSince: session?.status === 'working' ? workingSince : null
    };
  }

  // ----- permissions -----
  askPermission(project, request) {
    const requestId = randomBytes(6).toString('hex');
    // Only what the provider offers; "allow_session" only where the provider scopes it to
    // the running session (see codex.js). YallaFlow keeps no decision for later reuse.
    const decisions = [...(request.allow ?? ['allow']).filter((decision) => ['allow', 'allow_session'].includes(decision)), 'deny'];
    const provider = request.provider ?? project.session?.provider ?? null;
    // PF-0195: a request one of this session's rules covers is answered with a one-time allow,
    // said in the chat and recorded as decided by that rule. Only when a one-time allow exists.
    const facts = classify({ ...request, provider }, { root: project.root });
    const sessionKey = this.ruleSessionKey(project);
    const rule = decisions.includes('allow') ? this.liveRule(project, sessionKey, facts) : null;
    if (rule) {
      const resolved = { requestId, title: request.title, kind: request.kind, provider, ...permissionScope(request, project.root) };
      this.recordDecision(project, resolved, 'allow', 'rule', rule.id);
      this.emit(project, agentEvent('permission.resolved', { requestId, decision: 'allow', by: 'rule', rule: { id: rule.id, kind: rule.kind }, title: request.title ?? null, ...(resolved.command ? { command: resolved.command.slice(0, 300) } : {}) }));
      return Promise.resolve('allow');
    }
    const rules = decisions.includes('allow') && sessionKey ? offeredRules(facts) : [];
    return new Promise((resolve) => {
      const entry = {
        facts,
        request: { requestId, title: request.title, detail: request.detail ?? null, kind: request.kind, decisions, provider, ...(rules.length ? { rules } : {}), ...permissionScope(request, project.root) },
        externalKey: request.externalKey ?? null,
        decide: (decision, by) => {
          if (!project.pending.has(requestId)) return false;
          project.pending.delete(requestId);
          clearTimeout(entry.timer);
          this.recordDecision(project, entry.request, decision, by);
          // PF-0143 (G3): the title travels with the outcome, so a chat whose kept history no
          // longer holds the request can still say what was decided.
          this.emit(project, agentEvent('permission.resolved', { requestId, decision, by, title: entry.request.title ?? null }));
          resolve(decision);
          return true;
        },
        resolve
      };
      // A request that reaches its wait is DENIED, never approved (D15).
      const waitMs = this.timeoutFor(project);
      entry.timer = setTimeout(() => entry.decide('deny', 'timeout'), waitMs);
      entry.timer.unref?.();
      project.pending.set(requestId, entry);
      request.onOpened?.(requestId);
      this.emit(project, agentEvent('permission.requested', { ...entry.request, expiresAt: new Date(Date.now() + waitMs).toISOString() }));
    });
  }

  // The provider applied an answer given outside the console (for example in the Claude Code
  // terminal). The open console request is closed as answered there; YallaFlow claims nothing.
  settleElsewhere(project, externalKey) {
    for (const entry of project.pending.values()) {
      if (externalKey && entry.externalKey === externalKey) return entry.decide('elsewhere', 'provider');
    }
    return false;
  }

  denyPending(project, provider, by) {
    for (const entry of [...project.pending.values()]) if (!provider || entry.request.provider === provider) entry.decide('deny', by);
  }

  // ----- PF-0195: session rules -----
  // The session a rule belongs to: the managed or connected session of this checkout. A rule of
  // any other (earlier) session no longer applies.
  // Codex: this session slot (a resume is a new slot, so no rule comes back). Claude Code: this
  // channel stream and the Claude Code session its hooks bound; until hooks bind, no rule.
  ruleSessionKey(project) {
    const session = project.session;
    if (session?.provider === 'codex') return !session.starting && session.record?.id ? `codex:${session.record.id}:${slotId(session)}` : null;
    const link = project.claude;
    if (!link?.connected || !link.streamId || !link.boundSession) return null;
    return `claude:${session?.provider === 'claude' ? `${session.record?.id}:${slotId(session)}` : 'link'}:${link.streamId}:${link.boundSession}`;
  }

  // Run to finish ends when its work item is DONE (or closed, or routed to another scope).
  runToFinishOpen(project, workId) {
    try {
      const meta = JSON.parse(readFileSync(path.join(project.root, '.yallaflow', 'work', workId, 'meta.yaml'), 'utf8'));
      // An item not routed yet may start it; once routed to anything but bounded, it ends.
      const scopeOk = meta.scope === 'bounded' || (!meta.scope && meta.routingStatus === 'pending');
      return scopeOk && meta.status !== 'DONE' && !['closed', 'on_hold'].includes(meta.lifecycle?.state);
    } catch {
      return false;
    }
  }

  liveRule(project, sessionKey, facts) {
    if (!sessionKey) { project.rules.clear(); return null; }
    if (project.rules.seedDefault(sessionKey)) this.rulesChanged(project); // PF-0202: on by default
    for (const rule of project.rules.current(sessionKey).filter((entry) => entry.kind === 'run-to-finish')) {
      if (!this.runToFinishOpen(project, rule.workId)) { project.rules.remove(rule.id); this.rulesChanged(project); }
    }
    return project.rules.match(sessionKey, facts);
  }

  // A Run to finish whose item is now DONE (or routed elsewhere) is gone from the list at once.
  rulesView(project) {
    const sessionKey = this.ruleSessionKey(project);
    project.rules.seedDefault(sessionKey); // PF-0202: a session shows its default yallaflow rule from the start
    for (const rule of project.rules.current(sessionKey).filter((entry) => entry.kind === 'run-to-finish')) if (!this.runToFinishOpen(project, rule.workId)) project.rules.remove(rule.id);
    return project.rules.view(sessionKey);
  }

  // Said to open pages only; rules are never saved, so they are not part of the transcript.
  rulesChanged(project) {
    this.broadcast(project.id, agentEvent('rules.changed', { rules: this.rulesView(project) }));
  }

  // From an open request's card: the developer makes a rule the request offered, and the request
  // itself is allowed once. Other open requests the new rule covers are answered too.
  addRuleFromRequest(projectId, requestId, kind) {
    const project = this.project(projectId);
    const entry = project.pending.get(String(requestId));
    if (!entry) throw Object.assign(new Error('This permission request is no longer open.'), { status: 409, code: 'NOT_PENDING' });
    if (!(entry.request.rules ?? []).includes(kind)) throw Object.assign(new Error(`This request does not offer the rule ${kind}.`), { status: 400, code: 'BAD_RULE' });
    const sessionKey = this.ruleSessionKey(project);
    const label = kind === 'exact' ? (entry.request.command ?? entry.request.title ?? '').slice(0, 200) : null;
    const rule = project.rules.add(sessionKey, { kind, key: kind === 'exact' ? entry.facts.exactKey : null, label });
    entry.decide('allow', 'user');
    this.answerCovered(project, sessionKey);
    this.rulesChanged(project);
    return { ok: true, rule: { id: rule.id, kind: rule.kind }, rules: this.rulesView(project) };
  }

  // Run to finish for a bounded work item that is not DONE, while a session is running.
  startRunToFinish(projectId, workId) {
    const project = this.project(projectId);
    const sessionKey = this.ruleSessionKey(project);
    if (!sessionKey) throw Object.assign(new Error('Start or connect an agent session first.'), { status: 409, code: 'NO_SESSION' });
    if (!this.runToFinishOpen(project, workId)) throw Object.assign(new Error('Run to finish is only for a bounded (or not yet routed) work item that is not done.'), { status: 409, code: 'NOT_BOUNDED' });
    const rule = project.rules.add(sessionKey, { kind: 'run-to-finish', workId });
    this.answerCovered(project, sessionKey);
    this.rulesChanged(project);
    return { ok: true, rule: { id: rule.id, kind: rule.kind }, rules: this.rulesView(project) };
  }

  stopRule(projectId, ruleId) {
    const project = this.project(projectId);
    const removed = project.rules.remove(String(ruleId));
    this.rulesChanged(project);
    return { ok: removed, rules: this.rulesView(project) };
  }

  answerCovered(project, sessionKey) {
    for (const entry of [...project.pending.values()]) {
      if (!entry.request.decisions.includes('allow')) continue;
      const rule = project.rules.match(sessionKey, entry.facts ?? {});
      if (!rule) continue;
      project.pending.delete(entry.request.requestId);
      clearTimeout(entry.timer);
      this.recordDecision(project, entry.request, 'allow', 'rule', rule.id);
      this.emit(project, agentEvent('permission.resolved', { requestId: entry.request.requestId, decision: 'allow', by: 'rule', rule: { id: rule.id, kind: rule.kind }, title: entry.request.title ?? null }));
      entry.resolve('allow');
    }
  }

  answerPermission(projectId, requestId, decision) {
    const project = this.project(projectId);
    const entry = project.pending.get(String(requestId));
    if (!entry) throw Object.assign(new Error('This permission request is no longer open.'), { status: 409, code: 'NOT_PENDING' });
    if (!entry.request.decisions.includes(decision)) throw Object.assign(new Error(`Decision ${decision} is not available for this request.`), { status: 400, code: 'BAD_DECISION' });
    entry.decide(decision, 'user');
    return { ok: true };
  }

  // ----- records (local, git-ignored) -----
  async recordsDir(project) {
    await ensureLocalIgnored(project.root);
    return safeLocalDir(project.root, '.yallaflow', 'local', 'agent-sessions');
  }

  async saveRecord(project, record) {
    if (!RECORD_ID.test(String(record.id))) throw new Error('Invalid session record id.');
    await safeWriteFile(await this.recordsDir(project), `${record.id}.json`, JSON.stringify(record, null, 1));
  }

  async recordDecision(project, request, decision, by, rule = null) {
    try {
      const dir = await this.recordsDir(project);
      const line = { at: new Date().toISOString(), session: project.session?.record?.id ?? null, provider: request.provider, title: request.title, decision, by, ...(rule ? { rule } : {}) };
      await safeAppendFile(dir, 'decisions.jsonl', `${JSON.stringify(line)}\n`);
    } catch {
      // the decision itself still applies; the log is best-effort
    }
  }

  // Read-only: viewing the panel never creates anything in the project. A records folder
  // that is a symbolic link is ignored.
  async listRecords(project) {
    const dir = path.join(localDir(project.root), 'agent-sessions');
    let names = [];
    try {
      if (!(await lstat(dir)).isDirectory()) return [];
      names = await readdir(dir);
    } catch {
      return [];
    }
    const records = [];
    for (const name of names.filter((entry) => /^[0-9a-f]{12}\.json$/.test(entry))) {
      try {
        records.push(JSON.parse(await readFile(path.join(dir, name), 'utf8')));
      } catch {
        // an unreadable record is skipped
      }
    }
    return records.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
  }

  // ----- status -----
  async status(projectId) {
    const project = this.project(projectId);
    const detected = await detectProviders({ env: this.env, claude: project.claudeOn });
    const providers = [{ id: 'codex', label: 'Codex', ready: detected.codex.ready, problems: detected.codex.problems, versions: { codex: detected.codex.codex?.version ?? null, adapter: detected.codex.adapter?.version ?? null }, capabilities: CAPABILITIES.codex }];
    if (project.claudeOn) providers.push({ id: 'claude', label: 'Claude Code', experimental: true, ready: detected.claude.ready, problems: detected.claude.problems, warnings: detected.claude.warnings ?? [], versions: { claude: detected.claude.claude?.version ?? null }, auth: detected.claude.auth ? { method: detected.claude.auth.method, plan: detected.claude.auth.plan } : null, capabilities: CAPABILITIES.claude });
    const records = await this.listRecords(project);
    const latest = await project.transcript.latest(200);
    // Read-only: another live console's lock is reported; nothing is claimed here.
    const holder = project.owner ? null : await readCheckoutLock(project.root).catch(() => null);
    const foreign = holder && !holder.stale && holder.nonce !== project.owner?.nonce;
    return {
      enabled: true,
      lockedBy: foreign ? { message: lockedError(holder).message } : null,
      claudeExperimental: project.claudeOn,
      permissionTimeoutMs: this.timeoutFor(project),
      providers,
      session: this.sessionSummary(project),
      pending: [...project.pending.values()].map((entry) => entry.request),
      rules: this.rulesView(project),
      resumable: records.filter((record) => record.provider === 'codex' && record.resumable && record.status !== 'running').slice(0, 5).map((record) => ({ id: record.id, workId: record.workId, startedAt: record.startedAt, endedAt: record.endedAt })),
      // Which agent worked on which item and how each session stopped (PF-0066).
      history: records.slice(0, 30).map((record) => ({ id: record.id, provider: record.provider, workId: record.workId ?? null, startedAt: record.startedAt, endedAt: record.endedAt ?? null, status: record.status, lastStop: record.lastStop ?? null })),
      // PF-0165: the newest events, and whether older ones can be loaded (transcript()).
      events: latest.events,
      transcript: { hasOlder: latest.hasOlder, saved: latest.saved, ...(latest.saveError ? { saveError: latest.saveError } : {}), ...(latest.readError ? { readError: latest.readError } : {}) }
    };
  }

  // PF-0165: deletes this one project's saved conversation (.yallaflow/local/agent-chat of its
  // own checkout) and its chat in memory. A lane or another project keeps its own. Open pages
  // are told so they empty their view too.
  async clearTranscript(projectId) {
    const project = this.projects.get(projectId);
    if (!project) throw Object.assign(new Error('Unknown project.'), { status: 404, code: 'NOT_FOUND' });
    const result = await project.transcript.clear();
    this.broadcast(project.id, { type: 'chat.cleared', at: new Date().toISOString() });
    return result;
  }

  // PF-0165: older chat events (before event number `before`), oldest first. Read-only.
  async transcript(projectId, { before, limit = 100 } = {}) {
    const project = this.projects.get(projectId);
    if (!project) throw Object.assign(new Error('Unknown project.'), { status: 404, code: 'NOT_FOUND' });
    if (!Number.isSafeInteger(before) || before <= 0) throw Object.assign(new Error('before must be an event number.'), { status: 400, code: 'BAD_REQUEST' });
    return project.transcript.older(before, Math.max(1, Math.min(200, Number.isInteger(limit) ? limit : 100)));
  }

  sessionSummary(project) {
    const session = project.session;
    if (session?.starting) return { provider: session.provider, ownership: 'managed', workId: session.record.workId, status: 'starting', mode: null, modes: [], auth: null, connected: false, recordId: session.record.id, startedAt: session.record.startedAt };
    if (session) {
      return {
        provider: session.provider,
        ownership: CAPABILITIES[session.provider].ownership,
        workId: session.record.workId,
        status: session.impl.status,
        mode: session.provider === 'codex' ? session.impl.mode : project.claude?.permissionMode ?? null,
        modes: session.provider === 'codex' ? session.impl.availableModes ?? [] : [],
        auth: session.provider === 'codex' ? (session.impl.auth?.label ?? null) : null,
        connected: session.provider === 'claude' ? project.claude.connected : true,
        ...(session.provider === 'claude' ? this.claudeState(project.claude) : {}),
        recordId: session.record.id,
        startedAt: session.record.startedAt
      };
    }
    if (project.claude?.connected) return { provider: 'claude', ownership: 'user-session', workId: null, status: 'connected', mode: project.claude.permissionMode, connected: true, ...this.claudeState(project.claude), recordId: null };
    return null;
  }

  // PF-0145: how the console reaches this Claude Code session. `channel` is verified only after
  // the connection check was acknowledged; anything else is Terminal Mode. `monitoring` is true
  // while the bound session's hooks arrive.
  claudeState(link) {
    return { channel: link.channelState, monitoring: Boolean(link.hookLive) };
  }

  // ----- one session per checkout -----
  assertFree(project, provider) {
    if (project.session) throw Object.assign(new Error(`A ${project.session.provider === 'codex' ? 'Codex' : 'Claude Code'} session is already active in this checkout (${project.session.record.workId ?? 'no work item'}). End it first.`), { status: 409, code: 'SESSION_ACTIVE' });
    if (provider === 'codex' && project.claude?.streamBusy()) throw Object.assign(new Error('A Claude Code session is connected to this checkout. Close it in your terminal first.'), { status: 409, code: 'SESSION_ACTIVE' });
  }

  // Only the modes YallaFlow offers; an empty, unknown, or full-access mode is refused.
  checkCodexMode(mode) {
    if (typeof mode !== 'string' || isForbiddenMode(mode) || !CAPABILITIES.codex.modes.includes(mode)) {
      throw Object.assign(new Error(`Mode ${mode || '(none)'} is not available in YallaFlow. Choose ${CAPABILITIES.codex.modes.join(' or ')}.`), { status: 400, code: 'MODE_FORBIDDEN' });
    }
  }

  // The checkout's one session slot is taken synchronously, before any await, so two
  // concurrent start/resume requests can never both pass the check.
  reserve(project, record) {
    this.assertFree(project, 'codex');
    const slot = { provider: 'codex', record, impl: null, starting: true, cancelled: false };
    project.session = slot;
    return slot;
  }

  release(project, slot) {
    if (project.session === slot) project.session = null;
  }

  async launch(project, slot, run) {
    try {
      // PF-0173: a session started now gets the PATH a new terminal would get (on Windows the
      // current registry Path is added), so the agent can use a tool installed since the console started.
      const env = await toolEnvironment(this.env);
      const detected = (await detectProviders({ env })).codex;
      if (!detected.ready) throw Object.assign(new Error(detected.problems.join(' ')), { status: 422, code: 'PROVIDER_UNAVAILABLE' });
      if (slot.cancelled) throw Object.assign(new Error('The console stopped before the session started.'), { status: 409, code: 'CANCELLED' });
      slot.impl = this.newCodex(project, detected, env);
      const result = await run(slot.impl);
      if (slot.cancelled || project.session !== slot) {
        await slot.impl.end();
        throw Object.assign(new Error('The session was stopped while it was starting.'), { status: 409, code: 'CANCELLED' });
      }
      slot.starting = false;
      return result;
    } catch (caught) {
      // Stopped while starting (End, console stop): say so, not the adapter's exit error.
      const error = slot.cancelled && caught.code !== 'CANCELLED' ? Object.assign(new Error('The session was stopped while it was starting.'), { status: 409, code: 'CANCELLED' }) : caught;
      if (slot.impl && slot.impl.status !== 'ended') await slot.impl.end().catch(() => {});
      this.release(project, slot);
      throw Object.assign(error, { status: error.status ?? (error.code === 'SUBSCRIPTION_REQUIRED' ? 422 : error.code === 'MODE_FORBIDDEN' || error.code === 'MODE_UNAVAILABLE' ? 400 : 502) });
    }
  }

  // A started session whose record can't be written is ended, so the slot never stays
  // taken by a session the caller was told failed.
  async saveOrAbandon(project, slot, record) {
    try {
      await this.saveRecord(project, record);
    } catch (error) {
      await slot.impl.end().catch(() => {});
      this.release(project, slot);
      throw Object.assign(error, { status: 500, code: error.code ?? 'RECORD_FAILED' });
    }
  }

  async startCodex(projectId, { workId, mode = DEFAULT_CODEX_MODE } = {}) {
    const project = this.project(projectId);
    this.checkCodexMode(mode);
    await this.ensureOwner(project);
    const record = { id: randomBytes(6).toString('hex'), provider: 'codex', ownership: 'managed', workId: workId ?? null, startedAt: new Date().toISOString(), endedAt: null, status: 'running', sessionId: null, resumable: false };
    const slot = this.reserve(project, record);
    const started = await this.launch(project, slot, (impl) => impl.start({ mode }));
    record.sessionId = started.sessionId;
    record.resumable = true;
    record.mode = started.mode;
    await this.saveOrAbandon(project, slot, record);
    this.emit(project, agentEvent('session.started', { provider: 'codex', ownership: 'managed', workId: record.workId, mode: started.mode, auth: started.auth?.label ?? null }));
    return this.sessionSummary(project);
  }

  async resumeCodex(projectId, recordId, { mode = DEFAULT_CODEX_MODE } = {}) {
    const project = this.project(projectId);
    if (!RECORD_ID.test(String(recordId))) throw Object.assign(new Error('Invalid session record.'), { status: 400, code: 'BAD_RECORD' });
    this.checkCodexMode(mode);
    await this.ensureOwner(project);
    const placeholder = { id: String(recordId), provider: 'codex', workId: null, startedAt: new Date().toISOString() };
    const slot = this.reserve(project, placeholder);
    let record;
    try {
      record = (await this.listRecords(project)).find((entry) => entry.id === recordId && entry.provider === 'codex');
      if (!record || !record.resumable) throw Object.assign(new Error('This session cannot be resumed.'), { status: 404, code: 'NOT_RESUMABLE' });
    } catch (error) {
      this.release(project, slot);
      throw error;
    }
    slot.record = record;
    const resumed = await this.launch(project, slot, (impl) => impl.resume(record.sessionId, { mode }));
    record.status = 'running';
    record.endedAt = null;
    record.mode = resumed.mode;
    await this.saveOrAbandon(project, slot, record);
    this.emit(project, agentEvent('session.started', { provider: 'codex', ownership: 'managed', workId: record.workId, mode: resumed.mode, resumed: true, auth: resumed.auth?.label ?? null }));
    return this.sessionSummary(project);
  }

  newCodex(project, detection, env = this.env) {
    const impl = new CodexSession({
      root: project.root,
      detection,
      env,
      emit: (event) => {
        // Events of a session that no longer owns the checkout's slot (a stopped or
        // superseded start) are dropped, and its process is ended.
        const current = project.session?.impl === impl;
        if (!current) {
          if (event.type !== 'session.ended' && impl.status !== 'ended') impl.end().catch(() => {});
          return;
        }
        if (event.type === 'mode.changed' && project.session.starting) return; // replayed history; set_mode follows
        if (event.type === 'mode.changed' && (isForbiddenMode(event.mode) || !CAPABILITIES.codex.modes.includes(event.mode))) {
          this.emit(project, agentEvent('error', { code: 'MODE_FORBIDDEN', message: `Codex switched to ${String(event.mode).slice(0, 40)}, a mode YallaFlow does not use. The session was ended.` }));
          this.finishCodex(project, 'forbidden mode').catch(() => {});
          return;
        }
        this.emit(project, event);
        // Codex reports a usage limit as reply text followed by a generic error, so the
        // turn's recent text is read with the error (PF-0066).
        if (event.type === 'turn.started') project.turnText = '';
        if (event.type === 'message.delta') project.turnText = `${project.turnText ?? ''}${event.text ?? ''}`.slice(-600);
        if (event.type === 'message.done' && !String(project.turnText ?? '').includes(String(event.text ?? ''))) project.turnText = `${project.turnText ?? ''}\n${event.text ?? ''}`.slice(-600);
        if (event.type === 'error' && !project.session.starting) {
          const said = String(project.turnText ?? '');
          this.noteStop(project, LIMIT.test(said) ? stopFrom('error', said) : stopFrom('error', event.message));
        }
        // PF-0143 (B4): the limit text can arrive after the generic error; a recent error stop is
        // then corrected to the usage limit it was, so the queue pauses and the console says so.
        if (['message.delta', 'message.done'].includes(event.type) && !project.session.starting) {
          const stop = project.session.record?.lastStop;
          const said = String(project.turnText ?? '');
          if (stop?.reason === 'error' && Date.now() - Date.parse(stop.at) < 120_000 && LIMIT_AFTER.test(said)) this.noteStop(project, stopFrom('error', said));
        }
        if (event.type === 'session.ended' && !project.session.starting) this.finishCodex(project, event.reason, true, event.cleanup ?? null);
      },
      askPermission: (request) => this.askPermission(project, { ...request, provider: 'codex' })
    });
    return impl;
  }

  // A session still starting: its adapter is ended now (not after the handshake), and the
  // slot is freed only once that is done, so no second adapter can start meanwhile.
  async stopStarting(project, reason) {
    const slot = project.session;
    slot.cancelled = true;
    const cleanup = slot.impl ? await slot.impl.end().catch(() => null) : { complete: true, verified: true, survivors: [] };
    this.release(project, slot);
    this.emit(project, agentEvent('session.ended', { reason, resumable: false, cleanup }));
    return cleanup;
  }

  // Returns the process cleanup result. A session whose processes could not all be ended
  // is reported as such (never as a clean stop), in the event and in its record.
  async finishCodex(project, reason, crashed = false, crashCleanup = null) {
    const session = project.session;
    if (!session || session.provider !== 'codex' || !session.impl) return null;
    project.session = null;
    this.denyPending(project, 'codex', 'session ended');
    const cleanup = crashed ? crashCleanup : await session.impl.end();
    session.record.status = crashed ? 'crashed' : 'ended';
    session.record.endedAt = new Date().toISOString();
    // A usage-limit stop stays the reason when the developer ends the session afterwards.
    if (crashed || session.record.lastStop?.reason !== 'usage_limit') session.record.lastStop = stopFrom(crashed ? 'crashed' : 'ended', reason);
    if (cleanup && !cleanup.complete) session.record.cleanup = { complete: false, survivors: cleanup.survivors };
    // A session that never got an id (it failed during the handshake) leaves no record.
    if (session.record.sessionId) await this.saveRecord(project, session.record).catch(() => {});
    // Announced after the record is saved, so a page reloading on it reads the stop (PF-0066).
    this.emit(project, agentEvent('session.stopped', { provider: 'codex', workId: session.record.workId, stop: session.record.lastStop }));
    if (!crashed) this.emit(project, agentEvent('session.ended', { reason, resumable: session.record.resumable, cleanup }));
    return cleanup;
  }

  async message(projectId, text, { terminal = false, chatId = null } = {}) {
    const project = this.project(projectId);
    const value = String(text ?? '').trim();
    if (!value || value.length > 20_000) throw Object.assign(new Error('Write a message of up to 20,000 characters.'), { status: 400, code: 'BAD_MESSAGE' });
    if (project.session?.provider === 'codex') {
      if (!project.session.impl || project.session.impl.status !== 'idle') throw Object.assign(new Error('Codex is still working. Wait, or press Stop.'), { status: 409, code: 'SESSION_BUSY' });
      this.emit(project, agentEvent('message.sent', { role: 'user', text: value }));
      project.session.impl.prompt(value); // runs in the background; events stream to the page
      return { ok: true };
    }
    if (project.claude?.connected) {
      // PF-0145: Terminal Mode. The developer pastes the message in Claude Code; the console only
      // records it, so the hooks can tie the work to it. Nothing goes through the channel.
      if (terminal) {
        project.claude.noteTerminal(value, chatId);
        return { ok: true, route: 'terminal' };
      }
      if (!project.claude.permissionMode) throw Object.assign(new Error('Claude Code has not reported its permission mode yet. It does when the session starts or when you type in it; try again in a moment.'), { status: 409, code: 'MODE_UNKNOWN' });
      if (isForbiddenMode(project.claude.permissionMode)) throw Object.assign(new Error(`Claude Code is in ${project.claude.permissionMode} mode, which skips every permission. YallaFlow does not send messages to a session in that mode; change the mode in Claude Code first.`), { status: 409, code: 'MODE_FORBIDDEN' });
      project.claude.send(value, project.session?.record.workId ?? null);
      return { ok: true, route: 'direct' };
    }
    throw Object.assign(new Error('No agent session is active.'), { status: 409, code: 'NO_SESSION' });
  }

  cancel(projectId) {
    const project = this.project(projectId);
    if (project.session?.provider !== 'codex' || !project.session.impl) throw Object.assign(new Error('Stop is not available for this session.'), { status: 409, code: 'UNSUPPORTED' });
    const sent = project.session.impl.cancel();
    return { ok: sent };
  }

  async end(projectId) {
    const project = this.project(projectId);
    if (project.session?.provider !== 'codex') throw Object.assign(new Error('Ending is done in Claude Code for Claude sessions.'), { status: 409, code: 'UNSUPPORTED' });
    if (project.session.starting) {
      const cleanup = await this.stopStarting(project, 'stopped while starting');
      return { ok: true, cleanup };
    }
    const cleanup = await this.finishCodex(project, 'ended by user');
    return { ok: true, cleanup };
  }

  // Claude: a user-started session joins through the channel; the console records which work
  // item the user is discussing, without activating it.
  async connectClaude(projectId, { workId }) {
    const project = this.project(projectId);
    if (!project.claude) throw Object.assign(new Error('Claude Code sessions are not enabled. Start the console with --agents --experimental-claude.'), { status: 409, code: 'UNSUPPORTED' });
    await this.ensureOwner(project);
    if (project.session) this.assertFree(project, 'claude');
    const record = { id: randomBytes(6).toString('hex'), provider: 'claude', ownership: 'user-session', workId: workId ?? null, startedAt: new Date().toISOString(), endedAt: null, status: 'running', sessionId: null, resumable: false };
    project.session = { provider: 'claude', record, impl: project.claude };
    await this.saveRecord(project, record);
    this.emit(project, agentEvent('session.started', { provider: 'claude', ownership: 'user-session', workId: record.workId }));
    return this.sessionSummary(project);
  }

  async disconnectClaude(projectId) {
    const project = this.project(projectId);
    if (project.session?.provider !== 'claude') {
      // PF-0138: Claude Code is connected through its channel but was never linked to a session.
      // The channel reconnects while the bridge file exists, so unlinking turns the connection
      // off for this project until it is turned on again (Claude Code itself keeps running).
      if (!project.session && project.claudeOn && project.claude?.streamBusy()) {
        await this.disableClaude(projectId);
        this.emit(project, agentEvent('session.ended', { reason: 'disconnected from YallaFlow (Claude Code keeps running); turn Claude Code on again under Settings → Agents', resumable: false }));
        return { ok: true, claude: false };
      }
      throw Object.assign(new Error('No Claude Code session is linked.'), { status: 409, code: 'NO_SESSION' });
    }
    const { record } = project.session;
    project.session = null;
    this.denyPending(project, 'claude', 'unlinked');
    record.status = 'ended';
    record.endedAt = new Date().toISOString();
    record.lastStop ??= stopFrom('unlinked');
    await this.saveRecord(project, record);
    this.emit(project, agentEvent('session.ended', { reason: 'unlinked in YallaFlow (Claude Code keeps running)', resumable: false }));
    return { ok: true };
  }

  newClaudeLink(project) {
    return new this.ClaudeLink({
      emit: (event) => this.emit(project, event),
      askPermission: (request) => {
        if (project.session?.provider === 'codex') {
          this.emit(project, agentEvent('notice', { text: 'A Claude Code permission request was denied: a Codex session owns this checkout.' }));
          return Promise.resolve('deny');
        }
        return this.askPermission(project, request);
      },
      settleElsewhere: (key) => this.settleElsewhere(project, key),
      // A dropped channel can't deliver a verdict: its open requests are denied in the console.
      onDisconnect: () => {
        this.denyPending(project, 'claude', 'channel disconnected');
        project.rules.clear(); // PF-0195: a dropped channel ends its session rules
        this.rulesChanged(project);
        if (project.session?.provider === 'claude') this.noteStop(project, stopFrom('disconnected'));
      }
    });
  }

  // Saves why the linked session stopped; best-effort, the session itself is unaffected.
  noteStop(project, stop) {
    const record = project.session?.record;
    if (!record) return;
    record.lastStop = stop;
    const provider = project.session.provider;
    // Saved before it is announced, so a reader that reacts to the event sees it (PF-0071).
    this.saveRecord(project, record).catch(() => {}).then(() => this.emit(project, agentEvent('session.stopped', { provider, workId: record.workId, stop })));
  }

  async activate(projectId, workId) {
    const project = this.project(projectId);
    if (!/^PF-[A-Za-z0-9-]+$/.test(String(workId))) throw Object.assign(new Error('Invalid work item.'), { status: 400, code: 'BAD_WORK' });
    const result = await this.runActivate(project.root, workId);
    this.emit(project, agentEvent('work.activated', { workId }));
    return result;
  }
}
