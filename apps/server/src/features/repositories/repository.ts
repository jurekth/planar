import { and, eq, desc } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { repository } from "@newfront/db/schema/repository";
import { membership, teamMembership } from "@newfront/db/schema/workspace";
import {
  DEFAULT_BRANCH,
  RepositoryIdSchema,
  OrganisationIdSchema,
  TeamIdSchema,
  type UserId,
  type TeamId,
  type OrganisationId,
  type RepositoryId,
  type CreateRepository,
  type StorageNodeId,
} from "@newfront/domain";
import type { Repository } from "@newfront/api";
import {
  withActorLock,
  replayCommand,
  recordCommand,
  recordEvent,
} from "../../lib/commands";
import { ProductError } from "../../lib/authorization";

type Reader = Db | Transaction;
function present(row: typeof repository.$inferSelect): Repository {
  return {
    id: RepositoryIdSchema.parse(row.id),
    organisationId: OrganisationIdSchema.parse(row.organisationId),
    teamId: TeamIdSchema.parse(row.teamId),
    name: row.name,
    description: row.description,
    status: row.status,
    defaultBranch: DEFAULT_BRANCH,
    createdAt: row.createdAt,
  };
}
async function findRepository(db: Reader, repoId: RepositoryId) {
  const [row] = await db
    .select()
    .from(repository)
    .where(eq(repository.id, repoId));
  if (!row) throw new ProductError("FORBIDDEN");
  return { value: present(row), storageNodeId: row.storageNodeId };
}
function queries(db: Reader, actorId: UserId, lock = false) {
  return {
    async access(teamId: TeamId) {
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
    },
    find: (repoId: RepositoryId) => findRepository(db, repoId),
  };
}
function writes(tx: Transaction, actorId: UserId) {
  return {
    ...queries(tx, actorId, true),
    replay(input: CreateRepository) {
      const { idempotencyKey, ...request } = input;
      return replayCommand(
        tx,
        actorId,
        "repository.create",
        idempotencyKey,
        request,
      );
    },
    async create(
      input: CreateRepository,
      organisationId: OrganisationId,
      nodeId: StorageNodeId,
    ) {
      const id = RepositoryIdSchema.parse(crypto.randomUUID());
      const [row] = await tx
        .insert(repository)
        .values({
          id,
          organisationId,
          teamId: input.teamId,
          name: input.name,
          description: input.description,
          status: "provisioning",
          storageNodeId: nodeId,
        })
        .onConflictDoNothing({
          target: [repository.organisationId, repository.name],
        })
        .returning();
      if (!row) throw new ProductError("CONFLICT");
      const { idempotencyKey, ...request } = input;
      await recordCommand(
        tx,
        actorId,
        "repository.create",
        idempotencyKey,
        request,
        { repoId: id },
      );
      await recordEvent(tx, actorId, organisationId, "repository.requested", {
        repoId: id,
        teamId: input.teamId,
        storageNodeId: nodeId,
      });
      return { value: present(row), storageNodeId: nodeId };
    },
    async ready(repo: Repository) {
      const [changed] = await tx
        .update(repository)
        .set({ status: "ready" })
        .where(
          and(
            eq(repository.id, repo.id),
            eq(repository.status, "provisioning"),
          ),
        )
        .returning();
      if (changed)
        await recordEvent(
          tx,
          actorId,
          repo.organisationId,
          "repository.ready",
          { repoId: repo.id },
        );
    },
  };
}
export type RepositoryTransaction = ReturnType<typeof writes>;
export class RepositoryRepository {
  constructor(private readonly db: Db) {}
  access(actorId: UserId, teamId: TeamId) {
    return queries(this.db, actorId).access(teamId);
  }
  find(repoId: RepositoryId) {
    return findRepository(this.db, repoId);
  }
  async list(actorId: UserId, organisationId: OrganisationId, teamId?: TeamId) {
    const [org] = await this.db
      .select({ id: membership.organisationId })
      .from(membership)
      .where(
        and(
          eq(membership.userId, actorId),
          eq(membership.organisationId, organisationId),
        ),
      );
    if (!org) throw new ProductError("FORBIDDEN");
    const rows = await this.db
      .select({ repository })
      .from(repository)
      .innerJoin(
        teamMembership,
        and(
          eq(teamMembership.teamId, repository.teamId),
          eq(teamMembership.organisationId, repository.organisationId),
        ),
      )
      .where(
        and(
          eq(teamMembership.userId, actorId),
          eq(repository.organisationId, organisationId),
          ...(teamId ? [eq(repository.teamId, teamId)] : []),
        ),
      )
      .orderBy(desc(repository.createdAt), repository.id);
    return rows.map((row) => present(row.repository));
  }
  command<T>(
    actorId: UserId,
    run: (store: RepositoryTransaction) => Promise<T>,
  ) {
    return withActorLock(this.db, actorId, (tx) => run(writes(tx, actorId)));
  }
}
