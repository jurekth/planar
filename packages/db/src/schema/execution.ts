import {
  pgTable,
  uuid,
  text,
  integer,
  jsonb,
  timestamp,
  foreignKey,
  unique,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type {
  RunState,
  CheckpointKind,
  WorkflowRun,
  WorkflowCheckpoint,
  NodeAttempt,
} from "@newfront/domain";
import { issue } from "./issue";
import { workflowVersion } from "./automation";
export const workflowRun = pgTable(
  "workflow_run",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id").notNull(),
    issueId: uuid("issue_id").notNull(),
    versionId: uuid("version_id").notNull(),
    state: text("state").$type<RunState>().notNull(),
    origin: jsonb("origin")
      .$type<
        | { kind: "manual"; actorId: string }
        | { kind: "trigger"; triggerId: string; eventId: string }
      >()
      .notNull(),
    issueVersion: integer("issue_version").notNull(),
    currentNodeId: uuid("current_node_id"),
    failureReason: text("failure_reason"),
    snapshot: jsonb("snapshot").$type<WorkflowRun["snapshot"]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("workflow_run_workspace_id").on(t.id, t.organisationId),
    foreignKey({
      columns: [t.issueId, t.organisationId],
      foreignColumns: [issue.id, issue.organisationId],
    }),
    foreignKey({
      columns: [t.versionId, t.organisationId],
      foreignColumns: [workflowVersion.id, workflowVersion.organisationId],
    }),
    check(
      "workflow_run_state",
      sql`${t.state} in ('pending','running','waiting_on_human','failed','succeeded','skipped','canceled')`,
    ),
  ],
);
export const workflowCheckpoint = pgTable(
  "workflow_checkpoint",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id").notNull(),
    runId: uuid("run_id").notNull(),
    nodeId: uuid("node_id").notNull(),
    kind: text("kind").$type<CheckpointKind>().notNull(),
    requiredApproverIds: jsonb("required_approver_ids")
      .$type<string[]>()
      .notNull(),
    resultRevision: text("result_revision").notNull(),
    issueVersion: integer("issue_version").notNull(),
    changeSet: jsonb("change_set")
      .$type<WorkflowCheckpoint["changeSet"]>()
      .notNull(),
    prompt: text("prompt").notNull(),
    decision: text("decision").$type<
      "approved" | "changes_requested" | "rejected" | "input" | null
    >(),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      columns: [t.runId, t.organisationId],
      foreignColumns: [workflowRun.id, workflowRun.organisationId],
    }),
  ],
);

export const workflowNodeAttempt = pgTable(
  "workflow_node_attempt",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id").notNull(),
    runId: uuid("run_id").notNull(),
    nodeId: uuid("node_id").notNull(),
    attempt: integer("attempt").notNull(),
    state: text("state").$type<RunState>().notNull(),
    inputs: jsonb("inputs").$type<NodeAttempt["inputs"]>().notNull(),
    outputs: jsonb("outputs").$type<NodeAttempt["outputs"]>(),
    failureReason: text("failure_reason"),
    usage: jsonb("usage").$type<NodeAttempt["usage"]>(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      columns: [t.runId, t.organisationId],
      foreignColumns: [workflowRun.id, workflowRun.organisationId],
    }),
    unique("workflow_node_attempt_number").on(t.runId, t.nodeId, t.attempt),
    check("workflow_node_attempt_positive", sql`${t.attempt}>0`),
    check(
      "workflow_node_attempt_outputs_require_success",
      sql`${t.outputs} is null or ${t.state} = 'succeeded'`,
    ),
  ],
);
