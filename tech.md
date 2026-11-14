# Technical direction

## Stack and boundaries

Retain Bun/TypeScript, React, TanStack Router/Query, oRPC with Zod, Hono, Better Auth, PostgreSQL/Drizzle, shared UI primitives, and the private native Git service. Feature modules expose narrow public interfaces. Domain definitions do not depend on transport or persistence. The browser imports client contracts, never database, authentication implementation, storage credentials, or privileged execution code.

## Product model

Implement workspace-owned issues, optional projects, tags/groups and provenance, event triggers, versioned workflow definitions/runs, human checkpoints, and tag-based policies. Projects are optional organization, not ownership or authorization boundaries. Type, priority, risk, area, and triage markers use generic tags. Fixed vocabulary is limited to issue statuses, runtime states, checkpoint kinds, and server guardrails.

Workflows are first-class. Remove the former prohibition on a general workflow definition language and the experimental-editor restriction. Keep the language small: Start, Agent, Human checkpoint, Condition, Action, Wait, structured Parallel/Join, End; explicit outcomes; bounded loops; no sub-workflows. Tag events compose workflows through triggers. Use one definition model for outline editing, graph, validation, simulation, and execution; do not maintain parallel definitions per view.

## Backend and execution boundary

Execution uses one generic Temporal interpreter workflow for published definition data, with an immutable version pinned per run. Graph semantics live in a pure, deterministic core (`packages/runtime`) that the workflow drives. Typed Activities own external effects behind swappable ports; durable waits own timers and human/event input. Locally, use the Temporal CLI dev server; agents run in sandboxes through opencode via `@opencode-ai/sdk`. A separate `apps/worker` hosts the Temporal worker, activities, dispatcher, and the run-scoped MCP tool server. See [docs/execution-plan.md](docs/execution-plan.md). Enforce authorization, tag-group exclusivity, event deduplication, causal loop limits, budgets, approval requirements, cancellation, and protected Git operations on the server. See [architecture.md](architecture.md), especially section 5.3.

Implement backend APIs, shared contracts, and persistence for the new product model now. Replace obsolete task lifecycle types, endpoints, and schemas, updating all callers. Existing application data need not be preserved; recreate the local development database if needed. Do not add compatibility layers or historical data mapping. Do not build a substitute orchestrator. Capabilities not yet implemented validate requests and return explicit typed unavailable or unsupported results, as specified in architecture.md section 8.

## Frontend delivery

Reuse the existing shell, tokens, and primitives. Linear is the sole product UI reference: dense rows, quiet text, small status icons, progressive disclosure, and short copy. The workflow editor is a full-canvas graph. Prefer generic tag rendering/filtering/grouping and explicit group/value presentation metadata for priority icons. Policy locks show server authority, not a client-side claim of enforcement.

Share domain and API contracts between frontend and backend. Product configuration and issue edits use real persisted APIs, including workflow draft saves and definition publication. Execution controls consume typed capability responses: real runs when available, a concise unavailable state otherwise, never fabricated run records or outputs. Simulated adapters and mocks are typed, opt-in, off by default, and clearly labeled simulation. Remove obsolete frontend and backend models together rather than adapting old lifecycle data.

Validate definitions at draft edit, publish, and server admission boundaries. Frontend validation is feedback, not enforcement. Keep one authoritative frontend validator for editor and dry-run. Conditions use typed, allowlisted fields/operators and scoped variable references. Use stable entity IDs, never magic tag names or sample-specific exceptions. Keep large lists and tag lookups efficient; measure actual bottlenecks before adding infrastructure.

## Verification and scope

Do not run automated tests or add or expand test suites, including for the tags/triggers/workflows implementation. This supersedes the earlier addendum's test requirement. Build, lint, and type checks may be used for code changes; documentation-only changes require no runs. Browser-based visual verification is mandatory for UI changes: inspect affected flows, capture before/after screenshots, and compare with concrete read-only Linear product references. Linear is the sole UI design reference. Follow [AGENTS.md](AGENTS.md) for interaction, responsive, and visible-state checks. Report unavailable browser/reference access explicitly. Never claim simulated behavior verifies backend execution or server guardrails.

Backend code, shared contracts, and database schemas may change as required by the product model. Remove obsolete paths and dependencies rather than retaining them for compatibility. Preserve workspace authorization and tenant isolation. Review changes against the starting workspace state and keep commits scoped to this work; never include unrelated changes.

[product.md](product.md) owns product behavior; [architecture.md](architecture.md) owns target system invariants and current boundaries.
