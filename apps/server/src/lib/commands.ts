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
export async function recordEvent(
  tx: Transaction,
  actorId: UserId,
  organisationId: OrganisationId,
  kind: string,
  payload: JsonObject,
) {
  const event = { id: crypto.randomUUID(), organisationId, kind, payload };
  await tx.insert(auditEvent).values({ ...event, actorId });
  await tx.insert(outboxEvent).values(event);
}
