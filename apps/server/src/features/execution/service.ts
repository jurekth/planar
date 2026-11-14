import { workflowVersion } from "@newfront/db/schema/automation";
import { issue } from "@newfront/db/schema/issue";
import {
  WorkflowVersionSchema,
  NodeAttemptSchema,
  WorkflowCheckpointSchema,
} from "@newfront/domain";
import { and, eq, desc } from "drizzle-orm";
import type { Db } from "@newfront/db";
import {
  workflowRun,
  workflowCheckpoint,
  workflowNodeAttempt,
} from "@newfront/db/schema/execution";
import { repository } from "@newfront/db/schema/repository";
import { auditEvent } from "@newfront/db/schema/workspace";
import { runSchema } from "@newfront/api";
import {
  RepositoryIdSchema,
  executionUnavailable,
  type OrganisationId,
} from "@newfront/domain";
import {
  requireActor,
  ProductError,
  type Actor,
} from "../../lib/authorization";
import { workspaceAccess } from "../../lib/workspace-access";
import { writableWorkspace } from "../../lib/product-store";
import type { RepositoryService } from "../repositories";
export class ExecutionService {
  constructor(
    private readonly db: Db,
    private readonly repositories: RepositoryService,
  ) {}
  async overview(actor: Actor | null, organisationId: OrganisationId) {
    const identity = requireActor(actor);
    await workspaceAccess(this.db, identity.id, organisationId);
    const rows = await this.db
      .select({ id: repository.id })
      .from(repository)
      .where(eq(repository.organisationId, organisationId))
      .orderBy(repository.name, repository.id);
    return {
      identityId: identity.id,
      repositories: await Promise.all(
        rows.map((v) =>
          this.repositories.get(identity, RepositoryIdSchema.parse(v.id)),
        ),
      ),
      runs: (
        await this.db
          .select({
            run: workflowRun,
            workflowId: workflowVersion.workflowId,
          })
          .from(workflowRun)
          .innerJoin(
            workflowVersion,
            eq(workflowVersion.id, workflowRun.versionId),
          )
          .where(eq(workflowRun.organisationId, organisationId))
          .orderBy(desc(workflowRun.createdAt))
          .limit(300)
      ).map((v) => runSchema.parse({ ...v.run, workflowId: v.workflowId })),
      checkpoints: await this.db
        .select()
        .from(workflowCheckpoint)
        .where(eq(workflowCheckpoint.organisationId, organisationId)),
      activity: await this.db
        .select()
        .from(auditEvent)
        .where(eq(auditEvent.organisationId, organisationId))
        .orderBy(desc(auditEvent.createdAt))
        .limit(100),
      execution: executionUnavailable,
    };
  }
  async get(
    actor: Actor | null,
    input: { organisationId: OrganisationId; runId: string },
  ) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    const [row] = await this.db
      .select()
      .from(workflowRun)
      .where(
        and(
          eq(workflowRun.id, input.runId),
          eq(workflowRun.organisationId, input.organisationId),
        ),
      );
    if (!row) throw new ProductError("NOT_FOUND");
    const [version] = await this.db
      .select()
      .from(workflowVersion)
      .where(
        and(
          eq(workflowVersion.id, row.versionId),
          eq(workflowVersion.organisationId, input.organisationId),
        ),
      );
    if (!version) throw new ProductError("CONFLICT");
    return {
      run: runSchema.parse({ ...row, workflowId: version.workflowId }),
      version: WorkflowVersionSchema.parse(version),
      attempts: (
        await this.db
          .select()
          .from(workflowNodeAttempt)
          .where(eq(workflowNodeAttempt.runId, row.id))
          .orderBy(workflowNodeAttempt.attempt)
      ).map((v) => NodeAttemptSchema.parse(v)),
      checkpoints: (
        await this.db
          .select()
          .from(workflowCheckpoint)
          .where(eq(workflowCheckpoint.runId, row.id))
      ).map((v) => WorkflowCheckpointSchema.parse(v)),
    };
  }
  async cancel(
    actor: Actor | null,
    input: { organisationId: OrganisationId; runId: string },
  ) {
    const actorId = requireActor(actor).id;
    return this.db.transaction(async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const [run] = await tx
        .select()
        .from(workflowRun)
        .where(
          and(
            eq(workflowRun.id, input.runId),
            eq(workflowRun.organisationId, input.organisationId),
          ),
        );
      if (!run) throw new ProductError("NOT_FOUND");
      if (!["pending", "running", "waiting_on_human"].includes(run.state))
        throw new ProductError("CONFLICT");
      return executionUnavailable;
    });
  }
  async continueCheckpoint(
    actor: Actor | null,
    input: {
      organisationId: OrganisationId;
      checkpointId: string;
      resultRevision: string;
      decision: string;
      body: string;
    },
  ) {
    const actorId = requireActor(actor).id;
    return this.db.transaction(async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const [checkpoint] = await tx
        .select()
        .from(workflowCheckpoint)
        .where(
          and(
            eq(workflowCheckpoint.id, input.checkpointId),
            eq(workflowCheckpoint.organisationId, input.organisationId),
          ),
        );
      if (!checkpoint) throw new ProductError("NOT_FOUND");
      if (
        checkpoint.requiredApproverIds.length &&
        !checkpoint.requiredApproverIds.includes(actorId)
      )
        throw new ProductError("FORBIDDEN");
      if (
        checkpoint.decision ||
        checkpoint.resultRevision !== input.resultRevision
      )
        throw new ProductError("CONFLICT");
      const [run] = await tx
        .select()
        .from(workflowRun)
        .where(eq(workflowRun.id, checkpoint.runId));
      const [currentIssue] = run
        ? await tx.select().from(issue).where(eq(issue.id, run.issueId))
        : [];
      if (
        !run ||
        !currentIssue ||
        run.state !== "waiting_on_human" ||
        currentIssue.version !== checkpoint.issueVersion
      )
        throw new ProductError("CONFLICT");
      if (
        checkpoint.kind === "input"
          ? input.decision !== "input"
          : input.decision === "input"
      )
        throw new ProductError("CONFLICT");
      if (input.decision === "input" && !input.body.trim())
        throw new ProductError("CONFLICT");
      return executionUnavailable;
    });
  }
}
