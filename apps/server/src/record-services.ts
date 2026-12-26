import type { Db } from "@newfront/db";
import { record, workspace } from "@newfront/db/schema/tracker";
import type { ContentChange, RecordContent } from "@newfront/domain";
import { desc, eq } from "drizzle-orm";
import { saveVersioned } from "./versioned";
import { ownedWorkspace } from "./workspace-access";

export function createRecordServices(db: Db) {
  function recordList(
    userId: string,
    { workspaceId }: { workspaceId: string },
  ) {
    return db
      .select({
        id: record.id,
        day: record.day,
        version: record.version,
        source: record.source,
        content: record.content,
      })
      .from(record)
      .innerJoin(workspace, eq(record.workspaceId, workspace.id))
      .where(ownedWorkspace(userId, workspaceId))
      .orderBy(desc(record.day), record.id);
  }
  const recordSave = (
    userId: string,
    input: {
      workspaceId: string;
      changes: ContentChange<{ day: string; content: RecordContent }>[];
    },
  ) =>
    saveVersioned(
      db,
      record,
      // An edited import becomes the user's own.
      (next: { day: string; content: RecordContent }) => ({
        ...next,
        source: null,
      }),
      userId,
      input,
    );
  return { recordList, recordSave };
}
