import { z } from "zod";
import {
  CreateWorkspaceSchema,
  MembershipRoleSchema,
  OrganisationIdSchema,
  TeamIdSchema,
  UserIdSchema,
  WorkspaceNameSchema,
} from "@newfront/domain";
import { authorizedContractBase } from "./base";

export const identitySchema = z.object({
  id: UserIdSchema,
  name: z.string(),
  email: z.email(),
  image: z.string().nullable(),
});
export const workspaceSchema = z.object({
  organisation: z.object({
    id: OrganisationIdSchema,
    name: WorkspaceNameSchema,
  }),
  role: MembershipRoleSchema,
  teams: z.array(z.object({ id: TeamIdSchema, name: WorkspaceNameSchema })),
});
export type Workspace = z.infer<typeof workspaceSchema>;
export const bootstrapSchema = z.object({
  identity: identitySchema,
  memberships: z.array(workspaceSchema),
});
export const workspacesContract = {
  bootstrap: authorizedContractBase.input(z.void()).output(bootstrapSchema),
  get: authorizedContractBase
    .input(z.object({ organisationId: OrganisationIdSchema }))
    .output(workspaceSchema),
  create: authorizedContractBase
    .errors({
      CONFLICT: {
        message:
          "Workspace creation conflicts with an existing request or membership",
      },
    })
    .input(CreateWorkspaceSchema)
    .output(workspaceSchema),
};
