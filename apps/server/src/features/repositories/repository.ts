import { teamAccess } from "../../lib/team-access";
import { and, eq, desc } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import {
  repository,
  repositoryInitialization,
} from "@newfront/db/schema/repository";
import { membership, teamMembership } from "@newfront/db/schema/workspace";
import {
  DEFAULT_BRANCH,
  BUN_TYPESCRIPT_TEMPLATE_ID,
  GitOperationIdSchema,
  RepositoryInitializationSchema,
  StorageNodeIdSchema,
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
import type { InitializeRepositoryOutput } from "@newfront/git";
import {
  withActorLock,
  replayCommand,
  recordCommand,
  recordEvent,
} from "../../lib/commands";
import { ProductError } from "../../lib/authorization";

type Reader = Db | Transaction;
function present(
  row: typeof repository.$inferSelect,
  initialization: typeof repositoryInitialization.$inferSelect | null = null,
): Repository {
  return {
    id: RepositoryIdSchema.parse(row.id),
    organisationId: OrganisationIdSchema.parse(row.organisationId),
    teamId: TeamIdSchema.parse(row.teamId),
    name: row.name,
    description: row.description,
    status: row.status,
    defaultBranch: DEFAULT_BRANCH,
    createdAt: row.createdAt,
    initialization: initialization
      ? RepositoryInitializationSchema.parse(initialization)
      : { status: "empty" },
  };
}
async function findRepository(db: Reader, repoId: RepositoryId) {
  const query = db
    .select({ repository, initialization: repositoryInitialization })
    .from(repository)
    .leftJoin(
      repositoryInitialization,
      eq(repositoryInitialization.repoId, repository.id),
    )
    .where(eq(repository.id, repoId));
  const [row] = await query;
  if (!row) throw new ProductError("FORBIDDEN");
  return {
    value: present(row.repository, row.initialization),
    storageNodeId: StorageNodeIdSchema.parse(row.repository.storageNodeId),
  };
}
function queries(db: Reader, actorId: UserId, lock = false) {
  return {
    access: (teamId: TeamId) => teamAccess(db, actorId, teamId, lock),
    find: (repoId: RepositoryId) => findRepository(db, repoId),
  };
}
function writes(tx: Transaction, actorId: UserId) {
  return {
    ...queries(tx, actorId, true),
    async requestInitialization(repo: Repository) {
      await tx.insert(repositoryInitialization).values({
        repoId: repo.id,
        operationId: GitOperationIdSchema.parse(crypto.randomUUID()),
      });
      const current = await findRepository(tx, repo.id);
      await recordEvent(
        tx,
        actorId,
        repo.organisationId,
        "repository.initialization.requested",
        {
          repoId: repo.id,
          ...current.value.initialization,
          template: BUN_TYPESCRIPT_TEMPLATE_ID,
        },
      );
      return current;
    },
    async authorizeInitialization(repo: Repository) {
      await recordEvent(
        tx,
        actorId,
        repo.organisationId,
        "repository.initialization.authorised",
        { repoId: repo.id, ...repo.initialization },
      );
    },
    async finishInitialization(
      repo: Repository,
      result: InitializeRepositoryOutput,
    ) {
      const [changed] = await tx
        .update(repositoryInitialization)
        .set({
          status: result.outcome.status,
          commitId:
            result.outcome.status === "applied"
              ? result.outcome.commitId
              : null,
          actualHead:
            result.outcome.status === "conflict"
              ? result.outcome.actualHead
              : null,
        })
        .where(
          and(
            eq(repositoryInitialization.repoId, repo.id),
            eq(repositoryInitialization.operationId, result.operationId),
            eq(repositoryInitialization.status, "pending"),
          ),
        )
        .returning();
      if (changed)
        await recordEvent(
          tx,
          actorId,
          repo.organisationId,
          result.outcome.status === "applied"
            ? "repository.initialized"
            : "repository.initialization.conflicted",
          {
            repoId: repo.id,
            operationId: result.operationId,
            template: result.template,
            ...result.outcome,
          },
        );
      const current = await findRepository(tx, repo.id);
      const state = current.value.initialization;
      if (
        state.status === "empty" ||
        state.status === "pending" ||
        state.operationId !== result.operationId ||
        (state.status === "applied"
          ? result.outcome.status !== "applied" ||
            state.commitId !== result.outcome.commitId
          : result.outcome.status !== "conflict" ||
            state.actualHead !== result.outcome.actualHead)
      )
        throw new Error(
          "Initialisation receipt contradicts the recorded outcome",
        );
      return current;
    },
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
      .select({ repository, initialization: repositoryInitialization })
      .from(repository)
      .leftJoin(
        repositoryInitialization,
        eq(repositoryInitialization.repoId, repository.id),
      )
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
    return rows.map((row) => present(row.repository, row.initialization));
  }
  initializationCommand<T>(
    actorId: UserId,
    repoId: RepositoryId,
    run: (
      store: RepositoryTransaction,
      row: Awaited<ReturnType<typeof findRepository>>,
    ) => Promise<T>,
  ) {
    return this.db.transaction(async (tx) => {
      // Acquire the parent lock before reading its child intent. A SELECT with
      // a join can retain a pre-wait snapshot of the child under READ COMMITTED.
      const [locked] = await tx
        .select({ id: repository.id })
        .from(repository)
        .where(eq(repository.id, repoId))
        .for("update");
      if (!locked) throw new ProductError("FORBIDDEN");
      const row = await findRepository(tx, repoId);
      return run(writes(tx, actorId), row);
    });
  }
  command<T>(
    actorId: UserId,
    run: (store: RepositoryTransaction) => Promise<T>,
  ) {
    return withActorLock(this.db, actorId, (tx) => run(writes(tx, actorId)));
  }
}
