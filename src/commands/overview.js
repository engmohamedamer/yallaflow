import { findProjectRoot } from '../core/workspace.js';
import { collectOverview } from '../overview/collect.js';

// Read-only. `--json` prints one document (schema yallaflow.overview/1) or
// `{ "error": { code, message } }` with exit code 1.
export async function overviewCommand({ json = false } = {}) {
  const root = await findProjectRoot();
  if (!root) {
    if (!json) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
    process.stdout.write(`${JSON.stringify({ error: { code: 'NO_WORKSPACE', message: 'No .yallaflow workspace found. Run `yallaflow init` first.' } })}\n`);
    process.exitCode = 1;
    return;
  }
  let overview;
  try {
    overview = await collectOverview(root);
  } catch (error) {
    if (!json) throw error;
    process.stdout.write(`${JSON.stringify({ error: { code: error.code ?? 'ERROR', message: error.message } })}\n`);
    process.exitCode = 1;
    return;
  }
  if (json) return process.stdout.write(`${JSON.stringify(overview)}\n`);
  const { project, understanding, memory, stack, modules, coverage } = overview;
  console.log(`${project.name} — ${project.kind ?? 'kind not recorded'}`);
  console.log(`Project understanding: ${understanding.state} — ${understanding.label}`);
  if (understanding.ask) console.log(`Ask your agent: ${understanding.ask}`);
  // PF-0222: the same numbers as `context status`; "need care" counts each fact once.
  if (memory.available) console.log(`Project memory: ${memory.current} active (${memory.current - memory.disputed} current · ${memory.disputed} disputed) · ${memory.fresh} fresh · ${memory.toRevalidate ?? memory.mayBeStale + memory.staleEvidence + memory.disputed} to revalidate · ${memory.unresolved} unresolved · ${memory.needsCare ?? 0} need care`);
  else console.log(`Project memory: unavailable (${memory.error})`);
  // PF-0224: one line per technology (stack.components), never a missing count.
  const components = stack.components ?? stack.entries.map((entry) => ({ ...entry, declared: entry.declared ? [entry.declared] : [], count: Number.isInteger(entry.count) ? entry.count : null }));
  const declared = components.filter((entry) => entry.basis === 'declared' && ['framework', 'runtime', 'database', 'cache', 'queue', 'search'].includes(entry.kind));
  if (declared.length) console.log(`Declared stack: ${declared.map((entry) => (entry.declared.length ? `${entry.component} ${entry.declared.join(' / ')}` : entry.component)).join(', ')}`);
  const languages = components.filter((entry) => entry.kind === 'language');
  if (languages.length) console.log(`Languages: ${languages.map((entry) => `${entry.component} (${entry.count === null ? 'declared, no source files counted' : `${entry.count} files`})`).join(', ')}`);
  const own = modules.filter((module) => !module.fixture);
  if (own.length) console.log(`Modules: ${own.map((module) => `${module.path} [${module.ecosystems.join(', ') || '?'}]`).join(' · ')}`);
  if (own.length < modules.length) console.log(`Test fixtures (not modules): ${modules.filter((module) => module.fixture).map((module) => module.path).join(', ')}`);
  for (const module of modules) for (const conflict of module.conflicts) console.log(`Conflict in ${module.path}: ${conflict}`);
  if (stack.unread.length) console.log(`Not read: ${stack.unread.map((entry) => `${entry.path} (${entry.reason})`).join(', ')}`);
  if (coverage.available) console.log(`Coverage: ${coverage.scannedEntries} entries${coverage.truncated ? ' (truncated)' : ''}, ${coverage.sourceFiles} source files, ${coverage.manifests} manifests`);
  console.log('\nMachine-readable: yallaflow overview --json');
}
