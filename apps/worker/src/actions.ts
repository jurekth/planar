import { and, eq } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { effectReceipt, workflowRun } from "@newfront/db/schema/execution";
import {
  IssueIdSchema,
  IssueStatusSchema,
  OrganisationIdSchema,
  UserIdSchema,
  type Action,
  type ReferenceSnapshot,
  type WorkflowValue,
} from "@newfront/domain";
import type { ActionRequest, ActivityOutcome } from "@newfront/runtime";
import {
  ProductError,
  commentOnIssue,
  createIssue,
  findIssue,
  issueReference,
  issueSnapshot,
  issueSnapshotAt,
  lockWorkspace,
  setIssueTags,
  updateIssue,
  workspaceAccess,
  workspaceConfiguration,
  type IssueWriter,
} from "@newfront/server/product";
import type {
  ActivityContext,
  CiRunner,
  Notifier,
  WebhookSender,
} from "./ports";
import { unsupported } from "./adapters/log-effects";

type IssueRef = { kind: "issue"; id: string; version: number };
type Committed = {
  outputs: Record<string, WorkflowValue>;
  references: ReferenceSnapshot[];
};
const succeeded = (
  committed: Committed,
  simulated = false,
): ActivityOutcome => ({
  outcome: "success",
  outputs: committed.outputs,
  usage: null,
  reason: null,
  prompt: null,
  references: committed.references,
  simulated,
});
const failed = (reason: string): ActivityOutcome => ({
  outcome: "failure",
  outputs: {},
  usage: null,
  reason,
  prompt: null,
  references: [],
  simulated: false,
});
/** Product rule violations are typed attempt failures, not infrastructure errors. */
function productFailure(error: unknown): ActivityOutcome {
  if (error instanceof ProductError)
    return failed(
      error.code === "CONFLICT"
        ? "conflict: the issue changed or the change is invalid"
        : error.code.toLowerCase(),
    );
  throw error;
}

/**
 * Applies Action effects. Each effect commits atomically with its effect
 * receipt, so a Temporal retry with the same idempotency key returns the
 * recorded result instead of applying twice.
 */
export class Actions {
  constructor(
    private readonly db: Db,
    private readonly notifier: Notifier,
    private readonly webhooks: WebhookSender,
    private readonly ci: CiRunner,
  ) {}

  async run(
    ctx: ActivityContext,
    request: ActionRequest,
  ): Promise<ActivityOutcome> {
    const prior = await this.receipt(this.db, ctx.idempotencyKey);
    if (prior?.status === "succeeded" && prior.result)
      return prior.result as unknown as ActivityOutcome;
    try {
      await this.authorize(this.db, ctx);
    } catch (error) {
      return productFailure(error);
    }
    const action = request.action;
    switch (action.kind) {
      case "create_issues":
        return this.createIssues(ctx, request.params["proposals"]);
      case "notify":
        return this.simulatedEffect(
          ctx,
          action,
          async () => {
            await this.notifier.notify(ctx, {
              userIds: action.userIds,
              body: String(request.params["message"] ?? ""),
            });
          },
          this.notifier.simulated,
        );
      case "webhook":
        return this.simulatedEffect(
          ctx,
          action,
          async () => {
            await this.webhooks.send(ctx, {
              url: action.url,
              payload: { runId: ctx.runId, organisationId: ctx.organisationId },
            });
          },
          this.webhooks.simulated,
        );
      case "ci":
        return this.ci.run(ctx, action.repositoryId ?? "");
      case "open_pr":
      case "update_pr":
      case "merge":
        return unsupported("Code changes arrive in a later stage");
      default:
        return this.issueEffect(ctx, action, request.params);
    }
  }

  /** The run must still be active and its initiator a writing member of the workspace. */
  private async authorize(db: Db | Transaction, ctx: ActivityContext) {
    const [run] = await db
      .select({ state: workflowRun.state })
      .from(workflowRun)
      .where(
        and(
          eq(workflowRun.id, ctx.runId),
          eq(workflowRun.organisationId, ctx.organisationId),
        ),
      );
    if (!run || !["pending", "running", "waiting_on_human"].includes(run.state))
      throw new ProductError("CONFLICT");
    const access = await workspaceAccess(
      db,
      UserIdSchema.parse(ctx.initiatorId),
      OrganisationIdSchema.parse(ctx.organisationId),
    );
    if (access.role === "viewer") throw new ProductError("FORBIDDEN");
  }
  private async receipt(db: Db | Transaction, key: string) {
    const [row] = await db
      .select()
      .from(effectReceipt)
      .where(eq(effectReceipt.idempotencyKey, key));
    return row;
  }
  private async record(
    tx: Transaction,
    ctx: ActivityContext,
    key: string,
    kind: string,
    request: Record<string, unknown>,
    status: "succeeded" | "failed",
    result: Record<string, unknown>,
    simulated: boolean,
  ) {
    await tx
      .insert(effectReceipt)
      .values({
        idempotencyKey: key,
        organisationId: ctx.organisationId,
        runId: ctx.runId,
        kind,
        status,
        request,
        result,
        simulated,
      })
      .onConflictDoUpdate({
        target: effectReceipt.idempotencyKey,
        set: { status, result, updatedAt: new Date() },
      });
  }
  private writer(ctx: ActivityContext): IssueWriter {
    return {
      kind: "workflow",
      runId: ctx.runId,
      initiatorId: UserIdSchema.parse(ctx.initiatorId),
      cause: ctx.cause,
    };
  }

  /** One issue effect in one transaction with its receipt. Stale expected versions are conflicts. */
  private async issueEffect(
    ctx: ActivityContext,
    action: Exclude<
      Action,
      {
        kind:
          | "create_issues"
          | "notify"
          | "webhook"
          | "ci"
          | "open_pr"
          | "update_pr"
          | "merge";
      }
    >,
    params: Record<string, WorkflowValue>,
  ): Promise<ActivityOutcome> {
    const target = params["issue"] as IssueRef | undefined;
    if (!target) return failed("The Action has no issue");
    try {
      return await this.db.transaction(async (tx) => {
        const organisationId = OrganisationIdSchema.parse(ctx.organisationId);
        await lockWorkspace(tx, organisationId);
        const prior = await this.receipt(tx, ctx.idempotencyKey);
        if (prior?.status === "succeeded" && prior.result)
          return prior.result as unknown as ActivityOutcome;
        const current = await findIssue(tx, IssueIdSchema.parse(target.id));
        if (current.organisationId !== organisationId)
          throw new ProductError("FORBIDDEN");
        // Comments do not change content, so they never conflict on version.
        if (action.kind !== "comment" && current.version !== target.version)
          return failed(
            `conflict: expected version ${target.version}, found ${current.version}`,
          );
        const writer = this.writer(ctx);
        const content = {
          title: current.title,
          description: current.description,
          acceptanceCriteria: current.acceptanceCriteria,
          status: current.status,
          assigneeId: current.assigneeId,
          delegateAgentId: current.delegateAgentId,
          projectIds: current.projectIds,
          scope: current.scope,
        };
        let next = current;
        switch (action.kind) {
          case "add_tags":
          case "remove_tags": {
            const tagIds = params["tagIds"] as string[];
            next = await setIssueTags(
              tx,
              writer,
              current,
              action.kind === "add_tags"
                ? await withExclusiveReplacement(
                    tx,
                    organisationId,
                    current.tagIds,
                    tagIds,
                  )
                : current.tagIds.filter((id) => !tagIds.includes(id)),
              crypto.randomUUID(),
            );
            break;
          }
          case "set_status": {
            const status = IssueStatusSchema.safeParse(params["status"]);
            if (!status.success)
              return failed(`invalid status ${String(params["status"])}`);
            next = await updateIssue(tx, writer, current, {
              ...content,
              status: status.data,
            });
            break;
          }
          case "assign":
            next = await updateIssue(tx, writer, current, {
              ...content,
              assigneeId: action.userId,
            });
            break;
          case "delegate":
            next = await updateIssue(tx, writer, current, {
              ...content,
              delegateAgentId: action.agentId,
            });
            break;
          case "update_issue": {
            const proposal = params["proposal"] as {
              title: string;
              description: string;
            };
            next = await updateIssue(tx, writer, current, {
              ...content,
              title: proposal.title,
              description: proposal.description,
            });
            break;
          }
          case "comment":
            await commentOnIssue(tx, writer, current, {
              kind: "comment",
              body: String(params["body"]),
            });
            break;
        }
        const outcome = succeeded({
          outputs: { issue: issueReference(next) },
          references: [issueSnapshot(next)],
        });
        await this.record(
          tx,
          ctx,
          ctx.idempotencyKey,
          action.kind,
          { params },
          "succeeded",
          outcome as unknown as Record<string, unknown>,
          false,
        );
        return outcome;
      });
    } catch (error) {
      return productFailure(error);
    }
  }

  /**
   * Batch creation: one transaction per item, each with its own receipt
   * (`{key}/item:{i}`), so a retry applies only the missing items. Success
   * only when every item applied; the partial result stays on the receipt.
   */
  private async createIssues(
    ctx: ActivityContext,
    value: WorkflowValue | undefined,
  ): Promise<ActivityOutcome> {
    const proposals = (value ?? []) as {
      title: string;
      description: string;
      tagIds: string[];
    }[];
    const organisationId = OrganisationIdSchema.parse(ctx.organisationId);
    const applied: IssueRef[] = [];
    const references: ReferenceSnapshot[] = [];
    const failures: { index: number; reason: string }[] = [];
    for (const [index, proposal] of proposals.entries()) {
      const key = `${ctx.idempotencyKey}/item:${index}`;
      try {
        const ref = await this.db.transaction(async (tx) => {
          await lockWorkspace(tx, organisationId);
          const prior = await this.receipt(tx, key);
          if (prior?.status === "succeeded" && prior.result)
            return prior.result["issue"] as IssueRef;
          const created = await createIssue(
            tx,
            this.writer(ctx),
            {
              organisationId,
              title: proposal.title.trim().slice(0, 200) || "Untitled",
              description: proposal.description,
              acceptanceCriteria: "",
              status: "backlog",
              assigneeId: null,
              delegateAgentId: null,
              projectIds: [],
              scope: { kind: "workspace" },
              tagIds: [...new Set(proposal.tagIds)],
            },
            crypto.randomUUID(),
          );
          const issue = issueReference(created);
          await this.record(
            tx,
            ctx,
            key,
            "create_issue",
            { proposal },
            "succeeded",
            { issue },
            false,
          );
          return issue;
        });
        applied.push(ref);
        const snapshot = await issueSnapshotAt(
          this.db,
          organisationId,
          ref.id,
          ref.version,
        );
        if (snapshot) references.push(snapshot);
      } catch (error) {
        if (!(error instanceof ProductError)) throw error;
        failures.push({ index, reason: error.code.toLowerCase() });
      }
    }
    const outcome = failures.length
      ? failed(
          `${failures.length} of ${proposals.length} issues could not be created`,
        )
      : succeeded({ outputs: { issues: applied }, references });
    await this.db.transaction((tx) =>
      this.record(
        tx,
        ctx,
        ctx.idempotencyKey,
        "create_issues",
        { count: proposals.length },
        failures.length ? "failed" : "succeeded",
        failures.length
          ? { applied, failed: failures }
          : (outcome as unknown as Record<string, unknown>),
        false,
      ),
    );
    return outcome;
  }

  private async simulatedEffect(
    ctx: ActivityContext,
    action: Action,
    deliver: () => Promise<void>,
    simulated: boolean,
  ): Promise<ActivityOutcome> {
    await deliver();
    const outcome = succeeded({ outputs: {}, references: [] }, simulated);
    await this.db.transaction((tx) =>
      this.record(
        tx,
        ctx,
        ctx.idempotencyKey,
        action.kind,
        {},
        "succeeded",
        outcome as unknown as Record<string, unknown>,
        simulated,
      ),
    );
    return outcome;
  }
}

/** Adding a tag from an exclusive group replaces the group's current tag. */
async function withExclusiveReplacement(
  tx: Transaction,
  organisationId: ReturnType<typeof OrganisationIdSchema.parse>,
  current: string[],
  added: string[],
) {
  const all = await workspaceConfiguration(tx, organisationId);
  const exclusiveGroup = (tagId: string) => {
    const tag = all.find((v) => v.id === tagId)?.definition;
    if (tag?.kind !== "tag" || !tag.groupId) return null;
    const group = all.find((v) => v.id === tag.groupId)?.definition;
    return group?.kind === "tag_group" && group.exclusive ? tag.groupId : null;
  };
  const replaced = new Set(added.map(exclusiveGroup).filter(Boolean));
  return [
    ...new Set([
      ...current.filter(
        (id) => !added.includes(id) && !replaced.has(exclusiveGroup(id)),
      ),
      ...added,
    ]),
  ];
}
