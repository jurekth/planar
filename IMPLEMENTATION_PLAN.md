# Implementation plan

Planning baseline: `product.md`, `tech.md`, and `architecture.md` v0.3; inspected Ayumi and `../newfront` on 9 November 2026. The foundation migration has started; the acceptance record below distinguishes completed groundwork from unfinished product behavior.

## Starting point and working rules

Phases 0–1 have reached the verified foundation milestone. The first repository provisioning slice in phases 2–3 is verified; Git transport/browsing and persisted tasks remain next. Work in this repository, beginning with phases 0–1. `../newfront` is a source of reusable code and structure, not a replacement checkout. Read `AGENTS.md`, then `product.md`, `tech.md`, and `architecture.md` before following this plan. These are the current engineering principles and target documents; obsolete prompts, migration reports and prototype contract documents have been removed.

Backwards compatibility is not required. Delete obsolete code, routes, dependencies, tests and documentation as their replacements land. Do not retain experimental implementations or compatibility adapters merely to avoid removing them. Preserve useful UI behavior, not every old interface or implementation. Existing uncommitted work must be inspected and incorporated deliberately rather than overwritten blindly; it does not exempt obsolete code from cleanup.

After each slice, record completed changes, validation evidence and the next unfinished work here so another session can resume. The phase sequence is a working plan, not a requirement to preserve unnecessary complexity.

## Implementation record — 9 November 2026

Completed the first foundation slice:

- Captured build/type/test and browser baseline plus a source-level API/fixture/local-state inventory in `docs/implementation/baseline.md` and `prototype-inventory.json`. Repository and PR content could not be inspected with the legacy backend absent; that visual baseline remains unverified.
- Recorded the migration direction in `docs/decisions/0001-foundation-migration.md`.
- Moved the existing frontend, routes, entry/config and tests into `apps/web`, preserving current uncommitted source changes. Reused newfront's isolated Bun workspaces, catalog, Turborepo and strict shared TypeScript configuration without changing the sibling checkout or copying its environment files/artifacts.
- Extracted button/input/avatar/badge/card/skeleton, tooltip and dialog into `packages/ui`, with shared tokens, Tailwind theme registration and primitive styles. Updated imports and Tailwind source discovery. Dialog focus/dismissal uses Base UI; app-specific composition styles remain in web.
- Added formatting, ESLint import restrictions, type checks for web/UI/scripts/tests, three boundary regression tests and `bun run validate`, plus CI invoking the same command. Fixed the newly checked array accesses and legacy generator typing. Existing prototype tests remain until their features are replaced.
- Verified `bun install --frozen-lockfile` and `bun run validate`: formatting, lint, type checks, 29 tests / 95 assertions and production build passed. Browser verified light task rendering and palette entry, Tab containment, Escape and focus return; dark palette rendering also inspected. These checks do not prove production auth, persistence, contract compatibility or core-loop behavior.

Completed the protected backend foundation in a second slice:

- Reused auth/domain/API/env/database package structure and the Hono/oRPC protected procedure pattern; added `apps/server` with service/repository boundaries. Copied auth schema only, with no todo feature or sibling credentials.
- Added typed bootstrap, organisation selection and first-workspace creation. All reads are scoped to the authenticated user. Creation serialises per actor and atomically stores resources, memberships, retry record, audit and pending outbox event. Retries reject changed intent and revoked membership.
- Chose PostgreSQL `pg` pooling with Drizzle for interactive transactions/row locks; see `docs/decisions/0002-transactional-workspace-bootstrap.md`. Added reviewed fresh auth/workspace migrations and matching metadata. No application database was changed.
- Added environment/cookie validation, Origin checks and GET mutation rejection, contract compatibility checks, expanded package boundary tests and a disposable PostgreSQL integration runner. CI now includes the isolated database suite and real HTTP smoke checks of the built server under Node 24 and Bun.
- Verified normal validation (35 tests / 129 assertions, formatting/lint/types and both builds), PostgreSQL integration (13 tests / 95 assertions), and built-server HTTP auth/bootstrap/create/retry/logout under Node 24.13.1 and Bun 1.3.12. Session-store failure remains a server error; HTTPS cookie attributes and migration/schema agreement are tested.
- Setup, acceptance evidence and limits are in `docs/implementation/backend-foundation.md`. Normal validation and the database suite are separate: ordinary checks never apply migrations; integration checks create and remove only their own random database on `TEST_DATABASE_URL`.

Completed frontend authentication and Forgejo removal in the third foundation slice:

- Connected the protected route layout, Better Auth email/password form, session query/cache, onboarding, logout, server identity and organisation/team selection. Session errors show a retry; account changes cancel and remove old private queries. Cross-tab changes work from login/error screens too. Bootstrap rejects a different identity before caching its response.
- Moved product routes under the authenticated layout and made attention the home destination. Production views without a backend report unavailable. Fixture identity/state mounts only through the explicit query switch, stays outside shell identity and cannot import production clients. Local approval/user switching issues no product mutation.
- Removed Forgejo client/schema, proxy/token injection, service configuration, seeds, inputs, generator scripts and OpenAPI dependencies. Removed obsolete repository route containers. Kept useful file/tree/Markdown/diff/clone presentation independent of transport and exercised it in the component gallery. Project sample planning now has distinct project URLs rather than a repository-name exception.
- Added seven browser tests, three session/cache tests, a fixture import boundary test and shared disposable-database ownership for integration/browser runners. CI includes Chromium checks. The original Ayumi light/dark theme and dense shell remain in use.
- Verified clean isolated install plus normal validation (39 tests / 141 assertions), 13 PostgreSQL tests / 95 assertions, built API HTTP checks on Node/Bun, and seven browser tests. The acceptance matrix and current limits are in `docs/implementation/foundation-verification.md`.

Completed native repository provisioning in the fourth slice:

- Added canonical repository/storage-node IDs, private create/list/get/retry contracts, tenant/team/role policy and repository placement metadata. Extracted common actor locking, command receipts and audit/outbox writes. Migration 0002 preserves historical workspace retry records before removing the old table; an upgrade test replays populated historical data.
- Added `packages/git` and `apps/git-storage` with token-authenticated private transport, Linux native bare Git, immutable ID paths, private volume ownership, exclusive writer lease, per-ID ensure coordination, staged publication and restart cleanup. Corrupt or mismatched storage fails explicitly.
- Repository creation commits pending metadata before storage setup, then rechecks authorisation and transactionally publishes readiness. Lost acknowledgements, concurrent retries, storage failure and readiness outbox failure recover using the same resource. Revoked membership cannot publish or replay it.
- Connected the real repository list/create/retry UI, account-scoped queries and response identity checks. Sample repository views cannot call production commands. Setup docs/env examples cover the private service; clone/push remains explicitly unavailable.
- Verified `bun run validate` (46 tests / 191 assertions, formatting/lint/types and three application builds), historical migration upgrade/replay, 18 PostgreSQL integration tests / 145 assertions, built API repository HTTP checks under Node/Bun, and nine browser tests. See `docs/decisions/0003-native-repository-provisioning.md` and `docs/implementation/repository-provisioning.md` for the design, evidence and limits.

Next unfinished work: authenticated native Git HTTPS and restricted SSH, protected refs, file/commit/diff browsing and accepted-push events; then persist issues/comments and connect the reused UI. Continue phase 2 contracts/policy as those commands require. The rest of phase 3 and phases 4–6 (isolated execution, durable human checkpoints, checks/review/protected merge) remain required for the core-loop milestone. Rich team/project/automation features remain phase 7. The full product goal remains active.

## Settled direction

- Reuse newfront’s code architecture and file structure: Bun workspaces, isolated installs, Turborepo, `apps/web`, `apps/server`, and `packages/{domain,api,db,auth,env,ui,config}`. Keep its package names during migration. No Nx migration, duplicate API app or separate contracts package.
- Reuse Better Auth email/password, Drizzle auth schema/migrations, session context, protected oRPC procedure, browser auth client, session cache and authenticated route layout. Extend identity with organisation/team membership and authorisation.
- Remove Forgejo from the application: service configuration, token proxy, OpenAPI client/schema, seeds and generated API workflow. Build native Git and product metadata behind new contracts. There is no Forgejo compatibility backend or mandatory data import in this plan. Do not delete external data or Docker volumes as part of code cleanup.
- Reuse Ayumi’s UI rather than the starter’s todo UI. Restructure screens into features and replace data access. Preserve useful interactions, visual density, themes, file rendering and diff presentation.
- Base UI is the shared interactive component foundation. Both repos already use it. Consolidate wrappers and styling in `packages/ui`; keep product compositions in web features.
- Implement the fixed issue → plan → checkpoint → implement → checks → review → merge lifecycle. The general editor/simulator is not the production engine. Reuse the rendering needed for the fixed lifecycle and delete unused editor/simulator code. Deployments and previews are outside the target.
- Treat the documents as an adaptable target. Record substantive changes as small decisions with their tradeoffs, then update the affected docs; do not preserve speculative services or abstractions merely because a draft lists them.

## Repository and dependency structure

```text
apps/
  web/
    src/
      routes/                 # Route configuration, loaders, auth boundaries
      features/
        attention/            # Each feature exports through index.ts
        tasks/
        repositories/
        reviews/
        sessions/
        settings/
      components/             # App shell and cross-feature compositions
      lib/                    # Browser auth/session helpers
      utils/orpc.ts           # newfront typed client and Query integration
      mocks/                  # Explicit fixtures, never production identity
  server/
    src/
      index.ts                # Hono, auth endpoints, RPC transport
      context.ts              # Request session/context
      auth.ts                 # Contract implementation + protected procedure
      implement.ts            # Router assembly + AppRouterClient export
      features/
        <feature>/
          index.ts
          router.ts           # Contract handlers, no direct SQL
          service.ts          # Authorisation and product commands
          repository.ts       # Persistence/adapter access
packages/
  domain/src/                 # Values, IDs, pure rules
  api/src/routers/            # Feature contracts; imports domain only
  db/src/{schema,migrations}/
  auth/src/                   # Reused Better Auth configuration
  env/src/{server,web}.ts
  ui/src/{components,lib,styles}/
  config/
```

Retain newfront’s root `bunfig.toml`, `turbo.json`, shared TypeScript settings, workspace catalog, package exports and script conventions. Consolidate dependency versions once; do not carry two React, Base UI or TanStack stacks. Port Ayumi-only libraries where their screens still need them.

The web consumes the type-only `AppRouterClient` from `@newfront/server/orpc` and oRPC TanStack Query helpers, plus browser-safe UI/env/domain exports. `packages/api` imports only domain among workspace packages. Neither domain nor contracts import Hono, database/auth implementations, Temporal, Git processes or frontend libraries. Shared UI has no product or persistence dependencies. Lint enforces these rules; Turborepo only schedules the checks.

Extend the starter with feature folders as product complexity warrants them. Do not copy its direct todo SQL handlers into product transport code. Remove todo contracts, schema and UI from the product baseline when a protected product slice replaces them; establish the initial migration for a fresh product database without rewriting migrations already applied to an existing database.

Additional apps/packages are added with working slices: native Git storage, Temporal worker/workflows, execution coordinator/runner, agent harness/runtime and shared execution types. Start streaming inside the server if appropriate; split the gateway only when isolation or load justifies it.

## UI migration map

| Current source                                                            | Destination / treatment                                                                                                                               |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.tsx`, root route, `site-header.tsx`                             | `apps/web`; reuse newfront auth boundary and Query client, keep Ayumi shell                                                                           |
| `src/theme.css`, shared portions of `index.css`                           | `packages/ui/src/styles`; retain both themes, extract tokens; feature-specific CSS stays with feature                                                 |
| Both repos’ button/input; newfront checkbox/label; Ayumi avatar/badge     | One set of Base UI-backed wrappers in `packages/ui`; use Ayumi appearance and required variants                                                       |
| `dialog.tsx`, tooltip, context menu, selects, clone menu, command palette | Shared Base UI primitives for applicable behavior; product actions/content remain in web. Replace custom focus/dismissal code and duplicated wrappers |
| Attention/tasks/task detail                                               | Feature compositions with typed read models and explicit command outcomes                                                                             |
| Repository file/tree/commits and PR diffs                                 | Preserve rendering; replace all Forgejo-shaped inputs with contract types and presentation adapters                                                   |
| `mocks/workspace-store.tsx` and fixture user switcher                     | Separate opt-in fixture provider; production uses session/membership queries, never fixture identity                                                  |
| `lib/permissions.ts`, checkpoints, workflow types                         | Review and move applicable pure policy/value logic into domain; server enforces authoritative decisions                                               |
| Workflow graph/editor, simulations                                        | Reuse graph rendering for a lazy-loaded read-only lifecycle; delete unused editor/simulator behavior                                                  |
| Automation/project/settings prototypes                                    | Keep presentation; connect only when the backend slice exists, otherwise show explicit unavailable states                                             |

Base UI owns interactive state, focus, keyboard navigation, portals and dismissal through its primitives. Semantic HTML remains appropriate for content, tables and layout. Keep wrapper APIs small; migrate one composition at a time and avoid two permanent component systems. Use central spacing, typography, surface and status tokens; retain restrained Lucide icons. Virtualise large diffs, logs and lists when those features are connected.

For each migrated composition verify focus entry/return, Escape/outside dismissal, accessible labels, disabled reasons, pending/errors, keyboard-only use and both themes. Command palette, queue navigation and approval/review shortcuts must work together without capturing keys in text inputs.

## Delivery sequence

### 0. Capture the baseline and prepare the migration

1. Record current build/type/test results and a short visual/keyboard baseline for shell, repository browsing, task detail, dialog, palette and PR diff. Preserve existing uncommitted work and deleted planning files.
2. Inventory every direct Forgejo call, generated type dependency, fixture import and local mutation. Map each to a feature contract or explicit unavailable state. Existing OpenAPI-shaped types are not production contracts.
3. Record the settled direction in `docs/decisions/`. Keep target docs at the root for now; avoid an unrelated docs relocation.

Acceptance: route/data/component migration inventory and baseline results exist; implementation can proceed without further structure/auth decisions.

### 1. Establish the newfront foundation and remove Forgejo

1. Evolve this repo in place, selectively reusing newfront source/configuration without its `.git`, secrets, installed dependencies or build artifacts. Leave `../newfront` unchanged. Move Ayumi frontend source, entry/config and relevant tests into `apps/web`; update aliases, router generation, Tailwind discovery and tooling paths.
2. Reuse Bun workspace/catalog, Turborepo scripts, package exports, validated env modules, Drizzle auth schema and Better Auth configuration. Review cookie settings for the configured environment rather than inheriting the starter’s hardcoded development settings into production.
3. Integrate sign-up/sign-in/sign-out, authenticated routes and session cache invalidation into the Ayumi shell. A session lookup failure shows a retry/error; unauthenticated navigation reaches login. Clear user-scoped cached data on account changes.
4. Define one protected product bootstrap contract returning the signed-in identity, memberships and available workspace context. A new account can create its first organisation/team through an authorised, idempotent command. Verify service-level scoping and render the real identity in the shell.
5. Remove Forgejo Compose/service config, demo-token injection, OpenAPI client/generated schema, Forgejo seeds and obsolete generation scripts. Replace affected routes with contract-backed data or explicit unavailable states; do not leave broken network calls. Provide a fresh product seed path as needed.
6. Consolidate initial Base UI components and tokens. Add lint boundary enforcement, types for every package/app/script, and a canonical `bun run validate` task: formatting, lint/boundaries, types, tests, contract compatibility and builds. Add CI using that task; no database mutation during normal checks.
7. Document environment setup and auth migrations. Follow the reused starter rule: agent sessions do not run `db:generate` or `db:push`; write/review migrations and provide the apply command. Use disposable test databases for integration checks.

Acceptance: clean install and validation pass; signed-out users cannot reach product APIs, sign-up/sign-in reaches the existing Ayumi shell, real workspace identity loads, and logout removes access. Cross-user/tenant denial and an intentional import-boundary violation are tested. The application no longer requires Forgejo or a shared demo token. Repository features can be temporarily unavailable until phase 3.

### 2. Build product contracts, persistence and policy

1. Define branded IDs and separate workflow-run, agent-session, execution-job and workspace contracts. Tasks link to them without collapsing their states. Pure policies belong in domain; transport schemas live in `packages/api`.
2. Add organisations, teams, memberships, repositories, issues, comments, plans, decisions, approval requests, PR metadata, audit events, idempotency records and an outbox as demanded by the next slice. Avoid implementing unused tables solely to match a diagram.
3. Validate the starter database adapter against required atomic writes/locking. Keep PostgreSQL/Drizzle and use a transaction-capable connection for product commands if needed. Product mutation, audit/outbox and idempotency result must agree atomically.
4. Enforce tenant membership, owner/role eligibility, distinct-approver quorum and checkpoint policy in services. Bind approval to the plan revision or PR head; invalidate stale evidence. Browser permission checks are presentation hints.
5. Define queue read models and structured plans/decisions/test evidence. Fixtures conform to contracts behind one explicit switch, are off by default and cannot issue production mutations. Start replacing React-only mutations with typed commands as services become available.

Acceptance: contract tests plus service/integration tests prove tenant isolation, forbidden actions, duplicate submissions, stale approval rejection, role/quorum checks and durable audit/outbox behavior. Server command results determine UI success.

### 3. Deliver native Git, repository browsing and persisted tasks

1. Add `packages/git` and `apps/git-storage`: native Git binaries, private bare repositories on persistent storage, immutable repository IDs/paths, placement metadata and a single writer per repository.
2. Implement authenticated Git HTTPS using `git-http-backend`, then restricted SSH using native upload/receive-pack. Use trusted gateway/hook code, enforce protected refs on every push path, and never execute arbitrary repository hooks on the host. Keep this work independent of the later agent runtime.
3. Add repository creation, access checks, tree/file/commit/diff/branch contracts and clone instructions. Use owner/name URLs where useful and resolve storage by immutable ID; old routes need not be preserved. Persist issues, acceptance criteria and comments; projects are distinct from repositories.
4. Reconnect existing repository/issue components through typed queries, translating contract data into presentation models where useful. Delete remaining Forgejo-shaped adapters and generated-document assumptions.
5. Make accepted pushes produce durable refresh/CI events; test ref concurrency and backup/restore.

Acceptance: a user creates a private repository and task, clones/pushes over HTTPS, and browses files/commits in the reused UI. SSH completes this phase before the core-loop milestone. Unauthorised access and protected pushes fail server-side.

### 4. Deliver one isolated agent execution slice

1. Add execution coordinator/runner, execution protocol, agent harness/runtime and artifact storage only as operational pieces. Select one sandbox adapter and one model adapter. Begin with one TypeScript/Bun workspace template.
2. Implement idempotent workspace/job allocation, CPU/memory/disk/network/time limits, capabilities, heartbeats, cancellation and cleanup. Untrusted execution gets no database, host or orchestration credentials. Public tenants require VM/microVM-class isolation.
3. Run bounded agent segments with persisted transcript, tool outputs, plan, costs and pending decisions. Establish a checkpoint protocol containing the Git revision, working tree/untracked edits, plan and snapshot/artifact references.
4. Deliver issue → workspace/branch → agent edit → tests → persisted patch and structured evidence. Enforce a basic per-run budget and retain outputs outside Temporal history.

Acceptance: a real agent changes and tests a repository in isolation; a killed sandbox restores uncommitted edits/context. Repeated allocation does not create duplicate logical jobs, and cancel/timeout cleans up compute.

### 5. Add Temporal, human checkpoints and the attention loop

1. Add deterministic fixed lifecycle workflows in `packages/workflows` and Node LTS workers in `apps/orchestrator`. Activities own effects; use stable workflow IDs, idempotency, bounded retries and Continue-As-New where needed. Do not execute editor graphs.
2. Deliver committed product commands via outbox/reconciliation. Persist decisions before delivery, validate acknowledged inputs with Updates, and use Signals for feedback/cancel as appropriate. Only trusted coordinators complete jobs/activities.
3. Before human waits, checkpoint and release compute; rebuild the agent/workspace on resume. Keep workflow, session and job status distinct in storage and UI.
4. Make attention the home route. Connect task details, plans, decisions, claim/handoff, feedback and agents overview. Add session detail, checkpoint/resume state and keyboard next/approve flows. Resolve the current workload prototype into a table of actual sessions/jobs.
5. Add authenticated streaming with reconnect/event IDs, bounded buffers and refetch on gaps. Persist durable messages/comments separately from transient logs.

Acceptance: delegation reaches plan approval/decision in the queue; human input resumes from the persisted checkpoint. Worker/sandbox restarts around submission lose neither decisions nor context and do not duplicate work. Waiting consumes no sandbox compute.

### 6. Complete checks, review and protected merge

1. Run deterministic CI graphs on the same isolated execution fabric, with trusted presets, scoped caches and structured failures/logs/artifacts. Reuse PR/diff renderers and lead with evidence, rationale and cost.
2. Persist PR revisions, review threads, code-owner rules and approvals. Render server-returned blockers; no optimistic claim of approval/merge success.
3. At merge, validate the current head/base, approvals, checks and branch policy, then update refs with concurrency protection and audit. Reconcile database/Git failures; do not assume a cross-system transaction.
4. CI repair is a bounded linked child run in its own workspace/branch. Propagate the resulting PR head explicitly and revalidate checks/approvals. This resolves the draft ambiguity between a repair loop and separate repair-run ownership.

Acceptance: one authenticated user completes issue → plan → implementation → checks → review → protected merge, including recovery tests. Stale evidence, concurrent ref changes, missing code-owner approval and failed checks block merging through every write path.

### 7. Expand teams, planning and automations

Connect remaining settings, projects/milestones/cycles, mentions and notification preferences in small slices. Reuse the read-only graph renderer with actual session/job links. Add automations only after the manual core loop is reliable: team-owned rules bound to permitted repositories, Temporal triggers/schedules, budget/concurrency reservations, origin markers, loop protection, dry-run and a global pause switch. Bulk approval evaluates each item server-side. Remove unused broader editor features; implement them later only if product needs justify them.

Acceptance: multiple teams see only authorised work; scheduled tasks respect policy, budgets and global pause; an automation-created task reaches the same attention/review loop as manual work.

## Delivery priorities and remaining inputs

First reviewable milestone: phases 0–1, with reused auth, the Ayumi shell on the newfront workspace, initial Base UI consolidation and no Forgejo dependency. First complete product milestone: phases 0–6. Rich automation/project tooling does not block it.

Decide these near their dependent slice; none blocks the foundation:

| Input                       | Starting proposal                                                                                              | Needed by      |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------- |
| Database connection/hosting | Keep Drizzle/PostgreSQL; validate atomic-write needs before selecting the driver                               | Phase 2        |
| Sandbox and model providers | One adapter each; one TypeScript/Bun template                                                                  | Phase 4        |
| Workspace recovery          | Git revision plus captured working-tree/untracked files and snapshot references                                | Phase 4        |
| Agent permissions           | Capability-scoped branch edits/tests; explicit network/dependency policy; merge only via protected server path | Phase 4        |
| Approver role overlap       | Distinct humans for quorum; document whether one human can satisfy multiple required roles                     | Phase 2        |
| Cost enforcement            | Per-run reservation/limit first, team/period aggregation later                                                 | Phases 4 and 7 |

For each slice: contracts and service behavior first, then UI integration, relevant validation and a short acceptance record. Preserve current user work, update obsolete contract/README/generator documentation with the migrated slice, and keep unavailable states truthful. This plan authorises no destruction of external repositories, databases or volumes.
