# Ayumi design migration

## Scope and current evidence

React 19 / Vite 8, TanStack Router file routes, TanStack Query, Tailwind 4,
Base UI primitives and Lucide. All `src/api/` modules, Vite proxy, auth token,
Forgejo, schemas and seed infrastructure remain untouched. The working tree
already contained frontend edits and deleted PLAN/PROGRESS documents at start.

Live backend: Forgejo on localhost:3000 responds successfully. Real data powers
workspace repositories/profile, repository metadata, branches, tree, file/readme,
issues, comments, issue create/close/reopen, PRs, changed files, commits and diffs.
Planning briefs/board/milestones have no API; their existing typed fixtures are
in `src/mocks/`, disabled by default via `?mock=1`. Runs, logs, checks, deployments
and approval gates have no API and need honest empty states or opt-in fixtures.

## Reference evidence

The initially connected Chrome was the wrong instance. At the user's direction,
Chrome 148 was launched with `~/.config/chrome-148-linear`. Codex's default
Chrome MCP configuration now points to `~/.local/bin/chrome-linear-mcp`, which starts or attaches
to this profile on loopback port 9222. Configuration backup is outside the repo. This session inspected that browser
directly through its local DevTools connection; a new MCP connection uses the
updated launcher.

Read-only authenticated reference inspection: shell, issue list/detail, display
menu, and command palette. Inter Variable is loaded from the reference's font
request and implemented using the open-source Fontsource distribution. Geist
Mono substitutes for the licensed Berkeley Mono. No reference account content is copied into
Ayumi and no Linear write actions are used.

The loaded client stylesheet supplies font sizes 12/13/15/18/20/24/36px,
weights 450/500/600/700, a 244px sidebar, 1px focus ring, and 100/250/350ms
transitions. The loaded `startup-root.C6fghI-9.js` exports the pure dark theme
generator. Its values were extracted read-only for main, sidebar, menu and
raised surfaces, including exact LCH colors, borders, controls and shadows.
See `docs/design/linear-dark-tokens.json`, `linear-dark-surfaces.json`, and
`linear-light-tokens.json` (account labels removed).

The same bundle exposes geometry: 8px outer margin, 12px main radius, 28px
sidebar controls, 36px group headers, 44px issue rows, 48px project rows.
These replace the initial provisional fallback tokens in `src/theme.css`.
Linear's persisted appearance is light; OS dark emulation does not override it.
Dark values are verified against its original generator rather than changing
account settings. The user's later instruction makes light the primary and
default theme; final comparisons and saved screenshots use light mode. Temporary CSS preview experiments were removed and are not
claimed as a persisted dark-theme screenshot.

## Checklist (checked only after implementation and browser verification)

- [x] Foundation: central tokens, typography, reset, dark/light, motion, focus
- [x] Internal foundation preview; compare computed values with reference
- [x] App shell: workspace/project navigation, collapse/resize, breadcrumbs
- [x] Buttons, inputs, textarea, select, checkbox, toggle, tabs, badges, avatars
- [x] Menus, popovers, tooltips, dialogs, toast, keyboard hints, command palette
- [x] Status/priority icons, row/table patterns, empty/loading/error states
- [x] `/`: workspace projects → Linear project list (real repositories)
- [x] `/:owner/:repo/plan`: board, milestones, brief detail → board/projects/issue
- [x] `/:owner/:repo`: repository root → dense list plus properties
- [x] `/:owner/:repo/tree/*`: directory/file/markdown/image/source → list/code
- [x] `/:owner/:repo/issues`: issue list → Linear issue list (real data)
- [x] `/:owner/:repo/issues/new`: creation form → Linear issue creation
- [x] `/:owner/:repo/issues/:number`: issue, properties, activity → issue detail
- [x] `/:owner/:repo/pulls`: PR list → issue rows with review status
- [x] `/:owner/:repo/pulls/:number`: PR detail/files/diff → detail/code extension
- [x] `/:owner/:repo/commits`: commit list → dense activity rows
- [x] `/:owner/:repo/commits/:sha`: commit detail/diff → detail/code extension
- [x] `/pipeline`: runs/timeline/logs/checks/deployments/approval surfaces
- [x] `/preferences`: local appearance and shortcuts → settings layout
- [x] Responsive and keyboard verification of every screen and shared surface
- [x] Build/typecheck; existing lint/tests if available; real write flow regression
- [x] Backend diff audit, isolated/off-by-default mocks, old-style removal
- [x] Final authenticated comparison, screenshots, screen mapping/report

## Verification log

- Real Forgejo responds at localhost:3000; Vite at http://127.0.0.1:5173.
- Build and strict TypeScript checks pass, including unused declarations.
  There are no pre-existing lint or test scripts; none are claimed to pass.
- All original routes rendered in Chrome 148 against the live backend.
  Issue/PR/commit rows measure 44px; sidebar 244px, collapsed width 56px.
- Command palette focus, Ctrl+K, Escape, sidebar collapse and narrow 390px
  shell verified. The comprehensive desktop/mobile sweep passes all 48 cases
  at 1440×900 and 390×844, with no page overflow, unnamed accessibility controls,
  or application runtime exceptions. See screen-verification.json.
- Real issue creation, comment, close, reopen, close, list invalidation and 404
  handling passed. The single verification issue (#6) is left closed, titled
  `[UI verification] Ayumi frontend regression`. See write-regression.json.
- Planning fixtures render zero cards by default and five only with `?mock=1`.
- Source highlighting now responds to both themes. PR and commit diffs use
  semantic line colors and old/new line gutters; downloads and file links remain.
- `/pipeline` has honest default empty states. Opt-in run/deployment fixtures
  and local approval actions are isolated under `src/mocks/`; no runtime API
  exists and no runtime/approval writes are simulated as backend success.
- Every route supports opt-in `?preview=loading|empty|error`; this clearly
  labeled verification override replaces the whole view and is off by default.
  Live query-specific loading/errors and mutations retain their original logic.
- Backend/code contract audit remains clean: no API, schema, server, proxy,
  auth, seed, infrastructure or endpoint modifications.

## Intentional product adaptations

Repository navigation needs code, PR and commit tabs in addition to planning.
Diffs, run timelines, terminal logs and verification checks extend the same
surface/type/status system. Current permissions and mutations remain those
provided by Forgejo. Settings change browser-local appearance only. No fake
workspace/team/integration management or runtime connectivity is introduced.

## Final screen mapping and data policy

| Ayumi surface           | Reference structure                            | Data / behavior                                                            |
| ----------------------- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| Workspace projects      | Project list                                   | Real repositories; filtering, ordering and project switcher                |
| Project plan            | Issue board, grouped list, milestones          | Existing five briefs moved to typed opt-in fixtures; empty by default      |
| Work-item brief         | Issue content and properties dialog            | Sample acceptance checks, owner, effort and real repository links          |
| Repository / directory  | Dense list with a properties column            | Real branches, metadata, files, sorting and parent navigation              |
| File / Markdown / image | Content panel / code extension                 | Real UTF-8, relative links/images, raw downloads and source highlighting   |
| Issues                  | Grouped issue list                             | Real open/closed issues, labels, comments, filtering and ordering          |
| New issue               | Minimal issue creation form                    | Original full-page route and real validated create flow retained           |
| Issue detail            | Content, properties and activity               | Real Markdown, comments, assignees/labels, close/reopen and status picker  |
| Pull requests           | Issue rows with review status                  | Real open/closed proposals, branch metadata and change statistics          |
| Pull request detail     | Issue detail plus review/code panels           | Real description, file links, diff and download                            |
| Commits                 | Dense activity rows                            | Real branch history, author, timestamp and statistics                      |
| Commit detail           | Detail header plus code panels                 | Real message, SHA, file count, diff and download                           |
| Runs                    | Status rows and issue-activity timeline        | Empty by default; typed opt-in sample sessions, steps and logs             |
| Deployments             | Status rows and check groups                   | Empty by default; typed opt-in verification previews                       |
| Needs review            | Inbox-style review queue                       | Empty by default; sample approval/request-changes updates local state only |
| Preferences             | Secondary sidebar and centered settings column | Real browser-local appearance/motion; no account/settings APIs invented    |
| Foundations             | Internal component verification page           | Type, surfaces, states, priority/status, controls and preview-state links  |

## Final checks

- `bun run build` passes; `bunx tsc --noEmit --noUnusedLocals --noUnusedParameters`
  passes. `git diff --check` passes. No pre-existing lint/unit-test commands exist.
- 48 route/viewport cases pass, including live files, source, Markdown, image,
  real issue/PR/commit details, sample/empty pipeline and visual state overrides.
- 27 interaction checks pass, including focus restoration, commands, context
  menus, resize/collapse, planning views, branch navigation, property writes,
  appearance/motion, accessible tooltips, toasts and sample review transitions.
- Two additional approval-shortcut checks pass: request-changes removes work
  from the queue, and an approval cannot act through another foreground dialog.
- 18 independent color/geometry comparisons match the reference exactly.
  Inputs also measure 8px radius, 6px/12px padding, 13px font and 1px border.
  Computed shared transitions match 100ms and the extracted easing curve.
- The final review confirms light mode without a saved preference, the real
  repository switcher, the 18px creation-title role, required/max-255 validation,
  blocked whitespace submissions and the closed verification issue #6.
- The two previously unnamed Markdown task checkboxes now inherit their task
  text as accessible labels. The task content and read-only state are preserved.
- Backend/API/schema/proxy/auth/seed/infrastructure files are unchanged from
  the starting revision. Original user changes to PROMPT.md and deletions of
  PLAN.md/PROGRESS.md were left outside the migration commits.

Evidence is in `docs/design/`: token-verification.json,
screen-verification.json, interaction-verification.json,
approval-shortcuts.json, write-regression.json and final-review.json.

## Deliberate deviations and reference limits

- Light is primary per the user's follow-up; both themes remain supported.
- Geist Mono substitutes for the reference's licensed Berkeley Mono.
- Repository tabs, diff gutters, session logs, checks and agent avatars extend
  the reference language for this product's engineering workflow.
- Issue creation keeps its existing full-page route rather than forcing a modal
  navigation model. Existing validation, permissions and writes are preserved.
- The command palette searches real projects and open issues in the selected
  repository, and exposes working navigation/create commands. Unsupported
  workspace-wide mutations are not presented as working actions.
- The reference account has no populated projects and its cycles URL is not
  available. No projects/cycles were created or features enabled to obtain them.
  Project/board structure was also studied from the public reference patterns
  and loaded client styles. The existing app has no cycle screen to migrate.
- Reference appearance stayed read-only. The dark palette was extracted from
  its original generator; final live side-by-side comparison uses light mode.
- No backend exists for planning/runtimes/deployments/approvals. Those screens
  intentionally remain empty outside the explicit sample switch. Sample actions
  cannot claim a backend write succeeded.

## Screenshots

Final Ayumi captures use the confirmed Chrome 148 profile and light mode:

- [Issue list](docs/design/screenshots/issues-light.png)
- [Planning board (explicit sample mode)](docs/design/screenshots/planning-light.png)
- [Issue detail](docs/design/screenshots/issue-detail-light.png)
- [Pipeline (explicit sample mode)](docs/design/screenshots/pipeline-light.png)
- [Narrow issue list](docs/design/screenshots/issues-mobile.png)

Reference-account screenshots remain outside the repository under `/tmp`.
