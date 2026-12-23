import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import {
  ScheduleNotFoundError,
  ScheduleOverlapPolicy,
  type Client,
  type ScheduleOptions,
} from "@temporalio/client";
import type { Db } from "@newfront/db";
import { configuration } from "@newfront/db/schema/automation";
import { auditEvent } from "@newfront/db/schema/workspace";
import {
  OrganisationIdSchema,
  TriggerDefinitionSchema,
} from "@newfront/domain";
import { recordEvent } from "@newfront/server/product";
import { scheduledTrigger } from "./workflows";

const PREFIX = "trigger-";
/** Occurrences missed while the worker was down longer than this are skipped. */
const CATCHUP_WINDOW = "5 minutes";

/**
 * Keeps one Temporal Schedule per active schedule trigger. Each occurrence
 * starts `scheduledTrigger`, which records a `trigger.scheduled` event; the
 * event then goes through ordinary trigger routing and admission. Postgres
 * configuration is the source of truth: reconciling a trigger creates,
 * updates or deletes its schedule to match.
 */
export class TriggerSchedules {
  constructor(
    private readonly db: Db,
    private readonly temporal: Client,
    private readonly taskQueue: string,
  ) {}

  /** Brings one trigger's schedule in line with its saved configuration. */
  async reconcile(triggerId: string) {
    const [row] = await this.db
      .select({ definition: configuration.definition })
      .from(configuration)
      .where(eq(configuration.id, triggerId));
    const definition =
      row?.definition.kind === "trigger"
        ? TriggerDefinitionSchema.parse(row.definition)
        : null;
    const handle = this.temporal.schedule.getHandle(PREFIX + triggerId);
    if (
      !definition ||
      definition.status !== "active" ||
      definition.event !== "schedule" ||
      !definition.schedule
    ) {
      await handle.delete().catch(ignoreMissing);
      return;
    }
    const options = {
      spec: {
        cronExpressions: [cron(definition.schedule.expression)],
        timezone: definition.schedule.timezone,
      },
      action: {
        type: "startWorkflow" as const,
        workflowType: scheduledTrigger,
        workflowId: PREFIX + triggerId,
        taskQueue: this.taskQueue,
        args: [triggerId] as [string],
      },
      policies: {
        overlap: ScheduleOverlapPolicy.ALLOW_ALL,
        catchupWindow: CATCHUP_WINDOW,
      },
    } satisfies Omit<ScheduleOptions, "scheduleId">;
    try {
      await handle.update((previous) => ({ ...previous, ...options }));
    } catch (error) {
      ignoreMissing(error);
      await this.temporal.schedule.create({
        scheduleId: PREFIX + triggerId,
        ...options,
      });
    }
  }

  /** Reconciles every trigger and removes schedules whose trigger is gone. */
  async reconcileAll() {
    const ids = new Set(
      (
        await this.db
          .select({ id: configuration.id })
          .from(configuration)
          .where(sql`${configuration.definition}->>'kind' = 'trigger'`)
      ).map((v) => v.id),
    );
    for await (const schedule of this.temporal.schedule.list())
      if (schedule.scheduleId.startsWith(PREFIX))
        ids.add(schedule.scheduleId.slice(PREFIX.length));
    for (const id of ids) await this.reconcile(id);
  }
}

/**
 * Records one schedule occurrence as a `trigger.scheduled` event. The event
 * ID is derived from the trigger and scheduled time, so a repeated
 * occurrence (activity retry, duplicate start) records nothing new.
 */
export async function recordScheduledOccurrence(
  db: Db,
  triggerId: string,
  scheduledAt: string,
) {
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(configuration)
      .where(eq(configuration.id, triggerId));
    const definition = row?.definition;
    // A schedule outliving its trigger's activation fires nothing; the next
    // reconciliation removes it.
    if (
      !row ||
      definition?.kind !== "trigger" ||
      definition.status !== "active" ||
      definition.event !== "schedule"
    )
      return;
    const id = occurrenceId(triggerId, scheduledAt);
    const [existing] = await tx
      .select({ id: auditEvent.id })
      .from(auditEvent)
      .where(eq(auditEvent.id, id));
    if (existing) return;
    await recordEvent(
      tx,
      `trigger:${triggerId}`,
      OrganisationIdSchema.parse(row.organisationId),
      "trigger.scheduled",
      { triggerId, scheduledAt },
      { id },
    );
  });
}

/** A name-based UUID (version 8) for one occurrence of one trigger. */
function occurrenceId(triggerId: string, scheduledAt: string) {
  const hex = createHash("sha256")
    .update(`${triggerId}@${scheduledAt}`)
    .digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `8${hex.slice(13, 16)}`,
    ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16) + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join("-");
}

/**
 * The persisted cron language numbers Sunday 0 or 7. Temporal accepts 7 but
 * drops it from ranges (`1-7` becomes Monday to Saturday), so the day-of-week
 * field is expanded to explicit days with Sunday as 0. Other fields pass
 * through; `validSchedule` already bounds them.
 */
function cron(expression: string) {
  const fields = expression.trim().split(/\s+/);
  const dow = fields[4]!;
  if (dow === "*") return fields.join(" ");
  const days = new Set<number>();
  for (const part of dow.split(",")) {
    const [range = "*", step] = part.split("/");
    const [from, to] = range.split("-");
    const first = range === "*" ? 0 : Number(from);
    // `n/s` runs from n to the end of the week, as in standard cron.
    const last = range === "*" || (step && !to) ? 7 : Number(to ?? from);
    for (let day = first; day <= last; day += Number(step ?? 1))
      days.add(day % 7);
  }
  fields[4] = [...days].sort((a, b) => a - b).join(",");
  return fields.join(" ");
}

function ignoreMissing(error: unknown) {
  if (!(error instanceof ScheduleNotFoundError)) throw error;
}
