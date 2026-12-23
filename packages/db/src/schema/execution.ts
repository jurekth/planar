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
  boolean,
  doublePrecision,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type {
  RunState,
  CheckpointKind,
  CheckpointDecision,
  WorkflowRun,
  WorkflowCheckpoint,
  NodeAttempt,
} from "@newfront/domain";
import { issue } from "./issue";
import { workflowVersion } from "./automation";
import { repository } from "./repository";
import { organisation } from "./workspace";

/** Product projection of a run. Temporal owns orchestration history; this is what APIs read. */
export const workflowRun = pgTable(
  "workflow_run",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id").notNull(),
    issueId: uuid("issue_id"),
    versionId: uuid("version_id").notNull(),
    state: text("state").$type<RunState>().notNull(),
    origin: jsonb("origin").$type<WorkflowRun["origin"]>().notNull(),
    issueVersion: integer("issue_version"),
    currentNodeId: uuid("current_node_id"),
    failureReason: text("failure_reason"),
    /** Why an admitted run has not started; set only while it waits for capacity. */
    blockReason: text("block_reason"),
    /** Runs sharing a key share its concurrency limit: `trigger:{id}` or `workflow:{id}`. */
    capacityKey: text("capacity_key").notNull(),
    result: jsonb("result").$type<WorkflowRun["result"]>(),
    coreVersion: integer("core_version").notNull(),
    spendUsd: doublePrecision("spend_usd").notNull().default(0),
    snapshot: jsonb("snapshot").$type<WorkflowRun["snapshot"]>().notNull(),
    correlationId: uuid("correlation_id").notNull(),
    causationEventId: uuid("causation_event_id"),
    causalDepth: integer("causal_depth").notNull().default(0),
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
    check(
      "workflow_run_issue_pinned",
      sql`(${t.issueId} is null) = (${t.issueVersion} is null)`,
    ),
    index("workflow_run_workspace_idx").on(t.organisationId, t.createdAt),
    index("workflow_run_capacity_idx").on(t.capacityKey, t.state),
    index("workflow_run_correlation_idx").on(t.correlationId),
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
    guarded: jsonb("guarded").$type<WorkflowCheckpoint["guarded"]>().notNull(),
    prompt: text("prompt").notNull(),
    decision: text("decision").$type<CheckpointDecision | null>(),
    decisionBody: text("decision_body"),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    invalidatedAt: timestamp("invalidated_at", { withTimezone: true }),
    /** The run ended before anyone decided. */
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.runId, t.organisationId],
      foreignColumns: [workflowRun.id, workflowRun.organisationId],
    }),
    index("workflow_checkpoint_run_idx").on(t.runId),
  ],
);

export const workflowNodeAttempt = pgTable(
  "workflow_node_attempt",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id").notNull(),
    runId: uuid("run_id").notNull(),
    nodeId: uuid("node_id").notNull(),
    activationId: text("activation_id").notNull(),
    attempt: integer("attempt").notNull(),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    state: text("state").$type<RunState>().notNull(),
    inputs: jsonb("inputs").$type<NodeAttempt["inputs"]>().notNull(),
    outputs: jsonb("outputs").$type<NodeAttempt["outputs"]>(),
    failureReason: text("failure_reason"),
    usage: jsonb("usage").$type<NodeAttempt["usage"]>(),
    simulated: boolean("simulated").notNull().default(false),
    transcriptRef: text("transcript_ref"),
    candidates: jsonb("candidates")
      .$type<NodeAttempt["candidates"]>()
      .notNull()
      .default([]),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      columns: [t.runId, t.organisationId],
      foreignColumns: [workflowRun.id, workflowRun.organisationId],
    }),
    unique("workflow_node_attempt_number").on(
      t.runId,
      t.nodeId,
      t.activationId,
      t.attempt,
    ),
    check("workflow_node_attempt_positive", sql`${t.attempt}>0`),
    check(
      "workflow_node_attempt_outputs_require_success",
      sql`${t.outputs} is null or ${t.state} = 'succeeded'`,
    ),
  ],
);

/** One row per effect, keyed by the deterministic idempotency key; retries dedupe here. */
export const effectReceipt = pgTable(
  "effect_receipt",
  {
    idempotencyKey: text("idempotency_key").primaryKey(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    runId: uuid("run_id").notNull(),
    kind: text("kind").notNull(),
    status: text("status")
      .$type<"requested" | "succeeded" | "failed" | "uncertain">()
      .notNull(),
    request: jsonb("request").$type<Record<string, unknown>>().notNull(),
    result: jsonb("result").$type<Record<string, unknown>>(),
    providerRef: text("provider_ref"),
    simulated: boolean("simulated").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "effect_receipt_status",
      sql`${t.status} in ('requested','succeeded','failed','uncertain')`,
    ),
    index("effect_receipt_run_idx").on(t.runId),
  ],
);

/** Streamed run timeline: agent events, simulated notifications, diagnostics. */
export const runLog = pgTable(
  "run_log",
  {
    runId: uuid("run_id").notNull(),
    attemptId: uuid("attempt_id"),
    seq: integer("seq").notNull(),
    kind: text("kind").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.runId, t.seq] })],
);

/**
 * A manual scripted-agent attempt waiting for a developer to submit its
 * result. Dev only; the activity completes asynchronously with `taskToken`.
 */
export const scriptedAgentTask = pgTable("scripted_agent_task", {
  idempotencyKey: text("idempotency_key").primaryKey(),
  organisationId: uuid("organisation_id")
    .notNull()
    .references(() => organisation.id),
  runId: uuid("run_id").notNull(),
  attemptId: uuid("attempt_id").notNull(),
  nodeId: uuid("node_id").notNull(),
  taskToken: text("task_token").notNull(),
  request: jsonb("request").$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

/** Which trigger deliveries were admitted or why not; unique per trigger and event. */
export const triggerDelivery = pgTable(
  "trigger_delivery",
  {
    triggerId: uuid("trigger_id").notNull(),
    eventId: uuid("event_id").notNull(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    outcome: text("outcome")
      .$type<
        | "admitted"
        | "filtered"
        | "rejected_loop"
        | "rejected_budget"
        | "waiting_capacity"
        | "failed"
      >()
      .notNull(),
    runId: uuid("run_id"),
    /** Why a delivery was not admitted, for failed and rejected outcomes. */
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.triggerId, t.eventId] })],
);

/** Write-set reservations that keep concurrent runs from racing on one resource. */
export const resourceReservation = pgTable(
  "resource_reservation",
  {
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    resourceKind: text("resource_kind")
      .$type<"repository" | "issue">()
      .notNull(),
    resourceId: uuid("resource_id").notNull(),
    runId: uuid("run_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.resourceKind, t.resourceId, t.runId] })],
);

/** Internal pull request over workspace git storage. */
export const codeChange = pgTable(
  "code_change",
  {
    id: uuid("id").primaryKey(),
    organisationId: uuid("organisation_id").notNull(),
    repositoryId: uuid("repository_id").notNull(),
    number: integer("number").notNull(),
    title: text("title").notNull(),
    state: text("state").$type<"open" | "merged" | "closed">().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("code_change_number").on(t.repositoryId, t.number),
    foreignKey({
      columns: [t.repositoryId, t.organisationId],
      foreignColumns: [repository.id, repository.organisationId],
    }),
    check("code_change_state", sql`${t.state} in ('open','merged','closed')`),
  ],
);
export const codeChangeVersion = pgTable(
  "code_change_version",
  {
    codeChangeId: uuid("code_change_id")
      .notNull()
      .references(() => codeChange.id),
    version: integer("version").notNull(),
    baseRevision: text("base_revision").notNull(),
    headRevision: text("head_revision").notNull(),
    createdByRun: uuid("created_by_run"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.codeChangeId, t.version] })],
);

/**
 * Liveness of execution workers. The server reports execution as available
 * only while a worker has checked in recently, with the adapters it runs.
 */
export const executionWorker = pgTable("execution_worker", {
  id: text("id").primaryKey(),
  agentRuntime: text("agent_runtime").notNull(),
  /** True when any adapter the worker runs is simulated. */
  simulated: boolean("simulated").notNull(),
  scriptedAgentMode: text("scripted_agent_mode"),
  temporalUiUrl: text("temporal_ui_url"),
  heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }).notNull(),
});
