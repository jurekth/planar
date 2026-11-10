import { z } from "zod";
import { GitReadError, GitStorageError, type GitStorage } from "@newfront/git";
import {
  CreateRepositorySchema,
  BUN_TYPESCRIPT_TEMPLATE_ID,
  RepositoryIdSchema,
  canWriteRepository,
  type CreateRepository,
  type GitReadQuery,
  type OrganisationId,
  type TeamId,
  type RepositoryId,
} from "@newfront/domain";
import {
  ProductError,
  requireActor,
  type Actor,
} from "../../lib/authorization";
import type { RepositoryRepository } from "./repository";

const creationResult = z.object({ repoId: RepositoryIdSchema });
export class RepositoryService {
  constructor(
    private readonly repository: RepositoryRepository,
    private readonly storage: GitStorage,
  ) {}
  async list(
    actor: Actor | null,
    organisationId: OrganisationId,
    teamId?: TeamId,
  ) {
    const identity = requireActor(actor);
    if (teamId) {
      const access = await this.repository.access(identity.id, teamId);
      if (access.organisationId !== organisationId)
        throw new ProductError("FORBIDDEN");
    }
    return {
      identityId: identity.id,
      items: await this.repository.list(identity.id, organisationId, teamId),
    };
  }
  async get(actor: Actor | null, repoId: RepositoryId) {
    const identity = requireActor(actor);
    const row = await this.repository.find(repoId);
    await this.repository.access(identity.id, row.value.teamId);
    return row.value;
  }
  async read(actor: Actor | null, repoId: RepositoryId, query: GitReadQuery) {
    const identity = requireActor(actor);
    const row = await this.repository.find(repoId);
    await this.repository.access(identity.id, row.value.teamId);
    if (
      row.value.status !== "ready" ||
      row.storageNodeId !== this.storage.nodeId
    )
      throw new ProductError("STORAGE_UNAVAILABLE");
    try {
      return {
        identityId: identity.id,
        result: await this.storage.readRepository(repoId, query),
      };
    } catch (error) {
      if (error instanceof GitReadError) throw new ProductError(error.code);
      if (error instanceof GitStorageError)
        throw new ProductError("STORAGE_UNAVAILABLE");
      throw error;
    }
  }
  async create(actor: Actor | null, request: CreateRepository) {
    const identity = requireActor(actor);
    const input = CreateRepositorySchema.parse(request);
    const pending = await this.repository.command(
      identity.id,
      async (store) => {
        const access = await store.access(input.teamId);
        if (!canWriteRepository(access.role))
          throw new ProductError("FORBIDDEN");
        const prior = await store.replay(input);
        if (prior !== undefined)
          return store.find(creationResult.parse(prior).repoId);
        return store.create(input, access.organisationId, this.storage.nodeId);
      },
    );
    return this.provision(identity, pending);
  }
  async initialize(actor: Actor | null, repoId: RepositoryId) {
    const identity = requireActor(actor);
    const pending = await this.repository.initializationCommand(
      identity.id,
      repoId,
      async (store, row) => {
        const access = await store.access(row.value.teamId);
        if (!canWriteRepository(access.role))
          throw new ProductError("FORBIDDEN");
        if (
          row.value.status !== "ready" ||
          row.storageNodeId !== this.storage.nodeId
        )
          throw new ProductError("STORAGE_UNAVAILABLE");
        const current =
          row.value.initialization.status === "empty"
            ? await store.requestInitialization(row.value)
            : row;
        if (current.value.initialization.status === "pending")
          await store.authorizeInitialization(current.value);
        return current;
      },
    );
    const initialization = pending.value.initialization;
    if (initialization.status !== "pending") return pending.value;
    // Authorization linearizes at the preceding commit. Revocation after this
    // point blocks new dispatches, but the admitted bounded Git effect may finish.
    let result;
    try {
      result = await this.storage.initializeRepository({
        repoId,
        nodeId: pending.storageNodeId,
        operationId: initialization.operationId,
        requestedAt: initialization.requestedAt.toISOString(),
        template: BUN_TYPESCRIPT_TEMPLATE_ID,
      });
    } catch (error) {
      if (error instanceof GitStorageError)
        throw new ProductError("STORAGE_UNAVAILABLE");
      throw error;
    }
    return this.repository.initializationCommand(
      identity.id,
      repoId,
      async (store, row) => {
        const access = await store.access(row.value.teamId);
        if (!canWriteRepository(access.role))
          throw new ProductError("FORBIDDEN");
        return (await store.finishInitialization(row.value, result)).value;
      },
    );
  }
  async retrySetup(actor: Actor | null, repoId: RepositoryId) {
    const identity = requireActor(actor);
    const pending = await this.repository.command(
      identity.id,
      async (store) => {
        const row = await store.find(repoId);
        const access = await store.access(row.value.teamId);
        if (!canWriteRepository(access.role))
          throw new ProductError("FORBIDDEN");
        return row;
      },
    );
    return this.provision(identity, pending);
  }
  private async provision(
    actor: Actor,
    row: Awaited<ReturnType<RepositoryRepository["find"]>>,
  ) {
    if (row.value.status === "ready") return row.value;
    if (row.storageNodeId !== this.storage.nodeId)
      throw new ProductError("STORAGE_UNAVAILABLE");
    // A committed request can outlive this HTTP call. Retrying uses the same
    // immutable ID, and a second transaction publishes readiness once only.
    try {
      await this.storage.ensureRepository(row.value.id);
    } catch (error) {
      if (error instanceof GitStorageError)
        throw new ProductError("STORAGE_UNAVAILABLE");
      throw error;
    }
    return this.repository.command(actor.id, async (store) => {
      const current = await store.find(row.value.id);
      const access = await store.access(current.value.teamId);
      if (!canWriteRepository(access.role)) throw new ProductError("FORBIDDEN");
      await store.ready(current.value);
      return (await store.find(current.value.id)).value;
    });
  }
}
