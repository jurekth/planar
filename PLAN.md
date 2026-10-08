# Plan

Follow the current PROMPT.md: read this file and the last ~30 lines of
PROGRESS.md, work only on the first unchecked task, implement the simplest
working solution, check it off, append a short progress note, commit, and end
the iteration. After two failed attempts, record the blocker and mark the task
`[SKIPPED]` before moving on in the next iteration. Do not write tests or add
test/typecheck/verification tasks.

The current prompt does not include the referenced phase list. These phases
cover its GitHub-style demo goal and fixed stack. Use Bun throughout. The SPA
has no login, logout, token storage, or client Authorization headers; only the
Vite dev proxy loads FORGEJO_DEMO_TOKEN and injects it into /api requests.

## Phase 0: Forgejo and demo data

- [x] Add Docker Compose for pinned Forgejo with SQLite, persistent data, installation locked, registration disabled, and local HTTP port 3000.
- [x] Add a repeatable seed script that creates the demo user and one public repository with README, nested source files, branches, commits, issues/comments, and an open pull request; write the demo token to ignored .env.

## Phase 1: Frontend foundation

- [x] Scaffold Bun + Vite + React + TypeScript, Tailwind CSS + shadcn/ui, TanStack Router's file-based plugin, and TanStack Query.
- [x] Configure the /api Vite proxy with loadEnv and server-only token injection; add .env.example with no real credentials.
- [x] Generate API types from the running Forgejo /swagger.v1.json with openapi-typescript and configure openapi-fetch without frontend auth.
- [x] Add the GitHub-style root layout and header using GET /api/v1/user for the demo username/avatar.

## Phase 2: Code browsing

- [x] Add repository dashboard and repository layout with metadata, navigation tabs, branch selection, and clone URL.
- [x] Add nested file-tree routes and breadcrumbs backed by the contents API and selected ref.
- [x] Render UTF-8 README Markdown with react-markdown + remark-gfm and relative links/images.
- [x] Render source files with shiki and provide image/binary/large-file raw fallbacks.
- [x] Add commit history and commit detail with diffs.

## Phase 3: Issues and pull requests

- [x] Add issue list with open/closed filtering and issue detail with comments.
- [x] Add issue creation, comments, and close/reopen mutations with TanStack Query invalidation.
- [x] Add read-only pull request list and detail with changed files/diffs.

## Phase 4: Finish the throwaway demo

- [x] Add loading, empty, error, and not-found states plus basic responsive layout.
- [x] Document Docker Compose, seeding, Bun setup/dev commands, API type regeneration, and the dev-only proxy auth model in README.md.

## Phase 5: PM-first prototype

- [x] Make planning the primary workspace experience with a sample flow board, roadmap, work-item briefs, and links into live Git views; leave agent execution for a later phase.
