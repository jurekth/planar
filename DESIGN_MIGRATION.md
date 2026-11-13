# Ayumi design migration

## Scope and baseline

Rebuild the presentation layer against the logged-in Linear product. Preserve routes, queries, mutations, validation, auth, authorization, workspace boundaries, draft/version semantics, and explicit execution-unavailable results. The working tree began with extensive pre-existing product changes. Preserve their behavior. Keep backend, schema, domain, and unrelated changes outside the redesign commits; screen commits necessarily include the current frontend modules whose presentation was migrated.

Stack: Bun workspaces; React 19.3 (catalog), Vite 8, TanStack Router file routes, TanStack Query, oRPC, React Hook Form/Zod. React is compatible with Base UI. Shared components live in `packages/ui/src/components`; existing presentation is spread across `index.css`, `workspace.css`, `features/work/work.css`, and shared styles. Lucide supplies icons. Inter Variable and Geist Mono are already self-hosted via Fontsource. Base UI was already installed at 1.8.0 and was upgraded to 1.9.0 against current documentation. The shadcn dependency and stylesheet are removed.

Styling decision: shared semantic CSS variables in `packages/ui/src/styles/tokens.css`; plain component CSS with Base UI state attributes in `controls.css`; Tailwind utilities for layout where useful. Screens consume the shared UI package; raw Base UI imports belong only in that package. Root isolation keeps portals above application content. Light is the primary theme per the user’s clarification; retain dark support.

## Progress

- [x] Source inventory and Chrome MCP connection to the persistent Work profile
- [x] Start local app; create a separate local design-review account
- [x] Complete live reference inspection and capture before states
- [x] Replace theme foundation and verify a component showcase
- [x] Rebuild app shell
- [x] Complete shared component layer
- [x] Migrate and visually verify every screen below
- [x] Verify keyboard/responsive behavior and run build/lint/type checks
- [x] Commit logical redesign changes while leaving unrelated pre-existing work untouched

## Reference evidence

Chrome Work profile is connected. Linear content is read-only. User explicitly permits theme changes; light is the main focus. Account uses light theme explicitly, so OS dark emulation does not change the live theme. Do not enter billing or integrations. Settings reference inspection is limited to read-only presentation, per the mission's explicit inspection request.

Observed: All issues uses a 244px sidebar, inset rounded content surface, compact breadcrumb header, pill view controls, 36px group bars, 44px issue rows, 13px Inter labels, muted metadata, 28px controls. Display options is a compact anchored popup with tabs, label/value rows and property toggles. Command menu is an elevated searchable option list. Issue detail separates the document from properties. Evidence is stored in `docs/design-migration/`; captures first land in `/tmp` because Chrome MCP limits file access.

## Screen checklist and mapping

| Done | Ayumi route/surface                                                                            | Linear reference                                                   |
| ---- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [x]  | `/login`: sign in and account creation                                                         | Sign-in form / compact labeled controls                            |
| [x]  | Workspace bootstrap, onboarding, root loading/error/not found                                  | Empty/error surface                                                |
| [x]  | Global shell and workspace/account menus                                                       | Workspace sidebar and workspace menu                               |
| [x]  | `/my-issues`                                                                                   | My issues                                                          |
| [x]  | `/issues`, creation/edit dialog, filters, grouping                                             | Team All issues, issue composer, display options                   |
| [x]  | `/issue/$issueId`: properties, tags, comments, workflow invocation, review/acceptance/preview  | Full-screen issue detail, property popovers, activity              |
| [x]  | `/attention`: checkpoint list and decision detail                                              | Inbox list; existing checkpoint dialog retained                    |
| [x]  | `/projects`, project editor                                                                    | Projects list and project properties                               |
| [x]  | `/projects/$projectId`                                                                         | Project overview and issues                                        |
| [x]  | `/agents`, agent editor                                                                        | Settings-style resource list and editor                            |
| [x]  | `/triggers`, trigger editor, dry run                                                           | Views list, filters and properties panel                           |
| [x]  | `/workflows`                                                                                   | Views / projects list                                              |
| [x]  | `/workflows/$workflowId`: outline, graph, inspector, validation, versions/diff/restore/publish | Issue list + detail inspector; custom graph in same token system   |
| [x]  | `/runs/$runId`                                                                                 | Issue activity and properties; explicit unavailable/missing states |
| [x]  | `/repositories`, create source dialog                                                          | Resource list and project creation dialog                          |
| [x]  | `/repository/$repoId`: files, markdown, source preview, clone menu                             | Document detail and compact tables                                 |
| [x]  | `/activity`                                                                                    | Activity list                                                      |
| [x]  | `/settings`: workspace, members/roles, create workspace                                        | Settings navigation and form rows                                  |
| [x]  | `/settings/tags`, `/settings/policies`: catalogue/editors                                      | Settings labels and resource lists                                 |
| [x]  | `/settings/tag-flow`, `/settings/defaults`, `/settings/notifications`                          | Settings sections and confirmation dialog                          |
| [x]  | `/preferences`: appearance, reduced motion, shortcuts                                          | Settings navigation and preference rows                            |
| [x]  | Search/command palette                                                                         | Command menu                                                       |
| [x]  | Internal foundation/component showcase                                                         | Numerical comparison against observed controls                     |

`/` redirects to My issues. No routes or product actions are to be removed.

## Shared component inventory

| Existing or required component                       | Base UI primitive / custom          | Migration |
| ---------------------------------------------------- | ----------------------------------- | --------- |
| Button, icon button                                  | Button                              | Migrated  |
| Input                                                | Input, Field                        | Migrated  |
| Textarea                                             | Field.Control rendered as textarea  | Migrated  |
| Select                                               | Select                              | Migrated  |
| MultiSelect                                          | Combobox multiple                   | Migrated  |
| Searchable choices / command options                 | Combobox                            | Migrated  |
| Dropdown, account menu                               | Menu                                | Migrated  |
| Row context menu                                     | ContextMenu                         | Migrated  |
| DisplayOptions, ToolbarPopover, CloneMenu, TagPicker | Popover / Combobox                  | Migrated  |
| Checkbox                                             | Checkbox                            | Migrated  |
| RadioGroup, Radio                                    | RadioGroup, Radio                   | Migrated  |
| Switch                                               | Switch                              | Migrated  |
| Tabs, view controls                                  | Tabs / ToggleGroup / Toggle         | Migrated  |
| Tooltip                                              | Tooltip                             | Migrated  |
| Dialog, confirmations                                | Dialog / AlertDialog                | Migrated  |
| ToastRegion                                          | Toast                               | Migrated  |
| Scrollbars                                           | ScrollArea                          | Migrated  |
| Divider                                              | Separator                           | Migrated  |
| Field / form labels and errors                       | Field, Form                         | Migrated  |
| Sidebar groups / disclosure                          | Collapsible                         | Migrated  |
| Avatar                                               | Avatar, custom presence/group       | Migrated  |
| Badge / tag pill, keyboard hint                      | Custom                              | Migrated  |
| Card / panel                                         | Custom panels; unused Card removed  | Migrated  |
| Skeleton, PageLoading                                | Custom                              | Migrated  |
| PageState, QueryFailure / empty state                | Custom                              | Migrated  |
| ViewHeader, ListToolbar, GroupHeading                | Custom layout using shared controls | Migrated  |
| IssueRows, catalogue/member/activity/repository rows | Custom semantic links/rows          | Migrated  |
| Markdown/source/diff and workflow graph              | Custom document/data visualization  | Migrated  |

## Verification policy

The latest AGENTS.md instructions prohibit automated tests. No further automated tests are run and no tests are added. An earlier run during this migration returned 28 passing tests; that historical result is recorded below. Build/lint/type checks and browser verification are required. Never claim execution or effects that the backend does not provide.

## Implementation and checks

- Base UI updated from 1.8.0 to 1.9.0. Removed shadcn and tw-animate-css. Replaced the old three screen stylesheets with a fresh application stylesheet and product stylesheet; tokens and interactive states live in the UI package.
- Shared controls use Base UI. Command navigation and searchable multiselects now delegate filtering, highlighting, focus and dismissal to Combobox. Workspace/automation groups use Collapsible; settings navigation uses the left rail. At narrow widths, a Settings dialog retains access to every settings destination.
- Light is primary; dark tokens were captured by temporarily switching Linear’s theme, then restoring Light. Board layout was inspected and restored to List. No Linear entities were created or edited.
- Browser checks: issue creation with outcome and acceptance criteria; keyboard status mutation; persisted comment; command filtering/arrow navigation/Enter; workflow outline/graph, settings disclosure, and history; project creation and detail; shared foundation render.
- First build and lint passed. Existing tests: **28 passed, 0 failed** (7 files, 172 expectations). Workspace and root TypeScript checks passed; the first interrupted root invocation was rerun successfully. No test suite added.
- Workflow graph retains all connection paths and shows outcome labels for the selected step, preventing overlapping labels; the properties inspector retains all outcome controls. This is a deliberate presentation change to make existing routing readable.

## Final verification and limits

All screen rows above describe completed **presentation migration**. Available states were inspected in Chromium Work at 1440×1000 and 390×844, with screenshots, computed-style reads and keyboard interaction. The root palette, 244px sidebar, 44px issue rows, 13px/500 issue titles, 28px controls and normal text tracking follow live measurements. See `docs/design-migration/linear-*-tokens.json`, `docs/design-migration/*-final-measurements.json`, and the screenshots alongside them.

Verified through real local product flows: account creation/bootstrap, sign out/sign in, password validation, issue creation and editing controls, status persistence, comments, project creation/detail, repository creation and source browsing, list filtering/grouping, searchable selections, command navigation, workspace/account menus, sidebar collapse, workflow outline/graph/settings/history, trigger editor and dry-run panel, reset preview/cancel, appearance/reduced-motion controls, and missing/not-found views. Dialog Escape dismissal returns focus to its trigger and uses Base UI’s completed-close callback for exit transitions. Narrow workflow header actions wrap without horizontal content overflow. Mobile settings remain reachable through the Settings dialog. Light was restored in both applications.

Earlier existing-test run: **28/28**, with no tests added. Final build, lint, and workspace/root type checks passed. Changed source files pass formatting checks. These checks do not establish that every execution-dependent flow works: real runs, human checkpoints, preview artifacts, acceptance, publication effects, and agent outputs cannot be produced by the current backend. Their existing typed unavailable/missing states and controls are preserved; no executor or fabricated fixtures were added. Administrative permission mutations were not exhaustively exercised.

Purposeful differences:

- Ayumi keeps its own entities, workflow outline/graph, permission controls, wording, and Lucide branding. The workflow graph has no direct Linear equivalent; it shares the same surfaces, controls, type and density.
- The narrow and collapsed shell retains an icon rail for navigation. Settings use a compact navigation dialog on narrow screens. These keep existing destinations accessible without overflow.
- Repository cards become compact resource rows. Issue properties sit beside the document on wide screens and below it on narrow screens. No product action was removed.
- The sans font is open-source Inter Variable, matching Linear’s font; code uses the existing open-source Geist Mono instead of Linear’s proprietary Berkeley Mono.
- No Linear data mutations were made. Light/dark and List/Board were temporarily changed for inspection, then restored. A live Linear toast was not triggered because doing so could require a content mutation; Ayumi toast behavior was checked on the internal showcase. A logged-out Linear auth screen was unavailable in this signed-in profile, so Ayumi auth uses the observed shared control/typography patterns rather than claiming an exact login-screen copy.

The internal showcase is `/design-system`. App development remains at `http://localhost:3001`. Review data was created only in a separate local Design Review account/workspace, not in Linear or an existing user workspace.

## Documentation sources

- Base UI [quick start](https://base-ui.com/react/overview/quick-start), including root isolation and the current package name.
- Current [component documentation](https://base-ui.com/react/components/combobox), inspected for each primitive used; no competing component library remains in the application manifests.
- Linear live product: Team All issues (list/board/display options), full-screen issue detail and composer, Projects empty state, command menu, workspace menu, and Preferences settings. Captured colors come from computed custom properties and loaded theme definitions.

Commits: `0df2bd0` (foundation), `53c1176` (shell/shared interactions), `7c3bda8` (automation/settings), `1dd4a27` (issues/repositories/responsive refinements). Unrelated pre-existing changes remain in the working tree. Chrome MCP configuration already persists automatic Work-profile attachment; Chromium still owns its debugging enablement and connection prompt. The updated AGENTS.md documents this setup.
