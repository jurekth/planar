# Ayumi design migration

## Scope and baseline

Rebuild the presentation layer against the logged-in Linear product. Preserve routes, queries, mutations, validation, auth, authorization, workspace boundaries, draft/version semantics, and explicit execution-unavailable results. The working tree contains extensive pre-existing product changes; do not stage or commit those as redesign work.

Stack: Bun workspaces; React 19.3 (catalog), Vite 8, TanStack Router file routes, TanStack Query, oRPC, React Hook Form/Zod. React is compatible with Base UI. Shared components live in `packages/ui/src/components`; existing presentation is spread across `index.css`, `workspace.css`, `features/work/work.css`, and shared styles. Lucide supplies icons. Inter Variable and Geist Mono are already self-hosted via Fontsource. Base UI is already installed; verify/update the catalog version against current documentation. Remove the shadcn dependency and stylesheet.

Styling decision: shared semantic CSS variables in `packages/ui/src/styles/tokens.css`; plain component CSS with Base UI state attributes in `controls.css`; Tailwind utilities for layout where useful. Screens consume the shared UI package; raw Base UI imports belong only in that package. Root isolation keeps portals above application content. Light is the primary theme per the user’s clarification; retain dark support.

## Progress

- [x] Source inventory and Chrome MCP connection to the persistent Work profile
- [x] Start local app; create a separate local design-review account
- [ ] Complete live reference inspection and capture before states
- [x] Replace theme foundation and verify a component showcase
- [x] Rebuild app shell
- [x] Complete shared component layer
- [ ] Migrate and visually verify every screen below
- [ ] Verify keyboard/responsive behavior and run build/lint/type checks
- [ ] Commit logical redesign changes without including pre-existing product work

## Reference evidence

Chrome Work profile is connected. Linear content is read-only. User explicitly permits theme changes; light is the main focus. Account uses light theme explicitly, so OS dark emulation does not change the live theme. Do not enter billing or integrations. Settings reference inspection is limited to read-only presentation, per the mission's explicit inspection request.

Observed: All issues uses a 244px sidebar, inset rounded content surface, compact breadcrumb header, pill view controls, 36px group bars, 44px issue rows, 13px Inter labels, muted metadata, 28px controls. Display options is a compact anchored popup with tabs, label/value rows and property toggles. Command menu is an elevated searchable option list. Issue detail separates the document from properties. Evidence is stored in `docs/design-migration/`; captures first land in `/tmp` because Chrome MCP limits file access.

## Screen checklist and mapping

| Done | Ayumi route/surface                                                                            | Linear reference                                                   |
| ---- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [ ]  | `/login`: sign in and account creation                                                         | Sign-in form / compact labeled controls                            |
| [ ]  | Workspace bootstrap, onboarding, root loading/error/not found                                  | Empty/error surface                                                |
| [ ]  | Global shell and workspace/account menus                                                       | Workspace sidebar and workspace menu                               |
| [ ]  | `/my-issues`                                                                                   | My issues                                                          |
| [ ]  | `/issues`, creation/edit dialog, filters, grouping                                             | Team All issues, issue composer, display options                   |
| [ ]  | `/issue/$issueId`: properties, tags, comments, workflow invocation, review/acceptance/preview  | Full-screen issue detail, property popovers, activity              |
| [ ]  | `/attention`: checkpoint list and decision detail                                              | Inbox split list/detail                                            |
| [ ]  | `/projects`, project editor                                                                    | Projects list and project properties                               |
| [ ]  | `/projects/$projectId`                                                                         | Project overview and issues                                        |
| [ ]  | `/agents`, agent editor                                                                        | Settings-style resource list and editor                            |
| [ ]  | `/triggers`, trigger editor, dry run                                                           | Views list, filters and properties panel                           |
| [ ]  | `/workflows`                                                                                   | Views / projects list                                              |
| [ ]  | `/workflows/$workflowId`: outline, graph, inspector, validation, versions/diff/restore/publish | Issue list + detail inspector; custom graph in same token system   |
| [ ]  | `/runs/$runId`                                                                                 | Issue activity and properties; explicit unavailable/missing states |
| [ ]  | `/repositories`, create source dialog                                                          | Resource list and project creation dialog                          |
| [ ]  | `/repository/$repoId`: files, markdown, source preview, clone menu                             | Document detail and compact tables                                 |
| [ ]  | `/activity`                                                                                    | Activity list                                                      |
| [ ]  | `/settings`: workspace, members/roles, create workspace                                        | Settings navigation and form rows                                  |
| [ ]  | `/settings/tags`, `/settings/policies`: catalogue/editors                                      | Settings labels and resource lists                                 |
| [ ]  | `/settings/tag-flow`, `/settings/defaults`, `/settings/notifications`                          | Settings sections and confirmation dialog                          |
| [ ]  | `/preferences`: appearance, reduced motion, shortcuts                                          | Settings navigation and preference rows                            |
| [ ]  | Search/command palette                                                                         | Command menu                                                       |
| [ ]  | Internal foundation/component showcase                                                         | Numerical comparison against observed controls                     |

`/` redirects to My issues. No routes or product actions are to be removed.

## Shared component inventory

| Existing or required component                       | Base UI primitive / custom                                 | Migration |
| ---------------------------------------------------- | ---------------------------------------------------------- | --------- |
| Button, icon button                                  | Button                                                     | Pending   |
| Input                                                | Input, Field                                               | Pending   |
| Textarea                                             | Field.Control rendered as textarea                         | Pending   |
| Select                                               | Select                                                     | Pending   |
| MultiSelect                                          | Combobox multiple                                          | Pending   |
| Searchable choices / command options                 | Combobox / Autocomplete                                    | Pending   |
| Dropdown, account menu                               | Menu                                                       | Pending   |
| Row context menu                                     | ContextMenu                                                | Pending   |
| DisplayOptions, ToolbarPopover, CloneMenu, TagPicker | Popover / Combobox                                         | Pending   |
| Checkbox                                             | Checkbox                                                   | Pending   |
| RadioGroup, Radio                                    | RadioGroup, Radio                                          | Pending   |
| Switch                                               | Switch                                                     | Pending   |
| Tabs, view controls                                  | Tabs / ToggleGroup / Toggle                                | Pending   |
| Tooltip                                              | Tooltip                                                    | Pending   |
| Dialog, confirmations                                | Dialog / AlertDialog                                       | Pending   |
| ToastRegion                                          | Toast                                                      | Pending   |
| Scrollbars                                           | ScrollArea                                                 | Pending   |
| Divider                                              | Separator                                                  | Pending   |
| Field / form labels and errors                       | Field, Form                                                | Pending   |
| Sidebar groups / disclosure                          | Collapsible                                                | Pending   |
| Avatar                                               | Avatar, custom presence/group                              | Pending   |
| Badge / tag pill, keyboard hint                      | Custom                                                     | Pending   |
| Card / panel                                         | Custom; remove decorative card treatment where unnecessary | Pending   |
| Skeleton, PageLoading                                | Custom                                                     | Pending   |
| PageState, QueryFailure / empty state                | Custom                                                     | Pending   |
| ViewHeader, ListToolbar, GroupHeading                | Custom layout using shared controls                        | Pending   |
| IssueRows, catalogue/member/activity/repository rows | Custom semantic links/rows                                 | Pending   |
| Markdown/source/diff and workflow graph              | Custom document/data visualization                         | Pending   |

## Verification policy

The mission explicitly asks to run existing tests, superseding the earlier prohibition for this task. Add no new test suite. Build/lint/type checks and browser verification are required. Record actual checks and limitations here; never claim execution or effects that the backend does not provide.

## Implementation and checks (in progress)

- Base UI updated from 1.8.0 to 1.9.0. Removed shadcn and tw-animate-css. Replaced the old three screen stylesheets with a fresh application stylesheet and product stylesheet; tokens and interactive states live in the UI package.
- Shared controls use Base UI. Command navigation and searchable multiselects now delegate filtering, highlighting, focus and dismissal to Combobox. Workspace/automation groups use Collapsible; settings navigation uses the left rail. At narrow widths, a Settings dialog retains access to every settings destination.
- Light is primary; dark tokens were captured by temporarily switching Linear’s theme, then restoring Light. Board layout was inspected and restored to List. No Linear entities were created or edited.
- Browser checks: issue creation with outcome and acceptance criteria; keyboard status mutation; persisted comment; command filtering/arrow navigation/Enter; workflow outline/graph, settings disclosure, and history; project creation and detail; shared foundation render. More screen and responsive checks follow.
- First build and lint passed. Existing tests: **28 passed, 0 failed** (7 files, 172 expectations). Workspace package type checks passed; the subsequent root TypeScript invocation was terminated and is being rerun independently. No test suite added.
- Workflow graph retains all connection paths and shows outcome labels for the selected step, preventing overlapping labels; the properties inspector retains all outcome controls. This is a deliberate presentation change to make existing routing readable.
