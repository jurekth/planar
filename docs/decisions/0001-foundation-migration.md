# 0001 — Migrate the Ayumi UI onto the newfront foundation

Status: accepted, 9 November 2026.

Ayumi has a useful UI prototype but its shared Forgejo token, generated backend types and browser-only product state cannot support authenticated, tenant-scoped engineering work. The product, technology and architecture documents define the replacement.

Evolve this checkout in place. Reuse newfront's Bun isolated workspaces, Turborepo, strict TypeScript configuration, package exports and contract-first auth/API structure. Keep `@newfront/*` names. Copy selected source and configuration only; leave the sibling checkout, credentials, dependencies and build artifacts untouched.

Retain Ayumi's presentation and consolidate primitives and tokens into `packages/ui`. Base UI owns interactive behavior. The web application imports public package exports; shared UI cannot import product code. The first implementation slice moves the existing frontend and tests into `apps/web`, extracts the initial shared UI and adds validation. It does not establish production authentication.

Next, implement protected bootstrap and workspace creation using Better Auth and service-level tenant checks, then remove Forgejo code and replace unconnected routes with explicit unavailable states. Fixture identity stays opt-in and cannot authorise production commands. Do not add Forgejo compatibility contracts. No external database, repository or volume is deleted by this migration.

The tradeoff is an intermediate workspace that still contains prototype data access. Its passing checks verify the migrated frontend only. Full phase 1 acceptance requires authenticated UI/API tests, tenant denial tests, Forgejo removal and contract compatibility checks; those remain visible in the implementation plan.
