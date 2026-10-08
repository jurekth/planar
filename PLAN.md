# Plan

Follow PROMPT.md's loop: read this checklist and the last 50 progress lines,
inspect Git status/history, resolve dirty work or failed verification, and work
on the first unchecked task only. Verify before checking off a task, append to
PROGRESS.md, commit, and end the iteration. After more than two blocked
attempts, label the task `[BLOCKED]` and proceed to the next unblocked task.

## Phase 0: Backend + demo data

- [ ] docker-compose.yml: pinned Forgejo image, SQLite, INSTALL_LOCK=true, registration disabled, port 3000
- [ ] Create admin + demo user via `forgejo admin user create`
- [ ] seed.sh: create one repo via API/git with a markdown README, nested folders, code in 2–3 languages, a second branch, approximately 10 commits, 3–4 issues with comments, and one open PR
- [ ] Verify seeded data in Forgejo's own UI/API

## Phase 1: Scaffold

- [ ] Vite + React + strict TypeScript, Tailwind, shadcn init, TanStack Router file-based plugin, TanStack Query
- [ ] Vite proxy: `/api` → `http://localhost:3000`
- [ ] Generate openapi-typescript schema from `/swagger.v1.json` into `src/api/` and configure openapi-fetch
- [ ] shadcn components: button, input, tabs, dropdown-menu, avatar, badge, card, table, skeleton, separator, textarea, command
- [ ] Root layout with header

## Phase 2: Auth

- [ ] Login form → `POST /users/{user}/tokens` with Basic auth → store token → openapi-fetch Authorization middleware
- [ ] Router beforeLoad guard, `GET /user` for current user, logout

## Phase 3: Read-only code browsing

- [ ] Repo list/dashboard, repo header + stats, branch switcher
- [ ] File tree + breadcrumbs using `contents/{path}?ref=`, splat routes for nested paths
- [ ] README: base64 → UTF-8 with TextDecoder → markdown; rewrite relative links/images
- [ ] File viewer with shiki; binary/image/large-file handling with view-raw fallback
- [ ] Commit history with sha/path filters, commit detail with diff

## Phase 4: Issues and PRs

- [ ] Issues list with open/closed tabs, labels, search; issue detail with comment thread
- [ ] Create issue, add comment, close/reopen with useMutation and invalidateQueries
- [ ] PR list + detail, read-only

## Phase 5: Polish

- [ ] Skeletons, per-route error boundaries, 404 route
- [ ] Dark mode toggle, responsive layout
- [ ] Command palette (cmdk), clone-URL dropdown

## Completion audit

- [ ] From a clean checkout, `docker compose up` + `./seed.sh` + `pnpm dev` produces a working app
- [ ] Live smoke check: log in, open demo repo, browse any branch, read highlighted files/README, view history/diff, create/comment on/close an issue
- [ ] `pnpm typecheck`, `pnpm build`, and `pnpm lint` (if configured) pass; API/UI tasks verified against live Forgejo
- [ ] README.md documents setup in fewer than 10 lines
- [ ] Every requirement verified; append `ALL TASKS COMPLETE` as the final PROGRESS.md line
