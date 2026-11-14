import {
  integrateRepositoryInput,
  integrateRepositoryOutput,
  type IntegrateRepositoryInput,
  type GitIntegrator,
} from "./integration";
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
import {
  initializeRepositoryInput,
  initializeRepositoryOutput,
  type InitializeRepositoryInput,
} from "./initialization";
import {
  boundedResponseBody,
  GIT_HTTP_REQUEST_LIMIT,
  GIT_HTTP_RESPONSE_LIMIT,
  gitHttpAddressSchema,
  type GitHttpRequest,
  type GitHttpStorage,
} from "./http";

/** This client is private server-to-storage transport, never a browser client. */
export class GitStorageClient
  implements GitStorage, GitHttpStorage, GitIntegrator
{
  constructor(
    private readonly origin: string,
    private readonly token: string,
    readonly nodeId: StorageNodeId,
  ) {}
  async integrateRepository(value: IntegrateRepositoryInput) {
    try {
      const input = integrateRepositoryInput.parse(value);
      if (input.nodeId !== this.nodeId)
        throw new GitStorageError("Wrong storage node");
      const response = await fetch(
        `${this.origin}/internal/repositories/integrate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(input),
          signal: AbortSignal.timeout(35000),
          redirect: "error",
        },
      );
      if (!response.ok) throw new GitStorageError();
      const result = integrateRepositoryOutput.parse(await response.json());
      if (
        Object.keys(input).some(
          (key) =>
            input[key as keyof typeof input] !==
            result[key as keyof typeof input],
        )
      )
        throw new GitStorageError("Storage returned a different integration");
      return result;
    } catch (error) {
      if (error instanceof GitStorageError) throw error;
      throw new GitStorageError(undefined, { cause: error });
    }
  }
  async initializeRepository(value: InitializeRepositoryInput) {
    try {
      const input = initializeRepositoryInput.parse(value);
      if (input.nodeId !== this.nodeId)
        throw new GitStorageError("Wrong storage node");
      const response = await fetch(
        `${this.origin}/internal/repositories/initialize`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(input),
          signal: AbortSignal.timeout(35_000),
          redirect: "error",
        },
      );
      if (!response.ok) throw new GitStorageError();
      const result = initializeRepositoryOutput.parse(await response.json());
      if (
        Object.keys(input).some(
          (key) =>
            input[key as keyof typeof input] !==
            result[key as keyof typeof input],
        )
      )
        throw new GitStorageError(
          "Storage returned a different initialisation",
        );
      return result;
    } catch (error) {
      if (error instanceof GitStorageError) throw error;
      throw new GitStorageError(undefined, { cause: error });
    }
  }
  async httpRepository(repoId: RepositoryId, input: GitHttpRequest) {
    try {
      const address = gitHttpAddressSchema.parse({
        repoId,
        nodeId: this.nodeId,
        operation: input.operation,
        access: input.access,
        encoding: input.encoding,
        protocol: input.protocol,
      });
      if (input.body.byteLength > GIT_HTTP_REQUEST_LIMIT)
        throw new GitStorageError("Git HTTP input exceeds limit");
      const response = await fetch(
        `${this.origin}/internal/repositories/http/${address.nodeId}/${address.repoId}/${address.operation}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.token}`,
            "X-Ayumi-Git-Access": address.access,
            "X-Ayumi-Git-Encoding": address.encoding,
            "X-Ayumi-Git-Protocol": address.protocol,
            "Content-Type": "application/octet-stream",
          },
          body: Uint8Array.from(input.body).buffer,
          signal: AbortSignal.timeout(35_000),
          redirect: "error",
        },
      );
      const contentType = response.headers.get("Content-Type");
      if (
        response.headers.get("X-Ayumi-Repository-Id") !== address.repoId ||
        response.headers.get("X-Ayumi-Storage-Node-Id") !== address.nodeId ||
        response.headers.get("X-Ayumi-Git-Operation") !== address.operation ||
        response.status >= 500 ||
        !contentType ||
        (!contentType.startsWith("application/x-git-") &&
          !contentType.startsWith("text/plain"))
      )
        throw new GitStorageError();
      return {
        status: response.status,
        contentType,
        body: await boundedResponseBody(response, GIT_HTTP_RESPONSE_LIMIT),
      };
    } catch (error) {
      if (error instanceof GitStorageError) throw error;
      throw new GitStorageError(undefined, { cause: error });
    }
  }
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
