import { z } from "zod";
import {
  RepositoryIdSchema,
  StorageNodeIdSchema,
  CommitIdSchema,
} from "@newfront/domain";
export const integrateRepositoryInput = z
  .object({
    repoId: RepositoryIdSchema,
    nodeId: StorageNodeIdSchema,
    operationId: z.uuid(),
    baseRevision: CommitIdSchema,
    revision: CommitIdSchema,
  })
  .strict();
export const integrateRepositoryOutput = integrateRepositoryInput
  .extend({
    outcome: z.discriminatedUnion("status", [
      z.object({ status: z.literal("applied") }).strict(),
      z
        .object({
          status: z.literal("conflict"),
          reason: z.enum([
            "base_changed",
            "not_fast_forward",
            "candidate_missing",
          ]),
        })
        .strict(),
    ]),
  })
  .strict();
export type IntegrateRepositoryInput = z.infer<typeof integrateRepositoryInput>;
export interface GitIntegrator {
  integrateRepository(
    input: IntegrateRepositoryInput,
  ): Promise<z.infer<typeof integrateRepositoryOutput>>;
}
