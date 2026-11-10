import { z } from "zod";
import {
  TaskIdSchema,
  TaskCommentIdSchema,
  TaskIntentSchema,
  CreateTaskSchema,
  UpdateTaskSchema,
  AddTaskCommentSchema,
  UserIdSchema,
  RepositoryIdSchema,
  OrganisationIdSchema,
  TeamIdSchema,
} from "@newfront/domain";
import { authorizedContractBase } from "./base";

export const taskSchema = TaskIntentSchema.extend({
  id: TaskIdSchema,
  repoId: RepositoryIdSchema,
  organisationId: OrganisationIdSchema,
  teamId: TeamIdSchema,
  repositoryName: z.string(),
  version: z.number().int().positive(),
  createdBy: UserIdSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});
export const taskCommentSchema = z.object({
  id: TaskCommentIdSchema,
  taskId: TaskIdSchema,
  authorId: UserIdSchema,
  authorName: z.string(),
  body: z.string(),
  createdAt: z.date(),
});
export type Task = z.infer<typeof taskSchema>;
export type TaskComment = z.infer<typeof taskCommentSchema>;
const procedure = authorizedContractBase.errors({
  CONFLICT: {
    message: "Task changed or retry key belongs to a different request",
  },
});
const detail = z.object({
  identityId: UserIdSchema,
  task: taskSchema,
  comments: z.array(taskCommentSchema),
});
export const tasksContract = {
  list: procedure
    .input(
      z
        .object({
          organisationId: OrganisationIdSchema,
          teamId: TeamIdSchema.optional(),
          repoId: RepositoryIdSchema.optional(),
        })
        .strict(),
    )
    .output(z.object({ identityId: UserIdSchema, items: z.array(taskSchema) })),
  get: procedure
    .input(z.object({ taskId: TaskIdSchema }).strict())
    .output(detail),
  create: procedure.input(CreateTaskSchema).output(taskSchema),
  update: procedure.input(UpdateTaskSchema).output(taskSchema),
  comment: procedure.input(AddTaskCommentSchema).output(taskCommentSchema),
};
