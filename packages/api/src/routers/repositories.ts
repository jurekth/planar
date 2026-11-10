import { z } from "zod";
import {
  UserIdSchema,
  gitReadQuerySchema,
  gitReadResultSchema,
  DEFAULT_BRANCH,
  CreateRepositorySchema,
  OrganisationIdSchema,
  TeamIdSchema,
  RepositoryIdSchema,
  RepositoryNameSchema,
  RepositoryInitializationSchema,
} from "@newfront/domain";
import { authorizedContractBase } from "./base";

export const repositorySchema = z.object({
  id: RepositoryIdSchema,
  organisationId: OrganisationIdSchema,
  teamId: TeamIdSchema,
  name: RepositoryNameSchema,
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
  initialize: repositoryProcedure
    .input(z.object({ repoId: RepositoryIdSchema }).strict())
    .output(repositorySchema),
  read: repositoryProcedure
    .input(z.object({ repoId: RepositoryIdSchema, query: gitReadQuerySchema }))
    .output(
      z.object({ identityId: UserIdSchema, result: gitReadResultSchema }),
    ),
  list: repositoryProcedure
    .input(
      z.object({
        organisationId: OrganisationIdSchema,
        teamId: TeamIdSchema.optional(),
      }),
    )
    .output(
      z.object({ identityId: UserIdSchema, items: z.array(repositorySchema) }),
    ),
  get: repositoryProcedure
    .input(z.object({ repoId: RepositoryIdSchema }))
    .output(repositorySchema),
  create: repositoryProcedure
    .input(CreateRepositorySchema)
    .output(repositorySchema),
  retrySetup: repositoryProcedure
    .input(z.object({ repoId: RepositoryIdSchema }))
    .output(repositorySchema),
};
