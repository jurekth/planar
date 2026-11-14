import { z } from "zod";
import { OrganisationIdSchema, RepositoryIdSchema, UserIdSchema } from "./ids";
import { IssueStatusSchema } from "./automation";
export const IssueIdSchema = z.uuid().toLowerCase().brand("IssueId");
export type IssueId = z.infer<typeof IssueIdSchema>;
export const IssueCommentIdSchema = z
  .uuid()
  .toLowerCase()
  .brand("IssueCommentId");
export const IssueScopeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("workspace") }).strict(),
  z
    .object({
      kind: z.literal("repositories"),
      repositoryIds: z
        .array(RepositoryIdSchema)
        .min(1)
        .max(100)
        .refine(
          (ids) => new Set(ids).size === ids.length,
          "Choose each repository once",
        ),
    })
    .strict(),
]);
export type IssueScope = z.infer<typeof IssueScopeSchema>;
export const IssueIntentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(20000),
  acceptanceCriteria: z.string().trim().max(20000),
  status: IssueStatusSchema,
  assigneeId: UserIdSchema.nullable(),
  delegateAgentId: z.uuid().nullable(),
  projectIds: z
    .array(z.uuid())
    .max(100)
    .refine((v) => new Set(v).size === v.length, "Choose each project once"),
});
export const CreateIssueSchema = IssueIntentSchema.extend({
  organisationId: OrganisationIdSchema,
  scope: IssueScopeSchema.default({ kind: "workspace" }),
  tagIds: z
    .array(z.uuid())
    .max(200)
    .refine((v) => new Set(v).size === v.length, "Choose each tag once"),
  idempotencyKey: z.uuid(),
}).strict();
export const UpdateIssueSchema = IssueIntentSchema.extend({
  issueId: IssueIdSchema,
  scope: IssueScopeSchema,
  expectedVersion: z.number().int().positive(),
  idempotencyKey: z.uuid(),
}).strict();
export const AddIssueCommentSchema = z
  .object({
    issueId: IssueIdSchema,
    kind: z.enum(["comment", "feedback"]).default("comment"),
    body: z.string().trim().min(1).max(20000),
    idempotencyKey: z.uuid(),
  })
  .strict();
export type CreateIssue = z.infer<typeof CreateIssueSchema>;
export type UpdateIssue = z.infer<typeof UpdateIssueSchema>;
export type AddIssueComment = z.infer<typeof AddIssueCommentSchema>;

export const SetIssueTagsSchema = z
  .object({
    issueId: IssueIdSchema,
    expectedVersion: z.number().int().positive(),
    tagIds: z
      .array(z.uuid())
      .max(200)
      .refine((v) => new Set(v).size === v.length, "Choose each tag once"),
    idempotencyKey: z.uuid(),
  })
  .strict();
export type SetIssueTags = z.infer<typeof SetIssueTagsSchema>;
