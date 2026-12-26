/**
 * Fills the local development account with sample data for every screen.
 *
 * Runs after each migration and before each `bun run dev`, so it must stay
 * quick and repeatable. Items it created earlier are reset, with dates moved
 * along to today. Everything else in the account is left alone.
 */
import "dotenv/config";
import { createAuth } from "@newfront/auth";
import { createDatabase, type Transaction } from "@newfront/db";
import { user } from "@newfront/db/schema/auth";
import {
  activity,
  calendarEvent,
  dish,
  goal,
  notificationRead,
  person,
  project,
  todo,
  workspace,
} from "@newfront/db/schema/tracker";
import {
  calendarEvent as eventRow,
  dayMinutes,
  dayNumber,
  dish as dishRow,
  goal as goalRow,
  notifications,
  person as personRow,
  project as projectRow,
  todo as todoRow,
} from "@newfront/domain";
import { readServerEnv } from "@newfront/env/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { createServices } from "../src/services";
import { lockWorkspace } from "../src/workspace-access";
import {
  sampleActivities,
  sampleActivityDays,
  sampleDishes,
  sampleEvents,
  sampleGoals,
  sampleNutritionGoals,
  samplePeople,
  samplePianoDays,
  sampleProjects,
  sampleTheme,
  sampleTodos,
} from "./dev-data";

const email = "dev@mail.com";
const password = "12345678";

const env = readServerEnv(process.env);
const host = new URL(env.DATABASE_URL).hostname;
if (
  env.NODE_ENV === "production" ||
  !["localhost", "127.0.0.1", "[::1]"].includes(host)
) {
  // Migrations run against deployed databases too, which never get this account.
  console.log("Skipped sample data: not a local development database.");
  process.exit(0);
}

const now = new Date();
const pad = (part: number) => String(part).padStart(2, "0");
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
const minute = now.getHours() * 60 + now.getMinutes();
const wallClock = dayNumber(today) * dayMinutes + minute;

const { db, close } = createDatabase(env.DATABASE_URL);
const services = createServices(db, null);

async function devUser() {
  const [existing] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email));
  if (existing) return existing.id;
  const auth = createAuth(db, {
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: env.CORS_ORIGIN,
    errorURL: env.CORS_ORIGIN[0]!,
  });
  const created = await auth.api.signUpEmail({
    body: { name: "Dev", email, password },
  });
  return created.user.id;
}

/** Adds to the days that exist without changing what they hold. */
const joinDays = {
  target: [activity.workspaceId, activity.day],
  set: { totals: sql`excluded.totals || ${activity.totals}` },
};
/** Stable IDs let a later run find the items an earlier one created. */
const rows = <T>(kind: number, contents: T[]) =>
  contents.map((content, index) => ({
    id: `00000000-0000-4000-9000-${kind}${String(index).padStart(11, "0")}`,
    version: crypto.randomUUID(),
    content,
  }));

async function resetItems(tx: Transaction, workspaceId: string) {
  const owned = <T extends object>(row: T) => ({ workspaceId, ...row });
  const set = {
    version: sql`excluded.version`,
    content: sql`excluded.content`,
  };
  const events = eventRow.array().parse(rows(1, sampleEvents(wallClock)));
  const projects = projectRow.array().parse(rows(5, sampleProjects(today)));
  const projectIds = projects.map(({ id }) => id);
  const todos = todoRow.array().parse(rows(2, sampleTodos(today, projectIds)));
  const people = personRow.array().parse(rows(3, samplePeople(today)));
  const goals = goalRow.array().parse(rows(6, sampleGoals(today)));
  const dishes = dishRow.array().parse(rows(4, sampleDishes));
  // Completing a repeating sample added the next one. Both would stay open.
  const followers: string[] = [];
  for (let ids = todos.map(({ id }) => id); ids.length;) {
    const found = await tx
      .select({ content: todo.content })
      .from(todo)
      .where(and(eq(todo.workspaceId, workspaceId), inArray(todo.id, ids)));
    ids = found.flatMap(({ content }) => content.repeat?.next?.id ?? []);
    followers.push(...ids);
  }
  if (followers.length)
    await tx
      .delete(todo)
      .where(
        and(eq(todo.workspaceId, workspaceId), inArray(todo.id, followers)),
      );
  await tx
    .insert(dish)
    .values(dishes.map(owned))
    .onConflictDoUpdate({ target: [dish.workspaceId, dish.id], set });
  await tx
    .insert(calendarEvent)
    .values(events.map(owned))
    .onConflictDoUpdate({
      target: [calendarEvent.workspaceId, calendarEvent.id],
      set,
    });
  await tx
    .insert(project)
    .values(projects.map(owned))
    .onConflictDoUpdate({ target: [project.workspaceId, project.id], set });
  await tx
    .insert(todo)
    .values(todos.map(owned))
    .onConflictDoUpdate({ target: [todo.workspaceId, todo.id], set });
  await tx
    .insert(person)
    .values(people.map(owned))
    .onConflictDoUpdate({ target: [person.workspaceId, person.id], set });
  await tx
    .insert(goal)
    .values(goals.map(owned))
    .onConflictDoUpdate({ target: [goal.workspaceId, goal.id], set });

  // Overdue todos were seen before. Everything else is new.
  const shown = notifications(
    { events, todos, people, synced: null },
    wallClock,
  );
  await tx.delete(notificationRead).where(
    and(
      eq(notificationRead.workspaceId, workspaceId),
      inArray(
        notificationRead.key,
        shown.map(({ key }) => key),
      ),
    ),
  );
  await tx
    .insert(notificationRead)
    .values(
      shown
        .filter((item) => item.kind === "todo" && item.due < today)
        .map(({ key, until }) => owned({ key, until })),
    );
}

try {
  const userId = await devUser();
  const { workspaceId } = await services.bootstrap(userId);
  await db.transaction(async (tx) => {
    const owner = await lockWorkspace(tx, userId, workspaceId);
    if (!owner) throw new Error("The development workspace is missing");
    const taken = new Set(
      owner.activities.flatMap(({ id, name }) => [id, name.toLowerCase()]),
    );
    await tx
      .update(workspace)
      .set({
        activities: [
          ...owner.activities,
          ...sampleActivities.filter(
            ({ id, name }) => !taken.has(id) && !taken.has(name.toLowerCase()),
          ),
        ],
        birthDate: owner.birthDate ?? "1992-04-17",
        sex: owner.sex ?? "male",
        height: owner.height ?? 181,
        theme: owner.theme ?? sampleTheme,
        goals: owner.goals ?? sampleNutritionGoals,
        timer: owner.timer ?? {
          id: crypto.randomUUID(),
          activity: "reading",
          startedAt: new Date(now.getTime() - 40 * 60_000).toISOString(),
          plan: { focus: 25, rest: 5, longRest: 15 },
        },
      })
      .where(eq(workspace.id, workspaceId));
    // Entries made since keep their values. A habit sampled later joins earlier days.
    await tx
      .insert(activity)
      .values(sampleActivityDays(today).map((row) => ({ workspaceId, ...row })))
      .onConflictDoUpdate(joinDays);
    await tx
      .insert(activity)
      .values(samplePianoDays(today).map((row) => ({ workspaceId, ...row })))
      .onConflictDoUpdate(joinDays);
    await resetItems(tx, workspaceId);
  });
  // Health readings, meals and clinical results come from the demo source.
  const health = await services.healthSync(userId, {
    workspaceId,
    source: "demo",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (health === "conflict")
    console.log("Kept Google Health data instead of demo readings.");
  else if (health !== "saved")
    throw new Error(`Couldn't add demo health data: ${health}`);
  console.log(`Sample data is ready for ${email}.`);
} finally {
  await close();
}
