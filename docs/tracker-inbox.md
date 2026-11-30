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
| Inbox | the developer | `yallaflow inbox list`, or the console's **Inbox** page, shows the approved tickets nobody has picked up. |
| Pull | the developer | `yallaflow inbox pull <ticket>`, or **Pull into YallaFlow**, picks the ticket up in the tracker. It then imports the ticket and its attachments as sources, creates a pending work item linked to the ticket, and notes the work item on the ticket. |
| Work | the agent | The usual lifecycle: route, discover, specify, implement, verify, finish. Production data requests use the `operation` workflow (see [Operations](#operations-production-data-changes)). |
| Sync | the agent | After `yallaflow finish`, `yallaflow tracker sync <work-id>` adds a comment with the outcome and moves the ticket to **In review** (or **Done**). |

## The protocol

The Tracker Inbox talks to any tracker that implements the **Engineering Tracker Protocol v1**. TaskManagment is the first tracker that does. The protocol is a small JSON API under `/api/engineering`. Requests use a Bearer token that the tracker issues for YallaFlow, and that token cannot approve tickets.

| Request | Purpose |
|---|---|
| `GET /api/engineering/ready?board_id=&limit=` | Approved, unarchived tickets that nobody has picked up, oldest approval first |
| `GET /api/engineering/tasks/{id}` | One ticket: description, comments, attachments (`download_url`), `approval {by, at}`, `claim`, `request_type` |
| `GET /api/engineering/tasks/{id}/attachments/{attachment}` | An attachment's bytes |
| `POST /api/engineering/tasks/{id}/claim` `{ref, actor}` | Pick the ticket up. Returns 409 `not_approved` or `already_claimed`; a repeat call with the same ref is idempotent |
| `POST /api/engineering/tasks/{id}/comments` `{body, ref}` | Add a comment |
| `POST /api/engineering/tasks/{id}/transition` `{ref, state}` | Move to `in_progress`, `in_review` or `done`. Returns 409 `not_claimed_by_ref` or 422 `no_column_for_state` |
| `POST /api/engineering/tasks/{id}/release` `{ref, reason}` | Give the ticket back to Ready |

Errors are returned as `{"error": "...", "code": "..."}`. The tracker maps the states to board columns, which a board owner assigns (Ready, In progress, In review, Done).

## Setting it up

The usual way takes one minute per developer:

1. In the task system, open **Settings → YallaFlow connection** and create a token. It is shown once; copy it.
2. In the YallaFlow console, open **Approved tickets**, click **Tasks Sys → Configure**, paste the task system link and the token, and choose **Save and connect**.

YallaFlow checks the token with one read-only call and saves the link and token for you only, in `~/.config/yallaflow/tracker.json` (`%APPDATA%\yallaflow\tracker.json` on Windows; mode 0600). Nothing is written to the project. Every project on that computer then uses it, with write-back on. The same from a terminal:

```bash
yallaflow tracker connect https://tasks.example.com   # paste the token when asked (or pipe it on stdin)
yallaflow tracker connection [--json]                 # what you are connected to (never the token)
yallaflow tracker disconnect                          # removes the saved token
```

A board owner or admin chooses which column holds tickets approved for development (column menu → workflow role). In TaskManagment a column named "Ready For Dev" gets that role by default.

### Per-project setup (optional)

A project can pin its tracker for everyone in `.yallaflow/config.yaml`. This entry wins over a personal connection. The token then comes from the environment variable, or from your saved connection when its link matches.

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
| `boardId` | all boards the token can see | Limits the Inbox to one board. |
| `tokenVariable` | `YALLAFLOW_TRACKER_TOKEN` | The environment variable that holds the token. |
| `writeBack` | `false` (`true` for a connection made with Configure) | `true` lets YallaFlow pick tickets up, comment on them and move them. With `false`, YallaFlow only reads. |
| `doneState` | `in_review` | Where a DONE work item moves its ticket: `in_review` (a person closes it) or `done`. |

## Commands

```bash
yallaflow inbox list [--json] [--limit N]           # approved tickets nobody picked up
yallaflow inbox pull <ticket> [--title T] [--json]  # pick up + import + link (ticket number, tracker:N, or its link)
yallaflow tracker status <work-id> [--json]         # the link, the claim and the recorded tracker updates
yallaflow tracker sync <work-id> [--force]          # comment the outcome; DONE → doneState, closed → release
yallaflow tracker comment <work-id> --body TEXT
yallaflow tracker transition <work-id> --state in_progress|in_review|done
yallaflow tracker release <work-id> --reason TEXT
```

`yallaflow intake ticket tracker:420 --fetch --attachments` also works. It imports a ticket from the configured tracker as a source without picking it up.

### Rules

- **Approval comes first.** `inbox pull` refuses a ticket that is not approved, is archived, or was already picked up.
- **A ticket is picked up before anything is created.** If two developers pull the same ticket, the second pull creates nothing. If creating the work item fails after the ticket was picked up, YallaFlow gives the ticket back.
- **A ticket is pulled once per project.** Pulling a ticket that is already linked to open work in the project is refused, and the refusal names that work item.
- **Every tracker update is recorded.** `work/<id>/tracker.json` keeps an append-only list of every claim, comment, move and release YallaFlow attempted, including the ones that failed. A tracker failure never changes the work item.
- **`finish` stays read-only.** It never contacts the tracker. When a DONE item's ticket has not been told yet, it adds the step `yallaflow tracker sync <work-id>` for the agent.
- **A sync is never repeated.** An unchanged state is not posted twice.

## Security

- The token comes from the configured environment variable only. It is sent only to the `baseUrl` origin, never stored in `.yallaflow`, and never printed.
- A ticket link alone never decides where a token goes. A ticket URL for another host is refused.
- A POST never follows a redirect. Responses have a size limit and every request has a timeout.
- Comments on a ticket are built from fixed templates filled with YallaFlow's own records (work title, stage, verification counts, acceptance criteria, branch). Secret-looking values are redacted before they leave the machine. Nothing from the ticket is echoed back.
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
