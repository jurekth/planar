import type { Db } from "@newfront/db";
import { notificationRead, workspace } from "@newfront/db/schema/tracker";
import type { NotificationRead } from "@newfront/domain";
import { and, eq, sql } from "drizzle-orm";
import { lockWorkspace, ownedWorkspace } from "./workspace-access";

export function createNotificationServices(db: Db) {
  async function notificationsRead(
    userId: string,
    { workspaceId }: { workspaceId: string },
  ) {
    const rows = await db
      .select({ key: notificationRead.key })
      .from(notificationRead)
      .innerJoin(workspace, eq(notificationRead.workspaceId, workspace.id))
      .where(ownedWorkspace(userId, workspaceId));
    return rows.map(({ key }) => key);
  }
  function notificationsMarkRead(
    userId: string,
    { workspaceId, items }: { workspaceId: string; items: NotificationRead[] },
  ): Promise<"saved" | "forbidden"> {
    return db.transaction(async (tx) => {
      if (!(await lockWorkspace(tx, userId, workspaceId))) return "forbidden";
      // A day of slack, because the browser's day can be behind the server's.
      await tx
        .delete(notificationRead)
        .where(
          and(
            eq(notificationRead.workspaceId, workspaceId),
            sql`${notificationRead.until} < current_date - 1`,
          ),
        );
      await tx
        .insert(notificationRead)
        .values(items.map(({ key, until }) => ({ workspaceId, key, until })))
        .onConflictDoNothing();
      return "saved";
    });
  }
  return { notificationsRead, notificationsMarkRead };
}
