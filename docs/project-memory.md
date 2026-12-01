# Project Memory and Living Context

> **Work records preserve history. Project memory preserves current understanding.**

Project knowledge goes stale as a repository evolves. YallaFlow therefore keeps project memory as an evidence-backed ledger that evolves through normal work, instead of append-only notes that end up holding two competing truths.

## Kinds of memory

| Memory | Question | Where | Changes by |
|---|---|---|---|
| **Work history** | What happened during PF-####? | `work/PF-####/` | the work itself; an **immutable** record, never rewritten afterwards |
| **Project memory** | What is currently believed true about the project? | `context/index.yaml` → `PROJECT.md`, `context/*.md` | baseline approval, knowledge promotion, applied reconciliation — **evolving** current truth |
| **Historical knowledge** | What used to be believed, and what replaced it? | superseded facts in `context/index.yaml` | supersession |
| **Reconciliation history** | How did old (v0.3.5) knowledge become current memory? | `work/PF-####/reconciliation.yaml`, `legacy-context.md` | `yallaflow context reconcile` — interprets old knowledge without rewriting work history |
| **Discovery limitations** | What could this investigation not inspect? | `work/PF-####/discovery.yaml`, baseline drafts | `yallaflow limitation add` — never promoted |
| **Delivery intent and evidence** (v0.3.8) | What was this work asked to deliver, and does the implementation match it? | `work/PF-####/requirements.yaml`, `convergence.yaml`, `impact.yaml` | `yallaflow requirement record`, `convergence record`, `impact assess` — work-delivery state, **never** project facts |

Requirement identity, convergence findings, and impact assessments describe one work item's delivery. They are never promoted into `context/index.yaml`. If delivering the work established a stable truth about the project — a business rule, an integration constraint — the Agent proposes it through the ordinary knowledge flow (`yallaflow knowledge propose`), where it is reviewed like any other candidate. Intent, delivery evidence, and current project truth are three distinct concepts.

## The canonical ledger

`.yallaflow/context/index.yaml` is the single structured source of truth for durable project knowledge. It is created by the first approved baseline, promoted knowledge candidate, or applied reconciliation; reads never create it. Each fact:

```json
{
  "id": "CTX-0048",
  "area": "database",
  "state": "current",
  "confidence": "confirmed",
  "summary": "Read replica is active for reporting.",
  "provenance": "repository",
  "origin": { "workId": "PF-0010", "candidateId": "K-001" },
  "evidence": [
    { "type": "repository", "path": "common/config/db.php", "contentHash": "sha256:…", "gitCommit": "abc123…" }
  ],
  "verifiedAt": "2026-09-23T10:00:00.000Z",
  "verifiedAtCommit": "abc123…",
  "supersedes": ["CTX-0017"],
  "supersededBy": null,
  "history": [{ "action": "introduced", "at": "…", "workId": "PF-0010", "candidateId": "K-001", "supersedes": "CTX-0017" }]
}
```

- **State** — `current`, `superseded` (replaced; kept as history), or `disputed` (conflicting evidence; not settled truth).
- **Confidence** — `confirmed`, `inferred`, or `unresolved`. Separate from state.
- **Provenance** — `repository`, `runtime`, or `user-confirmed`.
- **Areas** — `project`, `tech-stack`, `architecture`, `database`, `integration`, `environment`, `convention`, `business-rule`. Decisions remain ADRs under `decisions/`.

### Multi-origin facts (v0.3.7)

One current fact may have been established by several historical work items. This needs **context schema v2**, where every fact records its provenance in exactly one field, `origins` (the introducing origin first), instead of v1's single `origin`. The two are never mixed. v0.3.7 reads v1 ledgers as-is, keeps a ledger at v1 while its content fits, and moves it to v2 only when a mutation needs it; `context reconcile apply` is the usual path ([storage contract](upgrading-to-v0.3.7.md#context-ledger-storage-contract-schema-v1--v2)).

```json
"origins": [
  { "workId": "PF-0001", "baselineFactId": "BF-013", "adopted": true, "reconciliation": { "workId": "PF-0006", "candidate": "RC-0013" } },
  { "workId": "PF-0002", "candidateId": "K-002",     "adopted": true, "reconciliation": { "workId": "PF-0006", "candidate": "RC-0053" } }
]
```

Adding an origin to an existing fact is provenance only: its evidence, verification point, state, and freshness do not change. A `merged` history event (candidates collapsed into this fact) or a `reconfirmed` one (one more historical observation of it) records which relationship was chosen. An origin appears at most once per fact and on at most one fact. `yallaflow context show` lists every origin.

### Evidence references

Evidence is given as ordinary `--evidence` strings (or baseline `evidence` entries):

```text
config/db.php                 existing repository path — location, sha256 content hash, and Git commit are recorded; never contents
config/db.php#components      …with a symbol
config/db.php:40-80           …with a line range
runtime:pg_stat_activity showed report queries on the replica
verification:V-002            a recorded verification run of this work item
user:DBA confirmed the nightly backup window
```

Anything else is stored as a free-text reference with no verification point. Prior chat or model memory is never evidence.

## Knowledge evolution

Knowledge enters and evolves only through work items, so every change keeps a work item as its origin. The agent declares the relationship; YallaFlow validates that the fact exists and the transition is legal — it never decides semantic truth or equivalence.

```bash
yallaflow knowledge propose PF-0010 --kind database --source implementation-runtime \
  --summary "Read replica is active for reporting." --evidence common/config/db.php --supersedes CTX-0017
yallaflow knowledge promote PF-0010 --candidate K-001
```

| Relation | Allowed from | Effect |
|---|---|---|
| *(none)* | — | a new `current` fact |
| `--reconfirms CTX-####` | current, disputed | same fact and summary; evidence and verification point replaced (prior evidence kept in history); resolves a dispute |
| `--supersedes CTX-####` | current, disputed | a new `current` fact; the old one becomes `superseded` with two-way lineage and leaves the Markdown |
| `--disputes CTX-####` | current | the fact becomes `disputed`, conflicting evidence retained; shown as unsettled until reconfirmed or superseded |
| `--retires CTX-####` | current, disputed | the fact becomes `retired`: no longer true and nothing replaces it. The summary is the reason. It keeps its history and leaves active knowledge (1.6.0) |

A retired fact records `retired: { reason, at, workId, candidateId }` and a `retired` history event. It is excluded from counts, needs care, `brief`, `context status` totals, handoff and resume lines, the overview and the Markdown projection. `context list --all`, `context show` and `context history` still show it, with freshness HISTORICAL. Nothing can reconfirm, supersede or dispute it. The ledger is written as schema v3 only once a fact is retired; older YallaFlow versions then refuse it instead of misreading it, and projects that never retire anything are unaffected.

Evolution needs at least one resolvable evidence reference (an existing path, `runtime:`, `verification:`, or `user:`). A fact can never gain two current successors. Historical work records are never edited when later work learns something new.

### Knowledge review sessions (1.6.0)

When evidence behind facts has changed, review them in a knowledge review session instead of opening a work item per fact. A session is a lightweight `knowledge-review` work item (bounded scope, INTAKE → REVIEW → VERIFICATION → DONE). It never authorizes code edits, never takes the checkout's active work item, and serves one fact or many.

```bash
yallaflow knowledge session start --title "Billing facts" --fact CTX-0012 --fact CTX-0015
#   Created PF-0240: knowledge review session (REVIEW).   (or: Using review session PF-0240)
yallaflow context diff CTX-0012 src/billing.js --json      # read the change; note revision.currentHash
yallaflow knowledge review-evidence PF-0240 CTX-0012 src/billing.js --revision sha256:… --full
yallaflow knowledge confirm PF-0240 CTX-0012 --note "still half-up for invoices"
yallaflow knowledge correct PF-0240 CTX-0015 --summary "Invoices round half-even." --evidence src/billing.js
yallaflow knowledge dispute PF-0240 CTX-0016 --reason "Docs and code disagree." --evidence src/billing.js
yallaflow knowledge session finish PF-0240
```

The confirmation guard lives in the Core, so the console and the CLI follow the same rule:

- Every changed evidence file needs an acknowledgement bound to the file's current content hash (`--revision`). If the file changes again after it was viewed, the acknowledgement no longer counts and a new one for the old revision is refused.
- `--full` records that every page of the change was viewed; `--attest` records that it was reviewed another way. Without either, the acknowledgement is partial and does not count.
- Missing evidence cannot be confirmed: correct or retire the fact. Disputed and superseded facts cannot be confirmed.
- `confirm` reconfirms through the normal knowledge path: repository evidence is re-cited with fresh hashes, the old evidence stays in history, and a `user:` line records which files were reviewed in which session. Staleness clears only through that recorded reconfirmation.
- `correct` supersedes, `dispute` disputes and `retire <session> <CTX> --reason TEXT` retires, as in the table above.

`work/<id>/review.yaml` (CLI-owned) keeps the facts, acknowledgements (path, revision, base, method, provenance) and actions. It stores hashes and paths, never file content. `session finish` refuses an empty session, records a `context status` memory check as the verification run and moves the session to DONE. In a Shared Project on a feature branch, every change is staged as the session's memory delta.

### Structured knowledge (1.6.0)

Business flows, modules and the product overview are ordinary project facts with a structured `body`. Freshness, history, supersede, dispute, retire and Shared Project staging work as for any fact: a flow's step evidence is the fact's evidence, so it may become stale when a file it cites changes.

Agents draft; people approve. An agent records a draft with `yallaflow knowledge draft <session> --file <body.json>` in an intelligence session (`knowledge session start --purpose intelligence`). The draft is a pending candidate and stays out of project memory until a person runs `knowledge approve-draft` (the console's Approve). `--supersedes CTX-####` drafts an update of an approved flow or module. Every path a draft cites must exist in the project.

| `kind` | Area | Fields |
|---|---|---|
| `business-flow` | `business-flow` | `name`, `purpose`, `actors[]` (required), `preconditions[]`, `entryPoints[{label, ref}]`, `steps[{id: "S1", actor, action, evidence[], basis, next[], decision{question, branches[{label, to}]}}]` (required), `alternatives[]`, `failures[]` (`{from, condition, outcome, evidence[]}`), `rules[{text, factId?}]`, `modules[]`, `apis[]`, `entities[]` |
| `module` | `module` | `name`, `responsibility`, `paths[]` (required), `capabilities[]`, `entryPoints[]`, `apis[]`, `entities[]`, `dependsOn[{module, reason, evidence[]}]`, `flows[]`, `constraints[]`, `questions[]` |
| `product` | `project` | `purpose` (required), `name`, `users[{name, description}]`, `capabilities[]`, `applications[{name, description, path, technology}]`, `constraints[]`, `risks[]`, `questions[]` |

A step's `basis` is `code` (the default; needs evidence), `documented` (needs evidence), `inferred` or `question`. A flow with an inferred or open step is recorded with confidence `inferred`. Unknown fields, unknown step references, text over 1,000 characters and more than 60 steps are refused. Secret values are redacted before anything is written.

Agents read approved flows and modules as context: `brief` lists them, `context related <path>` names the ones a change touches, and `context show <CTX-id>` prints one in full.

### Agent-assisted review (1.6.0)

`yallaflow knowledge review-plan [--stale] [--fact …] [--area …] [--path …]` groups the facts to review by the changed evidence files they share, so each file is read once, with changed-line counts and an input estimate. An agent then records one proposal per fact: `knowledge propose-review <session> <CTX-id> --verdict valid|correct|dispute|retire --reasoning TEXT [--summary TEXT] [--evidence REF]`. A proposal changes nothing. It is bound to the SHA-256 of every evidence file at the time it was made and to the fact as the agent saw it.

A person applies proposals with `knowledge apply-proposal <session> <P-###>…` (one or a batch) or declines them with `knowledge decline-proposal`. A proposal whose fact or evidence changed since the agent read it is refused and needs a new review; the others in the batch still apply. An applied *valid* proposal counts as the review of the changed files: the developer does not reread the diff, and the reconfirmation names the proposal (`approved agent review P-001 of changes in …`). A session with proposals or drafts awaiting a decision cannot be finished.

### Narrow evidence fingerprints (1.6.0)

Evidence recorded or reconfirmed as `path#Symbol` or `path:12-40` also stores a fingerprint of just that symbol or those lines. An edit elsewhere in the file keeps the evidence fresh; an edit inside it makes the fact may-be-stale; a range whose lines only moved is found again by content; a symbol that can no longer be found is stale evidence. Symbols are found in JavaScript/TypeScript, Python, PHP and Go (functions, classes, methods, constants, Go funcs and types, and `Outer.inner`). Evidence without a fingerprint keeps the file-level rule, and existing evidence is never upgraded silently. Fingerprints are kept only once project memory is schema v3 for another reason (a retired fact or structured knowledge); below v3 they are dropped, so a symbol citation alone never makes older YallaFlow versions refuse the ledger. A symbol defined more than once (two classes with the same method name, say) records no fingerprint; name it as `Class.method`. Commented-out definitions never match.

### Compatibility of 1.6.0 records

The ledger is written as schema v3 only when it holds a retired fact or a structured fact (a fingerprint alone never moves it to v3); YallaFlow before 1.6.0 refuses v3 with "written by a newer YallaFlow". Work knowledge ledgers with drafts or retirements are knowledge schema v3. In a Shared Project, YallaFlow 1.5.x would skip such a staged change when it integrates shared memory, so the first one raises `yallaflow.minimumVersion` to 1.6.0 after you confirm it with `--accept-minimum-version 1.6.0`; older versions then refuse to change the project instead of losing the change.

## Freshness

Freshness is mechanical and read-only. For each fact's repository evidence, YallaFlow compares the recorded content hash with the file now (directories use `git diff` against the recorded commit):

| Status | Meaning |
|---|---|
| `FRESH` | evidence unchanged since verification |
| `MAY_BE_STALE` | evidence changed since verification — **revalidate before relying on it; it does not mean false** |
| `STALE_EVIDENCE` | evidence file no longer exists |
| `UNKNOWN` | no repository verification point (runtime/user evidence, adopted or reconciled legacy facts) |

Nothing is rewritten, invalidated, or superseded automatically. Revalidation is agent work: targeted rediscovery, then reconfirm, supersede, or dispute.

```bash
yallaflow context status                    # per-area counts and the facts to revalidate
yallaflow context affected --since main     # facts citing paths changed since a ref (path mapping only)
yallaflow context affected config/db.php    # …or for explicit paths
yallaflow context list --area database      # current facts; --all includes superseded
yallaflow context show CTX-0017
yallaflow context history CTX-0017          # lineage and events
```

`doctor` reports stale and disputed facts as warnings, and `handoff`/`resume` show the stale or disputed facts relevant to the work.

**Without Git.** File evidence is still compared by SHA-256 content hash, so a changed file becomes `MAY_BE_STALE` and a missing one `STALE_EVIDENCE`. Directory evidence has no content hash; without a Git commit to compare against it is `UNKNOWN`, which is not stale. `context status` says so only in a workspace without a Git commit. Prefer file evidence for facts that should stay checkable.

**NEEDS CARE** (in `yallaflow brief`, v0.3.9) lists exactly the non-superseded facts that are unresolved, disputed, `MAY_BE_STALE`, or `STALE_EVIDENCE`. These are facts whose recorded state or freshness is mechanically known to need care. It is not a risk register: a confirmed, fresh fact about a security weakness or an architectural constraint is ordinary project knowledge, and interpreting it is the agent's job. The ledger has no risk or importance field.

## Markdown projection

Each context document (`PROJECT.md`, `context/*.md`) holds exactly one managed block rendered deterministically from the ledger: current facts, then disputed facts under an explicit warning. Superseded facts never appear there. Content outside the block — your notes, bootstrap hints, pre-v0.3.6 sections — is preserved, with one exception: once the ledger holds a current fact, PROJECT.md's untouched `yallaflow init` starter prompts ("Describe what the system does…") are retired, so an onboarded project never reads like the template (internal.4; nothing is invented in their place). Freshness is deliberately not rendered, so the Markdown changes only when the ledger does. Recognizable secret values are never rendered or stored ([security](security.md)).

Do not edit inside the block. `doctor` reports drift; `yallaflow context render` regenerates the blocks.

**Crash safety.** The ledger file is written atomically (temp file + rename). Ledger and Markdown are not one transaction: if rendering fails, canonical knowledge is intact, `doctor` reports the drift, `context render` repairs it, and retrying `knowledge promote` or `baseline approve` never duplicates facts, history, or lineage.

## Sources, evidence, generated artifacts, and discovery limitations

| Kind | What it is | Where | How |
|---|---|---|---|
| **Source** | Original user/project input: requirement file, screenshot, PDF, DOCX, spreadsheet | `sources/SRC-####/` — immutable, checksummed, linked to work items | `yallaflow intake`, `yallaflow intake add` |
| **Evidence** | Proof produced during engineering or verification | `work/PF-####/evidence/` (append-only runs), checkpoint `--evidence` references | `yallaflow verify`, `yallaflow checkpoint` |
| **Generated artifact** | An optional output of the work (export, report, build output) | the application repository | not tracked by YallaFlow; becomes a source only if later provided as an input |
| **Discovery limitation** | What an investigation could not inspect | `work/PF-####/discovery.yaml` or baseline `limitations` | `yallaflow limitation add` |

> **Material user-provided artifacts must not exist only in conversation memory.**

- If a screenshot or file materially shapes a request and the agent can reach it, it registers the original: `yallaflow intake add PF-0004 attendance-ui.png`. `handoff` and `resume` then point any later agent to `.yallaflow/sources/SRC-####/<file>`, and `doctor` fails if the preserved original is missing or no longer matches its checksum.
- If the agent cannot access the bytes (an image pasted only into chat), it records `yallaflow limitation add PF-0004 --type uncaptured-artifact --area requirement --summary "<what it showed>" --reason "<why it could not be captured>"` instead of implying it was preserved.
- A source attached to **DONE** work requires `--reason` and is recorded as a *recovered source* (`linkedAt`, `workStatusAtLink: DONE`, reason). The work stays DONE, `work.md` is not rewritten, and `handoff`, `resume`, and `source show` label it as not available during the original execution.
- Not every request needs a file — only material ones.

Discovery limitation types: `not-inspected`, `unavailable`, `out-of-scope`, `runtime-unavailable`, `insufficient-evidence`, `uncaptured-artifact`. "The lockfile was not deeply inspected" or "production schema was not reachable" describe a session, not the project: a candidate restating a limitation of its own work item is refused, a baseline fact may not restate one of its limitations, and `doctor` fails if one reaches the ledger.

## Legacy knowledge reconciliation (v0.3.7)

v0.3.5 appended one Markdown section per promoted fact. After many work items, the same durable truth can appear several times in different words:

```text
A  PF-0001 BF-013  Root Codeception enables api/apps.
B  PF-0002 K-002   Root Codeception includes api/apps and excludes the other checked-in suites.
```

Importing both would give two current facts for one truth. Whether two statements are the same fact, a refinement, a supersession, or a contradiction is an engineering judgement, so legacy knowledge becomes canonical only through reconciliation:

```text
legacy facts → RC candidates → Agent decisions → preview → human review → atomic apply → CTX ledger
```

```bash
yallaflow context reconcile start                  # RC-#### candidates in a read-only work item
yallaflow context reconcile show                   # the Agent inspects them
yallaflow context reconcile plan --file d.json     # explicit relationships
yallaflow context reconcile preview                # resulting current memory, nothing changed
yallaflow context reconcile approve                # a human approves (hash-bound)
yallaflow context reconcile apply                  # one atomic ledger write
```

For the example above, `A: new` plus `B: merge-with A` gives one canonical current fact with both origins preserved. `merge-with` collapses candidates that are the same statement, so its target is always another candidate. `reconfirms` records one more observation of a truth already represented (an existing `CTX-####`, or another candidate's fact) of the same kind. The actions are `new`, `merge-with`, `reconfirms`, `supersedes`, `disputes` (targeting a candidate or an existing `CTX-####`), `skip` (with a reason), and `limitation` (kept as a work-scoped discovery limitation). YallaFlow validates the relationship graph and applies it deterministically. The only thing it compares automatically is exact textual identity (`exactDuplicateOf`), which it reports and never acts on. Ambiguous pairs stay undecided with a question for the human, and the rest applies. Reconciled legacy sections that are byte-for-byte what v0.3.5 generated are archived with the reconciliation work item and removed from the documents. Hand-edited ones are kept and flagged for review. The full walkthrough is in [upgrading-to-v0.3.7.md](upgrading-to-v0.3.7.md#4-reconcile-legacy-project-context).

`yallaflow context adopt` imports directly only when that is provably duplicate-free (one legacy item, no current facts); otherwise it points to reconciliation.

## State ownership

Agents never edit YallaFlow-owned structured or history state directly when a supported command exists. YallaFlow enforces this with guidance (the agent contract) and deterministic `doctor` checks, not with locks: `.yallaflow` stays ordinary, reviewable, Git-tracked files.

| Owner | Files | Changed only by |
|---|---|---|
| **CLI** | `work/<id>/meta.yaml`, `progress.yaml`, `progress.md`, `knowledge.yaml`, `reviews.yaml`, `questions.yaml`, `baseline.yaml`, `discovery.yaml`, `decomposition.yaml`, `reconciliation.yaml`, `legacy-context.md`, `requirements.yaml`, `convergence.yaml`, `impact.yaml`, `evidence/` (verification ledger); `context/index.yaml`; `sources/SRC-####/` (originals + metadata); `state/current.yaml` (in a Shared Project: `local/state/current.yaml` and `local/identity.yaml`, personal and never committed); `work/<id>/memory.yaml` (Shared Project memory base, staged delta, integration record); `work/<id>/purpose.yaml` (discovery purpose and preservation intent); generated `decisions/ADR-*.md` | the matching `yallaflow` command |
| **Projection** | the managed blocks in `PROJECT.md`, `context/*.md`, `AGENT.md`; outside `.yallaflow/`, the bootstrap block in a repository-root `AGENTS.md`/`CLAUDE.md` | `yallaflow context render`, `yallaflow agent refresh`, `yallaflow agent setup` |
| **Shared** | `work/<id>/work.md` | the Agent writes the narrative sections (discovery notes, specification, plan, findings, result); CLI-appended lifecycle records (Routing Decision, Source Added, Request Revised) are history and are never edited |
| **Human** | `config.yaml`; `.yallaflow/.gitignore` (written once by `shared enable`); content outside managed blocks | deliberate human edits |

Deterministic tamper checks include strict schema validation of every ledger (including the delivery ledgers and their references), the reconciliation plan's approval fingerprint, projection drift, source checksums, and (a warning) a Routing Decision in `work.md` that no longer matches `meta.yaml`.

## Agent contract

`.yallaflow/AGENT.md` tells agents how to work with YallaFlow: the project memory sequence (read relevant context, check freshness, rediscover only what changed, relate new knowledge to existing facts), the delivery intent and convergence sequence, legacy reconciliation, state ownership, and `yallaflow brief` as the first command of a fresh session. It carries a versioned managed block (v6 since v0.3.10: automatic orientation, project understanding first, purpose-aware discovery, the Shared Project sequence, the finish protocol; v5 added the Brownfield onboarding sequence, "do not change application code" vs explicit read-only, material documents, NEEDS CARE, content-hash freshness without Git). `doctor` and `status` warn when it predates the installed contract, and `yallaflow agent refresh` updates it deliberately. Provider session files (`AGENTS.md`, `CLAUDE.md`) may carry a thin bootstrap block pointing to it (`yallaflow agent setup`); they never restate it. See [`upgrading-to-v0.3.9.md`](upgrading-to-v0.3.9.md).

## No baseline refresh

A Brownfield baseline is the initial foundation. A second approved baseline is refused; normal work keeps memory current by reconfirming, superseding, or disputing facts.

## Shared project memory (v0.3.10)

In a [Shared Project](shared-projects.md) there is still exactly one canonical ledger and one writer, but writes happen in one place only: the integration branch.

- **Memory base.** Every work item records the memory state it started from (`work/<id>/memory.yaml` `contextBase`): a content fingerprint of the ledger plus per-fact fingerprints, deterministic across clones and independent of Git.
- **Work-local delta.** On a feature branch, `knowledge promote` stages a reviewed context candidate (`staged`) instead of writing the ledger. A relation to an existing fact records that fact's fingerprint as the agent saw it.
- **Integration.** `yallaflow shared integrate`, on the integration branch:
  - applies safe updates atomically and deterministically;
  - records exact duplicates as additional origins;
  - blocks updates whose referenced fact changed, or that compete with another work's update — never guessing.
- **Provenance.** Fact → origin work and candidate → `memory.yaml` (actor, memory base, integration record).
- **Purpose is not memory.** A discovery purpose and preservation intent (`purpose.yaml`) are work intent and never enter the ledger or its projection.

## The Project Brief

A baseline draft may carry a **brief**: a few plain sentences the developer reads before the fact list (what the project is, who uses it, what it does today, its major parts, what is worth knowing).

- **A view, not knowledge.** Every line cites facts of the same draft by id (`BF-001` is the first fact given), or, under *worth knowing*, a discovery limitation (`DL-001`). YallaFlow rejects a line that cites nothing or cites an id that is not in the draft, and a line that states an unresolved fact anywhere but *worth knowing*.
- **Only facts are promoted.** On approval the facts become project memory as before. The brief stays with the baseline and is read through the facts it cites, so it can never disagree with project memory for long: when a cited fact is stale or disputed, its line is marked.
- **Not written in the brief:** technologies (shown from the stack) and coverage (shown from what the discovery declared it read).
- **Optional.** A draft without a brief is valid; the review then shows the fact list.
- **Corrections** go through *Request changes* on the draft, not by editing the text.
- **What YallaFlow checks:** the references and the shape. Whether a sentence says what its facts say is for the reviewer.

`yallaflow baseline start` tells the agent how to write it; `yallaflow baseline show` prints it first.
