import { z } from "zod";
import {
  UserIdSchema,
  DEFAULT_BRANCH,
  CreateRepositorySchema,
  OrganisationIdSchema,
  TeamIdSchema,
  RepositoryIdSchema,
  RepositoryNameSchema,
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
});
export type Repository = z.infer<typeof repositorySchema>;
const repositoryProcedure = authorizedContractBase.errors({
  CONFLICT: {
    message:
      "A repository with this name or a different request already exists",
  },
  STORAGE_UNAVAILABLE: {
    message: "Repository storage is unavailable. Retry setup to continue.",
  },
});
export const repositoriesContract = {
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
