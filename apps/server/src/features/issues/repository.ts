import { eq, desc, asc, getTableColumns } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import {
  issue,
  issueComment,
  issueRepository,
  issueTag,
  issueTagChange,
} from "@newfront/db/schema/issue";
import { configuration } from "@newfront/db/schema/automation";
import { user } from "@newfront/db/schema/auth";
import { issueSchema, issueCommentSchema, type Issue } from "@newfront/api";
import {
  IssueIdSchema,
  type UserId,
  type IssueId,
  type OrganisationId,
  type IssueScope,
  type CreateIssue,
  type UpdateIssue,
  type AddIssueComment,
  type SetIssueTags,
} from "@newfront/domain";
import { workspaceAccess } from "../../lib/workspace-access";
import { ProductError } from "../../lib/authorization";
import { replayCommand, recordCommand, recordEvent } from "../../lib/commands";
import {
  command,
  writableWorkspace,
  selectedSources,
  type Reader,
} from "../../lib/product-store";
async function present(db: Reader, row: typeof issue.$inferSelect) {
  const links = await db
    .select()
    .from(issueRepository)
    .where(eq(issueRepository.issueId, row.id))
    .orderBy(issueRepository.repoId);
  const tags = await db
    .select()
    .from(issueTag)
    .where(eq(issueTag.issueId, row.id))
    .orderBy(issueTag.tagId);
  const [assignee] = row.assigneeId
    ? await db
        .select({ name: user.name })
        .from(user)
        .where(eq(user.id, row.assigneeId))
    : [];
  return issueSchema.parse({
    ...row,
    assigneeName: assignee?.name ?? null,
    tagIds: tags.map((v) => v.tagId),
    scope:
      row.scope === "workspace"
        ? { kind: "workspace" }
        : { kind: "repositories", repositoryIds: links.map((v) => v.repoId) },
  });
}
async function find(db: Reader, id: IssueId) {
  const [row] = await db.select().from(issue).where(eq(issue.id, id));
  if (!row) throw new ProductError("FORBIDDEN");
  return present(db, row);
}
async function comments(db: Reader, id: IssueId) {
  return (
    await db
      .select({ ...getTableColumns(issueComment), authorName: user.name })
      .from(issueComment)
      .innerJoin(user, eq(user.id, issueComment.authorId))
      .where(eq(issueComment.issueId, id))
      .orderBy(asc(issueComment.createdAt), issueComment.id)
  ).map((v) => issueCommentSchema.parse(v));
}
async function saveScope(
  tx: Transaction,
  current: { id: IssueId; organisationId: OrganisationId },
  scope: IssueScope,
) {
  await selectedSources(tx, current.organisationId, scope);
  await tx
    .delete(issueRepository)
    .where(eq(issueRepository.issueId, current.id));
  if (scope.kind === "repositories")
    await tx.insert(issueRepository).values(
      scope.repositoryIds.map((repoId) => ({
        issueId: current.id,
        repoId,
        organisationId: current.organisationId,
      })),
    );
}
async function validateProperties(
  tx: Transaction,
  organisationId: OrganisationId,
  input: Pick<Issue, "assigneeId" | "delegateAgentId" | "projectIds">,
  previousAssigneeId?: string | null,
) {
  if (input.assigneeId && input.assigneeId !== previousAssigneeId)
    await workspaceAccess(tx, input.assigneeId, organisationId, true);
  const all = await tx
    .select()
    .from(configuration)
    .where(eq(configuration.organisationId, organisationId));
  if (
    (input.delegateAgentId &&
      !all.some(
        (v) => v.id === input.delegateAgentId && v.definition.kind === "agent",
      )) ||
    input.projectIds.some(
      (id) => !all.some((v) => v.id === id && v.definition.kind === "project"),
    )
  )
    throw new ProductError("CONFLICT");
}
async function saveTags(
  tx: Transaction,
  actorId: UserId,
  current: Issue,
  tagIds: string[],
  mutationId: string,
  version: number,
) {
  const all = await tx
    .select()
    .from(configuration)
    .where(eq(configuration.organisationId, current.organisationId));
  const assignments = tagIds.map((id) => {
    const tag = all.find((v) => v.id === id);
    if (tag?.definition.kind !== "tag") throw new ProductError("CONFLICT");
    const groupId = tag.definition.groupId;
    const group = all.find((v) => v.id === groupId);
    return {
      issueId: current.id,
      organisationId: current.organisationId,
      tagId: id,
      exclusiveGroupId:
        group?.definition.kind === "tag_group" && group.definition.exclusive
          ? group.id
          : null,
    };
  });
  const groups = assignments.flatMap((a) =>
    a.exclusiveGroupId ? [a.exclusiveGroupId] : [],
  );
  if (new Set(groups).size !== groups.length)
    throw new ProductError("CONFLICT");
  const added = tagIds.filter((id) => !current.tagIds.includes(id)),
    removed = current.tagIds.filter((id) => !tagIds.includes(id));
  if (!added.length && !removed.length) return false;
  await tx.delete(issueTag).where(eq(issueTag.issueId, current.id));
  if (assignments.length) await tx.insert(issueTag).values(assignments);
  for (const [effect, values] of [
    ["removed", removed],
    ["added", added],
  ] as const)
    for (const tagId of values) {
      const tag = all.find((v) => v.id === tagId);
      if (tag?.definition.kind !== "tag") throw new ProductError("CONFLICT");
      await tx.insert(issueTagChange).values({
        id: crypto.randomUUID(),
        mutationId,
        issueId: current.id,
        tagId,
        tagName: tag.definition.name,
        effect,
        source: "human",
        actorId,
        issueVersion: version,
      });
      await recordEvent(
        tx,
        actorId,
        current.organisationId,
        `issue.tag.${effect}`,
        {
          issueId: current.id,
          tagId,
          mutationId,
          issueVersion: version,
          tagIds,
          status: current.status,
          assigneeId: current.assigneeId,
          source: "human",
          actorId,
        },
      );
    }
  return true;
}
type IssueCommand = {
  issueId: IssueId;
  expectedVersion: number;
  idempotencyKey: string;
};
export class IssueRepository {
  constructor(private readonly db: Db) {}
  async list(actorId: UserId, input: { organisationId: OrganisationId }) {
    await workspaceAccess(this.db, actorId, input.organisationId);
    return Promise.all(
      (
        await this.db
          .select()
          .from(issue)
          .where(eq(issue.organisationId, input.organisationId))
          .orderBy(desc(issue.createdAt), issue.id)
      ).map((row) => present(this.db, row)),
    );
  }
  async detail(actorId: UserId, id: IssueId) {
    const current = await find(this.db, id);
    await workspaceAccess(this.db, actorId, current.organisationId);
    return {
      issue: current,
      comments: await comments(this.db, id),
      tagChanges: await this.db
        .select()
        .from(issueTagChange)
        .where(eq(issueTagChange.issueId, id))
        .orderBy(
          issueTagChange.issueVersion,
          desc(issueTagChange.effect),
          issueTagChange.id,
        ),
    };
  }
  create(actorId: UserId, input: CreateIssue) {
    return command(this.db, actorId, input.idempotencyKey, async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const { idempotencyKey, ...request } = input;
      const prior = await replayCommand(
        tx,
        actorId,
        "issue.create",
        idempotencyKey,
        request,
      );
      if (prior) return find(tx, IssueIdSchema.parse(prior["id"]));
      await validateProperties(tx, input.organisationId, input);
      const id = IssueIdSchema.parse(crypto.randomUUID());
      const { scope, tagIds, ...values } = request;
      await tx
        .insert(issue)
        .values({ ...values, id, scope: scope.kind, createdBy: actorId });
      await saveScope(tx, { id, organisationId: input.organisationId }, scope);
      const current = await find(tx, id);
      await saveTags(tx, actorId, current, tagIds, idempotencyKey, 1);
      await recordCommand(
        tx,
        actorId,
        "issue.create",
        idempotencyKey,
        request,
        { id },
      );
      await recordEvent(tx, actorId, input.organisationId, "issue.created", {
        issueId: id,
        issueVersion: 1,
        ...request,
      });
      return find(tx, id);
    });
  }
  private mutate(
    actorId: UserId,
    input: IssueCommand,
    kind: string,
    run: (tx: Transaction, current: Issue) => Promise<void>,
  ) {
    return command(this.db, actorId, input.idempotencyKey, async (tx) => {
      const initial = await find(tx, input.issueId);
      await writableWorkspace(tx, actorId, initial.organisationId);
      const current = await find(tx, input.issueId),
        { idempotencyKey, ...request } = input;
      if (await replayCommand(tx, actorId, kind, idempotencyKey, request))
        return current;
      if (current.version !== input.expectedVersion)
        throw new ProductError("CONFLICT");
      await run(tx, current);
      await recordCommand(tx, actorId, kind, idempotencyKey, request, {
        id: current.id,
      });
      return find(tx, current.id);
    });
  }
  update(actorId: UserId, input: UpdateIssue) {
    return this.mutate(actorId, input, "issue.updated", async (tx, current) => {
      await validateProperties(
        tx,
        current.organisationId,
        input,
        current.assigneeId,
      );
      await saveScope(tx, current, input.scope);
      const { issueId, expectedVersion, idempotencyKey, scope, ...values } =
        input;
      await tx
        .update(issue)
        .set({
          ...values,
          scope: scope.kind,
          version: current.version + 1,
          updatedAt: new Date(),
        })
        .where(eq(issue.id, current.id));
      await recordEvent(tx, actorId, current.organisationId, "issue.updated", {
        issueId: issueId,
        issueVersion: expectedVersion + 1,
        previousStatus: current.status,
        ...values,
      });
      if (current.status !== input.status)
        await recordEvent(
          tx,
          actorId,
          current.organisationId,
          "issue.status.changed",
          {
            issueId: issueId,
            issueVersion: expectedVersion + 1,
            from: current.status,
            to: input.status,
            tagIds: current.tagIds,
          },
        );
    });
  }
  setTags(actorId: UserId, input: SetIssueTags) {
    return this.mutate(
      actorId,
      input,
      "issue.tags.updated",
      async (tx, current) => {
        if (
          await saveTags(
            tx,
            actorId,
            current,
            input.tagIds,
            input.idempotencyKey,
            current.version + 1,
          )
        )
          await tx
            .update(issue)
            .set({ version: current.version + 1, updatedAt: new Date() })
            .where(eq(issue.id, current.id));
      },
    );
  }
  addComment(actorId: UserId, input: AddIssueComment) {
    return command(this.db, actorId, input.idempotencyKey, async (tx) => {
      const current = await find(tx, input.issueId);
      await writableWorkspace(tx, actorId, current.organisationId);
      const { idempotencyKey, ...request } = input,
        prior = await replayCommand(
          tx,
          actorId,
          "issue.comment",
          idempotencyKey,
          request,
        );
      const id = prior ? String(prior["id"]) : crypto.randomUUID();
      if (!prior) {
        await tx
          .insert(issueComment)
          .values({ id, ...request, authorId: actorId });
        await recordCommand(
          tx,
          actorId,
          "issue.comment",
          idempotencyKey,
          request,
          { id },
        );
        await recordEvent(
          tx,
          actorId,
          current.organisationId,
          "issue.commented",
          { issueId: current.id, commentId: id },
        );
      }
      const saved = (await comments(tx, input.issueId)).find(
        (v) => v.id === id,
      );
      if (!saved) throw new Error("Comment receipt missing");
      return saved;
    });
  }
}
