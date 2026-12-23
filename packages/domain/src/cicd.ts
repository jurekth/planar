import { z } from "zod";
import { OrganisationIdSchema, RepositoryIdSchema } from "./ids";
import { RunStateSchema } from "./automation";

const name = z.string().trim().min(1).max(120);
const commandStep = {
  id: z.uuid(),
  name,
  command: z.string().trim().min(1).max(20000),
  timeoutSeconds: z.number().int().min(1).max(86400),
};
export const CiCdStepSchema = z.discriminatedUnion("kind", [
  z.object({ ...commandStep, kind: z.literal("build") }).strict(),
  z.object({ ...commandStep, kind: z.literal("check") }).strict(),
  z
    .object({
      id: z.uuid(),
      name,
      kind: z.literal("deploy"),
      environmentId: z.uuid(),
    })
    .strict(),
]);
export const CiCdDefinitionSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("pipeline"),
      name,
      description: z.string().trim().max(4000),
      repositoryId: RepositoryIdSchema,
      steps: z
        .array(CiCdStepSchema)
        .min(1)
        .max(100)
        .refine(
          (steps) =>
            new Set(steps.map((step) => step.id)).size === steps.length,
          "Step IDs must be unique",
        ),
    })
    .strict(),
  z
    .object({
      kind: z.literal("environment"),
      name,
      description: z.string().trim().max(4000),
    })
    .strict(),
]);
export type CiCdDefinition = z.infer<typeof CiCdDefinitionSchema>;
export const CiCdConfigurationSchema = z.object({
  id: z.uuid(),
  organisationId: OrganisationIdSchema,
  definition: CiCdDefinitionSchema,
  revision: z.number().int().positive(),
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type CiCdConfiguration = z.infer<typeof CiCdConfigurationSchema>;

// Availability describes capabilities, never an execution or provisioning state.
/** CI/CD runs arrive with the CI runner (execution plan stage 5). */
export const CiCdExecutionUnavailableSchema = z
  .object({
    kind: z.literal("unavailable"),
    reason: z.literal("execution_not_implemented"),
  })
  .strict();
export const ciCdExecutionUnavailable = {
  kind: "unavailable",
  reason: "execution_not_implemented",
} as const;
export const CiCdCapabilitiesSchema = z.object({
  execution: CiCdExecutionUnavailableSchema,
  artifacts: z.object({
    kind: z.literal("unavailable"),
    reason: z.literal("artifact_storage_not_implemented"),
  }),
  logs: z.object({
    kind: z.literal("unavailable"),
    reason: z.literal("execution_logs_not_implemented"),
  }),
  infrastructure: z.object({
    kind: z.literal("unavailable"),
    reason: z.literal("infrastructure_not_implemented"),
  }),
});
export const cicdCapabilities = CiCdCapabilitiesSchema.parse({
  execution: { kind: "unavailable", reason: "execution_not_implemented" },
  artifacts: {
    kind: "unavailable",
    reason: "artifact_storage_not_implemented",
  },
  logs: { kind: "unavailable", reason: "execution_logs_not_implemented" },
  infrastructure: {
    kind: "unavailable",
    reason: "infrastructure_not_implemented",
  },
});

// Runs are history records. Nothing creates them until execution exists, except the
// opt-in dev fixtures, which are identified by their origin.
export const CiCdRunOriginSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("manual"), actorId: z.string() }).strict(),
  z.object({ kind: z.literal("fixture") }).strict(),
]);
export type CiCdRunOrigin = z.infer<typeof CiCdRunOriginSchema>;
export const CiCdStepRunSchema = z.object({
  id: z.uuid(),
  stepId: z.uuid(),
  stepName: z.string(),
  position: z.number().int().nonnegative(),
  state: RunStateSchema,
  startedAt: z.date().nullable(),
  finishedAt: z.date().nullable(),
});
export type CiCdStepRun = z.infer<typeof CiCdStepRunSchema>;
export const CiCdRunSchema = z.object({
  id: z.uuid(),
  organisationId: OrganisationIdSchema,
  pipelineId: z.uuid(),
  state: RunStateSchema,
  origin: CiCdRunOriginSchema,
  commitId: z.string().nullable(),
  createdAt: z.date(),
  startedAt: z.date().nullable(),
  finishedAt: z.date().nullable(),
  steps: z.array(CiCdStepRunSchema),
});
export type CiCdRun = z.infer<typeof CiCdRunSchema>;
