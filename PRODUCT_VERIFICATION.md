# Teams, automations and workflow verification

## Implemented surfaces and evidence

| Requirement | Current implementation / evidence |
| --- | --- |
| Teams, roles, routing, policies, origins, trigger and workflow contracts | `src/types/workspace.ts`; generated `BACKEND_CONTRACT.md` |
| Isolated, disabled-by-default data | `src/mocks/`; `useMockMode`; WorkspaceProvider exposes empty collections without the switch |
| Team switcher, user preview and scope | Shell switcher and workspace menu, scoped attention/tasks/runs/automations/workflows/workload |
| Claims, handoffs, SLA and approvals | Attention, permissions helper, task properties; distinct-person quorum and specialist roles |
| Collaboration | Presence initials, mention suggestions, parent-linked threads on attention, nodes, edges and diff lines; attributed activity |
| Settings | Team settings secondary navigation: roles, defaults, notifications, shared policies, global automation pause |
| Automations | List/upcoming slots, typed sentence rule editor, five trigger families, guards, dry-run candidates, detail/history, parameters |
| Task / PR origin and pipeline | Typed mock tasks and 8 dependency PR artifacts; task detail, source filter and pinned graph |
| Workflow library and templates | Published/draft library, seven templates, error drafts, 63-node stress fixture |
| Editing | Lazy React Flow, custom token-styled nodes/ports, outcome edges, snap/align guides, minimap, fit, copy/paste, duplicate, history |
| Accessibility and keyboard | Outline, native inspector controls, arrows/Enter/Delete, C to connect, slash/Cmd+K quick add |
| Validation and policy | Nested import shape checks, live graph diagnostics, approved-path policy traversal, locked policy fixture nodes |
| Versioning | Snapshot publication/changelog, compare node/edge additions/removals/changes, restore as draft, pinned in-flight versions |
| Simulation / testing | Sample task/event selection, explicit outcome traversal, parallel join and loop exhaustion, local draft snapshot test runs |
| Runs | Shared read-only graph, paths, states, per-node cost/duration/attempts, timeline/tool calls/logs/evidence/approvals, operator controls |
| Multi-run overview | Recent run table/path strips and cost/wait/failure overlays |
| Commands | Create/open/run/duplicate workflow, add/go-to-node, create/run/pause automation, team navigation and claim next |

## Chrome checks

Performed with local Chrome on the development app and production preview.
The existing read-only Linear measurements in `DESIGN_MIGRATION.md` and
`docs/design/` are the reference for shell, lists, properties, settings and
commands. No Linear account writes were performed. Checks were consolidated
across implementation stages; they were not screenshot passes after every edit.

- Attention default scope showed 10 items for Maya: owned work plus unassigned
  work in her teams. Stale plan sorted first. Team/user controls and ownership
  were visible; toolbar measured 44px and body type 13px.
- Maya handed a plan to Alex with a comment. Owner changed, exactly one activity
  appeared, and Maya's approve button disabled.
- Sam approved the unassigned security checkpoint: 1/2, duplicate vote disabled.
  Switching to Noor and approving completed 2/2 and removed it from waiting.
- Eight dependency reviews selected together enabled Approve 8; the action
  removed all eight from the queue. High-risk/non-bulk policies are gated.
- Viewer Lee saw all six role selectors disabled with an Admin-only explanation;
  creating workflows was disabled. User choice persisted through route links.
- Automation auto-8 Run now produced a skipped record with Cost budget reached.
  Editing auto-1 changed its name/trigger locally; dry run matched the bug sample
  while excluding the agent-created follow-up.
- Cmd+K search + Enter created a local workflow draft and opened its editor.
- Outline arrow navigation changed the inspector. Duplicate added a node and
  live diagnostics; undo restored the original 12-node graph.
- Publishing with a changelog created local v4. WR-6 stayed on v2 and displayed
  Workflow changed since this run started.
- `/workflow/large?mock=1` has 63 nodes and 121 edges. Production selection updates
  measured 26–41ms over four arrow-key steps (two animation frames included).
  Visible-element rendering kept only six nodes mounted at the inspected zoom;
  keyboard selection moved the viewport and inspector correctly. This is a
  local sample measurement, not a cross-device performance guarantee.
- At 390px, editor, attention and task detail had no document horizontal overflow.
  Compact sidebar hides the full selectors; the workspace menu exposes them and
  stayed within the viewport. Outline remains available beside graph navigation.
- Decision review was disabled until choosing one of two proposed options. Approving the plan in Attention updated WR-1 to queued in the run list.
- Without mock mode, workflow rows and mock user picker were absent. Loading and
  error preview parameters rendered the existing skeleton/error states.

## Automated checks

`bun run build`, `bun run lint` (strict TypeScript and no-unused checks), and
`bun test`: passing, 26 tests. Tests cover nested JSON rejection/round-trip,
published fixtures, missing graph structure, upstream variables, bounded cycles,
policy bypass including rejected edges, quorum/eligibility, trigger filters,
cron timezone/ranges, agent-only assignment, high-risk policy and budget/pause/concurrency guards, parallel join and loop exit, checkpoint synchronization, run cancellation and creation of routed attention from waiting workflow nodes.

`bun run contract:generate` derives the contract and exported type index from the
shared types file. No backend/server/API/schema/seed/infrastructure file has been
changed by this work. Existing user edits/deletions in PROMPT.md, PLAN.md and
PROGRESS.md are excluded from our commits.

## Bundle and license

@xyflow/react 12.12.1, MIT, selected for ports, accessible nodes, pan/zoom,
selection, custom nodes, controls and minimap. The schema stays independent.
Measured build: graph library chunk about 182kB / 59kB gzip, editor about 32kB /
9.3kB gzip, graph renderer about 8kB / 3.2kB gzip and graph CSS about 20kB / 3.6kB
gzip. Main chunk about 395kB / 127kB gzip, compared with 390kB / 126kB after the
first team slice. Domain fixtures also occupy a separate workspace-store chunk.
Browser resource inspection confirmed the graph library was not fetched on the
workflow list without opening an editor/graph. Values vary with final minification.

## Live Forgejo regression checks

The user started Docker Desktop / Forgejo after the initial unavailable-engine
check. localhost:3000 returned 200 and ayumi-forgejo-1 was running. Checks used
the real Vite proxy and existing frontend routes (no fixture replacement):

- Real profile and repository listing loaded, including demo/hello-forgejo.
- Repository root, README/relative links, directory listing and two branches
  loaded. Switching feature/welcome-banner updated ref and commit metadata.
- src/lib/greeting.ts loaded from main with syntax highlighting and raw link.
- Real issue list and existing issue detail/comments loaded. Cmd+K searched
  empty names and Enter opened issue #1.
- Created two explicitly temporary test issues (#7 and #8), verified Markdown
  description, submitted a comment, closed and reopened #7. A batched browser
  fill omitted the first description; repeating with individually verified
  field values saved and rendered Markdown correctly without code changes.
- Removed only those two temporary issues, guarded by their exact titles.
  DELETE returned 204 and subsequent GET returned 404 for each. The original
  two open issues and one PR remained.
- PR #4 loaded description, changed files and rendered added-line diff. No PR
  merge or branch/content changes were performed.
- Ten real commits loaded; the latest commit opened its file and added-line diff.
- The existing opt-in planning board loaded its five stages and live repo shell.

Dark graph tokens were checked: card lch(7.32 0.85 272), canvas lch(5.52 0.4 272), 12px node type. Light mode was restored. Opening published v2 disabled editing and exposed Open current draft. The edge + inserted a wait node with one incoming and one outgoing edge; undo restored the graph.

Additional workflow checks: selecting two outline rows and duplicating created
14 nodes from 12, then undo restored them. Comparing v1 highlighted the added
fix node and three edges; restoring v1 produced an 11-node draft without changing
published versions. Stepping simulation to plan approval and creating a test run
added a new routed attention row (11 total) with policy, node and run link.

## Deliberate limits

Mock schedule slots and trigger candidates are previews, not a durable scheduler
or event log. Simulation uses explicit outcomes and estimated costs; it does not
execute expressions or real tools. Test runs are labeled and may carry a draft
snapshot. Presence/conflict notices and all notifications are mocks. Role editing
and changes reset on reload. Cross-team workflow starts are blocked in the local
queue; broader repo/workspace scope is a backend decision.

Typed orchestration tasks and PR artifacts have a separate frontend task view.
Real Forgejo issues and PRs retain their existing routes and data; no invented
origin is attached to real records without backend metadata. No live Linear
session was changed; comparison reused the repository's measured references.

Open backend questions are recorded in BACKEND_CONTRACT.md: expression language,
role composition/quorum invalidation, workflow scope, durable scheduling/event
replay, budget reservation, join/retry behavior, streaming and presence protocols.

Final permission checks: Noor created an automation through Cmd+K in her Security team; switching to Platform disabled creation. Retry and retry-from were disabled for the over-budget run with Workflow budget reached. Agent-only assignment and attempts/budget validation are covered by tests.
