import type { Transaction } from "@newfront/db";
import { activity, workspace } from "@newfront/db/schema/tracker";
import {
  entries,
  minutesPerDay,
  timeTotal,
  validValue,
  type Activity,
} from "@newfront/domain";
import { and, eq } from "drizzle-orm";

/**
 * Writes one activity's value for a day, either replacing the value the writer
 * saw or adding to whatever is there. The caller holds the workspace lock.
 */
export async function putEntry(
  tx: Transaction,
  owner: typeof workspace.$inferSelect,
  day: string,
  id: Activity["id"],
  change: { previous: number | null; value: number | null } | { add: number },
): Promise<"saved" | "conflict" | "full"> {
  const item = owner.activities.find((a) => a.id === id);
  if (!item || item.archived) return "conflict";
  const key = and(eq(activity.workspaceId, owner.id), eq(activity.day, day));
  const [row] = await tx.select().from(activity).where(key);
  const totals = entries.parse(row?.totals ?? {});
  const current = totals[id] ?? null;
  const value = "add" in change ? (current ?? 0) + change.add : change.value;
  if (current === value) return "saved";
  if ("previous" in change && current !== change.previous) return "conflict";
  if (value === null) delete totals[id];
  else totals[id] = value;
  if (timeTotal(owner.activities, totals) > minutesPerDay) return "full";
  if (value !== null && !validValue(item.kind, value)) return "conflict";
  if (!Object.keys(totals).length) await tx.delete(activity).where(key);
  else if (row) await tx.update(activity).set({ totals }).where(key);
  else await tx.insert(activity).values({ workspaceId: owner.id, day, totals });
  return "saved";
}
