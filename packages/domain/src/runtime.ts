import { z } from "zod";
import { OrganisationIdSchema, RepositoryIdSchema, UserIdSchema } from "./ids";
import { CommitIdSchema } from "./git";
import { RunStateSchema, CheckpointKindSchema } from "./automation";
import { WorkflowValuesSchema } from "./workflow-values";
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
export const RunSnapshotSchema = z
  .object({
    input: WorkflowValuesSchema,
    tagIds: z.array(z.uuid()),
    effectivePolicies: z.array(
      z.object({
        policyId: z.uuid(),
        checkpointKinds: z.array(CheckpointKindSchema),
        approverIds: z.array(UserIdSchema),
      }),
    ),
    resources: z.array(
      z.object({ repoId: RepositoryIdSchema, baseRevision: CommitIdSchema }),
    ),
    limits: z.object({
      budgetUsd: z.number().nonnegative(),
      deadline: z.iso.datetime(),
      maxCausalDepth: z.number().int().positive(),
      maxRuns: z.number().int().positive(),
    }),
  })
  .strict();
export const WorkflowRunSchema = z.object({
  id: z.uuid(),
  organisationId: OrganisationIdSchema,
  issueId: z.uuid(),
  workflowId: z.uuid(),
  versionId: z.uuid(),
  state: RunStateSchema,
  origin: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("manual"), actorId: UserIdSchema }),
    z.object({
      kind: z.literal("trigger"),
      triggerId: z.uuid(),
      eventId: z.uuid(),
    }),
  ]),
  issueVersion: z.number().int().positive(),
  currentNodeId: z.uuid().nullable(),
  failureReason: z.string().nullable(),
  snapshot: RunSnapshotSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type WorkflowRun = z.infer<typeof WorkflowRunSchema>;
export const NodeAttemptSchema = z
  .object({
    id: z.uuid(),
    organisationId: OrganisationIdSchema,
    runId: z.uuid(),
    nodeId: z.uuid(),
    attempt: z.number().int().positive(),
    state: RunStateSchema,
    inputs: WorkflowValuesSchema,
    outputs: WorkflowValuesSchema.nullable(),
    failureReason: z.string().nullable(),
    usage: z
      .object({
        inputTokens: z.number().int().nonnegative(),
        outputTokens: z.number().int().nonnegative(),
        costUsd: z.number().nonnegative(),
      })
      .nullable(),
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
export const WorkflowCheckpointSchema = z.object({
  id: z.uuid(),
  organisationId: OrganisationIdSchema,
  runId: z.uuid(),
  nodeId: z.uuid(),
  kind: CheckpointKindSchema,
  requiredApproverIds: z.array(UserIdSchema),
  resultRevision: z.string().min(1),
  issueVersion: z.number().int().positive(),
  changeSet: ChangeSetSchema,
  prompt: z.string(),
  decision: z
    .enum(["approved", "changes_requested", "rejected", "input"])
    .nullable(),
  decidedBy: UserIdSchema.nullable(),
  decidedAt: z.date().nullable(),
});
export type WorkflowCheckpoint = z.infer<typeof WorkflowCheckpointSchema>;
