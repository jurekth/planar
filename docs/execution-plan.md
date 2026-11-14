# Execution backend plan

This document owns the design and staging of workflow execution. [architecture.md](../architecture.md) owns the invariants, [product.md](../product.md) owns product behaviour, and [workflow-ideas.md](../workflow-ideas.md) holds the data and responsibility model this plan implements.

## 0. Decisions

| Topic | Decision |
| --- | --- |
| Orchestration | Temporal everywhere, via one generic interpreter workflow. Locally: the Temporal CLI dev server (`temporal server start-dev`). Prod: a Temporal cluster or Cloud (hosting decided later). Only connection config differs. |
| Semantics | A pure, deterministic core (`packages/runtime`) that the Temporal workflow drives. |
| Swappable layer | Effect adapters chosen by env: agent runtime, CI runner, notifier, webhooks. |
| Agent harness | opencode, driven through `@opencode-ai/sdk` (server mode inside the sandbox). Pin the version. |
| Agent sandbox | Local Docker first. The prod provider is decided later, behind the same `AgentRuntime` port. |
| Model credentials | One deployment-level key per provider from env for now. BYOK (workspace-scoped keys) must stay possible later without changing the agent contract (§5.4). |
| Agent responsibility | Agents reason, read permitted context, edit isolated code candidates, and return typed results/proposals. Shared issue/project/PR changes are committed only by Action nodes. |
| PR model | Internal code-change (PR) objects over the internal git storage, required by first-class `code_change` references. External forges come later. |
| Milestone 1 | Engine plus scripted agents: the full run loop works end to end in the browser, and agent results are simulated and labelled. |

## 1. Seams

```
 apps/server (oRPC)                 apps/worker
 ──────────────────                 ───────────────────────────────────────────
 start / run-now  ─┐                Dispatcher: outbox → triggers → admission → start/signal
 cancel            ├─► Execution ─► Temporal client ──► Temporal (CLI dev server | cluster)
 checkpoint decide ┘    Gateway                              │
                                     Temporal worker:  interpretRun workflow
                                                        └─ @newfront/runtime (pure core)
                                                       activities → ports
                                                        ├─ AgentRuntime   scripted | opencode-docker | <prod tbd>
                                                        ├─ Actions        product services (issues, tags, code changes)
                                                        ├─ Git            existing CAS integrate
                                                        ├─ CiRunner       none | local-docker | remote
                                                        └─ Notifier / WebhookSender   log | live
```

| Concern | Dev ↔ prod | Mechanism |
| --- | --- | --- |
| What a graph means | identical | `packages/runtime` |
| Durability, timers, signals, retries | connection only | Temporal |
| Effects | simulated/local ↔ isolated/live | ports plus env-selected adapters |
| Events, triggers, admission, authorization | identical | product code in server/worker |

## 2. Data model for execution (from workflow-ideas)

### 2.1 Values and references

`WorkflowValueType` already supports primitives, objects, arrays, and the `issue`/`project`/`repository`/`agent` references. The changes:

- **Versioned references.** Reference values carry the version they were supplied at:
  - `{ kind: "issue", id, version }`
  - `{ kind: "project", id, revision }`
  - `{ kind: "repository", id }`
  - `{ kind: "agent", id }`
  
  Admission resolves a manual or trigger input to the current version and pins it. Downstream steps see that pinned version, never "latest".
- **`code_change` reference.** `{ kind: "code_change", id, repositoryId, baseRevision, headRevision }` points to an internal PR at exact revisions. Collections may span repositories in the same workspace.
- **Proposal types** are ordinary declared object schemas, e.g. `IssueCreateProposal` = `{ title, description, tagIds: string[] }`. The editor offers them as presets. They are not special runtime types.
- **Workflow result.** `graph.outputs` is the declared result schema, filled by End inputs. A successful run must supply values matching it. Status, logs, usage and step results are run metadata.
- **Optional fields** are not supported yet: every declared field stays required, as today. This is noted as a follow-up in §11.
- **Reference safety.** A reference resolves only inside the run's workspace. Every activity that dereferences one re-checks ownership. A data binding never grants write permission.

### 2.2 Snapshots agents see

The `read_issue` / `read_project` MCP tools return the snapshot **at the pinned version**. The issue table needs a history to make that possible: a new `issue_version(issue_id, version, title, description, status, tag_ids, …)` row is written atomically with each issue mutation. "Request newer context" is a separate, explicit tool (`read_issue_latest`), allowed only when the step grants it. It returns the newer version as a new reference, which the agent may include in its output. The pinned input is never mutated.

### 2.3 Agents propose, Actions commit

| Node | Can | Cannot |
| --- | --- | --- |
| Agent | read permitted context via MCP, use granted external tools, edit an isolated worktree, return typed outputs, ask for input | change issues/projects/tags/PRs, merge, publish |
| Action | validate a proposal + expected versions + current policy, apply it idempotently, return committed results as **new** versioned references | reason or call models |

The Action set grows to cover the delivery flow:

- `create_issues` (proposals → `issue[]`)
- `update_issue` (proposal with expected version)
- `add_tags` / `remove_tags` / `set_status` / `assign` / `delegate` / `comment`
- `open_pr` (candidate → `code_change`)
- `update_pr` (code_change + new candidate → new `code_change` version)
- `merge` (code_change → merged result)
- `ci`, `notify`, `webhook`

Action parameters can bind to data outputs as well as literals. For example, `open_pr.candidate` binds to an agent's `candidate` output, and `create_issues.proposals` binds to an agent's `issues` output. That makes Actions data consumers, which the domain node schema must support (Actions gain `inputs`).

### 2.4 Code candidates

An agent with write access to repositories works in a sandbox worktree. When it finishes, the runtime commits and pushes to a run-scoped ref `refs/ayumi/runs/{runId}/{attemptId}/{repoId}` and returns a typed `candidate` output: `array<{ repositoryId, baseRevision, revision }>`. Candidates are immutable. `open_pr`/`update_pr` turn a candidate into a code-change version; `merge` integrates it through the existing CAS `integrateRepository`.

### 2.5 Approvals

A checkpoint's `resultRevision` is a content hash of the exact proposal values and/or candidate revisions it guards. The interpreter recomputes the hash before the guarded Action runs. Any change invalidates the decision and reopens the checkpoint. Policies add mandatory checkpoints that workflows cannot remove, and workflows may add their own.

## 3. Pure interpreter core: `packages/runtime`

There is no IO, clock or randomness. The Temporal workflow is a thin loop around:

```ts
function initialState(version: WorkflowVersion, snapshot: RunSnapshot, runId): RunState;
function advance(state: RunState, input: RunInput): { state: RunState; commands: Command[] };

type RunInput =
  | { kind: "started" }
  | { kind: "activity_completed"; commandId; outcome; outputs; usage; receipt }
  | { kind: "activity_failed"; commandId; error: { retryable: boolean; reason } }
  | { kind: "timer_fired"; commandId }
  | { kind: "checkpoint_decided"; checkpointId; resultRevision; decision; actorId; body }
  | { kind: "event_received"; correlationKey; event }
  | { kind: "cancel_requested"; actorId }
  | { kind: "policy_changed"; effectivePolicies };

type Command =
  | { kind: "run_activity"; commandId; idempotencyKey; activity: ActivityRequest; retry; deadline }
  | { kind: "start_timer"; commandId; seconds }
  | { kind: "open_checkpoint"; checkpointId; checkpointKind; approvers; prompt; resultRevision; guarded: ValueSnapshot }
  | { kind: "await_event"; commandId; event; correlationKey; deadlineSeconds }
  | { kind: "cancel_activity"; commandId }
  | { kind: "finish"; state: "succeeded" | "failed" | "canceled" | "skipped"; result?: WorkflowValues; reason? };
```

The core owns:

- Outcome routing, and fan-out for Parallel.
- Join arrivals per branch activation, continuing once with `all`/`any`.
- `maxIterations` counters.
- Retry and deadline policy.
- Typed Conditions, extended to nested field paths over object outputs.
- Policy carry-forward: requirements can be added, never removed.
- Approval hash checks.
- Result-schema validation at End.
- Data resolution, which:
  - reads only the successful producer attempt in the current activation, and only after its output passed validation;
  - fails closed;
  - clears a node's prior outputs when it starts a new attempt;
  - reuses `@newfront/domain` availability analysis and `matchesWorkflowValue`, the single authoritative rule.

**Invalid output and retries.** An agent result that is missing, or does not match the step's output schema, fails the attempt with `invalid_output` and follows the failure route. There is no in-session correction loop for now; workflow-ideas.md describes bounded corrections as a later option. Two kinds of retry exist:

- **Agent retry**: a new attempt with a fresh session and fresh idempotency key, used only for infrastructure failures, under `LimitsSchema.retryAttempts`.
- **Effect retry**: a Temporal activity retry of an Action, which reuses the **same** idempotency key and is deduplicated by `effect_receipt`.

IDs are deterministic: `idempotencyKey = run:{runId}/node:{nodeId}/act:{activationId}/attempt:{n}`. Each `ActivityRequest` declares its write set (repo IDs plus base revisions, issue IDs plus expected versions) for admission and reservation.

## 4. Temporal layer

- **`interpretRun(runId)`** loads the pinned version and snapshot with an activity, then loops:
  - call `advance`;
  - map `run_activity` → `executeActivity`, `start_timer` → `sleep`, and `open_checkpoint`/`await_event` → `condition()` on signals with a deadline;
  - feed results back into `advance`;
  - call `projectRun` after each step.
  
  Temporal workflow ID = run ID, so start is idempotent.
- **Signals**: `checkpointDecided`, `eventReceived`, `cancelRequested`, `policyChanged`. The server commits the product mutation (decision + audit + outbox row) first, then the dispatcher delivers the signal, so nothing is lost between commit and signal. Handlers dedupe by checkpoint or event ID.
- **Projection**: the `projectRun` activity writes runs, attempts, checkpoints, receipts and logs to Postgres, which stays the product source of truth that APIs and UI read. Temporal owns orchestration history.
- **Versioning**: Temporal worker versioning for deploys. Runs record `core_version`, and semantic core changes keep old branches until those runs drain.
- **Cancellation and kill switch**: Temporal cancellation reaches activities, which call adapter `cancel`. A run is marked canceled only after each provider confirms its effect stopped; otherwise the receipt is `uncertain`. Effect activities check the workspace kill switch before acting.
- **Dev tooling**:
  - Temporal CLI dev server (UI on :8233, persisted with `--db-filename .temporal/dev.db`), started by `bun run dev:temporal`.
  - `bun run --cwd apps/worker replay <runId>` replays the history against the current worker code using Temporal's `Replayer`.

## 5. Agent execution

### 5.1 `AgentRuntime` port

```ts
interface AgentRuntime {
  readonly kind: "scripted" | "opencode-docker" | string;
  readonly simulated: boolean;
  run(ctx: ActivityContext, req: AgentInvocation, io: { heartbeat(e: AgentEvent): void; signal: AbortSignal }): Promise<AgentResult>;
  cancel(ctx: ActivityContext): Promise<"stopped" | "unknown">;
}
type AgentInvocation = {
  agent: AgentDefinition; step: AgentNode;           // step owns instructions + output schema
  inputs: WorkflowValues;                            // only explicitly bound values; no inherited history
  outputSchema: WorkflowField[];
  readRepos: RepositoryRef[]; writeRepos: { repositoryId; baseRevision }[];
  tools: { mcpServers: ExternalMcpRef[]; allowLatestContext: boolean };
  model: { provider: string; model: string }; budgetUsd: number; deadline: string;
};
type AgentResult =
  | { outcome: "success"; outputs: WorkflowValues; candidates: Candidate[]; usage; transcriptRef }
  | { outcome: "failure"; reason: "invalid_output" | "agent_failed" | "budget" | "deadline"; usage; transcriptRef }
  | { outcome: "input_requested"; prompt: string; usage; transcriptRef };   // → input checkpoint, then a new attempt with the answer bound
```

The activity validates `outputs` against `outputSchema` (and `candidates` against the declared write repos) before reporting success. Usage and cost come from harness events and are charged against the run budget.

### 5.2 Product tool surface: run-scoped MCP server

The worker serves one MCP endpoint per attempt, authenticated by a per-attempt capability token that expires at the deadline and is scoped to the run's workspace, read set and write repos. Tools:

- `get_inputs`: bound inputs with resolved snapshots
- `read_issue` / `read_project` / `read_code_change`: pinned versions
- `read_issue_latest`: only when granted
- `search_issues`: workspace read, permitted context only
- `set_output`: validated against the step's schema. Validation errors are returned to the agent, but the attempt fails if no valid output exists when the session ends.
- `request_input`

There are no product write tools; Actions own all shared writes. External MCP servers configured on the agent definition are attached alongside.

### 5.3 Adapters

- **`scripted`** (milestone 1). Two modes:
  - `fixture`: typed fixtures keyed by agent and step produce schema-valid outputs or failures after a delay.
  - `manual`: the activity waits, and a dev-only panel submits outcome and outputs, completing it through Temporal async activity completion. The submission goes through the same output validation.
  
  It never writes git. Attempts and receipts are `simulated: true` and the UI labels them "Simulated". Env validation refuses `scripted` in production.
- **`opencode-docker`** (milestone 2). One container per attempt from a pinned image containing `opencode`. Per attempt:
  1. Clone the read/write repos over the existing git-storage HTTP endpoint using the capability token.
  2. Start `opencode serve` bound to the container only.
  3. The worker drives it with `@opencode-ai/sdk`: create a fresh session, configure the provider/model and MCP servers (ours plus the agent's external ones), and send the prompt (agent instructions + step instructions + rendered inputs + output contract).
  4. Stream events to `run_log`, accumulate usage, and abort on cancel or deadline.
  5. If the session ends without a valid `set_output`, the attempt fails with `invalid_output`.
  6. Commit and push write-repo changes to run-scoped refs and return candidates.
  
  The image and opencode version are pinned. Containers have restricted egress and no storage admin credentials.
- **prod runtime**: the same driver against an isolated sandbox provider (decided later).

### 5.4 Model credentials (BYOK-ready)

Now: `AGENT_PROVIDER_KEYS` from env (deployment-level, e.g. `ANTHROPIC_API_KEY`). Agent definitions gain `model: { provider, model }`. A `CredentialResolver` port, `resolve(organisationId, provider) → secret`, is the only code that touches keys. Its `env` adapter ignores the workspace. The opencode driver injects the resolved key into one container's env for one attempt, and keys are never logged or projected.

BYOK later is a new `workspace-secrets` adapter (encrypted at rest, write-only API, audited) behind the same resolver. The agent contract does not change.

## 6. Actions and effects

Every activity receives `ActivityContext { organisationId, runId, idempotencyKey, capabilityToken }`. Before acting it re-checks membership, current policy, budget and kill switch (Temporal is not an authorization boundary). It reads and writes `effect_receipt(idempotency_key PK, kind, status: requested|succeeded|failed|uncertain, request, result, provider_ref, simulated)`.

- **Issue/tag/status/assign/comment/create_issues/update_issue** call the existing product services as system actor `workflow:{runId}`. Expected versions are checked: a stale version means the conflict outcome. Each call commits atomically with audit and outbox events, so tag-driven workflow chaining works through ordinary events. The return value is a new versioned reference.
- **Batch semantics** (`create_issues` and other collection actions): one transaction per item with a per-item idempotency key `{key}/item:{i}`. The Action returns `{ applied: Ref[], failed: { index, reason }[] }`. Its outcome is `success` only when every item applied, and `failure` otherwise, with the partial result still exposed as run metadata. A retry re-applies only the missing items.
- **Code changes**:
  - `open_pr` creates a `code_change` (internal PR) from a candidate.
  - `update_pr` appends a new head version; approvals bound to the old head are invalidated.
  - `merge` re-checks ancestry, current base, required checks/approvals, permissions and kill switch, then calls CAS `integrateRepository`. A CAS conflict takes the conflict/failure outcome. Multi-repo merges are recoverable per repo, and partial results stay visible with reservations held.
- **`ci`**: through `CiRunner`. `none` returns a typed `unsupported_action` failure, never success.
- **`notify` / `webhook`**: the `log` adapter writes to the run timeline as simulated. `live` adapters deliver and record receipts.

## 7. Events, triggers, admission (engine-independent)

1. **Outbox dispatcher** (worker): claims `outbox_event` rows (`SKIP LOCKED`) and sets `delivered_at`. The envelope gains `correlation_id`, `causation_id`, `subject` and `causal_depth`.
2. **Trigger matching**: active triggers are evaluated with `matchesIssue` against the event's issue snapshot (tag events carry the resulting version and tags).
3. **Delivery dedupe**: `trigger_delivery(trigger_id, event_id) UNIQUE` with outcome `admitted | filtered | rejected_loop | rejected_budget | waiting_capacity | failed`, shown in activity.
4. **Admission** (one transaction):
   - resolve the version, then re-validate the definition and policies;
   - pin input references to current versions;
   - compute effective policies and the write set;
   - check concurrency, budget, causal depth and the chain run budget;
   - insert the run + snapshot + audit + outbox `run_admitted`.
   
   If capacity is short, the run stays `pending` with a `block_reason`.
5. **Start**: `run_admitted` → `client.workflow.start(interpretRun, { workflowId: runId })`. Manual start and run-now enter at step 4 and return `{ kind: "admitted", runId }` only after the row exists.
6. **Schedules**: a Temporal Schedule per schedule trigger emits `schedule` events with occurrence identity `(triggerId, scheduledAt)`, unique-deduped.
7. **Chaining**: `run_finished`/`run_failed` re-enter the outbox, carrying depth and budget forward. Finishing a workflow never changes issue status implicitly.

## 8. Composition and configuration

```
EXECUTION_ENGINE     = disabled | temporal            # disabled → typed unavailable responses
TEMPORAL_ADDRESS     = 127.0.0.1:7233
TEMPORAL_NAMESPACE   = default
TEMPORAL_TLS_*       = (prod only)
AGENT_RUNTIME        = scripted | opencode-docker | …
SCRIPTED_AGENT_MODE  = fixture | manual
OPENCODE_IMAGE       = pinned image ref
ANTHROPIC_API_KEY …  = deployment-level provider keys (CredentialResolver: env)
CI_RUNNER            = none | local-docker | remote
NOTIFIER / WEBHOOKS  = log | live
```

- `packages/env` validates combinations. `scripted` and `log` are refused in production, and `temporal` requires an address.
- A new **`apps/worker`** holds the composition root: Temporal worker, activities, adapters, dispatcher and MCP endpoint. **`apps/server`** gets a thin `ExecutionGateway` (admission + Temporal client + signal enqueue).
- `ExecutionUnavailableSchema` becomes `ExecutionCapabilitySchema`: `{ kind: "available", agentRuntime, simulated }` or `{ kind: "unavailable", reason: "execution_disabled" | "worker_unreachable" }`. Per-action `unsupported_action` reasons are attempt failures, not capabilities.
- Dev scripts:
  - `bun run dev:temporal` runs `temporal server start-dev --db-filename .temporal/dev.db`. Requires the Temporal CLI; README documents the install.
  - `bun dev` starts web, server and worker.

## 9. Schema changes (clean schema; dev DB recreated)

- `issue_version` (history for pinned snapshots); `project` gains a revision.
- `workflow_run` gains:
  - `core_version`, `block_reason`, `spend_usd`, `result jsonb`;
  - `correlation_id`, `causation_event_id`, `causal_depth`.
- `workflow_node_attempt` gains:
  - `activation_id`, `idempotency_key UNIQUE`;
  - `simulated`, `transcript_ref`, `candidates jsonb`.
  
  It becomes unique on `(run_id, node_id, activation_id, attempt)`.
- `workflow_checkpoint` gains `guarded jsonb`, `decision_body`, `invalidated_at`.
- New tables:
  - `code_change(id, organisation_id, repository_id, number, title, state)`;
  - `code_change_version(code_change_id, version, base_revision, head_revision, created_by_run)`;
  - `effect_receipt`, `trigger_delivery`, `resource_reservation`;
  - `run_log(run_id, attempt_id, seq, kind, payload)`.
- `outbox_event` gains `correlation_id`, `causation_id`, `causal_depth`, `claimed_until`.
- Domain:
  - `code_change` joins the value types, and reference values carry versions.
  - Agent steps gain `tools`.
  - Agent definitions gain `model` and `mcpServers`.
  - Actions gain `inputs`; `create_issues` and `update_issue` are added.

## 10. Frontend

- Start/Run now navigates to the run.
- The run timeline shows steps, attempts, outputs, candidates, receipts and the streamed transcript.
- Checkpoints show the exact guarded proposal or candidate diff, with decide and cancel.
- Code-change (PR) view.
- Trigger delivery outcomes in activity.
- A "Simulated" label on scripted/log results.
- A dev-only panel to complete manual scripted agents, plus a link to the Temporal UI.

These follow the AGENTS.md Linear reference and browser-verification rules. The closest Linear references are the issue activity timeline, agent session view and PR/diff surfaces.

## 11. Phases

1. **Milestone 1: engine + scripted agents.**
   - `packages/runtime` core.
   - Domain changes from §9 needed for execution: versioned refs, Action inputs, `create_issues`.
   - Schema.
   - `apps/worker` with the Temporal worker, `interpretRun` and projection.
   - `dev:temporal`.
   - Manual start/run-now admission, cancel, checkpoint signals with approval hashing, Wait (duration/event).
   - Issue/tag/status/comment/create_issues Actions.
   - Scripted agent (fixture/manual) with MCP-shaped output validation, and the log notifier.
   - Run UI.
   
   Verification: type check, lint, browser walk-through, Temporal replay of recorded histories.
2. **Event dispatch**: dispatcher, trigger matching and dedupe, causation and budgets, Temporal Schedules, chaining, capacity waits.
3. **Real agents**:
   - `opencode-docker` runtime via `@opencode-ai/sdk`;
   - run-scoped MCP server, capability tokens, `CredentialResolver` (env);
   - run-scoped candidate refs, transcripts and spend.
4. **Code changes**: `code_change` model and UI, `open_pr`/`update_pr`/`merge` over CAS, reservations, approval invalidation on new heads.
5. **CI**: `CiRunner` local-docker for the `ci` action and `cicd.start`/`deploy`.
6. **Production**: prod Temporal connection and worker deployments, prod sandbox runtime, live notifier/webhooks, kill switch, `uncertain`-receipt reconciliation UI.
7. **Later**: bounded output corrections, BYOK via the workspace-secrets resolver, external forges, collection iteration (§12), optional fields, `LogStore` on object storage.

## 12. Open questions

1. **Collections.** Proposal: milestone 1 supports only "one agent receives the collection". Item iteration would be a structured `ForEach` region (like Parallel/Join, with bounded concurrency and per-item results). Undecided.
2. **Editor presentation** of proposal schemas and Action inputs (schema presets, nested field pickers). Needs a design pass with Linear and the Blueprint references.
3. **Schema evolution**: how optional values and changed output schemas affect existing bindings on draft edit (publication already blocks invalid bindings).
4. **Prod Temporal hosting** (Cloud vs self-hosted) and the **prod sandbox provider**.
5. **Testing**: the pure core and Temporal replay are the highest-value places for automated tests. Adding any needs explicit authorization under the no-testing rule.
