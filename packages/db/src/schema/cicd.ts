import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  jsonb,
  integer,
  timestamp,
  check,
  index,
} from "drizzle-orm/pg-core";
import type { CiCdDefinition, CiCdRunOrigin, RunState } from "@newfront/domain";
import { organisation } from "./workspace";

// All reference edits and deletions serialize on the workspace lock, like automation configuration.
export const cicdConfiguration = pgTable(
  "cicd_configuration",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    definition: jsonb("definition").$type<CiCdDefinition>().notNull(),
    revision: integer("revision").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check("cicd_configuration_revision_positive", sql`${t.revision} > 0`),
    check(
      "cicd_configuration_kind",
      sql`${t.definition}->>'kind' in ('pipeline', 'environment')`,
    ),
    index("cicd_configuration_workspace_idx").on(t.organisationId),
  ],
);

const runStates = sql.raw(
  "('pending','running','waiting_on_human','failed','succeeded','skipped','canceled')",
);

// A pipeline run. Runs are only created by an executor (not implemented) or by the
// opt-in dev fixtures, whose origin says so. Deleting a pipeline deletes its history.
export const cicdRun = pgTable(
  "cicd_run",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    pipelineId: uuid("pipeline_id")
      .notNull()
      .references(() => cicdConfiguration.id, { onDelete: "cascade" }),
    state: text("state").$type<RunState>().notNull(),
    origin: jsonb("origin").$type<CiCdRunOrigin>().notNull(),
    commitId: text("commit_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    check("cicd_run_state", sql`${t.state} in ${runStates}`),
    index("cicd_run_pipeline_idx").on(
      t.organisationId,
      t.pipelineId,
      t.createdAt,
    ),
  ],
);

// Steps are snapshotted by name so history survives later edits of the pipeline.
export const cicdStepRun = pgTable(
  "cicd_step_run",
  {
    id: uuid("id").primaryKey(),
    runId: uuid("run_id")
      .notNull()
      .references(() => cicdRun.id, { onDelete: "cascade" }),
    stepId: uuid("step_id").notNull(),
    stepName: text("step_name").notNull(),
    position: integer("position").notNull(),
    state: text("state").$type<RunState>().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    check("cicd_step_run_state", sql`${t.state} in ${runStates}`),
    index("cicd_step_run_run_idx").on(t.runId, t.position),
  ],
);
