import { and, eq } from "drizzle-orm";
import type { Db } from "@newfront/db";
import { configuration } from "@newfront/db/schema/automation";
import { repository } from "@newfront/db/schema/repository";
import { codeChange, codeChangeVersion } from "@newfront/db/schema/execution";
import {
  referenceKey,
  type OrganisationId,
  type PinnedReference,
  type ReferenceSnapshot,
} from "@newfront/domain";
import { issueSnapshotAt } from "@newfront/server/product";

/**
 * Reads the typed fields of pinned references, re-checking that each belongs
 * to the run's workspace. A reference that cannot be resolved at its exact
 * version is returned in `missing`; callers fail closed.
 */
export async function snapshotReferences(
  db: Db,
  organisationId: OrganisationId,
  refs: PinnedReference[],
): Promise<{ snapshots: ReferenceSnapshot[]; missing: PinnedReference[] }> {
  const snapshots: ReferenceSnapshot[] = [];
  const missing: PinnedReference[] = [];
  const unique = [...new Map(refs.map((r) => [referenceKey(r), r])).values()];
  for (const ref of unique) {
    const snapshot = await snapshotOne(db, organisationId, ref);
    if (snapshot) snapshots.push(snapshot);
    else missing.push(ref);
  }
  return { snapshots, missing };
}
async function snapshotOne(
  db: Db,
  organisationId: OrganisationId,
  ref: PinnedReference,
): Promise<ReferenceSnapshot | null> {
  const key = referenceKey(ref);
  switch (ref.kind) {
    case "issue":
      return issueSnapshotAt(db, organisationId, ref.id, ref.version);
    case "project":
    case "agent": {
      const [row] = await db
        .select()
        .from(configuration)
        .where(
          and(
            eq(configuration.id, ref.id),
            eq(configuration.organisationId, organisationId),
          ),
        );
      if (row?.definition.kind !== ref.kind) return null;
      // Project history is not retained; only the current revision resolves.
      if (ref.kind === "project")
        return row.revision === ref.revision
          ? {
              key,
              fields: { name: row.definition.name, revision: row.revision },
            }
          : null;
      return { key, fields: { name: row.definition.name } };
    }
    case "repository": {
      const [row] = await db
        .select({ name: repository.name })
        .from(repository)
        .where(
          and(
            eq(repository.id, ref.id),
            eq(repository.organisationId, organisationId),
          ),
        );
      return row ? { key, fields: { name: row.name } } : null;
    }
    case "code_change": {
      const [row] = await db
        .select({
          title: codeChange.title,
          state: codeChange.state,
          repository: repository.name,
          base: codeChangeVersion.baseRevision,
        })
        .from(codeChange)
        .innerJoin(repository, eq(repository.id, codeChange.repositoryId))
        .innerJoin(
          codeChangeVersion,
          eq(codeChangeVersion.codeChangeId, codeChange.id),
        )
        .where(
          and(
            eq(codeChange.id, ref.id),
            eq(codeChange.organisationId, organisationId),
            eq(codeChangeVersion.headRevision, ref.headRevision),
          ),
        );
      return row && row.base === ref.baseRevision
        ? {
            key,
            fields: {
              repository: row.repository,
              title: row.title,
              state: row.state,
              baseRevision: ref.baseRevision,
              headRevision: ref.headRevision,
            },
          }
        : null;
    }
  }
}
