import { z } from "zod";
import {
  OrganisationIdSchema,
  UserIdSchema,
  ExecutionCapabilitySchema,
  ExecutionCommandResultSchema,
  ExecutionUnavailableSchema,
  RunAdmissionSchema,
  WorkflowRunSchema,
  WorkflowCheckpointSchema,
  NodeAttemptSchema,
  WorkflowVersionSchema,
  WorkflowValuesSchema,
  CheckpointDecisionSchema,
  EffectReceiptSchema,
  RunLogEntrySchema,
  OutputSchema,
} from "@newfront/domain";
import { repositorySchema } from "./repositories";
import { authorizedContractBase } from "./base";
export const runSchema = WorkflowRunSchema;
export type Run = z.infer<typeof runSchema>;
export const checkpointSchema = WorkflowCheckpointSchema;
export const activitySchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  actorId: z.string(),
  payload: z.record(z.string(), z.unknown()),
  createdAt: z.date(),
});
/** A manual scripted-agent attempt waiting for a developer's result. Dev only. */
export const scriptedTaskSchema = z.object({
  idempotencyKey: z.string(),
  attemptId: z.uuid(),
  nodeId: z.uuid(),
  outputSchema: z.array(OutputSchema),
  inputs: WorkflowValuesSchema,
  createdAt: z.date(),
});
const procedure = authorizedContractBase.errors({
  CONFLICT: {
    message: "The referenced run or checkpoint is no longer available.",
  },
  NOT_FOUND: { message: "Run or checkpoint not found" },
});
const workspace = z.object({ organisationId: OrganisationIdSchema }).strict();
export const executionContract = {
  overview: procedure.input(workspace).output(
    z.object({
      identityId: UserIdSchema,
      repositories: z.array(repositorySchema),
      runs: z.array(runSchema),
      checkpoints: z.array(checkpointSchema),
      activity: z.array(activitySchema),
      execution: ExecutionCapabilitySchema,
    }),
  ),
  get: procedure.input(workspace.extend({ runId: z.uuid() }).strict()).output(
    z.object({
      run: runSchema,
      version: WorkflowVersionSchema,
      attempts: z.array(NodeAttemptSchema),
      checkpoints: z.array(checkpointSchema),
      receipts: z.array(EffectReceiptSchema),
      log: z.array(RunLogEntrySchema),
      scriptedTasks: z.array(scriptedTaskSchema),
      execution: ExecutionCapabilitySchema,
      /** Link to this run's orchestration history in the Temporal UI (development). */
      temporalUrl: z.url().nullable(),
    }),
  ),
  /**
   * Starts a workflow, or a trigger's workflow ("Run now"). Returns admitted
   * only after the run row is committed.
   */
  start: procedure
    .input(
      workspace
        .extend({
          id: z.uuid(),
          issueId: z.uuid().nullable(),
          expectedVersionId: z.uuid(),
          parameters: WorkflowValuesSchema,
        })
        .strict(),
    )
    .output(RunAdmissionSchema),
  cancel: procedure
    .input(workspace.extend({ runId: z.uuid() }).strict())
    .output(ExecutionCommandResultSchema),
  decideCheckpoint: procedure
    .input(
      workspace
        .extend({
          checkpointId: z.uuid(),
          resultRevision: z.string().min(1),
          decision: CheckpointDecisionSchema,
          body: z.string().max(20000),
        })
        .strict(),
    )
    .output(ExecutionCommandResultSchema),
  /** Development only: completes a manual scripted-agent attempt. */
  submitScriptedResult: procedure
    .input(
      workspace
        .extend({
          idempotencyKey: z.string().min(1),
          outcome: z.enum(["success", "failure"]),
          outputs: WorkflowValuesSchema,
        })
        .strict(),
    )
    .output(
      z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("accepted") }),
        z.object({ kind: z.literal("invalid"), problems: z.array(z.string()) }),
        ExecutionUnavailableSchema,
      ]),
    ),
};
