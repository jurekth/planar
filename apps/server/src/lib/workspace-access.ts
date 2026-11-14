import { and, eq } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { membership } from "@newfront/db/schema/workspace";
import {
  OrganisationIdSchema,
  type UserId,
  type OrganisationId,
} from "@newfront/domain";
import { ProductError } from "./authorization";
export async function workspaceAccess(
  db: Db | Transaction,
  actorId: UserId,
  organisationId: OrganisationId,
  lock = false,
) {
  const query = db
    .select()
    .from(membership)
    .where(
      and(
        eq(membership.userId, actorId),
        eq(membership.organisationId, organisationId),
      ),
    );
  const [access] = await (lock ? query.for("share") : query);
  if (!access) throw new ProductError("FORBIDDEN");
  return {
    role: access.role,
    organisationId: OrganisationIdSchema.parse(access.organisationId),
  };
}
