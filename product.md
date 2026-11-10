# Product

**Agent-native engineering platform** · Working draft v0.3 · 9 November 2026

> **Central thesis.** Issues describe intent. Agents perform bounded work. People make the consequential decisions. The platform keeps the code, the evidence, the approvals, and the execution history in one place.

Scope note: this version has no live previews and no deployment pipeline. The lifecycle ends at an approved, merged change. Reuse newfront’s application structure and Better Auth email/password identity. Retain and adapt the existing Ayumi UI on Base UI primitives. Forgejo is removed; native Git and product-owned metadata are the target.

Milestone scope update, 10 November: users initialise the supported Bun/TypeScript repository through the app. Access from a user's own computer, public clone/push and personal Git credentials are deferred. Agents still need scoped internal Git access; protected merge remains required.

---

## 1. Vision

Linear manages what needs to happen. GitHub manages the code. Agents execute the work. This product runs the whole loop, with humans making the decisions that matter.

The design question the product answers:

> What does software engineering look like when one human supervises 5–20 concurrent coding agents instead of implementing every ticket personally?

The primary user **directs and reviews** work done by autonomous agents. They do not co-write code in an editor (see assumption A1).

### Differentiation

Linear and GitHub already offer agent delegation, cloud coding sessions, and agent-authored pull requests. Bundling issues, Git, and a chat box is not enough. The product competes on three things:

1. **Attention-centric UI.** The system surfaces only work that needs human judgment. A human never monitors a dozen agent conversations.
2. **Decision-first workflows.** Agents present meaningful choices with tradeoffs, not just logs and a request to approve code.
3. **First-class execution record.** Every task stores its plan, context, agent runs, code changes, test evidence, cost, and approvals. All of it is inspectable and resumable.

---

## 2. Users and roles

| Role                        | Core need                                                               |
| --------------------------- | ----------------------------------------------------------------------- |
| Developer                   | Delegate work, inspect changes, give guidance, intervene when needed    |
| Reviewer / code owner       | See rationale, tests, risk, diff, and the approval request in one place |
| Tech lead                   | Prioritise work and supervise many concurrent agents                    |
| Security / release approver | Approve gated work types (assignable approver roles)                    |
| Administrator               | Control Git access, quotas, secrets, sandbox policy, members, and roles |
| Viewer                      | Read-only visibility                                                    |

---

## 3. The core loop

```
Intent → Planning agent → Human checkpoint → Coding agent → Testing / CI → Human review → Merge
```

1. **Intent.** A human writes an issue with requirements, acceptance criteria, and a repository.
2. **Plan.** A planning agent analyses the code, drafts a plan, and identifies risks.
3. **Checkpoint.** A human approves the plan, changes the scope, or gives guidance. Low-risk work can proceed automatically under policy.
4. **Implement.** A coding agent works in an isolated workspace and produces changes on its own branch.
5. **Verify.** Repository-defined checks run. Results are structured so agents and reviewers can reason about failures.
6. **Review.** A human reviews evidence first, then the diff. They approve, request revisions, or reject.
7. **Merge.** Protected merge policy is enforced by the server, outside the agent and outside the UI.

Not every task needs every checkpoint. The checkpoint level is set per task by policy (section 6).

---

## 4. Primary surfaces

| Surface                     | Purpose                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------ |
| **Attention queue** (home)  | Everything that needs a human, sorted by urgency                                     |
| **Tasks**                   | Issue list, board, grouping, filters, sub-issues                                     |
| **Task detail**             | The execution record: intent, plan, decisions, code changes, test evidence, activity |
| **Agent session**           | Transcript, current plan, tool activity, execution trace, checkpoint, resume         |
| **Agents overview**         | Dense table of all concurrent runs (not 20 chat windows)                             |
| **Repository**              | Files, commits, branches, protected branches, clone instructions                     |
| **Pull requests**           | Evidence-first review, code-owner approval, gated merge                              |
| **CI / checks**             | Jobs, structured test failures, logs, artifacts, retry                               |
| **Projects**                | Milestones, roadmaps, cycles                                                         |
| **Settings**                | Members and roles, checkpoint policies, agents, notifications, repositories          |
| **Command palette** (Cmd+K) | Navigation and product actions                                                       |

### 4.1 Attention queue

The default landing page. Grouped in urgency order:

1. Needs decision
2. Plan ready
3. Review required
4. Failed / blocked

A calmer, collapsed section below shows "Agents working" and "Recently resolved".

Each row shows: status icon, task ID, title, a one-line summary of what the agent needs, agent avatar, checkpoint/risk indicator, who it is waiting on, origin (human or automation), and age.

Requirements:

- **Glance test.** Within 3 seconds a user can tell what needs them, what is running, and what failed.
- **Keyboard-complete.** The whole review loop works without a mouse (j/k, Enter, approve shortcuts, jump to next item needing me).
- **Scoped.** Filters for "Assigned to me", "My teams", "Unassigned (claimable)", and "Everything".
- **Escalation.** Items waiting past a threshold are marked overdue and sorted higher.

### 4.2 Decisions

A decision is a first-class object: a title, the agent's analysis, two or three options with pros, cons, and a risk tag, the agent's recommendation, and the actions to choose an option, ask for changes, or comment.

### 4.3 Plan review

The plan is a structured document: steps, affected areas and files, risks, and estimated cost. The approval bar offers Approve, Edit scope, and Request changes.

### 4.4 Code review

Evidence first: agent summary, structured check results, and cost sit above or beside the diff. Actions are Approve, Request revisions, and Merge. Merge is gated on required approvals and passing checks. The server is the authority; the UI displays why a merge is blocked (for example "Blocked by branch protection: needs code owner approval").

### 4.5 Mid-run feedback

Without previews, feedback attaches to durable artifacts:

- A message in the session.
- A comment on a plan step.
- A comment on a diff line.

On submit, the feedback is appended to the durable session record and the waiting workflow is signalled. The UI states that the agent will resume from its last checkpoint. The agent does not hold a process open while waiting.

### 4.6 Agents overview

A dense table of concurrent runs: agent, task, stage, status, current step, duration, cost, and whether the run is waiting on a human. Filters: waiting on me, running, failed. Clicking a row opens the session detail.

---

## 5. Status vocabulary

One set of statuses and icons, used consistently across tasks, runs, PRs, CI, and the queue.

| Group                                       | States                                               |
| ------------------------------------------- | ---------------------------------------------------- |
| Pre-work                                    | backlog, queued, planning                            |
| **Needs a human** (strongest visual weight) | needs decision, plan ready, review required, blocked |
| Agent working (calm)                        | running, waiting on CI, resumable, paused            |
| Outcomes                                    | failed, verified, done, canceled                     |
| Automation                                  | scheduled, triggered, skipped, over budget           |

Rule: states that need a human are always visually stronger than states where agents are working. Agents have a distinct avatar style from humans.

---

## 6. Checkpoint policies

Policies decide which work proceeds automatically and which needs explicit approval. They govern manual and automated work alike.

| Level         | Meaning                                                                 |
| ------------- | ----------------------------------------------------------------------- |
| Auto          | Proceeds without a human, within permissions                            |
| Plan approval | A human approves the plan before implementation                         |
| Plan + review | Plan approval, then human code review                                   |
| Full approval | Plan approval, review, and a named approver role (for example Security) |

Examples: low-risk changes are auto, architectural changes need plan approval, security-sensitive changes need full approval with a Security approver.

Policy rules:

- A policy can require N approvers and specific approver roles.
- Actions the current user is not permitted to take are disabled with an explanation.
- Policy is enforced server-side. The UI never implies it can override it.
- Automations and workflows reference a policy. They cannot redefine or bypass it.

---

## 7. Teams

The platform is multi-user and multi-team.

- A workspace contains teams. A team switcher scopes the sidebar.
- Every decision, plan approval, and review has an owner or an eligible-approver set (person, role, or team).
- Unassigned items can be claimed. Items can be reassigned or handed off with a comment.
- Presence, @mentions, and comment threads on plans, decisions, and diff lines.
- Members and roles settings; per-team defaults for checkpoint policy, repositories, and agents.
- Personal notification preferences: which attention types notify me, through which channel, and quiet hours.

---

## 8. Automations

Agents can start without a human clicking "run".

| Trigger     | Examples                                                  |
| ----------- | --------------------------------------------------------- |
| Issue-based | Bug created, label added, type changed, moved to a status |
| Scheduled   | Nightly dependency updates, weekly flaky-test triage      |
| Event-based | Push, PR opened or updated, CI failed, webhook received   |
| Chained     | Another run finished or failed                            |
| Manual      | Run now, run with parameters                              |

Safety and control:

- Every automation inherits a checkpoint policy and cannot silently exceed it.
- Budgets, concurrency limits, and max runs per period, with usage shown against limits.
- Loop protection: a warning if a rule could trigger itself.
- A global "pause all automations" kill switch.
- Dry run: show what would match without starting anything.
- Every task, run, and queue item created by an automation shows an origin badge.
- Bulk actions (for example approving eight low-risk dependency PRs) are allowed only where policy permits.
- **Repair runs.** When CI fails, policy may offer an agent repair run. It is a new run in its own workspace and branch. It never writes to a protected branch.

---

## 9. Workflows

A workflow defines how a task moves through agents and humans. The default is a fixed lifecycle:

```
Issue → Plan → Human checkpoint → Implement → CI checks → Human review → Merge
```

- The task detail "Pipeline" view shows this lifecycle as a read-only graph with live state, per-step cost and duration, and the active human checkpoint.
- Human checkpoints are visible nodes, and the same node appears in the attention queue when it is waiting.
- Policy-required checkpoints are locked in the graph and cannot be removed.

**Later (gated as experimental):** a constrained editor over a small node set: agent step, human checkpoint, condition, action, end. Versioning, with in-flight runs pinned to the version they started on. A general workflow DSL, fork/join, loops, and sub-workflows are out of scope for now.

---

## 10. Design language

- Linear's design language: dense, calm, keyboard-driven, and monochrome, with status colour only where it carries meaning.
- The attention queue, task detail, and settings follow Linear's Inbox, issue detail, and settings patterns.
- Diffs and logs use the same tokens: dark surfaces, subtle borders, muted gutters, restrained syntax colour, dense monospace.
- Own branding, wording, and an open-source icon set. No Linear marks or copy.
- Reuse existing Ayumi layouts and interactions. Consolidate shared components on Base UI with central tokens; restructure routes and features where needed to support real data and the attention-first loop.
- Email/password sign-up, sign-in and session handling reuse newfront. The demo user switcher is limited to explicit fixtures; real roles and memberships come from the server.

---

## 11. Scope

### In scope

Issues and tasks, planning and decisions, agent sessions, native Git hosting, CI checks, evidence-first review, protected merges, attention queue, teams and permissions, checkpoint policies, audit trail.

### Phased after the core loop

Automations, read-only pipeline graph, notification preferences, bulk approvals, cost and budget views.

### Out of scope

- **Live previews and deployment previews.**
- **Deployments** and deploy approvals.
- External Git provider sync (import may come later).
- GitHub Actions YAML compatibility.
- Workflow marketplace and a general workflow DSL.
- Multi-agent swarms as a default.
- Cross-region Git HA.
- Self-hosted runner federation.
- Complex billing.
- An in-app code editor.

---

## 12. Assumptions and open questions

**Assumptions**

- **A1.** Humans direct and review. Agents own the workspace. There is no interactive editing in v1.
- **A2.** Native Git hosting is the source of truth. External providers are a later import path.
- **A3.** The lifecycle ends at merge. Shipping is handled outside the product.

**Open questions**

1. Which operations may agents run without approval: edits, tests, dependency changes, outbound network calls, merges?
2. How should approvals work: single approver, quorum, or role-based?
3. Are automations team-scoped or repository-scoped?
4. Which languages and frameworks does the first release officially support in agent workspace templates?
5. How are agent costs surfaced to humans and budgeted: per task, per team, per period?

---

## 13. Success criteria

A developer can create a repository and an issue, delegate implementation, follow useful progress, give mid-run feedback, see a test-backed diff, approve it, and merge it, without losing state if an orchestration worker or sandbox restarts. A reviewer can do all of it from the attention queue using only the keyboard.
