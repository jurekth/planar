import { z } from "zod";
import {
  CreateWorkspaceSchema,
  MembershipRoleSchema,
  OrganisationIdSchema,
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
});
export type Workspace = z.infer<typeof workspaceSchema>;
export const bootstrapSchema = z.object({
  identity: identitySchema,
  memberships: z.array(workspaceSchema),
});
const workspaceCommand = z.object({
  organisationId: OrganisationIdSchema,
  idempotencyKey: z.uuid(),
});
export const workspacesContract = {
  members: authorizedContractBase
    .input(z.object({ organisationId: OrganisationIdSchema }))
    .output(
      z.array(
        z.object({
          userId: UserIdSchema,
          name: z.string(),
          email: z.email(),
          role: MembershipRoleSchema,
        }),
      ),
    ),
  rename: authorizedContractBase
    .errors({ CONFLICT: {} })
    .input(workspaceCommand.extend({ name: WorkspaceNameSchema }).strict())
    .output(workspaceSchema),
  setMember: authorizedContractBase
    .errors({ CONFLICT: {} })
    .input(
      workspaceCommand
        .extend({ email: z.email(), role: MembershipRoleSchema })
        .strict(),
    )
    .output(z.void()),
  removeMember: authorizedContractBase
    .errors({ CONFLICT: {} })
    .input(workspaceCommand.extend({ userId: UserIdSchema }).strict())
    .output(z.void()),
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
