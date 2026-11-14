import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { repository } from "@newfront/db/schema/repository";
import {
  type OrganisationId,
  type UserId,
  type IssueScope,
} from "@newfront/domain";
import { workspaceAccess } from "./workspace-access";
import { ProductError } from "./authorization";
export type Reader = Db | Transaction;
export function command<T>(
  db: Db,
  actorId: UserId,
  key: string,
  run: (tx: Transaction) => Promise<T>,
) {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`${actorId}:${key}`},0))`,
    );
    return run(tx);
  });
}
export async function lockWorkspace(
  tx: Transaction,
  organisationId: OrganisationId,
) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`workspace:${organisationId}`},0))`,
  );
}
export async function writableWorkspace(
  tx: Transaction,
  actorId: UserId,
  organisationId: OrganisationId,
) {
  await lockWorkspace(tx, organisationId);
  const access = await workspaceAccess(tx, actorId, organisationId, true);
  if (access.role === "viewer") throw new ProductError("FORBIDDEN");
  return access;
}
export async function selectedSources(
  db: Reader,
  organisationId: OrganisationId,
  scope: IssueScope,
) {
  const rows = await db
    .select()
    .from(repository)
    .where(
      and(
        eq(repository.organisationId, organisationId),
        ...(scope.kind === "repositories"
          ? [inArray(repository.id, scope.repositoryIds)]
          : []),
      ),
    )
    .orderBy(repository.id);
  if (
    scope.kind === "repositories" &&
    rows.length !== scope.repositoryIds.length
  )
    throw new ProductError("FORBIDDEN");
  return rows;
}
