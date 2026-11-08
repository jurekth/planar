# Ayumi design migration

## Scope and current evidence

React 19 / Vite 8, TanStack Router file routes, TanStack Query, Tailwind 4,
Base UI primitives and Lucide. All `src/api/` modules, Vite proxy, auth token,
Forgejo, schemas and seed infrastructure remain untouched. The working tree
already contained frontend edits and deleted PLAN/PROGRESS documents at start.

Live backend: Forgejo on localhost:3000 responds successfully. Real data powers
workspace repositories/profile, repository metadata, branches, tree, file/readme,
issues, comments, issue create/close/reopen, PRs, changed files, commits and diffs.
Planning briefs/board/milestones have no API; move their existing fixtures to
`src/mocks/`, disabled by default via `?mock=1`. Runs, logs, checks, deployments
and approval gates have no API and need honest empty states or opt-in fixtures.

## Reference evidence

2026-11-08: Connected Chrome started with only about:blank. Linear `/login` is
signed out. Incorrect default Chrome was identified; authenticated workspace inspection
was initially pending. Chrome 148 at ~/.config/chrome-148-linear is now
connected and authenticated; default Codex MCP launcher updated outside repo. No Linear writes performed. Read-only inspection of computed root
styles and loaded `https://static.linear.app/client/assets/style-2bWcsxWa.css`
proves: Inter Variable; weights 450/500/600/700; small 13px, regular 15px,
mini 12px, titles 20/24/36px; sidebar 244px; dark base #121213, sidebar #09090a,
border #212224; light base #f9f9fa, sidebar #efeff0, border #e2e2e2;
focus #6d78d5 / 1px; transition 100/250/350ms. Other tokens remain provisional
until authenticated inspection. Use open-source Inter and Geist Mono rather
than redistributing the reference's licensed Berkeley Mono.

## Checklist (checked only after implementation and browser verification)

- [ ] Foundation: central tokens, typography, reset, dark/light, motion, focus
- [ ] Internal foundation preview; compare computed values with reference
- [ ] App shell: workspace/project navigation, collapse/resize, breadcrumbs
- [ ] Buttons, inputs, textarea, select, checkbox, toggle, tabs, badges, avatars
- [ ] Menus, popovers, tooltips, dialogs, toast, keyboard hints, command palette
- [ ] Status/priority icons, row/table patterns, empty/loading/error states
- [ ] `/`: workspace projects → Linear project list (real repositories)
- [ ] `/:owner/:repo/plan`: board, milestones, brief detail → board/projects/issue
- [ ] `/:owner/:repo`: repository root → dense list plus properties
- [ ] `/:owner/:repo/tree/*`: directory/file/markdown/image/source → list/code
- [ ] `/:owner/:repo/issues`: issue list → Linear issue list (real data)
- [ ] `/:owner/:repo/issues/new`: creation form → Linear issue creation
- [ ] `/:owner/:repo/issues/:number`: issue, properties, activity → issue detail
- [ ] `/:owner/:repo/pulls`: PR list → issue rows with review status
- [ ] `/:owner/:repo/pulls/:number`: PR detail/files/diff → detail/code extension
- [ ] `/:owner/:repo/commits`: commit list → dense activity rows
- [ ] `/:owner/:repo/commits/:sha`: commit detail/diff → detail/code extension
- [ ] Pipeline: runs/timeline/logs/checks/deployments/approval surfaces
- [ ] Responsive and keyboard verification of every screen and shared surface
- [ ] Build/typecheck; existing lint/tests if available; real write flow regression
- [ ] Backend diff audit, isolated/off-by-default mocks, old-style removal
- [ ] Final authenticated comparison, screenshots, screen mapping/report

## Verification log

- Initial backend version endpoint: HTTP 200.
- Local Vite started at http://127.0.0.1:5173.
- No lint or test scripts exist in package.json; use build and TypeScript plus
  browser regression checks. Do not claim nonexistent suites passed.

- Authenticated issue list, display menu, and issue detail inspected read-only.
  Screenshots retained in /tmp; light computed values recorded in
  docs/design/linear-light-tokens.json with account labels removed.
- Internal /design-system rendered in Chrome 148 at 1440x900; 13px body,
  244px sidebar token, nine pipeline states verified. Build and tsc passed.
- OS dark emulation did not change Linear's explicitly selected light theme;
  dark workspace comparison still pending. Do not call light values dark.
