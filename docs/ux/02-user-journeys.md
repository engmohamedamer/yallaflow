# YallaFlow Console — User Journeys (Phase 1)

Status: analysis only. Work item: PF-0188. Version: 1.5.5 (`5b9190c`).

**How these journeys were built.** Each one is traced through the code, not observed in a browser.
- Click counts start from the moment the user decides to act. They exclude typing and waiting for the agent.
- **[V]** marks a step or finding verified in code.
- **[H]** marks something that needs a runtime check.
- Finding IDs such as `P0-1` refer to [04 — Prioritized roadmap](04-prioritized-roadmap.md).

## Summary

| Journey | Clicks today (approx.) | Main friction | Severity |
|---|---|---|---|
| A. Beginner creates a new project | 8–10 | No default folder; agent setup offered three times on the landing page; "Greenfield" jargon | P1 |
| B. Import an existing repository | 12–15 + agent time | Inconsistent landing page; card's next action disagrees with the server's order; a dead end when agents cannot be enabled | P1 |
| C. Connect an agent and start working | 5–6 (+3 if agents are off) | "Session" means two things; enabling fails silently; focus lands on the wrong control | P1 |
| D. Resume an interrupted task | 2–4 | Two unexplained recovery paths; Resume only for Codex; queue controls live on "Worktrees" | P1 |
| E. Switch agents, keeping context | 3+ and a terminal command | No handoff text on a voluntary switch; no control for Codex → Claude; the plan is lost on reload | P1 |
| F. Start services and run tests | 3 after the tab (no agent) | One failed poll wipes the Run page; "trust" vs "approve"; tests run only through the agent | **P0** (Run) / P1 |
| G. Identify project blockers | 1–2 | Blockers spread over 5 surfaces; agent readiness hidden after approval; permissions and decisions mixed | P1 |
| H. Branches and a merge conflict | 4–6 | Merge-state load errors look like "not merged"; conflict shows file names only; send-back is buried | **P0** / P1 |
| I. Return after several days | 0–2 | Digest only on Flow, only for one project, lost on a port change, misses new needs | P1 |

---

## A. Beginner creates a new project

**Path today [V]:**
1. The console has no project, so it redirects to **All projects** (`app.js:5123`). Three intent cards appear: Create, Manage, Monitor (`4456-4465`).
2. **Start a new project** goes to `#/new` (`4467`).
3. **Step 1, Idea.** The location is empty on a first run (`parentGuess()` → `''`, `3632-3635`). The user must click **Choose folder**, browse, and press "Create the project here", which only *chooses* the folder (`4156`). Then **Next**.
4. **Step 2, Stack.** **Next**; the default is "plan it with your agent".
5. **Step 3, Environment and agent.** **Review**. If Codex is not ready, this step is blocked (`3922`). The agent setup card appears inline, or the user can use Advanced → continue without an agent.
6. **Step 4, Review.** **Create the project**, then progress, then **Open the project and start**. The user lands on Overview (`5435`).
7. **Overview** shows three blocks, each offering agent setup: readiness card → Start here → setup checklist (`442`, `2428`, `2443`).

**Friction:**
- The first click inside the wizard is a failure ("Choose the folder…"). That is a poor first impression for a beginner. **[V]**
- The button label "Create the project here" promises creation too early. **[V]**
- Focus drops to the page body after every step change. Validation is not tied to the field. **[V]**
- At the end, the user sees three competing "set up your agent" prompts. One of them judges readiness by the console-wide switch, not by the project's own agent (`2428`). **[V]**
- "A new (Greenfield) project" uses internal vocabulary (`2420`). **[V]**

**Improvements:**
1. Default the location to `~/Projects` (or the last folder used). Show it as an editable chip, so Next works at once.
2. Rename the picker button to "Use this folder".
3. On the greenfield Overview, show one "next step" block driven by readiness. Fold the setup checklist under it.
4. Move focus to the step heading after each change. Mark invalid fields with `aria-invalid` and focus the first one.

## B. Developer imports an existing repository

**Path today [V]:**
1. **Manage → Choose the project folder**. The picker opens. Select a folder, then **Set up YallaFlow here**.
   - There is no busy state before the preview appears (`4250`).
   - A preview error is shown on the list view, not in the preview (`4252`).
2. **Preview.** It shows the files that will change and the detected stack. The user can opt into `git init` and type an optional first request. Tick **I reviewed these changes**, then **Set up YallaFlow**. The console lands on **Flow** (`4276`).
3. **Flow** shows the readiness card, "N steps left":
   - choose the agent (1 click);
   - **Start with the agent** opens the chat with a prepared request. The user presses **Send**.
4. Wait. Progress lines show what the agent is doing (`465-477`). Then **Review the draft** (`447`).
5. **Decide.** Write a mandatory note, tick, tick again if there are gaps, then **Approve** (`701-725`). This is the trust boundary, and it is correct.
6. **Start here** suggests first tasks. A click only fills **Create work**, and the user presses Create.

**Friction:**
- The same act of adding a project lands on Flow, Overview or Settings depending on the path. **[V]**
- On All projects, the card's next action says "Start project understanding" but opens Flow. It also ranks understanding before choosing an agent, while the server ranks the agent first. **[V]**
- If agents are off and cannot be enabled in this console, the agent step reads "Agents are off in this console" with no action (`458`). Only a restart with `--agents` or the CLI helps. **[V]**
- Copy says the agent starts understanding "for you" (`312`). In fact the user must click and Send. **[V]**
- Five different names for "project understanding" (see 01 §4). **[V]**

**Improvements:**
1. Every "project added" path should land on the same page: the Workspace with its readiness card. Adopt the readiness step order everywhere, cards included.
2. When agents cannot be enabled, offer **Copy the request for your agent** (the code already has this fallback for `ready=false`) and the exact restart command.
3. Use one term, "Project understanding", with a one-line explanation the first time it appears.
4. Quick-note chips for the baseline decision. They pre-fill the note; they never replace it.

## C. Developer connects an AI agent and starts working

**Codex path [V]** (`app.js` 4321–4360, 1621–1700):
1. On the item page, **Continue with the agent here**. The floating chat opens with the whole-job draft (`1425`).
2. *If agents are off:* **Enable agents for this session** → dialog → **Enable**. 2 clicks.
3. *If no agent is chosen:* pick from the chooser card. 1 click.
4. Choose a permission mode, then **Start Codex session**. Press **Send**, because the draft is only pre-filled when the transcript has no earlier user message (`1685`).

**Claude Code (experimental) [V]:**
- An extra opt-in tick in the enable dialog.
- **Connect Claude Code** opens a terminal (`1564`).
- The user accepts a prompt there. Then either "connected" or **Terminal mode**: copy and paste each message, with per-message states (`1471-1476`).

**Friction:**
- "Session" means both a console run and an agent session. **[V]**
- The enable dialog says the choice ends with the console. The docs say the per-project choice is saved. **[V]**
- The agent-off panel names only Codex. **[V]**
- Enabling closes the dialog before the request. A failure is a 4.2-second toast. **[V]**
- When the chat opens, focus lands on **Enlarge**, not the message box (`1511`). **[V]**
- On an item page, the project-wide transcript can show other items' messages (`1085`, `1653`). **[V]**
- Claude Code has no Stop in the chat. **[V]**

**Improvements:**
1. Rename the console-run switch to "Allow agents in this console". Keep "session" for agent sessions only.
2. Keep the dialog open with a busy state until the server answers, and show errors inline.
3. Focus the message box on open.
4. Filter, or at least group, the transcript by work item on item pages.
5. Name every available provider in the off panel.

## D. Developer resumes an interrupted task

**Single item [V]:**
- With no live session, `stopCard` shows "Codex stopped unexpectedly…" with **Continue with Codex/Claude Code** and **Copy the continue message** (`1543-1555`). These start a **new** session seeded with a `yallaflow handoff` message.
- The same panel also lists **Earlier sessions**, which resume the **old** session by ID (`1647`). These rows show no provider and no stop reason.
- Neither option says when to prefer it.

**Queue task after a console restart [V]:**
- The task becomes *interrupted* ("the console stopped while it worked", `4507`). The whole queue waits (`src/execution/model.js:148`).
- **Resume** is offered only for Codex. Claude tasks get Retry and Skip (`4549`).
- The project card shows "paused — can resume" with no button. The user follows "Queues, merges and session controls →" to **Worktrees** (`4611`, `4630`).

**Interrupted merge [V]:** **Continue merge** and **Abandon (change nothing)** on the lane card (`1007`). This is clear.

**Friction:**
- Two recovery mechanisms, unexplained. **[V]**
- Controls live on a page named after Git checkouts. **[V]**
- The Arabic «كمّل» covers five different operations. **[V]**

**Improvements:**
1. One **Resume** card per interrupted item. Its primary action is "Continue from the recorded state (recommended)", which is the handoff. "Reopen the previous conversation" is secondary, with provider and age shown.
2. Show interrupted tasks in the Workspace agent strip with their own Resume button.
3. Give each operation its own verb in both languages (see doc 05 §Glossary).

## E. Developer switches agents while preserving project context

YallaFlow's durable state (work records, handoff) is what preserves context across agents. The console should always seed the new agent with `yallaflow handoff <id>`.

**Claude → Codex [V]:**
- **Use Codex for this item** → "type `/exit` in the Claude Code terminal" (`1501`).
- On disconnect, the draft becomes `suggestions(it).at(-1)`. That is the stage suggestion, **not** the handoff continue text (`1140-1141`).
- Then **Start Codex session** and **Send**.
- The planned switch (`switchWanted`) lives only in memory, so a reload while waiting loses it (`1481`).

**Codex → Claude with an idle Codex session [V]:**
- There is no switch control: `switchHere` renders only for `provider === 'claude'` (`1692`).
- The user must find **End session**, then "Use Claude Code instead", then **Connect Claude Code**, then the terminal step.
- The draft is not re-seeded, because the project transcript already holds user messages (`1685`).

**Friction:**
- The only guided switch with handoff text is the one after an unexpected stop. A voluntary switch loses it. **[V]**
- The two directions behave differently. **[V]**

**Improvements:**
1. A symmetric **Switch agent…** action in the chat header, available whenever the session is idle.
2. It ends or asks to exit the current agent and always seeds `continueText()` (the handoff).
3. Persist the planned switch on the server side, next to the session record.
4. This keeps the one-agent-per-checkout rule and the "never just unlink Claude Code" safety rule (`docs/console.md` §Switching agents).

## F. Developer starts services and runs tests

**Services, first time, no agent [V]:**
- Project → **Run** → **Scan the project** → **Use the selected services** → **▶ Approve and start the app**. That is 3 clicks after the tab.
- With the agent: **Ask the agent to set it up** puts a request in the chat. Open the chat and Send, wait for the proposal, then continue as above.
- Shared or blocked services need their own review: Review and trust → tick → Trust. That is 3 more clicks each.

**Day to day [V]:**
- **▶ Start project** / **■ Stop project**. A failed row shows its log tail, **Start again**, and **Ask the agent to fix it**.

**Tests [V]:**
- The console has **no "run tests" action**. Verification is recorded by the agent through `yallaflow verify`.
- The console shows the runs on the item's **Delivery** tab and in the station chain.
- The chat offers a stage suggestion, "Run the verification for PF-x and explain the result" (`1368`).
- Optional AI QC appears as a tab when recorded.

This keeps the governance rule that **verification is evidence the workflow records** (`AGENT.md` §Verification). Adding a console button that runs tests outside the agent would create a second, unrecorded path. **The recommendation is not to add one.** Make the existing path easier to find instead.

**Friction:**
- **P0:** one failed poll replaces the whole Run tab with an error bar and drops the service list (`2473`, `3452`). **[V]**
- "Approve and start" is offered where the platform cannot start services (`3421`). **[V]**
- A dead button: "Turn them on under Agents" (`2895`). **[V]**
- Approve vs trust. Two confirmation levels. "Shared" used twice. Duplicate Start buttons. **[V]**
- About 6 clicks after a port conflict, because the port change ends trust. That reset is correct for safety, but the steps are not chained. **[V]**
- Focus is lost every time a 3-second poll changes the page. **[V]**

**Improvements:**
1. Keep the last good runtime data when a poll fails. Show a small "Couldn't refresh · retrying" line instead of replacing the page.
2. After a port change, take the user straight into the review with the new command highlighted, then offer "Trust and start".
3. One verb (see doc 05).
4. On the item page, when the stage is Verify and the agent is idle, the next-step card offers "Ask the agent to verify". It fills the chat; it does not run anything.

## G. Developer identifies project blockers

**Where blockers appear today [V]:**
1. **Bell:** items in state `you` or `fail`, plus agent permission requests (`needs()` `2165`).
2. **Board:** cards in states `you` and `fail`, and the bottleneck badge.
3. **Item next-step card and "why" line:** Core's blocker in plain words (`blockerText`).
4. **Readiness card:** steps that block new work.
5. **Overview tab badge:** project-memory facts that need care.
6. **Integrity panel:** records YallaFlow cannot validate.
7. **Run tab badge:** failed services.

**Friction:**
- Seven surfaces, with no single "what is blocking this project" view. **[V]**
- The bell mixes YallaFlow decisions (gates, questions) with agent tool permissions. The code itself notes they are different things (`1654`). **[V]**
- After understanding is approved, a missing or off agent no longer counts toward readiness (`readiness.js:88-91`). The Workspace card disappears, so the first sign of the problem is a failed action. **[V]**
- Untranslated Core blocker strings appear in English inside the Arabic UI (`blockerText` fall-through). **[V]**

**Improvements:**
1. Make the bell a **"Needs you"** panel with three labelled groups: *Your decisions* (gates, questions, baseline), *Agent requests* (tool permissions), *Problems* (failed verification, failed services, unreadable records).
2. Keep the readiness card visible in a compact form ("Ready · agent not available on this machine") when an *optional or later-needed* step is not done.
3. Add a translation fallback that shows the English blocker in an LTR-isolated block with an Arabic lead line, rather than raw English mid-sentence.

## H. Developer manages branches and hits a merge conflict

**Branches [V]:**
- The console does not switch, create or delete branches. This is by design: the developer stays in control of source control.
- It shows:
  - the current branch and Team or Solo in the header (`teamIndicator()` `285`);
  - an amber warning when working Solo off the integration branch (`branchBanner()` `2395`);
  - all worktrees with their changed files and overlap warnings (Worktrees).

**Parallel lanes and conflict [V]:**
- Select items on List → **Parallel (n)** → sheet (checklist, blockers, optional Shared Project Mode, max lanes, confirm) → Start. The console lands on **Worktrees**.
- When a lane is done: **Review & merge** → readiness checklist → the conflict box lists file **paths only** → "YallaFlow never resolves a conflict itself" → **Send back to its agent** (behind a browser `confirm()`) or "Merge by hand" Git commands (`1016-1053`, `5646`).

**Friction:**
- **P0:** a failed merge-state load shows as "Not merged · Review & merge" (`981`). **[V]**
- Send back is reachable only inside the review dialog. **[V]**
- After send-back, nothing on the lane card says it was sent back. **[H]**
- The heading "DONE ✓ · changes NOT MERGED yet" is fixed text (`1034`). **[V]**
- Enabling Shared Project Mode ends with "Commit .yallaflow/ then start the lanes", but the sheet reopens reset. **[V]**
- The Parallel button disappears with more than 4 items, with no explanation. **[V]**

**Improvements:**
1. Show "Couldn't read merge state · Retry" instead of a false state.
2. Add **Send back** to the blocked lane card.
3. For each conflicting file, show which lane or branch changed it and a short diff stat (lines added and removed). The data comes from Git, read-only.
4. Make the heading show the real task state.
5. After enabling Shared Mode, keep the sheet's values and show a persistent "Waiting for your commit" step that re-checks on refresh.
6. Disable Parallel with a visible reason instead of hiding it.

## I. Developer returns after several days

**Path today [V]:**
- An empty hash routes to `map` (`213`). The returning user lands on the **Flow board of the last project**.
- If something changed, the **"Since you were last here"** digest shows up to 6 items, each with its latest event.

**Friction:**
- No digest on List, on All projects, or across projects. **[V]**
- No digest at all after a restart on a different port, because the timestamp is in per-origin `localStorage`. **[V]**
- Missing from the digest: new work items, new questions or gates, agent stops, understanding or readiness changes. **[V]**
- "Since you were last here" really means "since you last pressed *Got it*". **[V]**
- Readiness can be silently degraded (see G). **[V]**

**Improvements:**
1. Store the "last seen" time in the console's `preferences.json` on the server, per project. It is already user-level and private (0600).
2. Show the digest on both Workspace views and as a "Since <date>" section on All projects.
3. Include every event a person must act on.
4. Mark items as seen when their page is opened, not only on *Got it*.
