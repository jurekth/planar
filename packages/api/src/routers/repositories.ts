import { z } from "zod";
import {
  UserIdSchema,
  gitReadQuerySchema,
  gitReadResultSchema,
  DEFAULT_BRANCH,
  OrganisationIdSchema,
  RepositoryIdSchema,
  CreateRepositorySchema,
  CommitIdSchema,
  RepositoryInitializationSchema,
} from "@newfront/domain";
import { authorizedContractBase } from "./base";

export const repositorySchema = z.object({
  id: RepositoryIdSchema,
  organisationId: OrganisationIdSchema,
  name: z.string(),
  setupError: z.string().nullable(),
  sourceRevision: CommitIdSchema.nullable(),
  description: z.string(),
  status: z.enum(["provisioning", "ready"]),
  defaultBranch: z.literal(DEFAULT_BRANCH),
  createdAt: z.date(),
  initialization: RepositoryInitializationSchema,
});
export type Repository = z.infer<typeof repositorySchema>;
const repositoryProcedure = authorizedContractBase.errors({
  NOT_FOUND: { message: "Commit or path was not found" },
  LIMIT_EXCEEDED: { message: "Repository content exceeds the read limit" },
  UNSUPPORTED_CONTENT: { message: "Repository content cannot be displayed" },
  CONFLICT: {
    message:
      "A repository with this name or a different request already exists",
  },
  STORAGE_UNAVAILABLE: {
    message: "Repository storage is unavailable. Retry setup to continue.",
  },
});
export const repositoriesContract = {
  create: repositoryProcedure
    .input(CreateRepositorySchema)
    .output(repositorySchema),
  setup: repositoryProcedure
    .input(z.object({ repoId: RepositoryIdSchema }).strict())
    .output(repositorySchema),
  read: repositoryProcedure
    .input(
      z
        .object({ repoId: RepositoryIdSchema, query: gitReadQuerySchema })
        .strict(),
    )
    .output(
      z.object({ identityId: UserIdSchema, result: gitReadResultSchema }),
    ),
  get: repositoryProcedure
    .input(z.object({ repoId: RepositoryIdSchema }).strict())
    .output(repositorySchema),
};
