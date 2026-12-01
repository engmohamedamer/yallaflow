// PF-0237: narrow evidence fingerprints. Evidence cited as `path#Symbol` or `path:12-40` records,
// besides the file hash, a fingerprint of just the symbol's text or the cited lines. Freshness then
// follows the code the fact depends on: an edit elsewhere in the file keeps the evidence
// unchanged, an edit inside the symbol or range changes it, a range whose lines only moved is
// found again by content, and a symbol that can no longer be found is missing.
//
// The symbol finder is deliberately small and conservative: it recognises definitions in
// JavaScript/TypeScript, Python, PHP and Go (function, class, method, const/let/var, Go func and
// type), and `Outer.inner` for a member of a class. When it cannot find the symbol at recording
// time, no fingerprint is recorded and the file-level rule applies, exactly as before.
import { createHash } from 'node:crypto';

const sha = (text) => `sha256:${createHash('sha256').update(text).digest('hex')}`;
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MAX_RANGE_LINES = 2000;

function definitionPatterns(name, { members = false } = {}) {
  const n = escape(name);
  const top = [
    new RegExp(`^[ \\t]*(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?function\\s*\\*?\\s*${n}\\s*[(<]`, 'gm'),
    new RegExp(`^[ \\t]*(?:export\\s+)?(?:default\\s+)?(?:abstract\\s+)?(?:final\\s+)?class\\s+${n}\\b`, 'gm'),
    new RegExp(`^[ \\t]*(?:export\\s+)?(?:const|let|var)\\s+${n}\\s*[=:]`, 'gm'),
    new RegExp(`^[ \\t]*(?:export\\s+)?(?:interface|type|enum)\\s+${n}\\b`, 'gm'),
    new RegExp(`^[ \\t]*(?:async\\s+)?def\\s+${n}\\s*\\(`, 'gm'),
    new RegExp(`^[ \\t]*(?:(?:public|private|protected|static|final|abstract)\\s+)*function\\s+&?${n}\\s*\\(`, 'gm'),
    new RegExp(`^func\\s+(?:\\([^)\\n]*\\)\\s*)?${n}\\s*[(\\[]`, 'gm'),
    new RegExp(`^type\\s+${n}\\b`, 'gm')
  ];
  if (!members) return top;
  // Inside a class body only: a method whose body opens on the same line, or a property.
  return [...top,
    new RegExp(`^[ \\t]+(?:(?:public|private|protected|static|readonly|async|get|set|override)\\s+)*\\*?${n}\\s*\\([^)\\n]*\\)\\s*(?::[^{\\n]*)?\\{`, 'gm'),
    new RegExp(`^[ \\t]+(?:(?:public|private|protected|static|readonly|override)\\s+)*${n}\\s*(?::[^=\\n;]*)?=[^=>]`, 'gm')];
}

// Comments become spaces (same offsets), so a commented-out definition never matches.
function maskComments(text) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < text.length) {
    const ch = text[i];
    const next = text[i + 1];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < text.length) { out += next; i += 2; continue; }
      if (ch === quote || (ch === '\n' && quote !== '`')) quote = null;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') { const end = text.indexOf('\n', i); const stop = end < 0 ? text.length : end; out += ' '.repeat(stop - i); i = stop; continue; }
    if (ch === '/' && next === '*') { const end = text.indexOf('*/', i + 2); const stop = end < 0 ? text.length : end + 2; out += text.slice(i, stop).replace(/[^\n]/g, ' '); i = stop; continue; }
    if (ch === '#' && /(^|\n)[ \t]*$/.test(text.slice(Math.max(0, i - 200), i))) { const end = text.indexOf('\n', i); const stop = end < 0 ? text.length : end; out += ' '.repeat(stop - i); i = stop; continue; }
    if (ch === '"' || ch === '\'' || ch === '`') quote = ch;
    out += ch;
    i += 1;
  }
  return out;
}

// The end offset of a definition starting at `start`: brace matching for C-like syntax
// (strings and comments skipped), indentation for Python, the end of the statement otherwise.
function extentFrom(text, start) {
  const lineEnd = text.indexOf('\n', start);
  const header = text.slice(start, lineEnd < 0 ? text.length : lineEnd);
  if (/^\s*(?:async\s+)?(?:def|class)\s+\w+.*:\s*(#.*)?$/.test(header) && !header.includes('{')) {
    const indent = /^[ \t]*/.exec(header)[0].length;
    const lines = text.slice(start).split('\n');
    let end = start + lines[0].length;
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim() && /^[ \t]*/.exec(line)[0].length <= indent) break;
      end += line.length + 1;
    }
    return end;
  }
  let depth = 0;
  let opened = false;
  let quote = null;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (quote) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') { const nl = text.indexOf('\n', i); i = nl < 0 ? text.length : nl; continue; }
    if (ch === '/' && next === '*') { const close = text.indexOf('*/', i + 2); i = close < 0 ? text.length : close + 1; continue; }
    if (ch === '"' || ch === '\'' || ch === '`') { quote = ch; continue; }
    if (ch === '{') { depth += 1; opened = true; continue; }
    if (ch === '}') {
      depth -= 1;
      if (opened && depth === 0) return i + 1;
      continue;
    }
    if (!opened && ch === ';' && depth === 0) return i + 1;
    if (!opened && ch === '\n' && i > start && !/[=,(\[{:]\s*$/.test(text.slice(start, i)) && !/^\s*[.)\]}]/.test(text.slice(i + 1, i + 40))) {
      // a one-line declaration with no body (const x = 1, type alias)
      if (!/\b(function|class|def|func|interface|enum)\b/.test(text.slice(start, i))) return i;
    }
  }
  return text.length;
}

// → { start, end } | 'missing' | 'ambiguous'
function findIn(text, masked, name, from, to, members) {
  const scope = masked.slice(from, to);
  const starts = new Set();
  for (const pattern of definitionPatterns(name, { members })) for (const match of scope.matchAll(pattern)) starts.add(from + match.index);
  if (!starts.size) return 'missing';
  if (starts.size > 1) return 'ambiguous';
  const start = [...starts][0];
  return { start, end: Math.min(extentFrom(masked, start), to) };
}

// → { text } | { missing: true } | { ambiguous: true }
export function lookupSymbol(text, symbol) {
  const parts = String(symbol).split(/\.|::/).filter(Boolean);
  if (!parts.length || parts.some((part) => part.length > 200)) return { missing: true };
  const masked = maskComments(text);
  let span = { start: 0, end: text.length };
  for (const [index, part] of parts.entries()) {
    const found = findIn(text, masked, part, span.start, span.end, index > 0);
    if (found === 'missing') return { missing: true };
    if (found === 'ambiguous') return { ambiguous: true };
    span = found;
  }
  return { text: text.slice(span.start, span.end) };
}

// → the symbol's source text, or null when it cannot be found unambiguously.
export function symbolText(text, symbol) {
  return lookupSymbol(text, symbol).text ?? null;
}

function rangeOf(locator) {
  const match = /^(\d+)(?:-(\d+))?$/.exec(String(locator));
  if (!match) return null;
  const first = Number(match[1]);
  const last = Number(match[2] ?? match[1]);
  if (first < 1 || last < first || last - first + 1 > MAX_RANGE_LINES) return null;
  return { first, last };
}
const normalizeLines = (lines) => lines.map((line) => line.replace(/\s+$/, '')).join('\n');

// The fingerprint to record for an evidence entry, or null when none applies.
export function evidenceFingerprint(text, entry) {
  if (entry.symbol) {
    const found = symbolText(text, entry.symbol);
    return found === null ? null : sha(found.replace(/\s+$/gm, ''));
  }
  if (entry.range) {
    const range = rangeOf(entry.range);
    if (!range) return null;
    const lines = text.split('\n');
    if (range.last > lines.length) return null;
    return sha(normalizeLines(lines.slice(range.first - 1, range.last)));
  }
  return null;
}

const substantive = (lines) => lines.filter((line) => (line.match(/[A-Za-z0-9]/g) ?? []).length >= 3).length >= 2;
const MOVE_WINDOW = 2000;

// → 'unchanged' | 'changed' | 'missing' for an entry that carries a fingerprint.
export function fingerprintStatus(text, entry) {
  if (entry.symbol) {
    const found = lookupSymbol(text, entry.symbol);
    if (found.missing) return 'missing';
    if (found.ambiguous) return 'changed';
    return sha(found.text.replace(/\s+$/gm, '')) === entry.fingerprint ? 'unchanged' : 'changed';
  }
  if (entry.range) {
    const range = rangeOf(entry.range);
    if (!range) return 'changed';
    const lines = text.split('\n');
    const size = range.last - range.first + 1;
    if (range.last <= lines.length && sha(normalizeLines(lines.slice(range.first - 1, range.last))) === entry.fingerprint) return 'unchanged';
    // The same lines, moved nearby: found again by content, only for short, substantive and
    // unique text (bounded: at most 4,001 positions × 200 lines).
    if (size > 200) return 'changed';
    const from = Math.max(0, range.first - 1 - MOVE_WINDOW);
    const to = Math.min(lines.length - size, range.first - 1 + MOVE_WINDOW);
    let hits = 0;
    for (let start = from; start <= to; start++) {
      const candidate = lines.slice(start, start + size);
      if (sha(normalizeLines(candidate)) !== entry.fingerprint) continue;
      if (!substantive(candidate)) return 'changed';
      hits += 1;
      if (hits > 1) return 'changed';
    }
    return hits === 1 ? 'unchanged' : 'changed';
  }
  return 'changed';
}
