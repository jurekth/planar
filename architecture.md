# Workspace architecture

## 1. Status and scope

Implement the tags/triggers/workflows model across React, oRPC/Hono services, shared domain/API contracts, and PostgreSQL/Drizzle persistence. Backend and schema changes are authorized. Replace obsolete fixed-lifecycle endpoints and types with the new model; update callers together. Existing application data need not survive, and the local development database may be recreated. Do not add compatibility adapters or historical data migrations.

Workflow execution is in scope and implemented in stages per [docs/execution-plan.md](docs/execution-plan.md): one generic Temporal interpreter (section 5.3), a pure interpreter core, opencode agents behind a swappable `AgentRuntime` port, and env-selected effect adapters. Capabilities not yet implemented return explicit typed results as described in section 8. Do not implement a second orchestrator. Workspace authorization, tenant isolation, and truthful responses remain mandatory.

## 2. Ownership and boundaries

Workspace membership is the tenant boundary. Issues, tags/groups, definitions/versions, triggers, policies, agents, resources, and optional projects carry workspace identity. Projects organize work without owning resources or narrowing access. Every reference, event, invocation, checkpoint decision, and resource operation must be validated within that workspace.

Separate readable context from admitted write resources. Broad workspace discovery must not reserve every readable repository. Each effect identifies its write set and exact base revisions; trusted admission and compare-and-swap protect concurrent writes. Run admission reserves the declared write set; a capability that is not yet implemented reserves nothing and starts no work.

## 3. Definitions and state

Issues have only Backlog, Active, Done, Canceled status. Type, priority, risk, area, triage, and stage markers are tag assignments. Exclusive-group replacement and its provenance are committed atomically. Stable IDs identify tags and groups; editable display names are not executable conditions. Priority icon metadata belongs to the generic tag presentation contract.

Workflow definitions hold mutable drafts. Publishing validates the graph and creates an immutable version with changelog, author, and content identity. Restore copies an earlier version into a new draft. Triggers resolve a published version at admission; runs pin that version, input snapshot, issue intent version, admitted resource revisions, effective policy requirements, and originating event. Pinning workflow configuration does not disable current mandatory safety checks.

Run/job states are pending, running, waiting_on_human, failed, succeeded, skipped, canceled. Issue status is independent. A node may execute repeatedly under a bounded loop; each attempt has its own identity, outputs, usage, and timestamps. Checkpoints are decision, plan_approval, review, or input. Node execution state and a human-facing failure/block reason remain distinct from issue progress.

## 4. Events and triggers

Events are immutable workspace-scoped envelopes with event ID, kind, timestamp, actor, subject, correlation ID, causation ID, and typed payload. Repository events also identify repository, ref, PR, and commit where applicable. Signed provider events require authenticated ingestion. Schedules record timezone and occurrence identity. Manual starts record the actor and validated parameters.

State changes, audit entries, and outbox events commit together. Dispatch deduplicates each trigger/event pair. Trigger filters reference tag IDs, supported issue fields, or typed event fields. A tag event carries the resulting issue version/tag snapshot so retries do not silently match a different historical state. A trigger may pin a version or follow published versions, but every invocation records the resolved immutable version.

Tag writes emit events only for actual membership changes; adding an already-present tag is a no-op. An exclusive replacement emits removal and addition under one mutation identity. Trigger limits, workspace budgets, deadlines, and concurrency admission are server-controlled. Unavailable capacity has an explicit waiting/block reason; it must not report work as started or succeeded.

Tag flow derives producers and consumers from definitions and trigger filters. Static cycle detection warns about potential feedback paths. Runtime causation tracking deduplicates deliveries, rejects repeated trigger/issue/tag-transition cycles in one causal chain, and enforces a finite chain-depth and run budget. Budgets do not reset when one workflow starts another through a tag. Paused/failing triggers and loop rejections remain visible in activity.

## 5. Workflow execution

### 5.1 Definition language

The node union is Start, Agent, Human checkpoint, Condition, Action, Wait, Parallel, Join, End. Exactly one Start declares typed run parameters and has no incoming routes. CI verification is an Action integration. Edges carry named outcomes. Ordinary steps select one outgoing path for their outcome; Parallel starts all of its 2–16 distinct branch routes concurrently and references its paired Join by `joinId`. Each Join belongs to exactly one Parallel step. Branches stay separate until that Join, cannot end the run or re-enter their Parallel step, and cannot be entered from outside the parallel region. Nested parallel regions must remain structured. There is no sub-workflow node or chained-run primitive. Composition across workflows occurs through ordinary events and triggers.

A Join waits for every branch to arrive before choosing success or failure. Its `require` is `all` or `any`: all requires every arrival to be successful; any requires at least one successful arrival and still waits for every branch. Successful arrival outcomes are `next`, `success`, `approved`, and `true`; other arrival outcomes count as failures. The interpreter core implements these semantics.

Start parameters, Agent outputs, and Action inputs declare named typed values: primitives, objects, collections, and versioned workspace references, including `code_change` (repository, PR, pinned base and head revisions). Agents return typed results and proposals; shared issue, project, and PR changes are committed only by Action nodes, which return new versioned references ([workflow-ideas.md](workflow-ideas.md)). An agent result that is missing or fails its step's output schema fails the attempt. Agent `inputs` bind unique local names to an `OutputRef` of `{ nodeId, output }`; output Conditions reference the same producers and compare against a matching typed literal. Data bindings are separate from execution edges and persist in the same versioned graph. An Agent input’s `from` may be null while drafting; its named input connector remains visible, and publication rejects an unbound input. Execution pins never accept data wires, and data wires never schedule work. The graph uses execution input/output chevrons and separate circular data inputs/outputs. The editor fills its content area with a dotted canvas; zoom/reset/Fit controls float at the top left and a hideable node inspector at the top right. Clearing node selection shows workflow settings in that inspector. Outline and view-switching controls are removed. Connection selection is independent of node selection; Backspace/Delete atomically removes only the selected connection, while pin drags still operate on every attached wire. Output-pin drags always create a fresh wire without detaching existing routes. Data and Parallel outputs support fan-out; ordinary execution outcomes remain single-route. Input-pin drags detach all incoming wires as one group: compatible input drops reconnect atomically, release elsewhere removes the group, and Escape restores it. There are no per-wire endpoint handles. Context menus distinguish canvas, node, connection, and pin targets and reuse the same mutation rules as the inspector and keyboard. One Bézier router renders both automatic and manually positioned graphs, so moving a node never switches routing styles.

Success availability is a shared domain rule used by server validation, source pickers, and graph connection feedback. A finite fixed-point analysis tracks guaranteed successful producers on each execution edge. Ordinary merges intersect guarantees; Agent success adds that producer, while every new attempt clears its previous value before selecting an outcome. Parallel entry clears prior values in its branches. Join unions guarantees that hold for each branch’s arrivals, because every branch completes. Only an `all` Join’s success output can restrict every branch to successful arrivals; `any` cannot assume a particular branch succeeded. This rejects failure-path reads, bypasses, sibling-branch reads, and stale retry outputs. Start parameters are available after Start’s next edge. Only declared outputs with compatible types may be bound.

Validation checks entry, reachability, terminal paths, outcome coverage, Parallel/Join ownership and branch boundaries, input names and output availability, supported field/output references, tag and policy references, and action parameters. Every cycle needs an explicit maximum iteration count; the counter survives retries and restarts. Retry policies also have finite attempts and deadlines. Exhaustion routes through a declared failure outcome or ends failed, never silently succeeds.

### 5.2 Admission and execution records

An admitted run records workflow version, trigger/event origin, input, issue version, effective policies, resource context, limits, and initiator. Node attempt records persist inputs, output references, state, effect receipts, and failure details. Shared attempt validation and a database constraint reject non-null outputs unless the attempt succeeded. Failed, canceled, pending, and running attempts never expose data outputs. Conditions use validated expressions over a documented field/variable set, never arbitrary executable JavaScript.

A checkpoint records required approvers, kind, content/result revision, decision, actor, and decision time. Server decisions are authorized and idempotent. Resubmission with changed intent, result, or repository revisions invalidates stale approval. Waiting for a human is durable and distinct from an actively executing job.

### 5.3 Generic Temporal interpreter

Workflow definitions are data executed by **one generic interpreter workflow in Temporal**. Graph semantics live in a pure, deterministic core (`packages/runtime`) that the workflow drives, so they are replay-safe and shared with domain validation. Locally the Temporal CLI dev server hosts it; production connects to a Temporal cluster. Triage, planning, implementation, review, and repair are definition records, not separately coded Temporal workflows. Each run supplies an immutable definition version and input snapshot. Application-specific capabilities sit behind typed Activity boundaries; graph definitions cannot execute arbitrary server code.

The interpreter selects ready nodes, resolves declared inputs from the pinned Start parameters and recorded producer outputs, records attempts, executes operations, persists validated outputs, and follows declared outcome edges. Parallel admits concurrent branches; Join records each branch’s arrival and continues once, after all arrivals, according to its all/any requirement. Attempts and output references must distinguish repeated and concurrent executions so retries cannot consume stale values or count a branch twice. The interpreter resolves data from the successful producer attempt in the current activation, validate each declared output’s type and presence, and atomically publish validated outputs with the successful attempt state before advancing its success route. Failed attempts publish no values; consumers must fail closed on missing or mismatched values, never fall back to an older attempt. No data wire implicitly invokes its producer. Agent execution, CI, PR updates, merge, notifications, and webhooks use idempotent Activities with effect receipts. Human decisions and correlated events resume durable waits through authenticated server commands. Duration waits and deadlines use durable timers. Loop counters, retry limits, causation budget, cancellation, and spending survive restarts.

Publishing never swaps a running definition. Interpreter deployments must preserve replay semantics for existing runs or use explicit Temporal execution versioning; definition pinning alone does not solve interpreter-code changes. A kill switch blocks new effects and requests cancellation of active work; cancellation is acknowledged only when the provider confirms the effect has stopped. Uncertain or partially completed external effects remain visible and require reconciliation.

Temporal orchestration is not an authorization boundary. Trusted application services recheck membership, current guardrails, budget, checkpoint approvals, and revision integrity at every privileged effect. Neither the browser nor an agent can directly approve, merge, or supply storage administrative credentials.

### 5.4 Policy enforcement

Policies select issues by tag predicates and add checkpoint kinds and/or required approvers. All matching mandatory requirements accumulate. Admission resolves requirements and the editor displays required checkpoints as locked. The server validates both publication and run admission; an omitted/altered node cannot remove a requirement. If a mandatory checkpoint cannot be placed unambiguously before the protected action, validation blocks publication/admission.

Tag changes during a run may add requirements; removing tags cannot erase admitted requirements or decisions from history. Privileged actions re-evaluate current policy and retain previously admitted mandatory requirements. A late security tag therefore cannot bypass review, and deleting a risk tag cannot waive it. Policy changes use separate administrative authorization and audit. Unresolved approvers fail closed. Workflow limits may tighten server limits but never raise them.

## 6. Revision integrity and delivery

Preserve exact change sets of repository ID, base revision, and candidate revision. Reviews and approval receipts bind to immutable results and complete change sets. Opening/updating a PR and merging are distinct actions. Protected integration checks ancestry, current base, required checks/approvals, permissions, budgets, and the kill switch independently of definition tags or issue status.

The existing Git service uses compare-and-swap plus private operation receipts for replay. Cross-repository integration is recoverable, not atomic: partial failures remain visible and affected write resources stay reserved until reconciled. Preserve this invariant in the interpreter design. Never mark an entire change set integrated after partial success.

Publication is separate from approval, merge, and issue Done status. A publish command names an authorized accepted revision and records progress, history, retry, and rollback. Execution/preview/published origins and credentials stay isolated from trusted application services and one another.

## 7. Product APIs and frontend

Use one shared domain model for issues, tags/groups and changes, triggers, workflow definitions/versions, runs/node attempts, checkpoints, policies, and optional projects. Implement workspace-scoped persistence and APIs for product configuration and issue operations, including tag provenance, exclusive-group updates, definition validation/publication/history/restore, trigger configuration, policy editing, tag-flow reads, and editable defaults/reset. Enforce authorization and reference ownership at the server boundary. These operations persist actual changes and are not placeholders.

The frontend consumes these APIs directly. Remove the old fixed task lifecycle and special-case fields throughout the stack; do not preserve old paths or reinterpret their data to avoid a schema change. Optional fixtures are typed, opt-in, off by default, and clearly labeled. Distinguish persisted product state, simulated execution, unavailable guardrail information, and unavailable execution capabilities in the UI.

## 8. Execution capability and staging

Execution-dependent operations (manual workflow starts, trigger run-now, checkpoint continuation, cancellation) go through one narrow `ExecutionGateway`. They validate inputs, workspace membership, permissions, and referenced entities first. When execution is enabled, start returns `{ kind: "admitted", runId }` only after the run row is committed. When it is disabled or unreachable, operations return a typed `unavailable` capability result; an Action whose adapter is not implemented fails its attempt with `unsupported_action`. The UI shows a concise unavailable state and retains the user's configuration. Never respond with a run ID, queued/running state, successful checkpoint continuation, generated output, or completed external effect when no execution occurred. Capability results are not run/job states.

Effects are swappable adapters selected by configuration (see the execution plan). Simulated adapters — the scripted agent and log notifier — are opt-in, mark their attempts and receipts `simulated`, are labelled in the UI, and are refused in production. Configuration save and workflow publication are persisted operations; publication creates an immutable version and never executes it. Dry-run stays side-effect free. Expose execution availability separately from a trigger's configured active/paused/failing status.

Do not preserve the old build/publish runtime adapter solely for compatibility.

## 9. Persistence and orchestration

PostgreSQL is the source of truth for product configuration, issues/tag changes, authorization, and audit. Product mutations and their audit records commit atomically. Configuration APIs never claim events have been dispatched or runs have started; the outbox dispatcher and run admission own that.

Temporal owns durable orchestration history; a projection activity writes runs, attempts, checkpoints, and receipts back to PostgreSQL, which the product reads. Application commands/outbox delivery and effect receipts reconcile that boundary without claiming cross-system atomic commits. Runs pin published definition versions.

Use a clean schema for the new model. Existing application data, schemas, and interfaces need not be preserved. Local development database recreation is authorized when needed; unrelated databases and services remain outside scope.
