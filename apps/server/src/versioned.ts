import type { Db, Transaction } from "@newfront/db";
import { workspace } from "@newfront/db/schema/tracker";
import type { ContentChange } from "@newfront/domain";
import { and, eq, inArray } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { lockWorkspace, ownedWorkspace } from "./workspace-access";

/** Rows of a workspace that each carry the version of their last write. */
type VersionedTable = PgTable & {
  workspaceId: AnyPgColumn;
  id: AnyPgColumn;
  version: AnyPgColumn;
};
export type Saved = "saved" | "conflict" | "forbidden";

/**
 * Applies all changes or none, each compared by version. `columns` gives what a
 * row stores besides its version.
 */
export function saveVersioned<Content>(
  db: Db,
  table: VersionedTable,
  columns: (next: Content) => object,
  userId: string,
  {
    workspaceId,
    changes,
  }: { workspaceId: string; changes: ContentChange<Content>[] },
): Promise<Saved> {
  return db.transaction(async (tx: Transaction) => {
    if (!(await lockWorkspace(tx, userId, workspaceId))) return "forbidden";
    const ids = changes.map(({ id }) => id);
    const rows = await tx
      .select({ id: table.id, version: table.version })
      .from(table)
      .where(and(eq(table.workspaceId, workspaceId), inArray(table.id, ids)));
    const versions = new Map(
      rows.map((row) => [row.id as string, row.version as string]),
    );
    // Checked before writing any, so a conflict leaves everything in place.
    const pending = changes.filter(
      ({ id, version, next }) =>
        versions.get(id) !== version && (next || versions.has(id)),
    );
    if (
      pending.some(
        ({ id, previous }) => (versions.get(id) ?? null) !== previous,
      )
    )
      return "conflict";
    for (const { id, version, next } of pending) {
      const key = and(eq(table.workspaceId, workspaceId), eq(table.id, id));
      if (!next) {
        await tx.delete(table).where(key);
        continue;
      }
      const values = { version, ...columns(next) };
      if (versions.has(id)) await tx.update(table).set(values).where(key);
      else await tx.insert(table).values({ workspaceId, id, ...values });
    }
    return "saved";
  });
}

/** Lists and saves one kind of content that belongs to a workspace. */
export function createContentServices<Content>(
  db: Db,
  table: VersionedTable & { content: AnyPgColumn },
) {
  return {
    list: async (userId: string, { workspaceId }: { workspaceId: string }) =>
      (await db
        .select({
          id: table.id,
          version: table.version,
          content: table.content,
        })
        .from(table)
        .innerJoin(workspace, eq(table.workspaceId, workspace.id))
        .where(ownedWorkspace(userId, workspaceId))
        .orderBy(table.id)) as {
        id: string;
        version: string;
        content: Content;
      }[],
    save: (
      userId: string,
      input: { workspaceId: string; changes: ContentChange<Content>[] },
    ) =>
      saveVersioned<Content>(
        db,
        table,
        (content) => ({ content }),
        userId,
        input,
      ),
  };
}
