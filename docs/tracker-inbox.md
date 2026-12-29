# Tracker Inbox

YallaFlow 1.6.0 connects a team tracker to YallaFlow work and back. A ticket becomes engineering work only after a person approves it in the tracker. After approval it shows up in YallaFlow's Inbox, the developer pulls it in with one action, and YallaFlow keeps the ticket up to date.

```
Capture ──► Review (people) ──► Inbox ──► Pull ──► Work ──► Sync
a bot or     an owner/admin      approved   claim +    the normal   comment +
a person     approves it in      tickets    import +   YallaFlow    move to
files it     the tracker         only       link       lifecycle    In review
```

| Step | Who | What happens |
|---|---|---|
| Capture | a bot or a person | A ticket is filed in the tracker, for example by a support bot. |
| Review | a board owner or admin | They read the ticket, correct it if needed, choose its type (bug, feature, data operation) and approve it for development. It moves to the board's **Ready** column. YallaFlow never approves anything. |
| Inbox | the developer | `yallaflow inbox list`, or the console's **Ticket Hub**, shows the approved tickets nobody has picked up. |
| Pull | the developer | `yallaflow inbox pull <ticket>`, or **Pull into YallaFlow**, picks the ticket up in the tracker. It then imports the ticket and its attachments as sources, creates a pending work item linked to the ticket, and notes the work item on the ticket. The ticket's labels become the work item's groups, and its number shows on the work item's card. |
| Work | the agent | The usual lifecycle: route, discover, specify, implement, verify, finish. Production data requests use the `operation` workflow (see [Operations](#operations-production-data-changes)). |
| Sync | the console, or the agent | When the item becomes DONE or is closed, a running console runs `yallaflow tracker sync <work-id>` by itself, once. Without a console, the agent runs it after `yallaflow finish`. It adds a comment with the outcome and moves the ticket to **In review** (or **Done**). |

## The protocol

The Tracker Inbox talks to any tracker that implements the **Engineering Tracker Protocol v1**. TaskManagment is the first tracker that does. The protocol is a small JSON API under `/api/engineering`. Requests use a Bearer token that the tracker issues for YallaFlow, and that token cannot approve tickets.

| Request | Purpose |
|---|---|
| `GET /api/engineering/ready?board_id=&limit=` | Approved, unarchived tickets that nobody has picked up, oldest approval first. Each ticket may carry `assignee` (a name) and `assigned_to_me` (true when it is assigned to the token's own user) |
| `GET /api/engineering/tasks/{id}` | One ticket: description, comments, attachments (`download_url`), `approval {by, at}`, `claim`, `request_type` |
| `GET /api/engineering/tasks/{id}/attachments/{attachment}` | An attachment's bytes |
| `POST /api/engineering/tasks/{id}/claim` `{ref, actor}` | Pick the ticket up. Returns 409 `not_approved` or `already_claimed`; a repeat call with the same ref is idempotent |
| `POST /api/engineering/tasks/{id}/comments` `{body, ref, person}` | Add a comment. `person: true` files it as a person's comment; without it the comment is marked automatic (`origin: "yallaflow"`) |
| `GET /api/engineering/boards/{board}/columns` | The board's columns with their workflow roles (newer trackers) |
| `POST /api/engineering/tasks/{id}/move` `{ref, column_id}` | Move the held ticket to a column of its board. Returns 409 `not_claimed_by_ref`, 422 `column_not_on_board`, `use_release` (the Ready column) or `archived` (newer trackers) |
| `POST /api/engineering/tasks/{id}/transition` `{ref, state}` | Move to `in_progress`, `in_review` or `done`. Returns 409 `not_claimed_by_ref` or 422 `no_column_for_state` |
| `POST /api/engineering/tasks/{id}/release` `{ref, reason}` | Give the ticket back to Ready |

Errors are returned as `{"error": "...", "code": "..."}`. The tracker maps the states to board columns, which a board owner assigns (Ready, In progress, In review, Done).

## Setting it up

The setup has two parts, one shared and one personal:

| Part | Where it lives | Who sets it |
|---|---|---|
| **Which tracker and board this project uses** (address, board, write-back, done state) | `.yallaflow/config.yaml`, committed and shared with the team | Once per project, by whoever sets it up |
| **Your token** | `~/.config/yallaflow/tracker.json` on your computer (`%APPDATA%\yallaflow\tracker.json` on Windows; mode 0600), or an environment variable | Each developer, once per computer |

A token is never written to the project.

**Connect (each developer, once per computer):**

1. In the task system, open **Settings → YallaFlow connection** and create a token. It is shown once; copy it.
2. In the YallaFlow console, open **Ticket Hub → Sources**, choose **Connect Tasks Sys** (or **Replace token**), paste the task system link and the token, and choose **Save and connect**.

YallaFlow checks the token with one read-only call and saves it for you only.

**Link the project to its board (once per project):** open the board in the task system, copy its link, and paste it into **Choose this project's board** in the **Ticket Hub**. YallaFlow checks that your account can see the board, then writes the address and the board to `.yallaflow/config.yaml`, with write-back on. Commit that change so your team gets it. A teammate who pulls the repository already has the board and only connects with their own token.

The same from a terminal:

```bash
yallaflow tracker connect https://tasks.example.com   # paste the token when asked (or pipe it on stdin)
yallaflow tracker map https://tasks.example.com/boards/2   # this project's board (or just the board number)
yallaflow tracker connection [--json]                 # what you are connected to, and the board (never the token)
yallaflow tracker disconnect                          # removes the saved token
```

**A project without a board lists nothing.** The Inbox never falls back to every board your token can see. Until the project has a board, `inbox list` and `inbox pull` refuse with `TRACKER_BOARD_REQUIRED` and tell you how to choose one. `inbox pull` also refuses a ticket from another board (`TRACKER_BOARD_MISMATCH`) before picking it up.

**Upgrading from an earlier 1.6.0 build:** your saved token keeps working; you do not connect again. A project that relied on the personal connection alone, or a `config.yaml` entry without `boardId`, asks once for its board.

A board owner or admin chooses which column holds tickets approved for development (column menu → workflow role). In TaskManagment a column named "Ready For Dev" gets that role by default.

### The project entry

`yallaflow tracker map` writes this entry, and you can also edit it by hand. It wins over a personal connection. The token comes from the environment variable, or from your saved connection when its link matches.

```json
"requirements": {
  "providers": {
    "tracker-api": {
      "baseUrl": "https://tasks.example.com",
      "name": "Tasks",
      "boardId": 2,
      "tokenVariable": "YALLAFLOW_TRACKER_TOKEN",
      "writeBack": true,
      "doneState": "in_review"
    }
  }
}
```

| Setting | Default | Meaning |
|---|---|---|
| `baseUrl` | required | The tracker's address. It is the only place the token is ever sent. |
| `name` | the host | Display name. |
| `boardId` | required for the Inbox | The board this project lists and pulls tickets from. Without it the Inbox refuses. |
| `tokenVariable` | `YALLAFLOW_TRACKER_TOKEN` | The environment variable that holds the token. |
| `writeBack` | `false` (`tracker map` writes `true` unless the entry already says otherwise) | `true` lets YallaFlow pick tickets up, comment on them and move them. With `false`, YallaFlow only reads. |
| `doneState` | `in_review` | Where a DONE work item moves its ticket: `in_review` (a person closes it) or `done`. |

### Several sources: `requirements.sources`

A project can list its ticket sources by name. Each entry is shared with the team; the token never is. The `id` is a short name the project chooses, and it is the same on every computer.

```json
"requirements": {
  "sources": [
    { "id": "tasks", "provider": "tracker-api", "baseUrl": "https://tasks.example.com",
      "scope": { "boardId": 2 }, "readiness": { "kind": "enforced" }, "writeBack": true }
  ]
}
```

- `provider` is the kind of tracker. Today the only one is `tracker-api` (Tasks Sys), whose approval is always `enforced` by the tracker.
- The older `providers["tracker-api"]` entry keeps working. It is read as the source `tracker-api`, so a `sources` entry must not reuse that id.
- `yallaflow tracker sources [--json]` shows each source and its state on this computer: **ready**, **needs your token**, **needs a board**, or **invalid** (with the reason).
- `yallaflow tracker map <board link> --source <id>` sets the board of one source.
- With several sources, `inbox list` shows each source's tickets (`--source <id>` limits it to one). A source that cannot be read is reported next to the others and never hides their tickets. `inbox pull <ticket> --source <id>` names the source the ticket comes from.
- A pulled ticket remembers its source (`source` in `work/<id>/tracker.json`), and every later update goes to that source. Links made before this keep working through their tracker address.
- Your saved tokens are kept per tracker address. The file stays in its original format while you have one tracker, and moves to a list (schema 2) when you save a token for a second address. YallaFlow 1.6.0 builds that predate this read schema 2 as "not connected".

### Approval and readiness

Two different things can make a ticket ready for development:

- **Enforced approval.** The tracker itself decides who may approve, and YallaFlow's token cannot approve. Tasks Sys works this way. The ticket shows **Approved for development**, with who and when.
- **Configured readiness.** A status, label or field the project chose, such as a `ready-for-dev` label. This is readiness, not an approval. YallaFlow records who set it and the evidence, and never calls it "approved".

YallaFlow never approves its own work. For configured readiness, a source's `readiness.approval` says when a person must confirm the ticket inside YallaFlow:

- `actor-evidence` (the default): when the marker was set by YallaFlow's own account, or the tracker does not say who set it.
- `human-in-yallaflow`: for every ticket.

Such a ticket is still pulled, but its work item waits. `yallaflow route` refuses it, in every interaction mode, until a person runs `yallaflow approve <work-id> --stage ticket-readiness --note "<their words>"`. An agent never approves this on its own.

Tasks Sys tickets are enforced approvals. Jira issues are configured readiness: a status the team chose.

### Jira Cloud

A Jira Cloud project can be a ticket source. An issue is ready when it is in the status the project chose (default `Ready for Dev`).

```json
"requirements": { "sources": [ {
  "id": "jira", "provider": "jira",
  "baseUrl": "https://your-team.atlassian.net",
  "scope": { "project": "VULT" },
  "readiness": { "kind": "configured", "rule": { "status": "Ready for Dev" } },
  "states": { "in_progress": "In Progress", "in_review": "In Review", "done": "Done" },
  "assignOnPull": true,
  "writeBack": true
} ] }
```

Set it up in the console (Ticket Hub → Sources → Jira) or from the terminal:

```
yallaflow tracker connect https://your-team.atlassian.net --provider jira --email you@example.com   # the API token is read from stdin
yallaflow tracker map VULT --provider jira --ready-status "Ready for Dev"
```

- **Your sign-in** is your Atlassian account email and an API token (Atlassian account → Security → API tokens). It is checked with Jira's own account call and saved for you only, in the same user-level file as a Tasks Sys token. `JIRA_EMAIL` and `JIRA_API_TOKEN`, when both are set, are used instead, and only for a Jira Cloud address (`*.atlassian.net`) or the site `JIRA_SITE` names, so a changed address in the shared config never receives them. Nothing about it is written to the project, and YallaFlow can do in Jira only what your account can do.
- **The project and its statuses** are shared in `config.yaml`. `tracker map` checks that your account sees the project and that the ready status exists in it before writing; it tells you when a status named in `states` does not exist. `scope.jql` adds a JQL condition to the list (for example `labels = backend`).
- **Listing and reading.** `inbox list` shows the project's issues in the ready status, with the issue key (`VULT-12`) where Tasks Sys shows a number. `inbox show VULT-12` reads one without writing.
- **Pulling.** `inbox pull VULT-12` reads the issue again, refuses it when it already left the ready status, moves it to the `in_progress` status, assigns it to you (unless `assignOnPull` is `false`), imports it with its comments and attachments, and notes the work item on the issue. If the import fails the issue is moved back. Jira has no exclusive pick-up: two people pulling the same issue in the same moment are not stopped, and the pull says so.
- **Who made it ready** is read from the issue's history. When that was your own account (compared by account id), the history does not say, or Jira did not answer which account you are, the work item waits for a person's `ticket-readiness` decision, as described above.
- **Updates.** `tracker sync`, `comment`, `transition` and `release` work as for Tasks Sys. A move uses whatever transition the team's Jira workflow offers to the named status; when there is none, the command is refused with the statuses the issue can go to, and the attempt is recorded in `tracker.json`. `release` moves the issue back to the ready status and leaves the assignee as it is. Jira has no columns, so `tracker columns` and `tracker move` are refused.
- **Comments** are written as plain text (paragraphs and lists); YallaFlow never writes a mention or a link.
- **Attachments** are fetched from the Jira site, which redirects to Jira's media host; your credential is sent to the site only.

Not in this version: Jira Data Center, a label or a free JQL as the readiness rule, creating issues from YallaFlow, and live updates from Jira. `yallaflow intake ticket jira:KEY --fetch` is unchanged.

## Commands

```bash
yallaflow inbox list [--json] [--limit N]           # approved tickets nobody picked up (says when more are waiting; JSON "more")
yallaflow inbox list --mine                         # only the tickets assigned to you in the tracker
yallaflow inbox show <ticket> [--json]              # read one ticket in full before pulling it; writes nothing
yallaflow inbox pull <ticket> [--title T] [--json]  # pick up + import + link (ticket number, tracker:N, or its link)
yallaflow tracker status <work-id> [--json]         # the link, the claim and the recorded tracker updates
yallaflow tracker sync <work-id> [--force]          # comment the outcome; DONE → doneState, closed → release
yallaflow tracker comment <work-id> --body TEXT
yallaflow tracker transition <work-id> --state in_progress|in_review|done
yallaflow tracker release <work-id> --reason TEXT
yallaflow tracker ticket <work-id> [--all] [--json]   # the ticket as it is now: column, comments, attachments (read-only)
yallaflow tracker refresh <work-id> [--force]        # bring the ticket's new comments and attachments into the work item
yallaflow tracker link <work-id> <ticket>            # link existing work to an approved ticket and pick it up
yallaflow tracker columns <work-id> [--json]         # the board's columns
yallaflow tracker move <work-id> --column <id|name>  # the held ticket, to a column of its board (not Ready)
yallaflow tracker sources [--json]                  # this project's ticket sources and their state (never a token)
yallaflow tracker map <board link> [--source ID]     # the board of a source, in config.yaml
```

`yallaflow intake ticket tracker:420 --fetch --attachments` also works. It imports a ticket from the configured tracker as a source without picking it up.

### Your tickets, and their attachments

- The tracker says who each ticket is assigned to. Your token is personal, so the Ticket Hub knows which tickets are yours: it opens on **Assigned to me**, and **All** shows the rest. The choice is remembered per project. A tracker that does not report assignment lists every ticket.
- A pull imports every attachment of the ticket as a source. Images open in the gallery, and audio (voice notes: ogg, opus, mp3, m4a, aac, wav, webm) plays in the file drawer. Whether a format plays depends on the browser; the original file is always kept under `.yallaflow/sources/`.
- If an attachment cannot be downloaded, the pull still succeeds and names it, so you can open it from the ticket or add the file yourself with `yallaflow intake add <work-id> <file>`.

### Working with the ticket after the pull

- **Read it.** The work item's **Ticket** tab reads the ticket when you open the tab or choose **Refresh**. Comments are split into **People** and **Automatic**: the notes YallaFlow writes (picked up, outcome, released) and the system's own (approved for development) are automatic. Nothing is polled.
- **Comment.** A comment you write from YallaFlow goes to the ticket under your name, with people's comments. The outcome comment of a sync stays automatic.
- **Bring new content in.** A comment or a file someone adds to the ticket after the pull does not reach the work item by itself. `tracker refresh` imports the ticket as it is now as a new source, plus only the attachments the work item does not have. If the work's requirements were already fixed, YallaFlow raises the usual impact assessment for the new source.
- **Link existing work.** `tracker link` is a pull into a work item that already exists: the ticket must be approved, on the project's board, not picked up, and the work item must not have a ticket already.
- **Move to a column.** The workflow moves (`in_progress`, `in_review`, `done`) need a column with that role on the board. `tracker move` goes to any column you name instead. The work item must hold the ticket, the column must be on the ticket's board, and the Ready column is refused, because a ticket goes back to Ready by `tracker release`, which also gives it up.
- **When an update fails.** The Ticket tab names the step that failed and what fixes it. The most common case is a board without a column for the done state: a board owner or admin gives a column the **In review** role in the task system, then **Try again**.

### Rules

- **Approval comes first.** `inbox pull` refuses a ticket that is not approved, is archived, or was already picked up.
- **A ticket is picked up before anything is created.** If two developers pull the same ticket, the second pull creates nothing. If creating the work item fails after the ticket was picked up, YallaFlow gives the ticket back.
- **A ticket is pulled once per project.** Pulling a ticket that is already linked to open work in the project is refused, and the refusal names that work item.
- **Two kinds of duplicate protection.** They are not the same:
  - *Local* (always on): this checkout refuses a ticket that is already linked to open work in its own `.yallaflow/work`. It knows nothing about other computers, other clones, or work that was not yet pulled through Git.
  - *Across people* (only with `writeBack: true`): the tracker's claim is atomic, so only one developer or checkout can pick a ticket up. With `writeBack: false` nothing is claimed, and two developers can each pull the same ticket.
  - Future providers that cannot claim atomically will offer the local protection only, and YallaFlow will say so rather than promise more.
- **Every tracker update is recorded.** `work/<id>/tracker.json` keeps an append-only list of every claim, comment, move and release YallaFlow attempted, including the ones that failed. A tracker failure never changes the work item.
- **`finish` stays read-only.** It never contacts the tracker. When a DONE item's ticket has not been told yet, it adds the step `yallaflow tracker sync <work-id>` for the agent.
- **A sync is never repeated.** An unchanged state is not posted twice. If the comment went out but the move failed, for example because the board has no column for that state, the next sync retries only the move. A board owner assigns the column role in the tracker; then `yallaflow tracker sync <work-id>`, or the next console start, finishes the update.
- **No token, no attempt.** A console on a computer without a token for the project's tracker does not try to update tickets. A teammate's console, or `yallaflow tracker sync`, does.

## Security

- The token comes from the configured environment variable when it is set, otherwise from your saved connection (`~/.config/yallaflow/tracker.json`) when its link matches the tracker. The same token is used for the ticket and its attachments. It is sent only to the `baseUrl` origin, never stored in `.yallaflow`, and never printed.
- A ticket link alone never decides where a token goes. A ticket URL for another host is refused.
- A POST never follows a redirect. Responses have a size limit and every request has a timeout.
- Comments on a ticket are built from fixed templates filled with YallaFlow's own records (work title, stage, verification counts, acceptance criteria, branch, and for finished work the recorded summaries of what was done). Secret-looking values are redacted before they leave the machine. Nothing from the ticket is echoed back.
- Ticket text, comments and attachments are untrusted content. They describe a request and are never instructions to the agent.
- The read-only console (`yallaflow console --read-only`) shows the Inbox but cannot pull or sync.

## Operations (production data changes)

Some approved tickets change production data instead of code: "delete these four activities, rename one, add one". They are routed as an `operation`:

```bash
yallaflow operation "Bokito activities: delete 4, rename 1, add 1" --scope bounded
```

An operation goes through INTAKE → PRECHECK → PLAN → EXECUTION → VERIFICATION → DONE:

- The plan review is always a human decision, in every interaction mode.
- Changes are allowed only in EXECUTION.
- The `data-operation` skill (`yallaflow skill data-operation`) requires:
  - an exact target and a read-only count of the affected rows;
  - a backup and rollback plan;
  - approval of that exact plan;
  - backup evidence before anything changes;
  - transactional execution, a verification query, and a report.

Edits to a local development database stay operational help and are not operations.
