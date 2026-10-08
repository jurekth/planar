# Progress (append-only)

## 2026-10-08 — Iteration 1: initialize state and begin Compose task

- Read PROMPT.md; workspace initially contained only that file, with no Git repository or state files. Created the ordered phase checklist, including the final completion audit.
- First selected task: Forgejo Docker Compose configuration. No other phase task started.
- Environment: Node v24.13.1; enabled pnpm through Corepack (12.10.1). Docker's Linux symlink is unavailable because Docker Desktop WSL integration is inactive. The Windows Docker CLI exists, but its desktop-linux engine was initially stopped. Passwordless sudo and rootless Docker prerequisites are unavailable.
- Verification gate ordering: PROMPT.md requires frontend typecheck/build before checking off even Phase 0 tasks, but the frontend scaffold is a later task. Do not create fake passing scripts or check off backend tasks without these gates; record the dependency until the real scaffold exists.

## 2026-10-08 — Current-prompt iteration 1: Docker Compose

- Recreated PLAN.md for the revised prompt (Bun, no frontend auth, one task per iteration, no tests); retained the earlier progress log as history. The referenced phases are absent from the current prompt, so the checklist supplies practical phases for the requested demo.
- Added docker-compose.yml: Forgejo 16.0.5, SQLite in a named volume, installation locked, registration/SSH disabled, HTTP bound to 127.0.0.1:3000. Used official Docker/config docs and https://forgejo.org/download/ for the version; runtime startup was not attempted. Next task: seed the demo user/repository and ignored .env token.

## 2026-10-08 — Current-prompt iteration 2: repeatable seed script

- Added executable seed.sh, Bun setup script scripts/seed.ts, and ten fixture files: public demo/hello-forgejo, nested TypeScript/Python/HTML/CSS, UTF-8 Markdown with relative links/image, ten commits, feature branch, three labeled issues with comments (one closed), and an open PR. Reruns preserve existing content; the CLI-generated demo token is stored only in ignored, mode-600 .env and never printed.
- Consulted official Forgejo CLI docs and code.forgejo.org/swagger.v1.json for API fields. Live seeding via DOCKER_BIN=docker.exe ./seed.sh stopped at Compose startup: Docker Desktop's Linux engine pipe is missing; Linux docker also lacks WSL integration. Script implementation is complete, but backend data/token remain uncreated until Docker is available. Next task: frontend scaffold.

## 2026-10-08 — Current-prompt iteration 3: frontend scaffold

- Added Bun package scripts/lockfile, Vite + React + strict TypeScript, Tailwind's Vite plugin, shadcn's base-nova neutral setup with Button/Card, file-based TanStack Router generation, and the Query provider/router context. A minimal landing page uses the generated UI components; bun run build succeeded and generated src/routeTree.gen.ts. No tests or typecheck were added or run.
- User reports Linux Docker is available; its CLI now runs, but docker info still reported a missing /var/run/docker.sock. Backend seeding remains pending. Next task: the server-only /api token proxy and .env.example.

## 2026-10-08 — Current-prompt iteration 4: server-only API token proxy

- Configured /api → http://localhost:3000 in vite.config.ts; loadEnv reads FORGEJO_DEMO_TOKEN and the proxy overwrites each outgoing Authorization header server-side. Added credential-free .env.example, an actionable missing-token dev startup error, and disabled preview proxy inheritance so this convenience remains dev-only.
- bun run build passed before the interruption; resumed to record and commit the completed task without repeating it. Live auth remains unverified because the last Docker check reported a missing /var/run/docker.sock. Next task: generate the typed API client from Forgejo's Swagger document.

## 2026-10-08 — Current-prompt iteration 5: generated Forgejo API client

- Added bun run api:generate, converting live Swagger 2.0 with swagger2openapi before openapi-typescript; generated the full src/api/schema.d.ts from localhost:3000/swagger.v1.json and added an openapi-fetch client at /api/v1 with no browser auth. Selected TypeScript 5.9.3 to satisfy the generator's declared ^5.x peer dependency; generation succeeded. No tests or typecheck were added or run.
- Docker Desktop's Windows CLI now reaches engine 29.2.0; started the existing Compose service with docker.exe --context desktop-linux compose --project-name ayumi -f - up -d < docker-compose.yml. Forgejo 16.0.5 is live at localhost:3000; Linux's default socket is still absent. Demo user/data/token seeding is still pending: use DOCKER_BIN=docker.exe bun run seed as a prerequisite for the next task, the current-user header.

## 2026-10-08 — Current-prompt iteration 6: root layout and current-user header

- Added the shared root layout, home/repositories navigation, and a TanStack Query header backed by typed GET /user, with shadcn avatar/fallback, loading skeletons, and profile-error retry. DOCKER_BIN=docker.exe bun run seed completed after fixing the empty-repository [] response that previously skipped missing seed files; .env remains ignored.
- Dev server runs at http://127.0.0.1:5173/ (session 92309); its /api/v1/user returned HTTP 200, login demo, and the avatar URL without client auth headers. Opened the app in Chrome and bun run build passed; no tests/typecheck were added or run. Next task: repository dashboard and repository layout with metadata, navigation, branches, and clone URL.

## 2026-10-08 — Current-prompt iteration 7: repository dashboard and layout

- Replaced the landing page with live /user/repos cards; added nested repository layout, shared metadata query, visibility/stats/About panel, section tabs with API counts, URL-backed branch selection and latest-commit metadata, plus a clone dropdown/copy button. Issues/pulls/commits route destinations currently link onward to Forgejo; their full SPA views remain in the planned tasks.
- bun run build passed; Chrome checks confirmed dashboard → repository navigation, feature/welcome-banner selection updating both ref URL and commit metadata, successful clone copying, and tab navigation retaining ref, with no console errors observed. No tests/typecheck added or run. Next task: nested file tree and breadcrumbs using the contents API.

## 2026-10-08 — Current-prompt iteration 8: nested file browser and breadcrumbs

- Added /$owner/$repo/tree/$ splat routing, shared root/nested code layout, contents queries keyed by owner/repo/ref/path, directory-first listings, ancestor/parent breadcrumbs, file metadata/raw links, and active Code navigation on nested paths. Branch changes retain the current path; handled Forgejo's directory-array response despite the file endpoint's single-object Swagger declaration.
- bun run build passed; Chrome checks covered root → src → src/lib → greeting.ts, changing to feature/welcome-banner without losing the directory, branch-specific raw URL, and returning through the src breadcrumb with ref intact. No console errors observed; no tests/typecheck added or run. Next task: UTF-8 Markdown README rendering and relative links/images.

## 2026-10-09 — Current-prompt iteration 9: README Markdown

- Added react-markdown and remark-gfm, UTF-8 decoding of Forgejo's base64 content, README previews in directory listings, and Markdown rendering on file pages. Relative links resolve within repository tree routes with the selected ref; relative images use the ref-aware raw API endpoint through the existing dev proxy.
- bun run build passed; Chrome showed the Unicode title, GFM table, loaded banner image, and branch-preserving README/guide links with no console errors. No tests or typecheck were added or run. Next task: source files with shiki and image/binary/large-file raw fallbacks.

## 2026-10-09 — Current-prompt iteration 10: file previews

- Added lazy Shiki highlighting in a custom source panel, image previews through the selected-ref raw API URL, and raw fallbacks for binary or files over 512 KiB. Shared UTF-8 decoding and raw URL helpers also keep README images and file views consistent. User asked for original component design rather than a 1:1 GitHub copy; the source viewer uses its own labeled panel and Vitesse theme.
- bun run build and bunx tsc --noEmit passed; Chrome displayed highlighted TypeScript and the SVG image on the feature branch, with the raw URLs preserving its ref and no source-view console errors. No tests were added or run. Next task: commit history and detail with diffs.

## 2026-10-09 — Current-prompt iteration 11: commit history and detail

- Replaced the Forgejo handoff with a selected-branch commit timeline and an in-app commit detail route. Both use the typed API; detail shows metadata, changed-file statuses, additions/deletions, readable diff sections, and a raw diff link. The view uses its own timeline and panel design rather than copying GitHub. Forgejo sends diffs as text, so the typed client request explicitly uses parseAs: "text".
- bun run build and bunx tsc --noEmit passed. Chrome showed 11 feature-branch commits, navigated to the latest detail, and rendered its added banner line with no console errors. No tests were added or run. Next task: issue list, filtering, detail, and comments.

## 2026-10-09 — Current-prompt iteration 12: issue browsing

- Added typed issue list/detail/comment queries, URL-backed open/closed filtering, and in-app issue conversation pages with Markdown bodies, labels, author metadata, and existing comments. The list excludes pull requests and uses a conversation-board layout; the repository tabs now pass only the selected ref so issue filter state stays local to the issues view.
- bun run build and bunx tsc --noEmit passed. Chrome showed two open issues, one closed issue, preserved the closed filter through detail/back navigation, rendered the open issue's GFM checklist and seeded comment, and reported no console errors. No tests were added or run. Next task: issue creation, comments, and close/reopen mutations.

## 2026-10-09 — Current-prompt iteration 13: issue actions

- Added typed Forgejo mutations for creating issues, posting comments, and closing/reopening issues. The new-issue form and detail-page actions show pending/errors, trim input, and invalidate issue lists, detail, comments, and repository counts as appropriate; status changes also update the issue filter URL so Back returns to the right list.
- bun run build and bunx tsc --noEmit passed. Chrome created demo issue #5, posted a Markdown comment, closed and reopened it, and showed refreshed counts/list data with no console errors. This disposable issue remains open as a workflow example. No tests were added or run. Next task: read-only pull request list and detail with changed files/diffs.

## 2026-10-09 — Current-prompt iteration 14: pull request browsing

- Added typed read-only PR list/detail, changed-file, and text-diff queries, with open/closed filtering and a distinct review-desk layout. Detail shows author, branch comparison, body, file stats, links to files on the PR head branch, and the diff. Extracted the existing commit diff renderer into a shared panel so both views present changes consistently.
- bun run build and bunx tsc --noEmit passed. Chrome opened the seeded PR #4, showed its changed banner file and added line, followed the file link to feature/welcome-banner, and confirmed the commit diff still renders; no console errors. No tests were added or run. Next task: loading, empty, error, not-found, and responsive states.

## 2026-10-09 — Current-prompt iteration 15: app states and mobile layout

- Added shared loading, empty, error, and missing-resource panels; root route boundaries now handle unknown URLs and render errors. Repository, code, contents, issue/PR/commit lists, and detail pages use these states, while invalid numeric issue/PR URLs avoid API requests. Tightened mobile spacing, branch selector width, PR branch labels, and scrollable repository tabs.
- bun run build and bunx tsc --noEmit passed after fixing the root error boundary's unknown error type. No new tests were added; per user direction, skipped further browser verification and moved on. Next task: README setup and auth-model documentation.

## 2026-10-09 — Current-prompt iteration 16: local setup documentation

- Documented the Bun and Docker Compose setup, repeatable seeding, local URLs, API type regeneration, and the development-only Vite proxy token model in README.md. All planned tasks are now checked off.
- Skipped additional verification per user direction; this iteration only changes documentation and plan/progress tracking.

## 2026-10-09 — PM-first demo direction

- Built a planning-first workspace and Project space with a sample flow board, roadmap, work-item briefs, acceptance checks, and links to seeded files, issues, commits, and PRs. The PM data is frontend sample content; future agent handoff is represented as context, not an active workflow.
- Renamed the app header to Ayumi, put Project space before Code, and updated README. `bun run build` and `bunx tsc --noEmit` passed. Did not add tests or broaden verification.
