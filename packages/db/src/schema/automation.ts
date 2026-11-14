import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  jsonb,
  unique,
  foreignKey,
  check,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type {
  ConfigurationDefinition,
  WorkflowVersion,
} from "@newfront/domain";
import { organisation } from "./workspace";
import { user } from "./auth";

// Configuration shares revision, ownership and audit semantics. The discriminated
// domain union owns each resource's shape; references are checked under one workspace lock.
export const configuration = pgTable(
  "configuration",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    definition: jsonb("definition").$type<ConfigurationDefinition>().notNull(),
    revision: integer("revision").notNull().default(1),
    templateKey: text("template_key"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("configuration_workspace_id").on(t.id, t.organisationId),
    unique("configuration_template_key").on(t.organisationId, t.templateKey),
    check("configuration_revision_positive", sql`${t.revision}>0`),
    check(
      "configuration_kind",
      sql`${t.definition}->>'kind' in ('tag','tag_group','workflow','trigger','policy','agent','project')`,
    ),
    index("configuration_workspace_idx").on(t.organisationId),
  ],
);
export const workflowVersion = pgTable(
  "workflow_version",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id").notNull(),
    workflowId: uuid("workflow_id").notNull(),
    number: integer("number").notNull(),
    definition: jsonb("definition")
      .$type<WorkflowVersion["definition"]>()
      .notNull(),
    changelog: text("changelog").notNull(),
    contentHash: text("content_hash").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("workflow_version_number").on(t.workflowId, t.number),
    unique("workflow_version_workspace_id").on(t.id, t.organisationId),
    foreignKey({
      columns: [t.workflowId, t.organisationId],
      foreignColumns: [configuration.id, configuration.organisationId],
    }),
    check("workflow_version_number_positive", sql`${t.number}>0`),
  ],
);
