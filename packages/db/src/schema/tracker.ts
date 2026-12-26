import {
  pgTable,
  uuid,
  text,
  date,
  jsonb,
  doublePrecision,
  primaryKey,
} from "drizzle-orm/pg-core";
import type {
  AgeMethod,
  Entries,
  Activity,
  HealthReading,
  HeartDay,
  RecordContent,
  Sex,
  HealthConnection,
  HealthSource,
  NutritionGoals,
  EventContent,
  TodoContent,
  ProjectContent,
  DishContent,
  Timer,
  PersonContent,
  GoalContent,
  Subscription,
  ThemeId,
} from "@newfront/domain";
import { user } from "./auth";
export const workspace = pgTable("workspace", {
  activities: jsonb().$type<Activity[]>().notNull().default([]),
  healthConnection: jsonb("health_connection").$type<HealthConnection>(),
  birthDate: date("birth_date"),
  sex: text().$type<Sex>(),
  /** In centimeters. */
  height: doublePrecision(),
  ageMethod: text("age_method").$type<AgeMethod>().notNull().default("blood"),
  theme: text("theme").$type<ThemeId>().notNull().default("dark"),
  subscription: jsonb("subscription").$type<Subscription>(),
  goals: jsonb("nutrition_goals").$type<NutritionGoals>(),
  /** The duration being measured, if any. */
  timer: jsonb().$type<Timer>(),
  id: uuid().defaultRandom().primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
});
export const activity = pgTable(
  "activity",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    day: date().notNull(),
    totals: jsonb().$type<Entries>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.day] })],
);
export const healthDay = pgTable(
  "health_day",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    day: date().notNull(),
    reading: jsonb().$type<HealthReading>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.day] })],
);
/** Heart rate through each day, apart from the readings that every screen loads. */
export const heartDay = pgTable(
  "heart_day",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    day: date().notNull(),
    parts: jsonb().$type<HeartDay["parts"]>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.day] })],
);
/** Meals, clinical results and workouts: any number of records on one day. */
export const record = pgTable(
  "record",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    id: uuid().notNull(),
    day: date().notNull(),
    version: uuid().notNull(),
    /** Null for the user's own. */
    source: text().$type<HealthSource>(),
    content: jsonb().$type<RecordContent>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.id] })],
);
export const calendarEvent = pgTable(
  "calendar_event",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    id: uuid().notNull(),
    version: uuid().notNull(),
    content: jsonb().$type<EventContent>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.id] })],
);
export const todo = pgTable(
  "todo",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    id: uuid().notNull(),
    version: uuid().notNull(),
    content: jsonb().$type<TodoContent>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.id] })],
);
/** Projects with their milestones. Todos name the one they belong to. */
export const project = pgTable(
  "project",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    id: uuid().notNull(),
    version: uuid().notNull(),
    content: jsonb().$type<ProjectContent>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.id] })],
);
export const person = pgTable(
  "person",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    id: uuid().notNull(),
    version: uuid().notNull(),
    content: jsonb().$type<PersonContent>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.id] })],
);
/** What the user aims for. Progress follows from the other data. */
export const goal = pgTable(
  "goal",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    id: uuid().notNull(),
    version: uuid().notNull(),
    content: jsonb().$type<GoalContent>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.id] })],
);
/** Saved meals and recipes. */
export const dish = pgTable(
  "dish",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    id: uuid().notNull(),
    version: uuid().notNull(),
    content: jsonb().$type<DishContent>().notNull(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.id] })],
);
/** Notifications follow from other data. Only which ones were read is kept. */
export const notificationRead = pgTable(
  "notification_read",
  {
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspace.id, { onDelete: "cascade" }),
    key: text().notNull(),
    until: date(),
  },
  (t) => [primaryKey({ columns: [t.workspaceId, t.key] })],
);
