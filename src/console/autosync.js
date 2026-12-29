// The console updates the tracker ticket by itself (1.6.0, PF-0205). When a work item
// pulled from the tracker becomes DONE, or is closed, the running console runs the same
// `yallaflow tracker sync <id>` as the "Update the ticket now" button, once. Core keeps
// every rule (write-back on, ticket still held, same tracker, an unchanged state is never
// posted twice). The scan reads local files only; the CLI is the only thing that writes.
//
// One attempt per item and state per console run: a failure stays in tracker.json and on
// the ticket tab and is not retried by itself (the button still works); a new state, or a
// new console run, tries again. A retry never posts the outcome comment a second time
// (PF-0244): `tracker sync` retries only the step that failed. Intermediate stages are never posted.
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { workspacePath, loadWorkMetaOrThrow } from '../core/workspace.js';
import { lifecycleOf } from '../core/lifecycle.js';
import { isWorkId } from '../core/ids.js';
import { loadTrackerLink } from '../tracker/ledger.js';
import { connectionForLink, resolveConnections } from '../tracker/connections.js';

// The state a sync would report for this item, or null when nothing should be sent.
export function syncState(meta, link, settings) {
  if (!link?.claim || !settings?.writeBack || settings.origin !== link.tracker?.origin) return null;
  const lifecycle = lifecycleOf(meta);
  const stage = meta.status ?? meta.stage ?? null;
  if (lifecycle === 'closed') return link.lastSync?.lifecycle === 'closed' ? null : 'closed';
  if (lifecycle === 'open' && stage === 'DONE') return link.lastSync?.stage === 'DONE' && link.lastSync?.lifecycle === 'open' ? null : 'DONE';
  return null;
}

// Work items in this project whose ticket should be told now: [{ id, state }].
export async function dueForSync(root, env = process.env) {
  let names;
  try {
    names = await readdir(path.join(workspacePath(root), 'work'));
  } catch {
    return [];
  }
  const due = [];
  let connections;
  for (const id of names.filter((name) => isWorkId(name)).sort()) {
    const link = await loadTrackerLink(root, id).catch(() => null);
    if (!link?.claim) continue;
    // PF-0218: each link is synced through its own source.
    if (connections === undefined) connections = await resolveConnections(root, env).catch(() => []);
    const connection = connectionForLink(connections, link);
    const settings = connection?.settings ?? null;
    if (!settings) continue;
    // PF-0244: no token for this tracker on this computer: a sync could only fail, and would
    // write that failure into the shared work record. Another teammate's console updates it.
    if (connection.state === 'needs-token') continue;
    const meta = await loadWorkMetaOrThrow(root, id).catch(() => null);
    const state = meta && syncState(meta, link, settings);
    if (state) due.push({ id, state });
  }
  return due;
}

// One per console. check(root) is called after every workspace change and at start; it
// never throws and never runs two scans of the same project at once.
export function createAutoSync(runner, { onResult = () => {}, env = process.env } = {}) {
  const tried = new Set();
  const busy = new Map();
  async function scan(root) {
    for (const { id, state } of await dueForSync(root, env)) {
      const key = `${root}\0${id}\0${state}`;
      if (tried.has(key)) continue;
      tried.add(key);
      const result = await runner.write(root, ['tracker', 'sync', id]).catch((error) => ({ status: 1, stderr: error.message }));
      onResult({ root, id, state, ok: result.status === 0, output: (result.status === 0 ? result.stdout : result.stderr || result.stdout || '').trim() });
    }
  }
  return {
    check(root) {
      if (busy.has(root)) {
        busy.set(root, true);
        return;
      }
      busy.set(root, false);
      const loop = () => scan(root).catch(() => {}).then(() => {
        if (busy.get(root)) {
          busy.set(root, false);
          return loop();
        }
        busy.delete(root);
      });
      loop();
    },
    tried
  };
}
