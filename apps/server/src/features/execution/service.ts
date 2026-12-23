import { and, eq, desc, isNull } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { workflowVersion } from "@newfront/db/schema/automation";
import {
  workflowRun,
  workflowCheckpoint,
  workflowNodeAttempt,
  effectReceipt,
  runLog,
  scriptedAgentTask,
  executionWorker,
} from "@newfront/db/schema/execution";
import { repository } from "@newfront/db/schema/repository";
import { auditEvent } from "@newfront/db/schema/workspace";
import { runSchema } from "@newfront/api";
import {
  RepositoryIdSchema,
  WorkflowVersionSchema,
  NodeAttemptSchema,
  WorkflowCheckpointSchema,
  EffectReceiptSchema,
  RunLogEntrySchema,
  OutputSchema,
  workflowValuesProblems,
  type CheckpointDecision,
  type ExecutionCapability,
  type OrganisationId,
  type RunAdmission,
  type WorkflowValue,
  type WorkflowValues,
} from "@newfront/domain";
import {
  requireActor,
  ProductError,
  type Actor,
} from "../../lib/authorization";
import { workspaceAccess } from "../../lib/workspace-access";
import { writableWorkspace } from "../../lib/product-store";
import { recordEvent } from "../../lib/commands";
import { admitRun, settleRun } from "./run-lifecycle";
import type { RepositoryService } from "../repositories";

/** A worker that has not checked in for this long is considered unreachable. */
const WORKER_LIVENESS_MS = 30_000;
const active = ["pending", "running", "waiting_on_human"] as const;

/**
 * The ExecutionGateway: authorizes and validates execution commands, then
 * commits the product mutation together with an outbox row. The worker's
 * dispatcher delivers it to Temporal, so nothing is lost between commit and
 * start or signal.
 */
export class ExecutionService {
  constructor(
    private readonly db: Db,
    private readonly repositories: RepositoryService,
    private readonly config: {
      engine: "disabled" | "temporal";
      production: boolean;
    },
  ) {}

  /** Execution is available only when enabled and a worker checked in recently. */
  async capability(): Promise<ExecutionCapability> {
    if (this.config.engine === "disabled")
      return { kind: "unavailable", reason: "execution_disabled" };
    const [worker] = await this.db
      .select()
      .from(executionWorker)
      .orderBy(desc(executionWorker.heartbeatAt))
      .limit(1);
    if (
      !worker ||
      Date.now() - worker.heartbeatAt.getTime() > WORKER_LIVENESS_MS
    )
      return { kind: "unavailable", reason: "worker_unreachable" };
    return {
      kind: "available",
      agentRuntime:
        worker.agentRuntime === "scripted" && worker.scriptedAgentMode
          ? `scripted:${worker.scriptedAgentMode}`
          : worker.agentRuntime,
      simulated: worker.simulated,
    };
  }

  async overview(actor: Actor | null, organisationId: OrganisationId) {
    const identity = requireActor(actor);
    await workspaceAccess(this.db, identity.id, organisationId);
    const rows = await this.db
      .select({ id: repository.id })
      .from(repository)
      .where(eq(repository.organisationId, organisationId))
      .orderBy(repository.name, repository.id);
    return {
      identityId: identity.id,
      repositories: await Promise.all(
        rows.map((v) =>
          this.repositories.get(identity, RepositoryIdSchema.parse(v.id)),
        ),
      ),
      runs: (
        await this.db
          .select({ run: workflowRun, workflowId: workflowVersion.workflowId })
          .from(workflowRun)
          .innerJoin(
            workflowVersion,
            eq(workflowVersion.id, workflowRun.versionId),
          )
          .where(eq(workflowRun.organisationId, organisationId))
          .orderBy(desc(workflowRun.createdAt))
          .limit(300)
      ).map((v) => runSchema.parse({ ...v.run, workflowId: v.workflowId })),
      checkpoints: (
        await this.db
          .select()
          .from(workflowCheckpoint)
          .where(eq(workflowCheckpoint.organisationId, organisationId))
      ).map((v) => WorkflowCheckpointSchema.parse(v)),
      activity: await this.db
        .select()
        .from(auditEvent)
        .where(eq(auditEvent.organisationId, organisationId))
        .orderBy(desc(auditEvent.createdAt))
        .limit(100),
      execution: await this.capability(),
    };
  }

  async get(
    actor: Actor | null,
    input: { organisationId: OrganisationId; runId: string },
  ) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    const [row] = await this.db
      .select()
      .from(workflowRun)
      .where(
        and(
          eq(workflowRun.id, input.runId),
          eq(workflowRun.organisationId, input.organisationId),
        ),
      );
    if (!row) throw new ProductError("NOT_FOUND");
    const [version] = await this.db
      .select()
      .from(workflowVersion)
      .where(
        and(
          eq(workflowVersion.id, row.versionId),
          eq(workflowVersion.organisationId, input.organisationId),
        ),
      );
    if (!version) throw new ProductError("CONFLICT");
    const [worker] = await this.db
      .select()
      .from(executionWorker)
      .orderBy(desc(executionWorker.heartbeatAt))
      .limit(1);
    return {
      run: runSchema.parse({ ...row, workflowId: version.workflowId }),
      version: WorkflowVersionSchema.parse(version),
      attempts: (
        await this.db
          .select()
          .from(workflowNodeAttempt)
          .where(eq(workflowNodeAttempt.runId, row.id))
          .orderBy(workflowNodeAttempt.startedAt, workflowNodeAttempt.attempt)
      ).map((v) => NodeAttemptSchema.parse(v)),
      checkpoints: (
        await this.db
          .select()
          .from(workflowCheckpoint)
          .where(eq(workflowCheckpoint.runId, row.id))
          .orderBy(workflowCheckpoint.createdAt)
      ).map((v) => WorkflowCheckpointSchema.parse(v)),
      receipts: (
        await this.db
          .select()
          .from(effectReceipt)
          .where(eq(effectReceipt.runId, row.id))
          .orderBy(effectReceipt.createdAt)
      ).map((v) => EffectReceiptSchema.parse(v)),
      log: (
        await this.db
          .select()
          .from(runLog)
          .where(eq(runLog.runId, row.id))
          .orderBy(runLog.seq)
          .limit(500)
      ).map((v) => RunLogEntrySchema.parse(v)),
      // Pending manual scripted attempts are a development tool only.
      scriptedTasks: this.config.production
        ? []
        : (
            await this.db
              .select()
              .from(scriptedAgentTask)
              .where(
                and(
                  eq(scriptedAgentTask.runId, row.id),
                  isNull(scriptedAgentTask.completedAt),
                ),
              )
          ).map((v) => ({
            idempotencyKey: v.idempotencyKey,
            attemptId: v.attemptId,
            nodeId: v.nodeId,
            outputSchema: OutputSchema.array().parse(v.request["outputSchema"]),
            inputs: (v.request["inputs"] ?? {}) as WorkflowValues,
            createdAt: v.createdAt,
          })),
      execution: await this.capability(),
      temporalUrl:
        !this.config.production && worker?.temporalUiUrl
          ? `${worker.temporalUiUrl}/namespaces/default/workflows/${row.id}`
          : null,
    };
  }

  /** Manual start or run-now. Admission rules live in `admitRun`. */
  async start(
    actor: Actor | null,
    input: {
      organisationId: OrganisationId;
      id: string;
      issueId: string | null;
      expectedVersionId: string;
      parameters: Record<string, WorkflowValue>;
    },
  ): Promise<RunAdmission> {
    const actorId = requireActor(actor).id;
    return this.db.transaction(async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const capability = await this.capability();
      if (capability.kind === "unavailable") return capability;
      const admission = await admitRun(tx, {
        organisationId: input.organisationId,
        initiatorId: actorId,
        auditActorId: actorId,
        origin: { kind: "manual", actorId },
        configurationId: input.id,
        expectedVersionId: input.expectedVersionId,
        subject: input.issueId
          ? { kind: "issue", issueId: input.issueId }
          : null,
        parameters: input.parameters,
        cause: { correlationId: null, causationEventId: null, causalDepth: 0 },
      });
      // Manual starts begin a new chain, so loop protection never rejects them.
      if (admission.kind !== "admitted") throw new ProductError("CONFLICT");
      return { kind: "admitted" as const, runId: admission.runId };
    });
  }

  private async activeRun(
    tx: Transaction,
    organisationId: OrganisationId,
    runId: string,
  ) {
    const [run] = await tx
      .select()
      .from(workflowRun)
      .where(
        and(
          eq(workflowRun.id, runId),
          eq(workflowRun.organisationId, organisationId),
        ),
      )
      .for("update");
    if (!run) throw new ProductError("NOT_FOUND");
    if (!(active as readonly string[]).includes(run.state))
      throw new ProductError("CONFLICT");
    return run;
  }

  async cancel(
    actor: Actor | null,
    input: { organisationId: OrganisationId; runId: string },
  ) {
    const actorId = requireActor(actor).id;
    return this.db.transaction(async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const run = await this.activeRun(tx, input.organisationId, input.runId);
      if (run.state === "pending" && run.blockReason) {
        // A run waiting for capacity was never started, so nothing else can
        // be stopping it; it ends here.
        await tx
          .update(workflowRun)
          .set({ state: "canceled", blockReason: null, updatedAt: new Date() })
          .where(eq(workflowRun.id, run.id));
        await settleRun(tx, run, "canceled");
        return { kind: "accepted" as const };
      }
      const capability = await this.capability();
      if (capability.kind === "unavailable") return capability;
      await recordEvent(
        tx,
        actorId,
        input.organisationId,
        "run.cancel_requested",
        { runId: input.runId, actorId },
      );
      return { kind: "accepted" as const };
    });
  }

  /**
   * Records an authorized decision on the exact content the checkpoint shows.
   * A changed result revision means the content moved on; the decision is
   * refused rather than applied to something the reviewer did not see.
   */
  async decideCheckpoint(
    actor: Actor | null,
    input: {
      organisationId: OrganisationId;
      checkpointId: string;
      resultRevision: string;
      decision: CheckpointDecision;
      body: string;
    },
  ) {
    const actorId = requireActor(actor).id;
    return this.db.transaction(async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const [checkpoint] = await tx
        .select()
        .from(workflowCheckpoint)
        .where(
          and(
            eq(workflowCheckpoint.id, input.checkpointId),
            eq(workflowCheckpoint.organisationId, input.organisationId),
          ),
        )
        .for("update");
      if (!checkpoint) throw new ProductError("NOT_FOUND");
      if (
        checkpoint.requiredApproverIds.length &&
        !checkpoint.requiredApproverIds.includes(actorId)
      )
        throw new ProductError("FORBIDDEN");
      if (
        checkpoint.decision ||
        checkpoint.invalidatedAt ||
        checkpoint.closedAt ||
        checkpoint.resultRevision !== input.resultRevision
      )
        throw new ProductError("CONFLICT");
      const run = await this.activeRun(
        tx,
        input.organisationId,
        checkpoint.runId,
      );
      if (run.state !== "waiting_on_human" && run.state !== "running")
        throw new ProductError("CONFLICT");
      if (
        checkpoint.kind === "input"
          ? input.decision !== "input"
          : input.decision === "input"
      )
        throw new ProductError("CONFLICT");
      if (input.decision === "input" && !input.body.trim())
        throw new ProductError("CONFLICT");
      const capability = await this.capability();
      if (capability.kind === "unavailable") return capability;
      await tx
        .update(workflowCheckpoint)
        .set({
          decision: input.decision,
          decisionBody: input.body,
          decidedBy: actorId,
          decidedAt: new Date(),
        })
        .where(eq(workflowCheckpoint.id, checkpoint.id));
      await recordEvent(
        tx,
        actorId,
        input.organisationId,
        "checkpoint.decided",
        {
          runId: checkpoint.runId,
          checkpointId: checkpoint.id,
          resultRevision: checkpoint.resultRevision,
          decision: input.decision,
          body: input.body,
          actorId,
        },
      );
      return { kind: "accepted" as const };
    });
  }

  /** Development only: hands a developer's result for a manual scripted attempt to the worker. */
  async submitScriptedResult(
    actor: Actor | null,
    input: {
      organisationId: OrganisationId;
      idempotencyKey: string;
      outcome: "success" | "failure";
      outputs: WorkflowValues;
    },
  ) {
    const actorId = requireActor(actor).id;
    if (this.config.production) throw new ProductError("FORBIDDEN");
    return this.db.transaction(async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const [task] = await tx
        .select()
        .from(scriptedAgentTask)
        .where(
          and(
            eq(scriptedAgentTask.idempotencyKey, input.idempotencyKey),
            eq(scriptedAgentTask.organisationId, input.organisationId),
          ),
        )
        .for("update");
      if (!task) throw new ProductError("NOT_FOUND");
      if (task.completedAt) throw new ProductError("CONFLICT");
      const capability = await this.capability();
      if (capability.kind === "unavailable") return capability;
      if (input.outcome === "success") {
        const problems = workflowValuesProblems(
          OutputSchema.array().parse(task.request["outputSchema"]),
          input.outputs,
        );
        if (problems.length) return { kind: "invalid" as const, problems };
      }
      await tx
        .update(scriptedAgentTask)
        .set({ completedAt: new Date() })
        .where(eq(scriptedAgentTask.idempotencyKey, task.idempotencyKey));
      await recordEvent(
        tx,
        actorId,
        input.organisationId,
        "scripted_agent.submitted",
        {
          runId: task.runId,
          idempotencyKey: task.idempotencyKey,
          outcome: input.outcome,
          outputs: input.outputs,
        },
      );
      return { kind: "accepted" as const };
    });
  }
}
