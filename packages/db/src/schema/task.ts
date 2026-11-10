import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  uuid,
  timestamp,
  integer,
  check,
  index,
} from "drizzle-orm/pg-core";
import { repository } from "./repository";
import { user } from "./auth";

// Tenant and team ownership follow the immutable repository relationship.
export const task = pgTable(
  "task",
  {
    id: uuid("id").primaryKey(),
    repoId: uuid("repo_id")
      .notNull()
      .references(() => repository.id),
    title: text("title").notNull(),
    description: text("description").notNull(),
    acceptanceCriteria: text("acceptance_criteria").notNull(),
    version: integer("version").notNull().default(1),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("task_repo_idx").on(t.repoId),
    check("task_version_positive", sql`${t.version} > 0`),
    check("task_title_valid", sql`length(btrim(${t.title})) between 1 and 200`),
    check("task_description_valid", sql`length(${t.description}) <= 20000`),
    check(
      "task_criteria_valid",
      sql`length(btrim(${t.acceptanceCriteria})) between 1 and 20000`,
    ),
  ],
);
export const taskComment = pgTable(
  "task_comment",
  {
    id: uuid("id").primaryKey(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => task.id),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("task_comment_task_idx").on(t.taskId, t.createdAt),
    check(
      "task_comment_body_valid",
      sql`length(btrim(${t.body})) between 1 and 20000`,
    ),
  ],
);
