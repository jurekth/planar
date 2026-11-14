import { workspaceAccess } from "../../lib/workspace-access";
import { and, eq } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import {
  repository,
  repositoryInitialization,
} from "@newfront/db/schema/repository";
import {
  DEFAULT_BRANCH,
  CommitIdSchema,
  type CreateRepository,
  type StorageNodeId,
  BUN_TYPESCRIPT_TEMPLATE_ID,
  GitOperationIdSchema,
  RepositoryInitializationSchema,
  StorageNodeIdSchema,
  RepositoryIdSchema,
  OrganisationIdSchema,
  type UserId,
  type OrganisationId,
  type RepositoryId,
} from "@newfront/domain";
import type { Repository } from "@newfront/api";
import type { InitializeRepositoryOutput } from "@newfront/git";
import {
  withActorLock,
  recordEvent,
  replayCommand,
  recordCommand,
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
    setupError: row.setupError,
    sourceRevision: row.sourceRevision
      ? CommitIdSchema.parse(row.sourceRevision)
      : null,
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
    access: (organisationId: OrganisationId) =>
      workspaceAccess(db, actorId, organisationId, lock),
    find: (repoId: RepositoryId) => findRepository(db, repoId),
  };
}
function writes(tx: Transaction, actorId: UserId) {
  return {
    ...queries(tx, actorId, true),
    async create(input: CreateRepository, nodeId: StorageNodeId) {
      const access = await workspaceAccess(
        tx,
        actorId,
        input.organisationId,
        true,
      );
      if (access.role === "viewer") throw new ProductError("FORBIDDEN");
      const { idempotencyKey, ...request } = input;
      const prior = await replayCommand(
        tx,
        actorId,
        "repository.create",
        idempotencyKey,
        request,
      );
      if (prior)
        return findRepository(tx, RepositoryIdSchema.parse(prior["id"]));
      const id = RepositoryIdSchema.parse(crypto.randomUUID());
      const [inserted] = await tx
        .insert(repository)
        .values({
          id,
          organisationId: input.organisationId,
          name: input.name,
          description: input.description,
          storageNodeId: nodeId,
          status: "provisioning",
        })
        .onConflictDoNothing()
        .returning();
      if (!inserted) throw new ProductError("CONFLICT");
      await recordCommand(
        tx,
        actorId,
        "repository.create",
        idempotencyKey,
        request,
        { id },
      );
      await recordEvent(
        tx,
        actorId,
        input.organisationId,
        "repository.created",
        { repoId: id, name: input.name },
      );
      return findRepository(tx, id);
    },
    async setupError(repoId: RepositoryId, error: string | null) {
      await tx
        .update(repository)
        .set({ setupError: error })
        .where(eq(repository.id, repoId));
    },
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
      if (changed && result.outcome.status === "applied")
        await tx
          .update(repository)
          .set({ sourceRevision: result.outcome.commitId, setupError: null })
          .where(eq(repository.id, repo.id));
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
  access(actorId: UserId, organisationId: OrganisationId) {
    return queries(this.db, actorId).access(organisationId);
  }
  find(repoId: RepositoryId) {
    return findRepository(this.db, repoId);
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
