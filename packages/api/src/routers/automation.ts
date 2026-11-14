import { z } from "zod";
import {
  ConfigurationSchema,
  ConfigurationDefinitionSchema,
  WorkflowVersionSchema,
  DefinitionProblemSchema,
  OrganisationIdSchema,
  ExecutionUnavailableSchema,
  IssueStatusSchema,
  EventKindSchema,
  WorkflowValuesSchema,
} from "@newfront/domain";
import { authorizedContractBase } from "./base";
const base = authorizedContractBase.errors({
  CONFLICT: { message: "This item changed. Refresh and try again." },
  NOT_FOUND: { message: "Item not found" },
});
const workspace = z.object({ organisationId: OrganisationIdSchema }).strict();
const mutation = workspace.extend({ idempotencyKey: z.uuid() });
const ref = workspace.extend({ id: z.uuid() }).strict();
const revision = mutation
  .extend({ id: z.uuid(), expectedRevision: z.number().int().positive() })
  .strict();
export const configurationProblemSchema = DefinitionProblemSchema;
export const automationContract = {
  list: base.input(workspace).output(
    z.object({
      items: z.array(ConfigurationSchema),
      execution: ExecutionUnavailableSchema,
    }),
  ),
  save: base
    .input(
      mutation
        .extend({
          id: z.uuid(),
          expectedRevision: z.number().int().nonnegative(),
          definition: ConfigurationDefinitionSchema,
        })
        .strict(),
    )
    .output(
      z.object({
        item: ConfigurationSchema,
        problems: z.array(DefinitionProblemSchema),
      }),
    ),
  remove: base.input(revision).output(
    z.object({
      kind: z.enum(["deleted", "blocked"]),
      dependencies: z.array(
        z.object({ id: z.uuid(), name: z.string(), kind: z.string() }),
      ),
    }),
  ),
  validate: base.input(ref).output(z.array(DefinitionProblemSchema)),
  publish: base
    .input(
      revision
        .extend({ changelog: z.string().trim().min(1).max(20000) })
        .strict(),
    )
    .output(
      z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("published"),
          version: WorkflowVersionSchema,
        }),
        z.object({
          kind: z.literal("invalid"),
          problems: z.array(DefinitionProblemSchema),
        }),
      ]),
    ),
  history: base.input(ref).output(z.array(WorkflowVersionSchema)),
  restore: base
    .input(revision.extend({ versionId: z.uuid() }).strict())
    .output(ConfigurationSchema),
  invoke: base
    .input(
      ref
        .extend({
          issueId: z.uuid().nullable(),
          expectedVersionId: z.uuid().nullable(),
          parameters: WorkflowValuesSchema,
        })
        .strict(),
    )
    .output(ExecutionUnavailableSchema),
  dryRun: base
    .input(
      ref
        .extend({
          sample: z
            .object({
              event: EventKindSchema,
              eventTagId: z.uuid().nullable(),
              tagIds: z.array(z.uuid()),
              status: IssueStatusSchema,
              assigneeId: z.string().nullable(),
            })
            .strict(),
        })
        .strict(),
    )
    .output(
      z.object({
        matches: z.boolean(),
        problems: z.array(DefinitionProblemSchema),
        effects: z.array(z.string()),
        execution: ExecutionUnavailableSchema,
      }),
    ),
  tagFlow: base.input(workspace).output(
    z.array(
      z.object({
        tagId: z.uuid(),
        producers: z.array(
          z.object({
            id: z.uuid(),
            name: z.string(),
            effect: z.enum(["add", "remove"]),
          }),
        ),
        consumers: z.array(z.object({ id: z.uuid(), name: z.string() })),
        warnings: z.array(z.string()),
      }),
    ),
  ),
  defaults: base.input(workspace).output(
    z.object({
      replacements: z.array(
        z.object({ id: z.uuid(), name: z.string(), kind: z.string() }),
      ),
    }),
  ),
  resetDefaults: base
    .input(
      mutation
        .extend({
          expectedRevisions: z.array(
            z.object({ id: z.uuid(), revision: z.number().int().positive() }),
          ),
          confirmed: z.literal(true),
        })
        .strict(),
    )
    .output(z.array(ConfigurationSchema)),
};
