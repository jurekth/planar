import type { Db, Transaction } from "@newfront/db";
import { account } from "@newfront/db/schema/auth";
import {
  workspace,
  healthDay,
  heartDay,
  activity,
  record,
  calendarEvent,
  todo,
  project,
  person,
  dish,
  goal,
} from "@newfront/db/schema/tracker";
import {
  hasActiveExtras,
  isPaidTheme,
  resolveTheme,
  type HealthReading,
  type HeartDay,
  type HealthSource,
  type Profile,
  type RecordContent,
} from "@newfront/domain";
import { and, eq, desc, gte, isNotNull, isNull } from "drizzle-orm";
import { lockWorkspace, ownedWorkspace } from "./workspace-access";
import {
  googleAccount,
  GoogleHealthError,
  shiftDay,
  type GoogleHealth,
  type GoogleHealthFailure,
} from "./google-health";
import { localTime } from "./local-time";
import { sampleHealth } from "./sample-health";
import { sampleHeart } from "./sample-heart";
import { sampleRecords } from "./sample-records";

/** Each sync replaces this many days, which picks up late corrections. */
const importedDays = 90;

/** `google` is null on servers without Google credentials. */
export function createWellnessServices(db: Db, google: GoogleHealth | null) {
  function exportPersonalData(
    userId: string,
    { workspaceId }: { workspaceId: string },
  ) {
    return db.transaction(
      async (tx) => {
        const [owner] = await tx
          .select()
          .from(workspace)
          .where(ownedWorkspace(userId, workspaceId));
        if (!owner) return null;
        const rows = await tx
          .select({ day: activity.day, totals: activity.totals })
          .from(activity)
          .where(eq(activity.workspaceId, workspaceId))
          .orderBy(activity.day);
        const health = await tx
          .select({ reading: healthDay.reading })
          .from(healthDay)
          .where(eq(healthDay.workspaceId, workspaceId))
          .orderBy(healthDay.day);
        const heart = await tx
          .select({ day: heartDay.day, parts: heartDay.parts })
          .from(heartDay)
          .where(eq(heartDay.workspaceId, workspaceId))
          .orderBy(heartDay.day);
        const records = await tx
          .select({
            id: record.id,
            day: record.day,
            version: record.version,
            source: record.source,
            content: record.content,
          })
          .from(record)
          .where(eq(record.workspaceId, workspaceId))
          .orderBy(record.day, record.id);
        const events = await tx
          .select({
            id: calendarEvent.id,
            version: calendarEvent.version,
            content: calendarEvent.content,
          })
          .from(calendarEvent)
          .where(eq(calendarEvent.workspaceId, workspaceId))
          .orderBy(calendarEvent.id);
        const todos = await tx
          .select({ id: todo.id, version: todo.version, content: todo.content })
          .from(todo)
          .where(eq(todo.workspaceId, workspaceId))
          .orderBy(todo.id);
        const projects = await tx
          .select({
            id: project.id,
            version: project.version,
            content: project.content,
          })
          .from(project)
          .where(eq(project.workspaceId, workspaceId))
          .orderBy(project.id);
        const people = await tx
          .select({
            id: person.id,
            version: person.version,
            content: person.content,
          })
          .from(person)
          .where(eq(person.workspaceId, workspaceId))
          .orderBy(person.id);
        const goals = await tx
          .select({ id: goal.id, version: goal.version, content: goal.content })
          .from(goal)
          .where(eq(goal.workspaceId, workspaceId))
          .orderBy(goal.id);
        const dishes = await tx
          .select({ id: dish.id, version: dish.version, content: dish.content })
          .from(dish)
          .where(eq(dish.workspaceId, workspaceId))
          .orderBy(dish.id);
        return {
          profile: {
            birthDate: owner.birthDate,
            sex: owner.sex,
            height: owner.height,
            ageMethod: owner.ageMethod,
            goals: owner.goals,
            theme: resolveTheme(
              owner.theme,
              hasActiveExtras(owner.subscription),
            ),
          },
          activities: { items: owner.activities, rows },
          health: {
            connection: owner.healthConnection,
            readings: health.map((row) => row.reading),
            heart,
          },
          records,
          events,
          todos,
          projects,
          people,
          goals,
          dishes,
        };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
  }
  async function profileGet(
    userId: string,
    { workspaceId }: { workspaceId: string },
  ): Promise<Profile | null> {
    const [owner] = await db
      .select({
        birthDate: workspace.birthDate,
        sex: workspace.sex,
        height: workspace.height,
        ageMethod: workspace.ageMethod,
        goals: workspace.goals,
        theme: workspace.theme,
        subscription: workspace.subscription,
      })
      .from(workspace)
      .where(ownedWorkspace(userId, workspaceId));
    if (!owner) return null;
    return {
      birthDate: owner.birthDate,
      sex: owner.sex,
      height: owner.height,
      ageMethod: owner.ageMethod,
      goals: owner.goals,
      theme: resolveTheme(owner.theme, hasActiveExtras(owner.subscription)),
    };
  }
  function profileSave(
    userId: string,
    { workspaceId, ...profile }: { workspaceId: string } & Profile,
  ): Promise<"saved" | "forbidden" | "extras-required"> {
    return db.transaction(async (tx) => {
      const owner = await lockWorkspace(tx, userId, workspaceId);
      if (!owner) return "forbidden";
      if (isPaidTheme(profile.theme) && !hasActiveExtras(owner.subscription))
        return "extras-required";
      await tx
        .update(workspace)
        .set(profile)
        .where(eq(workspace.id, workspaceId));
      return "saved";
    });
  }
  function healthList(
    userId: string,
    { workspaceId }: { workspaceId: string },
  ) {
    return db.transaction(
      async (tx) => {
        const [owner] = await tx
          .select()
          .from(workspace)
          .where(ownedWorkspace(userId, workspaceId));
        if (!owner) return null;
        const rows = await tx
          .select({ reading: healthDay.reading })
          .from(healthDay)
          .where(eq(healthDay.workspaceId, workspaceId))
          .orderBy(desc(healthDay.day));
        return {
          connection: owner.healthConnection,
          readings: rows.map((row) => row.reading),
          google: !google
            ? ("unavailable" as const)
            : (await googleLinked(tx, userId))
              ? ("linked" as const)
              : ("available" as const),
        };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
  }
  /** Heart rate through one day of the user's own workspace. */
  async function healthHeart(
    userId: string,
    { workspaceId, day }: { workspaceId: string; day: string },
  ): Promise<HeartDay | null> {
    const [row] = await db
      .select({ day: heartDay.day, parts: heartDay.parts })
      .from(heartDay)
      .innerJoin(workspace, eq(workspace.id, heartDay.workspaceId))
      .where(and(ownedWorkspace(userId, workspaceId), eq(heartDay.day, day)));
    return row ?? null;
  }
  async function googleLinked(tx: Transaction, userId: string) {
    const [linked] = await tx
      .select({ id: account.id })
      .from(account)
      .where(googleAccount(userId))
      .limit(1);
    return !!linked;
  }
  /** Removes what a source imported. The user's own records stay. */
  async function clearImported(tx: Transaction, workspaceId: string) {
    await tx.delete(healthDay).where(eq(healthDay.workspaceId, workspaceId));
    await tx.delete(heartDay).where(eq(heartDay.workspaceId, workspaceId));
    await tx
      .delete(record)
      .where(
        and(eq(record.workspaceId, workspaceId), isNotNull(record.source)),
      );
  }
  /**
   * Replaces what the source imported since `from`, or all of the demo data.
   * Records the user edited are their own by now and stay as they are.
   */
  async function importRecords(
    tx: Transaction,
    workspaceId: string,
    source: HealthSource,
    from: string,
    records: { id: string; day: string; content: RecordContent }[],
  ) {
    await tx
      .delete(record)
      .where(
        and(
          eq(record.workspaceId, workspaceId),
          eq(record.source, source),
          source === "demo" ? undefined : gte(record.day, from),
        ),
      );
    const own = await tx
      .select({ id: record.id, day: record.day, content: record.content })
      .from(record)
      .where(
        and(
          eq(record.workspaceId, workspaceId),
          isNull(record.source),
          gte(record.day, from),
        ),
      );
    // A source also records what someone logs by hand. Their version has the details,
    // and a day holds one set of body measurements.
    const ids = new Set(records.map(({ id }) => id));
    const session = (day: string, content: RecordContent) =>
      content.kind === "workout"
        ? `${day} ${content.sport}`
        : content.kind === "body"
          ? `${day} body`
          : null;
    const logged = new Set(
      own.flatMap(({ id, day, content }) =>
        ids.has(id) ? [] : (session(day, content) ?? []),
      ),
    );
    const fresh = records.filter(
      ({ day, content }) => !logged.has(session(day, content) ?? ""),
    );
    if (fresh.length)
      await tx
        .insert(record)
        .values(
          fresh.map((row) => ({
            workspaceId,
            ...row,
            version: crypto.randomUUID(),
            source,
          })),
        )
        .onConflictDoNothing();
  }
  async function healthSync(
    userId: string,
    {
      workspaceId,
      source,
      timeZone,
    }: { workspaceId: string; source: HealthSource; timeZone: string },
  ): Promise<"saved" | "forbidden" | "conflict" | GoogleHealthFailure> {
    const { day: through, minute } = localTime(Date.now(), timeZone);
    const from = shiftDay(through, 1 - importedDays);
    let readings: HealthReading[];
    let heart: HeartDay[];
    let records: { id: string; day: string; content: RecordContent }[];
    if (source === "demo") {
      readings = sampleHealth(from, through, minute);
      heart = sampleHeart(from, through, minute);
      records = sampleRecords(through, minute);
    } else {
      if (!google) return "source-unavailable";
      // Fetched before the lock, so a slow source never blocks other writes.
      try {
        const loaded = await google.load(userId, from, through, timeZone);
        readings = loaded.readings;
        heart = loaded.heart;
        records = loaded.workouts;
      } catch (error) {
        if (error instanceof GoogleHealthError) return error.failure;
        throw error;
      }
    }
    return db.transaction(async (tx) => {
      const owner = await lockWorkspace(tx, userId, workspaceId);
      if (!owner) return "forbidden";
      const current = owner.healthConnection?.provider;
      if (source === "demo" && current === "google") return "conflict";
      // Disconnected while the readings were on their way.
      if (source === "google" && !(await googleLinked(tx, userId)))
        return "reconnect";
      // Two sources never mix. Days before the import keep their readings.
      if (current !== source) await clearImported(tx, workspaceId);
      await tx
        .delete(healthDay)
        .where(
          and(eq(healthDay.workspaceId, workspaceId), gte(healthDay.day, from)),
        );
      if (readings.length)
        await tx.insert(healthDay).values(
          readings.map((reading) => ({
            workspaceId,
            day: reading.day,
            reading,
          })),
        );
      await tx
        .delete(heartDay)
        .where(
          and(eq(heartDay.workspaceId, workspaceId), gte(heartDay.day, from)),
        );
      if (heart.length)
        await tx
          .insert(heartDay)
          .values(heart.map((row) => ({ workspaceId, ...row })));
      await importRecords(tx, workspaceId, source, from, records);
      await tx
        .update(workspace)
        .set({
          healthConnection: {
            provider: source,
            syncedAt: new Date().toISOString(),
            through,
          },
        })
        .where(eq(workspace.id, workspaceId));
      return "saved";
    });
  }
  async function healthDisconnect(
    userId: string,
    { workspaceId, source }: { workspaceId: string; source: HealthSource },
  ): Promise<"saved" | "forbidden"> {
    if (source === "google") await google?.revoke(userId);
    return db.transaction(async (tx) => {
      const owner = await lockWorkspace(tx, userId, workspaceId);
      if (!owner) return "forbidden";
      if (source === "google")
        await tx.delete(account).where(googleAccount(userId));
      if (owner.healthConnection?.provider === source) {
        await clearImported(tx, workspaceId);
        await tx
          .update(workspace)
          .set({ healthConnection: null })
          .where(eq(workspace.id, workspaceId));
      }
      return "saved";
    });
  }
  return {
    profileGet,
    profileSave,
    healthList,
    healthHeart,
    healthSync,
    healthDisconnect,
    exportPersonalData,
  };
}
