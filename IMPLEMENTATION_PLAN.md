# Implementation plan

Updated 10 November 2026. Product baseline: `product.md`, `tech.md`, and `architecture.md` v0.3. Preserve the verified foundation below; the delivery sequence now prioritises one complete vertical slice. Pending work is a plan, not acceptance evidence.

## Starting point and working rules

Authentication, workspace onboarding and repository provisioning are verified. The next milestone is one real task reaching protected merge. Read `AGENTS.md` and the product, technology and architecture documents before implementation. Evolve this repository in place; no further starter migration is needed. The sequence below supersedes the earlier phases 2–7.

Scope update from the user, 10 November: users do not need Git access from their own computers for this milestone. Initialise the supported TypeScript/Bun template through the app. Public clone/push, personal Git credentials and local-PC setup are deferred. Native Git storage, protected refs and scoped internal repository access for agents remain required.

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

## Next milestone: one task reaches protected merge

Increment 1 in progress — 10 November 2026:

- Inspected the existing native reader and private read protocol. Added a protected `repositories.read` product contract and service/router path for branch summaries, immutable trees/files, history and commit patches. Reads check current team membership, readiness and configured storage placement before dispatch; responses include the authenticated identity for cache isolation. Storage read errors remain explicit product errors.
- Added integration coverage for anonymous/cross-tenant denial, an authorised empty summary, seeded immutable trees/files/history/patches, missing paths, membership revocation, readiness/placement checks before dispatch and explicit storage failures. The fixture seeds Git directly in the disposable storage root; it does not prove authenticated HTTPS import.
- Added one shared Base UI select, used by signed-in organisation/team selection and repository creation. Browser checks cover keyboard selection, Escape, focus return, submission and light/dark behavior. Prototype selects remain for later screen replacements.
- Installed Node 24.13.1, Bun 1.3.12, PostgreSQL 17.11 and Chromium dependencies outside the repository for this minimal environment. `bun install --frozen-lockfile` and `bun run validate` passed (46 tests / 191 assertions and three builds). Disposable PostgreSQL integration passed (20 tests / 169 assertions), including historical migration upgrade/replay and built API HTTP smoke checks under Node/Bun. All nine browser tests passed with locally unpacked Chromium libraries/fonts. No application database or external repository was changed.
- Added the private native Git HTTP boundary using `git-http-backend`, binary transport, response identity binding, body/output/time/concurrency limits and process-group termination. A trusted content-addressed pre-receive hook enforces read, initial-import and ordinary branch grants. It rejects direct protected writes/deletions, reserved agent refs, non-head refs and mixed invalid batches. Native ref locking/compare-and-swap gives one winner for concurrent initial imports. Repository-local hooks cannot replace the HTTP policy hook. The test bridge is not sandbox capability enforcement; public human Git credentials/gateway are now deferred by the user's scope update. See `docs/decisions/0004-native-git-http-protection.md`.
- Following the user's tooling instruction, replaced the temporary runtimes/libraries with normal installations: Docker Engine 29.9.3 and Compose 5.7.0, Node 24.22.2 from apt, Bun 1.3.12 through its npm installer and Debian Chromium 156. Stopped the temporary database and removed `/tmp/ayumi-tools`. Added `compose.yaml` with a persistent development database and a separate PostgreSQL 17.11 test container using tmpfs and loopback-only ports; updated setup docs and the development env example.
- Verified the current changes using installed tools and Docker PostgreSQL: `bun run validate` passed (50 tests / 233 assertions, formatting/lint/types and three builds); integration passed (20 tests / 169 assertions plus migration upgrade/replay and built API HTTP checks under Node/Bun); all nine browser tests passed with `/usr/bin/chromium`. `docker compose config --quiet` and container health checks passed. Tests used only disposable databases/storage roots.
- Applied the user's scope update: removed the unfinished personal Git credential contracts/services, public gateway and unused credential schema/migration. Only its empty table in the newly created local development database had been migrated; guarded cleanup verified that no credentials, receipts or credential audit data existed before removing it and its exact migration record. Accepted baseline migrations 0000–0002 are unchanged. No external database or repository was changed.
- Set the frontend development port to 3001, updated the origin example/docs, and verified HTTP 200. Started the real local API and storage with private ignored env files and a fresh persistent Docker development database; migrated its baseline. Frontend, API and storage are running on 3001/3000/3002 respectively.
- Revalidated after the scope change and cleanup: `bun run validate` passed (50 tests / 233 assertions and all builds), Docker PostgreSQL integration passed (20 tests / 169 assertions plus historical migration upgrade and Node/Bun HTTP smoke), and all nine browser tests passed with installed Chromium. Native HTTP clone tests now exercise protocol v2 and gzipped upload requests using Git-generated traffic. Confirmed the live app responds with HTTP 200 from both WSL and Windows at `http://localhost:3001`; its proxied session endpoint and API/storage health endpoints respond successfully. The development servers were left running.
- Next: implement authorised in-app template initialisation with a durable Git operation receipt and compare-and-swap, connect repository browsing, persist tasks/comments and deliver their UI, then verify restore. All milestone increments remain incomplete. Internal agent access will use scoped service capabilities when execution lands. Read API and selector details are recorded in `docs/implementation/repository-provisioning.md`.

- Repository navigation fix: repository names now link to `/repository/$repoId`. Added authorised detail queries for metadata, branches, immutable directory trees and text files, with explicit empty/setup/error/binary/size-limit states. File paths survive reload and browser navigation. Browser coverage opens the newly initialised repository, reads `package.json`, reloads, and returns to root. `bun run validate` passed (63 tests / 279 assertions, formatting/lint/types and all builds); all nine browser tests passed using installed Chromium and disposable PostgreSQL. Logs: `/tmp/ayumi-validate-current.log`, `/tmp/ayumi-browser.log`. No new integration run was needed for this frontend-only navigation change. Branch selection/history/diff presentation, task/comment persistence, ref events and restore verification remain unfinished.
- Rechecked development processes: prior services were absent. Started frontend/API/storage again; HTTP 200 on port 3001 and successful API/storage health responses on 3000/3002. Current handles: frontend 35878, API 48624, storage 7405.

Deliver this complete path with real persistence and execution:

1. Sign in, select an authorised team and create a private repository.
2. Initialise the supported TypeScript/Bun project through an authorised app command, browse its files, and create a task with acceptance criteria.
3. Delegate the task. A real model produces a persisted, revisioned plan in isolation.
4. Approve that exact plan from the attention queue. Release sandbox compute while waiting.
5. Restore the agent, edit a dedicated task branch and publish a candidate commit.
6. Run the configured check in a fresh isolated job against that immutable candidate; retain logs, artifacts and outcome.
7. Review the diff and evidence, approve that candidate and merge through server policy.
8. Reload the browser and restart workers: decisions, evidence, the merged commit and audit trail remain consistent.

Initial scope: one repository per task, one active run per task, one model adapter, one sandbox adapter, one TypeScript/Bun template, a fixed lifecycle and one eligible human approval at each checkpoint. The delegating human may approve their own agent-produced work under this explicit initial policy. Agents cannot approve or merge. Tenant/team isolation applies throughout.

Use fast-forward merge from the recorded base to the checked candidate. If the target advances, require a new candidate, checks and review. Automatic rebasing and merge commits are deferred. Permit one authorised initial import into an empty protected branch using compare-and-swap; subsequent updates use protected merge.

## Architecture constraints

- Keep product policy and metadata in the modular server. Routers adapt contracts; services enforce policy; repositories own SQL. Domain stays pure; shared UI has no product dependencies. Preserve existing lint boundaries and type-only browser imports.
- Keep Git storage separate. Add an isolated execution boundary and Temporal worker as their increments land. The coordinator and agent runtime can be modules in trusted worker code. Add deployments for concrete isolation or capacity needs. Polling/refetch is sufficient initially; streaming is deferred.
- PostgreSQL owns task intent, plan revisions, decisions, candidate/check evidence, merge intent and audit. Temporal owns orchestration progress, retries and waits. The executor owns allocation/runtime state; Git owns refs and objects. Link these by IDs; do not maintain competing mutable copies of their states.
- Product mutations, idempotency receipts, audit and relevant outbox entries commit together. Deliver external effects at least once using stable operation IDs and reconciliation. PostgreSQL, Git and Temporal do not share a transaction.
- Use resource versions, unique constraints and conditional transitions for task/job/decision concurrency. Preserve actor locks for current onboarding needs; do not make per-user serialisation the concurrency model for agent work.
- Give every external effect explicit retry, timeout, cancellation and recovery semantics. Invalid transitions fail explicitly. Fixture results and dispatched requests cannot establish product success.
- Worker operations use a service principal scoped to tenant, repository and run. User sessions are not worker credentials. Recheck membership for user commands and current authority/policy before privileged dispatch and merge. Revocation blocks new grants and triggers cancellation/reconciliation of existing grants.
- Preserve useful Ayumi compositions and Base UI primitives, connecting each to real queries/commands as its slice lands. Keep unavailable states truthful. Remove superseded prototype mutations and obsolete tests with their replacements.
- As each UI slice lands, audit and improve consistency across screens: reuse shared `packages/ui` components, design tokens, spacing, typography and interaction states. Replace native browser selects with shared custom selects built on Base UI, and consolidate equivalent controls behind one shared implementation. Preserve accessible keyboard navigation, focus management and disabled/error states.
- Extend reviewed migrations without rewriting the accepted baseline. Agent sessions do not run `db:generate` or `db:push`; integration tests use disposable databases.

## Delivery sequence

All increments below are pending unless the implementation record explicitly says otherwise. Complete each through contracts, persistence, services, UI and tests. After each increment, append changes, commands/results, limitations and next unfinished work to the implementation record above.

### 1. Repository and task entry point

- Add an authorised app command to initialise the supported TypeScript/Bun template. Use the private storage boundary and a stable operation ID; record intent before the Git effect and reconcile lost acknowledgements using a durable storage receipt. Never expose the private storage token to browsers.
- Enforce protected refs on every write path through trusted gateway/storage code. Never execute arbitrary repository hooks on the host. Define explicit empty-repository initialisation, then reject direct protected-branch pushes.
- Expose existing storage readers through authorised product contracts for branches, trees, files, history, commits and diffs. Inspect and reuse the reader/protocol code already present.
- Persist tasks and comments with tenant/team/repository ownership, acceptance criteria and versioned updates. Connect real task list/detail/create screens and repository browsing.
- Persist accepted ref-change events. Verify backup/restore of a seeded repository with its placement metadata before relying on it for user work. Scoped agent Git access remains required as execution lands; public human clone/push and personal Git credentials are deferred.

Acceptance: an authorised user initialises a repository in the app, browses a real commit, creates a task and reloads it. A second tenant cannot read or mutate these resources. Public Git access is not exposed; internal unauthorised ref writes fail. Concurrent initialisation cannot overwrite an existing ref.

### 2. Durable run and isolated plan checkpoint

- Specify state transitions and authoritative ownership, then add only the run, session, job, plan revision and decision records this path needs. Enforce one active run per task in PostgreSQL.
- Add the fixed Temporal lifecycle and trusted worker. Delegation commits run intent and an outbox entry. A dispatcher starts/reuses a stable workflow ID; define deduplication retention and handling of already-completed IDs. Reconcile committed but unstarted runs and expose delivery failures.
- Select and configure one real model adapter, sandbox adapter and object store. Record providers, supported template and setup. Provider failure is an error, never a mock fallback. This selection does not block increment 1.
- Isolate untrusted execution from the API/database host trust domain. Enforce CPU, memory, disk, time, egress and cost limits; scoped capabilities; heartbeats; idempotent allocation; cancellation; cleanup and orphan reconciliation. Public multi-tenancy requires VM/microVM-class isolation.
- Produce a revisioned plan with persisted transcript, tool outputs, usage and snapshot references. Large outputs belong in object storage. Checkpoint durably and release compute before waiting for approval.
- Connect delegation, run progress, plan and attention item to server data. Distinguish workflow, session and job states and show explicit blocked/failure reasons.

Acceptance: delegation produces a real model plan visible after reload. Repeated delivery creates one logical run. Kill the API after commit/before dispatch and the worker after allocation: recovery resumes the same work without duplicate logical jobs. Waiting consumes no sandbox compute; cancellation and timeout terminate allocations and record durable outcomes.

### 3. Approve, resume and publish a candidate

- Commit human approval against exact plan revision, task/run and policy version. Require one currently eligible human. Duplicate requests are idempotent; stale decisions and revoked authority fail explicitly.
- Deliver persisted decisions through the outbox; workflow handling deduplicates by decision ID and verifies authoritative decision state. Distinguish committed approval from delivery and workflow progress in the UI.
- Restore the agent from its checkpoint into a new sandbox bound to the repository and base commit. Snapshot tracked/untracked edits and context; local disks or surviving processes are not the recovery contract.
- Run bounded edits/tests and publish an immutable candidate through scoped task-branch access. Persist base, candidate, plan revision and artifact references. Agent credentials cannot write protected refs or another run's branch.
- Connect approval, implementation progress, diff and explicit retry/cancel/error states. Bound attempts and spending; exhaustion requires human action.

Acceptance: current-plan approval resumes a real agent and produces a real commit. A changed plan invalidates approval. Revoked membership cannot approve or start privileged effects. Kill/restore a sandbox with uncommitted and untracked files and prove edits/context survive. Replayed completion cannot replace a newer candidate.

### 4. Checks and candidate review

- Run one configured TypeScript/Bun check preset in a fresh sandbox on the exact candidate, using the same execution isolation and limits.
- Persist immutable evidence bound to repository, candidate, relevant base and check configuration/policy version. Retain exit status, logs, artifacts and structured outcome. Only the trusted controller can publish completion. Retries have distinct attempts under one logical check request.
- Persist human review for the candidate and policy version. Show actual diff, evidence and server-returned blockers in task detail/attention. A new candidate requires new checks/review.
- Failed checks block merge. Offer explicit bounded retry or a new implementation attempt through the same lifecycle. Automatic repair child workflows are deferred.

Acceptance: failed checks block merge; passing evidence for another commit cannot satisfy policy; replacement candidates invalidate review. Late/duplicate completion cannot overwrite a newer attempt. Evidence survives browser/worker restarts.

### 5. Protected merge and recovery

- An idempotent merge command validates current tenant/team authority, exact base/candidate, plan approval, candidate review, required checks and current branch policy.
- Serialize conflicting policy changes/revocation with merge authorization and define the authorization linearization point. Freeze the relevant evidence through explicit resource transitions. Document ordering of cancellation/revocation against an already authorised Git operation.
- Commit merge intent and its authorization/evidence snapshot before requesting the Git effect. Storage accepts a scoped merge operation ID and atomically compare-and-swaps the expected protected head to the validated candidate. All protected-ref writers honour this protocol; gateway-only checks are insufficient.
- Do not hold database transactions across Git HTTP calls. Persist a durable storage operation receipt so lost acknowledgements can be distinguished from unrelated ref updates. Reconcile proven success exactly once; a different target head is an explicit conflict. Mark the task complete only after Git success is proven.
- Audit request, authorization, ref outcome and final completion. Show pending reconciliation and actionable conflicts; dispatch alone never means merged.

Acceptance: one authenticated user completes the whole milestone. Concurrent merges from one base produce at most one ref winner. Stale base, candidate, policy, approval or evidence blocks authorization. Inject crashes before ref mutation, after mutation/before acknowledgement and before database completion: retries converge on one truthful outcome.

## Final acceptance gate

The milestone is complete only when the following evidence is recorded:

- A browser journey on a real repository: create task → delegate → approve plan → agent edits → checks → review → protected merge. No fixture supplies identity, decisions, evidence or success.
- A deterministic automated journey with controlled model/executor test doubles through the same contracts, plus a recorded smoke run with actual configured model/sandbox providers. Doubles do not prove real execution.
- Integration coverage for tenant/role denial, revocation, stale revisions/policy, concurrent decisions/merges, duplicate delivery, cancellation, resource limits, orphan cleanup and the specified crash windows.
- Migration upgrade checks, Git/artifact/database restore evidence and fresh-environment setup/recovery instructions. Document supported operating limits and remaining availability limitations.
- Passing `bun run validate`, disposable PostgreSQL integration and browser suites. Add deterministic worker/storage/execution contract checks to CI. Live-provider smoke runs remain separately configured.
- Correlated task/run/session/job/operation IDs and visibility into outbox backlog, stuck provisioning/merges, active/orphan jobs, failures and usage. Define secret redaction, artifact/log access and retention.
- Replaced production screens use authoritative commands/read models. Remove superseded fixture mutations, unused editor/simulator paths and obsolete tests; leave one lifecycle implementation.
- Verify UI consistency across delivered screens in light and dark themes. Dropdowns/selects use the shared Base UI implementation rather than native browser variants; equivalent controls have consistent styling and behavior. Browser checks cover select keyboard interaction, focus and selection.

## Deferred until the slice works

Public HTTPS clone/push, personal Git credentials, restricted SSH, additional languages/providers, automatic repair workflows, general workflow editing, streaming gateways, richer projects/planning, team administration, code-owner/quorum policies, automations, bulk approval, multi-node Git routing, replication and high availability. Add these against demonstrated requirements with their own acceptance criteria. Tenant isolation and required execution security cannot be deferred.

This changes delivery order, not the broader product scope in `product.md`, `tech.md` and `architecture.md`. Separate workflow/session/job state, native Git hosting and the lifecycle ending at protected merge remain required.

## Next action

Continue increment 1: implement durable in-app template initialisation, connect the existing authorised readers to repository UI, and persist the minimal task/comment model. Deliver repository/task UI and integration tests before adding orchestration. Resolve execution providers and scoped internal agent access in increment 2 while preserving the specified isolation boundary.

### Compaction handoff — 10 November, current worktree

- In-app template initialisation is implemented across domain/API, migration `0003_repository_initialization` plus reviewed snapshot, SQL repository/service/router, private storage protocol/client, native Git and repository-list UI. One intent/operation per repository; statuses empty/pending/applied/conflict. Native receipts live in `.ayumi-operations/<operation-id>/` inside each bare repository. Intent and result use atomic writes plus file/directory fsync; native objects/refs use `core.fsync=all`. Requests are deterministic from operation ID, persisted request time and the fixed `bun-typescript-v1` template. Existing refs yield conflict without replacement. Native writes share a per-repository gate; identical initialisation deliveries deduplicate. Details: `docs/decisions/0005-durable-template-initialization.md`.
- Fixed an observed PostgreSQL concurrency race: lock the repository row first, then read the joined initialisation intent in a fresh statement. Do not fold these into one joined locking SELECT; its child snapshot can predate a lock wait. Authorisation commits before Git; no SQL transaction spans storage calls. Membership is rechecked for publication. Tests cover tenant/viewer denial, eight concurrent commands, lost acknowledgement, revocation, and completion/outbox rollback.
- Latest completed checks: `bun run validate` passed 54 tests / 255 assertions and all builds before the final extraction of the shared template-ID constant (no behavior change). The latest Docker integration run, after that extraction and the new historical-repository upgrade check, passed 24 tests / 208 assertions, both migration upgrade checks, and built API HTTP smoke on Node/Bun. Logs: `/tmp/ayumi-validate.log`, `/tmp/ayumi-integration.log`. Native tests inject failures before and after the real ref CAS and reopen storage to prove recovery.
- Still required for this slice: run the final canonical validation again, run the browser suite (the existing repository journey now initialises a project, drops its HTTP response, refetches authoritative state and reloads), inspect the resulting UI, and update the implementation record/README/repository acceptance docs with actual evidence. Then connect browsing and persist tasks/comments; restore verification and the rest of the protected-merge milestone remain unfinished. No goal-completion claim is warranted.
- Use installed tools only: Node 24.22.2, Bun 1.3.12, Docker/Compose and `/usr/bin/chromium`. Test DB: `TEST_DATABASE_URL=postgresql://ayumi_test:ayumi-test@127.0.0.1:55432/postgres`. Browser command: that env plus `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium bun run test:e2e`. Docker commands work through a fresh WSL user session, e.g. `wsl.exe -d Debian -u jurek -- docker compose --project-directory /home/jurek/ayumi --profile test ps`.
- Leave development running: frontend session 59753 on 3001, storage session 38275 on 3002, API session 25424 on 3000. API/storage now use Bun `--watch` instead of `--hot`: hot reload retained the volume writer lock. Recheck handles/HTTP health before relying on them; do not restart live services just because a polling call times out. Private ignored `.env` files are configured; the fresh local Docker development database has migration 0003 applied. Do not expose secrets or destroy its data.
- Other work is appearing concurrently in the shared worktree: workflow graph/CSS and new workflow helper files, plus `FUTURE_PLAN.md`. Preserve it. Avoid global formatting writes over unrelated files; format only owned files. A transient `apps/web/graph-debug.mjs` briefly failed formatting and was subsequently removed by its owner. `FUTURE_PLAN.md` explicitly requires named user activation and is inactive; it does not change the current task.
- User steering remains authoritative: no personal Git credentials or public clone/push for this milestone; initialise repositories in the app, keep native Git/protected refs and future run-scoped internal agent access. Do not resurrect the removed credential/gateway implementation. Frontend dev port is 3001, and the user expects the app to remain reachable.

This plan authorises no destruction of external repositories, databases or volumes.
