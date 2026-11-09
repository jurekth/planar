# Ayumi

An agent-native engineering workspace where people define intent, make decisions, review evidence and approve changes. The intended lifecycle ends at a protected merge.

The authenticated foundation is working: email/password accounts, sessions, private organisation/team bootstrap and retry-safe workspace creation. The Ayumi shell uses server identity and memberships. Forgejo, its shared demo token, generated client and setup tooling have been removed.

Private repository creation and listing now provision native bare Git storage with tenant/team access checks and recoverable setup. Git clone/push, browsing, persisted tasks, agent execution, checks and protected merge remain unfinished; their unavailable states are explicit. Sample UI compositions are available after sign-in and workspace setup with `?mock=1`; their edits and approvals stay in browser memory and never authorise product commands.

## Setup

1. Run `bun install --frozen-lockfile`.
2. Copy `apps/server/.env.example` to `apps/server/.env`. Set a **fresh** PostgreSQL database, a random auth secret of at least 32 characters, and the configured auth/browser origins.
3. Copy `apps/git-storage/.env.example` to `apps/git-storage/.env`. Configure a private, owned storage directory on Linux. Generate a node ID with `bun -e 'console.log(crypto.randomUUID())'` and a random token with `openssl rand -hex 32`; put the same ID/token in both application env files. Native `git` and util-linux `flock` must be on `PATH`. Keep the node ID with its persistent volume.
4. Review the baseline SQL in `packages/db/src/migrations`, then apply it with `bun run db:migrate`. Do not apply this fresh baseline over the sibling starter's database.
5. Run `bun run dev`, then open `http://localhost:5173`. Create an account and name your organisation and first team.

Vite proxies `/api/auth` and `/rpc` to port 3000. The browser defaults to same-origin API calls. For a separate same-site API origin, set `VITE_SERVER_URL` in `apps/web/.env` and include the browser origin in the server's `CORS_ORIGIN`. Origin values have no path or trailing slash. Production auth and browser origins must use HTTPS.

`bun run dev:web` and `bun run dev:server` start the individual applications; `bun run --cwd apps/git-storage dev` starts storage alone. The private storage service listens only on `127.0.0.1:3002`; do not publish its internal API. The built API runs under Node 24 with `bun run --cwd apps/server start`. Agent sessions must not run `db:generate` or `db:push`; edit and review migrations instead.

## Checks

```sh
bun run validate
TEST_DATABASE_URL=... bun run test:integration
TEST_DATABASE_URL=... bun run test:e2e
```

`validate` checks formatting, import boundaries, strict types, unit/contract tests, router contract compatibility and all three application builds. It needs no database and applies no migrations.

The integration and browser commands require a disposable PostgreSQL instance with database-creation permission. Each creates, migrates and removes only its own random database and temporary Git storage directory. Integration also upgrades populated historical workspace data. They never select a test target from `DATABASE_URL`. Install the test browser once with `bunx playwright install chromium` from `apps/web`; an existing Chrome/Chromium binary can be selected through `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. CI provisions PostgreSQL and installs Chromium for these checks.

## Structure

- `apps/web`: protected routes, feature compositions, typed oRPC client, explicit fixtures and browser tests.
- `apps/server`: Hono/oRPC transport, Better Auth session context and scoped product services.
- `apps/git-storage` and `packages/git`: private single-writer bare Git storage and its internal transport.
- `packages/{domain,api,db,auth,env}`: values, contracts, schema/migrations, auth and validated configuration.
- `packages/ui`: Base UI components, theme tokens and primitive styles.
- `packages/config`: shared strict TypeScript configuration.
- `scripts/tests`: workspace boundary checks.

Product scope and architecture live in [product.md](product.md), [tech.md](tech.md) and [architecture.md](architecture.md). [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) records accepted slices and remaining work; [foundation verification](docs/implementation/foundation-verification.md) contains foundation evidence; [repository provisioning](docs/implementation/repository-provisioning.md) records the current slice and limits.
