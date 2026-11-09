import { z } from "zod";

export const WorkspaceNameSchema = z.string().trim().min(1).max(100);
export const MembershipRoleSchema = z.enum(["owner", "member", "viewer"]);
export type MembershipRole = z.infer<typeof MembershipRoleSchema>;
export const CreateWorkspaceSchema = z
  .object({
    idempotencyKey: z.uuid(),
    organisationName: WorkspaceNameSchema,
    teamName: WorkspaceNameSchema,
  })
  .strict();
export type CreateWorkspace = z.infer<typeof CreateWorkspaceSchema>;
