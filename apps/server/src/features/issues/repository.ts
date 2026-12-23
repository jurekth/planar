import { eq, desc } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { issue, issueTagChange } from "@newfront/db/schema/issue";
import type { Issue } from "@newfront/api";
import {
  IssueIdSchema,
  type UserId,
  type IssueId,
  type OrganisationId,
  type CreateIssue,
  type UpdateIssue,
  type AddIssueComment,
  type SetIssueTags,
} from "@newfront/domain";
import { workspaceAccess } from "../../lib/workspace-access";
import { ProductError } from "../../lib/authorization";
import { replayCommand, recordCommand } from "../../lib/commands";
import { command, writableWorkspace } from "../../lib/product-store";
import {
  commentOnIssue,
  createIssue,
  findIssue,
  issueComments,
  presentIssue,
  setIssueTags,
  updateIssue,
} from "./mutations";

type IssueCommand = {
  issueId: IssueId;
  expectedVersion: number;
  idempotencyKey: string;
};
/** People's issue commands: membership, command receipts, then the shared mutations. */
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
      ).map((row) => presentIssue(this.db, row)),
    );
  }
  async detail(actorId: UserId, id: IssueId) {
    const current = await findIssue(this.db, id);
    await workspaceAccess(this.db, actorId, current.organisationId);
    return {
      issue: current,
      comments: await issueComments(this.db, id),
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
      if (prior) return findIssue(tx, IssueIdSchema.parse(prior["id"]));
      const created = await createIssue(
        tx,
        { kind: "user", id: actorId },
        request,
        idempotencyKey,
      );
      await recordCommand(
        tx,
        actorId,
        "issue.create",
        idempotencyKey,
        request,
        { id: created.id },
      );
      return created;
    });
  }
  private mutate(
    actorId: UserId,
    input: IssueCommand,
    kind: string,
    run: (tx: Transaction, current: Issue) => Promise<Issue>,
  ) {
    return command(this.db, actorId, input.idempotencyKey, async (tx) => {
      const initial = await findIssue(tx, input.issueId);
      await writableWorkspace(tx, actorId, initial.organisationId);
      const current = await findIssue(tx, input.issueId),
        { idempotencyKey, ...request } = input;
      if (await replayCommand(tx, actorId, kind, idempotencyKey, request))
        return current;
      if (current.version !== input.expectedVersion)
        throw new ProductError("CONFLICT");
      const next = await run(tx, current);
      await recordCommand(tx, actorId, kind, idempotencyKey, request, {
        id: current.id,
      });
      return next;
    });
  }
  update(actorId: UserId, input: UpdateIssue) {
    const values = {
      title: input.title,
      description: input.description,
      acceptanceCriteria: input.acceptanceCriteria,
      status: input.status,
      assigneeId: input.assigneeId,
      delegateAgentId: input.delegateAgentId,
      projectIds: input.projectIds,
      scope: input.scope,
    };
    return this.mutate(actorId, input, "issue.updated", (tx, current) =>
      updateIssue(tx, { kind: "user", id: actorId }, current, values),
    );
  }
  setTags(actorId: UserId, input: SetIssueTags) {
    return this.mutate(actorId, input, "issue.tags.updated", (tx, current) =>
      setIssueTags(
        tx,
        { kind: "user", id: actorId },
        current,
        input.tagIds,
        input.idempotencyKey,
      ),
    );
  }
  addComment(actorId: UserId, input: AddIssueComment) {
    return command(this.db, actorId, input.idempotencyKey, async (tx) => {
      const current = await findIssue(tx, input.issueId);
      await writableWorkspace(tx, actorId, current.organisationId);
      const { idempotencyKey, ...request } = input,
        prior = await replayCommand(
          tx,
          actorId,
          "issue.comment",
          idempotencyKey,
          request,
        );
      const id = prior
        ? String(prior["id"])
        : await commentOnIssue(tx, { kind: "user", id: actorId }, current, {
            kind: request.kind,
            body: request.body,
          });
      if (!prior)
        await recordCommand(
          tx,
          actorId,
          "issue.comment",
          idempotencyKey,
          request,
          { id },
        );
      const saved = (await issueComments(tx, input.issueId)).find(
        (v) => v.id === id,
      );
      if (!saved) throw new Error("Comment receipt missing");
      return saved;
    });
  }
}
