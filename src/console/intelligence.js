// PF-0238: agent-assisted Project Intelligence from the console. One explicit request from the
// developer (never on page open) becomes a tracked knowledge session (Core, through the runner)
// and a precise request to the project's agent. The agent records drafts or proposals through
// `yallaflow` commands; nothing is applied until the developer decides in the console.
//
// Delivery: to the agent session this console already has for the project (one the console
// started, or a user-started session connected to it), or a managed session started for it. When none can receive it, the
// request is returned for the developer to paste into their agent (the same honest fallback as
// Terminal mode); the session exists either way, so progress is visible.
import { HttpError } from './create.js';
import { isWorkId } from '../core/ids.js';

export const ASK_TASKS = Object.freeze(['flows', 'intelligence', 'update', 'review']);
const FACT_ID = /^CTX-\d{4,}$/;
const PATH = /^[A-Za-z0-9_./@-][A-Za-z0-9_./@ -]{0,299}$/;
const MAX_FOCUS = 500;

const parse = (stdout) => {
  try {
    return JSON.parse(String(stdout).trim().split('\n').at(-1));
  } catch {
    return null;
  }
};
const clean = (value, max = MAX_FOCUS) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max) : '');

const COMMON = [
  'Rules:',
  '- Read the code; do not modify any project file. Use only yallaflow commands to record what you find.',
  '- Pass the session ID above explicitly to every command. Never approve, apply, decline or reject anything yourself: the developer decides in the console.',
  '- Cite evidence you actually read: path#Symbol or path:12-40 for code, docs paths for documented behaviour. Mark anything you inferred (basis "inferred") or could not settle (basis "question"). Never invent a step, a module or a relationship.',
  '- Never copy secret values; name the setting instead. Do not open .env or key files.',
  '- Write the JSON body files to a temporary directory outside the repository, then run yallaflow knowledge draft <session> --file <file>.',
  '- Body format: yallaflow knowledge --help and docs/project-memory.md ("Structured knowledge (1.6.0)").'
];

export function flowsPrompt(session, { focus, existing = [] }) {
  return [
    `YallaFlow intelligence session ${session}: map this project's business flows.`,
    focus ? `Focus requested by the developer: ${focus}` : 'Discover the real business processes (for example registration, payment, invoicing, refunds) from the code; do not assume these examples exist.',
    existing.length ? `Already approved (do not duplicate; propose an update with --supersedes only if it is wrong): ${existing.join('; ')}` : 'No business flow is approved yet.',
    'Steps:',
    '1. Run yallaflow brief and yallaflow intelligence to see modules, entry points and existing knowledge.',
    '2. Find entry points (routes, controllers, commands, jobs, UI actions) and follow each business process through services, models and tests.',
    '3. For each flow, record one draft: kind "business-flow" with name, purpose, actors, preconditions, entryPoints, steps (S1, S2 … each with actor, action, evidence, basis, next or decision), alternatives, failures, rules (cite CTX ids of existing business-rule facts where they apply), modules, apis and entities.',
    '4. Keep each flow to what the code shows; 3 to 8 important flows are better than many shallow ones.',
    `5. When done, run yallaflow knowledge session status ${session} and stop.`,
    ...COMMON
  ].join('\n');
}

export function intelligencePrompt(session, { focus, modules = [] }) {
  return [
    `YallaFlow intelligence session ${session}: describe this project's product overview and business modules.`,
    focus ? `Focus requested by the developer: ${focus}` : '',
    'Steps:',
    '1. Run yallaflow brief and yallaflow intelligence (detected technical modules, dependencies, services).',
    '2. Record one draft of kind "product": purpose, users (with descriptions), capabilities, applications (name, path, technology), constraints, risks and open questions, each backed by evidence you read.',
    `3. Record one draft of kind "module" per business module (not per folder: group or split detected folders by business responsibility): name, responsibility, paths, capabilities, entryPoints, apis, entities, dependsOn (with evidence), constraints, questions.${modules.length ? ` Already approved modules (update only with --supersedes): ${modules.join('; ')}` : ''}`,
    `4. When done, run yallaflow knowledge session status ${session} and stop.`,
    ...COMMON
  ].filter(Boolean).join('\n');
}

export function updatePrompt(session, { target, kind, name, focus }) {
  return [
    `YallaFlow intelligence session ${session}: revalidate the approved ${kind} "${name}" (${target}).`,
    focus ? `The developer says: ${focus}` : '',
    `1. Read it with yallaflow context show ${target} and check every step or claim against the current code (yallaflow context diff ${target} <path> shows what changed in its evidence).`,
    '2. If it is still accurate, record nothing and say so in your reply.',
    `3. If anything changed, record the corrected description as a draft that replaces it: yallaflow knowledge draft ${session} --file <body.json> --supersedes ${target}.`,
    ...COMMON
  ].filter(Boolean).join('\n');
}

export function reviewPrompt(session, { facts, plan }) {
  const groups = (plan?.files ?? []).slice(0, 60).map((group) => `- ${group.path}${group.secret ? ' (secret file: do not open; judge from other evidence or propose dispute)' : ''}: ${group.facts.join(', ')}`);
  return [
    `YallaFlow knowledge review session ${session}: revalidate ${facts.length} fact(s) whose evidence changed.`,
    `Facts: ${facts.join(', ')}`,
    'Read each changed file once; the facts that cite it are grouped:',
    ...groups,
    ...(plan?.files?.length > 60 ? [`… and ${plan.files.length - 60} more files: yallaflow knowledge review-plan --fact … --json lists all.`] : []),
    'First read each fact: yallaflow context show <CTX-id>.',
    'For each file, run yallaflow context diff <CTX-id> <path> for one of its facts (the change since the facts were verified, 400 lines per page; --offset N for the next page; read the current file directly when the diff is large), then decide every fact in that group.',
    `For each fact record exactly one proposal: yallaflow knowledge propose-review ${session} <CTX-id> --verdict valid|correct|dispute|retire --reasoning "<what you checked and why>" [--summary "<corrected statement>" for correct] [--evidence <path#Symbol or path:12-40>]... (correct and dispute need evidence).`,
    '- valid: the statement is still true after the change. correct: it changed; give the corrected statement. dispute: evidence conflicts and you cannot settle it. retire: it is no longer true and nothing replaces it.',
    `When done, run yallaflow knowledge session status ${session} and stop.`,
    ...COMMON.filter((line) => !/body files|Body format/.test(line))
  ].join('\n');
}

// → { session, created, prompt, plan?, task }
export async function prepareAgentRequest(root, runner, body, { readPlan }) {
  const task = String(body?.task ?? '');
  if (!ASK_TASKS.includes(task)) throw new HttpError(400, 'BAD_REQUEST', `task must be one of: ${ASK_TASKS.join(', ')}.`);
  const focus = clean(body.focus);
  const intel = await runner.readFresh(root, ['intelligence', '--json']).catch(() => null);
  if (task === 'review') {
    const params = new URLSearchParams();
    const facts = (Array.isArray(body.facts) ? body.facts : []).map(String).filter((id) => FACT_ID.test(id)).slice(0, 500);
    for (const id of facts) params.append('fact', id);
    if (body.stale === true || !facts.length) params.set('stale', '1');
    if (typeof body.area === 'string') params.set('area', body.area);
    if (typeof body.path === 'string' && PATH.test(body.path)) params.set('path', body.path);
    if (typeof body.evidencePath === 'string' && PATH.test(body.evidencePath)) params.set('evidencePath', body.evidencePath);
    const plan = await readPlan(params);
    const chosen = plan.facts.map((fact) => fact.id);
    if (!chosen.length) throw new HttpError(409, 'NOTHING_TO_REVIEW', 'None of the selected facts has changed evidence or a dispute to review.');
    const started = await runner.exclusive(root, (exec) => exec(['knowledge', 'session', 'start', '--json', ...chosen.flatMap((id) => ['--fact', id])]));
    const doc = parse(started.stdout);
    if (started.status !== 0 || !doc || !isWorkId(String(doc.id))) throw new HttpError(409, 'REFUSED', (started.stderr || started.stdout || 'The review session could not be started.').trim().slice(0, 800));
    return { task, session: doc.id, created: doc.created === true, plan, prompt: reviewPrompt(doc.id, { facts: chosen, plan }) };
  }
  const started = await runner.exclusive(root, (exec) => exec(['knowledge', 'session', 'start', '--purpose', 'intelligence', '--json']));
  const doc = parse(started.stdout);
  if (started.status !== 0 || !doc || !isWorkId(String(doc.id))) throw new HttpError(409, 'REFUSED', (started.stderr || started.stdout || 'The intelligence session could not be started.').trim().slice(0, 800));
  const session = doc.id;
  const flows = intel?.structured?.flows ?? [];
  const modules = intel?.structured?.modules ?? [];
  if (task === 'flows') return { task, session, created: doc.created === true, prompt: flowsPrompt(session, { focus, existing: flows.map((flow) => `${flow.id} ${flow.body.name}`) }) };
  if (task === 'intelligence') return { task, session, created: doc.created === true, prompt: intelligencePrompt(session, { focus, modules: modules.map((module) => `${module.id} ${module.body.name}`) }) };
  const target = String(body.target ?? '');
  const fact = [...flows, ...modules].find((entry) => entry.id === target);
  if (!fact) throw new HttpError(400, 'BAD_REQUEST', 'Name an approved business flow or module to update.');
  return { task, session, created: doc.created === true, prompt: updatePrompt(session, { target, kind: fact.body.kind === 'module' ? 'module' : 'business flow', name: fact.body.name, focus }) };
}

// Delivers the request to the project's agent session when one can receive it.
export async function deliverToAgent(bridge, projectId, prompt, { session, start = false } = {}) {
  if (!bridge) return { delivered: false, reason: 'agents-off' };
  const glance = bridge.glance(projectId);
  try {
    if (glance?.session && glance.session.status !== 'ended') {
      const sent = await bridge.message(projectId, prompt);
      return { delivered: true, route: sent?.route ?? 'session', provider: glance.session.provider ?? null };
    }
    const provider = start ? bridge.defaultProvider?.() : null;
    if (provider) {
      await bridge.startManaged(projectId, provider, { workId: session });
      await bridge.message(projectId, prompt);
      return { delivered: true, route: 'started', provider };
    }
  } catch (error) {
    return { delivered: false, reason: error.code ?? 'DELIVERY_FAILED', message: error.message };
  }
  return { delivered: false, reason: 'no-session' };
}
