import path from 'node:path';
import { readYaml } from '../core/yaml.js';
import { workspacePath } from '../core/workspace.js';
import { PACKAGE_VERSION } from '../version.js';
import { currentBranch } from './git.js';

// Shared Project policy (v0.3.10), recorded in .yallaflow/config.yaml by the one-time,
// explicit `yallaflow shared enable`:
//
//   schemaVersion: 2
//   yallaflow:
//     minimumVersion: 0.3.10-internal.1     every CLI touching this project must be >= this
//   shared:
//     enabled: true
//     enabledAt: <ISO time>
//     integrationBranch: main                the one branch where canonical memory is written
//     sources:
//       storage: git                         git (default) | external (declared policy; no cloud storage)
//       largeFileBytes: 10485760             files above this are reported as candidates for Git LFS
//
// Config schema v2 exists only to make an older YallaFlow notice: a v0.3.9 `doctor`
// fails "schema parsing" on it instead of reporting a shared workspace healthy. A
// single-user workspace keeps schema v1, byte-for-byte unchanged.
export const CONFIG_SCHEMA_V1 = 1;
export const CONFIG_SCHEMA_SHARED = 2;
export const SUPPORTED_CONFIG_SCHEMAS = Object.freeze([CONFIG_SCHEMA_V1, CONFIG_SCHEMA_SHARED]);
export const SOURCE_STORAGE_POLICIES = Object.freeze(['git', 'external']);
export const DEFAULT_LARGE_FILE_BYTES = 10 * 1024 * 1024;
// The first YallaFlow that understands Shared Project state.
export const SHARED_MINIMUM_VERSION = '0.3.10-internal.1';

const SHARED_FIELDS = new Set(['enabled', 'enabledAt', 'integrationBranch', 'sources']);
const SOURCES_FIELDS = new Set(['storage', 'largeFileBytes']);
const YALLAFLOW_FIELDS = new Set(['minimumVersion']);

export async function loadProjectConfig(root) {
  return readYaml(path.join(workspacePath(root), 'config.yaml'));
}

// { enabled: false } for a single-user workspace; the normalized policy otherwise.
export function sharedPolicy(config) {
  const shared = config?.shared;
  if (!shared || shared.enabled !== true) return { enabled: false, minimumVersion: config?.yallaflow?.minimumVersion ?? null };
  return {
    enabled: true,
    enabledAt: shared.enabledAt ?? null,
    integrationBranch: shared.integrationBranch ?? null,
    sources: {
      storage: shared.sources?.storage ?? 'git',
      largeFileBytes: shared.sources?.largeFileBytes ?? DEFAULT_LARGE_FILE_BYTES
    },
    minimumVersion: config?.yallaflow?.minimumVersion ?? null
  };
}

export async function loadSharedPolicy(root) {
  try {
    return sharedPolicy(await loadProjectConfig(root));
  } catch {
    return { enabled: false, minimumVersion: null, unreadable: true };
  }
}

export function validateProjectConfig(config) {
  const errors = [];
  if (!config || typeof config !== 'object' || Array.isArray(config)) return ['config.yaml must be an object.'];
  if (!SUPPORTED_CONFIG_SCHEMAS.includes(config.schemaVersion)) {
    return [`config.yaml schemaVersion ${JSON.stringify(config.schemaVersion)} is not supported by YallaFlow ${PACKAGE_VERSION} (supported: ${SUPPORTED_CONFIG_SCHEMAS.join(', ')}).`];
  }
  if (config.yallaflow !== undefined) {
    const block = config.yallaflow;
    if (!block || typeof block !== 'object' || Array.isArray(block)) errors.push('config.yaml yallaflow must be an object.');
    else {
      const unknown = Object.keys(block).filter((key) => !YALLAFLOW_FIELDS.has(key));
      if (unknown.length) errors.push(`config.yaml yallaflow has unknown field(s): ${unknown.join(', ')}.`);
      if (block.minimumVersion !== undefined && !parseVersion(block.minimumVersion)) errors.push(`config.yaml yallaflow.minimumVersion ${JSON.stringify(block.minimumVersion)} is not a valid version.`);
    }
  }
  errors.push(...validateRequirementsConfig(config.requirements));
  errors.push(...validateBranchesConfig(config.branches));
  errors.push(...validateQualityConfig(config.quality));
  if (config.shared === undefined) {
    if (config.schemaVersion === CONFIG_SCHEMA_SHARED) errors.push('config.yaml schema v2 requires a shared block (written by `yallaflow shared enable`).');
    return errors;
  }
  const shared = config.shared;
  if (!shared || typeof shared !== 'object' || Array.isArray(shared)) return [...errors, 'config.yaml shared must be an object.'];
  const unknown = Object.keys(shared).filter((key) => !SHARED_FIELDS.has(key));
  if (unknown.length) errors.push(`config.yaml shared has unknown field(s): ${unknown.join(', ')}.`);
  if (typeof shared.enabled !== 'boolean') errors.push('config.yaml shared.enabled must be true or false.');
  if (shared.enabled === true) {
    if (config.schemaVersion !== CONFIG_SCHEMA_SHARED) errors.push('an enabled Shared Project requires config.yaml schemaVersion 2.');
    if (!isBranchName(shared.integrationBranch)) errors.push('config.yaml shared.integrationBranch must name a Git branch.');
    if (typeof shared.enabledAt !== 'string' || Number.isNaN(Date.parse(shared.enabledAt))) errors.push('config.yaml shared.enabledAt must be an ISO timestamp.');
    if (!config.yallaflow?.minimumVersion) errors.push('an enabled Shared Project requires config.yaml yallaflow.minimumVersion.');
  }
  if (shared.sources !== undefined) {
    const sources = shared.sources;
    if (!sources || typeof sources !== 'object' || Array.isArray(sources)) errors.push('config.yaml shared.sources must be an object.');
    else {
      const extra = Object.keys(sources).filter((key) => !SOURCES_FIELDS.has(key));
      if (extra.length) errors.push(`config.yaml shared.sources has unknown field(s): ${extra.join(', ')}.`);
      if (sources.storage !== undefined && !SOURCE_STORAGE_POLICIES.includes(sources.storage)) errors.push(`config.yaml shared.sources.storage must be one of: ${SOURCE_STORAGE_POLICIES.join(', ')}.`);
      if (sources.largeFileBytes !== undefined && (!Number.isInteger(sources.largeFileBytes) || sources.largeFileBytes < 1)) errors.push('config.yaml shared.sources.largeFileBytes must be a positive integer.');
    }
  }
  return errors;
}

// Optional Connected Requirements settings (v1.1.0). Absent means defaults; nothing
// here enables network access — only `intake ticket --fetch` ever fetches.
//   requirements:
//     providers:
//       github:       { apiUrl: <GitHub Enterprise API URL, e.g. ghe.example.com/api/v3> }
//       jira:         { baseUrl: <site URL, e.g. example.atlassian.net> }
//       azure-devops: { baseUrl: <Azure DevOps Server collection URL> }
//       tracker-api:  { baseUrl, name?, boardId?, tokenVariable?, writeBack?, doneState? }
//                     (1.6.0 Tracker Inbox; full rules in src/tracker/config.js)
const PROVIDER_URL_FIELDS = Object.freeze({ github: 'apiUrl', jira: 'baseUrl', 'azure-devops': 'baseUrl', 'tracker-api': 'baseUrl' });
const PROVIDER_EXTRA_FIELDS = Object.freeze({ 'tracker-api': ['name', 'boardId', 'tokenVariable', 'writeBack', 'doneState'] });

export function validateRequirementsConfig(block) {
  if (block === undefined) return [];
  if (!block || typeof block !== 'object' || Array.isArray(block)) return ['config.yaml requirements must be an object.'];
  const errors = [];
  const extra = Object.keys(block).filter((key) => key !== 'providers' && key !== 'sources');
  if (extra.length) errors.push(`config.yaml requirements has unknown field(s): ${extra.join(', ')}.`);
  if (block.sources !== undefined) errors.push(...ticketSourceErrors(block.sources, block.providers));
  if (block.providers === undefined) return errors;
  if (!block.providers || typeof block.providers !== 'object' || Array.isArray(block.providers)) return [...errors, 'config.yaml requirements.providers must be an object.'];
  for (const [provider, settings] of Object.entries(block.providers)) {
    const field = PROVIDER_URL_FIELDS[provider];
    if (!field) {
      errors.push(`config.yaml requirements.providers has unknown provider ${JSON.stringify(provider)} (known: ${Object.keys(PROVIDER_URL_FIELDS).join(', ')}).`);
      continue;
    }
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
      errors.push(`config.yaml requirements.providers.${provider} must be an object.`);
      continue;
    }
    const unknown = Object.keys(settings).filter((key) => key !== field && !(PROVIDER_EXTRA_FIELDS[provider] ?? []).includes(key));
    if (unknown.length) errors.push(`config.yaml requirements.providers.${provider} has unknown field(s): ${unknown.join(', ')} (credentials never belong in config; use environment variables).`);
    if (settings[field] !== undefined && !/^https?:\/\/[^\s]+$/.test(String(settings[field]))) errors.push(`config.yaml requirements.providers.${provider}.${field} must be an http(s) URL.`);
    if (provider === 'tracker-api') errors.push(...trackerSettingErrors(settings));
  }
  return errors;
}

// 1.6.0 (PF-0217) Ticket Hub sources, shared with the team (never a credential):
//   requirements:
//     sources:
//       - { id: tasks, provider: tracker-api, baseUrl, name?, scope: { boardId },
//           readiness: { kind: enforced }, writeBack?, doneState?, tokenVariable? }
// id is the portable key a project chooses (the same on every machine). The legacy
// providers["tracker-api"] entry is read as source id "tracker-api", so ids must not repeat.
// Known source providers are listed here (src/tracker/sources/index.js holds the modules).
//       - { id: jira, provider: jira, baseUrl (the https address of <site>.atlassian.net), name?,
//           scope: { project: "KEY", jql? }, readiness: { kind: configured, rule: { status } },
//           states?: { in_progress, in_review, done }, assignOnPull?, writeBack?, doneState? }
export const TICKET_SOURCE_PROVIDERS = Object.freeze(['tracker-api', 'jira']);
const SOURCE_FIELDS = new Set(['id', 'provider', 'baseUrl', 'name', 'scope', 'readiness', 'writeBack', 'doneState', 'tokenVariable', 'states', 'assignOnPull']);
const JIRA_ONLY_FIELDS = Object.freeze(['states', 'assignOnPull']);
const JIRA_STATES = Object.freeze(['in_progress', 'in_review', 'done']);
const ENFORCED_READINESS = Object.freeze({ 'tracker-api': true });

function ticketSourceErrors(sources, providers) {
  if (!Array.isArray(sources)) return ['config.yaml requirements.sources must be a list.'];
  const errors = [];
  const ids = new Set(providers && typeof providers === 'object' && providers['tracker-api'] ? ['tracker-api'] : []);
  sources.forEach((entry, index) => {
    const at = `config.yaml requirements.sources[${index}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return errors.push(`${at} must be an object.`);
    const unknown = Object.keys(entry).filter((key) => !SOURCE_FIELDS.has(key));
    if (unknown.length) errors.push(`${at} has unknown field(s): ${unknown.join(', ')} (credentials never belong in config; each developer connects with their own token).`);
    if (typeof entry.id !== 'string' || !/^[a-z][a-z0-9-]{0,39}$/.test(entry.id)) errors.push(`${at}.id must be a short lower-case name (letters, digits, dashes), for example "tasks".`);
    else if (ids.has(entry.id)) errors.push(`${at}.id "${entry.id}" is used twice${entry.id === 'tracker-api' ? ' (the providers["tracker-api"] entry already uses it)' : ''}.`);
    else ids.add(entry.id);
    if (!TICKET_SOURCE_PROVIDERS.includes(entry.provider)) {
      errors.push(`${at}.provider must be one of: ${TICKET_SOURCE_PROVIDERS.join(', ')}.`);
      return;
    }
    const { id: _id, provider: _provider, scope, readiness, ...settings } = entry;
    if (entry.provider === 'jira') return errors.push(...jiraSourceErrors(at, { scope, readiness, settings }));
    const jiraOnly = JIRA_ONLY_FIELDS.filter((key) => entry[key] !== undefined);
    if (jiraOnly.length) errors.push(`${at} has field(s) only a jira source takes: ${jiraOnly.join(', ')}.`);
    if (scope !== undefined && (!scope || typeof scope !== 'object' || Array.isArray(scope) || Object.keys(scope).some((key) => key !== 'boardId'))) errors.push(`${at}.scope must be { "boardId": <number> }.`);
    if (readiness !== undefined) {
      const kind = readiness && typeof readiness === 'object' ? readiness.kind : undefined;
      if (ENFORCED_READINESS[entry.provider] && kind !== 'enforced') errors.push(`${at}.readiness.kind must be "enforced" for ${entry.provider}: the tracker itself enforces approval.`);
      else if (!['enforced', 'configured'].includes(kind)) errors.push(`${at}.readiness.kind must be "enforced" or "configured".`);
      // PF-0219: who must confirm configured readiness (never the automation itself).
      if (readiness?.approval !== undefined && (kind !== 'configured' || !['actor-evidence', 'human-in-yallaflow'].includes(readiness.approval))) errors.push(`${at}.readiness.approval must be "actor-evidence" or "human-in-yallaflow", and only with kind "configured".`);
      const extraReadiness = readiness && typeof readiness === 'object' ? Object.keys(readiness).filter((key) => !['kind', 'approval', 'rule'].includes(key)) : [];
      if (extraReadiness.length) errors.push(`${at}.readiness has unknown field(s): ${extraReadiness.join(', ')}.`);
    }
    if (entry.provider === 'tracker-api') {
      if (settings.baseUrl !== undefined && !/^https?:\/\/[^\s]+$/.test(String(settings.baseUrl))) errors.push(`${at}.baseUrl must be an http(s) URL.`);
      errors.push(...trackerSettingErrors({ ...settings, boardId: scope?.boardId }).map((message) => message.replace('config.yaml requirements.providers.tracker-api', at)));
    }
  });
  return errors;
}

// PF-0243: a Jira Cloud project as a ticket source. Readiness is a status the team chose
// (configured, never an approval); the credential is each developer's own and never here.
function jiraSourceErrors(at, { scope, readiness, settings }) {
  const errors = [];
  const text = (value) => typeof value === 'string' && value.trim().length > 0 && value.length <= 120;
  if (settings.baseUrl === undefined) errors.push(`${at}.baseUrl is required: the Jira site address (https), for example your-team.atlassian.net.`);
  else if (/^https?:\/\/[^/@\s]*@/.test(String(settings.baseUrl))) errors.push(`${at}.baseUrl must not contain credentials; each developer connects with their own token.`);
  // http is accepted for this computer only (a local stand-in in tests), never for a real site.
  else if (!/^https:\/\/[^\s]+$/.test(String(settings.baseUrl)) && !/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/[^\s]*)?$/.test(String(settings.baseUrl))) errors.push(`${at}.baseUrl must be an https URL (the Jira site address).`);
  if (settings.tokenVariable !== undefined) errors.push(`${at}.tokenVariable is not used by a jira source (the environment variables are JIRA_EMAIL and JIRA_API_TOKEN).`);
  if (!scope || typeof scope !== 'object' || Array.isArray(scope) || Object.keys(scope).some((key) => !['project', 'jql'].includes(key))) errors.push(`${at}.scope must be { "project": "<Jira project key>" } (optionally with "jql").`);
  else {
    if (typeof scope.project !== 'string' || !/^[A-Z][A-Z0-9_]{1,19}$/.test(scope.project)) errors.push(`${at}.scope.project must be the Jira project key, for example "VULT".`);
    if (scope.jql !== undefined && !(typeof scope.jql === 'string' && scope.jql.trim() && scope.jql.length <= 500)) errors.push(`${at}.scope.jql must be a JQL condition of at most 500 characters.`);
  }
  if (readiness !== undefined) {
    if (!readiness || typeof readiness !== 'object' || Array.isArray(readiness)) errors.push(`${at}.readiness must be an object.`);
    else {
      if (readiness.kind !== 'configured') errors.push(`${at}.readiness.kind must be "configured" for jira: a status marks an issue as ready; it is not an approval.`);
      if (readiness.approval !== undefined && !['actor-evidence', 'human-in-yallaflow'].includes(readiness.approval)) errors.push(`${at}.readiness.approval must be "actor-evidence" or "human-in-yallaflow".`);
      const extra = Object.keys(readiness).filter((key) => !['kind', 'approval', 'rule'].includes(key));
      if (extra.length) errors.push(`${at}.readiness has unknown field(s): ${extra.join(', ')}.`);
      if (readiness.rule !== undefined && (!readiness.rule || typeof readiness.rule !== 'object' || Array.isArray(readiness.rule) || Object.keys(readiness.rule).some((key) => key !== 'status') || !text(readiness.rule.status))) errors.push(`${at}.readiness.rule must be { "status": "<the Jira status that means ready>" }.`);
    }
  }
  if (settings.states !== undefined) {
    if (!settings.states || typeof settings.states !== 'object' || Array.isArray(settings.states)) errors.push(`${at}.states must be an object.`);
    else for (const [key, value] of Object.entries(settings.states)) {
      if (!JIRA_STATES.includes(key)) errors.push(`${at}.states has unknown state ${JSON.stringify(key)} (known: ${JIRA_STATES.join(', ')}).`);
      else if (!text(value)) errors.push(`${at}.states.${key} must be a Jira status name.`);
    }
  }
  if (settings.assignOnPull !== undefined && typeof settings.assignOnPull !== 'boolean') errors.push(`${at}.assignOnPull must be true or false.`);
  if (settings.writeBack !== undefined && typeof settings.writeBack !== 'boolean') errors.push(`${at}.writeBack must be true or false.`);
  if (settings.doneState !== undefined && !['in_review', 'done'].includes(settings.doneState)) errors.push(`${at}.doneState must be in_review or done.`);
  if (settings.name !== undefined && typeof settings.name !== 'string') errors.push(`${at}.name must be text.`);
  return errors;
}

function trackerSettingErrors(settings) {
  const errors = [];
  const at = 'config.yaml requirements.providers.tracker-api';
  if (settings.baseUrl === undefined) errors.push(`${at}.baseUrl is required.`);
  else if (/^https?:\/\/[^/@\s]*@/.test(String(settings.baseUrl))) errors.push(`${at}.baseUrl must not contain credentials; use the token environment variable.`);
  if (settings.boardId !== undefined && settings.boardId !== null && !(Number.isInteger(settings.boardId) && settings.boardId > 0)) errors.push(`${at}.boardId must be a positive integer.`);
  if (settings.tokenVariable !== undefined && !/^[A-Za-z_][A-Za-z0-9_]{0,100}$/.test(String(settings.tokenVariable))) errors.push(`${at}.tokenVariable must be an environment variable name.`);
  if (settings.writeBack !== undefined && typeof settings.writeBack !== 'boolean') errors.push(`${at}.writeBack must be true or false.`);
  if (settings.doneState !== undefined && !['in_review', 'done'].includes(settings.doneState)) errors.push(`${at}.doneState must be in_review or done.`);
  if (settings.name !== undefined && typeof settings.name !== 'string') errors.push(`${at}.name must be text.`);
  return errors;
}

// Optional quality settings (v1.1.0) inside the existing quality block:
//   quality:
//     qc:    { policy: advisory | strict }   default advisory; strict is an explicit opt-in
//     media: { commit: true | false }        default false: QC/demo media stays local
// Only these two sub-blocks are validated; other quality keys (testingStrategy) are untouched.
export function validateQualityConfig(block) {
  if (block === undefined) return [];
  if (!block || typeof block !== 'object' || Array.isArray(block)) return ['config.yaml quality must be an object.'];
  const errors = [];
  if (block.qc !== undefined) {
    if (!block.qc || typeof block.qc !== 'object' || Array.isArray(block.qc)) errors.push('config.yaml quality.qc must be an object.');
    else {
      const extra = Object.keys(block.qc).filter((key) => key !== 'policy');
      if (extra.length) errors.push(`config.yaml quality.qc has unknown field(s): ${extra.join(', ')}.`);
      if (block.qc.policy !== undefined && !['advisory', 'strict'].includes(block.qc.policy)) errors.push('config.yaml quality.qc.policy must be advisory or strict.');
    }
  }
  if (block.media !== undefined) {
    if (!block.media || typeof block.media !== 'object' || Array.isArray(block.media)) errors.push('config.yaml quality.media must be an object.');
    else {
      const extra = Object.keys(block.media).filter((key) => key !== 'commit');
      if (extra.length) errors.push(`config.yaml quality.media has unknown field(s): ${extra.join(', ')}.`);
      if (block.media.commit !== undefined && typeof block.media.commit !== 'boolean') errors.push('config.yaml quality.media.commit must be true or false.');
    }
  }
  return errors;
}

// The optional config.yaml block:
//   "branches": { "flow": ["dev", "qc", "prod"], "hotfix": "hotfix/*", "remote": "origin" }
// PF-0184 (1.5.5): optional Git Branch Health settings. Older YallaFlow versions ignore this
// top-level block.
export function validateBranchesConfig(block) {
  if (block === undefined) return [];
  const errors = [];
  if (!block || typeof block !== 'object' || Array.isArray(block)) return ['config.yaml branches must be an object.'];
  const unknown = Object.keys(block).filter((key) => !['flow', 'hotfix', 'remote'].includes(key));
  if (unknown.length) errors.push(`config.yaml branches has unknown field(s): ${unknown.join(', ')}.`);
  if (!Array.isArray(block.flow) || block.flow.length < 2 || block.flow.length > 8 || !block.flow.every(isBranchName) || new Set(block.flow).size !== block.flow.length) {
    errors.push('config.yaml branches.flow must list 2 to 8 different branch names, from the first stage to production (for example ["dev", "qc", "prod"]).');
  }
  if (block.hotfix !== undefined && !validBranchPattern(block.hotfix)) errors.push('config.yaml branches.hotfix must be a branch name pattern such as "hotfix/*".');
  if (block.remote !== undefined && !/^[A-Za-z0-9._-]{1,64}$/.test(String(block.remote))) errors.push('config.yaml branches.remote must be a remote name such as "origin".');
  return errors;
}

const validBranchPattern = (value) => typeof value === 'string' && value.length <= 100 && /^[A-Za-z0-9._/*-]+$/.test(value) && !value.startsWith('-') && !value.includes('..');

export function isBranchName(value) {
  return typeof value === 'string' && value.trim() === value && value.length > 0 &&
    !/[\s~^:?*[\\]|\.\.|@\{|^\/|\/$|\.lock$|^-/.test(value);
}

// ---------------------------------------------------------------------------
// Version compatibility: major.minor.patch[-prerelease], semver precedence.

export function parseVersion(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(typeof value === 'string' ? value.trim() : '');
  if (!match) return null;
  return { core: [Number(match[1]), Number(match[2]), Number(match[3])], pre: match[4] ? match[4].split('.') : [] };
}

export function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left || !right) throw new Error(`Cannot compare versions ${JSON.stringify(a)} and ${JSON.stringify(b)}.`);
  for (let index = 0; index < 3; index += 1) {
    if (left.core[index] !== right.core[index]) return left.core[index] < right.core[index] ? -1 : 1;
  }
  if (!left.pre.length || !right.pre.length) return left.pre.length === right.pre.length ? 0 : left.pre.length ? -1 : 1;
  for (let index = 0; index < Math.max(left.pre.length, right.pre.length); index += 1) {
    const x = left.pre[index];
    const y = right.pre[index];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    const xn = /^\d+$/.test(x);
    const yn = /^\d+$/.test(y);
    if (xn && yn) return Number(x) < Number(y) ? -1 : 1;
    if (xn !== yn) return xn ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

// Read-only. { required, installed, compatible, reason? } — required is null when the
// project records no requirement (every single-user workspace before sharing).
export async function checkProjectCompatibility(root, installed = PACKAGE_VERSION) {
  let config;
  try {
    config = await loadProjectConfig(root);
  } catch {
    return { required: null, installed, compatible: true, unreadable: true };
  }
  if (Number.isInteger(config?.schemaVersion) && config.schemaVersion > CONFIG_SCHEMA_SHARED) {
    return { required: null, installed, compatible: false, reason: `config.yaml uses schema v${config.schemaVersion}, written by a newer YallaFlow` };
  }
  const required = config?.yallaflow?.minimumVersion ?? null;
  if (!required) return { required: null, installed, compatible: true };
  if (!parseVersion(required)) return { required, installed, compatible: false, reason: `the project requires an unreadable version ${JSON.stringify(required)}` };
  const compatible = compareVersions(installed, required) >= 0;
  return { required, installed, compatible, ...(compatible ? {} : { reason: `this project requires YallaFlow >= ${required}` }) };
}

export function describeCompatibility(compat) {
  return `Installed: ${compat.installed} · Project requires: ${compat.required ? `>= ${compat.required}` : 'no minimum recorded'}${compat.compatible ? '' : ' — INCOMPATIBLE'}`;
}

export function incompatibleMessage(compat) {
  return `This project cannot be changed with this YallaFlow.\n\n${describeCompatibility(compat)}\nReason: ${compat.reason}.\n\n` +
    'Install a compatible YallaFlow version (see docs/installation.md), then retry. YallaFlow never self-updates or downloads anything.\nNo files were changed.';
}

// The single-writer rule for canonical project memory in a Shared Project: the ledger
// (and its projection) is written only on the integration branch. Every canonical
// write — knowledge integration, baseline approval, reconciliation apply, adoption —
// passes through mutateContextLedger, which calls this first. Single-user workspaces
// are unaffected.
export async function assertCanonicalMemoryWritable(root) {
  const policy = await loadSharedPolicy(root);
  if (!policy.enabled) return;
  const branch = currentBranch(root);
  if (branch && branch === policy.integrationBranch) return;
  throw new Error(
    `This is a Shared Project: canonical project memory (.yallaflow/context/index.yaml) is written only on the integration branch (${policy.integrationBranch}); ` +
    `this checkout is on ${branch ?? 'a detached HEAD'}.\n\n` +
    'On a feature branch, reviewed knowledge is staged with its work item (yallaflow knowledge promote) and integrated after merge (yallaflow shared integrate). ' +
    'Baseline approval and legacy reconciliation are canonical writes: run them on the integration branch.\n\nNothing was changed.'
  );
}
