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

Run `bun run build` and `bunx tsc --noEmit --noUnusedLocals --noUnusedParameters`
for frontend checks. No lint or unit-test scripts were configured in this repo.
The migration inventory, source measurements, screenshots and browser checks
are documented in [DESIGN_MIGRATION.md](DESIGN_MIGRATION.md).
