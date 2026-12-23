import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import type { Transaction } from "@newfront/db";
import { workflowVersion } from "@newfront/db/schema/automation";
import {
  workflowRun,
  codeChange,
  codeChangeVersion,
} from "@newfront/db/schema/execution";
import { issue } from "@newfront/db/schema/issue";
import { repository } from "@newfront/db/schema/repository";
import {
  IssueIdSchema,
  OrganisationIdSchema,
  RunSnapshotSchema,
  WorkflowVersionSchema,
  mapReferences,
  matchesIssue,
  referenceKey,
  workflowParameters,
  workflowValuesProblems,
  type AgentDefinition,
  type OrganisationId,
  type ReferenceSnapshot,
  type RunOrigin,
  type RunState,
  type UserId,
  type WorkflowValue,
  type WorkflowValues,
} from "@newfront/domain";
import { CORE_VERSION } from "@newfront/runtime";
import { ProductError } from "../../lib/authorization";
import { recordEvent, type EventCause } from "../../lib/commands";
import { workspaceAccess } from "../../lib/workspace-access";
import { configurationProblems, items } from "../automation/service";
import {
  createIssue,
  findIssue,
  issueReference,
  issueSnapshot,
} from "../issues/mutations";

/**
 * Loop protection across trigger-created runs: a chain of runs started by
 * each other's effects stops at this depth, and at this many runs in total.
 */
export const MAX_CAUSAL_DEPTH = 8;
export const MAX_CHAIN_RUNS = 50;
const WAITING_FOR_CAPACITY = "Waiting for capacity";
/** States in which a run holds one of its capacity key's slots. */
const occupying = or(
  inArray(workflowRun.state, ["running", "waiting_on_human"]),
  and(eq(workflowRun.state, "pending"), isNull(workflowRun.blockReason)),
);

export type AdmissionRequest = {
  organisationId: OrganisationId;
  /** The member the run acts for; must be a writing member now and at every effect. */
  initiatorId: UserId;
  /** Audit actor of the admission: the member, or `trigger:{id}`. */
  auditActorId: string;
  origin: RunOrigin;
  /** The workflow, or the trigger whose workflow and limits apply. */
  configurationId: string;
  /** Manual starts name the version they showed; a different one is a conflict. */
  expectedVersionId: string | null;
  subject:
    | { kind: "issue"; issueId: string }
    | { kind: "create_issue"; title: string }
    | null;
  parameters: Record<string, WorkflowValue>;
  /** The event chain the run continues; manual starts begin a new one. */
  cause: {
    correlationId: string | null;
    causationEventId: string | null;
    causalDepth: number;
  };
};
export type Admission =
  | { kind: "admitted"; runId: string; queued: boolean }
  | {
      kind: "rejected";
      outcome: "rejected_loop" | "rejected_budget";
      reason: string;
    };

/**
 * Admission, inside the caller's transaction (which holds the workspace
 * lock): resolve and re-validate the version, check loop protection, pin the
 * subject and every input reference, compute effective policies, then insert
 * the run with its snapshot. A run within its capacity key's concurrency
 * limit commits `run.admitted`, which the dispatcher starts; otherwise it
 * waits as `pending` with a block reason until a slot is released.
 *
 * Invalid requests throw `ProductError`; loop and chain-budget limits are
 * typed rejections so trigger deliveries can record them.
 */
export async function admitRun(
  tx: Transaction,
  request: AdmissionRequest,
): Promise<Admission> {
  const { organisationId } = request;
  const access = await workspaceAccess(
    tx,
    request.initiatorId,
    organisationId,
    true,
  );
  if (access.role === "viewer") throw new ProductError("FORBIDDEN");
  const all = await items(tx, organisationId);
  const current = all.find((v) => v.id === request.configurationId);
  if (!current) throw new ProductError("NOT_FOUND");
  const d = current.definition;
  if (d.kind !== "workflow" && d.kind !== "trigger")
    throw new ProductError("CONFLICT");
  if (
    d.kind === "trigger" &&
    d.target.kind === "event_issue" &&
    !request.subject
  )
    throw new ProductError("CONFLICT");
  const workflowId = d.kind === "workflow" ? current.id : d.workflowId;
  const [row] = await tx
    .select()
    .from(workflowVersion)
    .where(
      and(
        eq(workflowVersion.workflowId, workflowId),
        eq(workflowVersion.organisationId, organisationId),
        ...(d.kind === "trigger" && d.versionId
          ? [eq(workflowVersion.id, d.versionId)]
          : []),
      ),
    )
    .orderBy(desc(workflowVersion.number))
    .limit(1);
  if (
    !row ||
    (request.expectedVersionId && row.id !== request.expectedVersionId)
  )
    throw new ProductError("CONFLICT");
  const version = WorkflowVersionSchema.parse(row);
  const graph = version.definition.graph;
  const parameters = workflowParameters(graph);
  if (workflowValuesProblems(parameters, request.parameters, "identity").length)
    throw new ProductError("CONFLICT");
  if (
    (await configurationProblems(tx, organisationId, version.definition, all))
      .length
  )
    throw new ProductError("CONFLICT");

  const causalDepth = request.cause.causalDepth;
  if (causalDepth > MAX_CAUSAL_DEPTH)
    return {
      kind: "rejected",
      outcome: "rejected_loop",
      reason: `The run chain is more than ${MAX_CAUSAL_DEPTH} triggers deep`,
    };
  if (request.cause.correlationId) {
    const [chain] = await tx
      .select({ runs: count() })
      .from(workflowRun)
      .where(eq(workflowRun.correlationId, request.cause.correlationId));
    if ((chain?.runs ?? 0) >= MAX_CHAIN_RUNS)
      return {
        kind: "rejected",
        outcome: "rejected_budget",
        reason: `The run chain already started ${MAX_CHAIN_RUNS} runs`,
      };
  }

  const runId = crypto.randomUUID();
  const correlationId = request.cause.correlationId ?? runId;
  const chain: EventCause = { correlationId, causationId: runId, causalDepth };
  const references = new Map<string, ReferenceSnapshot>();
  const pin = pinner(tx, organisationId, all, references);
  const pinned: WorkflowValues = {};
  for (const parameter of parameters)
    pinned[parameter.name] = await mapReferences(
      parameter.type,
      request.parameters[parameter.name]!,
      pin,
    );
  const subjectIssue =
    request.subject?.kind === "issue"
      ? await findIssue(tx, IssueIdSchema.parse(request.subject.issueId))
      : request.subject?.kind === "create_issue"
        ? // The trigger's configured issue creation is the run's first effect,
          // committed with its admission so the run never lacks its subject.
          await createIssue(
            tx,
            {
              kind: "workflow",
              runId,
              initiatorId: request.initiatorId,
              cause: chain,
            },
            {
              organisationId,
              title: request.subject.title,
              description: "",
              acceptanceCriteria: "",
              status: "backlog",
              assigneeId: null,
              delegateAgentId: null,
              projectIds: [],
              scope: { kind: "workspace" },
              tagIds: [],
            },
            crypto.randomUUID(),
          )
        : null;
  if (subjectIssue && subjectIssue.organisationId !== organisationId)
    throw new ProductError("FORBIDDEN");
  if (subjectIssue) {
    const snapshot = issueSnapshot(subjectIssue);
    references.set(snapshot.key, snapshot);
  }
  const agents: Record<string, AgentDefinition> = {};
  for (const node of graph.nodes)
    if (node.kind === "agent") {
      const agent = all.find((v) => v.id === node.agentId)?.definition;
      if (agent?.kind !== "agent") throw new ProductError("CONFLICT");
      agents[node.agentId] = agent;
    }
  // Policies are matched against the pinned issue; without one, every
  // workspace policy applies so a run cannot evade policy by omitting it.
  const effectivePolicies = all.flatMap((v) =>
    v.definition.kind === "policy" &&
    (!subjectIssue || matchesIssue(v.definition.filter, subjectIssue))
      ? [
          {
            policyId: v.id,
            checkpointKinds: v.definition.checkpointKinds,
            approverIds: v.definition.approverIds,
          },
        ]
      : [],
  );
  const limits = d.kind === "trigger" ? d.limits : version.definition.limits;
  const snapshot = RunSnapshotSchema.parse({
    input: pinned,
    subject: subjectIssue ? issueReference(subjectIssue) : null,
    references: [...references.values()],
    agents,
    effectivePolicies,
    // Repository write sets are pinned once agents can write code (stage 3).
    resources: [],
    limits: {
      budgetUsd: limits.budgetUsd,
      timeoutSeconds: limits.timeoutSeconds,
      retryAttempts: limits.retryAttempts,
      concurrency: limits.concurrency,
      maxCausalDepth: MAX_CAUSAL_DEPTH,
      maxRuns: MAX_CHAIN_RUNS,
    },
  });
  const capacityKey = `${d.kind}:${current.id}`;
  await lockCapacity(tx, capacityKey);
  const queued = (await occupied(tx, capacityKey)) >= limits.concurrency;
  await tx.insert(workflowRun).values({
    id: runId,
    organisationId,
    issueId: subjectIssue?.id ?? null,
    issueVersion: subjectIssue?.version ?? null,
    versionId: version.id,
    state: "pending",
    blockReason: queued ? WAITING_FOR_CAPACITY : null,
    capacityKey,
    origin: request.origin,
    coreVersion: CORE_VERSION,
    snapshot,
    correlationId,
    causationEventId: request.cause.causationEventId,
    causalDepth,
  });
  await recordEvent(
    tx,
    request.auditActorId,
    organisationId,
    queued ? "run.queued" : "run.admitted",
    {
      runId,
      workflowId,
      versionId: version.id,
      issueId: subjectIssue?.id ?? null,
    },
    { cause: chain },
  );
  return { kind: "admitted", runId, queued };
}

/**
 * Records that a run reached a final state and hands its capacity slot to
 * the oldest waiting run with the same key. Called once, in the transaction
 * that commits the final state. `run.succeeded` and `run.failed` carry the
 * run's chain so run-finished triggers continue it.
 */
export async function settleRun(
  tx: Transaction,
  run: Pick<
    typeof workflowRun.$inferSelect,
    | "id"
    | "organisationId"
    | "issueId"
    | "versionId"
    | "capacityKey"
    | "correlationId"
    | "causalDepth"
  >,
  state: Extract<RunState, "succeeded" | "failed" | "canceled" | "skipped">,
) {
  const [subject] = run.issueId
    ? await tx
        .select({ version: issue.version })
        .from(issue)
        .where(eq(issue.id, run.issueId))
    : [];
  await recordEvent(
    tx,
    `workflow:${run.id}`,
    OrganisationIdSchema.parse(run.organisationId),
    `run.${state}`,
    {
      runId: run.id,
      versionId: run.versionId,
      issueId: run.issueId,
      issueVersion: subject?.version ?? null,
    },
    {
      cause: {
        correlationId: run.correlationId,
        causationId: run.id,
        causalDepth: run.causalDepth,
      },
    },
  );
  await promoteWaitingRuns(tx, run.capacityKey);
}

/** Starts waiting runs, oldest first, while their key has free slots. */
async function promoteWaitingRuns(tx: Transaction, capacityKey: string) {
  await lockCapacity(tx, capacityKey);
  const waiting = await tx
    .select()
    .from(workflowRun)
    .where(
      and(
        eq(workflowRun.capacityKey, capacityKey),
        eq(workflowRun.state, "pending"),
        isNotNull(workflowRun.blockReason),
      ),
    )
    .orderBy(asc(workflowRun.createdAt), asc(workflowRun.id));
  let active = await occupied(tx, capacityKey);
  for (const run of waiting) {
    if (active >= RunSnapshotSchema.parse(run.snapshot).limits.concurrency)
      break;
    await tx
      .update(workflowRun)
      .set({ blockReason: null, updatedAt: new Date() })
      .where(eq(workflowRun.id, run.id));
    await recordEvent(
      tx,
      `workflow:${run.id}`,
      OrganisationIdSchema.parse(run.organisationId),
      "run.admitted",
      { runId: run.id, versionId: run.versionId, issueId: run.issueId },
      {
        cause: {
          correlationId: run.correlationId,
          causationId: run.id,
          causalDepth: run.causalDepth,
        },
      },
    );
    active++;
  }
}

/** Serializes admission and release for one capacity key. */
async function lockCapacity(tx: Transaction, capacityKey: string) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`capacity:${capacityKey}`},0))`,
  );
}
async function occupied(tx: Transaction, capacityKey: string) {
  const [row] = await tx
    .select({ runs: count() })
    .from(workflowRun)
    .where(and(eq(workflowRun.capacityKey, capacityKey), occupying));
  return row?.runs ?? 0;
}

/** Pins identity references to their current versions inside the workspace, collecting snapshots. */
function pinner(
  tx: Transaction,
  organisationId: OrganisationId,
  all: Awaited<ReturnType<typeof items>>,
  references: Map<string, ReferenceSnapshot>,
) {
  return async (kind: string, ref: { id: string }): Promise<WorkflowValue> => {
    const keep = (
      value: Parameters<typeof referenceKey>[0],
      fields: ReferenceSnapshot["fields"],
    ) => {
      references.set(referenceKey(value), { key: referenceKey(value), fields });
      return value as WorkflowValue;
    };
    switch (kind) {
      case "issue": {
        const current = await findIssue(tx, IssueIdSchema.parse(ref.id));
        if (current.organisationId !== organisationId)
          throw new ProductError("FORBIDDEN");
        const snapshot = issueSnapshot(current);
        references.set(snapshot.key, snapshot);
        return issueReference(current);
      }
      case "project":
      case "agent": {
        const item = all.find((v) => v.id === ref.id);
        if (item?.definition.kind !== kind) throw new ProductError("FORBIDDEN");
        return kind === "project"
          ? keep(
              { kind: "project", id: item.id, revision: item.revision },
              { name: item.definition.name, revision: item.revision },
            )
          : keep(
              { kind: "agent", id: item.id },
              { name: item.definition.name },
            );
      }
      case "repository": {
        const [row] = await tx
          .select({ id: repository.id, name: repository.name })
          .from(repository)
          .where(
            and(
              eq(repository.id, ref.id),
              eq(repository.organisationId, organisationId),
            ),
          );
        if (!row) throw new ProductError("FORBIDDEN");
        return keep({ kind: "repository", id: row.id }, { name: row.name });
      }
      case "code_change": {
        const [change] = await tx
          .select()
          .from(codeChange)
          .where(
            and(
              eq(codeChange.id, ref.id),
              eq(codeChange.organisationId, organisationId),
            ),
          );
        if (!change) throw new ProductError("FORBIDDEN");
        const [latest] = await tx
          .select()
          .from(codeChangeVersion)
          .where(eq(codeChangeVersion.codeChangeId, change.id))
          .orderBy(desc(codeChangeVersion.version))
          .limit(1);
        const [repo] = await tx
          .select({ name: repository.name })
          .from(repository)
          .where(eq(repository.id, change.repositoryId));
        if (!latest || !repo) throw new ProductError("CONFLICT");
        return keep(
          {
            kind: "code_change",
            id: change.id,
            repositoryId: change.repositoryId,
            baseRevision: latest.baseRevision,
            headRevision: latest.headRevision,
          },
          {
            repository: repo.name,
            title: change.title,
            state: change.state,
            baseRevision: latest.baseRevision,
            headRevision: latest.headRevision,
          },
        );
      }
      default:
        throw new ProductError("CONFLICT");
    }
  };
}
