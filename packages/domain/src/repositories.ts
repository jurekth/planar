import { OrganisationIdSchema } from "./ids";
import { z } from "zod";
import type { MembershipRole } from "./value-objects";

export const DEFAULT_BRANCH = "main";
export const RepositoryNameSchema = z.string().trim().min(1).max(100);
export function canWriteRepository(role: MembershipRole): boolean {
  return role === "owner" || role === "member";
}

export const CreateRepositorySchema = z
  .object({
    organisationId: OrganisationIdSchema,
    name: RepositoryNameSchema,
    description: z.string().trim().max(2000),
    idempotencyKey: z.uuid(),
  })
  .strict();
export type CreateRepository = z.infer<typeof CreateRepositorySchema>;
