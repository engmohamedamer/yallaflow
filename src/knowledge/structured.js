// PF-0237: structured project knowledge. A fact or candidate may carry a `body` describing a
// product overview (area project), a module (area module) or a business flow (area
// business-flow). The body is validated and redacted here; everything else (freshness, history,
// supersede/dispute/retire, Shared Project staging) is the ordinary fact machinery. A flow's
// step evidence IS the fact's evidence: `bodyEvidence` collects every reference so the fact goes
// stale when any cited file changes.
import { redactSecrets } from '../security/redact.js';

export const STRUCTURED_KINDS = Object.freeze({ product: 'project', module: 'module', 'business-flow': 'business-flow' });
export const STRUCTURED_AREAS = Object.freeze(['module', 'business-flow']);
export const STEP_BASIS = Object.freeze(['code', 'documented', 'inferred', 'question']);
const MAX_TEXT = 1000;
const MAX_NAME = 160;
const MAX_LIST = 40;
const MAX_STEPS = 60;
const MAX_REFS = 12;
const FACT_ID = /^CTX-\d{4,}$/;
const STEP_ID = /^S\d{1,3}$/;

class BodyError extends Error {}
const fail = (where, message) => { throw new BodyError(`${where}: ${message}`); };

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
function only(value, allowed, where) {
  if (!isObject(value)) fail(where, 'must be an object');
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length) fail(where, `unknown field(s) ${unknown.join(', ')}`);
}
function str(value, where, { required = false, max = MAX_TEXT } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) fail(where, 'is required');
    return undefined;
  }
  if (typeof value !== 'string') fail(where, 'must be text');
  // Redacted first, so a stored body re-validates unchanged (redaction can lengthen text).
  const clean = redactSecrets(value.trim());
  if (!clean && required) fail(where, 'is required');
  if (clean.length > max) fail(where, `is limited to ${max} characters`);
  if (clean.includes('\0')) fail(where, 'is not valid text');
  // The Markdown projection uses HTML comments as markers; body text never carries one.
  if (clean.includes('<!--') || clean.includes('-->')) fail(where, 'cannot contain HTML comment markers (<!-- or -->)');
  return clean;
}
function list(value, where, item, { max = MAX_LIST, required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) fail(where, 'needs at least one entry');
    return [];
  }
  if (!Array.isArray(value)) fail(where, 'must be a list');
  if (value.length > max) fail(where, `is limited to ${max} entries`);
  if (required && !value.length) fail(where, 'needs at least one entry');
  return value.map((entry, index) => item(entry, `${where}[${index}]`));
}
const textItem = (entry, where) => str(entry, where, { required: true });
function refs(value, where, { required = false } = {}) {
  return list(value, where, (entry, at) => {
    const ref = str(entry, at, { required: true, max: 400 });
    if (/^[a-z]+:\/\//i.test(ref)) fail(at, 'must be a project path, runtime:, verification:V-### or user: reference');
    return ref;
  }, { max: MAX_REFS, required });
}
function omitEmpty(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && !(Array.isArray(value) && !value.length)));
}

function productBody(body) {
  only(body, ['kind', 'name', 'purpose', 'users', 'capabilities', 'applications', 'constraints', 'risks', 'questions', 'evidence'], 'body');
  return omitEmpty({
    kind: 'product',
    name: str(body.name, 'body.name', { max: MAX_NAME }),
    purpose: str(body.purpose, 'body.purpose', { required: true }),
    users: list(body.users, 'body.users', (entry, at) => {
      only(entry, ['name', 'description', 'evidence'], at);
      return omitEmpty({ name: str(entry.name, `${at}.name`, { required: true, max: MAX_NAME }), description: str(entry.description, `${at}.description`), evidence: refs(entry.evidence, `${at}.evidence`) });
    }),
    capabilities: list(body.capabilities, 'body.capabilities', (entry, at) => {
      if (typeof entry === 'string') return { name: str(entry, at, { required: true, max: MAX_NAME }) };
      only(entry, ['name', 'description', 'flows', 'modules', 'evidence'], at);
      return omitEmpty({ name: str(entry.name, `${at}.name`, { required: true, max: MAX_NAME }), description: str(entry.description, `${at}.description`), flows: list(entry.flows, `${at}.flows`, textItem), modules: list(entry.modules, `${at}.modules`, textItem), evidence: refs(entry.evidence, `${at}.evidence`) });
    }),
    applications: list(body.applications, 'body.applications', (entry, at) => {
      only(entry, ['name', 'description', 'path', 'technology', 'evidence'], at);
      return omitEmpty({ name: str(entry.name, `${at}.name`, { required: true, max: MAX_NAME }), description: str(entry.description, `${at}.description`), path: str(entry.path, `${at}.path`, { max: 300 }), technology: str(entry.technology, `${at}.technology`, { max: 300 }), evidence: refs(entry.evidence, `${at}.evidence`) });
    }),
    constraints: list(body.constraints, 'body.constraints', textItem),
    risks: list(body.risks, 'body.risks', textItem),
    questions: list(body.questions, 'body.questions', textItem),
    evidence: refs(body.evidence, 'body.evidence')
  });
}

function moduleBody(body) {
  only(body, ['kind', 'name', 'responsibility', 'capabilities', 'paths', 'entryPoints', 'apis', 'entities', 'dependsOn', 'flows', 'constraints', 'questions', 'evidence'], 'body');
  return omitEmpty({
    kind: 'module',
    name: str(body.name, 'body.name', { required: true, max: MAX_NAME }),
    responsibility: str(body.responsibility, 'body.responsibility', { required: true }),
    capabilities: list(body.capabilities, 'body.capabilities', textItem),
    paths: list(body.paths, 'body.paths', (entry, at) => {
      const value = str(entry, at, { required: true, max: 300 });
      if (value.startsWith('/') || value.split('/').includes('..')) fail(at, 'must be a path relative to the project root');
      return value.replace(/\/+$/, '');
    }, { required: true }),
    entryPoints: refs(body.entryPoints, 'body.entryPoints'),
    apis: list(body.apis, 'body.apis', textItem),
    entities: list(body.entities, 'body.entities', textItem),
    dependsOn: list(body.dependsOn, 'body.dependsOn', (entry, at) => {
      only(entry, ['module', 'reason', 'evidence'], at);
      return omitEmpty({ module: str(entry.module, `${at}.module`, { required: true, max: MAX_NAME }), reason: str(entry.reason, `${at}.reason`), evidence: refs(entry.evidence, `${at}.evidence`, { required: true }) });
    }),
    flows: list(body.flows, 'body.flows', textItem),
    constraints: list(body.constraints, 'body.constraints', textItem),
    questions: list(body.questions, 'body.questions', textItem),
    evidence: refs(body.evidence, 'body.evidence')
  });
}

function flowBody(body) {
  only(body, ['kind', 'name', 'purpose', 'actors', 'preconditions', 'entryPoints', 'steps', 'alternatives', 'failures', 'rules', 'modules', 'apis', 'entities', 'evidence'], 'body');
  const steps = list(body.steps, 'body.steps', (entry, at) => {
    only(entry, ['id', 'actor', 'action', 'evidence', 'basis', 'next', 'decision'], at);
    const id = str(entry.id, `${at}.id`, { required: true, max: 4 });
    if (!STEP_ID.test(id)) fail(`${at}.id`, 'must look like S1, S2 …');
    const basis = entry.basis ?? 'code';
    if (!STEP_BASIS.includes(basis)) fail(`${at}.basis`, `must be one of ${STEP_BASIS.join(', ')}`);
    const evidence = refs(entry.evidence, `${at}.evidence`, { required: basis === 'code' || basis === 'documented' });
    let decision;
    if (entry.decision !== undefined) {
      only(entry.decision, ['question', 'branches'], `${at}.decision`);
      decision = {
        question: str(entry.decision.question, `${at}.decision.question`, { required: true }),
        branches: list(entry.decision.branches, `${at}.decision.branches`, (branch, bat) => {
          only(branch, ['label', 'to'], bat);
          return { label: str(branch.label, `${bat}.label`, { required: true, max: MAX_NAME }), to: str(branch.to, `${bat}.to`, { required: true, max: 8 }) };
        }, { required: true, max: 8 })
      };
    }
    return omitEmpty({ id, actor: str(entry.actor, `${at}.actor`, { max: MAX_NAME }), action: str(entry.action, `${at}.action`, { required: true }), basis, evidence, next: list(entry.next, `${at}.next`, textItem, { max: 8 }), decision });
  }, { required: true, max: MAX_STEPS });
  const ids = new Set();
  for (const step of steps) {
    if (ids.has(step.id)) fail('body.steps', `step ${step.id} appears twice`);
    ids.add(step.id);
  }
  const knownStep = (value, where) => {
    if (value && !ids.has(value) && !/^(end|done)$/i.test(value)) fail(where, `names unknown step ${value}`);
  };
  steps.forEach((step, index) => {
    for (const next of step.next ?? []) knownStep(next, `body.steps[${index}].next`);
    for (const branch of step.decision?.branches ?? []) knownStep(branch.to, `body.steps[${index}].decision`);
  });
  const path = (entry, at) => {
    only(entry, ['name', 'from', 'description', 'condition', 'outcome', 'at', 'evidence'], at);
    const from = str(entry.from ?? entry.at, `${at}.from`, { max: 8 });
    knownStep(from, `${at}.from`);
    return omitEmpty({ name: str(entry.name, `${at}.name`, { max: MAX_NAME }), from, condition: str(entry.condition, `${at}.condition`), description: str(entry.description, `${at}.description`), outcome: str(entry.outcome, `${at}.outcome`), evidence: refs(entry.evidence, `${at}.evidence`) });
  };
  return omitEmpty({
    kind: 'business-flow',
    name: str(body.name, 'body.name', { required: true, max: MAX_NAME }),
    purpose: str(body.purpose, 'body.purpose', { required: true }),
    actors: list(body.actors, 'body.actors', (entry, at) => str(entry, at, { required: true, max: MAX_NAME }), { required: true, max: 12 }),
    preconditions: list(body.preconditions, 'body.preconditions', textItem),
    entryPoints: list(body.entryPoints, 'body.entryPoints', (entry, at) => {
      only(entry, ['label', 'ref'], at);
      return omitEmpty({ label: str(entry.label, `${at}.label`, { required: true, max: MAX_NAME }), ref: refs(entry.ref === undefined ? undefined : [entry.ref], `${at}.ref`)[0] });
    }, { max: 12 }),
    steps,
    alternatives: list(body.alternatives, 'body.alternatives', path, { max: 20 }),
    failures: list(body.failures, 'body.failures', path, { max: 20 }),
    rules: list(body.rules, 'body.rules', (entry, at) => {
      if (typeof entry === 'string') return { text: str(entry, at, { required: true }) };
      only(entry, ['text', 'factId', 'evidence'], at);
      const factId = str(entry.factId, `${at}.factId`, { max: 12 });
      if (factId && !FACT_ID.test(factId)) fail(`${at}.factId`, 'must be a fact ID (CTX-####)');
      return omitEmpty({ text: str(entry.text, `${at}.text`, { required: true }), factId, evidence: refs(entry.evidence, `${at}.evidence`) });
    }),
    modules: list(body.modules, 'body.modules', textItem, { max: 20 }),
    apis: list(body.apis, 'body.apis', textItem),
    entities: list(body.entities, 'body.entities', textItem),
    evidence: refs(body.evidence, 'body.evidence')
  });
}

// → { area, body } (normalized, redacted) or throws with the field that is wrong.
export function validateBody(body, { area = null } = {}) {
  if (!isObject(body)) throw new Error('The structured body must be a JSON object with a "kind" of product, module or business-flow.');
  const expected = STRUCTURED_KINDS[body.kind];
  if (!expected) throw new Error(`body.kind must be one of: ${Object.keys(STRUCTURED_KINDS).join(', ')}.`);
  if (area && area !== expected) throw new Error(`A ${body.kind} body belongs to the ${expected} area, not ${area}.`);
  try {
    const normalized = body.kind === 'product' ? productBody(body) : body.kind === 'module' ? moduleBody(body) : flowBody(body);
    return { area: expected, body: normalized };
  } catch (error) {
    if (error instanceof BodyError) throw new Error(`Invalid ${body.kind} body — ${error.message}.`);
    throw error;
  }
}

// Every evidence reference a body cites, once, in order.
export function bodyEvidence(body) {
  const out = [];
  const add = (values) => { for (const value of values ?? []) if (value && !out.includes(value)) out.push(value); };
  if (!isObject(body)) return out;
  add(body.evidence);
  for (const user of body.users ?? []) add(user.evidence);
  for (const entry of body.capabilities ?? []) add(entry.evidence);
  for (const app of body.applications ?? []) add(app.evidence);
  add(body.entryPoints?.map?.((entry) => (typeof entry === 'string' ? entry : entry.ref)));
  for (const dep of body.dependsOn ?? []) add(dep.evidence);
  for (const step of body.steps ?? []) add(step.evidence);
  for (const entry of [...(body.alternatives ?? []), ...(body.failures ?? []), ...(body.rules ?? [])]) add(entry.evidence);
  // A module's paths are its scope, not evidence: whole folders would mark it stale on any
  // change beneath them. Its entry points, dependencies and cited evidence back it.
  return out;
}

// The fact's one-line summary for lists, projections and search.
export function bodySummary(body) {
  if (body.kind === 'business-flow') return `Business flow: ${body.name} — ${body.purpose}`.slice(0, 1000);
  if (body.kind === 'module') return `Module: ${body.name} — ${body.responsibility}`.slice(0, 1000);
  return `Product: ${body.purpose}`.slice(0, 1000);
}

// Markdown lines for the projection (context/business-flows.md, context/modules.md, PROJECT.md).
export function renderBody(body) {
  const lines = [];
  const bullet = (label, values) => { if (values?.length) lines.push(`- **${label}:** ${values.join('; ')}`); };
  if (body.kind === 'business-flow') {
    bullet('Actors', body.actors);
    bullet('Preconditions', body.preconditions);
    bullet('Entry points', body.entryPoints?.map((entry) => entry.ref ? `${entry.label} (${entry.ref})` : entry.label));
    lines.push('- **Steps:**');
    for (const step of body.steps) lines.push(`  ${step.id}. ${step.actor ? `${step.actor}: ` : ''}${step.action}${step.basis !== 'code' ? ` _(${step.basis})_` : ''}${step.decision ? ` — ${step.decision.question} ${step.decision.branches.map((branch) => `${branch.label} → ${branch.to}`).join(', ')}` : ''}`);
    bullet('Alternatives', body.alternatives?.map((entry) => `${entry.name ?? entry.condition ?? ''}${entry.from ? ` (from ${entry.from})` : ''}: ${entry.description ?? entry.outcome ?? ''}`));
    bullet('Failures', body.failures?.map((entry) => `${entry.from ? `${entry.from}: ` : ''}${entry.condition ?? ''} → ${entry.outcome ?? entry.description ?? ''}`));
    bullet('Rules', body.rules?.map((rule) => `${rule.text}${rule.factId ? ` (${rule.factId})` : ''}`));
    bullet('Modules', body.modules);
    bullet('APIs', body.apis);
    bullet('Entities', body.entities);
  } else if (body.kind === 'module') {
    bullet('Paths', body.paths);
    bullet('Capabilities', body.capabilities);
    bullet('Entry points', body.entryPoints);
    bullet('Depends on', body.dependsOn?.map((dep) => `${dep.module}${dep.reason ? ` (${dep.reason})` : ''}`));
    bullet('APIs', body.apis);
    bullet('Entities', body.entities);
    bullet('Flows', body.flows);
    bullet('Constraints', body.constraints);
    bullet('Open questions', body.questions);
  } else {
    bullet('Users', body.users?.map((user) => user.description ? `${user.name} — ${user.description}` : user.name));
    bullet('Capabilities', body.capabilities?.map((entry) => entry.name));
    bullet('Applications', body.applications?.map((app) => `${app.name}${app.path ? ` (${app.path})` : ''}`));
    bullet('Constraints', body.constraints);
    bullet('Risks', body.risks);
    bullet('Open questions', body.questions);
  }
  return lines;
}
