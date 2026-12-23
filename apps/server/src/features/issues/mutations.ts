import { and, eq, asc, getTableColumns } from "drizzle-orm";
import type { Transaction } from "@newfront/db";
import {
  issue,
  issueComment,
  issueRepository,
  issueTag,
  issueTagChange,
  issueVersion,
} from "@newfront/db/schema/issue";
import { configuration } from "@newfront/db/schema/automation";
import { user } from "@newfront/db/schema/auth";
import { issueSchema, issueCommentSchema, type Issue } from "@newfront/api";
import {
  IssueIdSchema,
  referenceKey,
  type UserId,
  type IssueId,
  type OrganisationId,
  type IssueScope,
  type ReferenceSnapshot,
  type CreateIssue,
  type UpdateIssue,
} from "@newfront/domain";
import { workspaceAccess } from "../../lib/workspace-access";
import { ProductError } from "../../lib/authorization";
import { recordEvent, type EventCause } from "../../lib/commands";
import { selectedSources, type Reader } from "../../lib/product-store";

/**
 * Who commits an issue change. People act for themselves; a workflow Action
 * acts as `workflow:{runId}` on behalf of the run's initiator, who must still
 * be a writing member when the effect applies. Workflow changes carry the
 * run's causal chain into the events they emit.
 */
export type IssueWriter =
  | { kind: "user"; id: UserId }
  | { kind: "workflow"; runId: string; initiatorId: UserId; cause: EventCause };
const auditActor = (w: IssueWriter) =>
  w.kind === "user" ? w.id : `workflow:${w.runId}`;
const eventCause = (w: IssueWriter) => ({
  cause: w.kind === "workflow" ? w.cause : null,
});
/** The member recorded as author or creator. */
const author = (w: IssueWriter) => (w.kind === "user" ? w.id : w.initiatorId);

export async function presentIssue(db: Reader, row: typeof issue.$inferSelect) {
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
export async function findIssue(db: Reader, id: IssueId) {
  const [row] = await db.select().from(issue).where(eq(issue.id, id));
  if (!row) throw new ProductError("FORBIDDEN");
  return presentIssue(db, row);
}
export async function issueComments(db: Reader, id: IssueId) {
  return (
    await db
      .select({ ...getTableColumns(issueComment), authorName: user.name })
      .from(issueComment)
      .innerJoin(user, eq(user.id, issueComment.authorId))
      .where(eq(issueComment.issueId, id))
      .orderBy(asc(issueComment.createdAt), issueComment.id)
  ).map((v) => issueCommentSchema.parse(v));
}

/** The pinned reference to an issue's current version. */
export const issueReference = (current: Issue) => ({
  kind: "issue" as const,
  id: current.id,
  version: current.version,
});
/** Typed reference fields of one issue version (see `referenceFields.issue`). */
export function issueSnapshot(current: Issue): ReferenceSnapshot {
  return {
    key: referenceKey(issueReference(current)),
    fields: {
      title: current.title,
      status: current.status,
      tags: current.tagIds,
      assignee: current.assigneeId ?? "",
      projects: current.projectIds,
      version: current.version,
    },
  };
}
/** Snapshot of an exact earlier version, from history. */
export async function issueSnapshotAt(
  db: Reader,
  organisationId: OrganisationId,
  id: string,
  version: number,
): Promise<ReferenceSnapshot | null> {
  const [at] = await db
    .select()
    .from(issueVersion)
    .where(
      and(
        eq(issueVersion.issueId, id),
        eq(issueVersion.version, version),
        eq(issueVersion.organisationId, organisationId),
      ),
    );
  return at
    ? {
        key: referenceKey({ kind: "issue", id, version }),
        fields: {
          title: at.title,
          status: at.status,
          tags: at.tagIds,
          assignee: at.assigneeId ?? "",
          projects: at.projectIds,
          version,
        },
      }
    : null;
}
/** Writes the immutable history row for the issue's current version. */
async function recordVersion(tx: Transaction, id: IssueId) {
  const current = await findIssue(tx, id);
  await tx.insert(issueVersion).values({
    issueId: current.id,
    organisationId: current.organisationId,
    version: current.version,
    title: current.title,
    description: current.description,
    acceptanceCriteria: current.acceptanceCriteria,
    status: current.status,
    assigneeId: current.assigneeId,
    delegateAgentId: current.delegateAgentId,
    projectIds: current.projectIds,
    tagIds: current.tagIds,
  });
  return current;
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
  writer: IssueWriter,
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
  const source = writer.kind === "user" ? "human" : "workflow";
  const runId = writer.kind === "workflow" ? writer.runId : null;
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
        source,
        actorId: auditActor(writer),
        runId,
        issueVersion: version,
      });
      await recordEvent(
        tx,
        auditActor(writer),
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
          source,
          actorId: auditActor(writer),
          runId,
        },
        eventCause(writer),
      );
    }
  return true;
}

export type CreateIssueValues = Omit<CreateIssue, "idempotencyKey">;
/** Creates an issue at version 1. The caller owns authorization and idempotency. */
export async function createIssue(
  tx: Transaction,
  writer: IssueWriter,
  request: CreateIssueValues,
  mutationId: string,
) {
  await validateProperties(tx, request.organisationId, request);
  const id = IssueIdSchema.parse(crypto.randomUUID());
  const { scope, tagIds, ...values } = request;
  await tx
    .insert(issue)
    .values({ ...values, id, scope: scope.kind, createdBy: author(writer) });
  await saveScope(tx, { id, organisationId: request.organisationId }, scope);
  await saveTags(tx, writer, await findIssue(tx, id), tagIds, mutationId, 1);
  await recordEvent(
    tx,
    auditActor(writer),
    request.organisationId,
    "issue.created",
    {
      issueId: id,
      issueVersion: 1,
      ...request,
    },
    eventCause(writer),
  );
  return recordVersion(tx, id);
}
export type UpdateIssueValues = Omit<
  UpdateIssue,
  "issueId" | "expectedVersion" | "idempotencyKey"
>;
/** Replaces the issue's content as the next version. The caller checked the expected version. */
export async function updateIssue(
  tx: Transaction,
  writer: IssueWriter,
  current: Issue,
  input: UpdateIssueValues,
) {
  await validateProperties(
    tx,
    current.organisationId,
    input,
    current.assigneeId,
  );
  await saveScope(tx, current, input.scope);
  const { scope, ...values } = input;
  const version = current.version + 1;
  await tx
    .update(issue)
    .set({ ...values, scope: scope.kind, version, updatedAt: new Date() })
    .where(eq(issue.id, current.id));
  await recordEvent(
    tx,
    auditActor(writer),
    current.organisationId,
    "issue.updated",
    {
      issueId: current.id,
      issueVersion: version,
      previousStatus: current.status,
      ...values,
    },
    eventCause(writer),
  );
  if (current.status !== input.status)
    await recordEvent(
      tx,
      auditActor(writer),
      current.organisationId,
      "issue.status.changed",
      {
        issueId: current.id,
        issueVersion: version,
        from: current.status,
        to: input.status,
        tagIds: current.tagIds,
      },
      eventCause(writer),
    );
  return recordVersion(tx, current.id);
}
/** Replaces the issue's tags; a real change creates the next version. */
export async function setIssueTags(
  tx: Transaction,
  writer: IssueWriter,
  current: Issue,
  tagIds: string[],
  mutationId: string,
) {
  if (
    await saveTags(tx, writer, current, tagIds, mutationId, current.version + 1)
  ) {
    await tx
      .update(issue)
      .set({ version: current.version + 1, updatedAt: new Date() })
      .where(eq(issue.id, current.id));
    return recordVersion(tx, current.id);
  }
  return current;
}
/** Adds a comment; comments do not change the issue version. */
export async function commentOnIssue(
  tx: Transaction,
  writer: IssueWriter,
  current: Issue,
  input: { kind: "comment" | "feedback"; body: string },
) {
  const id = crypto.randomUUID();
  await tx.insert(issueComment).values({
    id,
    issueId: current.id,
    ...input,
    authorId: author(writer),
    runId: writer.kind === "workflow" ? writer.runId : null,
  });
  await recordEvent(
    tx,
    auditActor(writer),
    current.organisationId,
    "issue.commented",
    {
      issueId: current.id,
      commentId: id,
    },
    eventCause(writer),
  );
  return id;
}
