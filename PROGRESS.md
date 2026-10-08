# Progress (append-only)

## 2026-10-08 — Iteration 1: initialize state and begin Compose task

- Read PROMPT.md; workspace initially contained only that file, with no Git repository or state files. Created the ordered phase checklist, including the final completion audit.
- First selected task: Forgejo Docker Compose configuration. No other phase task started.
- Environment: Node v24.13.1; enabled pnpm through Corepack (12.10.1). Docker's Linux symlink is unavailable because Docker Desktop WSL integration is inactive. The Windows Docker CLI exists, but its desktop-linux engine was initially stopped. Passwordless sudo and rootless Docker prerequisites are unavailable.
- Verification gate ordering: PROMPT.md requires frontend typecheck/build before checking off even Phase 0 tasks, but the frontend scaffold is a later task. Do not create fake passing scripts or check off backend tasks without these gates; record the dependency until the real scaffold exists.

## 2026-10-08 — Current-prompt iteration 1: Docker Compose

- Recreated PLAN.md for the revised prompt (Bun, no frontend auth, one task per iteration, no tests); retained the earlier progress log as history. The referenced phases are absent from the current prompt, so the checklist supplies practical phases for the requested demo.
- Added docker-compose.yml: Forgejo 16.0.5, SQLite in a named volume, installation locked, registration/SSH disabled, HTTP bound to 127.0.0.1:3000. Used official Docker/config docs and https://forgejo.org/download/ for the version; runtime startup was not attempted. Next task: seed the demo user/repository and ignored .env token.
