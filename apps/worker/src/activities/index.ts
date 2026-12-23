import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { Context } from "@temporalio/activity";
import { ApplicationFailure } from "@temporalio/common";
import type { Db } from "@newfront/db";
import { workflowVersion } from "@newfront/db/schema/automation";
import {
  workflowRun,
  workflowNodeAttempt,
  workflowCheckpoint,
  scriptedAgentTask,
} from "@newfront/db/schema/execution";
import {
  OrganisationIdSchema,
  RunSnapshotSchema,
  WorkflowVersionSchema,
  workflowReferences,
  workflowValuesProblems,
  type RunSnapshot,
  type RunState,
  type WorkflowGraph,
  type WorkflowValues,
} from "@newfront/domain";
import type {
  ActionRequest,
  ActivityOutcome,
  AgentRequest,
} from "@newfront/runtime";
import type { ActivityContext, AgentResult, AgentRuntime } from "../ports";
import type { Actions } from "../actions";
import type { RunProjection } from "../projection-model";
import { settleRun } from "@newfront/server/product";
import { snapshotReferences } from "../references";
import { recordScheduledOccurrence } from "../schedules";
import { appendLog } from "../log";

export type ActivityEnvelope = {
  runId: string;
  idempotencyKey: string;
  attemptId: string;
};

/**
 * Builds the activities Temporal invokes. Each one re-derives the run's
 * workspace and initiator from Postgres rather than trusting its input.
 */
export function createActivities(deps: {
  db: Db;
  agents: AgentRuntime;
  actions: Actions;
}) {
  const { db } = deps;
  async function context(envelope: ActivityEnvelope): Promise<ActivityContext> {
    const [run] = await db
      .select({
        organisationId: workflowRun.organisationId,
        origin: workflowRun.origin,
        correlationId: workflowRun.correlationId,
        causalDepth: workflowRun.causalDepth,
      })
      .from(workflowRun)
      .where(eq(workflowRun.id, envelope.runId));
    if (!run)
      throw ApplicationFailure.nonRetryable(
        "The run no longer exists",
        "missing_run",
      );
    return {
      organisationId: run.organisationId,
      runId: envelope.runId,
      attemptId: envelope.attemptId,
      idempotencyKey: envelope.idempotencyKey,
      initiatorId: run.origin.actorId,
      cause: {
        correlationId: run.correlationId,
        causationId: envelope.runId,
        causalDepth: run.causalDepth,
      },
    };
  }

  return {
    /** The pinned version and admission snapshot; never "latest". */
    async loadRun(
      runId: string,
    ): Promise<{ graph: WorkflowGraph; snapshot: RunSnapshot }> {
      const [row] = await db
        .select({ run: workflowRun, version: workflowVersion })
        .from(workflowRun)
        .innerJoin(
          workflowVersion,
          eq(workflowVersion.id, workflowRun.versionId),
        )
        .where(eq(workflowRun.id, runId));
      if (!row)
        throw ApplicationFailure.nonRetryable(
          "The run no longer exists",
          "missing_run",
        );
      return {
        graph: WorkflowVersionSchema.parse(row.version).definition.graph,
        snapshot: RunSnapshotSchema.parse(row.run.snapshot),
      };
    },

    async runAgent(
      envelope: ActivityEnvelope,
      request: AgentRequest,
    ): Promise<ActivityOutcome> {
      const ctx = await context(envelope);
      const activity = Context.current();
      await appendLog(db, {
        runId: ctx.runId,
        attemptId: ctx.attemptId,
        kind: "agent.started",
        payload: {
          nodeId: request.nodeId,
          agent: request.agent.name,
          runtime: deps.agents.kind,
          simulated: deps.agents.simulated,
        },
      });
      const result = await deps.agents.run(ctx, request, {
        heartbeat: (detail) => activity.heartbeat(detail),
        signal: activity.cancellationSignal,
      });
      const outcome = await validateAgentResult(
        db,
        ctx,
        request,
        result,
        deps.agents.simulated,
      );
      await appendLog(db, {
        runId: ctx.runId,
        attemptId: ctx.attemptId,
        kind: "agent.finished",
        payload: {
          nodeId: request.nodeId,
          outcome: outcome.outcome,
          reason: outcome.reason,
          simulated: outcome.simulated,
        },
      });
      return outcome;
    },

    async runAction(
      envelope: ActivityEnvelope,
      request: ActionRequest,
    ): Promise<ActivityOutcome> {
      const ctx = await context(envelope);
      const outcome = await deps.actions.run(ctx, request);
      await appendLog(db, {
        runId: ctx.runId,
        attemptId: ctx.attemptId,
        kind: "action",
        payload: {
          nodeId: request.nodeId,
          action: request.action.kind,
          outcome: outcome.outcome,
          reason: outcome.reason,
          simulated: outcome.simulated,
        },
      });
      return outcome;
    },

    /** Records one schedule occurrence as a `trigger.scheduled` event. */
    async recordScheduledOccurrence(triggerId: string, scheduledAt: string) {
      await recordScheduledOccurrence(db, triggerId, scheduledAt);
    },

    /**
     * Writes the run projection Postgres serves to the product. Idempotent:
     * attempts upsert by idempotency key and checkpoints by ID; timestamps are
     * stamped here because the interpreter core has no clock.
     */
    async projectRun(projection: RunProjection): Promise<void> {
      await db.transaction(async (tx) => {
        const [run] = await tx
          .select()
          .from(workflowRun)
          .where(eq(workflowRun.id, projection.runId))
          .for("update");
        if (!run) return;
        const organisationId = run.organisationId;
        const terminal = ["succeeded", "failed", "canceled", "skipped"];
        await tx
          .update(workflowRun)
          .set({
            state: projection.state,
            currentNodeId: projection.currentNodeId,
            failureReason: projection.failureReason,
            result: projection.result,
            spendUsd: projection.spendUsd,
            updatedAt: new Date(),
          })
          .where(eq(workflowRun.id, projection.runId));
        // The first projection of a final state releases the run's capacity
        // and emits its outcome event; replays of it change nothing.
        if (isFinal(projection.state) && !terminal.includes(run.state))
          await settleRun(tx, run, projection.state);
        for (const a of projection.attempts) {
          const done = terminal.includes(a.state);
          await tx
            .insert(workflowNodeAttempt)
            .values({
              ...a,
              organisationId,
              runId: projection.runId,
              startedAt: new Date(),
              finishedAt: done ? new Date() : null,
            })
            .onConflictDoUpdate({
              target: workflowNodeAttempt.idempotencyKey,
              set: {
                state: a.state,
                outputs: a.outputs,
                failureReason: a.failureReason,
                usage: a.usage,
                simulated: a.simulated,
                candidates: a.candidates,
                finishedAt: done
                  ? sql`coalesce(${workflowNodeAttempt.finishedAt}, now())`
                  : null,
              },
            });
        }
        const settled = projection.attempts
          .filter((a) => terminal.includes(a.state))
          .map((a) => a.idempotencyKey);
        if (settled.length)
          await tx
            .update(scriptedAgentTask)
            .set({ completedAt: new Date() })
            .where(
              and(
                inArray(scriptedAgentTask.idempotencyKey, settled),
                isNull(scriptedAgentTask.completedAt),
              ),
            );
        for (const c of projection.checkpoints)
          await tx
            .insert(workflowCheckpoint)
            .values({
              id: c.id,
              organisationId,
              runId: projection.runId,
              nodeId: c.nodeId,
              kind: c.kind,
              requiredApproverIds: c.requiredApproverIds,
              resultRevision: c.resultRevision,
              guarded: c.guarded,
              prompt: c.prompt,
              decision: c.decision,
              decisionBody: c.decisionBody,
              decidedBy: c.decidedBy,
              decidedAt: c.decision ? new Date() : null,
              invalidatedAt: c.invalidated ? new Date() : null,
              closedAt: c.closed ? new Date() : null,
            })
            .onConflictDoUpdate({
              target: workflowCheckpoint.id,
              set: {
                decision: sql`coalesce(excluded.decision, ${workflowCheckpoint.decision})`,
                decisionBody: sql`coalesce(excluded.decision_body, ${workflowCheckpoint.decisionBody})`,
                decidedBy: sql`coalesce(excluded.decided_by, ${workflowCheckpoint.decidedBy})`,
                decidedAt: sql`coalesce(${workflowCheckpoint.decidedAt}, excluded.decided_at)`,
                invalidatedAt: sql`coalesce(${workflowCheckpoint.invalidatedAt}, excluded.invalidated_at)`,
                closedAt: sql`coalesce(${workflowCheckpoint.closedAt}, excluded.closed_at)`,
              },
            });
      });
    },
  };
}
export type Activities = ReturnType<typeof createActivities>;
const isFinal = (
  state: RunState,
): state is "succeeded" | "failed" | "canceled" | "skipped" =>
  ["succeeded", "failed", "canceled", "skipped"].includes(state);

/**
 * The single gate for agent results, shared by every runtime and by manual
 * scripted submissions: outputs must match the step schema, and every
 * reference must resolve inside the run's workspace at its exact version.
 */
export async function validateAgentResult(
  db: Db,
  ctx: Pick<ActivityContext, "organisationId">,
  request: Pick<AgentRequest, "outputSchema">,
  result: AgentResult,
  simulated: boolean,
): Promise<ActivityOutcome> {
  const base = {
    usage: result.usage,
    outputs: {},
    reason: null,
    prompt: null,
    references: [],
    simulated,
  };
  if (result.outcome === "failure")
    return { ...base, outcome: "failure", reason: result.reason };
  if (result.outcome === "input_requested")
    return { ...base, outcome: "input_requested", prompt: result.prompt };
  const problems = workflowValuesProblems(request.outputSchema, result.outputs);
  if (problems.length)
    return {
      ...base,
      outcome: "failure",
      reason: `invalid_output: ${problems.join("; ")}`,
    };
  const outputs = result.outputs as WorkflowValues;
  const refs = request.outputSchema.flatMap((field) =>
    workflowReferences(field.type, outputs[field.name]!),
  );
  const { snapshots, missing } = await snapshotReferences(
    db,
    OrganisationIdSchema.parse(ctx.organisationId),
    refs,
  );
  if (missing.length)
    return {
      ...base,
      outcome: "failure",
      reason: `invalid_output: ${missing.length} reference(s) do not resolve in this workspace`,
    };
  return { ...base, outcome: "success", outputs, references: snapshots };
}
