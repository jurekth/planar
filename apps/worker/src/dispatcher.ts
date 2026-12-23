import { and, asc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import {
  WorkflowExecutionAlreadyStartedError,
  WorkflowNotFoundError,
  type Client,
} from "@temporalio/client";
import type { Db } from "@newfront/db";
import { outboxEvent } from "@newfront/db/schema/workspace";
import { scriptedAgentTask, workflowRun } from "@newfront/db/schema/execution";
import { CheckpointDecisionSchema, OutputSchema } from "@newfront/domain";
import { z } from "zod";
import { cancelRequested, checkpointDecided, interpretRun } from "./workflows";
import { validateAgentResult } from "./activities";
import { TRIGGER_EVENT_KINDS, isTriggerEvent, routeEvent } from "./triggers";
import type { TriggerSchedules } from "./schedules";

/** Commands for running workflows, delivered to Temporal. */
const COMMAND_KINDS = [
  "run.admitted",
  "run.cancel_requested",
  "checkpoint.decided",
  "scripted_agent.submitted",
];
/** Configuration changes that may add, change or remove a trigger schedule. */
const CONFIGURATION_KINDS = [
  "configuration.saved",
  "configuration.deleted",
  "configuration.defaults.reset",
];
const KINDS = [
  ...COMMAND_KINDS,
  ...TRIGGER_EVENT_KINDS,
  ...CONFIGURATION_KINDS,
];
const CLAIM_SECONDS = 30;

type OutboxRow = typeof outboxEvent.$inferSelect;

/**
 * Claims committed outbox rows and handles them in commit order, at least
 * once. The server never talks to Temporal: it commits the product change and
 * the outbox row together, and delivery happens here.
 *
 * - Commands start or signal `interpretRun`; Temporal workflow IDs (run IDs)
 *   and signal handlers deduplicate repeats.
 * - Trigger events are routed to matching triggers and admitted in one
 *   transaction with marking the row delivered.
 * - Configuration changes reconcile trigger schedules.
 */
export class Dispatcher {
  private stopped = false;
  constructor(
    private readonly db: Db,
    private readonly temporal: Client,
    private readonly taskQueue: string,
    private readonly schedules: TriggerSchedules,
  ) {}

  async run(intervalMs = 500) {
    while (!this.stopped) {
      try {
        const delivered = await this.tick();
        if (!delivered) await new Promise((r) => setTimeout(r, intervalMs));
      } catch (error) {
        console.error("Dispatch failed", error);
        await new Promise((r) => setTimeout(r, intervalMs * 4));
      }
    }
  }
  stop() {
    this.stopped = true;
  }

  private async tick() {
    const claimed = await this.db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(outboxEvent)
        .where(
          and(
            isNull(outboxEvent.deliveredAt),
            inArray(outboxEvent.kind, [...KINDS]),
            or(
              isNull(outboxEvent.claimedUntil),
              lt(outboxEvent.claimedUntil, sql`now()`),
            ),
          ),
        )
        .orderBy(asc(outboxEvent.createdAt))
        .limit(20)
        .for("update", { skipLocked: true });
      if (rows.length)
        await tx
          .update(outboxEvent)
          .set({
            claimedUntil: sql`now() + make_interval(secs => ${CLAIM_SECONDS})`,
          })
          .where(
            inArray(
              outboxEvent.id,
              rows.map((r) => r.id),
            ),
          );
      return rows;
    });
    for (const event of claimed) {
      if (isTriggerEvent(event.kind)) {
        await this.route(event);
        continue;
      }
      if (CONFIGURATION_KINDS.includes(event.kind)) await this.reconcile(event);
      else await this.deliver(event.kind, event.payload);
      await this.db
        .update(outboxEvent)
        .set({ deliveredAt: new Date() })
        .where(eq(outboxEvent.id, event.id));
    }
    return claimed.length;
  }

  /** Routes a trigger event; admission and the delivered mark commit together. */
  private async route(event: OutboxRow) {
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(outboxEvent)
        .where(
          and(eq(outboxEvent.id, event.id), isNull(outboxEvent.deliveredAt)),
        )
        .for("update");
      if (!row) return;
      await routeEvent(tx, row);
      await tx
        .update(outboxEvent)
        .set({ deliveredAt: new Date() })
        .where(eq(outboxEvent.id, row.id));
    });
  }

  private async reconcile(event: OutboxRow) {
    const id = event.payload["id"];
    if (typeof id === "string") await this.schedules.reconcile(id);
    else await this.schedules.reconcileAll();
  }

  private async deliver(kind: string, payload: Record<string, unknown>) {
    const runId = z.uuid().parse(payload["runId"]);
    switch (kind) {
      case "run.admitted":
        try {
          await this.temporal.workflow.start(interpretRun, {
            workflowId: runId,
            taskQueue: this.taskQueue,
            args: [runId],
          });
        } catch (error) {
          if (!(error instanceof WorkflowExecutionAlreadyStartedError))
            throw error;
        }
        return;
      case "run.cancel_requested":
        return this.signal(runId, async (handle) =>
          handle.signal(cancelRequested, {
            actorId: z.string().parse(payload["actorId"]),
          }),
        );
      case "checkpoint.decided":
        return this.signal(runId, async (handle) =>
          handle.signal(checkpointDecided, {
            checkpointId: z.uuid().parse(payload["checkpointId"]),
            resultRevision: z.string().parse(payload["resultRevision"]),
            decision: CheckpointDecisionSchema.parse(payload["decision"]),
            actorId: z.string().parse(payload["actorId"]),
            body: z.string().parse(payload["body"]),
          }),
        );
      case "scripted_agent.submitted":
        return this.completeScripted(payload);
    }
  }

  private async signal(
    runId: string,
    send: (
      handle: ReturnType<Client["workflow"]["getHandle"]>,
    ) => Promise<void>,
  ) {
    try {
      await send(this.temporal.workflow.getHandle(runId));
    } catch (error) {
      if (!(error instanceof WorkflowNotFoundError)) throw error;
      // The run never started (or its history is gone): it cannot be resumed.
      await this.db
        .update(workflowRun)
        .set({
          state: "failed",
          failureReason: "The run is no longer known to the orchestrator",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(workflowRun.id, runId),
            inArray(workflowRun.state, [
              "pending",
              "running",
              "waiting_on_human",
            ]),
          ),
        );
    }
  }

  /** Completes a parked manual scripted attempt through the same validation fixtures use. */
  private async completeScripted(payload: Record<string, unknown>) {
    const key = z.string().parse(payload["idempotencyKey"]);
    const [task] = await this.db
      .select()
      .from(scriptedAgentTask)
      .where(eq(scriptedAgentTask.idempotencyKey, key));
    if (!task) return;
    const outcome = await validateAgentResult(
      this.db,
      { organisationId: task.organisationId },
      {
        outputSchema: OutputSchema.array().parse(task.request["outputSchema"]),
      },
      payload["outcome"] === "success"
        ? {
            outcome: "success",
            outputs: z.record(z.string(), z.json()).parse(payload["outputs"]),
            usage: null,
          }
        : { outcome: "failure", reason: "agent_failed", usage: null },
      true,
    );
    try {
      await this.temporal.activity.complete(
        Buffer.from(task.taskToken, "base64"),
        outcome,
      );
    } catch (error) {
      // The attempt was canceled or timed out meanwhile; nothing is waiting.
      console.warn("Scripted attempt was no longer waiting", {
        key,
        error: String(error),
      });
    }
  }
}
