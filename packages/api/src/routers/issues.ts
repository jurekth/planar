import { z } from "zod";
import {
  IssueIdSchema,
  IssueCommentIdSchema,
  IssueIntentSchema,
  CreateIssueSchema,
  UpdateIssueSchema,
  AddIssueCommentSchema,
  SetIssueTagsSchema,
  UserIdSchema,
  IssueScopeSchema,
  OrganisationIdSchema,
} from "@newfront/domain";
import { authorizedContractBase } from "./base";
export const issueSchema = IssueIntentSchema.extend({
  id: IssueIdSchema,
  assigneeName: z.string().nullable(),
  organisationId: OrganisationIdSchema,
  scope: IssueScopeSchema,
  tagIds: z.array(z.uuid()),
  version: z.number().int().positive(),
  createdBy: UserIdSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});
export const issueCommentSchema = z.object({
  id: IssueCommentIdSchema,
  issueId: IssueIdSchema,
  authorId: UserIdSchema,
  authorName: z.string(),
  body: z.string(),
  kind: z.enum(["comment", "feedback"]),
  runId: z.uuid().nullable(),
  createdAt: z.date(),
});
export const tagChangeSchema = z.object({
  id: z.uuid(),
  mutationId: z.uuid(),
  issueId: IssueIdSchema,
  tagId: z.uuid(),
  tagName: z.string(),
  effect: z.enum(["added", "removed"]),
  source: z.enum(["human", "workflow"]),
  actorId: z.string(),
  triggerId: z.uuid().nullable(),
  runId: z.uuid().nullable(),
  agentId: z.uuid().nullable(),
  issueVersion: z.number().int().positive(),
  createdAt: z.date(),
});
export type Issue = z.infer<typeof issueSchema>;
export type IssueComment = z.infer<typeof issueCommentSchema>;
const procedure = authorizedContractBase.errors({
  CONFLICT: {
    message:
      "The issue changed or contains an invalid reference. Refresh and try again.",
  },
});
export const issuesContract = {
  list: procedure
    .input(z.object({ organisationId: OrganisationIdSchema }).strict())
    .output(
      z.object({ identityId: UserIdSchema, items: z.array(issueSchema) }),
    ),
  get: procedure.input(z.object({ issueId: IssueIdSchema }).strict()).output(
    z.object({
      identityId: UserIdSchema,
      issue: issueSchema,
      comments: z.array(issueCommentSchema),
      tagChanges: z.array(tagChangeSchema),
    }),
  ),
  create: procedure.input(CreateIssueSchema).output(issueSchema),
  update: procedure.input(UpdateIssueSchema).output(issueSchema),
  comment: procedure.input(AddIssueCommentSchema).output(issueCommentSchema),
  setTags: procedure.input(SetIssueTagsSchema).output(issueSchema),
};
