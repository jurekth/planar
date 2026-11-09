import { z } from "zod";
import { TeamIdSchema } from "./ids";
import type { MembershipRole } from "./value-objects";

export const DEFAULT_BRANCH = "main";
export const RepositoryNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(
    /^[a-z0-9][a-z0-9._-]*$/,
    "Use a lowercase repository name starting with a letter or number",
  );
export const CreateRepositorySchema = z
  .object({
    teamId: TeamIdSchema,
    name: RepositoryNameSchema,
    description: z.string().trim().max(2000),
    idempotencyKey: z.uuid(),
  })
  .strict();
export type CreateRepository = z.infer<typeof CreateRepositorySchema>;
export function canWriteRepository(role: MembershipRole): boolean {
  return role === "owner" || role === "member";
}
