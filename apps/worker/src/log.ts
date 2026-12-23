import { sql } from "drizzle-orm";
import type { Db } from "@newfront/db";
import { runLog } from "@newfront/db/schema/execution";

/** Appends to a run's timeline with the next sequence number. */
export async function appendLog(
  db: Db,
  entry: {
    runId: string;
    attemptId: string | null;
    kind: string;
    payload: Record<string, unknown>;
  },
) {
  for (let tries = 0; ; tries++) {
    try {
      await db.insert(runLog).values({
        ...entry,
        seq: sql`(select coalesce(max(${runLog.seq}) + 1, 0) from ${runLog} where ${runLog.runId} = ${entry.runId})`,
      });
      return;
    } catch (error) {
      // Two writers raced for the same sequence number; take the next one.
      if (tries >= 5) throw error;
    }
  }
}
