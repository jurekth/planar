import { z } from "zod";
import {
  OrganisationIdSchema,
  UserIdSchema,
  ExecutionUnavailableSchema,
  WorkflowRunSchema,
  WorkflowCheckpointSchema,
  NodeAttemptSchema,
  WorkflowVersionSchema,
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
      execution: ExecutionUnavailableSchema,
    }),
  ),
  get: procedure.input(workspace.extend({ runId: z.uuid() }).strict()).output(
    z.object({
      run: runSchema,
      version: WorkflowVersionSchema,
      attempts: z.array(NodeAttemptSchema),
      checkpoints: z.array(checkpointSchema),
    }),
  ),
  cancel: procedure
    .input(workspace.extend({ runId: z.uuid() }).strict())
    .output(ExecutionUnavailableSchema),
  continueCheckpoint: procedure
    .input(
      workspace
        .extend({
          checkpointId: z.uuid(),
          resultRevision: z.string().min(1),
          decision: z.enum([
            "approved",
            "changes_requested",
            "rejected",
            "input",
          ]),
          body: z.string().max(20000),
        })
        .strict(),
    )
    .output(ExecutionUnavailableSchema),
};
