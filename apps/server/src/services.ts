import type { Db } from "@newfront/db";
import {
  workspace,
  activity,
  calendarEvent,
  dish,
  goal,
  person,
  project,
  todo,
} from "@newfront/db/schema/tracker";
import {
  reviseAll,
  type Activity,
  type Change,
  type DishContent,
  type EventContent,
  type GoalContent,
  type PersonContent,
  type ProjectContent,
  type TodoContent,
} from "@newfront/domain";
import { and, eq, between, min, sql } from "drizzle-orm";
import { ownedWorkspace, lockWorkspace } from "./workspace-access";
import type { GoogleHealth } from "./google-health";
import { createWellnessServices } from "./wellness-services";
import { createRecordServices } from "./record-services";
import { createTimerServices } from "./timer-services";
import { createContentServices } from "./versioned";
import { putEntry } from "./entries";
import { createNotificationServices } from "./notification-services";
import { createFoodServices } from "./food-services";
import { createBillingServices, type StripeConfig } from "./billing";

export function createServices(
  db: Db,
  google: GoogleHealth | null,
  billing: { stripe: StripeConfig | null; allowLocal: boolean } = {
    stripe: null,
    allowLocal: false,
  },
) {
  async function bootstrap(userId: string) {
    await db
      .insert(workspace)
      .values({ ownerId: userId })
      .onConflictDoNothing();
    const [row] = await db
      .select()
      .from(workspace)
      .where(eq(workspace.ownerId, userId));
    if (!row) throw new Error("Missing personal workspace");
    return { workspaceId: row.id, userId };
  }
  async function list(
    userId: string,
    {
      workspaceId,
      through,
      days,
    }: { workspaceId: string; through: string; days: number },
  ) {
    return db.transaction(
      async (tx) => {
        const [owner] = await tx
          .select()
          .from(workspace)
          .where(ownedWorkspace(userId, workspaceId));
        if (!owner) return { items: [], first: null, rows: [] };
        const [first] = await tx
          .select({ day: min(activity.day) })
          .from(activity)
          .where(eq(activity.workspaceId, owner.id));
        const rows = await tx
          .select({
            day: activity.day,
            totals: activity.totals,
          })
          .from(activity)
          .where(
            and(
              eq(activity.workspaceId, owner.id),
              between(
                activity.day,
                sql`${through}::date - ${days - 1}::int`,
                through,
              ),
            ),
          );
        return { items: owner.activities, first: first?.day ?? null, rows };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
  }
  function configure(
    userId: string,
    { workspaceId, changes }: { workspaceId: string; changes: Change[] },
  ) {
    return db.transaction(async (tx) => {
      const owner = await lockWorkspace(tx, userId, workspaceId);
      const items = owner?.activities;
      if (!items) return "forbidden";
      const activities = reviseAll(items, changes);
      if (!activities) return "conflict";
      // Its time could no longer be saved.
      if (
        owner.timer &&
        !activities.some((a) => a.id === owner.timer!.activity && !a.archived)
      )
        return "timing";
      for (const { previous } of changes.filter((c) => !c.next)) {
        if (!previous) continue;
        const [used] = await tx
          .select({ day: activity.day })
          .from(activity)
          .where(
            and(
              eq(activity.workspaceId, workspaceId),
              sql`${activity.totals} ? ${previous.id}`,
            ),
          )
          .limit(1);
        if (used) return "used";
      }
      await tx
        .update(workspace)
        .set({ activities })
        .where(eq(workspace.id, workspaceId));
      return "saved";
    });
  }
  function setEntry(
    userId: string,
    {
      workspaceId,
      day,
      id,
      previous,
      value,
    }: {
      workspaceId: string;
      day: string;
      id: Activity["id"];
      previous: number | null;
      value: number | null;
    },
  ) {
    return db.transaction(async (tx) => {
      const owner = await lockWorkspace(tx, userId, workspaceId);
      if (!owner) return "forbidden";
      const result = await putEntry(tx, owner, day, id, { previous, value });
      return result === "full" ? "conflict" : result;
    });
  }
  const calendar = createContentServices<EventContent>(db, calendarEvent);
  const todos = createContentServices<TodoContent>(db, todo);
  const projects = createContentServices<ProjectContent>(db, project);
  const people = createContentServices<PersonContent>(db, person);
  const goals = createContentServices<GoalContent>(db, goal);
  const dishes = createContentServices<DishContent>(db, dish);
  return {
    bootstrap,
    list,
    setEntry,
    configure,
    calendarList: calendar.list,
    calendarSave: calendar.save,
    todoList: todos.list,
    todoSave: todos.save,
    projectList: projects.list,
    projectSave: projects.save,
    personList: people.list,
    personSave: people.save,
    goalList: goals.list,
    goalSave: goals.save,
    dishList: dishes.list,
    dishSave: dishes.save,
    ...createWellnessServices(db, google),
    ...createRecordServices(db),
    ...createTimerServices(db),
    ...createNotificationServices(db),
    ...createFoodServices(),
    ...createBillingServices(db, billing),
  };
}
export type Services = ReturnType<typeof createServices>;
