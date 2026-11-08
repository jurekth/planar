# Teams, automations, and workflows

Frontend only. Existing Forgejo repositories, issues, comments, PRs, commits,
files and diffs remain real. All new team, routing, approval, automation and
workflow records are opt-in fixtures (`?mock=1`), with local-only mutations.
User changes to PROMPT.md and removal of PLAN.md / PROGRESS.md are unrelated.

## Phase 0

- [x] Audit shell, run timeline, approval bar, settings, dialog and list components.
  Reuse ViewHeader, ListToolbar, GroupHeading, Dialog and existing CSS tokens.
- [x] Choose @xyflow/react 12.12.1, MIT. It supports React 19, accessible nodes,
  pan/zoom, ports, selection, minimap and custom rendering. Domain definitions
  remain independent of React Flow. Import graph UI lazily. Sources:
  https://reactflow.dev/learn and https://github.com/xyflow/xyflow/blob/main/LICENSE.
- [x] Measure production graph chunk and compare initial bundle.

## A — teams (shell, attention, pipeline, settings, tasks)

- [x] Shared contract, 3 teams, 6 members, policies and mock user switcher.
- [x] Team menu and scoped navigation; attention scopes and escalation.
- [x] Claim, handoff with comment, eligible approvers and quorum gating.
- [x] Presence, mentions, threaded comments, attributed activity.
- [x] Members/roles, per-team settings, personal notifications.
- [x] Team workload and agent/task scope filters.

## B — automations (sidebar, lists, editor, pipeline, command palette)

- [x] Eight fixtures, all trigger families, origin metadata and dependency batch.
- [x] List, sentence editor, dry run, detail, run history and schedules.
- [x] Policy reference, budgets, limits, loop warning, kill switch.
- [x] Source columns/filters, task properties, bulk safe approvals.
- [x] Command actions for create/run/pause, team switching and claiming.

## Workflows (new list/editor, existing runs/tasks/attention/automations)

- [x] Domain types and fixtures for all node types, six run scenarios, versions.
- [x] Shared graph nodes/edges, read-only run graph and task pipeline.
- [x] List, templates, graph editor, inspector and accessible outline.
- [x] Validation, policy enforcement and permission gating.
- [x] Immutable publish, version diff, history and restore.
- [x] Simulation, test runs, operator controls and heatmap.
- [x] Automation workflow picker, attention links and command actions.
- [x] Serialization and validator tests; keyboard, 50+ nodes, narrow viewport.

## Delivery gates

- [x] Generate BACKEND_CONTRACT.md from shared types.
- [x] Chrome checks against existing Linear measurements in DESIGN_MIGRATION.md.
- [x] Build, lint and unit tests.
- [x] Live Forgejo regression checks after the user started the engine; see PRODUCT_VERIFICATION.md.
- [x] Confirm zero backend changes; small logical commits.

## Open decisions for backend integration

Expression language, distinct-person quorum and role composition, event delivery,
concurrency ownership, timezone/DST execution and workflow scope need server
agreement. Frontend will expose explicit typed contracts, never claim execution.

## Verification

See [PRODUCT_VERIFICATION.md](PRODUCT_VERIFICATION.md) for browser evidence,
production bundle measurements, live Forgejo regression checks and deliberate
limits.
