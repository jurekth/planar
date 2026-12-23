import { z } from "zod";
import { OrganisationIdSchema, RepositoryIdSchema, UserIdSchema } from "./ids";
import { CommitIdSchema } from "./git";
import {
  RunStateSchema,
  CheckpointKindSchema,
  AgentDefinitionSchema,
} from "./automation";
import {
  PinnedReferenceSchemas,
  ReferenceSnapshotSchema,
  WorkflowValuesSchema,
} from "./workflow-values";
export const RepositoryChangeSchema = z
  .object({
    repoId: RepositoryIdSchema,
    baseRevision: CommitIdSchema,
    revision: CommitIdSchema,
  })
  .strict();
export const ChangeSetSchema = z
  .array(RepositoryChangeSchema)
  .max(100)
  .refine(
    (v) => new Set(v.map((c) => c.repoId)).size === v.length,
    "Choose each repository once",
  );
export const EffectivePolicySchema = z
  .object({
    policyId: z.uuid(),
    checkpointKinds: z.array(CheckpointKindSchema),
    approverIds: z.array(UserIdSchema),
  })
  .strict();
export type EffectivePolicy = z.infer<typeof EffectivePolicySchema>;
export const RunLimitsSchema = z
  .object({
    budgetUsd: z.number().nonnegative(),
    timeoutSeconds: z.number().int().positive(),
    /** Fresh-session attempts for an agent step after infrastructure failures. */
    retryAttempts: z.number().int().positive(),
    /** Active runs allowed per capacity key (trigger, or workflow for manual starts). */
    concurrency: z.number().int().positive(),
    maxCausalDepth: z.number().int().positive(),
    maxRuns: z.number().int().positive(),
  })
  .strict();
/** Everything a run needs that admission fixed; execution never re-reads "latest". */
export const RunSnapshotSchema = z
  .object({
    /** Start parameters with every reference pinned to a version. */
    input: WorkflowValuesSchema,
    /** The issue the run works on, pinned at admission, if any. */
    subject: PinnedReferenceSchemas.issue.nullable(),
    /** Typed fields of every pinned reference in the input and subject. */
    references: z.array(ReferenceSnapshotSchema),
    /** Agent definitions the workflow uses, as they were at admission. */
    agents: z.record(z.uuid(), AgentDefinitionSchema),
    effectivePolicies: z.array(EffectivePolicySchema),
    resources: z.array(
      z.object({ repoId: RepositoryIdSchema, baseRevision: CommitIdSchema }),
    ),
    limits: RunLimitsSchema,
  })
  .strict();
export type RunSnapshot = z.infer<typeof RunSnapshotSchema>;
export const RunOriginSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("manual"), actorId: UserIdSchema }),
  z.object({
    kind: z.literal("trigger"),
    triggerId: z.uuid(),
    eventId: z.uuid(),
    /** The trigger owner the run acts for; re-checked before every shared effect. */
    actorId: UserIdSchema,
  }),
]);
export type RunOrigin = z.infer<typeof RunOriginSchema>;
export const WorkflowRunSchema = z.object({
  id: z.uuid(),
  organisationId: OrganisationIdSchema,
  issueId: z.uuid().nullable(),
  workflowId: z.uuid(),
  versionId: z.uuid(),
  state: RunStateSchema,
  origin: RunOriginSchema,
  issueVersion: z.number().int().positive().nullable(),
  currentNodeId: z.uuid().nullable(),
  failureReason: z.string().nullable(),
  /** Why an admitted run has not started, e.g. waiting for capacity. */
  blockReason: z.string().nullable(),
  /** The declared workflow result, set when a succeeded End is reached. */
  result: WorkflowValuesSchema.nullable(),
  coreVersion: z.number().int().positive(),
  spendUsd: z.number().nonnegative(),
  snapshot: RunSnapshotSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type WorkflowRun = z.infer<typeof WorkflowRunSchema>;
export const UsageSchema = z
  .object({
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
    costUsd: z.number().nonnegative(),
  })
  .strict();
export type Usage = z.infer<typeof UsageSchema>;
export const CandidateSchema = z
  .object({
    repositoryId: RepositoryIdSchema,
    baseRevision: CommitIdSchema,
    revision: CommitIdSchema,
  })
  .strict();
export type Candidate = z.infer<typeof CandidateSchema>;
export const NodeAttemptSchema = z
  .object({
    id: z.uuid(),
    organisationId: OrganisationIdSchema,
    runId: z.uuid(),
    nodeId: z.uuid(),
    /** Distinguishes repeated activations of one step (loops, iterations). */
    activationId: z.string().min(1),
    attempt: z.number().int().positive(),
    idempotencyKey: z.string().min(1),
    state: RunStateSchema,
    inputs: WorkflowValuesSchema,
    outputs: WorkflowValuesSchema.nullable(),
    failureReason: z.string().nullable(),
    usage: UsageSchema.nullable(),
    /** Produced by a simulated adapter; never real agent work or a real effect. */
    simulated: z.boolean(),
    transcriptRef: z.string().nullable(),
    candidates: z.array(CandidateSchema),
    startedAt: z.date().nullable(),
    finishedAt: z.date().nullable(),
  })
  .refine(
    (attempt) => attempt.state === "succeeded" || attempt.outputs === null,
    {
      path: ["outputs"],
      message: "Only a successful attempt can expose outputs",
    },
  );
export type NodeAttempt = z.infer<typeof NodeAttemptSchema>;
export const CheckpointDecisionSchema = z.enum([
  "approved",
  "changes_requested",
  "rejected",
  "input",
]);
export type CheckpointDecision = z.infer<typeof CheckpointDecisionSchema>;
export const WorkflowCheckpointSchema = z.object({
  id: z.uuid(),
  organisationId: OrganisationIdSchema,
  runId: z.uuid(),
  nodeId: z.uuid(),
  kind: CheckpointKindSchema,
  requiredApproverIds: z.array(UserIdSchema),
  /** Content hash of `guarded`; a decision applies only to this exact content. */
  resultRevision: z.string().min(1),
  /** The values under review, exactly as hashed. */
  guarded: WorkflowValuesSchema,
  prompt: z.string(),
  decision: CheckpointDecisionSchema.nullable(),
  decisionBody: z.string().nullable(),
  decidedBy: UserIdSchema.nullable(),
  decidedAt: z.date().nullable(),
  /** Set when the guarded content changed after the decision, reopening review. */
  invalidatedAt: z.date().nullable(),
  /** Set when the run ended before anyone decided. */
  closedAt: z.date().nullable(),
  createdAt: z.date(),
});
export type WorkflowCheckpoint = z.infer<typeof WorkflowCheckpointSchema>;
export const EffectReceiptSchema = z.object({
  idempotencyKey: z.string(),
  runId: z.uuid(),
  kind: z.string(),
  status: z.enum(["requested", "succeeded", "failed", "uncertain"]),
  result: z.record(z.string(), z.unknown()).nullable(),
  simulated: z.boolean(),
  createdAt: z.date(),
});
export type EffectReceipt = z.infer<typeof EffectReceiptSchema>;
export const RunLogEntrySchema = z.object({
  runId: z.uuid(),
  attemptId: z.uuid().nullable(),
  seq: z.number().int().nonnegative(),
  kind: z.string(),
  payload: z.record(z.string(), z.unknown()),
  createdAt: z.date(),
});
export type RunLogEntry = z.infer<typeof RunLogEntrySchema>;
