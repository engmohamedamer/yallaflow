# YallaFlow Console — Information Architecture (Phase 1 proposal)

Status: **proposal.** Nothing here is implemented. Work item: PF-0188.

This builds on the 1.5.2 navigation (PF-0123 / PF-0132), which already merged Flow and List into one Workspace and grouped Overview, Run and Settings under Project. It does not start again from scratch.

**Rule for this document:** every move below keeps every existing route working. The console already redirects old hashes (`OLD_ROUTE`, `canonicalHash()` `app.js:219-230`), and the proposal extends that table. Every move also keeps every server write route and confirmation unchanged.

## 1. Current structure (1.5.5, verified)

```
Header: [Logo] [Project ▾ + readiness dot] [Team/Solo · branch]
        Workspace · Project · More ▾          [＋ Create work] [Live] [🔔] [EN/ع] [◐]

All projects (#/projects)        — via the project menu or the bell footer only
  ├ Welcome (no projects): Create · Manage · Monitor
  ├ Needs you (every project; agent permissions)
  ├ Project cards (status, next action, ⋯ menu)
  └ Agents and lanes (with --agents)
Workspace
  ├ Flow (#/map)  ┐ toggle, remembered
  ├ List (#/lines)┘ (List only: Select for a queue → Queue / Parallel sheets)
  └ Work item (#/item/<id>) — next step, actions, chain, tabs, history, developer commands
Project
  ├ Overview (#/overview) — understanding, brief, memory, stack, modules, coverage
  ├ Run (#/run) — propose → approve → start; then run control and service rows
  └ Settings (#/settings/…) — Agents · Define services manually (+ Stack) · Team mode · Project
More ▾
  ├ Insights (#/insights)
  └ Worktrees (#/team) — worktrees + "Agents and queues" + Review & Merge + Clean up
Overlays: floating agent chat (project chat / item chat), bell panel, drawer, dialogs
New project wizard (#/new)
```

### Structural problems (from [01](01-current-state-audit.md))

1. **Agent operations have no home.** Live sessions, queues, lanes, Review & Merge, Clean up and Resume are spread over:
   - the floating chat;
   - All projects ("Agents and lanes");
   - the bell;
   - a page titled **Worktrees** that says it does not show agent sessions and then does.
2. **"Needs you" has no destination.** It lives on All projects, which is reachable only through a menu.
3. **Services are split between Run and Settings without a clear rule.** Run proposes, approves, starts and edits. Settings has "Define services manually" but does not list services. Stack sits under services.
4. **Settings mixes per-machine and per-project scope** with similar wording: "On this machine" vs "This machine only".
5. **Landing pages differ by path** (Flow, Overview or Settings after adding a project).

## 2. Design principles for the IA

1. **Answer three questions in a fixed place.**
   - *What needs me?* The Needs-you panel, the same everywhere.
   - *Is this project ready?* The readiness pill in the header.
   - *What is happening?* The Workspace.
2. **Destinations follow the user's goal, not the storage location.** "Run the app" and "configure agents" are goals. "Worktrees" is an implementation detail of Parallel work.
3. **One home per object.**
   - A service is edited where it is listed.
   - An agent run is controlled where it is listed.
   - The chat is for conversation.
4. **Progressive disclosure through state, not a beginner/expert switch.** Advanced surfaces appear when they become relevant, for example Runs when agents are on, Worktrees when there is more than one. Nobody is asked to self-classify. This follows the 1.5.4 decision ("Nobody is asked whether they are a beginner or an expert", `docs/console.md:48`).
5. **Never hide a governing fact.** Disclosure can fold *detail*. It never hides a pending decision, a failure or a trust boundary.

## 3. Proposed structure

```
Header: [Logo] [Project ▾ · readiness pill]                   [＋ Create work] [🔔 Needs you n] [⚙ ▾]
        Workspace · Runs* · Project · More ▾
        (* only when agents are allowed in this console)
        ⚙ menu: Language · Theme · This machine (agents & tools) · All projects

Home — All projects (#/projects)   ← also the logo target when no project is open
  ├ Since <date> (across projects)              [new]
  ├ Needs you (all projects, grouped)            [same data as the bell]
  └ Project cards — next action follows the readiness order
Workspace (#/map | #/lines)
  ├ Readiness card (until ready) / compact readiness line (after)
  ├ Since you were last here (both views)        [moved]
  ├ Flow ⇄ List, filters (one filter set)
  └ Work item (#/item/<id>)
Runs (#/runs)                                    [new destination; replaces the agent half of Worktrees]
  ├ Active sessions (this project), with Stop/End/Switch agent
  ├ Queues — pause, continue, skip, retry, reorder
  ├ Lanes — status, Review & merge, Send back, Clean up
  └ Interrupted — one Resume card per item
Project
  ├ Overview — understanding, brief, memory, stack (moved here from Settings), modules, coverage
  ├ Run — service list (the only place services are listed and edited), run control, find/add services
  └ Settings — For this project: agent choice, approval wait, team mode, project mode (Monitor)
More ▾
  ├ Insights
  └ Worktrees — Git checkouts only (branch, active item, changed files, overlap)
This machine (#/machine, from ⚙)                 [moved out of project Settings]
  └ Agents on this machine (install, sign-in, test), tools, preferences
```

### Moves and their rationale

| Move | From | To | Why | Risk / mitigation |
|---|---|---|---|---|
| **Runs** destination | Worktrees "Agents and queues", All projects "Agents and lanes", parts of the chat | `#/runs` | One home for agent operations. Ends the "Worktrees shows agents" contradiction. | Hidden when agents are not allowed, so a beginner's nav does not grow. `#/team` keeps working for the worktree list. |
| **Stack → Overview** | Settings under "Define services manually" | Overview | Stack is project knowledge (evidence), not a setting. Overview already shows "Stack from repository evidence". | Merge with the existing Overview stack block; no duplicate. |
| **Services listed and edited only in Run** | Run + Settings → Define services manually | Run ("Add a service yourself" moves into Run's Find-more fold) | One home per object. Settings currently cannot even list services. | Keep `#/settings/services` redirecting to `#/run` with the fold open. |
| **This machine** | Project Settings → Agents → On this machine | ⚙ → This machine | Machine state is the same for every project. Today it appears inside each project's settings. | Project Settings keeps "Agent for this project" with a link "Set up on this machine". |
| **Language and theme into ⚙** | Two header icon buttons | ⚙ menu | Frees header space on narrow screens. The labels get translated accessible names. | Keep `?lang=` behaviour and stored prefs unchanged. |
| **Live chip** | Always shown | Shown only when *not* live (offline or reconnecting) | Status should be shown when it carries information. | The offline banner already exists (`banner()`). |
| **Needs-you count on the bell** | Unlabelled 🔔 | 🔔 with a visible label at ≥ 900 px | Discoverable as a destination. | The bell panel links to the full list on Home. |
| **Single landing rule** | Flow / Overview / Settings | Workspace, which shows readiness | Predictable after every "add project" path. | Greenfield: the Workspace readiness card carries the setup checklist summary. |

### Navigation on small screens (< 640 px)

The 1.5.2 proposal planned a bottom tab bar. This audit keeps that idea, with a narrower scope:

- **Bottom bar:** Workspace · Runs (if allowed) · Project · Needs you.
- **Header:** project switcher, readiness pill, ⚙.
- **Create work:** a floating button at the inline-end corner, so it mirrors in RTL. It must not overlap the chat button. The two merge into one speed-dial, or the chat button moves into the bar on phones.
- **Board:** List is the default view on phones. Flow becomes a horizontal scroll-snap of stations whose order follows the reading direction.

*[H] — validate this on real devices in both directions before committing to it.*

## 4. Dashboard and Project Overview hierarchy

### Workspace (the daily dashboard)

Proposed order. Each band appears only when it has content:

1. **Blocking banner** (at most one): offline, data problem, Monitor mode, or off the integration branch in Solo.
2. **Readiness**: the full card until ready, then one compact line only if something optional or later-needed is degraded.
3. **Needs you in this project**: the top 3 items, with a link to all of them. This replaces the hero's greeting and the duplicate count filters.
4. **Since you were last here**: collapsible, remembered per project on the server.
5. **Agent strip**: what is running now in this project. A link to Runs.
6. **Filter bar**: one set of state chips with counts, search, type, and the view toggle.
7. **Board or list.**

Removed or merged:
- the greeting and average-% sentence (they repeat counts);
- the hero's count buttons (merged into the filter chips, which already filter the same state);
- the first-run note (merged into the empty state).

*Expected result: the board starts about 2–3 bands higher.* [H — measure.]

### Work item page

1. Header: ID, title, type and size, state chip. A compact progress bar replaces the 132 px ring; the ring stays on the board card.
2. **Next step**: whose turn it is, one sentence, and one primary action (Review and decide / Answer / Continue with the agent / Ask the agent to verify).
3. Secondary actions (⋯).
4. Station chain (collapsed to the current station on phones).
5. Tabs: Delivery · Request · Attachments · Questions & decisions · QC.
6. History. Developer commands stay collapsed.

The back link returns to where the user came from (Flow, List, Home or Runs), not always to List.

### Project Overview

1. Understanding status, plus the brief (unchanged; it works).
2. **Needs care**: facts that are stale, disputed or unresolved, each with "ask the agent to revalidate". The action only fills the chat.
3. Purpose · architecture · data · integrations (three facts each, *View more*).
4. Stack (moved from Settings) and modules.
5. Coverage.

## 5. Progressive disclosure: who sees what

| Surface | Shown when | Never hidden |
|---|---|---|
| Runs destination | Agents allowed in this console | — |
| Queue / Parallel selection | Agents on and ≥ 2 open items | — |
| Parallel option | ≤ 4 items and not a lane project. Otherwise shown disabled with the reason. | The reason |
| Worktrees in More | More than one worktree exists, or the user visited it before | — |
| Team mode card | Always in Settings. In the header only when Team mode is on or Solo is off the integration branch. | The off-integration warning |
| Developer commands | Collapsed panel on every page (unchanged) | — |
| Advanced service fields | Under *Advanced options* (unchanged) | Exact command, folder and files bound by the approval |
| Gate and baseline decision inputs | Always all of them (note and ticks) | All of them: trust boundary |

## 6. Interaction patterns to standardise

| Pattern | Rule |
|---|---|
| Primary action | At most one `go` button per region. Destructive actions use `danger`, never `go`. |
| Confirmation | Ticks for actions with external effect (run commands, merge, commit, delete). The same level for bulk and single approval of the same thing. |
| Disabled controls | Use `aria-disabled` plus visible reason text, or keep the control enabled and explain on click. Never `disabled` plus `title` alone. |
| Async action | Button busy state → result inline in the region. A toast only as an additional notice for success. Errors persist until dismissed or fixed. |
| Polling refresh | Keep the last good data. Show "Couldn't refresh · retrying" inline. Never replace a page with an error after a single failure. |
| Dialogs | Native `<dialog>` with `showModal()`, a labelled heading and focus return. One component (see doc 05). |
| Navigation after action | Stay in context. If you navigate, announce where you are and move focus to the new page's `h1`. |
| Copy | The existing honest copy (`copy()`, fallback, manual select) everywhere. |

## 7. Supporting beginners and advanced users in one product

- **Beginner signal:** the readiness card and the next-step card. They always say what to do next, and in which place.
- **Advanced signal:** Runs, Worktrees, developer commands, filters, keyboard shortcuts (not implemented today; see roadmap P2).
- **The same screens serve both.** Advanced surfaces appear when the project's state calls for them, and every governing fact is visible to everyone.
