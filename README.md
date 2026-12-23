# Ayumi

Ayumi is a shared workspace for coordinating issues, AI agents, and human review across repositories. Work belongs to the workspace, with optional projects for organization.

The product is built around tags, triggers, and user-defined workflows. Tags describe work, triggers respond to events, and workflows coordinate agent steps, actions, and human checkpoints.

The application persists issues, discussion, assignments, generic tags and provenance, optional projects, agents, triggers, checkpoint policies, and workflow drafts and immutable versions. Workflows have a full-canvas graph editor with a floating inspector, separate execution/data pins, validation, publication history, comparison, restore, and side-effect-free dry-run feedback.

Workflow execution is implemented in stages; see [docs/execution-plan.md](docs/execution-plan.md). Milestone 1 is in place: manual starts and trigger "Run now" are admitted with pinned inputs, one generic Temporal workflow drives the pure interpreter (`packages/runtime`), and runs support checkpoints, waits, bounded loops, For each, cancel, and issue Actions (tags, status, assignment, comments, issue creation and updates). Agents run on the **scripted** runtime, which is simulated and labelled as such; opencode agents, trigger dispatch, code changes and CI arrive in later stages. Capabilities that are not implemented return explicit `unavailable` or `unsupported_action` results; nothing fabricates runs, outputs or effects.

## Setup

Local development requires Node 24, Bun 1.3.12, Docker Engine with Compose, native Git, and util-linux. PostgreSQL runs in Docker; the API, web and trusted Git storage run locally for development.

1. Run `bun install --frozen-lockfile`.
2. Start a fresh development database with `docker compose up -d --wait postgres`. Copy `apps/server/.env.example` to `apps/server/.env`. The example database URL matches Compose; set a random auth secret of at least 32 characters and the configured auth/browser origins. The Compose credentials are for local development only; both database ports bind to loopback. The development database persists in a named Docker volume.
3. Copy `apps/git-storage/.env.example` to `apps/git-storage/.env`. Configure a private, owned storage directory on Linux. Generate a node ID with `bun -e 'console.log(crypto.randomUUID())'` and a random token with `openssl rand -hex 32`; put the same ID/token in both application env files. Native `git` and util-linux `flock` must be on `PATH`. Keep the node ID with its persistent volume.
4. Review the fresh baseline SQL in `packages/db/src/migrations`, then apply it with `bun run db:migrate`.
5. Install the [Temporal CLI](https://docs.temporal.io/cli#install) and start it with `bun run dev:temporal` (UI on `http://127.0.0.1:8233`, state in `.temporal/dev.db`). Copy `apps/worker/.env.example` to `apps/worker/.env` and set `EXECUTION_ENGINE=temporal` in `apps/server/.env`.
6. Run `bun run dev` (web, server, git storage and the execution worker), then open `http://localhost:3001`. Create an account. Ayumi creates your personal workspace automatically, then opens My issues.

Vite proxies `/api/auth` and `/rpc` to port 3000. The browser defaults to same-origin API calls. For a separate same-site API origin, set `VITE_SERVER_URL` in `apps/web/.env` and include the browser origin in the server's `CORS_ORIGIN`. Origin values have no path or trailing slash. Production auth and browser origins must use HTTPS.

`bun run dev:web` and `bun run dev:server` start the individual applications; `bun run --cwd apps/git-storage dev` starts storage alone. The private storage service listens only on `127.0.0.1:3002`; do not publish its internal API. The built API runs under Node 24 with `bun run --cwd apps/server start`.

## Development workflow examples

After signing in with the local development account, run `bun run --cwd apps/server seed:dev dev@mail.com --workflows-only` to populate labelled multi-agent workflows, six specialist agents, example issues, published versions, and fabricated run history. Examples cover parallel research and synthesis, implementation with parallel reviews, a bounded specialist handoff with human acceptance, bounded parallel work-item blocks, and a Repeat-until-complete enclosure. Fabricated runs never executed; workflows started from the app run for real on the scripted (simulated) agent runtime. Set `SCRIPTED_AGENT_MODE=manual` in `apps/worker/.env` to submit each agent result yourself from the run page. Use `--definitions-only` to update only the example drafts and specialist agents without adding activity. Omit either flag to also seed CI/CD. Re-seeding replaces fixture issues and run history; seeding refuses production environments.

## Product configuration

New workspaces receive editable tag groups, tags, agent definitions, three workflow templates, triggers, and checkpoint policies. Fully configured templates receive a published definition version; templates needing repository or approver configuration remain drafts with paused triggers. Security approvers must be configured explicitly. Active triggers start runs from issue, tag, status, schedule and run-finished events while the worker runs; they act for their owner. Repository, PR and CI events have no producer yet, so those triggers never fire.

Workspace membership controls access to all resources. Members edit issues and configuration; owners administer policies and membership. Exclusive tag assignments and their provenance commit atomically. Configuration and issue edits use optimistic revisions, idempotency receipts, and transactional audit records. Referenced deletions return dependencies. Reset to defaults previews the template definitions it replaces and requires confirmation; it retains issues, audit history, immutable versions, and user-created configuration.

This repository uses a clean schema baseline. Recreate only the local development database when replacing an earlier schema; historical application data and legacy migrations are not supported. Automated tests are limited to the interpreter core (`bun test` in `packages/runtime`) and Temporal replay (`bun run test:replay`; record a fixture with `bun run --cwd apps/worker replay <runId> --save tests/histories/<name>.json`). See [AGENTS.md](AGENTS.md). `bun run validate` performs formatting, lint, type, and build checks. UI changes also require browser verification.

## CI/CD API

Open **Automation → CI/CD** to configure pipelines and deployment environments. The `cicd` backend API persists workspace pipelines with build, check, and deploy steps, plus deployment environment configuration. Run and deploy commands validate access and configuration revisions, then return explicit execution-unavailable responses. VM provisioning, artifact storage, and logs also expose unavailable capabilities. See [CI/CD API](docs/cicd-api.md) for contracts and examples.

## Structure

- `apps/web`: protected routes, issue views, automation editors, and a typed oRPC client.
- `apps/server`: Hono/oRPC transport, Better Auth session context, scoped product services and the execution gateway (admission, cancel, checkpoint decisions).
- `apps/worker`: Temporal worker hosting `interpretRun`, activities, effect adapters and the outbox dispatcher.
- `packages/runtime`: the pure, deterministic workflow interpreter core.
- `apps/git-storage` and `packages/git`: private single-writer bare Git storage and its internal transport.
- `packages/{domain,api,db,auth,env}`: values, contracts, schema/migrations, auth and validated configuration.
- `packages/ui`: Base UI components, theme tokens and primitive styles.
- `packages/config`: shared strict TypeScript configuration.
- `scripts/tests`: existing workspace boundary checks (not run during this work).

Product scope and architecture live in [product.md](product.md), [tech.md](tech.md), and [architecture.md](architecture.md).
