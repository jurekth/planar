# Ayumi

A project-management-first demo with a custom-designed workspace, planning board, roadmap, and work-item briefs. Sample planning data lives in the frontend; work-item panels link into the seeded Forgejo repository's real code, commits, issues, and pull requests. The briefs include acceptance checks and implementation context as a foundation for later agent workflows. Issue creation and updates remain available in the Git views.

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
