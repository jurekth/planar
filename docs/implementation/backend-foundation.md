# Backend foundation — 9 November 2026

The API foundation is implemented and the frontend is now connected to it. This document records the backend slice; current foundation acceptance, including browser identity, onboarding and Forgejo removal, is in [foundation-verification.md](foundation-verification.md).

## Implemented surface

- `POST /api/auth/sign-up/email`, `POST /api/auth/sign-in/email`, session lookup and sign-out use Better Auth and the reused Drizzle auth schema.
- `/rpc/workspaces/bootstrap` returns the authenticated identity plus organisation memberships and assigned teams.
- `/rpc/workspaces/get` selects an organisation only through the caller's memberships.
- `/rpc/workspaces/create` creates the first organisation/team, owner and team membership, retry record, audit event and pending outbox event in one transaction. Concurrent duplicate keys return the same resource; changed intent or a second onboarding request conflicts. Replays recheck membership.
- `/health` is a process liveness endpoint; it does not claim database readiness.

Transport handlers use protected procedures and delegate to the service. The service owns onboarding and access rules; the repository owns SQL, actor-scoped reads and transaction/lock behavior. No todo schema, contract, handler or UI was copied. Shared contracts/domain import neither transport nor persistence implementations, and static import-boundary tests enforce the intended dependency direction.

## Setup and migration

1. Copy `apps/server/.env.example` to `apps/server/.env`. Use a **fresh** PostgreSQL database and a random auth secret of at least 32 characters. No sibling environment file is needed.
2. Review `packages/db/src/migrations/0000_auth.sql` and `0001_workspaces.sql`. These form a new product baseline; they do not migrate an existing newfront todo database.
3. Apply the reviewed baseline with `bun run db:migrate`. For Neon, use its direct connection for this operation and the pooled connection for the API. Agent sessions must not run `db:generate` or `db:push`.
4. Run `bun run dev:server`, or build and run `bun run --cwd apps/server start` with Node 24. The server defaults to 127.0.0.1:3000; configure `SERVER_HOST` explicitly when serving through another network interface.

Production configuration requires HTTPS for both the auth URL and allowed browser origins. Origin strings contain no path or trailing slash. This slice assumes same-site browser/auth origins for SameSite=Lax cookies; cross-site cookie deployment has not been implemented. The web dev server proxies auth and RPC calls to the API on port 3000; no legacy backend is required.

## Verification

`bun run validate` covers formatting, static import restrictions, all package/app/script/test types, contract-schema tests, bidirectional contract/router-client type compatibility, prototype tests and both application builds. It needs no database and does not apply migrations.

`TEST_DATABASE_URL=... bun run test:integration` requires a disposable PostgreSQL instance with database-creation permission. The runner creates a random database, applies the checked-in migrations, runs the suite, starts the built API under Node and Bun, and drops its own database in `finally`. It never uses `DATABASE_URL` to choose a test target. CI has a dedicated PostgreSQL service for this command.

Local evidence: `bun run validate` passed with 35 tests / 129 assertions; the disposable database suite passed with 13 tests / 95 assertions. Real HTTP smoke checks passed on both runtimes. Versions: PostgreSQL 17.11, Node 24.13.1 and Bun 1.3.12. The integration suite proves unauthenticated API/service denial, sign-up/sign-in/session/logout, persisted password hashing, session-store failure propagation, cross-tenant read denial, composite tenant constraints, concurrent duplicate requests and distinct-key onboarding races, changed-intent conflict, revoked-membership replay denial, rollback after an injected outbox failure, audit/outbox contents, CSRF/GET rejection, HTTPS cookie attributes, and migration/schema column and foreign-key agreement. The runtime smoke checks repeat authenticated bootstrap/create/retry/logout against each built server through real HTTP.

These backend checks do not prove production deployment, public-signup retention policy, outbox delivery, native Git, agent execution or the complete engineering loop. Frontend authentication is covered by the separate browser acceptance record.
