import { and, eq, sql } from "drizzle-orm";
import type { Transaction, Db } from "@newfront/db";
import { user } from "@newfront/db/schema/auth";
import { commandReceipt } from "@newfront/db/schema/commands";
import { auditEvent, outboxEvent } from "@newfront/db/schema/workspace";
import type { OrganisationId, UserId } from "@newfront/domain";
import { ProductError } from "./authorization";

type JsonObject = Record<string, unknown>;
export async function withActorLock<T>(
  db: Db,
  actorId: UserId,
  run: (tx: Transaction) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    const [actor] = await tx
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, actorId))
      .for("update");
    if (!actor) throw new ProductError("UNAUTHORIZED");
    return run(tx);
  });
}
export async function replayCommand(
  tx: Transaction,
  actorId: UserId,
  operation: string,
  key: string,
  request: JsonObject,
): Promise<JsonObject | undefined> {
  const [receipt] = await tx
    .select({
      result: commandReceipt.result,
      matches: sql<boolean>`${commandReceipt.request} = ${JSON.stringify(request)}::jsonb`,
    })
    .from(commandReceipt)
    .where(
      and(
        eq(commandReceipt.userId, actorId),
        eq(commandReceipt.operation, operation),
        eq(commandReceipt.key, key),
      ),
    );
  if (!receipt) return undefined;
  if (!receipt.matches) throw new ProductError("CONFLICT");
  return receipt.result;
}
export async function recordCommand(
  tx: Transaction,
  actorId: UserId,
  operation: string,
  key: string,
  request: JsonObject,
  result: JsonObject,
) {
  await tx
    .insert(commandReceipt)
    .values({ userId: actorId, operation, key, request, result });
}
/**
 * Where an event sits in a causal chain. Events committed by a run's Actions
 * carry the run's chain, so triggers they fire can be bounded by depth and by
 * the chain's run budget. Events people cause start no chain.
 */
export type EventCause = {
  correlationId: string;
  /** The run whose effect produced the event. */
  causationId: string;
  causalDepth: number;
};
/**
 * Records an audit event and its outbox row in the caller's transaction.
 * `actorId` is a member, `workflow:{runId}` for workflow Actions, or
 * `trigger:{triggerId}` for trigger deliveries and schedules.
 */
export async function recordEvent(
  tx: Transaction,
  actorId: string,
  organisationId: OrganisationId,
  kind: string,
  payload: JsonObject,
  options: { cause?: EventCause | null; id?: string } = {},
) {
  const event = {
    id: options.id ?? crypto.randomUUID(),
    organisationId,
    kind,
    payload,
  };
  await tx.insert(auditEvent).values({ ...event, actorId });
  await tx.insert(outboxEvent).values({
    ...event,
    correlationId: options.cause?.correlationId ?? null,
    causationId: options.cause?.causationId ?? null,
    causalDepth: options.cause?.causalDepth ?? 0,
  });
}
