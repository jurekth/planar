import {
  ensureRepositoryInput,
  readRepositoryInput,
  readRepositoryOutput,
  readRepositoryFailure,
  GitReadError,
  storedRepositorySchema,
  GitStorageError,
  type GitStorage,
} from "./protocol";
import type {
  RepositoryId,
  StorageNodeId,
  GitReadQuery,
} from "@newfront/domain";

/** This client is private server-to-storage transport, never a browser client. */
export class GitStorageClient implements GitStorage {
  constructor(
    private readonly origin: string,
    private readonly token: string,
    readonly nodeId: StorageNodeId,
  ) {}
  async readRepository(repoId: RepositoryId, query: GitReadQuery) {
    try {
      const request = readRepositoryInput.parse({
        repoId,
        nodeId: this.nodeId,
        query,
      });
      const response = await fetch(
        `${this.origin}/internal/repositories/read`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(15_000),
          redirect: "error",
        },
      );
      if (response.status === 422)
        throw new GitReadError(
          readRepositoryFailure.parse(await response.json()).code,
        );
      if (!response.ok) throw new GitStorageError();
      const value = readRepositoryOutput.parse(await response.json());
      if (
        value.repoId !== request.repoId ||
        value.nodeId !== request.nodeId ||
        value.result.kind !== query.kind
      )
        throw new GitStorageError(
          "Storage returned a different repository read",
        );
      const result = value.result;
      if (
        query.kind !== "summary" &&
        (result.kind === "commit"
          ? result.commit.id
          : result.kind === "summary"
            ? undefined
            : result.commitId) !== query.commitId
      )
        throw new GitStorageError("Storage returned a different commit");
      if (
        (query.kind === "tree" || query.kind === "file") &&
        (result.kind === "tree" || result.kind === "file") &&
        result.path !== query.path
      )
        throw new GitStorageError("Storage returned a different path");
      return result;
    } catch (error) {
      if (error instanceof GitStorageError || error instanceof GitReadError)
        throw error;
      throw new GitStorageError(undefined, { cause: error });
    }
  }
  async ensureRepository(repoId: RepositoryId) {
    try {
      const request = ensureRepositoryInput.parse({
        repoId,
        nodeId: this.nodeId,
      });
      const response = await fetch(
        `${this.origin}/internal/repositories/ensure`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(request),
          signal: AbortSignal.timeout(15_000),
          redirect: "error",
        },
      );
      if (!response.ok) throw new GitStorageError();
      const result = storedRepositorySchema.parse(await response.json());
      if (result.repoId !== request.repoId || result.nodeId !== request.nodeId)
        throw new GitStorageError(
          "Storage returned a different repository placement",
        );
      return result;
    } catch (error) {
      if (error instanceof GitStorageError) throw error;
      throw new GitStorageError(undefined, { cause: error });
    }
  }
}
