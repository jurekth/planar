import { and, eq } from "drizzle-orm";
import type { Transaction } from "@newfront/db";
import { workspace } from "@newfront/db/schema/tracker";

export function ownedWorkspace(userId: string, id: string) {
  return and(eq(workspace.id, id), eq(workspace.ownerId, userId));
}
/** All personal-data mutations serialize on the same workspace row. */
export async function lockWorkspace(
  tx: Transaction,
  userId: string,
  id: string,
) {
  const [owner] = await tx
    .select()
    .from(workspace)
    .where(ownedWorkspace(userId, id))
    .for("update");
  return owner ?? null;
}
