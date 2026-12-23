import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  uuid,
  timestamp,
  integer,
  check,
  index,
  unique,
  foreignKey,
  primaryKey,
  jsonb,
} from "drizzle-orm/pg-core";
import type { IssueStatus } from "@newfront/domain";
import { organisation } from "./workspace";
import { repository } from "./repository";
import { user } from "./auth";
import { configuration } from "./automation";

// Issues belong to the workspace; source selection is optional context.
export const issue = pgTable(
  "issue",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    scope: text("scope")
      .$type<"workspace" | "repositories">()
      .notNull()
      .default("workspace"),
    status: text("status").$type<IssueStatus>().notNull().default("backlog"),
    assigneeId: text("assignee_id").references(() => user.id),
    delegateAgentId: uuid("delegate_agent_id").references(
      () => configuration.id,
    ),
    projectIds: jsonb("project_ids").$type<string[]>().notNull().default([]),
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
    index("issue_workspace_idx").on(t.organisationId),
    unique("issue_id_workspace_unique").on(t.id, t.organisationId),
    check(
      "issue_status_valid",
      sql`${t.status} in ('backlog','active','done','canceled')`,
    ),
    check("issue_version_positive", sql`${t.version} > 0`),
    check(
      "issue_title_valid",
      sql`length(btrim(${t.title})) between 1 and 200`,
    ),
    check("issue_description_valid", sql`length(${t.description}) <= 20000`),
    check(
      "issue_criteria_valid",
      sql`length(${t.acceptanceCriteria}) <= 20000`,
    ),
  ],
);
/**
 * Immutable history of issue content, one row per version, written in the
 * same transaction as each mutation. Pinned references read from here.
 */
export const issueVersion = pgTable(
  "issue_version",
  {
    issueId: uuid("issue_id").notNull(),
    organisationId: uuid("organisation_id").notNull(),
    version: integer("version").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    acceptanceCriteria: text("acceptance_criteria").notNull(),
    status: text("status").$type<IssueStatus>().notNull(),
    assigneeId: text("assignee_id"),
    delegateAgentId: uuid("delegate_agent_id"),
    projectIds: jsonb("project_ids").$type<string[]>().notNull(),
    tagIds: jsonb("tag_ids").$type<string[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.version] }),
    foreignKey({
      columns: [t.issueId, t.organisationId],
      foreignColumns: [issue.id, issue.organisationId],
    }).onDelete("cascade"),
  ],
);
export const issueComment = pgTable(
  "issue_comment",
  {
    id: uuid("id").primaryKey(),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issue.id),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id),
    kind: text("kind")
      .$type<"comment" | "feedback">()
      .notNull()
      .default("comment"),
    /** Set when a workflow Action wrote the comment on the author's behalf. */
    runId: uuid("run_id"),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("issue_comment_issue_idx").on(t.issueId, t.createdAt),
    check(
      "issue_comment_body_valid",
      sql`length(btrim(${t.body})) between 1 and 20000`,
    ),
  ],
);

export const issueRepository = pgTable(
  "issue_repository",
  {
    issueId: uuid("issue_id").notNull(),
    repoId: uuid("repo_id").notNull(),
    organisationId: uuid("organisation_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.repoId] }),
    foreignKey({
      columns: [t.issueId, t.organisationId],
      foreignColumns: [issue.id, issue.organisationId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.repoId, t.organisationId],
      foreignColumns: [repository.id, repository.organisationId],
    }),
  ],
);

export const issueTag = pgTable(
  "issue_tag",
  {
    issueId: uuid("issue_id").notNull(),
    organisationId: uuid("organisation_id").notNull(),
    tagId: uuid("tag_id").notNull(),
    exclusiveGroupId: uuid("exclusive_group_id").references(
      () => configuration.id,
    ),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.tagId] }),
    unique("issue_exclusive_tag_group").on(t.issueId, t.exclusiveGroupId),
    foreignKey({
      columns: [t.issueId, t.organisationId],
      foreignColumns: [issue.id, issue.organisationId],
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.tagId, t.organisationId],
      foreignColumns: [configuration.id, configuration.organisationId],
    }),
  ],
);
export const issueTagChange = pgTable(
  "issue_tag_change",
  {
    id: uuid("id").primaryKey(),
    mutationId: uuid("mutation_id").notNull(),
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issue.id),
    tagId: uuid("tag_id").notNull(),
    tagName: text("tag_name").notNull(),
    effect: text("effect").$type<"added" | "removed">().notNull(),
    source: text("source").$type<"human" | "workflow">().notNull(),
    actorId: text("actor_id").notNull(),
    triggerId: uuid("trigger_id"),
    runId: uuid("run_id"),
    agentId: uuid("agent_id"),
    issueVersion: integer("issue_version").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("issue_tag_change_issue_idx").on(t.issueId, t.createdAt)],
);
