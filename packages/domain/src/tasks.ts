import { z } from "zod";
import { RepositoryIdSchema } from "./ids";

export const TaskIdSchema = z.uuid().toLowerCase().brand("TaskId");
export type TaskId = z.infer<typeof TaskIdSchema>;
export const TaskCommentIdSchema = z
  .uuid()
  .toLowerCase()
  .brand("TaskCommentId");
export const TaskIntentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(20_000),
  acceptanceCriteria: z.string().trim().min(1).max(20_000),
});
export const CreateTaskSchema = TaskIntentSchema.extend({
  repoId: RepositoryIdSchema,
  idempotencyKey: z.uuid(),
}).strict();
export const UpdateTaskSchema = TaskIntentSchema.extend({
  taskId: TaskIdSchema,
  expectedVersion: z.number().int().positive(),
  idempotencyKey: z.uuid(),
}).strict();
export const AddTaskCommentSchema = z
  .object({
    taskId: TaskIdSchema,
    body: z.string().trim().min(1).max(20_000),
    idempotencyKey: z.uuid(),
  })
  .strict();
export type CreateTask = z.infer<typeof CreateTaskSchema>;
export type UpdateTask = z.infer<typeof UpdateTaskSchema>;
export type AddTaskComment = z.infer<typeof AddTaskCommentSchema>;
