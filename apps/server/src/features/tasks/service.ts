import {
  CreateTaskSchema,
  UpdateTaskSchema,
  AddTaskCommentSchema,
  type CreateTask,
  type UpdateTask,
  type AddTaskComment,
  type TaskId,
} from "@newfront/domain";
import { requireActor, type Actor } from "../../lib/authorization";
import type { TaskRepository } from "./repository";

export class TaskService {
  constructor(private readonly repository: TaskRepository) {}
  async list(
    actor: Actor | null,
    input: Parameters<TaskRepository["list"]>[1],
  ) {
    const identity = requireActor(actor);
    return {
      identityId: identity.id,
      items: await this.repository.list(identity.id, input),
    };
  }
  async get(actor: Actor | null, taskId: TaskId) {
    const identity = requireActor(actor);
    return {
      identityId: identity.id,
      ...(await this.repository.detail(identity.id, taskId)),
    };
  }
  create(actor: Actor | null, input: CreateTask) {
    return this.repository.create(
      requireActor(actor).id,
      CreateTaskSchema.parse(input),
    );
  }
  update(actor: Actor | null, input: UpdateTask) {
    return this.repository.update(
      requireActor(actor).id,
      UpdateTaskSchema.parse(input),
    );
  }
  comment(actor: Actor | null, input: AddTaskComment) {
    return this.repository.addComment(
      requireActor(actor).id,
      AddTaskCommentSchema.parse(input),
    );
  }
}
