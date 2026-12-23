import { and, desc, eq, inArray } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import {
  cicdConfiguration,
  cicdRun,
  cicdStepRun,
} from "@newfront/db/schema/cicd";
import { repository } from "@newfront/db/schema/repository";
import {
  CiCdConfigurationSchema,
  CiCdRunSchema,
  cicdCapabilities,
  ciCdExecutionUnavailable,
  type OrganisationId,
  type CiCdConfiguration,
  type CiCdDefinition,
} from "@newfront/domain";
import {
  ciCdRemoveResultSchema,
  type CiCdSaveInput,
  type CiCdRemoveInput,
  type CiCdStartInput,
  type CiCdDeployInput,
} from "@newfront/api";
import {
  requireActor,
  ProductError,
  type Actor,
} from "../../lib/authorization";
import { workspaceAccess } from "../../lib/workspace-access";
import {
  command,
  writableWorkspace,
  type Reader,
} from "../../lib/product-store";
import { replayCommand, recordCommand, recordEvent } from "../../lib/commands";

type Workspace = { organisationId: OrganisationId };
type Ref = Workspace & { id: string };
async function find(db: Reader, input: Ref) {
  const [row] = await db
    .select()
    .from(cicdConfiguration)
    .where(
      and(
        eq(cicdConfiguration.id, input.id),
        eq(cicdConfiguration.organisationId, input.organisationId),
      ),
    );
  if (!row) throw new ProductError("NOT_FOUND");
  return CiCdConfigurationSchema.parse(row);
}
async function list(db: Reader, organisationId: OrganisationId) {
  return (
    await db
      .select()
      .from(cicdConfiguration)
      .where(eq(cicdConfiguration.organisationId, organisationId))
      .orderBy(cicdConfiguration.createdAt, cicdConfiguration.id)
  ).map((row) => CiCdConfigurationSchema.parse(row));
}
async function validateReferences(
  tx: Transaction,
  organisationId: OrganisationId,
  definition: CiCdDefinition,
) {
  if (definition.kind !== "pipeline") return;
  const [source] = await tx
    .select()
    .from(repository)
    .where(
      and(
        eq(repository.id, definition.repositoryId),
        eq(repository.organisationId, organisationId),
      ),
    );
  if (!source) throw new ProductError("CONFLICT");
  for (const step of definition.steps) {
    if (step.kind !== "deploy") continue;
    const environment = await find(tx, {
      organisationId,
      id: step.environmentId,
    });
    if (environment.definition.kind !== "environment")
      throw new ProductError("CONFLICT");
  }
}
async function withSteps(db: Reader, rows: (typeof cicdRun.$inferSelect)[]) {
  const steps = rows.length
    ? await db
        .select()
        .from(cicdStepRun)
        .where(
          inArray(
            cicdStepRun.runId,
            rows.map((row) => row.id),
          ),
        )
        .orderBy(cicdStepRun.position)
    : [];
  return rows.map((row) =>
    CiCdRunSchema.parse({
      ...row,
      steps: steps.filter((step) => step.runId === row.id),
    }),
  );
}
function replayConfiguration(value: unknown): CiCdConfiguration {
  // Command receipts are JSON. Restore the transport dates before domain validation.
  const row = value as CiCdConfiguration;
  return CiCdConfigurationSchema.parse({
    ...row,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
  });
}
export class CiCdService {
  constructor(private readonly db: Db) {}
  async list(actor: Actor | null, input: Workspace) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    return {
      items: await list(this.db, input.organisationId),
      capabilities: cicdCapabilities,
    };
  }
  async get(actor: Actor | null, input: Ref) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    return find(this.db, input);
  }
  async runs(
    actor: Actor | null,
    input: Workspace & { pipelineId?: string; limit: number },
  ) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    const rows = await this.db
      .select()
      .from(cicdRun)
      .where(
        and(
          eq(cicdRun.organisationId, input.organisationId),
          input.pipelineId
            ? eq(cicdRun.pipelineId, input.pipelineId)
            : undefined,
        ),
      )
      .orderBy(desc(cicdRun.createdAt), desc(cicdRun.id))
      .limit(input.limit);
    return { items: await withSteps(this.db, rows) };
  }
  async run(actor: Actor | null, input: Ref) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    const rows = await this.db
      .select()
      .from(cicdRun)
      .where(
        and(
          eq(cicdRun.id, input.id),
          eq(cicdRun.organisationId, input.organisationId),
        ),
      );
    if (!rows.length) throw new ProductError("NOT_FOUND");
    return (await withSteps(this.db, rows))[0]!;
  }
  async save(actor: Actor | null, input: CiCdSaveInput) {
    const actorId = requireActor(actor).id;
    return command(this.db, actorId, input.idempotencyKey, async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const { idempotencyKey, ...request } = input;
      const prior = await replayCommand(
        tx,
        actorId,
        "cicd.saved",
        idempotencyKey,
        request,
      );
      if (prior) return replayConfiguration(prior.item);
      const [current] = await tx
        .select()
        .from(cicdConfiguration)
        .where(
          and(
            eq(cicdConfiguration.id, input.id),
            eq(cicdConfiguration.organisationId, input.organisationId),
          ),
        );
      if (
        (current?.revision ?? 0) !== input.expectedRevision ||
        (current && current.definition.kind !== input.definition.kind)
      )
        throw new ProductError("CONFLICT");
      // Prevent a supplied ID from colliding with another tenant without leaking its existence.
      if (!current) {
        const [occupied] = await tx
          .select({ id: cicdConfiguration.id })
          .from(cicdConfiguration)
          .where(eq(cicdConfiguration.id, input.id));
        if (occupied) throw new ProductError("CONFLICT");
      }
      await validateReferences(tx, input.organisationId, input.definition);
      if (current)
        await tx
          .update(cicdConfiguration)
          .set({
            definition: input.definition,
            revision: current.revision + 1,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(cicdConfiguration.id, input.id),
              eq(cicdConfiguration.organisationId, input.organisationId),
            ),
          );
      else
        await tx.insert(cicdConfiguration).values({
          id: input.id,
          organisationId: input.organisationId,
          definition: input.definition,
        });
      const item = await find(tx, input);
      await recordEvent(tx, actorId, input.organisationId, "cicd.saved", {
        id: item.id,
        revision: item.revision,
        definition: item.definition,
      });
      await recordCommand(tx, actorId, "cicd.saved", idempotencyKey, request, {
        item: JSON.parse(JSON.stringify(item)),
      });
      return item;
    });
  }
  async remove(actor: Actor | null, input: CiCdRemoveInput) {
    const actorId = requireActor(actor).id;
    return command(this.db, actorId, input.idempotencyKey, async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const { idempotencyKey, ...request } = input;
      const prior = await replayCommand(
        tx,
        actorId,
        "cicd.deleted",
        idempotencyKey,
        request,
      );
      if (prior) return ciCdRemoveResultSchema.parse(prior);
      const current = await find(tx, input);
      if (current.revision !== input.expectedRevision)
        throw new ProductError("CONFLICT");
      const dependencies = (await list(tx, input.organisationId))
        .filter(
          (item) =>
            item.definition.kind === "pipeline" &&
            item.definition.steps.some(
              (step) =>
                step.kind === "deploy" && step.environmentId === input.id,
            ),
        )
        .map((item) => ({ id: item.id, name: item.definition.name }));
      if (dependencies.length)
        return { kind: "blocked" as const, dependencies };
      await tx
        .delete(cicdConfiguration)
        .where(
          and(
            eq(cicdConfiguration.id, input.id),
            eq(cicdConfiguration.organisationId, input.organisationId),
          ),
        );
      const result = { kind: "deleted" as const };
      await recordEvent(tx, actorId, input.organisationId, "cicd.deleted", {
        id: current.id,
        revision: current.revision,
      });
      await recordCommand(
        tx,
        actorId,
        "cicd.deleted",
        idempotencyKey,
        request,
        result,
      );
      return result;
    });
  }
  private async executionCommand(
    actor: Actor | null,
    input: CiCdStartInput,
    deployment?: CiCdDeployInput,
  ) {
    return this.db.transaction(async (tx) => {
      await writableWorkspace(tx, requireActor(actor).id, input.organisationId);
      const pipeline = await find(tx, input);
      if (
        pipeline.revision !== input.expectedRevision ||
        pipeline.definition.kind !== "pipeline"
      )
        throw new ProductError("CONFLICT");
      await validateReferences(tx, input.organisationId, pipeline.definition);
      if (deployment) {
        const environment = await find(tx, {
          organisationId: input.organisationId,
          id: deployment.environmentId,
        });
        if (
          environment.definition.kind !== "environment" ||
          environment.revision !== deployment.expectedEnvironmentRevision ||
          !pipeline.definition.steps.some(
            (step) =>
              step.kind === "deploy" && step.environmentId === environment.id,
          )
        )
          throw new ProductError("CONFLICT");
      }
      // No run, deployment, approval, artifact, log or infrastructure receipt exists until execution is implemented.
      return ciCdExecutionUnavailable;
    });
  }
  start(actor: Actor | null, input: CiCdStartInput) {
    return this.executionCommand(actor, input);
  }
  deploy(actor: Actor | null, input: CiCdDeployInput) {
    return this.executionCommand(actor, input, input);
  }
}
