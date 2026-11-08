# Ayumi

A product development workspace with live Forgejo repositories, issues, comments,
pull requests, commits, file previews and diffs. The interface uses a compact
sidebar, dense lists, issue properties and activity, keyboard search, and shared
status colors. Light mode is the default; dark mode is available in Preferences.

Planning and agent delivery have no backend API in this demo. They show honest
empty states by default. Add `?mock=1` to preview the typed planning board,
milestones, run timelines, logs, deployment checks and local approval actions.
Existing repository and issue features always use the real backend.

## Run locally

You need [Bun](https://bun.sh/) 1.3.x and Docker with Compose. From the project root:

```sh
bun install
bun run seed
bun run dev
```

Open <http://127.0.0.1:5173/> for Ayumi. Forgejo itself runs at <http://localhost:3000/>. `bun run seed` starts the Compose service, waits for Forgejo, creates the `demo` user and public `demo/hello-forgejo` repository, and adds sample files, branches, commits, issues, comments, and a pull request. It can be run again without duplicating that sample content.

To manage Forgejo separately, use `docker compose up -d` and `docker compose down`. The service stores its SQLite database in the `forgejo-data` Docker volume and binds port 3000 to localhost. If you are in WSL and use the Windows Docker Desktop CLI, run `DOCKER_BIN=docker.exe bun run seed` instead; the seed script passes the Compose file through stdin so the Windows CLI can read it.

## API types

With Forgejo running, regenerate the committed API schema from its Swagger document:

```sh
bun run api:generate
```

This fetches `http://localhost:3000/swagger.v1.json` and writes `src/api/schema.d.ts`. The frontend uses those types through `openapi-fetch`.

## Demo authentication

Seeding saves a Forgejo access token as `FORGEJO_DEMO_TOKEN` in the ignored `.env` file. The token stays on the development server: Vite reads it at startup and injects it only into requests proxied from `/api` to Forgejo. Browser code calls `/api/v1/...` without an Authorization header and never reads the token. Restart `bun run dev` if the token changes. Keep `.env` private; `.env.example` contains only the variable name.

This is a local development setup, not a production authentication flow. The proxy is configured for `bun run dev` and is disabled for `bun run preview`.

## Interface development

- `/design-system` shows typography, surfaces, statuses, priorities and controls.
- `/preferences` changes browser-local appearance, motion and shows shortcuts.
- `/pipeline` shows delivery surfaces, with samples only when `?mock=1` is present.
- `?preview=loading`, `?preview=empty` and `?preview=error` expose clearly labeled
  visual states on any route. Remove the parameter to return to live data.
- Ctrl/Cmd+K opens project and open-issue search; Ctrl/Cmd+\ toggles the sidebar.
- In a sample review dialog, Ctrl/Cmd+Enter approves locally and
  Ctrl/Cmd+Shift+Enter requests changes locally. These actions never call a
  runtime backend.

Run `bun run build`, `bun run lint` and `bun test` for frontend checks.
The migration inventory, source measurements, screenshots and browser checks
are documented in [DESIGN_MIGRATION.md](DESIGN_MIGRATION.md).

## Teams, automation rules and workflow graphs

New orchestration surfaces are frontend-only and **off by default**:

- `/attention?mock=1`: routed decisions, claims, handoffs, escalation and safe
  bulk dependency reviews. Switch sample people to check role/quorum gates.
- `/tasks?mock=1`: team and source filters, sample PR evidence, diff-line threads
  and a task's pinned workflow pipeline.
- `/team-settings?mock=1`: member roles, approver roles, team defaults, personal
  notifications, shared policies and the global automation pause switch.
- `/automations?mock=1`: rules, upcoming sample schedule slots, creation/editing,
  dry-run candidates, usage/budgets, manual parameters and simulated run history.
- `/workflows?mock=1`: templates and versioned definitions. The editor includes
  graph/outline, property inspectors, validation, ports, input variables,
  undo/redo, JSON import/export, version comparison/restore and simulation.
- `/workflow-run/WR-1?mock=1`: pinned run, human checkpoint, logs, evidence,
  approvals and local operator actions. Other fixtures cover parallel work,
  exhausted retries, over-budget work and an older version.
- `/workflow/large?mock=1`: 63-node stress fixture. Only visible graph elements
  are rendered. Arrow keys navigate, Enter focuses the inspector, `/` adds a
  node, `C` connects, Ctrl/Cmd+D duplicates, Ctrl/Cmd+C/V copies/pastes, and
  Ctrl/Cmd+Z / Shift+Z undo/redo. Cmd+K adds/searches nodes and workflow actions.

React Flow (`@xyflow/react`, MIT) is loaded with graph/editor routes. Its UI is
styled with the existing tokens; the serialized definition has no library types.
All new writes update React state only and reset on reload. Simulation does not
execute prompts, tools, cron, webhooks, merges, deployments or notifications.
Real Forgejo screens continue to use real APIs even when mock mode is enabled.

`bun run lint` runs strict TypeScript/no-unused checks. `bun test` covers approval
eligibility/quorum, graph/policy validation, serialization, trigger matching,
schedules, skipped-run guards and parallel/loop simulation. `bun run
contract:generate` regenerates [BACKEND_CONTRACT.md](BACKEND_CONTRACT.md) from the
shared domain types. [PRODUCT_CHANGES.md](PRODUCT_CHANGES.md) tracks implementation
and [PRODUCT_VERIFICATION.md](PRODUCT_VERIFICATION.md) records checks and limits.
