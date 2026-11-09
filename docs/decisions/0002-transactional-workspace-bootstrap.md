# 0002 — Transactional workspace bootstrap

Status: accepted, 9 November 2026.

The first protected product slice needs a real session, scoped organisation/team membership and retry-safe onboarding. Reuse the starter's Better Auth email/password configuration, Drizzle auth schema, Hono transport and contract-first oRPC implementation pattern. Do not import its todo feature or environment credentials.

Use one `pg` pool and Drizzle's `node-postgres` adapter for product and auth persistence. This replaces the starter's Neon HTTP adapter: onboarding requires an interactive transaction and a row lock. The API remains portable; its built entry runs under Node 24 and Bun. This chooses the connection adapter, not a hosting provider.

`workspaces.bootstrap` returns the authenticated identity and the caller's organisation memberships and assigned teams. `workspaces.get` applies the same membership scope. The first-workspace command accepts names and a UUID retry key, with no caller-supplied user ID or role. Membership-free users can create their initial organisation/team; other organisation/team management requires separate commands and permissions.

Serialise creation on the authenticated user's existing database row. Inside the same transaction, check the caller-scoped retry record and memberships, create the resources, and commit the creation record, audit and outbox event. A repeated key with changed intent conflicts. A valid retry resolves the same resource and returns its current authorised view; revoked membership denies the replay. Composite foreign keys prevent a team membership from crossing organisation boundaries. The outbox event is durable and pending; delivery is introduced with its first consumer.

Auth configuration is explicit. Disable session cookie caching so revocation is checked against persistence. Use HttpOnly/SameSite=Lax cookies and Secure cookies for HTTPS; production configuration rejects HTTP origins and short secrets. Product RPC commands also require a configured Origin, and GET cannot invoke a mutation. Session lookup/database failures remain errors, never anonymous success.

Validation uses a uniquely created database on an explicitly supplied `TEST_DATABASE_URL`; the runner migrates and drops only that database. Ordinary validation has no database side effects. Neither sibling credentials nor an ambient application `DATABASE_URL` select an integration-test target.

References: [Drizzle transactions](https://orm.drizzle.team/docs/transactions), [Drizzle PostgreSQL adapter](https://orm.drizzle.team/docs/get-started-postgresql), [Better Auth Drizzle adapter](https://better-auth.com/docs/adapters/drizzle), [Better Auth cookies](https://better-auth.com/docs/concepts/cookies).
