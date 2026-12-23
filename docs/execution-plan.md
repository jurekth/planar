# Execution backend plan

This document owns the design and staging of workflow execution. [architecture.md](../architecture.md) owns the invariants, [product.md](../product.md) owns product behaviour, and [workflow-ideas.md](../workflow-ideas.md) holds the data and responsibility model this plan implements.

## Status

Milestone 1 (§11.1) is implemented:

- `packages/runtime` core, with targeted tests (§13).
- `apps/worker`: `interpretRun`, activities, projection, outbox dispatcher, scripted agent (fixture and manual), log notifier and webhooks, CI `none`.
- Admission, cancel and checkpoint decisions in `apps/server`.
- `issue_version` history and the §9 schema.
- Domain changes: versioned references, `code_change`, `OutputRef.path`, bindable Action parameters, `create_issues`/`update_issue`, `for_each`, checkpoint review values, agent `tools`/`model`/`mcpServers`.
- Structured For each, Repeat, and Parallel enclosures with distinct entry/completion boundaries, ordered typed result collection, item-local execution state, and an editable coordinator → workers → integration starting pattern.
- Run UI, and replay fixtures in `apps/worker/tests/histories`.

Stage 2 (event dispatch, §7) is implemented:

- The dispatcher routes `issue.created`, `issue.tag.added`/`removed`, `issue.status.changed`, `run.succeeded`/`run.failed` and `trigger.scheduled` to active triggers (`apps/worker/src/triggers.ts`). The filter is matched against the issue at the version the event produced; events without an issue are not filtered. Each considered trigger gets one `trigger_delivery` row with its outcome and reason, committed with the admissions and the outbox `delivered_at`. Rejected and failed deliveries also appear in activity.
- Admission has one implementation, `admitRun` (`apps/server/src/features/execution/run-lifecycle.ts`), shared by manual starts and trigger deliveries. Triggered runs act for the trigger's **owner**, recorded as `origin.actorId`; an active trigger needs an owner, and only manual triggers can start workflows with parameters. The `create_issue` target creates the issue as the run's first effect, in the admission transaction.
- **Causation:** events committed by a run's Actions carry the run's `correlation_id` and `causal_depth`; a triggered run sits one level deeper than its event. Depth over 8 is `rejected_loop`, and more than 50 runs in one chain is `rejected_budget`.
- **Capacity:** runs share a `capacity_key` (`trigger:{id}`, or `workflow:{id}` for manual starts) and its `limits.concurrency`. A run over the limit is admitted as `pending` with block reason "Waiting for capacity" and no `run.admitted`. `settleRun` runs once, in the projection that commits a final state, emits `run.{state}` and starts the oldest waiting runs. Cancelling a waiting run ends it directly.
- **Schedules:** one Temporal Schedule per active schedule trigger (`trigger-{id}`), reconciled on configuration events and at worker start (`apps/worker/src/schedules.ts`). Each occurrence runs `scheduledTrigger`, which records `trigger.scheduled` under an ID derived from the trigger and `TemporalScheduledStartTime`, so repeats dedupe. Day-of-week fields are expanded with Sunday as 0, because Temporal drops 7 from ranges.

Stages 3 to 5 are not started. Repository push, PR and CI events have no producers until those stages, so their triggers never fire. Chain spend budgets and repository write-set reservations are not built.

Implementation notes that refine this plan:

- **The server never talks to Temporal.** It commits the product change together with an outbox row (`run.admitted`, `run.cancel_requested`, `checkpoint.decided`, `scripted_agent.submitted`), and the worker's dispatcher starts or signals the workflow. Execution capability is reported from worker heartbeats (`execution_worker`), so a stopped worker reads as `worker_unreachable`.
- **Issue Actions target the run's issue by default** (`issue: { kind: "literal", value: "run_issue" }`), or a bound issue reference, for example a For each `item`. The run's issue advances only through versions its own Actions commit.
- **Checkpoints guard their review values**, which are bound inputs on the checkpoint step. Before an Action that reads a guarded producer runs, the interpreter recomputes the hash. If the content changed, it invalidates the approval and reopens review at that checkpoint.
- **Issue reference fields** are `title`, `status`, `tags`, `assignee` (`""` when unassigned), `projects` (issues can belong to several) and `version`.
- **PR contracts:** Create PR binds `candidate` to the Code candidates output shape and returns a `codeChange` reference. Update PR binds that reference and a new candidate list, returning its new version. The editor labels `code_change` as Pull request; it denotes an existing PR, not an isolated code candidate. These effects still return `unsupported_action` until stage 4.
- **Removing a wire from a bindable parameter restores the parameter's default fixed value**, not the previous one.
- **Not yet built:**
  - the kill switch (stage 6);
  - repository write sets in the snapshot (stage 3; `resources` is empty);
  - the dedicated editor field-tree picker (paths are offered in the source picker instead);
  - the "End run as failed" pin shortcut.

## 0. Decisions

| Topic | Decision |
| --- | --- |
| Orchestration | Temporal everywhere, via one generic interpreter workflow. Runs on the Temporal CLI dev server (`temporal server start-dev`). |
| Semantics | A pure, deterministic core (`packages/runtime`) that the Temporal workflow drives. |
| Swappable layer | Effect adapters chosen by env: agent runtime, CI runner, notifier, webhooks. |
| Agent harness | opencode, driven through `@opencode-ai/sdk` (server mode inside the sandbox). Pin the version. |
| Agent sandbox | Local Docker, behind the `AgentRuntime` port. |
| Model credentials | One deployment-level key per provider from env for now. BYOK (workspace-scoped keys) must stay possible later without changing the agent contract (§5.4). |
| Agent responsibility | Agents reason, read permitted context, edit isolated code candidates, and return typed results/proposals. Shared issue/project/PR changes are committed only by Action nodes. |
| PR model | Internal code-change (PR) objects over the internal git storage, required by first-class `code_change` references. External forges come later. |
| Loops | Built only from explicit workflow nodes: a back edge bounded by `maxIterations`, or a `for_each` node over a collection (§3.1). Nothing iterates implicitly: data wires never fan out over items, and an agent given a collection receives it as one value. |
| Scope | Local development only. Production infrastructure (hosted Temporal, remote sandboxes, live providers, credential storage) is out of scope; the ports leave room for it. |
| Testing | Minimal and targeted (§13): the pure core and Temporal replay. Nothing broad. |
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
                                                        ├─ AgentRuntime   scripted | opencode-docker
                                                        ├─ Actions        product services (issues, tags, code changes)
                                                        ├─ Git            existing CAS integrate
                                                        ├─ CiRunner       none | local-docker | remote
                                                        └─ Notifier / WebhookSender   log | live
```

| Concern | Swappable? | Mechanism |
| --- | --- | --- |
| What a graph means | no | `packages/runtime` |
| Durability, timers, signals, retries | no | Temporal (CLI dev server) |
| Effects | yes: simulated ↔ real local | ports plus env-selected adapters |
| Events, triggers, admission, authorization | no | product code in server/worker |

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
- `maxIterations` counters and `for_each` activation state (queued items, active item scopes, and ordered results).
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

### 3.1 Loops

Loops exist only as explicit graph structure. There are two forms:

- **Back edge**: any route that returns to an earlier step (e.g. a review step whose `changes_requested` route leads back to the agent). Every cycle needs `maxIterations`, which the validator already enforces. The counter survives retries.
- **`for_each` node**: iterates over a collection with bounded concurrency.
  - **Input:** `items` bound to an array output.
  - **Outcomes:** entry has `item` (enter the body); its paired `loop_end` boundary has `done` and `failure`. No edge returns to the entry.
  - **Data outputs:** entry publishes `item` (the element type) and `index` inside the body. The completion boundary owns the named `inputs` to collect, and publishes `results` after `done`, a list of those objects.
  - **Body:** starts at the entry’s item route and finishes at its paired `loop_end`, referenced by `endId`. It cannot return to the entry, be entered from outside, or escape through another block’s completion. Global End nodes can still explicitly end the run.
  - **Concurrency:** `concurrency` is 1–256 active items per activation; 1 runs sequentially. Items are dispatched in input order, and completed items release slots for queued items. Each item owns its outputs, attempt/loop counters, approvals, and current issue reference; nested Parallel branches share only their own item’s scope. Nested collections have their own controllers and limits.
  - **Bound:** collection length is capped at 1,000 and `maxIterations` can impose a smaller item limit. This limit and the concurrency limit have different purposes. Run deadlines, cancellation, and spend tracking still apply. Workspace-wide admission/capacity limits remain stage 2 work.
  - **Data visibility:** body outputs are visible only inside their own item. Completion `inputs` bind named fields to outputs guaranteed on every successful arrival. Results are collected once per item in input order, regardless of completion order; an empty list produces `results: []` at completion. After `done`, only the collected results remain available, never individual item/index/body outputs. A downstream integration agent can consume the typed results list.
  - **Failure:** a body may recover, reach an explicit End, or arrive at completion through a failure outcome. Failed completion stops queued items, drains already-active siblings, and takes the boundary’s failure route without publishing partial successful results. An explicit End still stops the whole run and cancels siblings. No item can reuse another item’s output.

**Repeat (`loop`):** uses the same entry/body/`loop_end` structure, sequentially. `maxIterations` is required. The body receives `index` and an explicit `previous` list of completed iteration results. Completion optionally reads a boolean `until` binding: true finishes, false starts the next iteration, and a still-false condition at the limit takes failure. Without `until`, it runs the configured number of iterations. A failed body arrival takes failure.

No other mechanism iterates: there is no implicit per-item scheduling from data wires, and agents receive collections as single values. Batch Actions such as `create_issues` apply an input collection as one effect with per-item results (§6). That is not a workflow loop.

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
  - New `for_each` node kind (§3.1), with validator and editor support.
  - `OutputRef` gains `path`; Action parameters become `literal | bound`; reference kinds declare their typed snapshot fields (§12). All shared by validation, editor and interpreter.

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
   - Domain changes from §9 needed for execution: versioned refs, Action inputs, `create_issues`, `for_each`.
   - Schema.
   - `apps/worker` with the Temporal worker, `interpretRun` and projection.
   - `dev:temporal`.
   - Manual start/run-now admission, cancel, checkpoint signals with approval hashing, Wait (duration/event).
   - Issue/tag/status/comment/create_issues Actions.
   - Scripted agent (fixture/manual) with MCP-shaped output validation, and the log notifier.
   - Run UI.

   Verification: type check, lint, the minimal core and replay tests (§13), and a browser walk-through.
2. **Event dispatch**: dispatcher, trigger matching and dedupe, causation and budgets, Temporal Schedules, chaining, capacity waits.
3. **Real agents**:
   - `opencode-docker` runtime via `@opencode-ai/sdk`;
   - run-scoped MCP server, capability tokens, `CredentialResolver` (env);
   - run-scoped candidate refs, transcripts and spend.
4. **Code changes**: `code_change` model and UI, `open_pr`/`update_pr`/`merge` over CAS, reservations, approval invalidation on new heads.
5. **CI**: `CiRunner` local-docker for the `ci` action and `cicd.start`/`deploy`.
6. **Later, not planned now**: production infrastructure (hosted Temporal, remote sandboxes, live notifier/webhooks, credential storage/BYOK), kill-switch UI and `uncertain`-receipt reconciliation, external forges, bounded output corrections, optional fields, log storage.

## 12. Editor and binding decisions

- **Output types**: steps define outputs in a field-tree editor in the inspector. Each field is a dense row: name and type picker, where object and list types expand into nested rows. "Insert preset" adds ready-made, editable trees such as Issue proposals or Code candidate. There are no named workspace types for now.
- **Nested values**: nodes show only top-level output pins. A binding stores `{ nodeId, output, path }`, and after connecting, the inspector offers a field picker for the path. Data availability and type checks resolve the path's type. `OutputRef` gains an optional `path: string[]`, and output Conditions use the same path.
- **Parallel work setup:** New workflow → Start with → Parallel agent work creates an editable coordinator, worker loop, integration agent, and failure routes. For each entry exposes Work items, Execution, Concurrent items, and Item limit. Its completion boundary exposes Collected fields. Add body step wires the body’s inputs, success/failure completion routes, and a result field. Repeat additionally exposes a finite limit and a boolean stopping condition at completion. Parallel offers Add branch step, wiring both outcomes to its paired Join. Agent/model choices and repository admission remain explicit; the pattern does not grant capabilities.
- **Structured enclosures on the canvas:** For each, Repeat, and Parallel have persistent boxes around their entries, bodies, and completion boundaries. Execution and data run left to right through the box; no collector wire points back to the entry. Dragging the box header moves its owned steps. Nested boxes are measured inside their parents. Boundaries cannot be independently deleted; deleting a block removes its body and clears affected external bindings. The inspector links entries to their completion settings.

- **Schema edits in drafts**: when a producer's output changes, bindings that no longer resolve stay in the draft and show as broken wires. Their reason appears in the problems popover with "Remove binding" and "Choose field…" actions, and they block publication. Published versions are immutable, so runs are unaffected. Fields have no stable IDs, so a rename breaks a binding like a removal does.

- **Several End nodes**: a workflow may have any number of End nodes, of any outcome. This is already allowed by the model and validator; the plan makes it the intended pattern. Each failure path gets its own small `End (failed)` placed next to it, instead of routing everything to one shared failure End.
  - In the interpreter, reaching any End finishes the run with that End's outcome. Only `succeeded` Ends supply the workflow result.
  - Inside a Parallel branch, End stays forbidden, because branches must reach their Join. Inside a For each body, an End is allowed and finishes the whole run.
  - Editor: dragging a failure (or any) outcome pin onto empty canvas, or right-clicking the pin, offers "End run as failed". This creates a compact End node beside the source and wires it in one step.
  - Failure Ends render as compact terminal nodes, so several of them stay light on the canvas.

- **Optional fields**: not supported yet. Every declared field is required. A step that may have nothing to return uses an empty list or an explicit boolean (e.g. `found`).
- **Action parameters**: each parameter holds a fixed value by default, edited with the existing pickers. Connecting a data wire to its pin switches the parameter to bound and the inspector shows the source; removing the wire restores the fixed value. Proposal-shaped parameters (`create_issues.proposals`, `open_pr`/`update_pr` candidate) accept wires only. In the schema, an Action parameter is `{ kind: "literal", value } | { kind: "bound", from: OutputRef }`, validated against the parameter's type.
- **References**: each reference kind exposes a fixed, typed field set read from its pinned version, usable in binding paths and Conditions:
  - issue: `title`, `status`, `tags`, `assignee`, `project`, `version`;
  - project: `name`, `revision`;
  - code_change: `repository`, `title`, `state`, `baseRevision`, `headRevision`;
  - repository: `name`.

  The interpreter resolves these fields from the run's pinned snapshots, never from current state. Agents read full snapshots through MCP.
- **Fresh data**: an Agent step setting, "Can read latest" (`tools.allowLatestContext`, off by default), enables the `read_issue_latest`/`read_project_latest` MCP tools. They return the latest version as a new reference, which the agent may put in its outputs. Downstream steps receive it only through a wire, and the pinned input is never mutated.

## 13. Testing

Tests stay minimal and only cover what browser verification cannot reach:

- **Core semantics** (`packages/runtime`): small table-driven cases for each tricky rule: Join `all`/`any`, the `for_each` body region, concurrency refill, out-of-order collection, nested scopes and per-item data visibility, `maxIterations` exhaustion, stale-output clearing on a new attempt, approval-hash invalidation, and policy carry-forward.
- **Replay**: a few recorded Temporal histories (manual start → agent → checkpoint → action → end, plus a cancel) replayed against the current worker with Temporal's `Replayer`. Run this after changes to `packages/runtime` or the workflow code.

There is no UI test suite and no broad integration suite. Everything else is verified with type checks, lint and browser walk-throughs.
