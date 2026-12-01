// PF-0230: reading a fact's evidence for review — `context show --json` and `context diff`.
//
// Local-first: the developer runs YallaFlow on their own machine and may look at their own
// project files. This module never writes project state, never logs content, and never sends
// anything anywhere; the console asks it through the local CLI and shows the result to the
// same developer. What it still guards (existing YallaFlow rules, not new restrictions):
//   - only a path that is one of the fact's repository evidence entries;
//   - only inside the project: no `..` escape, no symlink that resolves outside the root;
//   - never secret files (the same names Review & Merge treats as secrets: .env*, keys,
//     certificates) — their content is never shown by the console;
//   - never binary content as text;
//   - secret-looking values are masked by default; `reveal` shows them for local viewing only.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { lstat, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { SAFE_GIT } from '../utils/git-safety.js';
import { redactSecrets } from '../security/redact.js';
import { evidenceStatus, factFreshness } from './freshness.js';
import { formatEvidence } from './evidence.js';
import { factOrigins, lineageOf } from './ledger.js';

export const DIFF_PAGE_LINES = 400;
export const DIFF_SCHEMA = 'yallaflow.evidence-diff/1';
export const FACT_DETAIL_SCHEMA = 'yallaflow.fact-detail/1';
// The rule Review & Merge already applies to files that look like secrets (src/execution/review.js).
export const SECRET_FILE = /(^|\/)(\.env(\..*)?|.*\.pem|.*\.key|id_rsa.*|id_ed25519.*|.*\.p12|.*\.pfx)$/i;
const MAX_DIFF_BYTES = 8 * 1024 * 1024;

export class EvidenceError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const sha256 = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
// Read-only Git only, each call a literal argv after the safety prefix (test 51 scans them).
const GIT_OPTIONS = (root) => ({ cwd: root, encoding: 'utf8', maxBuffer: MAX_DIFF_BYTES });

function lineStats(root, commit, relativePath) {
  if (!commit) return null;
  const result = spawnSync('git', [...SAFE_GIT, 'diff', '--numstat', '--ignore-submodules=all', commit, '--', relativePath], GIT_OPTIONS(root));
  if (result.status !== 0) return null;
  const [added, removed] = result.stdout.trim().split('\t');
  if (added === '-' || removed === '-') return { binary: true };
  return { added: Number(added) || 0, removed: Number(removed) || 0 };
}

const commitAvailable = (root, commit) => Boolean(commit) && spawnSync('git', [...SAFE_GIT, 'cat-file', '-e', `${commit}^{commit}`], GIT_OPTIONS(root)).status === 0;

// The fact as a reviewer needs it: every evidence entry with its own status and change size.
export async function factDetail(root, ledger, fact) {
  const freshness = await factFreshness(root, fact);
  const evidence = [];
  for (const entry of fact.evidence ?? []) {
    const status = entry.type === 'repository' ? await evidenceStatus(root, entry) : 'unchecked';
    const base = entry.gitCommit ?? null;
    evidence.push({
      type: entry.type ?? null,
      path: entry.path ?? null,
      text: formatEvidence(entry),
      status,
      base,
      recordedHash: entry.contentHash ?? null,
      lines: status === 'changed' && entry.type === 'repository' ? lineStats(root, base, entry.path) : null,
      secretFile: entry.type === 'repository' && SECRET_FILE.test(entry.path ?? '')
    });
  }
  const lineage = lineageOf(ledger, fact.id).map((item) => ({ id: item.id, state: item.state, summary: String(item.summary ?? '') }));
  return {
    schema: FACT_DETAIL_SCHEMA,
    fact: {
      id: fact.id, area: fact.area, state: fact.state, confidence: fact.confidence ?? null, provenance: fact.provenance ?? null,
      summary: String(fact.summary ?? ''), note: fact.note ?? null, dispute: fact.dispute ?? null, retired: fact.retired ?? null,
      verifiedAt: fact.verifiedAt ?? null, verifiedAtCommit: fact.verifiedAtCommit ?? null,
      supersedes: fact.supersedes ?? [], supersededBy: fact.supersededBy ?? null,
      origins: factOrigins(fact).map((origin) => ({ workId: origin.workId ?? null, candidateId: origin.candidateId ?? null, baselineFactId: origin.baselineFactId ?? null })),
      createdAt: fact.createdAt ?? null, updatedAt: fact.updatedAt ?? null
    },
    freshness: freshness.status,
    changed: freshness.changed,
    missing: freshness.missing,
    evidence,
    lineage,
    // Each event as recorded, minus the bulky copy of earlier evidence (counted instead).
    history: (fact.history ?? []).map(({ previousEvidence, ...event }) => ({ ...event, ...(previousEvidence ? { previousEvidence: previousEvidence.length } : {}) }))
  };
}

// Resolves a fact's evidence path inside the project, refusing escapes and symlinks out of it.
async function insideProject(root, relativePath) {
  if (typeof relativePath !== 'string' || !relativePath || path.isAbsolute(relativePath) || relativePath.split(/[\\/]/).includes('..')) {
    throw new EvidenceError('EVIDENCE_PATH_INVALID', `${JSON.stringify(relativePath)} is not a project-relative path.`);
  }
  const rootReal = await realpath(root);
  const absolute = path.join(rootReal, relativePath);
  let info = null;
  try {
    info = await lstat(absolute);
  } catch {
    return { absolute, exists: false };
  }
  const resolved = await realpath(absolute).catch(() => null);
  if (!resolved || (resolved !== rootReal && !resolved.startsWith(rootReal + path.sep))) {
    throw new EvidenceError('EVIDENCE_OUTSIDE_PROJECT', `${relativePath} resolves outside the project (symbolic link); it is not shown.`);
  }
  return { absolute: resolved, exists: true, symlink: info.isSymbolicLink(), directory: (await lstat(resolved)).isDirectory() };
}

const looksBinary = (bytes) => bytes.subarray(0, 8000).includes(0);

function page(lines, { offset = 0, limit = DIFF_PAGE_LINES, reveal = false } = {}) {
  const size = Math.max(1, Math.min(DIFF_PAGE_LINES, Number(limit) || DIFF_PAGE_LINES));
  const start = Math.max(0, Math.min(Number(offset) || 0, Math.max(0, lines.length - 1)));
  const slice = lines.slice(start, start + size);
  let masked = 0;
  const shown = reveal ? slice : slice.map((line) => {
    const clean = redactSecrets(line);
    if (clean !== line) masked += 1;
    return clean;
  });
  return {
    offset: start,
    limit: size,
    totalLines: lines.length,
    lines: shown,
    truncated: start + slice.length < lines.length,
    remaining: Math.max(0, lines.length - (start + slice.length)),
    masked: reveal ? 0 : masked,
    revealed: Boolean(reveal)
  };
}

// The change of one evidence file since the fact's recorded commit, one page at a time.
export async function evidenceDiff(root, fact, relativePath, options = {}) {
  const entry = (fact.evidence ?? []).find((item) => item.type === 'repository' && item.path === relativePath);
  if (!entry) throw new EvidenceError('EVIDENCE_NOT_CITED', `${relativePath} is not repository evidence of ${fact.id}.`);
  if (SECRET_FILE.test(relativePath)) throw new EvidenceError('EVIDENCE_SECRET_FILE', `${relativePath} looks like a secret file (.env, key or certificate). YallaFlow never shows its content; open it in your editor if you need to.`);
  const place = await insideProject(root, relativePath);
  const status = await evidenceStatus(root, entry);
  const base = entry.gitCommit ?? null;
  const revision = { path: relativePath, status, base, recordedHash: entry.contentHash ?? null, currentHash: null };
  if (!place.exists) return { schema: DIFF_SCHEMA, factId: fact.id, revision, kind: 'missing', note: `${relativePath} no longer exists in the project.`, ...page([], options) };
  if (place.directory) return { schema: DIFF_SCHEMA, factId: fact.id, revision, kind: 'directory', note: `${relativePath} is a folder; its change cannot be shown as one diff.`, ...page([], options) };
  const bytes = await readFile(place.absolute);
  revision.currentHash = sha256(bytes);
  if (looksBinary(bytes)) return { schema: DIFF_SCHEMA, factId: fact.id, revision, kind: 'binary', note: `${relativePath} is a binary file (${bytes.length} bytes); it is not shown as text.`, ...page([], options) };

  if (!base || !commitAvailable(root, base)) {
    // Honest about history: without the recorded revision nothing can say what changed.
    const why = !base ? 'No revision was recorded with this evidence, so its earlier content is unknown.' : `The recorded revision ${base.slice(0, 12)} is not in this repository (history rewritten or a shallow clone), so its earlier content is unavailable.`;
    return { schema: DIFF_SCHEMA, factId: fact.id, revision, kind: 'current', note: `${why} The current file is shown instead.`, ...page(bytes.toString('utf8').split('\n'), options) };
  }
  const result = spawnSync('git', [...SAFE_GIT, 'diff', '--no-color', '--no-ext-diff', '--ignore-submodules=all', '-U3', base, '--', relativePath], GIT_OPTIONS(root));
  if (result.error || (result.status !== 0 && result.status !== 1)) throw new EvidenceError('EVIDENCE_DIFF_FAILED', `Git could not produce the change of ${relativePath}.`);
  let lines = result.stdout ? result.stdout.replace(/\n$/, '').split('\n') : [];
  // An untracked file has no Git diff: show it as an addition.
  if (!lines.length && status === 'changed' && spawnSync('git', [...SAFE_GIT, 'ls-files', '--error-unmatch', '--', relativePath], GIT_OPTIONS(root)).status !== 0) {
    lines = [`+++ ${relativePath} (not tracked by Git)`, ...bytes.toString('utf8').split('\n').map((line) => `+${line}`)];
  }
  revision.diffHash = sha256(lines.join('\n'));
  return { schema: DIFF_SCHEMA, factId: fact.id, revision, kind: lines.length ? 'diff' : 'unchanged', note: lines.length ? null : `${relativePath} has not changed since ${base.slice(0, 12)}.`, ...page(lines, options) };
}
