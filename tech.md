# Technology

**Stack, tooling, repository rules, and delivery plan** · Working draft v0.3 · 9 November 2026

This document holds the technology choices. The product is in `product.md`; system structure and boundaries are in `architecture.md`. Previews and deployments are out of scope.

The 10 November milestone scope uses in-app Bun/TypeScript template initialisation. Public human Git access and personal credentials are deferred; the native storage boundary and scoped internal access for execution remain required. `IMPLEMENTATION_PLAN.md` records the current delivery sequence.

---

## 1. Baseline

| Area           | Choice                                                      | Notes                                                            |
| -------------- | ----------------------------------------------------------- | ---------------------------------------------------------------- |
| Language       | TypeScript, strict                                          | Across all product services                                      |
| API            | Hono + oRPC                                                 | Contract-first; portable across runtimes                         |
| Frontend       | React + TanStack (Router, Query)                            | Base UI primitives; existing Ayumi design on central tokens      |
| Database       | PostgreSQL + Drizzle                                        | Product metadata and transcripts                                 |
| Orchestration  | Temporal Cloud; self-hosted workers                         | Durable workflows, signals, timers                               |
| Git            | Native Git binaries, bare repositories                      | Persistent SSD-backed storage                                    |
| Execution      | Dedicated coordinator + isolated ephemeral sandboxes        | Shared by agents and CI                                          |
| Object storage | S3-compatible                                               | Logs, artifacts, snapshots, transcripts                          |
| Monorepo       | Bun workspaces + Turborepo                                  | Reuse newfront; enforce import boundaries with lint              |
| Authentication | Better Auth email/password                                  | Reuse newfront session, adapter, protected routes and procedures |
| Runtime        | Node.js LTS for Temporal workers and Node-specific services | Bun as package manager first                                     |

The existing `../newfront` repository is the implementation baseline: reuse its Bun workspace structure, Turborepo tasks, TypeScript configuration, contract-first layering, Better Auth setup, Drizzle migrations, typed oRPC client, and feature barrels. Extend that foundation for this product. Do not create every service on day one. The current Ayumi UI supplies the product presentation; its Forgejo backend is retired.

### Runtime policy

- Bun manages workspaces and packages. Production runtime on Bun is conditional on a Node/Bun compatibility CI matrix.
- Temporal workers run on Node.js LTS.
- Hono and oRPC stay portable so the API can run on either runtime.

---

## 2. Frontend stack

| Concern          | Approach                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Routing and data | TanStack Router and Query against typed oRPC clients                                      |
| Styling          | Central design tokens (CSS variables or Tailwind config); no one-off hex values           |
| Components       | Base UI-backed shared primitives in `packages/ui`, styled with Ayumi tokens               |
| Icons            | Open-source set (Lucide or Phosphor) matched to the design language                       |
| Code and diffs   | Dense monospace, virtualised for large diffs                                              |
| Command palette  | Global Cmd+K with product actions                                                         |
| Graph view       | Read-only pipeline graph; library chosen for bundle size and licence; lazy-loaded         |
| Realtime         | Event gateway over SSE or WebSocket for logs and status; kept separate from durable state |
| Mocking          | Isolated typed fixtures; off by default; behind a single switch                           |

Frontend rules:

- Reuse existing Ayumi screens and styles. Routes become thin adapters over `apps/web/src/features/<feature>/index.ts` barrels.
- Consolidate both repos’ primitives in `packages/ui`. Base UI owns interactive behavior such as dialog focus, menus, tooltips, selects and tabs; retain semantic HTML for ordinary content and layout.
- Preserve current light/dark themes and density. Base UI is the behavior foundation, not a replacement visual theme.
- Reuse newfront’s Better Auth client, session query/cache, login forms and authenticated route layout. Production identity always comes from the session.

- Optimistic updates only for local presentation state. Server-enforced results (merge, approval) are shown as returned by the server.
- Keyboard operation is a requirement for the attention queue, review, and the command palette.
- Large lists and logs are virtualised.
- Disabled actions always explain why.

---

## 3. Backend stack

### API

- Hono transport; oRPC routers per feature module.
- Zod schemas and oRPC contracts in `packages/api`, importing only `packages/domain` among workspace packages. Contracts import neither the database nor agent SDKs.
- Implement contracts in `apps/server`; use feature-local router, service, repository, and tests as features grow. Newfront’s todo handler is a small example, not the product’s domain layer. No direct SQL in product transport handlers.
- Keep newfront’s `AppRouterClient` export at `@newfront/server/orpc` and oRPC TanStack Query options for requests and cache keys. The web import is type-only; server runtime code never enters the browser.
- Reuse `packages/auth`, `packages/env`, `packages/db`, and `packages/config`; add tenant membership and service authorisation beyond the starter’s per-user todo isolation.
- Use PostgreSQL/Drizzle through a `pg` pool for interactive transactions, actor row locks, atomic idempotency records and audit/outbox writes. This replaces the starter’s Neon HTTP adapter; see [the bootstrap decision](docs/decisions/0002-transactional-workspace-bootstrap.md). Hosting remains configurable through `DATABASE_URL`.
- Authorisation checked in services, not only at the edge.

### Orchestration

- Temporal workflow definitions are deterministic. They do no network I/O, database access, LLM calls, or process spawning.
- Activities own all side effects and must be idempotent.
- Signals deliver human feedback; Updates validate and acknowledge input; Queries read state.
- Workflow payloads stay small (IDs, enums, compact results). Large content goes to PostgreSQL or object storage.
- Use Continue-As-New for long-lived workflows.

### Git

- Native Git binaries serve fetch, clone, and push. SSH delegates to upload-pack and receive-pack under restricted authorisation. HTTPS is built around `git-http-backend`.
- Do not reimplement the Git object database or wire protocol in TypeScript.
- Immutable repository IDs for physical paths. Public names are metadata.
- Pre-receive checks enforce branch protection server-side.

### Execution

- A shared `ExecutionRequest` / `ExecutionResult` contract for agents and CI.
- Strong guest isolation (microVM-class for public multi-tenancy), with CPU, memory, disk, time, and network limits.
- Snapshot and restore so a session survives hardware restarts.

### Agent runtime

- Bounded segments: a run of model and tool interactions that ends on completion, human intervention, a resource limit, or a checkpoint.
- Resumption rebuilds the agent from persisted messages, the saved plan, and a workspace revision.
- Tool access is scoped by capability tokens and policy.

---

## 4. Monorepo layout

```text
apps/
  web/             # Existing Ayumi UI; newfront routing/auth/client patterns
  server/          # Hono transport + oRPC implementations and feature services
packages/
  domain/          # Zod value schemas, branded IDs, pure policies
  api/             # oRPC contracts; imports domain only
  db/              # Drizzle schema, migrations, database adapter
  auth/            # Better Auth email/password; imports db and env
  env/             # Validated server/browser environment variables
  ui/              # Base UI primitives + consolidated Ayumi tokens
  config/          # Shared TypeScript and tooling configuration
# Add only when the corresponding slice is implemented:
apps/
  orchestrator/    # Temporal workers (Node LTS)
  executor/        # Trusted execution coordinator
  runner/          # Host supervisor / sandbox API
  agent/           # Agent harness bundled into sandbox images
  git-storage/     # Native Git storage and gateway entry points
packages/
  git/             # Git adapter/client boundary
  execution/       # Shared job/workspace protocols
  workflows/       # Deterministic Temporal definitions
  agent-runtime/   # Session, checkpoint, tool abstractions
docs/decisions/
product.md  tech.md  architecture.md  IMPLEMENTATION_PLAN.md
AGENTS.md  turbo.json  bun.lock  tsconfig.json
```

Keep newfront’s existing names: `apps/server` is the product API service and `packages/api` is the contracts package. Do not introduce parallel `apps/api` or `packages/contracts` directories. Keep the `@newfront/*` package namespace during migration to minimise import churn; product branding remains Ayumi.

---

## 5. Rules for AI-generated code

1. Contracts before implementation.
2. Domain logic imports no Hono, Temporal SDK, Git process APIs, or frontend libraries.
3. Temporal workflows contain no side effects.
4. External systems sit behind typed adapters with idempotent operations and explicit errors.
5. Enforce package/import boundaries through lint rules and CI. Turborepo schedules checks; it does not enforce architecture.
6. Every change passes one canonical validation command: format, lint, types, tests, and contract compatibility.
7. Frontend code uses design tokens only, with no magic numbers.
8. No secrets, tokens, or database credentials in sandbox-visible configuration.

---

## 6. Data and identifiers

Stable IDs across product and infrastructure: `issueId`, `sessionId`, `workflowId`, `workspaceId`, `jobId`, `repoId`, `prId`.

Authoritative owners of state:

| State                                              | Owner                                  |
| -------------------------------------------------- | -------------------------------------- |
| Workflow transitions, timers                       | Temporal history                       |
| Issues, permissions, review decisions, session IDs | PostgreSQL                             |
| Conversation and tool messages                     | PostgreSQL / object storage            |
| Job status, logs, heartbeats                       | Execution service + log storage        |
| Workspace files and revisions                      | Git, sandbox snapshots, object storage |

State changes are explicit commands with idempotency keys. Domain events use a transactional outbox where PostgreSQL and event delivery must agree. High-volume logs and model tokens never go into Temporal history.

---

## 7. Quality, security, and operations

### Security

- Treat source code, build scripts, Git hooks, artifacts, and tool output as untrusted.
- Short-lived, narrowly scoped capability tokens for agents. Never expose database credentials, runner-host credentials, or Temporal task tokens to a sandbox.
- Enforce Git permissions and merge policy server-side, independent of model reasoning or UI approval.
- Audit events for instructions, agent actions, approvals, branch changes, and policy edits.
- Retention and deletion rules before public sign-up.

### Reliability

- Idempotent `ensureJob`, `createRepo`, and related operations with reconciliation.
- Defined cancellation and timeout semantics per workflow, activity, and job.
- Checkpoint before every human wait and at bounded intervals.
- Quotas and queues for tenant fairness.
- Tested backup and restore for repositories and PostgreSQL.

### Observability

Monitor Temporal queue latency, workflow failures, runner allocation time, agent cost per task, Git errors, and queue-to-decision latency (how long humans wait on agents and agents wait on humans).

### Testing

- Unit tests for domain logic and policy evaluation.
- Contract tests for oRPC schemas.
- Workflow replay tests for Temporal determinism.
- Restart tests: kill a worker or sandbox mid-session and assert no loss of decisions or context.
- Duplicate-submission tests for idempotency.
- Frontend: component tests per state, keyboard-flow tests for the queue and review, visual checks against design tokens.

---

## 8. Delivery plan

| Phase                 | Deliverable                                                                                   | Acceptance test                                            |
| --------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 0. Skeleton           | Newfront workspace, reused auth/database/contracts, Base UI tokens and shell; Forgejo removed | One command runs all checks; boundary violations fail CI   |
| 1. Native Git         | Private bare repo, SSH clone/push, file and commit browsing                                   | A user can push and browse commits                         |
| 2. Agent execution    | Issue → sandbox session → edit → test → patch                                                 | Change persisted; test result attached                     |
| 3. Human loop         | Approval and feedback pause and resume through Temporal; attention queue, decisions, plans    | A worker or sandbox restart loses no decision or context   |
| 4. Review and CI      | PR diff, structured checks, code-owner approval, protected merge                              | Review is auditable; merge is blocked unless policy passes |
| 5. Teams and policies | Routing, roles, approver gating, checkpoint policies                                          | A restricted user cannot approve gated work                |
| 6. Automations        | Triggers, schedules, budgets, origin badges, bulk approval, kill switch                       | Scheduled run lands in the queue under policy              |

---

## 9. Risks and validation

| Risk                      | Position                                               | Validation                                             |
| ------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| Agent execution semantics | Bounded segments with durable checkpoints              | Interrupt and restore a session with uncommitted edits |
| Temporal integration      | Workflows for control, Activities for effects          | Duplicate submission and callback idempotency tests    |
| Git storage               | Single writer per repository; placement-ready metadata | Backup/restore drill; push authorisation proof         |
| Sandbox security          | Strong isolation; minimal credentials                  | Threat model; tenant-escape test                       |
| Bun in production         | Package manager first                                  | Node/Bun CI matrix                                     |
| Runner language           | Start in TypeScript behind an RPC boundary             | Profile memory, process handling, network safety       |
| Agent cost                | Budgets and visibility per task and team               | Cost accounting tests; budget enforcement tests        |
| Managed dependencies      | Temporal Cloud, managed DB, object storage             | Cost and regional availability review                  |

---

## 10. References

- Temporal: https://docs.temporal.io/temporal
- Temporal TypeScript guide: https://docs.temporal.io/develop/typescript
- Signals, Queries, Updates: https://docs.temporal.io/encyclopedia/workflow-message-passing
- Worker best practices: https://docs.temporal.io/best-practices/worker
- Git HTTP backend: https://git-scm.com/docs/git-http-backend
- oRPC contract-first: https://orpc.dev/docs/contract-first
- Repository baseline: `../newfront/AGENTS.md` and `../newfront/README.md`
- Bun isolated installs: https://bun.sh/docs/pm/isolated-installs
