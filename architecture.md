# Architecture

**System structure, boundaries, and runtime behaviour** · Working draft v0.3 · 9 November 2026

Product intent is in `product.md`; technology choices are in `tech.md`. Previews and deployments are out of scope, so there is no preview gateway and no deployment controller.

> **Architecture rule.** Temporal workflows, agent sessions, and execution jobs are three different state machines with different lifetimes. Never merge them into one status, one table, or one UI concept.

The repository architecture reuses `../newfront`: Bun workspaces and Turborepo, `apps/web`, `apps/server`, and `packages/{domain,api,db,auth,env,ui,config}`. Here “API” names the responsibility implemented by `apps/server`; public contracts live in `packages/api`. Forgejo is removed from the target and is not a transitional product dependency.

### Repository boundaries

- `packages/domain`: branded IDs, value schemas and pure rules; no transport, database, orchestration, process or UI imports.
- `packages/api`: oRPC inputs, outputs and errors; depends only on domain among workspace packages.
- `packages/db`: schema, migrations and persistence adapter; `packages/auth`: Better Auth email/password over that database.
- `apps/server`: resolves sessions, implements contracts, enforces tenant/role policy in services and calls repositories/adapters. Product writes, audit events and outbox entries use atomic database operations.
- `apps/web`: consumes the type-only `AppRouterClient` export from `@newfront/server/orpc`, oRPC Query options, `packages/env/web`, and `packages/ui`. Routes delegate to feature barrels.
- `packages/ui`: Base UI interactive primitives and Ayumi design tokens; no product services or auth/database imports.

Reuse newfront’s session context, protected procedure, authenticated route and query-cache patterns. Its todo module demonstrates the wiring; remove it from the product API and navigation after a real protected product slice replaces it. Authentication does not confer organisation membership or permission to approve and merge.

Additional Git, execution and Temporal services are introduced only when implemented. Lint enforces package boundaries; Turborepo orchestrates validation tasks.

---

## 1. System context

```mermaid
flowchart TB
  Web[Web app] --> API[API - Hono + oRPC]
  API --> PG[(PostgreSQL)]
  API --> T[Temporal Cloud]
  API --> EG[Event gateway]
  T --> W[Temporal workers]
  W --> AR[Agent runtime]
  W --> EX[Execution coordinator]
  W --> GS[Git storage service]
  AR --> EX
  EX --> SB[Isolated sandboxes: agent and CI]
  SB --> OBJ[(Object storage)]
  GS --> SSD[(Persistent SSD: bare repos)]
  EX --> EG
  Dev[Developer git client] --> GW[Git gateway]
  GW --> GS
```

The public internet reaches the web app, the API, the event gateway, and the Git gateway. Workers, the coordinator, and the sandboxes sit on private networks.

---

## 2. Component responsibilities

| Component                      | Owns                                                                | Does not own                               |
| ------------------------------ | ------------------------------------------------------------------- | ------------------------------------------ |
| Web app                        | Presentation, keyboard interaction, local view state                | Authoritative policy decisions             |
| API                            | Identity, authorisation, product actions, metadata, public contract | Untrusted command execution                |
| Temporal service               | Durable history, task queues, timers                                | User code, model loop, proxying            |
| Temporal workers               | Workflow code, Activities, domain orchestration                     | Persistent user files; open public ports   |
| Agent runtime                  | Model calls, context assembly, tool decisions, checkpoints          | Global permissions; unrestricted secrets   |
| Execution coordinator          | Sandbox allocation, start/cancel, resource accounting               | Issue state; approval rules                |
| Runner / sandbox               | Checkout, shell, tests, builds                                      | Provider-wide credentials; database access |
| Git storage                    | Bare repositories, refs, objects, native Git processes              | Issues, conversations, CI jobs             |
| Git gateway                    | SSH/HTTPS authentication, repository resolution, authorisation      | Business workflow                          |
| Event gateway                  | Streaming logs, status, tool events to the UI with backpressure     | Durable state                              |
| Policy engine (inside the API) | Checkpoint policy, approver rules, branch protection decisions      | Execution                                  |

---

## 3. Trust boundaries

| Zone                                                 | Trust                       | Notes                                               |
| ---------------------------------------------------- | --------------------------- | --------------------------------------------------- |
| Public edge (web, API, Git gateway, event gateway)   | Authenticated, rate-limited | The only internet-facing surface                    |
| Control plane (API, workers, coordinator, databases) | Trusted                     | Private network; holds credentials                  |
| Git storage                                          | Restricted                  | Reached only through the gateway or the storage API |
| Sandboxes                                            | **Untrusted**               | Even when launched by a trusted user                |

Sandbox rules:

- No direct database access.
- No host container socket.
- No cloud control-plane credentials.
- Egress governed by a network policy.
- Capability tokens only, short-lived and narrowly scoped.
- Never colocate untrusted execution in the same host trust domain as the database or key management without strong isolation.

---

## 4. The three state machines

|                     | Workflow run                                            | Agent session                                                             | Execution job                                            |
| ------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------- |
| Purpose             | Durable orchestration of the task lifecycle             | The agent's conversation, plan, and decisions                             | One sandboxed command or CI job                          |
| Lifetime            | Days to weeks                                           | Hours; survives restarts                                                  | Seconds to hours; disposable                             |
| Authoritative store | Temporal history                                        | PostgreSQL + object storage                                               | Execution service + log storage                          |
| Key identifier      | `workflowId`                                            | `sessionId`                                                               | `jobId`                                                  |
| States (examples)   | running, waiting for human, completed, failed, canceled | running segment, waiting for human, interrupted, restored, resource limit | queued, allocating, running, succeeded, failed, canceled |
| Links               | Starts sessions and jobs                                | Requests jobs through tools                                               | Belongs to a workspace                                   |

Rules:

- A workflow step links to the session or job it caused. It does not copy their status.
- Sessions are logical and durable. Execution instances are disposable.
- The UI shows each state machine's status separately and links them.

---

## 5. Orchestration

### 5.1 Command flow

1. The API validates identity, commits the product action, and starts a workflow with a stable workflow ID.
2. The workflow schedules an Activity to request a job or session from the coordinator, with an idempotency key.
3. The coordinator creates or reuses the logical job, places it on runner capacity, and returns a job ID.
4. Long-running jobs use asynchronous Activity completion or a durable external completion event, never a blocked worker thread.
5. The runner sends progress to the event and log system. Only the trusted coordinator can complete the Activity or signal the workflow.
6. The workflow advances, pauses for a human, retries, or ends with a durable outcome.

### 5.2 Messaging

| Mechanism | Used for                                                                          |
| --------- | --------------------------------------------------------------------------------- |
| Signal    | Asynchronous human feedback, approvals, cancel requests                           |
| Update    | Validate and acknowledge an input (for example an approval that must pass policy) |
| Query     | Read current workflow state                                                       |

Streamed model tokens and high-volume stdout never enter Temporal history.

### 5.3 Task lifecycle workflow (fixed)

```mermaid
flowchart LR
  I[Issue delegated] --> P[Plan]
  P --> HC{Plan checkpoint}
  HC -->|approved or auto| IM[Implement]
  HC -->|changes requested| P
  IM --> CI[CI checks]
  CI -->|pass| HR{Human review}
  CI -->|fail| IM
  HR -->|approved| M[Merge]
  HR -->|revisions requested| IM
  M --> D[Done]
```

- The plan checkpoint and human review are skipped, kept, or tightened according to the task's checkpoint policy.
- Loops (implement, check, repair) have bounded retries. Exhausting them ends in a blocked state that needs a human.
- A repair run after CI failure is a new workflow run on its own workspace and branch. It never writes to a protected branch.

### 5.4 Human waits

Before any human wait the system persists a checkpoint: transcript, plan, workspace revision, and open decision requests. Waiting costs no compute. When the human responds, the signal resumes the workflow, and the agent is rebuilt from the checkpoint.

---

## 6. Agent runtime

### 6.1 Segments

The agent runs in bounded segments: a run of model and tool interactions that finishes on task completion, human intervention, a resource limit, or a scheduled checkpoint. No Activity per token, and no single multi-hour uncheckpointed Activity.

### 6.2 Session lifecycle

```mermaid
stateDiagram-v2
  [*] --> Running
  Running --> WaitingForHuman: decision or approval needed
  WaitingForHuman --> Running: signal received
  Running --> Checkpointed: bounded interval or limit
  Checkpointed --> Running: resume
  Running --> Interrupted: host or sandbox lost
  Interrupted --> Restored: restore last checkpoint
  Restored --> Running
  Running --> Completed
  Running --> Failed
  Running --> Canceled
```

Persisted per session: conversation transcript, tool outputs, environment template, Git revision, workspace snapshot, current plan, and pending decision requests. The system defines explicitly whether edits are staged, committed to a temporary ref, or kept only in a snapshot.

### 6.3 Decisions as data

A decision request is a structured record: title, analysis, options (pros, cons, risk), recommendation, owner or eligible approvers, and status. The agent proposes it, the workflow waits on it, and the UI renders it. The response is stored and signalled.

---

## 7. Execution fabric

### 7.1 One fabric, specialised controllers

Agents and CI request isolated sandboxes, run commands, use a workspace, stream logs, publish artifacts, and consume quotas. CI follows a defined job graph. Agents choose tool calls dynamically inside policy. The fabric exposes primitives rather than assuming every task is a shell script.

```text
ExecutionRequest {
  tenantId, repoId, workspaceId?, kind, imageOrTemplate,
  commandOrEntrypoint, resourceLimits, networkPolicy,
  secretGrants, timeout, idempotencyKey
}
ExecutionResult { jobId, state, exitCode?, artifacts[], logRef }
```

### 7.2 Operations

| Operation            | Called by                         | Notes                                           |
| -------------------- | --------------------------------- | ----------------------------------------------- |
| createWorkspace      | Activity / agent coordinator      | Bound to tenant, repository, revision, template |
| startJob / ensureJob | Activity / authorised tool        | Idempotent; prevents duplicate sandboxes        |
| exec / runChecks     | Agent harness / CI controller     | Limited to the permitted workspace and policy   |
| streamEvents         | Web via event gateway             | Logs and status with bounded backpressure       |
| snapshot / restore   | Executor on checkpoint and resume | No dependency on keeping old compute alive      |
| cancel / terminate   | API → workflow → executor         | Best effort, enforced by a watchdog             |

### 7.3 CI

- Repository-defined checks run in the same pool, using images from trusted presets and a restricted configuration.
- Caches are reusable but scoped and integrity-protected across tenants.
- Outcomes are structured artifacts (failed test, assertion, file and line) so agents and reviewers do not parse giant logs.
- A push triggers a deterministic CI workflow. If it fails, policy may offer an agent repair run.

---

## 8. Git hosting

### 8.1 Storage

Bare repositories on persistent SSD, served by native Git. Physical paths use immutable IDs.

```text
data/git/
  7c/a1/7ca1...9d.git
  0e/43/0e43...f2.git

repositories: id | owner_id | name | storage_node_id | storage_key | visibility
```

Start with one storage node and a `storage_node_id` column. Add nodes later and route through an authenticated storage API. Each repository has a single authoritative writer.

### 8.2 Access flow

For the current milestone, humans initialise repositories through an authorised app command and browse through product read APIs. Public human clone/push and personal credentials are deferred. The flow below remains the direction for scoped agent access and later external clients; the private storage token never goes to a browser or sandbox.

1. A client connects over SSH or HTTPS.
2. The gateway authenticates the key or credential and resolves owner and name to an immutable repository ID.
3. The gateway checks read or write access, branch protection, quotas, and repository state.
4. The gateway invokes the native Git service on the authoritative node.
5. Push checks reject unauthorised ref changes. Accepted pushes enqueue a metadata refresh and CI triggers.

### 8.3 Protected merge

Merge rules (required approvals, code-owner approval, passing checks) are evaluated by the server. The agent cannot merge outside this path. UI approval is an input to the policy engine, not a replacement for it.

---

## 9. Data model

| Entity                                          | Core relationships                                             |
| ----------------------------------------------- | -------------------------------------------------------------- |
| User / Organisation / Team / Membership / Role  | Identity, tenant boundaries, approver roles                    |
| Project / Issue                                 | Intent, acceptance criteria, status, repository links          |
| Repository / Branch / PullRequest               | Git metadata and review workflow                               |
| AgentSession / AgentMessage                     | Conversation, tools, checkpoint references                     |
| WorkflowRun / ApprovalRequest / DecisionRequest | Durable task, approvers, policy, decision                      |
| CheckpointPolicy                                | Rules mapping work types to required checkpoints and approvers |
| Automation / AutomationRun                      | Trigger, schedule, budget, linked policy                       |
| ExecutionJob / Workspace                        | Sandbox allocation, image, job state, usage                    |
| Artifact / AuditEvent                           | Check results, logs, actor and decision history                |
| CostRecord                                      | Per session, job, task, team, and period                       |

### Events

- State changes are commands with idempotency keys.
- Domain events publish through a transactional outbox where PostgreSQL and delivery must agree.
- The streaming log and event layer is separate from durable workflow history.
- The attention queue is a read model derived from pending approvals, decisions, failed or blocked runs, and reviews, scoped by routing and role.

---

## 10. Teams, routing, and permissions

- Every approval and decision has an owner or an eligible approver set (person, role, or team).
- Policy rules specify required approver count and required roles. The policy engine evaluates received approvals against them.
- Claim and reassign are explicit commands with audit events.
- Escalation timers (Temporal timers) mark stale items and raise their queue priority.
- Every action is attributed to a human or an agent in the audit log.

---

## 11. Automations

- Triggers: issue events, schedules, repository events, run chaining, manual.
- Schedules use Temporal schedules or timers. Event triggers come from Git pushes, PR events, and CI results.
- Each automation references a checkpoint policy. The workflow it starts runs under that policy and cannot exceed it.
- Budget, concurrency, and period limits are checked before a run starts. A blocked start is recorded as "skipped" with a reason.
- Loop protection: runs started by an automation are tagged, and rules cannot match their own output without an explicit override.
- A global kill switch pauses all triggers.

---

## 12. Security and reliability

### Security

- Assume code, build scripts, Git hooks, artifacts, and agent output are untrusted.
- VM or microVM-class isolation for public multi-tenancy, with CPU, memory, disk, time, and network limits.
- Server-side enforcement of Git permissions, branch policy, and approval rules.
- Audit events for instructions, agent actions, approvals, branch changes, policy edits, and automation changes.
- Secret handling and log redaction. Retention and deletion rules before public sign-up.

### Reliability

- Idempotent operations with reconciliation after network failures.
- Cancellation and timeout semantics for every workflow, Activity, and job.
- Checkpoint before human waits and at bounded intervals.
- Quotas and queues for fairness across tenants.
- Verified backups and restore drills for repositories and PostgreSQL. Replication and failover come later.

---

## 13. Deployment topology

| Location         | Services                                          | Trust                                |
| ---------------- | ------------------------------------------------- | ------------------------------------ |
| App host         | API, Temporal workers, event gateway              | Trusted, stateless compute           |
| Execution pool   | Coordinator, runner daemons, per-job sandboxes    | Trusted supervisor; untrusted guests |
| Git storage host | Git gateway and storage on persistent SSD         | Restricted, stateful                 |
| Managed services | Temporal Cloud, PostgreSQL, S3-compatible storage | Durable platform state               |

A tight initial budget may colocate Git storage with the app host as a separate process and volume. It must not colocate untrusted execution there.

**Scale-out.** Scale the API and workers by task queue and traffic. Scale execution hosts by active sandboxes. Scale Git storage by repository placement and I/O. Add Git replication only after quantified availability needs and a fencing and failover design.

---

## 14. Frontend integration

The web app uses `packages/api` contracts through newfront’s type-only `AppRouterClient` export, the Better Auth browser client, shared UI/env packages, and the event gateway. It does not import server implementations, database code or privileged infrastructure clients.

| UI concept         | Backing data                                                         |
| ------------------ | -------------------------------------------------------------------- |
| Attention queue    | Read model of pending approvals, decisions, failed and blocked runs  |
| Decision view      | `DecisionRequest`                                                    |
| Plan review        | Plan artifact on the session plus an `ApprovalRequest`               |
| Agent session view | `AgentSession` messages, tool events (streamed), checkpoint metadata |
| Pipeline view      | `WorkflowRun` steps linked to sessions and jobs                      |
| CI view            | `ExecutionJob`, structured check artifacts                           |
| Review and merge   | `PullRequest`, checks, policy evaluation result from the server      |
| Agents overview    | Sessions and jobs joined with workflow state and cost                |
| Settings           | Policies, roles, members, automations, notification preferences      |

Reuse the current Ayumi shell, screens, themes, diff/file renderers and keyboard interactions, restructuring them into feature modules. Move shared interactive components into `packages/ui` and use Base UI for focus, keyboard, portal and dismissal behavior.

Production screens use authenticated queries and server-returned command outcomes. Where an API is not implemented, show an explicit unavailable or empty state with a reason for disabled actions. Typed fixtures remain available only through one opt-in demo switch, conform to the production contract, and cannot impersonate the signed-in user or submit production writes. Fixture types are not the authority for the backend contract.

Remove Forgejo’s OpenAPI client, generated types, token-injecting Vite proxy, Compose service and seed scripts during foundation migration. Preserve useful screen behavior through new contracts; no Forgejo compatibility layer is planned. Removing the dependency does not authorise deleting existing external data or volumes.

---

## 15. Open architecture questions

1. What are the exact semantics of workspace edits during a session: staged, on a temporary ref, or snapshot-only?
2. How are approvals evaluated: single approver, quorum, or role-based sets with ordering?
3. What is the policy model for agent tool permissions, such as network calls and dependency changes?
4. How are costs measured and enforced across model usage and sandbox time?
5. Where does the policy engine live long term: inside the API module or as a separate service?
6. How are conflicts handled when several agents change related files on separate branches?
