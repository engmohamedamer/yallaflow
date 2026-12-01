// PF-0195: session rules — the developer allows a narrow kind of agent request for the rest of
// one agent session, and the console answers matching requests with a one-time allow.
//
// What a rule can never do (owner-approved specification, 2026-11-28, hardened after the
// security review):
// - outlive its session, be written to disk, or apply to another session, project or provider;
// - answer a YallaFlow review gate or question, or run a yallaflow command that decides one;
// - match a command with shell operators, expansions or substitutions; a path outside the
//   project folder or the temporary folder; an option that runs a program, writes a file or
//   reads a path it names; an edit to agent, Git or YallaFlow configuration; or a Claude Code
//   request whose input preview is not complete JSON.
// Anything that does not match still reaches the developer.
import { realpathSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const RULE_KINDS = Object.freeze(['exact', 'yallaflow', 'read-only', 'run-to-finish']);

// ----- the command line -----
// A command line → argv, or null unless it is one plain command. Unquoted, only these
// characters are accepted: letters, digits and _ . / = : @ % + , - (and a leading "~/").
// Everything a shell would expand or interpret ($, `, globs, braces, parentheses, !, #, ;, |,
// &, <, >, a leading =, backslashes, newlines) makes it "not plain". Single quotes are literal;
// double quotes may not contain $, ` or \.
const PLAIN = /^[A-Za-z0-9_./=:@%+,-]$/;
export function splitCommand(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  const argv = [];
  let current = '';
  let started = false;
  let quote = null;
  let wordStart = true;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote === "'") { if (ch === "'") quote = null; else current += ch; continue; }
    if (quote === '"') {
      if (ch === '"') { quote = null; continue; }
      if (ch === '$' || ch === '`' || ch === '\\') return null;
      current += ch;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      if (started) { argv.push(current); current = ''; started = false; }
      wordStart = true;
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; started = true; wordStart = false; continue; }
    if (ch === '~' && wordStart && (text[i + 1] === '/' || text[i + 1] === undefined || text[i + 1] === ' ')) { current += ch; started = true; wordStart = false; continue; }
    if (ch === '=' && wordStart) return null; // zsh =command expansion
    if (!PLAIN.test(ch)) return null;
    current += ch;
    started = true;
    wordStart = false;
  }
  if (quote) return null;
  if (started) argv.push(current);
  return argv.length ? argv : null;
}

// The argv a request will run, from the provider's own argument list when it gives one (never
// from a display string). `bash -lc "<script>"` and a one-element command line are read as the
// script. An environment assignment in front (FOO=bar cmd) is not plain.
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'fish', 'ksh']);
export function commandArgv(command) {
  let argv = Array.isArray(command) ? command : splitCommand(command);
  if (!Array.isArray(argv) || !argv.length || argv.some((part) => typeof part !== 'string' || part.includes('\0'))) return null;
  if (SHELLS.has(path.basename(argv[0])) && argv.length === 3 && ['-c', '-lc', '-cl'].includes(argv[1])) argv = splitCommand(argv[2]);
  else if (argv.length === 1 && /\s/.test(argv[0])) argv = splitCommand(argv[0]);
  else if (Array.isArray(command) && argv.some((part) => /[\n\r]/.test(part))) return null;
  if (!argv?.length || argv[0].includes('=') || !argv[0]) return null;
  return argv;
}

// ----- places -----
function realOrResolved(p) {
  try { return realpathSync(p); } catch { /* not there yet */ }
  const parent = path.dirname(p);
  if (parent === p) return p;
  return path.join(realOrResolved(parent), path.basename(p));
}
export function allowedRoots(root) {
  const roots = new Set();
  for (const dir of [root, os.tmpdir(), '/tmp']) {
    if (!dir) continue;
    try { roots.add(realpathSync(dir)); } catch { /* absent */ }
  }
  return [...roots];
}
// Resolved the way the system will: one component at a time, following links before "..", so
// "link/.." means the link target's parent, not the folder holding the link.
function resolveTarget(target, cwd) {
  const expanded = target === '~' || target.startsWith('~/') ? path.join(os.homedir(), target.slice(1)) : target;
  let current = path.isAbsolute(expanded) ? path.parse(expanded).root : realOrResolved(cwd);
  for (const part of expanded.split(/[\\/]+/).filter(Boolean)) {
    if (part === '.') continue;
    if (part === '..') { current = path.dirname(current); continue; }
    current = realOrResolved(path.join(current, part));
  }
  return current;
}
export function insideAllowed(target, { root, cwd = root, roots = allowedRoots(root) }) {
  if (typeof target !== 'string' || !target || target.includes('\0') || !path.isAbsolute(cwd ?? '')) return false;
  const full = resolveTarget(target, cwd);
  return roots.some((base) => full === base || full.startsWith(`${base}${path.sep}`));
}

// Files an edit may never touch under a rule: Git, YallaFlow and agent configuration, hooks,
// and files that set up a shell or a package manager. They always ask.
const PROTECTED_DIRS = new Set(['.git', '.yallaflow', '.claude', '.codex', '.vscode', '.idea', '.husky', '.githooks', '.devcontainer', '.github']);
const PROTECTED_FILES = new Set(['.envrc', '.npmrc', '.yarnrc', '.yarnrc.yml', '.pnpmfile.cjs', '.gitmodules', '.gitattributes', '.gitconfig', '.mcp.json', 'CLAUDE.md', 'AGENTS.md', '.bashrc', '.zshrc', '.profile']);
export function editAllowed(target, place) {
  if (!insideAllowed(target, place)) return false;
  const full = resolveTarget(target, place.cwd ?? place.root);
  const base = place.roots.find((entry) => full === entry || full.startsWith(`${entry}${path.sep}`));
  const parts = path.relative(base, full).split(path.sep);
  if (parts.some((part) => PROTECTED_DIRS.has(part))) return false;
  return !PROTECTED_FILES.has(parts.at(-1));
}

// ----- read-only commands -----
// Each program: the short flag letters it may take (combined, like -la), the long flags, and
// flags followed by a number. Anything else asks. Every other argument is a path that must be
// inside the project or temporary folder; after "--" every argument is a path.
const READ = {
  cat: { short: 'nbsETAv', long: ['--number', '--show-all'] },
  head: { short: 'qv', number: ['-n', '-c'], long: [] },
  tail: { short: 'qv', number: ['-n', '-c'], long: [] }, // no -f: it never ends
  wc: { short: 'lwcmL', long: ['--lines', '--words', '--bytes', '--chars'] },
  ls: { short: 'laAhRtrS1dFp', long: ['--all', '--human-readable'] },
  stat: { short: '', long: [] },
  file: { short: 'bi', long: ['--brief', '--mime'] }
};
const SEARCH = {
  grep: { short: 'rnilwcvsHhoqxFEI', long: ['--line-number', '--ignore-case', '--files-with-matches', '--count', '--invert-match', '--recursive', '--word-regexp', '--fixed-strings', '--extended-regexp', '--no-messages'] },
  rg: { short: 'nilwcvsSFH', long: ['--line-number', '--ignore-case', '--files-with-matches', '--count', '--invert-match', '--word-regexp', '--fixed-strings', '--hidden', '--smart-case'] }
};
const FIND_FLAGS = new Set(['-print', '-o', '-or', '-a', '-and', '-not', '!']);
const FIND_VALUE = new Set(['-name', '-iname', '-type', '-maxdepth', '-mindepth', '-path', '-ipath']);
// `<program> --version` for a small list of well-known programs only.
const VERSIONED = new Set(['node', 'npm', 'pnpm', 'yarn', 'python', 'python3', 'pip', 'pip3', 'php', 'composer', 'ruby', 'deno', 'bun', 'docker', 'codex', 'claude', 'java', 'go', 'rustc', 'cargo', 'dotnet']);

function flagOk(arg, spec) {
  if (arg.startsWith('--')) return spec.long.includes(arg);
  return arg.length > 1 && [...arg.slice(1)].every((letter) => spec.short.includes(letter));
}
// → the path arguments, or null when an argument is not allowed.
function readPaths(name, args) {
  const paths = [];
  if (READ[name]) {
    const spec = READ[name];
    let ended = false;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (ended || !arg.startsWith('-') || arg === '-') { if (arg === '-') return null; paths.push(arg); continue; }
      if (arg === '--') { ended = true; continue; }
      if (spec.number?.includes(arg) && /^\d+$/.test(args[i + 1] ?? '')) { i++; continue; }
      if (spec.number?.some((flag) => arg.startsWith(flag) && /^\d+$/.test(arg.slice(flag.length)))) continue;
      if (!flagOk(arg, spec)) return null;
    }
    if (!paths.length && name !== 'ls') return null; // no file: it would read the terminal
    return paths.length ? paths : ['.'];
  }
  if (SEARCH[name]) {
    const spec = SEARCH[name];
    const positional = [];
    let ended = false;
    for (const arg of args) {
      if (ended || !arg.startsWith('-')) { positional.push(arg); continue; }
      if (arg === '--') { ended = true; continue; }
      if (!flagOk(arg, spec)) return null; // -e, -f, --regexp, --pre, --files, -R, -L, -z … ask
    }
    if (!positional.length) return null;
    if (positional.length === 1 && name === 'grep') return null; // grep without a file reads the terminal
    return positional.length > 1 ? positional.slice(1) : ['.'];
  }
  if (name === 'find') {
    let i = 0;
    for (; i < args.length && !args[i].startsWith('-') && args[i] !== '!'; i++) paths.push(args[i]);
    if (!paths.length) return null; // -H, -L, -P or an expression first: ask
    for (; i < args.length; i++) {
      const arg = args[i];
      if (FIND_FLAGS.has(arg)) continue;
      if (FIND_VALUE.has(arg) && args[i + 1] !== undefined && !args[i + 1].startsWith('-')) { i++; continue; }
      return null;
    }
    return paths;
  }
  return null;
}

export function isReadOnlyArgv(argv, place) {
  if (!argv?.length) return false;
  const program = argv[0];
  if (program.includes('/') || program.includes('\\')) return false; // ./cat is not cat
  const args = argv.slice(1);
  if (args.length === 1 && (args[0] === '--version' || args[0] === '-v') && VERSIONED.has(program)) return true;
  const paths = readPaths(program, args);
  return Boolean(paths) && paths.every((entry) => insideAllowed(entry, place));
}

// ----- YallaFlow commands -----
// Only commands an agent runs to do and record its own work. Commands that decide for the
// developer (approve, feedback, answer, resolve, hold, close, reopen), set up or change the
// project or the console, or copy files in (intake) always ask.
const YF_ANY = new Set(['intelligence', 'status', 'brief', 'guide', 'resume', 'handoff', 'skill', 'inspect', 'snapshot', 'overview', 'progress', 'next', 'ready', 'checkpoint', 'advance', 'finish', 'route', 'start', 'activate', 'feature', 'bug', 'change', 'investigate', 'refactor', 'release', 'operation', '--version', '-v', '--help', '-h']);
const YF_SUB = {
  limitation: ['add', 'list'],
  // PF-0238: an agent records drafts and review proposals and reads plans; approving drafts and
  // applying, declining or rejecting proposals is the developer's and always asks.
  knowledge: ['propose', 'promote', 'reject', 'review', 'list', 'show', 'draft', 'propose-review', 'review-plan'],
  requirement: ['record', 'list', 'show'],
  convergence: ['record', 'status', 'show'],
  impact: ['status', 'assess'],
  purpose: ['set', 'show'],
  // 1.6.0 Tracker Inbox: reading only. Pulling a ticket (copies files in, picks it up in the
  // tracker) and every tracker write (sync, comment, transition, release) always ask.
  inbox: ['list'],
  tracker: ['status'],
  question: ['add', 'list'],
  baseline: ['start', 'draft', 'show', 'status'],
  context: ['status', 'affected', 'show', 'list', 'history', 'diff', 'related'],
  source: ['show', 'list'],
  // PF-0202: read-only checks, and the agent's own runtime proposal (saving, trusting, starting
  // and stopping services stay the developer's).
  upgrade: ['status', 'plan'],
  refresh: ['check', 'preview', 'backups'],
  shared: ['status', 'check'],
  work: ['show'],
  verify: ['list'],
  runtime: ['list', 'status', 'suggest', 'analyze', 'review', 'logs']
};
// PF-0202: read-only commands allowed unless they carry the one flag or action that writes.
const YF_READ = { doctor: (rest) => !rest.includes('--clear-lock'), health: () => true, branches: (rest) => rest[0] !== 'configure' };
// PF-0202: `yallaflow <command> … --help` only prints help (src/cli.js helpScanScope); an
// exact --help/-h before any `--` is allowed for every command. After `--` it is an argument.
function yallaflowHelp(argv) {
  const end = argv.indexOf('--');
  return argv.slice(2, end < 0 ? argv.length : end).some((a) => a === '--help' || a === '-h');
}
function yallaflowAllowed(argv, place) {
  const [, command, action] = argv;
  const runtimePlan = command === 'runtime' && action === 'plan' && ['show', 'propose'].includes(argv[3]);
  // PF-0238: masked diffs only; revealing secret values to an agent always asks.
  if (command === 'context' && action === 'diff' && argv.some((arg) => arg === '--reveal' || arg.startsWith('--reveal='))) return false;
  // PF-0238: `knowledge session status` only reads.
  if (command === 'knowledge' && action === 'session' && argv[3] === 'status') return true;
  if (!(YF_ANY.has(command) || (YF_SUB[command] ?? []).includes(action) || YF_READ[command]?.(argv.slice(2)) || runtimePlan || yallaflowHelp(argv))) return false;
  // Files given to a command (--file x.json) must be inside the project or temporary folder.
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    const value = arg === '--file' ? argv[i + 1] : arg.startsWith('--file=') ? arg.slice(7) : null;
    if (value !== null && (value === undefined || !insideAllowed(value, place))) return false;
  }
  return true;
}
// `yallaflow verify <id> -- <program> …`, never --shell, and never a shell, an inline script
// (node -e, python -c …) or a download-and-run tool after "--".
const INLINE = { node: ['-e', '--eval', '-p', '--print'], python: ['-c'], python3: ['-c'], ruby: ['-e'], perl: ['-e', '-E'], php: ['-r'], deno: ['eval'], bun: ['-e', '--eval'] };
const RUNNERS = new Set(['npx', 'uvx', 'pipx', 'bunx', 'dlx', 'env', 'xargs', 'nohup', 'sudo', 'doas', 'eval', 'exec', 'time', 'timeout', 'nice']);
function verifyAllowed(argv) {
  const at = argv.indexOf('--');
  if (argv[1] !== 'verify' || at < 0 || at === argv.length - 1) return false;
  if (argv.slice(0, at).some((arg) => arg === '--shell' || arg.startsWith('--shell='))) return false;
  const program = argv[at + 1];
  const name = path.basename(program);
  const rest = argv.slice(at + 2);
  if (SHELLS.has(name) || RUNNERS.has(name)) return false;
  if ((INLINE[name] ?? []).some((flag) => rest.some((arg) => arg === flag || arg.startsWith(`${flag}=`)))) return false;
  if (['npm', 'pnpm', 'yarn', 'bun'].includes(name) && ['exec', 'x', 'dlx'].includes(rest[0])) return false;
  return true;
}

// ----- what a request is -----
const CLAUDE_READ = new Set(['Read', 'Grep', 'Glob', 'LS']);
const CLAUDE_EDIT = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const GLOB_CHAR = /[*?[\]{}]/;

// request: { provider, kind, argv?, command?, paths, cwd, claudeInput: { tool, preview } }
// → facts used to offer and to match rules. Unknown or unclear requests give no facts.
export function classify(request, { root }) {
  const roots = allowedRoots(root);
  const facts = { exactKey: null, yallaflow: false, verifyArgv: false, readOnly: false, edit: false };
  let argv = null;
  let readTargets = [];
  let editTargets = [];
  let cwd = root;
  let claudeBash = false;
  if (request?.provider === 'claude') {
    const tool = String(request.claudeInput?.tool ?? '');
    let input = null;
    try { input = JSON.parse(String(request.claudeInput?.preview ?? '')); } catch { return facts; } // shortened or not JSON: ask
    if (!input || typeof input !== 'object' || Array.isArray(input)) return facts;
    if (tool === 'Bash' && typeof input.command === 'string') { argv = commandArgv(input.command); claudeBash = true; }
    else if (CLAUDE_READ.has(tool)) {
      const base = input.file_path ?? input.path ?? root;
      if (typeof base !== 'string') return facts;
      readTargets = [base];
      // A Glob pattern lists files too: no "..", and its fixed part (before the first wildcard)
      // must stay inside, so an absolute pattern cannot list elsewhere.
      if (tool === 'Glob') {
        if (typeof input.pattern !== 'string' || input.pattern.split(/[\\/]/).includes('..')) return facts;
        const fixed = [];
        for (const part of input.pattern.split('/')) { if (GLOB_CHAR.test(part)) break; fixed.push(part); }
        const prefix = fixed.join('/');
        readTargets.push(path.isAbsolute(input.pattern) ? prefix || '/' : path.resolve(path.isAbsolute(base) ? base : path.resolve(root, base), prefix || '.'));
      }
    } else if (CLAUDE_EDIT.has(tool)) editTargets = [input.file_path ?? input.notebook_path].filter((entry) => typeof entry === 'string');
    else return facts;
    if (!readTargets.length && !editTargets.length && !argv) return facts;
  } else {
    if (request?.cwd !== undefined && request.cwd !== null) {
      if (typeof request.cwd !== 'string' || !path.isAbsolute(request.cwd)) return facts;
      cwd = request.cwd;
    }
    if (Array.isArray(request?.argv) && request.argv.length) argv = commandArgv(request.argv);
    else if (typeof request?.command === 'string' && request.command.trim()) argv = commandArgv(request.command.trim());
    const paths = Array.isArray(request?.paths) ? request.paths.filter((entry) => typeof entry === 'string') : [];
    const isCommand = Boolean(request?.argv?.length || request?.command);
    if (!isCommand && paths.length) {
      if (request.kind === 'edit' || request.kind === 'delete') editTargets = paths; // a move's destination may be unlisted: ask
      else if (request.kind === 'read' || request.kind === 'search') readTargets = paths;
    }
  }
  const place = { root, cwd, roots };
  if (argv) {
    facts.exactKey = `${request.provider ?? ''}\0${cwd}\0${JSON.stringify(argv)}`;
    // Claude Code's shell keeps its own working folder between commands: only absolute paths count.
    const argPlace = claudeBash ? { ...place, cwd: '/nonexistent-relative-paths-are-not-trusted' } : place;
    const isYallaflow = argv[0] === 'yallaflow';
    facts.yallaflow = isYallaflow && argv.length > 1 && yallaflowAllowed(argv, argPlace);
    facts.verifyArgv = isYallaflow && verifyAllowed(argv);
    facts.readOnly = isReadOnlyArgv(argv, argPlace);
  }
  if (readTargets.length) facts.readOnly = readTargets.every((entry) => insideAllowed(entry, place));
  if (editTargets.length) facts.edit = editTargets.every((entry) => editAllowed(entry, place));
  return facts;
}

// The rules a request card may offer (Run to finish is offered by the chat, not by a card).
export function offeredRules(facts) {
  return [facts.exactKey ? 'exact' : null, facts.yallaflow ? 'yallaflow' : null, facts.readOnly ? 'read-only' : null].filter(Boolean);
}

export function ruleCovers(rule, facts) {
  switch (rule.kind) {
    case 'exact': return Boolean(facts.exactKey) && facts.exactKey === rule.key;
    case 'yallaflow': return facts.yallaflow;
    case 'read-only': return facts.readOnly;
    case 'run-to-finish': return facts.yallaflow || facts.verifyArgv || facts.readOnly || facts.edit;
    default: return false;
  }
}

// The rules of one project, each tied to the session it was made in.
export class SessionRules {
  constructor() { this.rules = []; this.seeded = new Set(); }
  // PF-0202: each session starts with the yallaflow rule, once. Stopping it is final for that
  // session: the key stays seeded, so the rule is never added back behind the developer's back.
  seedDefault(sessionKey) {
    if (!sessionKey || this.seeded.has(sessionKey)) return false;
    this.seeded = new Set([sessionKey]);
    this.add(sessionKey, { kind: 'yallaflow', label: 'default' });
    return true;
  }
  // Only the current session's rules stay; anything else ended with its session.
  current(sessionKey) {
    this.rules = sessionKey ? this.rules.filter((rule) => rule.sessionKey === sessionKey) : [];
    return this.rules;
  }
  add(sessionKey, { kind, key = null, workId = null, label = null }) {
    if (!sessionKey) throw Object.assign(new Error('A rule needs a running agent session.'), { status: 409, code: 'NO_SESSION' });
    if (!RULE_KINDS.includes(kind)) throw Object.assign(new Error(`Unknown rule ${kind}.`), { status: 400, code: 'BAD_RULE' });
    this.current(sessionKey);
    const same = this.rules.find((rule) => rule.kind === kind && rule.key === key && rule.workId === workId);
    if (same) return same;
    const rule = { id: `R-${randomBytes(4).toString('hex')}`, kind, key, workId, label, sessionKey, createdAt: new Date().toISOString() };
    this.rules.push(rule);
    return rule;
  }
  remove(id) {
    const before = this.rules.length;
    this.rules = this.rules.filter((rule) => rule.id !== id);
    return this.rules.length !== before;
  }
  clear() { this.rules = []; }
  match(sessionKey, facts) {
    return this.current(sessionKey).find((rule) => ruleCovers(rule, facts)) ?? null;
  }
  // What the page shows: never the exact key's internals.
  view(sessionKey) {
    return this.current(sessionKey).map(({ id, kind, workId, label, createdAt }) => ({ id, kind, workId, label, createdAt }));
  }
}
