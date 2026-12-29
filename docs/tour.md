# A visual tour of YallaFlow 1.6.0

[العربية](tour.ar.md) · [README](../README.md) · [Console reference](console.md) · [Project memory](project-memory.md) · [Runtime reference](runtime.md)

This tour shows the 1.6.0 console: where a request goes from the moment you write it, what your agents know about the project, and who is working on what. Every screen is the real console. Parts 1 to 3 were captured on 1 December 2026 from a copy of YallaFlow's own repository and project memory, which is public. Part 4 shows the New project and Run screens as they were captured for 1.5.2; their steps are the same in 1.6.0, inside the new sidebar.

The console speaks **Arabic and English** and has **light and dark** themes. Each step shows both languages.

```mermaid
flowchart LR
    A(["Create work<br/>in your words"]) --> B["Workspace<br/>New → Understand → Decide → Change → Verify → Remember"]
    B --> C(["Done<br/>verified and remembered"])
    C --> K[("Project knowledge<br/>facts · flows · modules")]
    K -.->|"next request starts here"| A
    T(["Ticket Hub<br/>approved tickets"]) --> A
```

---

## Part 1 · Your work

### 1. Home: what needs you

**All projects** opens on what needs you now. The first card is the one decision only you can make, with the button that opens it. **Needs you** lists the rest, **Getting started** shows what is set up in this project, **This machine** shows which agents are ready, and below come the agents and every project on this machine.

| English | العربية |
| --- | --- |
| ![Home: the next decision, Needs you, Getting started and This machine](images/tour/18-home-en.webp) | ![الرئيسية: القرار التالي، وبانتظارك، والبداية، وهذا الجهاز](images/tour/18-home-ar.webp) |

### 2. Create work in your own words

**＋ Create work** asks what you need, in the words you would use with a colleague. Pick the kind of work or let the agent decide, and attach a screenshot or a BRD if you have one. YallaFlow records the request; no agent starts on its own.

| English | العربية |
| --- | --- |
| <img src="images/tour/19-create-work-en.webp" alt="The Create work dialog" width="420"> | <img src="images/tour/19-create-work-ar.webp" alt="نافذة مهمة جديدة" width="420"> |

### 3. The Workspace board

The sidebar has three core places: **Workspace**, **Agent Control Center** and **Runtime & services**. The Workspace leads with the next decision, then a summary row (agents, services, the last check, project knowledge), then the board. Each item sits on its station, from New to Done, with its state, its completion and its latest check. YallaFlow computes the percentage from evidence; it is not the agent's opinion. An empty station folds to a narrow strip, and a card opens a quick look.

| English | العربية |
| --- | --- |
| ![The Workspace board](images/tour/10-workspace-en.webp) | ![لوحة مساحة العمل](images/tour/10-workspace-ar.webp) |

### 4. One work item, done and proven

The work item page shows the lifecycle across the top, then the state: here **Done**, verified and closed with the check `V-002`. The tabs hold the request and how it was understood, the requirements and acceptance criteria, decisions and questions, verification runs, attachments, what went into project memory, and the history. **Timeline & checkpoints** opens the record of each stage. Passing tests alone never close an item, and neither does the agent saying "done".

| English | العربية |
| --- | --- |
| ![A work item, done and verified](images/tour/11-item-done-en.webp) | ![مهمة تمت والتحقق منها](images/tour/11-item-done-ar.webp) |

### 5. Agent Control Center

A map in three columns: the agents on this machine, their sessions, and the work and worktrees those sessions change. Select a node to see its activity, its rules and permissions, and its controls. Below the map, a timeline shows each session over the last 24 hours. Agents use your own Claude Code or Codex subscription; YallaFlow never asks for an API key.

| English | العربية |
| --- | --- |
| ![Agent Control Center](images/tour/16-agent-control-center-en.webp) | ![مركز الوكلاء](images/tour/16-agent-control-center-ar.webp) |

---

## Part 2 · What your agents know

**Project knowledge** has six sections: Overview, Architecture, Business flows, Modules, Technology stack and Knowledge management. Everything on it comes from approved project memory or is computed from your code when you open it. Opening the page never asks an agent anything.

### 6. Overview

The approved product description: what the project is, its users, its capabilities, its applications and services, its constraints and risks. The line above the tabs shows the knowledge health: how many facts are current, fresh, may be stale or unresolved. Here, an agent drafted the description and a person approved it.

| English | العربية |
| --- | --- |
| ![Project knowledge: Overview](images/tour/12-knowledge-overview-en.webp) | ![معرفة المشروع: نظرة عامة](images/tour/12-knowledge-overview-ar.webp) |

### 7. Architecture

A map of the modules, data stores and external services, drawn from the import statements in your code. Folders an approved business module covers merge into one node. Every line says where it comes from: detected from code, verified fact, approved inference or unresolved. Select a node to see its purpose, files, entry points, dependencies and the facts linked to it. **Copy as Mermaid** exports the map.

| English | العربية |
| --- | --- |
| ![Project knowledge: Architecture, with the Console module selected](images/tour/13-architecture-en.webp) | ![معرفة المشروع: المعمارية، والوحدة Console مختارة](images/tour/13-architecture-ar.webp) |

### 8. Business flows

The project's real processes, step by step, in lanes per actor. Each step shows its basis (code, documented, inferred or open question) and its evidence. When the code behind a step changed after the flow was approved, the page says so; **Update this flow** asks your agent for a new draft, which you approve or reject.

| English | العربية |
| --- | --- |
| ![Project knowledge: a business flow](images/tour/14-business-flow-en.webp) | ![معرفة المشروع: مسار عمل](images/tour/14-business-flow-ar.webp) |

### 9. Knowledge review, with your agent's help

When the code changes, the facts that cite it may no longer be true. **Knowledge management** lists them with the reason. Review a fact yourself, with its evidence and the Git diff since it was verified, or ask your agent first: the page shows the plan and a token estimate before anything is sent. The agent records one proposal per fact (still valid, correct, dispute or retire) with its reasoning, and you apply or decline each one. YallaFlow refuses a proposal whose evidence changed after the agent read it.

| English | العربية |
| --- | --- |
| ![Knowledge management: agent proposals in an open review session](images/tour/15-knowledge-review-en.webp) | ![إدارة المعرفة: اقتراحات الوكيل في جلسة مراجعة مفتوحة](images/tour/15-knowledge-review-ar.webp) |

---

## Part 3 · Tickets

### 10. Ticket Hub

The **Ticket Hub** holds the tickets a person approved for development in your team's tracker. **Tickets** lists them, ready to pull into YallaFlow; **Sources** keeps the setup apart: the tracker's address, your personal token and the project's board. Tasks Sys and Jira Cloud (from 1.6.1) are the sources you can connect. GitHub Issues, Azure DevOps Boards and GitLab Issues are listed as not available yet. [Tracker Inbox →](tracker-inbox.md)

| English | العربية |
| --- | --- |
| ![Ticket Hub: Sources](images/tour/17-ticket-hub-en.webp) | ![مركز التذاكر: المصادر](images/tour/17-ticket-hub-ar.webp) |

---

## Part 4 · A new project and its app (captured for 1.5.2)

These screens were captured for 1.5.2, in the console's earlier layout, with Arabic in the dark theme. The steps have not changed in 1.6.0: **New project** is in the project menu and on **All projects**, and **Run** is now **Runtime & services** in the sidebar.

### 11. Describe the idea, then review exactly what will happen

**New project** asks for a name, what you want to build and where to create it, then the stack and the environment. Before anything is created, it shows **what will be created and what will not happen**: no overwrite, no remote, no commit or push, no service started and no agent started.

| English | العربية |
| --- | --- |
| ![New project: the idea step](images/tour/00-new-project-en.webp) | ![مشروع جديد: خطوة الفكرة](images/tour/00-new-project-ar.webp) |
| ![Review & create](images/tour/00b-new-project-review-en.webp) | ![راجع وأنشئ](images/tour/00b-new-project-review-ar.webp) |

### 12. Let the agent work out how the app runs

The agent reads the real configuration (Docker Compose, vhosts, the folders above the project) and proposes the services with their commands and ports. Its investigation is read-only; it never opens `.env` and never copies a secret value. What could not be verified is listed apart.

| English | العربية |
| --- | --- |
| ![Run: the agent's proposal](images/tour/07-setup-plan-en.webp) | ![التشغيل: اقتراح الوكيل](images/tour/07-setup-plan-ar.webp) |

### 13. One approval, for the exact commands

One card shows exactly what will run on your machine: each command, its folder, the environment variable names and the files the approval is bound to. If any of those changes later, the approval ends until you review it again.

| English | العربية |
| --- | --- |
| ![Your approval](images/tour/08-setup-trust-en.webp) | ![موافقتك](images/tour/08-setup-trust-ar.webp) |

### 14. From now on: ▶ Start project

Start project starts the services in dependency order and waits for each one to be ready. Stop project stops only what YallaFlow started, never shared infrastructure such as a Docker stack or a database that other projects use. The same controls work on a phone.

| English | العربية |
| --- | --- |
| ![Run the project](images/tour/09-setup-running-en.webp) | ![تشغيل المشروع](images/tour/09-setup-running-ar.webp) |
| <img src="images/tour/10-setup-mobile-en.webp" alt="Run on mobile" width="300"> | <img src="images/tour/10-setup-mobile-ar.webp" alt="التشغيل على الموبايل" width="300"> |

---

## What stayed true on every screen

- **Nothing runs on its own.** Opening the console starts nothing. A service runs only after you approve its command, and an agent works only when you send it a request.
- **Agents propose; you decide.** Drafts of flows, modules and the product description, and proposals for stale facts, become project knowledge only after you approve or apply them.
- **No secrets leave your files.** Analysis never opens `.env`, plans list environment variable *names* only, and secret-looking values in a diff are masked until you reveal them on your screen.
- **Local only.** There is no YallaFlow server, no account and no telemetry. Your project state lives in `.yallaflow/`, in your repository.

Next: [Install or upgrade →](../README.md#install) · [Upgrading to 1.6.0 →](upgrading-to-v1.6.0.md) · [Console reference →](console.md)
