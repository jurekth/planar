import type { Db } from "@newfront/db";
import { workspace } from "@newfront/db/schema/tracker";
import {
  adjustTimer,
  canTime,
  type Timer,
  type TimerAction,
} from "@newfront/domain";
import { eq } from "drizzle-orm";
import { putEntry } from "./entries";
import { lockWorkspace, ownedWorkspace } from "./workspace-access";

export function createTimerServices(db: Db) {
  async function timerGet(
    userId: string,
    { workspaceId }: { workspaceId: string },
  ) {
    const [owner] = await db
      .select({ timer: workspace.timer })
      .from(workspace)
      .where(ownedWorkspace(userId, workspaceId));
    return owner?.timer ?? null;
  }
  function timerStart(
    userId: string,
    { workspaceId, ...timer }: { workspaceId: string } & Timer,
  ): Promise<"saved" | "conflict" | "forbidden"> {
    return db.transaction(async (tx) => {
      const owner = await lockWorkspace(tx, userId, workspaceId);
      if (!owner) return "forbidden";
      if (owner.timer)
        return owner.timer.id === timer.id ? "saved" : "conflict";
      const item = owner.activities.find(({ id }) => id === timer.activity);
      if (!item || !canTime(item)) return "conflict";
      await tx
        .update(workspace)
        .set({ timer })
        .where(eq(workspace.id, workspaceId));
      return "saved";
    });
  }
  function timerAdjust(
    userId: string,
    {
      workspaceId,
      id,
      action,
      at,
    }: { workspaceId: string; id: string; action: TimerAction; at: string },
  ): Promise<Timer | "conflict" | "forbidden"> {
    return db.transaction(async (tx) => {
      const owner = await lockWorkspace(tx, userId, workspaceId);
      if (!owner) return "forbidden";
      if (owner.timer?.id !== id) return "conflict";
      const timer = adjustTimer(owner.timer, action, Date.parse(at));
      if (!timer) return "conflict";
      await tx
        .update(workspace)
        .set({ timer })
        .where(eq(workspace.id, workspaceId));
      return timer;
    });
  }
  /** Adds the time and ends the timer together, so it can't be added twice. */
  function timerStop(
    userId: string,
    {
      workspaceId,
      id,
      entry,
    }: {
      workspaceId: string;
      id: string;
      entry: { day: string; minutes: number } | null;
    },
  ): Promise<"saved" | "conflict" | "full" | "forbidden"> {
    return db.transaction(async (tx) => {
      const owner = await lockWorkspace(tx, userId, workspaceId);
      if (!owner) return "forbidden";
      if (owner.timer?.id !== id) return "conflict";
      if (entry) {
        const { day, minutes } = entry;
        const result = await putEntry(tx, owner, day, owner.timer.activity, {
          add: minutes,
        });
        if (result !== "saved") return result;
      }
      await tx
        .update(workspace)
        .set({ timer: null })
        .where(eq(workspace.id, workspaceId));
      return "saved";
    });
  }
  return { timerGet, timerStart, timerAdjust, timerStop };
}
