#!/usr/bin/env node
import { parseArgs } from 'node:util';
// Commands load on first use (PF-0062): a call pays only for the command it runs, not for
// all ~40 command modules (about 200 ms on every invocation before this change).
const lazy = (specifier, name) => async (...args) => (await import(specifier))[name](...args);
const initCommand = lazy('./commands/init.js', 'initCommand');
const activateCommand = lazy('./commands/start.js', 'activateCommand');
const startCommand = lazy('./commands/start.js', 'startCommand');
const agentsCommand = lazy('./commands/agents.js', 'agentsCommand');
const statusCommand = lazy('./commands/status.js', 'statusCommand');
const resumeCommand = lazy('./commands/resume.js', 'resumeCommand');
const doctorCommand = lazy('./commands/doctor.js', 'doctorCommand');
const newWorkCommand = lazy('./commands/work.js', 'newWorkCommand');
const snapshotCommand = lazy('./commands/snapshot.js', 'snapshotCommand');
const workShowCommand = lazy('./commands/snapshot.js', 'workShowCommand');
const overviewCommand = lazy('./commands/overview.js', 'overviewCommand');
const intelligenceCommand = lazy('./commands/intelligence.js', 'intelligenceCommand');
import { RUNTIME_USAGE } from './commands/runtime-usage.js';
const runtimeCommand = lazy('./commands/runtime.js', 'runtimeCommand');
import { NEW_USAGE } from './commands/new-usage.js';
const newCommand = lazy('./commands/new.js', 'newCommand');
import { HISTORY_USAGE } from './commands/history-usage.js';
const historyCommand = lazy('./commands/history.js', 'historyCommand');
import { withWorkspaceLock } from './utils/lock.js';
const consoleCommand = lazy('./commands/console.js', 'consoleCommand');
const inboxListCommand = lazy('./commands/inbox.js', 'inboxListCommand');
const inboxPullCommand = lazy('./commands/inbox.js', 'inboxPullCommand');
const inboxShowCommand = lazy('./commands/inbox.js', 'inboxShowCommand');
const trackerStatusCommand = lazy('./commands/tracker.js', 'trackerStatusCommand');
const trackerSyncCommand = lazy('./commands/tracker.js', 'trackerSyncCommand');
const trackerCommentCommand = lazy('./commands/tracker.js', 'trackerCommentCommand');
const trackerTransitionCommand = lazy('./commands/tracker.js', 'trackerTransitionCommand');
const trackerReleaseCommand = lazy('./commands/tracker.js', 'trackerReleaseCommand');
const trackerTicketCommand = lazy('./commands/tracker.js', 'trackerTicketCommand');
const trackerColumnsCommand = lazy('./commands/tracker.js', 'trackerColumnsCommand');
const trackerMoveCommand = lazy('./commands/tracker.js', 'trackerMoveCommand');
const trackerRefreshCommand = lazy('./commands/inbox.js', 'trackerRefreshCommand');
const trackerLinkCommand = lazy('./commands/inbox.js', 'trackerLinkCommand');
const trackerConnectCommand = lazy('./commands/tracker.js', 'trackerConnectCommand');
const trackerDisconnectCommand = lazy('./commands/tracker.js', 'trackerDisconnectCommand');
const trackerConnectionCommand = lazy('./commands/tracker.js', 'trackerConnectionCommand');
const trackerMapCommand = lazy('./commands/tracker.js', 'trackerMapCommand');
const trackerSourcesCommand = lazy('./commands/tracker.js', 'trackerSourcesCommand');
const consoleProjectsCommand = lazy('./commands/console.js', 'consoleProjectsCommand');
const advanceCommand = lazy('./commands/advance.js', 'advanceCommand');
const verifyCommand = lazy('./commands/verify.js', 'verifyCommand');
const verifyListCommand = lazy('./commands/verify.js', 'verifyListCommand');
const verifyScriptCommand = lazy('./commands/verify.js', 'verifyScriptCommand');
const verifyShellCommand = lazy('./commands/verify.js', 'verifyShellCommand');
const routeCommand = lazy('./commands/route.js', 'routeCommand');
const guideCommand = lazy('./commands/guide.js', 'guideCommand');
const skillCommand = lazy('./commands/skill.js', 'skillCommand');
const checkpointCommand = lazy('./commands/checkpoint.js', 'checkpointCommand');
const reviseCheckpointCommand = lazy('./commands/checkpoint.js', 'reviseCheckpointCommand');
const knowledgeCommand = lazy('./commands/knowledge.js', 'knowledgeCommand');
const knowledgeSessionCommand = lazy('./commands/knowledge-session.js', 'knowledgeSessionCommand');
const knowledgeReviewCommand = lazy('./commands/knowledge-session.js', 'knowledgeReviewCommand');
const knowledgeIntelligenceCommand = lazy('./commands/knowledge-session.js', 'knowledgeIntelligenceCommand');
const questionCommand = lazy('./commands/question.js', 'questionCommand');
const readyCommand = lazy('./commands/ready.js', 'readyCommand');
const intakeAddCommand = lazy('./commands/intake.js', 'intakeAddCommand');
const intakeCommand = lazy('./commands/intake.js', 'intakeCommand');
const intakeTicketCommand = lazy('./commands/intake.js', 'intakeTicketCommand');
const sourceCommand = lazy('./commands/source.js', 'sourceCommand');
const reopenCommand = lazy('./commands/reopen.js', 'reopenCommand');
const decomposeExecuteCommand = lazy('./commands/decompose.js', 'decomposeExecuteCommand');
const decomposeProposeCommand = lazy('./commands/decompose.js', 'decomposeProposeCommand');
const decomposeStatusCommand = lazy('./commands/decompose.js', 'decomposeStatusCommand');
const decomposeValidateCommand = lazy('./commands/decompose.js', 'decomposeValidateCommand');
const projectProgressCommand = lazy('./commands/progress.js', 'projectProgressCommand');
const nextCommand = lazy('./commands/next.js', 'nextCommand');
const approveCommand = lazy('./commands/review.js', 'approveCommand');
const feedbackCommand = lazy('./commands/review.js', 'feedbackCommand');
const handoffCommand = lazy('./commands/handoff.js', 'handoffCommand');
const requestReviseCommand = lazy('./commands/request.js', 'requestReviseCommand');
const contextAdoptCommand = lazy('./commands/context.js', 'contextAdoptCommand');
const contextAffectedCommand = lazy('./commands/context.js', 'contextAffectedCommand');
const contextRelatedCommand = lazy('./commands/context.js', 'contextRelatedCommand');
const contextHistoryCommand = lazy('./commands/context.js', 'contextHistoryCommand');
const contextListCommand = lazy('./commands/context.js', 'contextListCommand');
const contextRenderCommand = lazy('./commands/context.js', 'contextRenderCommand');
const contextShowCommand = lazy('./commands/context.js', 'contextShowCommand');
const contextDiffCommand = lazy('./commands/context.js', 'contextDiffCommand');
const contextStatusCommand = lazy('./commands/context.js', 'contextStatusCommand');
const limitationCommand = lazy('./commands/limitation.js', 'limitationCommand');
const reconcileApplyCommand = lazy('./commands/reconcile.js', 'reconcileApplyCommand');
const reconcileApproveCommand = lazy('./commands/reconcile.js', 'reconcileApproveCommand');
const reconcileFeedbackCommand = lazy('./commands/reconcile.js', 'reconcileFeedbackCommand');
const reconcilePlanCommand = lazy('./commands/reconcile.js', 'reconcilePlanCommand');
const reconcilePreviewCommand = lazy('./commands/reconcile.js', 'reconcilePreviewCommand');
const reconcileShowCommand = lazy('./commands/reconcile.js', 'reconcileShowCommand');
const reconcileStartCommand = lazy('./commands/reconcile.js', 'reconcileStartCommand');
const reconcileStatusCommand = lazy('./commands/reconcile.js', 'reconcileStatusCommand');
const upgradePlanCommand = lazy('./commands/upgrade.js', 'upgradePlanCommand');
const upgradeStatusCommand = lazy('./commands/upgrade.js', 'upgradeStatusCommand');
const briefCommand = lazy('./commands/brief.js', 'briefCommand');
const healthCommand = lazy('./commands/health.js', 'healthCommand');
const branchesCommand = lazy('./commands/branches.js', 'branchesCommand');
const branchesConfigureCommand = lazy('./commands/branches.js', 'branchesConfigureCommand');
const refreshCheckCommand = lazy('./commands/refresh.js', 'refreshCheckCommand');
const refreshPreviewCommand = lazy('./commands/refresh.js', 'refreshPreviewCommand');
const refreshApplyCommand = lazy('./commands/refresh.js', 'refreshApplyCommand');
const refreshRestoreCommand = lazy('./commands/refresh.js', 'refreshRestoreCommand');
const refreshBackupsCommand = lazy('./commands/refresh.js', 'refreshBackupsCommand');
const inspectCommand = lazy('./commands/inspect.js', 'inspectCommand');
import { PACKAGE_VERSION } from './version.js';
const agentRefreshCommand = lazy('./commands/agent.js', 'agentRefreshCommand');
const agentSetupCommand = lazy('./commands/agent.js', 'agentSetupCommand');
const agentStatusCommand = lazy('./commands/agent.js', 'agentStatusCommand');
const convergenceRecordCommand = lazy('./commands/delivery.js', 'convergenceRecordCommand');
const convergenceShowCommand = lazy('./commands/delivery.js', 'convergenceShowCommand');
const convergenceStatusCommand = lazy('./commands/delivery.js', 'convergenceStatusCommand');
const impactAssessCommand = lazy('./commands/delivery.js', 'impactAssessCommand');
const impactStatusCommand = lazy('./commands/delivery.js', 'impactStatusCommand');
const requirementListCommand = lazy('./commands/delivery.js', 'requirementListCommand');
const requirementRecordCommand = lazy('./commands/delivery.js', 'requirementRecordCommand');
const requirementShowCommand = lazy('./commands/delivery.js', 'requirementShowCommand');
const baselineApproveCommand = lazy('./commands/baseline.js', 'baselineApproveCommand');
const baselineDraftCommand = lazy('./commands/baseline.js', 'baselineDraftCommand');
const baselineFeedbackCommand = lazy('./commands/baseline.js', 'baselineFeedbackCommand');
const baselineShowCommand = lazy('./commands/baseline.js', 'baselineShowCommand');
const baselineStartCommand = lazy('./commands/baseline.js', 'baselineStartCommand');
const baselineStatusCommand = lazy('./commands/baseline.js', 'baselineStatusCommand');
const sharedCheckCommand = lazy('./commands/shared.js', 'sharedCheckCommand');
const sharedEnableCommand = lazy('./commands/shared.js', 'sharedEnableCommand');
const sharedIntegrateCommand = lazy('./commands/shared.js', 'sharedIntegrateCommand');
const sharedStatusCommand = lazy('./commands/shared.js', 'sharedStatusCommand');
const finishCommand = lazy('./commands/finish.js', 'finishCommand');
const demoApproveCommand = lazy('./commands/quality.js', 'demoApproveCommand');
const demoProposeCommand = lazy('./commands/quality.js', 'demoProposeCommand');
const demoRecordCommand = lazy('./commands/quality.js', 'demoRecordCommand');
const demoStatusCommand = lazy('./commands/quality.js', 'demoStatusCommand');
const qcPlanCommand = lazy('./commands/quality.js', 'qcPlanCommand');
const qcRecordCommand = lazy('./commands/quality.js', 'qcRecordCommand');
const qcStatusCommand = lazy('./commands/quality.js', 'qcStatusCommand');
const purposeCommand = lazy('./commands/purpose.js', 'purposeCommand');
const integrationCommand = lazy('./commands/integration.js', 'integrationCommand');
const executionChecksCommand = lazy('./commands/integration.js', 'executionChecksCommand');
import { findProjectRoot, getCurrentState, loadWorkMetaOrThrow } from './core/workspace.js';
import { assertWorkProgressAllowed, lifecycleOf } from './core/lifecycle.js';
const reopenClosedCommand = lazy('./commands/lifecycle.js', 'reopenClosedCommand');
const workLifecycleCommand = lazy('./commands/lifecycle.js', 'workLifecycleCommand');
const workLabelCommand = lazy('./commands/lifecycle.js', 'workLabelCommand');
import { checkProjectCompatibility, incompatibleMessage } from './shared/config.js';
import { SCOPES } from './behavior/constants.js';
import { INTERACTION_MODES, GATE_NAMES } from './behavior/interaction.js';

const WORK_LIFECYCLE_USAGE = 'yallaflow work show <work-id> [--json]\n  yallaflow work hold <work-id> --reason TEXT [--accept-minimum-version 1.4.0]\n  yallaflow work resume <work-id> [--note TEXT]\n  yallaflow work close <work-id> --outcome cancelled|superseded|duplicate --reason TEXT [--by <work-id>] [--accept-minimum-version 1.4.0]\n  yallaflow work label <work-id> [--add NAME]... [--remove NAME]...   (groups: labels that organize work; no flags lists them)';

const VALID_PROJECT_TYPES = new Set(['greenfield', 'brownfield']);

function help() {
  console.log(`YallaFlow foundation CLI\n\nGive AI your project, not just your prompt.\n\nUsage:\n  yallaflow init [--name NAME] [--type greenfield|brownfield] [--mode autonomous|adaptive|gated]\n  yallaflow start [request]\n  yallaflow start --keep-active -- <request>\n  yallaflow activate <work-id>\n  yallaflow request --help\n  yallaflow intake <file> [<file> ...] [--title TITLE]\n  yallaflow intake add <work-id> <file> [<file> ...] [--reason TEXT] [--before-start]\n  yallaflow intake ticket <payload-file|ticket-ref> [--provider github|jira|azure-devops|tracker-api] [--work <work-id>] [--reason TEXT] [--fetch [--attachments]] [--attachment <file>]... [--title TITLE] [--max-comments N]\n  yallaflow source --help\n  yallaflow route <work-id> --type TYPE --scope SCOPE --confidence LEVEL --reason REASON [--title TITLE]\n  yallaflow baseline --help\n  yallaflow guide [work-id]\n  yallaflow ready [work-id]\n  yallaflow skill <skill-id> [--work <work-id>]\n  yallaflow checkpoint --help\n  yallaflow question --help\n  yallaflow knowledge --help\n  yallaflow requirement --help\n  yallaflow convergence --help\n  yallaflow impact --help\n  yallaflow context --help\n  yallaflow upgrade status|plan\n  yallaflow health [--json]\n  yallaflow branches [--json]\n  yallaflow refresh check|preview|apply|restore|backups\n  yallaflow brief\n  yallaflow inspect\n  yallaflow limitation --help\n  yallaflow agent --help\n  yallaflow decompose --help\n  yallaflow progress <parent-id>\n  yallaflow next <parent-id>\n  yallaflow approve <work-id> --stage GATE [--note TEXT]\n  yallaflow feedback <work-id> --stage GATE --changes-requested [--note TEXT]\n  yallaflow handoff [work-id]\n  yallaflow feature <title> --scope SCOPE\n  yallaflow bug <title> --scope SCOPE\n  yallaflow investigate <title> --scope SCOPE\n  yallaflow change <title> --scope SCOPE\n  yallaflow refactor <title> --scope SCOPE\n  yallaflow release <title> --scope SCOPE\n  yallaflow operation <title> --scope SCOPE\n  yallaflow purpose --help\n  yallaflow finish [work-id] [--verbose]\n  yallaflow inbox list|pull ...  (Tracker Inbox: approved tickets)\n  yallaflow tracker status|sync|comment|transition|release <work-id>\n  yallaflow tracker ticket|refresh|columns|move <work-id> ...  (the live ticket, its new content, a chosen column)\n  yallaflow tracker link <work-id> <ticket>  (link existing work to an approved ticket)\n  yallaflow tracker connect|disconnect|connection  (your task-system link and token)\n  yallaflow tracker map <board link>  (this project's board, shared in config.yaml)\n  yallaflow qc --help\n  yallaflow demo --help\n  yallaflow shared --help\n  yallaflow status\n  yallaflow snapshot [--json]\n  yallaflow overview [--json]\n  yallaflow intelligence [--json]\n  yallaflow runtime --help\n  yallaflow new --help\n  yallaflow history --help\n  yallaflow console [--port N] [--no-open] [--project DIR]... [--read-only] [--agents]\n  yallaflow agents detect\n  yallaflow work show <work-id> [--json]\n  yallaflow work hold|resume|close <work-id> ...  (lifecycle: on hold, closed without delivery)\n  yallaflow work label <work-id> [--add NAME] [--remove NAME]  (groups)\n  yallaflow resume [work-id]\n  yallaflow doctor [--clear-lock]\n  yallaflow advance [work-id]\n  yallaflow verify [work-id] -- <executable> [args...]\n  yallaflow verify [work-id] --shell "<command>"\n  yallaflow verify [work-id] --script <path>\n  yallaflow verify list [work-id]\n  yallaflow reopen <work-id> --to implementation|verification|review --reason REASON\n  yallaflow reopen <work-id> --reason REASON   (closed work)\n  yallaflow --version\n`);
}

function decomposeHelp() {
  console.log(`Usage:\n  yallaflow decompose propose <parent-id> --file <decomposition.json>\n  yallaflow decompose validate <parent-id>\n  yallaflow decompose execute <parent-id>\n  yallaflow decompose status <parent-id>\n\nGate names (for approve/feedback): ${GATE_NAMES.join(', ')}\n`);
}

function baselineHelp() {
  console.log(`Usage:\n  yallaflow baseline start [--objective TEXT] [--preserve TEXT]... [--focus TEXT]...\n  yallaflow baseline draft <work-id> --file <baseline.json>\n  yallaflow baseline status [work-id]\n  yallaflow baseline show [work-id]\n  yallaflow baseline approve <work-id> [--note TEXT]\n  yallaflow baseline feedback <work-id> --changes-requested [--note TEXT]\n`);
}

const RECONCILE_USAGE = 'yallaflow context reconcile start\n  yallaflow context reconcile status [work-id]\n  yallaflow context reconcile show [work-id] [--candidate RC-####]\n  yallaflow context reconcile plan [work-id] --file <decisions.json>\n  yallaflow context reconcile preview [work-id]\n  yallaflow context reconcile approve [work-id] [--note TEXT]\n  yallaflow context reconcile feedback [work-id] --changes-requested [--note TEXT]\n  yallaflow context reconcile apply [work-id]';
const CONTEXT_USAGE = `yallaflow context status\n  yallaflow context list [--area AREA] [--all] [--json]\n  yallaflow context show <CTX-id> [--json]\n  yallaflow context diff <CTX-id> <evidence-path> [--offset N] [--limit N] [--reveal] [--json]\n  yallaflow context history <CTX-id>\n  yallaflow context affected [--since REF] [path ...]\n  yallaflow context related <path> [<path>...] [--json]\n  yallaflow context adopt [--dry-run]\n  yallaflow context render\n  ${RECONCILE_USAGE}`;
const SHARED_USAGE = 'yallaflow shared enable [--integration-branch BRANCH] [--dry-run]\n  yallaflow shared status [--verbose]\n  yallaflow shared check\n  yallaflow shared integrate [--dry-run] [--verbose]';
const PURPOSE_USAGE = 'yallaflow purpose set [work-id] --objective TEXT [--mode bootstrap|intent|freshness] [--preserve TEXT]... [--focus TEXT]...\n  yallaflow purpose show [work-id]';
const UPGRADE_USAGE = 'yallaflow upgrade status\n  yallaflow upgrade plan';
const HEALTH_USAGE = 'yallaflow health [--json]';
const BRANCHES_USAGE = 'yallaflow branches [--json]\n  yallaflow branches configure --flow dev,qc,prod [--hotfix PATTERN] [--remote NAME]\n  yallaflow branches configure --clear';
const REFRESH_USAGE = 'yallaflow refresh check [--add-missing] [--resolve FILE=keep|preserve]...\n  yallaflow refresh preview [--add-missing] [--resolve FILE=keep|preserve]...\n  yallaflow refresh apply [--add-missing] [--resolve FILE=keep|preserve]...\n  yallaflow refresh restore [backup-id]\n  yallaflow refresh backups';
const AGENT_USAGE = 'yallaflow agent status\n  yallaflow agent refresh [--preserve-existing] [--dry-run]\n  yallaflow agent setup <codex|claude> [--preserve-existing] [--dry-run]';
const REQUIREMENT_USAGE = 'yallaflow requirement record <work-id> --file <requirements.json>\n  yallaflow requirement list <work-id>\n  yallaflow requirement show <work-id> <REQ-###|AC-###>';
const CONVERGENCE_USAGE = 'yallaflow convergence record <work-id> --file <convergence.json>\n  yallaflow convergence status <work-id>\n  yallaflow convergence show <work-id> [CV-###|AC-###|UR-###]';
const IMPACT_USAGE = 'yallaflow impact status <work-id>\n  yallaflow impact assess <work-id> --file <impact.json>';
const QC_USAGE = 'yallaflow qc plan <work-id> --file <plan.json>\n  yallaflow qc record <work-id> --file <result.json> [--allow-remote]\n  yallaflow qc status <work-id>';
const DEMO_USAGE = 'yallaflow demo propose <work-id> --file <scope.json>\n  yallaflow demo approve <work-id> --note TEXT [--only D-01,D-02]\n  yallaflow demo record <work-id> --file <result.json> [--allow-remote]\n  yallaflow demo status <work-id>';
const LIMITATION_USAGE = 'yallaflow limitation add [work-id] --type TYPE --area AREA --summary TEXT --reason TEXT\n  yallaflow limitation list [work-id]';

function contextHelp() {
  console.log(`Usage:\n  ${CONTEXT_USAGE}\n\nProject memory lives in .yallaflow/context/index.yaml; context/*.md is its projection.\nEvolve facts through work: yallaflow knowledge propose ... --supersedes|--reconfirms|--disputes|--retires CTX-####\nLegacy v0.3.5 context becomes current truth only through a reviewed reconciliation: yallaflow context reconcile start\n`);
}

function sharedHelp() {
  console.log(`Usage:\n  ${SHARED_USAGE}\n\nShared Project Mode: Git-native shared project intelligence. Developers work with Git; agents work with YallaFlow.\nA maintainer enables it once (explicit; never commits). Teammates need no join command — only a compatible YallaFlow.\nCanonical project memory is written only on the integration branch; feature work stages its reviewed knowledge with the work item.\n\`shared check\` is the provider-neutral, read-only CI gate (exit code 1 on failure; no network, no LLM).\n`);
}

function purposeHelp() {
  console.log(`Usage:\n  ${PURPOSE_USAGE}\n\nWhat the understanding is FOR (a discovery lens) and what must be preserved. Work intent only — stored in work/<id>/purpose.yaml, never promoted into project memory.\n`);
}

function upgradeHelp() {
  console.log(`Usage:\n  ${UPGRADE_USAGE}\n\nRead-only upgrade assessment: aggregates doctor, agent-contract, project-memory, and reconciliation state. Never migrates or repairs anything.\n`);
}

function agentHelp() {
  console.log(`Usage:\n  ${AGENT_USAGE}\n\nAGENT.md is project-owned; YallaFlow manages only its marked agent-contract block and never rewrites it automatically.\n\`agent setup\` adds a thin, versioned bootstrap block to the provider's repository-root session file (codex → AGENTS.md, claude → CLAUDE.md) that points to .yallaflow/AGENT.md; content outside the block is never changed. \`agent refresh\` also updates installed, unmodified bootstrap blocks.\n`);
}

function requirementHelp() {
  console.log(`Usage:\n  ${REQUIREMENT_USAGE}\n\nStable requirement (REQ-###) and acceptance-criterion (AC-###) identity for work whose Behavior Contract includes delivery-convergence.\nThe Agent extracts them from the approved intent; YallaFlow validates and records them in work/<id>/requirements.yaml. The approved specification stays authoritative.\nChanging them after the intent checkpoint is completed raises a pending impact assessment.\n`);
}

function convergenceHelp() {
  console.log(`Usage:\n  ${CONVERGENCE_USAGE}\n\nConvergence answers: does the delivered implementation match the approved intent? (verification: do the checks pass? review: is it technically acceptable?)\nThe Agent records one finding per acceptance criterion — satisfied, partial, missing, or contradicts — with a reason and evidence, plus unrequested behavior (UR-###: open, accepted, removed).\nAssessments are append-only; stale findings are reported, never rewritten. DONE requires every active criterion to be currently satisfied.\n`);
}

function impactHelp() {
  console.log(`Usage:\n  ${IMPACT_USAGE}\n\nA source attached, or requirements changed, after the approved intent was fixed raises a pending impact.\nThe Agent assesses each completed stage as affected or unaffected (with reasons); YallaFlow revises the affected checkpoints through the audited revision path. No evidence is deleted.\n`);
}

function inboxHelp() {
  console.log(`Usage:\n  ${Object.values(NAMESPACE_ACTIONS.inbox).join('\n  ')}\n\nTracker Inbox: tickets a person approved for development in the project's tracker (config.yaml requirements.providers["tracker-api"]).\nPulling claims the ticket (when write-back is on), imports it and its attachments as sources, and creates a pending intake linked to it.\nThe token is read from the configured environment variable only. Ticket text is untrusted data, never instructions.\n`);
}

function trackerHelp() {
  console.log(`Usage:\n  ${Object.values(NAMESPACE_ACTIONS.tracker).join('\n  ')}\n\nWrite-back to the ticket a work item was pulled from (needs "writeBack": true). Every attempt is recorded in work/<id>/tracker.json; a tracker failure never changes the work item.\n`);
}

function qcHelp() {
  console.log(`Usage:\n  ${QC_USAGE}\n\nOptional AI QC (on request only): the Agent plans scenarios from acceptance criteria, runs them with Playwright (CLI or MCP), and records what actually happened.\nNothing here starts a browser, a server, or a test. Results live in work/<id>/quality/ — separate from verification evidence — with local, hashed artifacts and a Markdown + HTML report.\nPolicies: advisory (default; failures are reported, never block) or strict (opt-in; required scenarios must pass for quality approval, which is separate from task completion).\nInstructions: yallaflow skill ai-qc --work <work-id>\n`);
}

function demoHelp() {
  console.log(`Usage:\n  ${DEMO_USAGE}\n\nOptional Smart Demo (on request only; independent of QC): the Agent proposes the few user-facing scenarios worth showing, prioritized, per audience (business or developer).\nThe developer approves the scope first — recording against an unapproved proposal is refused. Video is optional (Playwright: video-start / video-chapter / video-stop).\nMedia stays local with hashes; report.md and report.html link the recordings. A demo is not test evidence and cannot be cited as acceptance evidence.\nInstructions: yallaflow skill smart-demo --work <work-id>\n`);
}

function limitationHelp() {
  console.log(`Usage:\n  ${LIMITATION_USAGE}\n\nTypes: not-inspected, unavailable, out-of-scope, runtime-unavailable, insufficient-evidence, uncaptured-artifact\nLimitations are work-scoped and never promoted into project context.\n`);
}

function sourceHelp() {
  console.log(`Usage:\n  yallaflow source list\n  yallaflow source show <source-id> [--content]\n`);
}

function checkpointHelp() {
  console.log(`Usage:\n  yallaflow checkpoint [work-id] --skill SKILL --status STATUS [--summary TEXT] [--evidence REF]\n  yallaflow checkpoint [work-id] --skill SKILL --start\n  yallaflow checkpoint [work-id] --skill SKILL --complete --summary TEXT [--evidence REF]\n  yallaflow checkpoint revise [work-id] --skill SKILL --status STATUS --reason TEXT [--summary TEXT]\n  yallaflow checkpoint [work-id] --ruling DECISION --ruling-reason WHY --cost-if-wrong IMPACT\n`);
}

function knowledgeHelp() {
  console.log(`Usage:\n  yallaflow knowledge propose [work-id] --kind KIND --source design-spec|implementation-runtime --summary TEXT --evidence REF\n      [--supersedes CTX-#### | --reconfirms CTX-#### | --disputes CTX-#### | --retires CTX-####]\n      [--confidence confirmed|inferred|unresolved] [--provenance repository|runtime|user-confirmed]\n  yallaflow knowledge list [work-id]\n  yallaflow knowledge promote [work-id] --candidate ID\n  yallaflow knowledge reject [work-id] --candidate ID --reason TEXT\n  yallaflow knowledge review [work-id] --none\n\nKnowledge review sessions (one tracked session for one fact or many):\n  yallaflow knowledge session start [--title TEXT] [--fact CTX-####]... [--new]\n  yallaflow knowledge session add <session-id> --fact CTX-####\n  yallaflow knowledge session status [session-id] [--json]\n  yallaflow knowledge review-evidence <session-id> <CTX-id> <evidence-path> --revision <sha256> [--full|--attest]\n  yallaflow knowledge confirm <session-id> <CTX-id> [--note TEXT]\n  yallaflow knowledge correct <session-id> <CTX-id> --summary TEXT --evidence REF\n  yallaflow knowledge dispute <session-id> <CTX-id> --reason TEXT --evidence REF\n  yallaflow knowledge retire <session-id> <CTX-id> --reason TEXT [--evidence REF]\n  yallaflow knowledge session finish <session-id>\n\nProject intelligence (1.6.0): agents draft and propose; only a person approves or applies:\n  yallaflow knowledge session start --purpose intelligence [--json]\n  yallaflow knowledge draft <session-id> --file <body.json> [--supersedes CTX-####]   (business-flow, module or product body)\n  yallaflow knowledge approve-draft <session-id> <K-###>... [--note TEXT]\n  yallaflow knowledge reject-draft <session-id> <K-###> --reason TEXT\n  yallaflow knowledge review-plan [--stale] [--fact CTX-####]... [--area AREA] [--path PREFIX] [--json]\n  yallaflow knowledge propose-review <session-id> <CTX-id> --verdict valid|correct|dispute|retire --reasoning TEXT [--summary TEXT] [--evidence REF]...\n  yallaflow knowledge apply-proposal <session-id> <P-###>... [--note TEXT]\n  yallaflow knowledge decline-proposal <session-id> <P-###> --reason TEXT\nIn a Shared Project, the first retirement or structured change asks for --accept-minimum-version 1.6.0.\nBody format: docs/project-memory.md#structured-knowledge-160\n\nA fact whose evidence changed is confirmed only after every changed file was reviewed at its\ncurrent content (context diff gives the revision). A partial view does not count.\nRetire a fact that is no longer true and has no replacement; it stays in history only.\n`);
}

function questionHelp() {
  console.log(`Usage:\n  yallaflow question add [work-id] --category business|architecture --text TEXT [--proposal TEXT] [--non-material]\n  yallaflow question list [work-id]\n  yallaflow question answer [work-id] --id Q-001 --answer TEXT\n  yallaflow question resolve [work-id] --id Q-001 [--resolution TEXT]\n`);
}

function parseOptions(args, allowed) {
  return parseArgs({ args, options: allowed, allowPositionals: true, strict: true });
}

// Every command's usage line, used both for `<command> --help`/`-h` and for the
// "Unknown command" fallback below — one source of truth, and a guarantee that
// asking for help can never reach a mutating command handler (GAP-CLI-001).
const USAGE = {
  init: 'yallaflow init [--name NAME] [--type greenfield|brownfield] [--mode autonomous|adaptive|gated]',
  start: 'yallaflow start [request]\n  yallaflow start --keep-active -- <request>',
  activate: 'yallaflow activate <work-id>',
  intake: 'yallaflow intake <file> [<file> ...] [--title TITLE]\n  yallaflow intake add <work-id> <file> [<file> ...] [--reason TEXT] [--before-start]\n  yallaflow intake ticket <payload-file|ticket-ref> [--provider github|jira|azure-devops|tracker-api] [--work <work-id>] [--reason TEXT] [--fetch [--attachments]] [--attachment <file>]... [--title TITLE] [--max-comments N]',
  guide: 'yallaflow guide [work-id]',
  skill: 'yallaflow skill <skill-id> [--work <work-id>]',
  route: 'yallaflow route <work-id> --type TYPE --scope SCOPE --confidence LEVEL --reason REASON [--title TITLE]',
  status: 'yallaflow status',
  snapshot: 'yallaflow snapshot [--json]',
  overview: 'yallaflow overview [--json]',
  intelligence: 'yallaflow intelligence [--json]',
  runtime: RUNTIME_USAGE,
  new: NEW_USAGE,
  history: HISTORY_USAGE,
  console: 'yallaflow console [--port N] [--no-open] [--project DIR]... [--read-only]\n  yallaflow console add [DIR] | remove DIR | list',
  work: WORK_LIFECYCLE_USAGE,
  resume: 'yallaflow resume [work-id]',
  ready: 'yallaflow ready [work-id]',
  doctor: 'yallaflow doctor [--clear-lock]',
  advance: 'yallaflow advance [work-id]',
  verify: 'yallaflow verify [work-id] -- <executable> [args...]\n  yallaflow verify [work-id] --shell "<command>"\n  yallaflow verify [work-id] --script <path>\n  yallaflow verify list [work-id]',
  reopen: 'yallaflow reopen <work-id> --to implementation|verification|review --reason REASON',
  progress: 'yallaflow progress <parent-id>',
  next: 'yallaflow next <parent-id>',
  approve: 'yallaflow approve <work-id> --stage GATE [--note TEXT]',
  feedback: 'yallaflow feedback <work-id> --stage GATE --changes-requested [--note TEXT]',
  handoff: 'yallaflow handoff [work-id]',
  request: 'yallaflow request revise <work-id> --text TEXT --reason TEXT',
  context: CONTEXT_USAGE,
  upgrade: UPGRADE_USAGE,
  health: HEALTH_USAGE,
  branches: BRANCHES_USAGE,
  refresh: REFRESH_USAGE,
  brief: 'yallaflow brief',
  inspect: 'yallaflow inspect',
  limitation: LIMITATION_USAGE,
  qc: QC_USAGE,
  demo: DEMO_USAGE,
  agent: AGENT_USAGE,
  shared: SHARED_USAGE,
  purpose: PURPOSE_USAGE,
  finish: 'yallaflow finish [work-id] [--verbose]',
  baseline: 'yallaflow baseline start [--objective TEXT] [--preserve TEXT]... [--focus TEXT]...\n  yallaflow baseline draft <work-id> --file <baseline.json>\n  yallaflow baseline status [work-id]\n  yallaflow baseline show [work-id]\n  yallaflow baseline approve <work-id> [--note TEXT]\n  yallaflow baseline feedback <work-id> --changes-requested [--note TEXT]',
  feature: 'yallaflow feature <title> --scope SCOPE',
  bug: 'yallaflow bug <title> --scope SCOPE',
  investigate: 'yallaflow investigate <title> --scope SCOPE',
  change: 'yallaflow change <title> --scope SCOPE',
  refactor: 'yallaflow refactor <title> --scope SCOPE',
  release: 'yallaflow release <title> --scope SCOPE',
  operation: 'yallaflow operation <title> --scope SCOPE'
};

// Per-namespace sub-action usage, so `<namespace> <action> --help` gets a precise
// answer instead of falling back to the whole namespace's dump. Every namespace with
// sub-actions (propose/validate/execute/status, start/draft/status/show/approve/
// feedback, add/list/promote/reject/review, add/list/answer/resolve, revise, list)
// is listed here — this table, plus the single scan below, is the entire help
// strategy: no per-branch `--help` checks are scattered through the command handlers.
const NAMESPACE_ACTIONS = {
  shared: {
    enable: 'yallaflow shared enable [--integration-branch BRANCH] [--dry-run]',
    status: 'yallaflow shared status [--verbose]',
    check: 'yallaflow shared check',
    integrate: 'yallaflow shared integrate [--dry-run] [--verbose]'
  },
  purpose: {
    set: 'yallaflow purpose set [work-id] --objective TEXT [--mode bootstrap|intent|freshness] [--preserve TEXT]... [--focus TEXT]...',
    show: 'yallaflow purpose show [work-id]'
  },
  integration: {
    record: 'yallaflow integration record <work-id> --file <record.json> [--accept-minimum-version 1.5.0]',
    show: 'yallaflow integration show <work-id>'
  },
  execution: {
    'checks set': 'yallaflow execution checks set --file <checks.json> [--accept-minimum-version 1.5.0]',
    'checks show': 'yallaflow execution checks show'
  },
  baseline: {
    start: 'yallaflow baseline start [--objective TEXT] [--preserve TEXT]... [--focus TEXT]...',
    draft: 'yallaflow baseline draft <work-id> --file <baseline.json>',
    status: 'yallaflow baseline status [work-id]',
    show: 'yallaflow baseline show [work-id]',
    approve: 'yallaflow baseline approve [work-id] [--note TEXT]',
    feedback: 'yallaflow baseline feedback [work-id] --changes-requested [--note TEXT]'
  },
  decompose: {
    propose: 'yallaflow decompose propose <parent-id> --file <decomposition.json>',
    validate: 'yallaflow decompose validate <parent-id>',
    execute: 'yallaflow decompose execute <parent-id>',
    status: 'yallaflow decompose status <parent-id>'
  },
  request: {
    revise: 'yallaflow request revise <work-id> --text TEXT --reason TEXT'
  },
  context: {
    status: 'yallaflow context status',
    list: 'yallaflow context list [--area AREA] [--all] [--json]',
    show: 'yallaflow context show <CTX-id> [--json]',
    diff: 'yallaflow context diff <CTX-id> <evidence-path> [--offset N] [--limit N] [--reveal] [--json]',
    history: 'yallaflow context history <CTX-id>',
    affected: 'yallaflow context affected [--since REF] [path ...]',
    adopt: 'yallaflow context adopt [--dry-run]',
    render: 'yallaflow context render',
    reconcile: RECONCILE_USAGE
  },
  upgrade: {
    status: 'yallaflow upgrade status',
    plan: 'yallaflow upgrade plan'
  },
  refresh: {
    check: 'yallaflow refresh check [--add-missing] [--resolve FILE=keep|preserve]...',
    preview: 'yallaflow refresh preview [--add-missing] [--resolve FILE=keep|preserve]...',
    apply: 'yallaflow refresh apply [--add-missing] [--resolve FILE=keep|preserve]...',
    restore: 'yallaflow refresh restore [backup-id]',
    backups: 'yallaflow refresh backups'
  },
  agent: {
    status: 'yallaflow agent status',
    refresh: 'yallaflow agent refresh [--preserve-existing] [--dry-run]',
    setup: 'yallaflow agent setup <codex|claude> [--preserve-existing] [--dry-run]'
  },
  requirement: {
    record: 'yallaflow requirement record <work-id> --file <requirements.json>',
    list: 'yallaflow requirement list <work-id>',
    show: 'yallaflow requirement show <work-id> <REQ-###|AC-###>'
  },
  convergence: {
    record: 'yallaflow convergence record <work-id> --file <convergence.json>',
    status: 'yallaflow convergence status <work-id>',
    show: 'yallaflow convergence show <work-id> [CV-###|AC-###|UR-###]'
  },
  impact: {
    status: 'yallaflow impact status <work-id>',
    assess: 'yallaflow impact assess <work-id> --file <impact.json>'
  },
  inbox: {
    list: 'yallaflow inbox list [--source ID] [--mine] [--json] [--limit N]',
    show: 'yallaflow inbox show <ticket> [--source ID] [--json]',
    pull: 'yallaflow inbox pull <ticket> [--source ID] [--title TITLE] [--json]'
  },
  tracker: {
    status: 'yallaflow tracker status <work-id> [--json]',
    sync: 'yallaflow tracker sync <work-id> [--force]',
    comment: 'yallaflow tracker comment <work-id> --body TEXT',
    transition: 'yallaflow tracker transition <work-id> --state in_progress|in_review|done',
    release: 'yallaflow tracker release <work-id> --reason TEXT',
    ticket: 'yallaflow tracker ticket <work-id> [--all] [--json]   (the ticket as it is now: column, comments, attachments; read-only)',
    refresh: 'yallaflow tracker refresh <work-id> [--force] [--json]   (bring the ticket\'s new comments and attachments into the work item)',
    link: 'yallaflow tracker link <work-id> <ticket> [--source ID] [--json]   (link existing work to an approved ticket and pick it up)',
    columns: 'yallaflow tracker columns <work-id> [--json]',
    move: 'yallaflow tracker move <work-id> --column <id|name>   (the held ticket, to a column of its board; not Ready)',
    connect: 'yallaflow tracker connect <tracker link> [--name NAME]   (paste the token when asked, or pipe it on stdin)\n  yallaflow tracker connect <Jira site> --provider jira --email EMAIL [--name NAME]   (the Jira API token is read from stdin)',
    disconnect: 'yallaflow tracker disconnect [--provider tracker-api|jira]',
    connection: 'yallaflow tracker connection [--json]',
    map: 'yallaflow tracker map <board link | board id> [--source ID] [--json]   (this project\'s board, saved in config.yaml; no token)\n  yallaflow tracker map <Jira project key | link> --provider jira [--source ID] [--ready-status NAME] [--in-progress-status NAME] [--in-review-status NAME] [--done-status NAME] [--assign-on-pull true|false] [--json]',
    sources: 'yallaflow tracker sources [--json]   (this project\'s ticket sources and their state; never a token)'
  },
  qc: {
    plan: 'yallaflow qc plan <work-id> --file <plan.json>',
    record: 'yallaflow qc record <work-id> --file <result.json> [--allow-remote]',
    status: 'yallaflow qc status <work-id>'
  },
  demo: {
    propose: 'yallaflow demo propose <work-id> --file <scope.json>',
    approve: 'yallaflow demo approve <work-id> --note TEXT [--only D-01,D-02]',
    record: 'yallaflow demo record <work-id> --file <result.json> [--allow-remote]',
    status: 'yallaflow demo status <work-id>'
  },
  limitation: {
    add: 'yallaflow limitation add [work-id] --type TYPE --area AREA --summary TEXT --reason TEXT',
    list: 'yallaflow limitation list [work-id]'
  },
  verify: {
    list: 'yallaflow verify list [work-id]'
  },
  source: {
    list: 'yallaflow source list',
    show: 'yallaflow source show <source-id> [--content]'
  },
  intake: {
    add: 'yallaflow intake add <work-id> <file> [<file> ...] [--reason TEXT] [--before-start]',
    ticket: 'yallaflow intake ticket <payload-file|ticket-ref> [--provider github|jira|azure-devops|tracker-api] [--work <work-id>] [--reason TEXT] [--fetch [--attachments]] [--attachment <file>]... [--title TITLE] [--max-comments N]'
  },
  checkpoint: {
    revise: 'yallaflow checkpoint revise [work-id] --skill SKILL --status STATUS --reason TEXT [--summary TEXT]'
  },
  knowledge: {
    propose: 'yallaflow knowledge propose [work-id] --kind KIND --source design-spec|implementation-runtime --summary TEXT --evidence REF [--supersedes|--reconfirms|--disputes|--retires CTX-####] [--confidence LEVEL] [--provenance SOURCE]',
    list: 'yallaflow knowledge list [work-id]',
    promote: 'yallaflow knowledge promote [work-id] --candidate ID',
    reject: 'yallaflow knowledge reject [work-id] --candidate ID --reason TEXT',
    review: 'yallaflow knowledge review [work-id] --none',
    session: 'yallaflow knowledge session start [--title TEXT] [--fact CTX-####]... [--new] | add <session-id> --fact CTX-#### | status [session-id] | finish <session-id>',
    'review-evidence': 'yallaflow knowledge review-evidence <session-id> <CTX-id> <evidence-path> --revision <sha256> [--full|--attest] [--json]',
    confirm: 'yallaflow knowledge confirm <session-id> <CTX-id> [--note TEXT] [--json]',
    correct: 'yallaflow knowledge correct <session-id> <CTX-id> --summary TEXT --evidence REF [--evidence REF]... [--json]',
    dispute: 'yallaflow knowledge dispute <session-id> <CTX-id> --reason TEXT --evidence REF [--evidence REF]... [--json]',
    retire: 'yallaflow knowledge retire <session-id> <CTX-id> --reason TEXT [--evidence REF]... [--json]'
  },
  question: {
    add: 'yallaflow question add [work-id] --category business|architecture --text TEXT [--proposal TEXT] [--non-material]',
    list: 'yallaflow question list [work-id]',
    answer: 'yallaflow question answer [work-id] --id Q-001 --answer TEXT',
    resolve: 'yallaflow question resolve [work-id] --id Q-001 [--resolution TEXT]'
  }
};

function isHelpToken(token) {
  return token === '--help' || token === '-h';
}

// Commands whose own documented syntax defines a `--` separator marking the start of
// literal payload/child-process argv (`yallaflow verify [work-id] -- <executable>
// [args...]`). YallaFlow's help scan must never cross that boundary — everything
// after it belongs to the thing being verified, not to YallaFlow, so a `--help`
// intended for the child (`verify PF-0001 -- node --help`) must run as verification,
// never be swallowed as a request for YallaFlow's own help. This is what makes the
// scan command-aware rather than a blind scan across all argv: only commands that
// actually define this boundary get it applied.
const PAYLOAD_BOUNDARY_COMMANDS = new Set(['verify']);

// The scope of tokens YallaFlow's own help scan is allowed to inspect: the full
// argument list for an ordinary command/subcommand, or only the prefix before `--`
// for a payload-boundary command. Note this is about *scope*, not substring matching:
// isHelpToken already only ever matches a token that IS exactly `--help`/`-h`, so an
// option's own value (`--text "Document --help behavior"`, `start "...--help..."`) is
// never mistaken for the flag — those arrive as one argv entry, not as `--help` itself.
function helpScanScope(command, rest) {
  // `start <options> -- <request>` (v1.2.0): the request after `--` is the user's text.
  if (command === 'start' && startOptionsEnd(rest) !== -1) return rest.slice(0, startOptionsEnd(rest));
  if (!PAYLOAD_BOUNDARY_COMMANDS.has(command)) return rest;
  const sepIndex = rest.indexOf('--');
  return sepIndex === -1 ? rest : rest.slice(0, sepIndex);
}

function printCommandHelp(command, rest) {
  const actionKey = rest.find((token) => !isHelpToken(token) && !token.startsWith('-'));
  const nested = NAMESPACE_ACTIONS[command]?.[actionKey];
  if (nested) return console.log(`Usage:\n  ${nested}\n`);
  const dedicated = { requirement: requirementHelp, convergence: convergenceHelp, impact: impactHelp, agent: agentHelp, context: contextHelp, upgrade: upgradeHelp, limitation: limitationHelp, qc: qcHelp, demo: demoHelp, inbox: inboxHelp, tracker: trackerHelp, source: sourceHelp, checkpoint: checkpointHelp, knowledge: knowledgeHelp, question: questionHelp, decompose: decomposeHelp, baseline: baselineHelp, shared: sharedHelp, purpose: purposeHelp };
  if (dedicated[command]) return dedicated[command]();
  if (USAGE[command]) return console.log(`Usage:\n  ${USAGE[command]}\n`);
  return help();
}

async function deliveryCommand(command, rest) {
  const [action, ...actionArgs] = rest;
  const helpFor = { requirement: requirementHelp, convergence: convergenceHelp, impact: impactHelp }[command];
  if (!action) return helpFor();
  const usage = NAMESPACE_ACTIONS[command][action];
  if (!usage) throw new Error(`Unknown ${command} action: ${action}. Use ${Object.keys(NAMESPACE_ACTIONS[command]).join(', ')}.`);
  const writes = ['record', 'assess'].includes(action);
  const { values, positionals } = parseOptions(actionArgs, writes ? { file: { type: 'string' } } : {});
  const wanted = command === 'requirement' && action === 'show' ? 2 : command === 'convergence' && action === 'show' ? [1, 2] : 1;
  const ok = Array.isArray(wanted) ? wanted.includes(positionals.length) : positionals.length === wanted;
  if (!ok || (writes && !values.file)) throw new Error(`Usage: ${usage}`);
  const [workId, id] = positionals;
  const handlers = {
    requirement: { record: () => requirementRecordCommand(workId, values), list: () => requirementListCommand(workId), show: () => requirementShowCommand(workId, id) },
    convergence: { record: () => convergenceRecordCommand(workId, values), status: () => convergenceStatusCommand(workId), show: () => convergenceShowCommand(workId, id) },
    impact: { status: () => impactStatusCommand(workId), assess: () => impactAssessCommand(workId, values) }
  };
  return handlers[command][action]();
}

// Shared Projects record the YallaFlow version they require (config.yaml
// yallaflow.minimumVersion). An older CLI stops before any project-state mutation;
// read-only orientation, inspection, and integrity commands still run so the developer
// sees why. YallaFlow never self-updates or downloads anything.
const READ_ONLY_COMMANDS = new Set(['agents', 'snapshot', 'overview', 'intelligence', 'console', 'brief', 'doctor', 'health', 'status', 'inspect', 'upgrade', 'handoff', 'resume', 'ready', 'guide', 'progress', 'next', 'finish', 'skill', 'source']);
const READ_ONLY_ACTIONS = {
  shared: ['status', 'check'], context: ['status', 'list', 'show', 'history', 'affected', 'diff', 'related'], knowledge: ['list', 'review-plan'], question: ['list'],
  verify: ['list'], baseline: ['status', 'show'], decompose: ['status'], requirement: ['list', 'show'], convergence: ['status', 'show'],
  work: ['show'], impact: ['status'], limitation: ['list'], qc: ['status'], inbox: ['list', 'show'], tracker: ['status', 'connection', 'sources', 'ticket', 'columns'], demo: ['status'], purpose: ['show'], agent: ['status'],
  refresh: ['check', 'preview', 'backups']
};

// v1.4.0 central lifecycle guard (PF-0041): a held or closed work item refuses every
// progress mutation. Every write path, the console's included, runs through this
// dispatcher. Lifecycle operations themselves and reopen of closed work are exempt;
// core functions repeat the check (defense in depth).
const LIFECYCLE_EXEMPT = new Set(['history', 'new', 'runtime', 'init', 'start', 'work', 'reopen', 'context', 'shared', 'agent', 'agents', 'upgrade', 'health', 'refresh', 'branches', 'console', 'skill', 'source', 'inspect', 'baseline']);
// Conservative: every work id named before a `--` payload, in any argument shape
// (positional, after a flag, or as --opt=PF-…). A referenced held or closed item refuses
// the command; the refusal names the command that lifts it.
const WORK_TOKEN = /^PF-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/;
function targetWorkIds(rest) {
  const tokens = rest.includes('--') ? rest.slice(0, rest.indexOf('--')) : rest;
  const ids = [];
  for (const token of tokens) {
    const value = token.startsWith('--') && token.includes('=') ? token.slice(token.indexOf('=') + 1) : token;
    if (WORK_TOKEN.test(value)) ids.push(value);
  }
  return ids;
}

async function assertLifecycleForCommand(command, rest) {
  if (LIFECYCLE_EXEMPT.has(command) || !isMutatingCommand(command, rest)) return;
  const root = await findProjectRoot();
  if (!root) return;
  let ids = targetWorkIds(rest);
  if (!ids.length) {
    try {
      const active = (await getCurrentState(root))?.activeWork;
      if (active) ids = [active];
    } catch {
      return;
    }
  }
  for (const id of ids) await assertWorkProgressAllowed(root, id, `\`yallaflow ${command}${rest[0] && !rest[0].startsWith('-') && !/^PF-/.test(rest[0]) ? ` ${rest[0]}` : ''}\``);
}

// A mutation for the lifecycle guard: what takes the workspace lock, plus `verify`
// (which locks itself) and a fetching ticket import (which locks after the network part).
function isMutatingCommand(command, rest) {
  if (command === 'verify') return rest[0] !== 'list';
  if (command === 'intake' && rest[0] === 'ticket' && rest.includes('--fetch')) return true;
  return needsWorkspaceLock(command, rest);
}


async function isClosedWork(workId) {
  const root = await findProjectRoot();
  if (!root || !/^PF-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(String(workId))) return false;
  try {
    return lifecycleOf(await loadWorkMetaOrThrow(root, workId)) === 'closed';
  } catch {
    return false;
  }
}

async function assertCompatibleForCommand(command, rest) {
  if (command === 'init' || READ_ONLY_COMMANDS.has(command)) return;
  if (command === 'branches' && rest[0] !== 'configure') return;
  const action = rest[0];
  if (READ_ONLY_ACTIONS[command]?.includes(action)) return;
  if (command === 'context' && action === 'reconcile' && ['status', 'show', 'preview'].includes(rest[1])) return;
  const root = await findProjectRoot();
  if (!root) return;
  const compat = await checkProjectCompatibility(root);
  if (!compat.compatible) throw new Error(incompatibleMessage(compat));
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === '--help' || command === '-h') return help();
  if (command === '--version' || command === '-v') return console.log(PACKAGE_VERSION);
  // Asking for help never mutates YallaFlow state, for any command/sub-action, at any
  // position within YallaFlow's own arguments — but never crosses a documented `--`
  // payload boundary into a child command's own argv (see helpScanScope above). This,
  // plus the per-namespace usage table above, is the entire help strategy; no
  // scattered per-branch exceptions are needed or present.
  if (helpScanScope(command, rest).some(isHelpToken)) return printCommandHelp(command, rest);

  await assertCompatibleForCommand(command, rest);
  if (!needsWorkspaceLock(command, rest)) {
    await assertLifecycleForCommand(command, rest);
    return dispatch(command, rest);
  }
  const root = await findProjectRoot();
  if (!root) return dispatch(command, rest);
  const label = ['yallaflow', command, ...rest.filter((token) => !token.startsWith('-')).slice(0, 2)].join(' ');
  // The lifecycle guard runs under the lock, so a concurrent hold/close can't slip in
  // between the check and the write.
  return withWorkspaceLock(root, label, async () => {
    await assertLifecycleForCommand(command, rest);
    return dispatch(command, rest);
  });
}

// v1.2.0: every command that can write .yallaflow holds the workspace lock
// (src/utils/lock.js) for its whole run, so concurrent agents never interleave writes or
// allocate the same ID. Read-only commands never take it. `verify` takes it itself, only
// around recording, never while the verified command runs. `init` creates the workspace.
function needsWorkspaceLock(command, rest) {
  if (command === 'init' || command === 'verify' || READ_ONLY_COMMANDS.has(command)) return false;
  // 1.5.5 Branch Health: reading only; `configure` writes config.yaml.
  if (command === 'branches') return rest[0] === 'configure';
  const action = rest[0];
  // 1.4.0 runtime: only profile edits (add/remove) write shared state. Start/stop/trust/logs
  // touch personal .yallaflow/local state under a per-service lock, and a start may wait a
  // minute for readiness, so they never hold the workspace lock.
  if (command === 'runtime') return ['add', 'remove'].includes(action);
  // 1.4.0 New Project Wizard: writes a brand-new folder (and the user's plan folder), never
  // the workspace the command happens to run from.
  if (command === 'new') return false;
  // 1.6.0 Tracker Inbox: these talk to the tracker over the network and take the lock
  // themselves, only around their .yallaflow writes (like a fetching ticket import).
  if (command === 'inbox' || command === 'tracker') return false;
  // 1.4.0 history: plan/list/show are read-only; import/map/remove write the lineage folder.
  if (command === 'history') return ['import', 'map', 'remove'].includes(action);
  if (READ_ONLY_ACTIONS[command]?.includes(action)) return false;
  if (command === 'context' && action === 'reconcile' && ['status', 'show', 'preview'].includes(rest[1])) return false;
  if (command === 'context' && !action) return false;
  // Dry runs report without writing — only where the command defines --dry-run.
  if (rest.includes('--dry-run') && ((command === 'shared' && ['integrate', 'enable'].includes(action)) || (command === 'context' && action === 'adopt') || (command === 'agent' && ['refresh', 'setup'].includes(action)))) return false;
  // A fetching ticket import locks itself only after the network part (commands/intake.js).
  if (command === 'intake' && action === 'ticket' && rest.includes('--fetch')) return false;
  return true;
}

// `start [--keep-active] [--via console --request-id ID] -- <request>` (v1.2.0). The new
// options apply only as leading tokens closed by `--`; any other invocation (the whole
// argv joined as the request) behaves exactly as before.
const START_OPTIONS = { '--keep-active': 0, '--via': 1, '--request-id': 1 };
function startOptionsEnd(rest) {
  let index = 0;
  while (index < rest.length && rest[index] in START_OPTIONS) index += 1 + START_OPTIONS[rest[index]];
  return index > 0 && rest[index] === '--' ? index : -1;
}
export function parseStartArgs(rest) {
  const end = startOptionsEnd(rest);
  if (end === -1) return [rest.join(' ')];
  const options = {};
  for (let index = 0; index < end; index++) {
    const token = rest[index];
    if (token === '--keep-active') options.keepActive = true;
    else if (token === '--via') options.via = rest[++index];
    else if (token === '--request-id') options.requestId = rest[++index];
  }
  if (options.via !== undefined && options.via !== 'console') throw new Error('--via must be console');
  if (options.requestId !== undefined && !/^[A-Za-z0-9-]{8,64}$/.test(options.requestId)) throw new Error('--request-id must be 8-64 letters, digits or hyphens');
  if (options.requestId && !options.via) throw new Error('--request-id requires --via console');
  return [rest.slice(end + 1).join(' '), options];
}

async function dispatch(command, rest) {

  if (command === 'init') {
    const { values } = parseOptions(rest, { name: { type: 'string' }, type: { type: 'string' }, mode: { type: 'string' } });
    if (values.type && !VALID_PROJECT_TYPES.has(values.type)) throw new Error('--type must be greenfield or brownfield');
    if (values.mode && !INTERACTION_MODES.includes(values.mode)) throw new Error(`--mode must be one of: ${INTERACTION_MODES.join(', ')}`);
    return initCommand({ name: values.name, type: values.type, mode: values.mode });
  }

  if (command === 'start') return startCommand(...parseStartArgs(rest));
  if (command === 'agents') {
    const [action, ...actionArgs] = rest;
    if (actionArgs.length || !['detect', 'claude-files'].includes(action)) throw new Error('Usage: yallaflow agents detect');
    return agentsCommand(action);
  }
  if (command === 'activate') {
    if (rest.length !== 1) throw new Error('Usage: yallaflow activate <work-id>');
    return activateCommand(rest[0]);
  }
  if (command === 'request') {
    const [action, ...actionArgs] = rest;
    if (action !== 'revise') throw new Error('Usage: yallaflow request revise <work-id> --text TEXT --reason TEXT');
    const { values, positionals } = parseOptions(actionArgs, { text: { type: 'string' }, reason: { type: 'string' } });
    if (positionals.length !== 1) throw new Error('Usage: yallaflow request revise <work-id> --text TEXT --reason TEXT');
    return requestReviseCommand(positionals[0], { text: values.text, reason: values.reason });
  }
  if (command === 'intake') {
    if (rest[0] === 'add') {
      const { values, positionals } = parseOptions(rest.slice(1), { reason: { type: 'string' }, via: { type: 'string' }, 'before-start': { type: 'boolean' } });
      if (positionals.length < 2) throw new Error('Usage: yallaflow intake add <work-id> <file> [<file> ...] [--reason TEXT] [--before-start]');
      if (values.via !== undefined && values.via !== 'console') throw new Error('--via must be console');
      const [workId, ...files] = positionals;
      return intakeAddCommand(workId, files, { reason: values.reason, via: values.via, beforeStart: values['before-start'] });
    }
    if (rest[0] === 'ticket') {
      const { values, positionals } = parseOptions(rest.slice(1), {
        provider: { type: 'string' }, work: { type: 'string' }, reason: { type: 'string' }, fetch: { type: 'boolean' },
        attachments: { type: 'boolean' }, attachment: { type: 'string', multiple: true }, title: { type: 'string' }, 'max-comments': { type: 'string' }
      });
      if (positionals.length !== 1) throw new Error(`Usage: ${NAMESPACE_ACTIONS.intake.ticket}`);
      return intakeTicketCommand(positionals[0], { ...values, maxComments: values['max-comments'] });
    }
    const { values, positionals } = parseOptions(rest, { title: { type: 'string' } });
    if (positionals.length < 1) throw new Error('Usage: yallaflow intake <file> [<file> ...] [--title TITLE]');
    return intakeCommand(positionals, { title: values.title });
  }
  if (command === 'inbox') {
    const [action, ...actionArgs] = rest;
    if (!action) return inboxHelp();
    const usage = NAMESPACE_ACTIONS.inbox[action];
    if (!usage) throw new Error(`Unknown inbox action: ${action}. Use ${Object.keys(NAMESPACE_ACTIONS.inbox).join(', ')}.`);
    if (action === 'list') {
      const { values, positionals } = parseOptions(actionArgs, { json: { type: 'boolean' }, limit: { type: 'string' }, source: { type: 'string' }, mine: { type: 'boolean' } });
      if (positionals.length) throw new Error(`Usage: ${usage}`);
      return inboxListCommand(values);
    }
    const { values, positionals } = parseOptions(actionArgs, { title: { type: 'string' }, json: { type: 'boolean' }, source: { type: 'string' } });
    if (positionals.length !== 1) throw new Error(`Usage: ${usage}`);
    if (action === 'show') {
      if (values.title !== undefined) throw new Error(`Usage: ${usage}`);
      return inboxShowCommand(positionals[0], values);
    }
    return inboxPullCommand(positionals[0], values);
  }
  if (command === 'tracker') {
    const [action, ...actionArgs] = rest;
    if (!action) return trackerHelp();
    const usage = NAMESPACE_ACTIONS.tracker[action];
    if (!usage) throw new Error(`Unknown tracker action: ${action}. Use ${Object.keys(NAMESPACE_ACTIONS.tracker).join(', ')}.`);
    if (action === 'connect' || action === 'disconnect' || action === 'connection') {
      const { values, positionals } = parseOptions(actionArgs, action === 'connect' ? { name: { type: 'string' }, provider: { type: 'string' }, email: { type: 'string' } } : action === 'connection' ? { json: { type: 'boolean' } } : { provider: { type: 'string' } });
      if (positionals.length !== (action === 'connect' ? 1 : 0)) throw new Error(`Usage: ${usage}`);
      if (action === 'connect') return trackerConnectCommand(positionals[0], values);
      return action === 'disconnect' ? trackerDisconnectCommand(values) : trackerConnectionCommand(values);
    }
    if (action === 'sources') {
      const { values, positionals } = parseOptions(actionArgs, { json: { type: 'boolean' } });
      if (positionals.length) throw new Error(`Usage: ${usage}`);
      return trackerSourcesCommand(values);
    }
    if (action === 'map') {
      const { values, positionals } = parseOptions(actionArgs, { json: { type: 'boolean' }, source: { type: 'string' }, provider: { type: 'string' }, 'ready-status': { type: 'string' }, 'in-progress-status': { type: 'string' }, 'in-review-status': { type: 'string' }, 'done-status': { type: 'string' }, 'assign-on-pull': { type: 'string' } });
      if (positionals.length !== 1) throw new Error(`Usage: ${usage}`);
      return trackerMapCommand(positionals[0], values);
    }
    if (action === 'link') {
      const { values, positionals } = parseOptions(actionArgs, { json: { type: 'boolean' }, source: { type: 'string' } });
      if (positionals.length !== 2) throw new Error(`Usage: ${usage}`);
      return trackerLinkCommand(positionals[0], positionals[1], values);
    }
    const json = { json: { type: 'boolean' } };
    const options = { status: json, sync: { force: { type: 'boolean' } }, comment: { body: { type: 'string' } }, transition: { state: { type: 'string' } }, release: { reason: { type: 'string' } }, ticket: { ...json, all: { type: 'boolean' } }, refresh: { ...json, force: { type: 'boolean' } }, columns: json, move: { column: { type: 'string' } } }[action];
    const { values, positionals } = parseOptions(actionArgs, options);
    if (positionals.length !== 1) throw new Error(`Usage: ${usage}`);
    if ((action === 'comment' && !values.body) || (action === 'transition' && !values.state) || (action === 'release' && !values.reason) || (action === 'move' && !values.column)) throw new Error(`Usage: ${usage}`);
    const handler = { status: trackerStatusCommand, sync: trackerSyncCommand, comment: trackerCommentCommand, transition: trackerTransitionCommand, release: trackerReleaseCommand, ticket: trackerTicketCommand, refresh: trackerRefreshCommand, columns: trackerColumnsCommand, move: trackerMoveCommand }[action];
    return handler(positionals[0], values);
  }
  if (command === 'qc') {
    const [action, ...actionArgs] = rest;
    if (!action) return qcHelp();
    const usage = NAMESPACE_ACTIONS.qc[action];
    if (!usage) throw new Error(`Unknown qc action: ${action}. Use ${Object.keys(NAMESPACE_ACTIONS.qc).join(', ')}.`);
    const { values, positionals } = parseOptions(actionArgs, action === 'status' ? {} : { file: { type: 'string' }, ...(action === 'record' ? { 'allow-remote': { type: 'boolean' } } : {}) });
    if (positionals.length !== 1 || (action !== 'status' && !values.file)) throw new Error(`Usage: ${usage}`);
    if (action === 'plan') return qcPlanCommand(positionals[0], { file: values.file });
    if (action === 'record') return qcRecordCommand(positionals[0], { file: values.file, allowRemote: values['allow-remote'] === true });
    return qcStatusCommand(positionals[0]);
  }
  if (command === 'demo') {
    const [action, ...actionArgs] = rest;
    if (!action) return demoHelp();
    const usage = NAMESPACE_ACTIONS.demo[action];
    if (!usage) throw new Error(`Unknown demo action: ${action}. Use ${Object.keys(NAMESPACE_ACTIONS.demo).join(', ')}.`);
    const options = {
      propose: { file: { type: 'string' } },
      approve: { note: { type: 'string' }, only: { type: 'string' } },
      record: { file: { type: 'string' }, 'allow-remote': { type: 'boolean' } },
      status: {}
    }[action];
    const { values, positionals } = parseOptions(actionArgs, options);
    if (positionals.length !== 1 || ((action === 'propose' || action === 'record') && !values.file)) throw new Error(`Usage: ${usage}`);
    if (action === 'propose') return demoProposeCommand(positionals[0], { file: values.file });
    if (action === 'approve') return demoApproveCommand(positionals[0], { note: values.note, only: values.only });
    if (action === 'record') return demoRecordCommand(positionals[0], { file: values.file, allowRemote: values['allow-remote'] === true });
    return demoStatusCommand(positionals[0]);
  }
  if (command === 'source') {
    const [action, ...actionArgs] = rest;
    if (!action) return sourceHelp();
    if (action === 'list') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length) throw new Error('Usage: yallaflow source list');
      return sourceCommand('list');
    }
    if (action === 'show') {
      const { values, positionals } = parseOptions(actionArgs, { content: { type: 'boolean' } });
      if (positionals.length !== 1) throw new Error('Usage: yallaflow source show <source-id> [--content]');
      return sourceCommand('show', { sourceId: positionals[0], content: values.content });
    }
    throw new Error(`Unknown source action: ${action}. Use list or show.`);
  }
  if (command === 'guide') {
    if (rest.length > 1) throw new Error('Usage: yallaflow guide [work-id]');
    return guideCommand(rest[0]);
  }
  if (command === 'skill') {
    const { values, positionals } = parseOptions(rest, { work: { type: 'string' } });
    if (positionals.length !== 1) throw new Error(`Usage: ${USAGE.skill}`);
    return skillCommand(positionals[0], { work: values.work });
  }
  if (command === 'checkpoint') {
    if (rest[0] === 'revise') {
      const { values, positionals } = parseOptions(rest.slice(1), {
        skill: { type: 'string' },
        status: { type: 'string' },
        reason: { type: 'string' },
        summary: { type: 'string' }
      });
      if (positionals.length > 1) throw new Error('Usage: yallaflow checkpoint revise [work-id] --skill SKILL --status STATUS --reason TEXT');
      return reviseCheckpointCommand(positionals[0], {
        skillId: values.skill,
        status: values.status,
        reason: values.reason,
        summary: values.summary
      });
    }
    const { values, positionals } = parseOptions(rest, {
      skill: { type: 'string' },
      status: { type: 'string' },
      start: { type: 'boolean' },
      complete: { type: 'boolean' },
      summary: { type: 'string' },
      evidence: { type: 'string', multiple: true },
      ruling: { type: 'string' },
      'ruling-reason': { type: 'string' },
      'cost-if-wrong': { type: 'string' }
    });
    if (positionals.length > 1) throw new Error('Usage: yallaflow checkpoint [work-id] --skill SKILL --status STATUS');
    const statusOptions = [values.status, values.start && 'in_progress', values.complete && 'completed'].filter(Boolean);
    if (statusOptions.length > 1) throw new Error('Use only one of --status, --start, or --complete.');
    const status = statusOptions[0];
    if ((values.skill && !status) || (!values.skill && status)) throw new Error('A skill checkpoint requires both --skill and a status option.');
    if (!values.skill && (values.summary || values.evidence)) throw new Error('--summary and --evidence require --skill.');
    const rulingValues = [values.ruling, values['ruling-reason'], values['cost-if-wrong']];
    if (rulingValues.some(Boolean) && !rulingValues.every(Boolean)) {
      throw new Error('A ruling requires --ruling, --ruling-reason, and --cost-if-wrong.');
    }
    return checkpointCommand(positionals[0], {
      skillId: values.skill,
      status,
      summary: values.summary,
      evidence: values.evidence ?? [],
      ruling: values.ruling ? {
        decision: values.ruling,
        reason: values['ruling-reason'],
        costIfWrong: values['cost-if-wrong']
      } : undefined
    });
  }
  if (command === 'knowledge') {
    const [action, ...rawArgs] = rest;
    // PF-0237: --accept-minimum-version 1.6.0 confirms the Shared Project minimum-version raise.
    const actionArgs = [];
    for (let index = 0; index < rawArgs.length; index++) {
      const arg = rawArgs[index];
      if (arg === '--accept-minimum-version') { (await import('./shared/feature-minimum.js')).acceptFeatureMinimum(rawArgs[index + 1]); index += 1; continue; }
      if (arg.startsWith('--accept-minimum-version=')) { (await import('./shared/feature-minimum.js')).acceptFeatureMinimum(arg.slice(25)); continue; }
      actionArgs.push(arg);
    }
    if (!action) throw new Error('Usage: yallaflow knowledge <propose|list|promote|reject|review|session|review-evidence|confirm|correct|dispute|retire> [work-id]');
    // PF-0231: knowledge review sessions (one tracked session for one fact or many).
    if (action === 'session') {
      const [sub, ...subArgs] = actionArgs;
      const { values, positionals } = parseOptions(subArgs, { title: { type: 'string' }, fact: { type: 'string', multiple: true }, new: { type: 'boolean' }, purpose: { type: 'string' }, json: { type: 'boolean' } });
      if (sub === 'start') {
        if (positionals.length) throw new Error('Usage: yallaflow knowledge session start [--title TEXT] [--fact CTX-####]... [--new] [--json]');
        return knowledgeSessionCommand('start', { title: values.title, facts: values.fact ?? [], fresh: values.new, purpose: values.purpose, json: values.json });
      }
      if (sub === 'add') {
        if (positionals.length !== 1 || !values.fact?.length) throw new Error('Usage: yallaflow knowledge session add <session-id> --fact CTX-#### [--fact ...]');
        return knowledgeSessionCommand('add', { workId: positionals[0], facts: values.fact, json: values.json });
      }
      if (sub === 'status' || sub === 'finish') {
        if (positionals.length > 1 || (sub === 'finish' && positionals.length !== 1)) throw new Error(`Usage: yallaflow knowledge session ${sub} ${sub === 'finish' ? '<session-id>' : '[session-id]'} [--json]`);
        return knowledgeSessionCommand(sub, { workId: positionals[0], purpose: values.purpose, json: values.json });
      }
      throw new Error('Usage: yallaflow knowledge session start|add|status|finish');
    }
    if (['draft', 'approve-draft', 'reject-draft', 'propose-review', 'apply-proposal', 'decline-proposal', 'review-plan'].includes(action)) {
      const { values, positionals } = parseOptions(actionArgs, { file: { type: 'string' }, supersedes: { type: 'string' }, note: { type: 'string' }, reason: { type: 'string' }, verdict: { type: 'string' }, reasoning: { type: 'string' }, summary: { type: 'string' }, evidence: { type: 'string', multiple: true }, fact: { type: 'string', multiple: true }, area: { type: 'string' }, path: { type: 'string' }, 'evidence-path': { type: 'string' }, stale: { type: 'boolean' }, json: { type: 'boolean' } });
      return knowledgeIntelligenceCommand(action, positionals, values);
    }
    if (['review-evidence', 'confirm', 'correct', 'dispute', 'retire'].includes(action)) {
      const { values, positionals } = parseOptions(actionArgs, { revision: { type: 'string' }, full: { type: 'boolean' }, attest: { type: 'boolean' }, base: { type: 'string' }, note: { type: 'string' }, summary: { type: 'string' }, reason: { type: 'string' }, evidence: { type: 'string', multiple: true }, json: { type: 'boolean' } });
      const want = action === 'review-evidence' ? 3 : 2;
      if (positionals.length !== want) throw new Error(`Usage: ${USAGE.knowledge[action]}`);
      return knowledgeReviewCommand(action, positionals[0], positionals[1], { path: positionals[2], ...values });
    }
    if (action === 'propose') {
      const { values, positionals } = parseOptions(actionArgs, {
        kind: { type: 'string' },
        summary: { type: 'string' },
        evidence: { type: 'string', multiple: true },
        source: { type: 'string' },
        context: { type: 'string' },
        decision: { type: 'string' },
        reason: { type: 'string' },
        'cost-if-wrong': { type: 'string' },
        'from-ruling': { type: 'string' },
        supersedes: { type: 'string' },
        reconfirms: { type: 'string' },
        disputes: { type: 'string' },
        retires: { type: 'string' },
        confidence: { type: 'string' },
        provenance: { type: 'string' }
      });
      if (positionals.length > 1) throw new Error('Usage: yallaflow knowledge propose [work-id] --kind KIND --summary TEXT --evidence REF');
      return knowledgeCommand(action, positionals[0], {
        kind: values.kind,
        summary: values.summary,
        evidence: values.evidence ?? [],
        source: values.source,
        context: values.context,
        decision: values.decision,
        reason: values.reason,
        costIfWrong: values['cost-if-wrong'],
        fromRuling: values['from-ruling'],
        supersedes: values.supersedes,
        reconfirms: values.reconfirms,
        disputes: values.disputes,
        retires: values.retires,
        confidence: values.confidence,
        provenance: values.provenance
      });
    }
    if (action === 'list') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length > 1) throw new Error('Usage: yallaflow knowledge list [work-id]');
      return knowledgeCommand(action, positionals[0]);
    }
    if (action === 'promote' || action === 'reject') {
      const allowed = action === 'reject'
        ? { candidate: { type: 'string' }, reason: { type: 'string' } }
        : { candidate: { type: 'string' } };
      const { values, positionals } = parseOptions(actionArgs, allowed);
      if (positionals.length > 1) throw new Error(`Usage: yallaflow knowledge ${action} [work-id] --candidate ID`);
      return knowledgeCommand(action, positionals[0], {
        candidateId: values.candidate,
        reason: values.reason
      });
    }
    if (action === 'review') {
      const { values, positionals } = parseOptions(actionArgs, { none: { type: 'boolean' } });
      if (positionals.length > 1) throw new Error('Usage: yallaflow knowledge review [work-id] --none');
      return knowledgeCommand(action, positionals[0], { none: values.none });
    }
    throw new Error(`Unknown knowledge action: ${action}. Use propose, list, promote, reject, or review.`);
  }
  if (command === 'question') {
    const [action, ...actionArgs] = rest;
    if (!action) return questionHelp();
    if (action === 'add') {
      const { values, positionals } = parseOptions(actionArgs, {
        category: { type: 'string' },
        text: { type: 'string' },
        proposal: { type: 'string' },
        'non-material': { type: 'boolean' }
      });
      if (positionals.length > 1) throw new Error('Usage: yallaflow question add [work-id] --category CATEGORY --text TEXT');
      return questionCommand(action, positionals[0], {
        category: values.category,
        question: values.text,
        proposal: values.proposal,
        material: !values['non-material']
      });
    }
    if (action === 'list') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length > 1) throw new Error('Usage: yallaflow question list [work-id]');
      return questionCommand(action, positionals[0]);
    }
    if (action === 'answer' || action === 'resolve') {
      const allowed = action === 'answer'
        ? { id: { type: 'string' }, answer: { type: 'string' } }
        : { id: { type: 'string' }, resolution: { type: 'string' } };
      const { values, positionals } = parseOptions(actionArgs, allowed);
      if (positionals.length > 1) throw new Error(`Usage: yallaflow question ${action} [work-id] --id Q-001`);
      return questionCommand(action, positionals[0], {
        questionId: values.id,
        answer: values.answer,
        resolution: values.resolution
      });
    }
    throw new Error(`Unknown question action: ${action}. Use add, list, answer, or resolve.`);
  }
  if (command === 'route') {
    const { values, positionals } = parseOptions(rest, {
      type: { type: 'string' },
      scope: { type: 'string' },
      confidence: { type: 'string' },
      reason: { type: 'string' },
      title: { type: 'string' }
    });
    if (positionals.length !== 1) throw new Error('Usage: yallaflow route <work-id> --type TYPE --scope SCOPE --confidence LEVEL --reason REASON');
    return routeCommand(positionals[0], {
      work_type: values.type,
      scope: values.scope,
      confidence: values.confidence,
      reason: values.reason,
      title: values.title
    });
  }
  if (command === 'status') return statusCommand();
  if (command === 'console') {
    const { values, positionals } = parseOptions(rest, { port: { type: 'string' }, 'no-open': { type: 'boolean' }, project: { type: 'string', multiple: true }, poll: { type: 'boolean' }, 'read-only': { type: 'boolean' }, agents: { type: 'boolean' }, 'experimental-claude': { type: 'boolean' } });
    if (['add', 'remove', 'list'].includes(positionals[0])) {
      if (positionals.length > 2 || (positionals[0] === 'list' && positionals.length > 1)) throw new Error('Usage: yallaflow console add [DIR] | remove DIR | list');
      return consoleProjectsCommand(positionals[0], positionals[1]);
    }
    if (positionals.length) throw new Error('Usage: yallaflow console [--port N] [--no-open] [--project DIR]... [--read-only]\n  yallaflow console add [DIR] | remove DIR | list');
    const port = values.port === undefined ? undefined : Number(values.port);
    if (port !== undefined && !(Number.isInteger(port) && port >= 0 && port < 65536)) throw new Error('--port must be a number between 0 and 65535');
    return consoleCommand({ port, open: !values['no-open'], projects: values.project ?? [], poll: values.poll, readOnly: Boolean(values['read-only']), agents: Boolean(values.agents), experimentalClaude: Boolean(values['experimental-claude']) });
  }
  if (command === 'runtime') return runtimeCommand(rest);
  if (command === 'new') return newCommand(rest);
  if (command === 'history') return historyCommand(rest);
  if (command === 'overview') {
    const { values, positionals } = parseOptions(rest, { json: { type: 'boolean' } });
    if (positionals.length) throw new Error('Usage: yallaflow overview [--json]');
    return overviewCommand({ json: values.json });
  }
  if (command === 'intelligence') {
    const { values, positionals } = parseOptions(rest, { json: { type: 'boolean' } });
    if (positionals.length) throw new Error('Usage: yallaflow intelligence [--json]');
    return intelligenceCommand({ json: values.json });
  }
  if (command === 'snapshot') {
    const { values, positionals } = parseOptions(rest, { json: { type: 'boolean' } });
    if (positionals.length) throw new Error('Usage: yallaflow snapshot [--json]');
    return snapshotCommand({ json: values.json });
  }
  if (command === 'work') {
    if (['hold', 'resume', 'close'].includes(rest[0])) {
      const { values, positionals } = parseOptions(rest.slice(1), { reason: { type: 'string' }, note: { type: 'string' }, outcome: { type: 'string' }, by: { type: 'string' }, 'accept-minimum-version': { type: 'string' } });
      if (positionals.length !== 1) throw new Error(`Usage: ${WORK_LIFECYCLE_USAGE}`);
      return workLifecycleCommand(rest[0], positionals[0], values);
    }
    if (rest[0] === 'label') {
      const { values, positionals } = parseOptions(rest.slice(1), { add: { type: 'string', multiple: true }, remove: { type: 'string', multiple: true }, json: { type: 'boolean' } });
      if (positionals.length !== 1) throw new Error(`Usage: ${WORK_LIFECYCLE_USAGE}`);
      return workLabelCommand(positionals[0], values);
    }
    const { values, positionals } = parseOptions(rest, { json: { type: 'boolean' } });
    if (positionals[0] !== 'show' || positionals.length !== 2) throw new Error(`Usage: ${WORK_LIFECYCLE_USAGE}`);
    return workShowCommand(positionals[1], { json: values.json });
  }
  if (command === 'resume') {
    if (rest.length > 1) throw new Error('Usage: yallaflow resume [work-id]');
    return resumeCommand(rest[0]);
  }
  if (command === 'ready') {
    if (rest.length > 1) throw new Error('Usage: yallaflow ready [work-id]');
    return readyCommand(rest[0]);
  }
  if (command === 'doctor') {
    const { values, positionals } = parseOptions(rest, { 'clear-lock': { type: 'boolean' } });
    if (positionals.length) throw new Error('Usage: yallaflow doctor [--clear-lock]');
    return doctorCommand({ clearLock: values['clear-lock'] });
  }
  if (command === 'advance') {
    if (rest.length > 1) throw new Error('Usage: yallaflow advance [work-id]');
    return advanceCommand(rest[0]);
  }
  if (command === 'verify') {
    if (rest[0] === 'list') {
      const { positionals } = parseOptions(rest.slice(1), {});
      if (positionals.length > 1) throw new Error('Usage: yallaflow verify list [work-id]');
      return verifyListCommand(positionals[0]);
    }
    const sepIndex = rest.indexOf('--');
    const shellIndex = rest.indexOf('--shell');
    const scriptIndex = rest.indexOf('--script');
    const modeCount = [sepIndex, shellIndex, scriptIndex].filter((index) => index >= 0).length;
    if (modeCount > 1) throw new Error('Use only one of: -- <executable> [args...], --shell "<command>", --script <path>.');
    if (shellIndex >= 0) {
      if (shellIndex > 1) throw new Error('Usage: yallaflow verify [work-id] --shell "<command>"');
      if (rest.length !== shellIndex + 2) throw new Error('Usage: yallaflow verify [work-id] --shell "<command>"');
      const workId = shellIndex === 1 ? rest[0] : undefined;
      return verifyShellCommand(rest[shellIndex + 1], workId);
    }
    if (scriptIndex >= 0) {
      if (scriptIndex > 1) throw new Error('Usage: yallaflow verify [work-id] --script <path>');
      if (rest.length !== scriptIndex + 2) throw new Error('Usage: yallaflow verify [work-id] --script <path>');
      const workId = scriptIndex === 1 ? rest[0] : undefined;
      return verifyScriptCommand(rest[scriptIndex + 1], workId);
    }
    if (sepIndex === -1) throw new Error('Usage: yallaflow verify [work-id] -- <executable> [args...] (or --shell / --script)');
    if (sepIndex > 1) throw new Error('Usage: yallaflow verify [work-id] -- <executable> [args...]');
    const workId = sepIndex === 1 ? rest[0] : undefined;
    return verifyCommand(rest.slice(sepIndex + 1), workId);
  }
  if (command === 'reopen') {
    const { values, positionals } = parseOptions(rest, { to: { type: 'string' }, reason: { type: 'string' } });
    if (positionals.length !== 1) throw new Error('Usage: yallaflow reopen <work-id> --to implementation|verification|review --reason "..."   (closed work: yallaflow reopen <work-id> --reason "...")');
    // v1.4.0: closed work reopens at its preserved stage; DONE work keeps `--to` exactly as before.
    const closed = await isClosedWork(positionals[0]);
    if (closed) {
      if (values.to) throw new Error(`${positionals[0]} is closed; it reopens at its preserved stage, so --to does not apply. No files were changed.`);
      return reopenClosedCommand(positionals[0], values.reason);
    }
    return reopenCommand(positionals[0], { toStage: values.to, reason: values.reason });
  }
  if (command === 'decompose') {
    if (!rest[0]) return decomposeHelp();
    const [action, ...actionArgs] = rest;
    if (action === 'propose') {
      const { values, positionals } = parseOptions(actionArgs, { file: { type: 'string' } });
      if (positionals.length !== 1) throw new Error('Usage: yallaflow decompose propose <parent-id> --file <decomposition.json>');
      return decomposeProposeCommand(positionals[0], { file: values.file });
    }
    if (action === 'validate') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length !== 1) throw new Error('Usage: yallaflow decompose validate <parent-id>');
      return decomposeValidateCommand(positionals[0]);
    }
    if (action === 'execute') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length !== 1) throw new Error('Usage: yallaflow decompose execute <parent-id>');
      return decomposeExecuteCommand(positionals[0]);
    }
    if (action === 'status') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length !== 1) throw new Error('Usage: yallaflow decompose status <parent-id>');
      return decomposeStatusCommand(positionals[0]);
    }
    throw new Error(`Unknown decompose action: ${action}. Use propose, validate, execute, or status.`);
  }
  if (command === 'progress') {
    if (rest.length !== 1) throw new Error('Usage: yallaflow progress <parent-id>');
    return projectProgressCommand(rest[0]);
  }
  if (command === 'next') {
    if (rest.length !== 1) throw new Error('Usage: yallaflow next <parent-id>');
    return nextCommand(rest[0]);
  }
  if (command === 'approve') {
    const { values, positionals } = parseOptions(rest, { stage: { type: 'string' }, note: { type: 'string' } });
    if (positionals.length !== 1) throw new Error('Usage: yallaflow approve <work-id> --stage GATE [--note TEXT]');
    return approveCommand(positionals[0], { stage: values.stage, note: values.note });
  }
  if (command === 'feedback') {
    const { values, positionals } = parseOptions(rest, {
      stage: { type: 'string' }, 'changes-requested': { type: 'boolean' }, note: { type: 'string' }
    });
    if (positionals.length !== 1) throw new Error('Usage: yallaflow feedback <work-id> --stage GATE --changes-requested [--note TEXT]');
    return feedbackCommand(positionals[0], { stage: values.stage, changesRequested: values['changes-requested'], note: values.note });
  }
  if (command === 'baseline') {
    const [action, ...actionArgs] = rest;
    if (!action) return baselineHelp();
    if (action === 'start') {
      const { values, positionals } = parseOptions(actionArgs, { objective: { type: 'string' }, preserve: { type: 'string', multiple: true }, focus: { type: 'string', multiple: true } });
      if (positionals.length || ((values.preserve || values.focus) && !values.objective)) throw new Error('Usage: yallaflow baseline start [--objective TEXT] [--preserve TEXT]... [--focus TEXT]...');
      return baselineStartCommand(values.objective ? { objective: values.objective, preserve: values.preserve, focus: values.focus } : undefined);
    }
    if (action === 'draft') {
      const { values, positionals } = parseOptions(actionArgs, { file: { type: 'string' } });
      if (positionals.length !== 1) throw new Error('Usage: yallaflow baseline draft <work-id> --file <baseline.json>');
      return baselineDraftCommand(positionals[0], { file: values.file });
    }
    if (action === 'status') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length > 1) throw new Error('Usage: yallaflow baseline status [work-id]');
      return baselineStatusCommand(positionals[0]);
    }
    if (action === 'show') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length > 1) throw new Error('Usage: yallaflow baseline show [work-id]');
      return baselineShowCommand(positionals[0]);
    }
    if (action === 'approve') {
      const { values, positionals } = parseOptions(actionArgs, { note: { type: 'string' } });
      if (positionals.length > 1) throw new Error('Usage: yallaflow baseline approve [work-id] [--note TEXT]');
      return baselineApproveCommand(positionals[0], { note: values.note });
    }
    if (action === 'feedback') {
      const { values, positionals } = parseOptions(actionArgs, { 'changes-requested': { type: 'boolean' }, note: { type: 'string' } });
      if (positionals.length > 1) throw new Error('Usage: yallaflow baseline feedback [work-id] --changes-requested [--note TEXT]');
      return baselineFeedbackCommand(positionals[0], { changesRequested: values['changes-requested'], note: values.note });
    }
    throw new Error(`Unknown baseline action: ${action}. Use start, draft, status, show, approve, or feedback.`);
  }
  if (command === 'context') {
    const [action, ...actionArgs] = rest;
    if (!action) return contextHelp();
    if (action === 'status') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length) throw new Error('Usage: yallaflow context status');
      return contextStatusCommand();
    }
    if (action === 'list') {
      const { values, positionals } = parseOptions(actionArgs, { area: { type: 'string' }, all: { type: 'boolean' }, json: { type: 'boolean' } });
      if (positionals.length) throw new Error('Usage: yallaflow context list [--area AREA] [--all] [--json]');
      return contextListCommand({ area: values.area, all: values.all, json: values.json });
    }
    if (action === 'show' || action === 'history') {
      const { values, positionals } = parseOptions(actionArgs, action === 'show' ? { json: { type: 'boolean' } } : {});
      if (positionals.length !== 1) throw new Error(`Usage: yallaflow context ${action} <CTX-id>${action === 'show' ? ' [--json]' : ''}`);
      return action === 'show' ? contextShowCommand(positionals[0], { json: values.json }) : contextHistoryCommand(positionals[0]);
    }
    // PF-0230: the change of one evidence file since the fact's recorded revision (read-only).
    if (action === 'diff') {
      const { values, positionals } = parseOptions(actionArgs, { offset: { type: 'string' }, limit: { type: 'string' }, reveal: { type: 'boolean' }, json: { type: 'boolean' } });
      if (positionals.length !== 2) throw new Error('Usage: yallaflow context diff <CTX-id> <evidence-path> [--offset N] [--limit N] [--reveal] [--json]');
      return contextDiffCommand(positionals[0], positionals[1], { offset: values.offset, limit: values.limit, reveal: values.reveal, json: values.json });
    }
    if (action === 'related') {
      const { values, positionals } = parseOptions(actionArgs, { json: { type: 'boolean' } });
      return contextRelatedCommand(positionals, { json: values.json });
    }
    if (action === 'affected') {
      const { values, positionals } = parseOptions(actionArgs, { since: { type: 'string' } });
      return contextAffectedCommand({ since: values.since, paths: positionals });
    }
    if (action === 'adopt') {
      const { values, positionals } = parseOptions(actionArgs, { 'dry-run': { type: 'boolean' } });
      if (positionals.length) throw new Error('Usage: yallaflow context adopt [--dry-run]');
      return contextAdoptCommand({ dryRun: values['dry-run'] });
    }
    if (action === 'render') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length) throw new Error('Usage: yallaflow context render');
      return contextRenderCommand();
    }
    if (action === 'reconcile') return reconcileCommand(actionArgs);
    throw new Error(`Unknown context action: ${action}. Use status, list, show, history, affected, adopt, render, or reconcile.`);
  }
  if (command === 'agent') {
    const [action, ...actionArgs] = rest;
    if (!action) return agentHelp();
    if (action === 'status') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length) throw new Error('Usage: yallaflow agent status');
      return agentStatusCommand();
    }
    if (action === 'refresh') {
      const { values, positionals } = parseOptions(actionArgs, { 'preserve-existing': { type: 'boolean' }, 'dry-run': { type: 'boolean' } });
      if (positionals.length) throw new Error('Usage: yallaflow agent refresh [--preserve-existing] [--dry-run]');
      return agentRefreshCommand({ preserveExisting: values['preserve-existing'], dryRun: values['dry-run'] });
    }
    if (action === 'setup') {
      const { values, positionals } = parseOptions(actionArgs, { 'preserve-existing': { type: 'boolean' }, 'dry-run': { type: 'boolean' } });
      if (positionals.length !== 1) throw new Error('Usage: yallaflow agent setup <codex|claude> [--preserve-existing] [--dry-run]');
      return agentSetupCommand(positionals[0], { preserveExisting: values['preserve-existing'], dryRun: values['dry-run'] });
    }
    throw new Error(`Unknown agent action: ${action}. Use status, refresh, or setup.`);
  }
  if (command === 'requirement' || command === 'convergence' || command === 'impact') return deliveryCommand(command, rest);
  if (command === 'limitation') {
    const [action, ...actionArgs] = rest;
    if (!action) return limitationHelp();
    if (action === 'add') {
      const { values, positionals } = parseOptions(actionArgs, {
        type: { type: 'string' }, area: { type: 'string' }, summary: { type: 'string' }, reason: { type: 'string' }
      });
      if (positionals.length > 1) throw new Error('Usage: yallaflow limitation add [work-id] --type TYPE --area AREA --summary TEXT --reason TEXT');
      return limitationCommand('add', positionals[0], { type: values.type, area: values.area, summary: values.summary, reason: values.reason });
    }
    if (action === 'list') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length > 1) throw new Error('Usage: yallaflow limitation list [work-id]');
      return limitationCommand('list', positionals[0]);
    }
    throw new Error(`Unknown limitation action: ${action}. Use add or list.`);
  }
  if (command === 'health') {
    const { values, positionals } = parseOptions(rest, { json: { type: 'boolean' } });
    if (positionals.length) throw new Error(`Usage: ${HEALTH_USAGE}`);
    return healthCommand({ json: values.json });
  }
  if (command === 'branches') {
    if (rest[0] === 'configure') {
      const { values, positionals } = parseOptions(rest.slice(1), { flow: { type: 'string' }, hotfix: { type: 'string' }, remote: { type: 'string' }, clear: { type: 'boolean' } });
      if (positionals.length || (values.clear && (values.flow || values.hotfix || values.remote))) throw new Error(`Usage: ${BRANCHES_USAGE}`);
      return branchesConfigureCommand({ flow: values.flow, hotfix: values.hotfix, remote: values.remote, clear: values.clear });
    }
    const { values, positionals } = parseOptions(rest, { json: { type: 'boolean' } });
    if (positionals.length) throw new Error(`Usage: ${BRANCHES_USAGE}`);
    return branchesCommand({ json: values.json });
  }
  if (command === 'refresh') {
    const [action, ...actionArgs] = rest;
    if (!action) return console.log(`Usage:\n  ${REFRESH_USAGE}\n\nCheck for updates, preview and refresh the YallaFlow integration files (.yallaflow/AGENT.md and the AGENTS.md / CLAUDE.md bootstrap blocks). Only text YallaFlow can prove it wrote is changed; edited text needs --resolve; a backup is kept and \`refresh restore\` undoes it.\n`);
    if (['check', 'preview', 'apply'].includes(action)) {
      const { values, positionals } = parseOptions(actionArgs, { 'add-missing': { type: 'boolean' }, resolve: { type: 'string', multiple: true } });
      if (positionals.length) throw new Error(`Usage: ${NAMESPACE_ACTIONS.refresh[action]}`);
      const run = { check: refreshCheckCommand, preview: refreshPreviewCommand, apply: refreshApplyCommand }[action];
      return run({ addMissing: values['add-missing'], resolve: values.resolve ?? [] });
    }
    if (action === 'restore') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length > 1) throw new Error('Usage: yallaflow refresh restore [backup-id]');
      return refreshRestoreCommand(positionals[0]);
    }
    if (action === 'backups') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length) throw new Error('Usage: yallaflow refresh backups');
      return refreshBackupsCommand();
    }
    throw new Error(`Unknown refresh action: ${action}. Use check, preview, apply, restore, or backups.`);
  }
  if (command === 'upgrade') {
    const [action, ...actionArgs] = rest;
    if (!action) return upgradeHelp();
    const { positionals } = parseOptions(actionArgs, {});
    if (positionals.length) throw new Error(`Usage: yallaflow upgrade ${action}`);
    if (action === 'status') return upgradeStatusCommand();
    if (action === 'plan') return upgradePlanCommand();
    throw new Error(`Unknown upgrade action: ${action}. Use status or plan.`);
  }
  if (command === 'brief') {
    if (rest.length) throw new Error('Usage: yallaflow brief');
    return briefCommand();
  }
  if (command === 'inspect') {
    if (rest.length) throw new Error('Usage: yallaflow inspect');
    return inspectCommand();
  }
  if (command === 'shared') {
    const [action, ...actionArgs] = rest;
    if (!action) return sharedHelp();
    if (action === 'enable') {
      const { values, positionals } = parseOptions(actionArgs, { 'integration-branch': { type: 'string' }, 'dry-run': { type: 'boolean' } });
      if (positionals.length) throw new Error(`Usage: ${NAMESPACE_ACTIONS.shared.enable}`);
      return sharedEnableCommand({ integrationBranch: values['integration-branch'], dryRun: values['dry-run'] });
    }
    if (action === 'status') {
      const { values, positionals } = parseOptions(actionArgs, { verbose: { type: 'boolean' } });
      if (positionals.length) throw new Error(`Usage: ${NAMESPACE_ACTIONS.shared.status}`);
      return sharedStatusCommand({ verbose: values.verbose });
    }
    if (action === 'check') {
      if (actionArgs.length) throw new Error(`Usage: ${NAMESPACE_ACTIONS.shared.check}`);
      return sharedCheckCommand();
    }
    if (action === 'integrate') {
      const { values, positionals } = parseOptions(actionArgs, { 'dry-run': { type: 'boolean' }, verbose: { type: 'boolean' } });
      if (positionals.length) throw new Error(`Usage: ${NAMESPACE_ACTIONS.shared.integrate}`);
      return sharedIntegrateCommand({ dryRun: values['dry-run'], verbose: values.verbose });
    }
    throw new Error(`Unknown shared action: ${action}. Use enable, status, check, or integrate.`);
  }
  // PF-0112 (1.5.0): Review & Merge records, written by the console after a verified merge.
  if (command === 'integration') {
    const [action, ...actionArgs] = rest;
    if (action === 'record' || action === 'show') {
      const { values, positionals } = parseOptions(actionArgs, action === 'record' ? { file: { type: 'string' }, 'accept-minimum-version': { type: 'string' } } : {});
      if (positionals.length !== 1) throw new Error(`Usage: ${NAMESPACE_ACTIONS.integration[action]}`);
      return integrationCommand(action, positionals[0], values);
    }
    throw new Error(`Usage: ${NAMESPACE_ACTIONS.integration.record}\n       ${NAMESPACE_ACTIONS.integration.show}`);
  }
  if (command === 'execution') {
    const [group, action, ...actionArgs] = rest;
    if (group === 'checks' && (action === 'set' || action === 'show')) {
      const { values, positionals } = parseOptions(actionArgs, action === 'set' ? { file: { type: 'string' }, 'accept-minimum-version': { type: 'string' } } : {});
      if (positionals.length) throw new Error(`Usage: ${NAMESPACE_ACTIONS.execution[`checks ${action}`]}`);
      return executionChecksCommand(action, values);
    }
    throw new Error(`Usage: ${NAMESPACE_ACTIONS.execution['checks set']}\n       ${NAMESPACE_ACTIONS.execution['checks show']}`);
  }
  if (command === 'purpose') {
    const [action, ...actionArgs] = rest;
    if (!action) return purposeHelp();
    if (action === 'set') {
      const { values, positionals } = parseOptions(actionArgs, { objective: { type: 'string' }, mode: { type: 'string' }, preserve: { type: 'string', multiple: true }, focus: { type: 'string', multiple: true } });
      if (positionals.length > 1) throw new Error(`Usage: ${NAMESPACE_ACTIONS.purpose.set}`);
      return purposeCommand('set', positionals[0], values);
    }
    if (action === 'show') {
      const { positionals } = parseOptions(actionArgs, {});
      if (positionals.length > 1) throw new Error(`Usage: ${NAMESPACE_ACTIONS.purpose.show}`);
      return purposeCommand('show', positionals[0]);
    }
    throw new Error(`Unknown purpose action: ${action}. Use set or show.`);
  }
  if (command === 'finish') {
    const { values, positionals } = parseOptions(rest, { verbose: { type: 'boolean' } });
    if (positionals.length > 1) throw new Error(`Usage: ${USAGE.finish}`);
    return finishCommand(positionals[0], { verbose: values.verbose });
  }
  if (command === 'handoff') {
    if (rest.length > 1) throw new Error('Usage: yallaflow handoff [work-id]');
    return handoffCommand(rest[0]);
  }

  const workMap = { feature: 'feature', bug: 'bug', investigate: 'investigation', change: 'change', refactor: 'refactor', release: 'release', operation: 'operation' };
  if (workMap[command]) {
    const { values, positionals } = parseOptions(rest, {
      scope: { type: 'string' },
      complexity: { type: 'string' }
    });
    const title = positionals.join(' ').trim();
    if (!title) throw new Error(`${command} requires a title`);
    if (values.scope && values.complexity) throw new Error('Use --scope; do not provide both --scope and the legacy --complexity option.');
    const scope = values.scope ?? (values.complexity === 'unknown' ? undefined : values.complexity);
    if (scope && !SCOPES.includes(scope)) throw new Error('--scope must be spike, bounded, or architectural');
    return newWorkCommand(workMap[command], title, scope, command);
  }

  throw new Error(`Unknown command: ${command}`);
}

function reconcileCommand(args) {
  const [action, ...actionArgs] = args;
  const usage = (line) => new Error(`Usage: yallaflow context reconcile ${line}`);
  if (!action) return console.log(`Usage:\n  ${RECONCILE_USAGE}\n`);
  if (action === 'start') {
    if (actionArgs.length) throw usage('start');
    return reconcileStartCommand();
  }
  if (['status', 'preview', 'apply'].includes(action)) {
    const { positionals } = parseOptions(actionArgs, {});
    if (positionals.length > 1) throw usage(`${action} [work-id]`);
    return { status: reconcileStatusCommand, preview: reconcilePreviewCommand, apply: reconcileApplyCommand }[action](positionals[0]);
  }
  if (action === 'show') {
    const { values, positionals } = parseOptions(actionArgs, { candidate: { type: 'string' } });
    if (positionals.length > 1) throw usage('show [work-id] [--candidate RC-####]');
    return reconcileShowCommand(positionals[0], { candidate: values.candidate });
  }
  if (action === 'plan') {
    const { values, positionals } = parseOptions(actionArgs, { file: { type: 'string' } });
    if (positionals.length > 1 || !values.file) throw usage('plan [work-id] --file <decisions.json>');
    return reconcilePlanCommand(positionals[0], { file: values.file });
  }
  if (action === 'approve') {
    const { values, positionals } = parseOptions(actionArgs, { note: { type: 'string' } });
    if (positionals.length > 1) throw usage('approve [work-id] [--note TEXT]');
    return reconcileApproveCommand(positionals[0], { note: values.note });
  }
  if (action === 'feedback') {
    const { values, positionals } = parseOptions(actionArgs, { 'changes-requested': { type: 'boolean' }, note: { type: 'string' } });
    if (positionals.length > 1) throw usage('feedback [work-id] --changes-requested [--note TEXT]');
    return reconcileFeedbackCommand(positionals[0], { changesRequested: values['changes-requested'], note: values.note });
  }
  throw new Error(`Unknown context reconcile action: ${action}. Use start, status, show, plan, preview, approve, feedback, or apply.`);
}

// A reader that closes early (`yallaflow … | head`, `| grep -q`) is not an error: further
// output is discarded, and the command still runs to completion and exits with its own
// exit code (never cut short between state writes). Anything else still throws.
process.stdout.on('error', (error) => {
  if (error.code !== 'EPIPE') throw error;
  process.stdout.write = () => true;
});

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
