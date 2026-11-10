import { z } from "zod";
import type { GitInitializer } from "./initialization";
import {
  DEFAULT_BRANCH,
  gitReadQuerySchema,
  gitReadResultSchema,
  GitReadErrorCodeSchema,
  type GitReadQuery,
  type GitReadResult,
  type GitReadErrorCode,
  RepositoryIdSchema,
  StorageNodeIdSchema,
} from "@newfront/domain";

export const ensureRepositoryInput = z
  .object({ repoId: RepositoryIdSchema, nodeId: StorageNodeIdSchema })
  .strict();
export const storedRepositorySchema = z
  .object({
    repoId: RepositoryIdSchema,
    nodeId: StorageNodeIdSchema,
    defaultBranch: z.literal(DEFAULT_BRANCH),
  })
  .strict();
export const readRepositoryInput = ensureRepositoryInput
  .extend({ query: gitReadQuerySchema })
  .strict();
export const readRepositoryOutput = ensureRepositoryInput
  .extend({ result: gitReadResultSchema })
  .strict();
export const readRepositoryFailure = z
  .object({ code: GitReadErrorCodeSchema })
  .strict();
export class GitReadError extends Error {
  constructor(readonly code: GitReadErrorCode) {
    super(code);
  }
}
export type StoredRepository = z.infer<typeof storedRepositorySchema>;
export interface GitStorage extends GitInitializer {
  readRepository(
    repoId: z.infer<typeof RepositoryIdSchema>,
    query: GitReadQuery,
  ): Promise<GitReadResult>;
  readonly nodeId: z.infer<typeof StorageNodeIdSchema>;
  ensureRepository(
    repoId: z.infer<typeof RepositoryIdSchema>,
  ): Promise<StoredRepository>;
}
export class GitStorageError extends Error {
  constructor(
    message = "Repository storage is unavailable",
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
