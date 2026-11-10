# Durable in-app template initialisation — 10 November 2026

## Decision

An authorised team writer initialises an empty repository through `repositories.initialize`. The supported project is `bun-typescript-v1`: a dependency-free Bun/TypeScript package with a greeting function, a test and `bun run check`. The browser sends only a repository ID. No source code, shell command, physical path or storage token comes from the browser.

One `repository_initialization` row per repository owns the logical operation, request time and outcome. Its primary key is the idempotency boundary, so different humans and duplicate requests cannot create competing initialisation intents. The existing repository's storage readiness remains separate from its content initialisation state: empty, pending, applied or conflict.

Initialisation locks the repository row, then reads its child intent in a separate statement. Under PostgreSQL READ COMMITTED, a joined SELECT which waited for the parent lock could retain an earlier snapshot of the child table. The concurrent command test exposed this race; reading after acquiring the lock prevents it. Commands use resource locks rather than serialising all work by actor.

The first transaction checks current membership, write role, readiness and storage placement. It atomically stores intent, audit and outbox records. Each admitted dispatch has a recorded authorisation. Authorisation linearises at that commit: later revocation blocks new dispatches, while the admitted bounded effect may finish. No SQL transaction remains open during the storage call. Publication rechecks membership and write authority, then commits the terminal result and matching audit/outbox event together. A revoked caller cannot publish or retry; a currently authorised team writer can reconcile the same operation later.

## Native Git operation

The private request binds repository, node, operation ID, template version and request time. Storage validates these fields and rejects reuse of an operation ID for changed intent. Concurrent deliveries of identical intent share one operation. Initialisation and all admitted receive-pack writes share a repository writer gate; the volume still has one storage process owner.

Storage writes the trusted template as blobs/trees with native Git plumbing. It does not create a worktree, install dependencies, run tests or execute repository hooks. Commit metadata uses the persisted request time and includes the operation ID, giving the operation one deterministic candidate. Git object and ref writes use `core.fsync=all` with `fsync`.

Inside the bare repository, private `.ayumi-operations/<operation-id>/` records contain:

- `intent.json`: complete request plus candidate commit, published durably before the ref change.
- `result.json`: immutable applied/conflict receipt, published durably before acknowledgement.

Records are written to a private temporary file, synced, atomically renamed and followed by a directory sync. Incomplete unpublished temporary files are removed when the same operation resumes. Invalid records, symlinks, changed intent and storage errors fail explicitly.

The operation requires an empty ref set, then compare-and-swaps the missing `main` head to its candidate using native `update-ref`. Existing content produces a durable conflict and is preserved. A completed receipt remains authoritative after subsequent legitimate branch advances; replay also verifies that the recorded commit object still exists.

## Recovery

| Interruption | Recovery |
| --- | --- |
| API stops after SQL intent commit, before dispatch | Pending state remains visible. An authorised retry dispatches the same operation. |
| Storage stops before ref mutation | Resume the durable candidate and attempt the same missing-head CAS. |
| Storage stops after ref mutation, before receipt | The exact operation-specific candidate at `main` proves its effect; publish the receipt. |
| Acknowledgement is lost | Return the existing receipt; do not recreate or replace the ref. |
| SQL completion/audit/outbox fails | SQL stays pending. Retry reconciles from the durable Git receipt and publishes completion once. |
| Another ref/head already exists | Record conflict; never overwrite it or silently retry under another operation ID. |

Until an initialisation is published, no later protected merge may advance its head. This invariant is necessary to recognise the candidate in the post-CAS/pre-receipt window. Future merge policy must enforce it. Do not prune unreachable Git objects for pending operations; no automatic Git garbage collector is configured. Only the named template is supported. Introducing another version requires an explicit persisted-intent migration and retention of any version still needed by pending operations.

The UI refetches authoritative repository data after requests. A lost browser response followed by a confirmed applied state is shown as applied. Unknown storage outcomes stay pending with an explicit retry. Conflict is a terminal visible result, not a successful initialisation.

## Evidence and limits

Native tests exercise persisted files, operation replay across restart, changed-intent rejection, conflict preservation and injected failures immediately before/after the real ref CAS. PostgreSQL tests cover eight concurrent commands, tenant/viewer denial, revocation, lost storage acknowledgement and completion/outbox rollback. The browser journey initialises through the production command, loses its response and confirms persisted state after reload. Migration checks upgrade historical repository metadata and placement unchanged.

These are process/recovery checks, not a power-loss drill or a backup/restore claim. Recovery is currently an authorised manual retry; there is no automatic initialisation dispatcher. Task persistence, agent execution, scoped sandbox access, check/review evidence and protected merge remain pending.

References: [Git update-ref](https://git-scm.com/docs/git-update-ref), [Git durability configuration](https://git-scm.com/docs/git-config#Documentation/git-config.txt-corefsync).
