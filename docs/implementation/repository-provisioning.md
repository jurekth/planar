# Repository provisioning acceptance — 9 November 2026

The signed-in `/repositories` view now creates and lists private team repositories backed by native bare Git storage. This is the first native Git slice in phases 2–3; the complete product goal remains unfinished.

## Behavior

- Typed create/list/get/retry contracts, branded canonical IDs and server-side tenant/team/role checks. Repository names cannot become filesystem paths. Storage placement remains internal.
- PostgreSQL metadata, command receipts and audit/outbox events agree transactionally. Historical workspace receipts migrate without changing existing resource IDs or retry behavior.
- A private Linux storage service initialises bare repositories on an owned volume. Its permanent node marker, exclusive writer lease, per-ID coordination, unpublished staging and validated retries handle process restarts and duplicate requests.
- Failed storage acknowledgement or readiness publication leaves a visible pending repository. Creation replay and Retry setup target the same resource. Revocation during provisioning blocks publication and subsequent replay.
- The browser refreshes after failed acknowledgements, retains a creation retry key for unchanged details, and reports success from the server result. Account-scoped lists reject a response for another identity. Sample views cannot invoke repository APIs or create resources.

## Setup

Follow the root README and both application `.env.example` files. The API and storage service must share the node ID and a random token of at least 32 characters. Storage additionally requires a persistent private directory, Linux, native Git and util-linux `flock`. Its root must have no symlinked ancestors and must be owned by its service user with no group/other access. Keep its node ID with that volume. A second process cannot open the same volume as another writer.

Review and apply migration `0002_repositories.sql` with the normal migration command. No application database was migrated during this work. Existing migrations 0000 and 0001 are unchanged. Changing the configured node ID does not relocate existing repositories; mismatched placement fails explicitly.

## Evidence

| Check                                                                                        | Result                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run validate`                                                                           | Formatting, import boundaries, strict types, 46 unit/contract tests / 191 assertions, and all three application builds passed.                                                                |
| `TEST_DATABASE_URL=… bun run test:integration`                                               | Historical populated migration upgrade/replay passed; 18 PostgreSQL tests / 145 assertions passed. Built API HTTP auth/workspace/repository/retry/logout checks passed under Node 24 and Bun. |
| `TEST_DATABASE_URL=… PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/google-chrome bun run test:e2e` | All 9 browser tests passed, including persisted repository creation, lost response retry without duplication, account isolation and sample-view restrictions.                                 |

Integration and browser runners create/drop their own random databases and temporary storage roots. Tests used only the disposable PostgreSQL 17.11 instance at `127.0.0.1:55432`. Ordinary validation uses temporary local Git directories and no database. Tests also cover concurrent ensure, exclusive volume ownership, restart cleanup, invalid paths/symlinks, corrupted initial HEAD, wrong node placement, invalid storage acknowledgements, viewer/team/tenant denials and readiness outbox rollback.

## Remaining work

HTTPS clone/push, restricted SSH, protected refs, Git browsing, commits/diffs and accepted-push events are not implemented. The UI says clone/push is unavailable. Persisted issues/comments and the execution/approval/review/merge lifecycle also remain unfinished. No backup/restore or power-loss durability claim is made by these process-level provisioning checks. There is no automatic pending-repository reconciler yet; manual retry is the supported recovery command.
