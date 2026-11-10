import { and, eq, desc, asc, sql } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { task, taskComment } from "@newfront/db/schema/task";
import { repository } from "@newfront/db/schema/repository";
import { user } from "@newfront/db/schema/auth";
import { membership, teamMembership } from "@newfront/db/schema/workspace";
import { taskSchema, taskCommentSchema } from "@newfront/api";
import {
  TeamIdSchema,
  OrganisationIdSchema,
  type UserId,
  type TaskId,
  type RepositoryId,
  type OrganisationId,
  type TeamId,
  type CreateTask,
  type UpdateTask,
  type AddTaskComment,
} from "@newfront/domain";
import { teamAccess } from "../../lib/team-access";
import { ProductError } from "../../lib/authorization";
import { replayCommand, recordCommand, recordEvent } from "../../lib/commands";

type Reader = Db | Transaction;
const columns = {
  id: task.id,
  repoId: task.repoId,
  title: task.title,
  description: task.description,
  acceptanceCriteria: task.acceptanceCriteria,
  version: task.version,
  createdBy: task.createdBy,
  createdAt: task.createdAt,
  updatedAt: task.updatedAt,
  organisationId: repository.organisationId,
  teamId: repository.teamId,
  repositoryName: repository.name,
};
async function find(db: Reader, taskId: TaskId) {
  const [row] = await db
    .select(columns)
    .from(task)
    .innerJoin(repository, eq(repository.id, task.repoId))
    .where(eq(task.id, taskId));
  if (!row) throw new ProductError("FORBIDDEN");
  return taskSchema.parse(row);
}
async function comment(db: Reader, id: string) {
  const [row] = await db
    .select({
      id: taskComment.id,
      taskId: taskComment.taskId,
      body: taskComment.body,
      authorId: taskComment.authorId,
      createdAt: taskComment.createdAt,
      authorName: user.name,
    })
    .from(taskComment)
    .innerJoin(user, eq(user.id, taskComment.authorId))
    .where(eq(taskComment.id, id));
  return taskCommentSchema.parse(row);
}
async function repositoryAccess(
  db: Reader,
  actorId: UserId,
  repoId: RepositoryId,
  lock = false,
) {
  const [repo] = await db
    .select()
    .from(repository)
    .where(eq(repository.id, repoId));
  if (!repo) throw new ProductError("FORBIDDEN");
  const access = await teamAccess(
    db,
    actorId,
    TeamIdSchema.parse(repo.teamId),
    lock,
  );
  return { ...access, repo };
}
export class TaskRepository {
  constructor(private readonly db: Db) {}
  async list(
    actorId: UserId,
    input: {
      organisationId: OrganisationId;
      teamId?: TeamId;
      repoId?: RepositoryId;
    },
  ) {
    const [org] = await this.db
      .select({ id: membership.organisationId })
      .from(membership)
      .where(
        and(
          eq(membership.userId, actorId),
          eq(membership.organisationId, input.organisationId),
        ),
      );
    if (!org) throw new ProductError("FORBIDDEN");
    if (input.teamId) {
      const access = await teamAccess(this.db, actorId, input.teamId);
      if (access.organisationId !== input.organisationId)
        throw new ProductError("FORBIDDEN");
    }
    if (input.repoId) {
      const access = await repositoryAccess(this.db, actorId, input.repoId);
      if (
        access.organisationId !== input.organisationId ||
        (input.teamId && access.repo.teamId !== input.teamId)
      )
        throw new ProductError("FORBIDDEN");
    }
    const rows = await this.db
      .select(columns)
      .from(task)
      .innerJoin(repository, eq(repository.id, task.repoId))
      .innerJoin(
        teamMembership,
        and(
          eq(teamMembership.teamId, repository.teamId),
          eq(teamMembership.organisationId, repository.organisationId),
        ),
      )
      .where(
        and(
          eq(teamMembership.userId, actorId),
          eq(repository.organisationId, input.organisationId),
          ...(input.teamId ? [eq(repository.teamId, input.teamId)] : []),
          ...(input.repoId ? [eq(repository.id, input.repoId)] : []),
        ),
      )
      .orderBy(desc(task.createdAt), task.id);
    return rows.map((row) => taskSchema.parse(row));
  }
  async detail(actorId: UserId, taskId: TaskId) {
    const value = await find(this.db, taskId);
    await teamAccess(this.db, actorId, value.teamId);
    const rows = await this.db
      .select({
        id: taskComment.id,
        taskId: taskComment.taskId,
        body: taskComment.body,
        authorId: taskComment.authorId,
        createdAt: taskComment.createdAt,
        authorName: user.name,
      })
      .from(taskComment)
      .innerJoin(user, eq(user.id, taskComment.authorId))
      .where(eq(taskComment.taskId, taskId))
      .orderBy(asc(taskComment.createdAt), taskComment.id);
    return {
      task: value,
      comments: rows.map((row) => taskCommentSchema.parse(row)),
    };
  }
  private command<T>(
    actorId: UserId,
    operation: string,
    key: string,
    run: (tx: Transaction) => Promise<T>,
  ) {
    return this.db.transaction(async (tx) => {
      // Serialize only deliveries of this command. Different task/run commands
      // never depend on a per-user lock; task edits use resource versions below.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${`${actorId}:${operation}:${key}`}, 0))`,
      );
      return run(tx);
    });
  }
  create(actorId: UserId, input: CreateTask) {
    return this.command(
      actorId,
      "task.create",
      input.idempotencyKey,
      async (tx) => {
        const access = await repositoryAccess(tx, actorId, input.repoId, true);
        if (access.role === "viewer") throw new ProductError("FORBIDDEN");
        const { idempotencyKey, ...request } = input;
        const prior = await replayCommand(
          tx,
          actorId,
          "task.create",
          idempotencyKey,
          request,
        );
        if (prior !== undefined)
          return find(tx, taskSchema.pick({ id: true }).parse(prior).id);
        const id = crypto.randomUUID();
        await tx.insert(task).values({
          id,
          repoId: input.repoId,
          title: input.title,
          description: input.description,
          acceptanceCriteria: input.acceptanceCriteria,
          createdBy: actorId,
        });
        await recordCommand(
          tx,
          actorId,
          "task.create",
          idempotencyKey,
          request,
          { id },
        );
        await recordEvent(tx, actorId, access.organisationId, "task.created", {
          taskId: id,
          version: 1,
          ...request,
        });
        return find(tx, taskSchema.shape.id.parse(id));
      },
    );
  }
  update(actorId: UserId, input: UpdateTask) {
    return this.command(
      actorId,
      "task.update",
      input.idempotencyKey,
      async (tx) => {
        const [locked] = await tx
          .select({ id: task.id })
          .from(task)
          .where(eq(task.id, input.taskId))
          .for("update");
        if (!locked) throw new ProductError("FORBIDDEN");
        const current = await find(tx, input.taskId);
        const access = await teamAccess(tx, actorId, current.teamId, true);
        if (access.role === "viewer") throw new ProductError("FORBIDDEN");
        const { idempotencyKey, ...request } = input;
        const prior = await replayCommand(
          tx,
          actorId,
          "task.update",
          idempotencyKey,
          request,
        );
        if (prior !== undefined) return current;
        if (input.expectedVersion !== current.version)
          throw new ProductError("CONFLICT");
        await tx
          .update(task)
          .set({
            title: input.title,
            description: input.description,
            acceptanceCriteria: input.acceptanceCriteria,
            version: current.version + 1,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(task.id, input.taskId),
              eq(task.version, input.expectedVersion),
            ),
          );
        await recordCommand(
          tx,
          actorId,
          "task.update",
          idempotencyKey,
          request,
          { id: input.taskId },
        );
        await recordEvent(tx, actorId, access.organisationId, "task.updated", {
          ...request,
          version: current.version + 1,
        });
        return find(tx, input.taskId);
      },
    );
  }
  addComment(actorId: UserId, input: AddTaskComment) {
    return this.command(
      actorId,
      "task.comment",
      input.idempotencyKey,
      async (tx) => {
        const current = await find(tx, input.taskId);
        const access = await teamAccess(tx, actorId, current.teamId, true);
        if (access.role === "viewer") throw new ProductError("FORBIDDEN");
        const { idempotencyKey, ...request } = input;
        const prior = await replayCommand(
          tx,
          actorId,
          "task.comment",
          idempotencyKey,
          request,
        );
        if (prior !== undefined)
          return comment(
            tx,
            taskCommentSchema.pick({ id: true }).parse(prior).id,
          );
        const id = crypto.randomUUID();
        await tx.insert(taskComment).values({
          id,
          taskId: input.taskId,
          authorId: actorId,
          body: input.body,
        });
        await recordCommand(
          tx,
          actorId,
          "task.comment",
          idempotencyKey,
          request,
          { id },
        );
        await recordEvent(
          tx,
          actorId,
          OrganisationIdSchema.parse(access.organisationId),
          "task.commented",
          { taskId: input.taskId, commentId: id },
        );
        return comment(tx, id);
      },
    );
  }
}
