# GOAL

Build a basic GitHub-style web frontend on top of a self-hosted Forgejo instance.
No custom backend: a React SPA talks directly to Forgejo's REST API (/api/v1).
One seeded demo repo is enough.

# TECH STACK (fixed, do not substitute)

- Vite + React + TypeScript (strict)
- Tailwind CSS + shadcn/ui
- TanStack Router (file-based routing plugin)
- TanStack Query
- openapi-typescript + openapi-fetch for a typed API client (generated from Forgejo's /swagger.v1.json)
- react-markdown + remark-gfm, shiki for syntax highlighting
- pnpm, Docker Compose for Forgejo (SQLite)

# STATE FILES (your memory between iterations)

- `PLAN.md`: the phased task checklist (create it in iteration 1 from the phases below).
- `PROGRESS.md`: append-only log: what you did, what broke, decisions made, gotchas learned.
- Git history: commit after every completed task.

# LOOP PROTOCOL: every iteration, do exactly this

1. Read `PLAN.md` and the last ~50 lines of `PROGRESS.md`. Run `git status` and `git log --oneline -10`.
2. If the working tree is dirty or the last verification failed, fix that FIRST before starting anything new.
3. Pick the FIRST unchecked task in `PLAN.md`. Work on only that task.
4. Implement it. Prefer the simplest thing that works; no speculative abstractions.
5. Verify (see below). Do not mark the task done unless verification passes.
6. Check the task off in `PLAN.md`, append a short entry to `PROGRESS.md`, and `git commit` with a clear message.
7. If a task is blocked for more than 2 attempts, write the blocker to `PROGRESS.md`, mark the task `[BLOCKED]`, and move to the next unblocked task.
8. End the iteration. Do not chain into the next task.

# VERIFICATION (required before checking off any task)

- `pnpm typecheck` and `pnpm build` pass with zero errors.
- `pnpm lint` passes (if configured).
- For anything that talks to the API: confirm against the live local Forgejo with `curl`, or a small script. Don't assume response shapes; read the generated types or the real response.
- For UI tasks: run the dev server and confirm the route renders real data from Forgejo (use Playwright or curl against the dev server if no browser is available). No hardcoded mock data in the final code.

# PHASES (turn these into the checklist in PLAN.md, in this order)

**Phase 0: Backend + demo data**
- docker-compose.yml: pinned Forgejo image, SQLite, INSTALL_LOCK=true, registration disabled, port 3000
- Create admin + demo user via `forgejo admin user create`
- `seed.sh`: creates ONE repo via API/git with: markdown README, nested folders, code in 2-3 languages, a second branch, ~10 commits, 3-4 issues with comments, 1 open PR
- Verify the seeded data in Forgejo's own UI/API

**Phase 1: Scaffold**
- Vite + React + TS, Tailwind, shadcn init, TanStack Router plugin, TanStack Query
- Vite proxy: `/api` -> `http://localhost:3000` (no CORS)
- Generate typed client from `/swagger.v1.json` into `src/api/`
- shadcn components: button, input, tabs, dropdown-menu, avatar, badge, card, table, skeleton, separator, textarea, command
- Root layout with header

**Phase 2: Auth**
- Login form -> `POST /users/{user}/tokens` (Basic auth) -> store token -> openapi-fetch middleware adds `Authorization: token ...`
- Router `beforeLoad` guard; `GET /user` for current user; logout

**Phase 3: Read-only code browsing**
- Repo list/dashboard, repo header + stats, branch switcher
- File tree + breadcrumbs (`contents/{path}?ref=`), splat routes for nested paths
- README rendering (base64 -> UTF-8 via TextDecoder -> markdown; rewrite relative links/images)
- File viewer with shiki; handle binary/image/large files with a "view raw" fallback
- Commit history (`commits?sha=&path=`), commit detail with diff

**Phase 4: Issues and PRs**
- Issues list (open/closed tabs, labels, search), issue detail with comment thread
- Mutations: create issue, add comment, close/reopen (`useMutation` + `invalidateQueries`)
- PR list + detail (read-only; merge is out of scope)

**Phase 5: Polish**
- Skeletons, per-route error boundaries, 404 route
- Dark mode toggle, responsive layout
- Command palette (cmdk), clone-URL dropdown

# CODING RULES

- Use `queryOptions()` factories in `src/api/queries/`; call `queryClient.ensureQueryData` in route loaders; set `defaultPreload: 'intent'`.
- No `any`. Types come from the generated schema.
- Pagination uses `page`/`limit` + `X-Total-Count` header.
- Keep components small; use shadcn primitives instead of custom-styled elements.
- Never commit secrets or tokens. Dev credentials live in `.env.example` only.
- Do not add libraries outside the stack without writing the reason in `PROGRESS.md`.

# OUT OF SCOPE (do not build)

Registration, OAuth, orgs/teams, notifications, file editing/uploading, PR merge/review, SSH key management, multi-repo support, admin UI, tests beyond smoke checks.

# DEFINITION OF DONE

All must be true:
1. `docker compose up` + `./seed.sh` + `pnpm dev` gives a working app from a clean checkout.
2. A user can log in, open the demo repo, browse the tree on any branch, read highlighted files and the README, view commit history and a diff, and create/comment on/close an issue.
3. `pnpm typecheck && pnpm build` pass.
4. README.md documents setup in under 10 lines.

When ALL of the above are verified, write `ALL TASKS COMPLETE` as the final line of `PROGRESS.md` and output exactly: `<promise>COMPLETE</promise>`
Do not output that string at any other time.
