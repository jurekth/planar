# Workflow UI audit

Audit based on source inspection. Counts below are the fixed controls or per-item elements in the initial render; data-dependent rows and conditional controls are identified separately. Screenshot comparisons and Linear account access have not yet been verified.

| Surface                      | Initial visible chrome / item                                                                                                 | Direction                                                                                        |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Task pipeline                | Graph, canvas controls, node cards and node details link; each node has icon, title, summary, ports and run metadata          | Replace inline graph with step strip; graph and run details remain one click away                |
| Run                          | Header actions, graph, selected-node details and run metadata; additional controls depend on run state                        | Keep one primary action; demote other actions, retain node details                               |
| Workflows                    | Create, search, team, count; each row has name, description and six property groups                                           | Keep list and trigger; demote extra properties to details/display options                        |
| Templates                    | Modal with template rows, opened by Create                                                                                    | Keep searchable picker; no gallery                                                               |
| Editor canvas                | Palette, heatmap, view toggle, add, tidy, undo, redo, duplicate, delete, import/export, simulate; canvas has its own controls | Default to outline, group secondary actions, retain graph toggle                                 |
| Nodes / edges / ports        | Per-node icon, title, summary, input/output labels, status and metrics; edge labels and handles                               | Neutral single-line nodes, status dot; details in tooltip/inspector; show handles on interaction |
| Minimap / graph toolbar      | Minimap plus zoom, fit, direction, layout and other canvas controls                                                           | Demote secondary controls; minimap only for large graphs                                         |
| Inspector                    | Node or edge form plus workflow settings                                                                                      | Keep as properties sidebar; consolidate long sections                                            |
| Validation                   | Persistent problems panel under canvas                                                                                        | Header status opens list; selecting problem selects node                                         |
| Versions / diff              | Versions dialog and graph change styles                                                                                       | Keep version control and plain change list; neutral markers                                      |
| Simulation                   | Simulate action and simulation interface                                                                                      | Keep focused simulation interface                                                                |
| Comments / presence          | Node/run discussion and presence where present                                                                                | Keep access; reduce persistent chrome                                                            |
| Automations                  | Create, search, rules/schedules toggle; rows contain six property groups                                                      | One navigation concept with workflows; retain rules and upcoming list                            |
| Rule editor                  | Sentence controls, filters, advanced settings and dry-run                                                                     | Keep sentence and group advanced options                                                         |
| Automation detail            | Actions, summary, metrics and run history                                                                                     | Compact header and metadata, retain history and actions                                          |
| Schedules                    | Upcoming list under automations                                                                                               | Keep list                                                                                        |
| Policy / checkpoint settings | Team settings and checkpoint controls                                                                                         | Keep settings and policy enforcement; use lock indicator on nodes                                |

## Duplicate concepts

Workflows and automations describe definitions and their triggers, respectively. Use **Workflows** as the navigation concept with links to definitions and automation rules. Run history should remain accessible from workflow and automation context, but use the same row presentation. Policy information belongs in the inspector/properties; checkpoint identity and lock are sufficient on the graph. Run state should use the existing shared status vocabulary.

## Reference and verification limitations

Linear is a read-only reference. No Linear account connection was available during this source audit; no reference screenshots are claimed. Screenshots, rendered element counts, squint and keyboard checks must be performed against a running authenticated preview before declaring the visual work complete.

## Changes made in this pass

- Task pipeline: the inline graph is replaced by step links to their run details; “View graph” opens the run. Cost and duration are in step tooltips and run details; attempt counts appear after a retry. Step links currently open the run instead of scrolling to task artifacts.
- Graph: node summaries and run metrics moved to tooltips; ports appear on interaction; graph controls are under “Graph controls”. Connection artifacts remain in connection properties. State uses a small dot and edges use neutral color. The minimap remains available in graph controls.
- Editor: Outline opens first. Palette, heatmap, add, tidy, undo/redo, duplicate, delete and import/export are under “More actions”. Validation is a disclosure below the outline/canvas, not yet the requested header popover.
- Run: pause/resume remains visible; cancel and heatmap are under “More”. Definition remains linked in the header. Node-level actions remain in the inspector.

## Follow-up implementation and rendered verification

- Libavoid now owns orthogonal edge routing, with one router per graph calculation. WASM and computation run in a worker; stale workers are terminated. Dagre still arranges nodes. No schema or validation changes.
- The 60-step fixture routed 121 connections in approximately 947 ms in Chromium before moving computation off the main thread. The shared graph rendered 23 connections without routing errors in the bug workflow after the worker change.
- Sidebar now has one Workflows entry. Definitions and Rules links connect the lists. Extra definition columns are under Display. Automation advanced limits use one Advanced disclosure.
- Draft changes save automatically in mock state. Publish opens the existing version/publish interface. Validation is now a header disclosure.
- Chromium is running on port 9222. MCP retained a stale connection, so Playwright connected through CDP. Local preview login works at localhost:3001; 127.0.0.1 is rejected by the development auth origin policy. A local preview account/workspace was created for this verification.
- Captures: [definitions](docs/workflow-ui/workflows-after.png), [outline](docs/workflow-ui/editor-after.png), [graph](docs/workflow-ui/graph-after.png), [rules](docs/workflow-ui/rules-after.png), [task](docs/workflow-ui/task-after.png), [run](docs/workflow-ui/run-after.png). Some captures precede the final header adjustments. No before captures or Linear account screenshots are claimed.

Remaining deviations: full keyboard approval/editing verification; fixed lifecycle projection and task-content scrolling; version popover and simulation side panel; experimental editing gate beyond mock gating; status consolidation; comprehensive automation-detail/rule refinement. The audit remains incomplete and this is not the full mission's definition of done.

Product cuts to consider separately: aggregate heatmaps, workflow comments/presence, and manual graph arrangement. These remain reachable; none was removed in this pass.
