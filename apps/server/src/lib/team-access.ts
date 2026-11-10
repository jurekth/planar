import { and, eq } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { membership, teamMembership } from "@newfront/db/schema/workspace";
import {
  OrganisationIdSchema,
  type UserId,
  type TeamId,
} from "@newfront/domain";
import { ProductError } from "./authorization";

export async function teamAccess(
  db: Db | Transaction,
  actorId: UserId,
  teamId: TeamId,
  lock = false,
) {
  const query = db
    .select({
      role: membership.role,
      organisationId: teamMembership.organisationId,
    })
    .from(teamMembership)
    .innerJoin(
      membership,
      and(
        eq(membership.userId, teamMembership.userId),
        eq(membership.organisationId, teamMembership.organisationId),
      ),
    )
    .where(
      and(
        eq(teamMembership.userId, actorId),
        eq(teamMembership.teamId, teamId),
      ),
    );
  const [access] = await (lock ? query.for("share") : query);
  if (!access) throw new ProductError("FORBIDDEN");
  return {
    role: access.role,
    organisationId: OrganisationIdSchema.parse(access.organisationId),
  };
}
