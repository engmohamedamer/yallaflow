// PF-0237: the Shared Project guard for 1.6.0-only staged knowledge. YallaFlow 1.5.x skips a work
// item whose knowledge.yaml it cannot read when it integrates shared memory (it does not refuse),
// so a staged retirement or a structured module/business-flow/product candidate would be silently
// left out by an older teammate. The existing force-update mechanism prevents that: the first such
// change raises config.yaml yallaflow.minimumVersion to 1.6.0 (every version since 0.3.10 refuses
// to change a project that requires a newer YallaFlow), after the person confirms it with
// --accept-minimum-version 1.6.0. The raise travels with the branch like any shared change.
import path from 'node:path';
import { readYaml, writeYaml } from '../core/yaml.js';
import { isSharedWorkspace, workspacePath } from '../core/workspace.js';
import { compareVersions, parseVersion } from './config.js';
import { STRUCTURED_AREAS } from '../knowledge/structured.js';

export const FEATURE_MINIMUM_VERSION = '1.6.0';

export function needsFeatureMinimum(candidate) {
  return candidate?.body !== undefined || STRUCTURED_AREAS.includes(candidate?.kind) || candidate?.relation?.type === 'retires';
}

export async function featureMinimumStatus(root) {
  const config = await readYaml(path.join(workspacePath(root), 'config.yaml'));
  const current = config?.yallaflow?.minimumVersion ?? null;
  return { config, current, needed: !current || !parseVersion(current) || compareVersions(current, FEATURE_MINIMUM_VERSION) < 0 };
}

// The confirmation is passed explicitly by the CLI flag (never read from the environment, so an
// exported variable cannot satisfy it silently).
let accepted = null;
export function acceptFeatureMinimum(version) {
  accepted = String(version ?? '');
}

function confirmationError(current) {
  return Object.assign(new Error(
    `This Shared Project change (a retirement, or a module, business-flow or product description) can only be integrated by YallaFlow ${FEATURE_MINIMUM_VERSION} or newer; YallaFlow 1.5.x would skip it without saying so. ` +
    `Recording it makes the project require YallaFlow >= ${FEATURE_MINIMUM_VERSION} (it currently requires ${current ? `>= ${current}` : 'no minimum version'}). Teammates on older versions can still read the project but must upgrade to change it.\n\n` +
    `To proceed, run the same command again with --accept-minimum-version ${FEATURE_MINIMUM_VERSION}.\nNo files were changed.`
  ), { code: 'CONFIRM_MINIMUM_VERSION', required: FEATURE_MINIMUM_VERSION, current });
}

// Read-only check (Shared Projects only): throws CONFIRM_MINIMUM_VERSION unless the raise is not
// needed or was accepted. Call it before writing anything.
export async function assertFeatureMinimumAccepted(root) {
  if (!await isSharedWorkspace(root)) return;
  const { current, needed } = await featureMinimumStatus(root);
  if (needed && accepted !== FEATURE_MINIMUM_VERSION) throw confirmationError(current);
}

// Writes the raise (after the staged change itself was written).
export async function ensureFeatureMinimum(root) {
  const { config, current, needed } = await featureMinimumStatus(root);
  if (!needed) return { raised: false };
  if (accepted !== FEATURE_MINIMUM_VERSION) throw confirmationError(current);
  await writeYaml(path.join(workspacePath(root), 'config.yaml'), { ...config, yallaflow: { ...(config.yallaflow ?? {}), minimumVersion: FEATURE_MINIMUM_VERSION } });
  return { raised: true, from: current };
}
