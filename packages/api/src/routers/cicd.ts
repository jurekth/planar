import { z } from "zod";
import {
  OrganisationIdSchema,
  CiCdConfigurationSchema,
  CiCdDefinitionSchema,
  CiCdCapabilitiesSchema,
  CiCdRunSchema,
  CiCdExecutionUnavailableSchema,
  CommitIdSchema,
} from "@newfront/domain";
import { authorizedContractBase } from "./base";
const base = authorizedContractBase.errors({
  CONFLICT: {
    message:
      "Configuration changed or a reference is invalid. Refresh and try again.",
  },
  NOT_FOUND: { message: "CI/CD configuration not found" },
});
const workspace = z.object({ organisationId: OrganisationIdSchema }).strict();
const ref = workspace.extend({ id: z.uuid() }).strict();
const mutation = ref
  .extend({
    idempotencyKey: z.uuid(),
    expectedRevision: z.number().int().positive(),
  })
  .strict();
export const ciCdSaveInputSchema = mutation
  .extend({
    expectedRevision: z.number().int().nonnegative(),
    definition: CiCdDefinitionSchema,
  })
  .strict();
export const ciCdRemoveInputSchema = mutation;
export const ciCdStartInputSchema = ref
  .extend({
    expectedRevision: z.number().int().positive(),
    commitId: CommitIdSchema,
  })
  .strict();
export const ciCdDeployInputSchema = ciCdStartInputSchema
  .extend({
    environmentId: z.uuid(),
    expectedEnvironmentRevision: z.number().int().positive(),
  })
  .strict();
export const ciCdRemoveResultSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("deleted") }),
  z.object({
    kind: z.literal("blocked"),
    dependencies: z.array(z.object({ id: z.uuid(), name: z.string() })),
  }),
]);
export const cicdContract = {
  list: base.input(workspace).output(
    z.object({
      items: z.array(CiCdConfigurationSchema),
      capabilities: CiCdCapabilitiesSchema,
    }),
  ),
  get: base.input(ref).output(CiCdConfigurationSchema),
  save: base.input(ciCdSaveInputSchema).output(CiCdConfigurationSchema),
  remove: base.input(ciCdRemoveInputSchema).output(ciCdRemoveResultSchema),
  runs: base
    .input(
      workspace
        .extend({
          pipelineId: z.uuid().optional(),
          limit: z.number().int().min(1).max(500).default(200),
        })
        .strict(),
    )
    .output(z.object({ items: z.array(CiCdRunSchema) })),
  run: base.input(ref).output(CiCdRunSchema),
  start: base
    .input(ciCdStartInputSchema)
    .output(CiCdExecutionUnavailableSchema),
  deploy: base
    .input(ciCdDeployInputSchema)
    .output(CiCdExecutionUnavailableSchema),
};
export type CiCdSaveInput = z.infer<typeof ciCdSaveInputSchema>;
export type CiCdRemoveInput = z.infer<typeof ciCdRemoveInputSchema>;
export type CiCdStartInput = z.infer<typeof ciCdStartInputSchema>;
export type CiCdDeployInput = z.infer<typeof ciCdDeployInputSchema>;
