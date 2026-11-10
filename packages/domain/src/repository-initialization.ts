import { z } from "zod";
import { CommitIdSchema } from "./git";

export const GitOperationIdSchema = z
  .uuid()
  .toLowerCase()
  .brand("GitOperationId");
export type GitOperationId = z.infer<typeof GitOperationIdSchema>;
export const BUN_TYPESCRIPT_TEMPLATE_ID = "bun-typescript-v1";
export const RepositoryTemplateSchema = z.literal(BUN_TYPESCRIPT_TEMPLATE_ID);
const checkpoint = z.object({
  operationId: GitOperationIdSchema,
  requestedAt: z.date(),
});
export const RepositoryInitializationSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("empty") }),
  checkpoint.extend({ status: z.literal("pending") }),
  checkpoint.extend({ status: z.literal("applied"), commitId: CommitIdSchema }),
  checkpoint.extend({
    status: z.literal("conflict"),
    actualHead: CommitIdSchema.nullable(),
  }),
]);
export type RepositoryInitialization = z.infer<
  typeof RepositoryInitializationSchema
>;
