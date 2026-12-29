// Work groups (PF-0242): short labels on a work item, stored in meta.yaml `labels` and shared
// with the team through Git. A label only organizes work: it never changes a stage, a gate or
// the lifecycle, so it can be set at any stage, on held, closed and DONE items too.
import path from 'node:path';
import { exists } from '../utils/fs.js';
import { readYaml, writeYaml } from './yaml.js';
import { workspacePath } from './workspace.js';
import { appendRedactedText } from '../security/redact.js';

export const MAX_LABELS = 10;
export const MAX_LABEL_LENGTH = 40;

const key = (label) => label.toLocaleLowerCase();

// One label as it is stored: trimmed, inner whitespace collapsed. Throws on a value that
// cannot be a label (empty, too long, a line break or control character, a comma).
export function cleanLabel(value) {
  if (typeof value !== 'string') throw new Error('A group name must be text.');
  const label = value.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!label) throw new Error('A group name cannot be empty.');
  if (label.length > MAX_LABEL_LENGTH) throw new Error(`A group name is limited to ${MAX_LABEL_LENGTH} characters: ${label.slice(0, 20)}…`);
  if (/[\u0000-\u001f\u007f,]/.test(label)) throw new Error('A group name cannot contain control characters or a comma.');
  return label;
}

// Labels from an untrusted list (a tracker ticket): invalid ones are dropped, never an error.
export function labelsFrom(values) {
  const out = [];
  for (const value of Array.isArray(values) ? values : []) {
    let label;
    try { label = cleanLabel(typeof value === 'string' ? value : value?.name); } catch { continue; }
    if (!out.some((entry) => key(entry) === key(label))) out.push(label);
    if (out.length === MAX_LABELS) break;
  }
  return out;
}

export function workLabels(meta) {
  return labelsFrom(meta?.labels);
}

// Pure: the labels after removing and adding. Names match without regard to case; the first
// spelling stays.
export function applyLabelChange(current, { add = [], remove = [] } = {}) {
  const drop = remove.map(cleanLabel).map(key);
  const missing = drop.filter((entry) => !current.some((label) => key(label) === entry));
  if (missing.length) throw new Error(`Not in this work item's groups: ${missing.join(', ')}.`);
  const next = current.filter((label) => !drop.includes(key(label)));
  for (const label of add.map(cleanLabel)) if (!next.some((entry) => key(entry) === key(label))) next.push(label);
  if (next.length > MAX_LABELS) throw new Error(`A work item can be in at most ${MAX_LABELS} groups.`);
  return next;
}

export async function setWorkLabels(root, workId, change, now = new Date().toISOString()) {
  const workDir = path.join(workspacePath(root), 'work', workId);
  const metaFile = path.join(workDir, 'meta.yaml');
  if (!await exists(metaFile)) throw new Error(`Work item ${workId} was not found.`);
  const meta = await readYaml(metaFile);
  const before = workLabels(meta);
  const after = applyLabelChange(before, change);
  const added = after.filter((label) => !before.includes(label));
  const removed = before.filter((label) => !after.includes(label));
  if (!added.length && !removed.length) return { id: workId, labels: after, added, removed, changed: false };
  if (after.length) meta.labels = after;
  else delete meta.labels;
  meta.updatedAt = now;
  await writeYaml(metaFile, meta);
  const parts = [added.length ? `added ${added.join(', ')}` : '', removed.length ? `removed ${removed.join(', ')}` : ''].filter(Boolean).join('; ');
  await appendRedactedText(path.join(workDir, 'progress.md'), `- ${now} Groups: ${parts}\n`, 'utf8');
  return { id: workId, labels: after, added, removed, changed: true };
}
