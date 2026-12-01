import { findProjectRoot } from '../core/workspace.js';
import { collectIntelligence } from '../intelligence/collect.js';

// PF-0236: read-only. `--json` prints one document (schema yallaflow.intelligence/1).
export async function intelligenceCommand({ json = false } = {}) {
  const root = await findProjectRoot();
  if (!root) throw new Error('No .yallaflow workspace found. Run `yallaflow init` first.');
  const doc = await collectIntelligence(root);
  if (json) return process.stdout.write(`${JSON.stringify(doc)}\n`);
  const { derived } = doc;
  console.log(`Project intelligence (derived from code; nothing stored)`);
  console.log(`Scanned ${derived.scan.sourceFiles} source files${derived.scan.truncated ? ' (truncated at the limit)' : ''}; imports parsed for ${derived.scan.parsedLanguages.join(', ') || 'no language'}.`);
  if (derived.scan.unparsed.length) console.log(`No dependency data for: ${derived.scan.unparsed.map((entry) => `${entry.extension} (${entry.files})`).join(', ')}`);
  console.log(`\nModules (${derived.modules.length}, detected from the folder layout — not business domains):`);
  for (const module of derived.modules) console.log(`  ${module.path} [${module.kind}] ${module.files} files${module.dependsOn.length ? ` → ${module.dependsOn.map((edge) => edge.to).join(', ')}` : ''}${module.facts.length ? ` · ${module.facts.length} facts` : ''}`);
  if (derived.externals.length) console.log(`\nServices and integrations (detected): ${derived.externals.map((node) => `${node.label} (${node.kind})`).join(', ')}`);
  const declared = derived.dependencies.filter((dep) => !dep.dev);
  if (declared.length) console.log(`\nRuntime dependencies: ${declared.map((dep) => `${dep.name}${dep.used === true ? ' (imported)' : dep.used === false ? ' (declared; no import found)' : ''}`).join(', ')}`);
  console.log('\nMachine-readable: yallaflow intelligence --json');
}
