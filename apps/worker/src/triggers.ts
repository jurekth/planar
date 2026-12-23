import { and, eq } from "drizzle-orm";
import type { Transaction } from "@newfront/db";
import { outboxEvent } from "@newfront/db/schema/workspace";
import { issueVersion } from "@newfront/db/schema/issue";
import { triggerDelivery } from "@newfront/db/schema/execution";
import {
  OrganisationIdSchema,
  matchesIssue,
  type EventKind,
  type OrganisationId,
  type TriggerDefinition,
} from "@newfront/domain";
import {
  ProductError,
  admitRun,
  lockWorkspace,
  recordEvent,
  workspaceConfiguration,
  type AdmissionRequest,
} from "@newfront/server/product";

type OutboxRow = typeof outboxEvent.$inferSelect;
type Outcome = (typeof triggerDelivery.$inferInsert)["outcome"];

/**
 * Product events that can fire triggers, and the trigger event each one is.
 * Events with no producer yet (repository push, PRs, CI) never fire.
 */
const triggerEvents = {
  "issue.created": "issue_created",
  "issue.tag.added": "tag_added",
  "issue.tag.removed": "tag_removed",
  "issue.status.changed": "status_changed",
  "run.succeeded": "run_finished",
  "run.failed": "run_failed",
  "trigger.scheduled": "schedule",
} as const satisfies Record<string, EventKind>;
export const TRIGGER_EVENT_KINDS = Object.keys(triggerEvents);
export const isTriggerEvent = (
  kind: string,
): kind is keyof typeof triggerEvents => kind in triggerEvents;

/**
 * Matches one committed event against the workspace's active triggers and
 * admits a run for each match, inside the caller's transaction. Every
 * considered trigger gets a `trigger_delivery` row, unique per trigger and
 * event, so redelivery of the event never admits twice.
 *
 * The filter is evaluated against the event's issue at the version the
 * event produced; events without an issue (schedules) are not filtered.
 * Runs act for the trigger's owner and continue the event's causal chain.
 */
export async function routeEvent(tx: Transaction, event: OutboxRow) {
  if (!isTriggerEvent(event.kind)) return;
  const kind = triggerEvents[event.kind];
  const organisationId = OrganisationIdSchema.parse(event.organisationId);
  const payload = event.payload;
  await lockWorkspace(tx, organisationId);
  const triggers = (await workspaceConfiguration(tx, organisationId)).flatMap(
    (v) =>
      v.definition.kind === "trigger" &&
      v.definition.status === "active" &&
      v.definition.event === kind &&
      (kind !== "schedule" || payload["triggerId"] === v.id) &&
      (!v.definition.eventTagId || v.definition.eventTagId === payload["tagId"])
        ? [{ id: v.id, definition: v.definition }]
        : [],
  );
  if (!triggers.length) return;
  const issue = await eventIssue(tx, organisationId, payload);
  for (const trigger of triggers) {
    const [prior] = await tx
      .select({ outcome: triggerDelivery.outcome })
      .from(triggerDelivery)
      .where(
        and(
          eq(triggerDelivery.triggerId, trigger.id),
          eq(triggerDelivery.eventId, event.id),
        ),
      );
    if (prior) continue;
    const delivery = await deliver(tx, event, organisationId, trigger, issue);
    await tx.insert(triggerDelivery).values({
      triggerId: trigger.id,
      eventId: event.id,
      organisationId,
      ...delivery,
    });
    if (
      delivery.outcome !== "admitted" &&
      delivery.outcome !== "filtered" &&
      delivery.outcome !== "waiting_capacity"
    )
      await recordEvent(
        tx,
        `trigger:${trigger.id}`,
        organisationId,
        delivery.outcome === "rejected_loop"
          ? "trigger.loop_stopped"
          : delivery.outcome === "rejected_budget"
            ? "trigger.chain_limit_reached"
            : "trigger.failed",
        {
          triggerId: trigger.id,
          eventId: event.id,
          issueId: issue?.issueId ?? null,
          reason: delivery.reason,
        },
      );
  }
}

async function deliver(
  tx: Transaction,
  event: OutboxRow,
  organisationId: OrganisationId,
  trigger: { id: string; definition: TriggerDefinition },
  issue: Awaited<ReturnType<typeof eventIssue>>,
): Promise<{ outcome: Outcome; runId: string | null; reason: string | null }> {
  const d = trigger.definition;
  const result = (outcome: Outcome, reason: string | null = null) => ({
    outcome,
    runId: null,
    reason,
  });
  if (issue && !matchesIssue(d.filter, issue)) return result("filtered");
  if (d.target.kind === "event_issue" && !issue) return result("filtered");
  if (!d.ownerId) return result("failed", "The trigger has no owner");
  const request: AdmissionRequest = {
    organisationId,
    initiatorId: d.ownerId,
    auditActorId: `trigger:${trigger.id}`,
    origin: {
      kind: "trigger",
      triggerId: trigger.id,
      eventId: event.id,
      actorId: d.ownerId,
    },
    configurationId: trigger.id,
    expectedVersionId: null,
    subject:
      d.target.kind === "event_issue"
        ? { kind: "issue", issueId: issue!.issueId }
        : d.target.kind === "issue"
          ? { kind: "issue", issueId: d.target.issueId }
          : { kind: "create_issue", title: d.target.title },
    parameters: {},
    cause: {
      correlationId: event.correlationId,
      causationEventId: event.id,
      causalDepth: event.causalDepth + 1,
    },
  };
  try {
    // A savepoint, so a refused admission leaves no partial writes behind.
    const admission = await tx.transaction((savepoint) =>
      admitRun(savepoint, request),
    );
    return admission.kind === "admitted"
      ? {
          outcome: admission.queued ? "waiting_capacity" : "admitted",
          runId: admission.runId,
          reason: null,
        }
      : result(admission.outcome, admission.reason);
  } catch (error) {
    if (!(error instanceof ProductError)) throw error;
    return result("failed", refusal(error.code));
  }
}

/** Why admission refused a delivery, in terms the trigger's editor can act on. */
function refusal(code: ProductError["code"]) {
  switch (code) {
    case "FORBIDDEN":
      return "The trigger owner can no longer start runs on this issue";
    case "NOT_FOUND":
      return "The trigger no longer exists";
    default:
      return "The workflow cannot start: check its published version and parameters";
  }
}

/** The event's issue as it was at the version the event produced. */
async function eventIssue(
  tx: Transaction,
  organisationId: OrganisationId,
  payload: Record<string, unknown>,
) {
  const issueId = payload["issueId"],
    version = payload["issueVersion"];
  if (typeof issueId !== "string" || typeof version !== "number") return null;
  const [row] = await tx
    .select()
    .from(issueVersion)
    .where(
      and(
        eq(issueVersion.issueId, issueId),
        eq(issueVersion.version, version),
        eq(issueVersion.organisationId, organisationId),
      ),
    );
  return row
    ? {
        issueId,
        tagIds: row.tagIds,
        status: row.status,
        assigneeId: row.assigneeId,
      }
    : null;
}
