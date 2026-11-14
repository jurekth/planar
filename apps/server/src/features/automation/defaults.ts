import { createHash } from "node:crypto";
import { eq, desc } from "drizzle-orm";
import type { Transaction } from "@newfront/db";
import { workflowVersion } from "@newfront/db/schema/automation";
import {
  validateWorkflow,
  validateWorkflowPolicies,
  type Configuration,
  type OrganisationId,
  type UserId,
} from "@newfront/domain";
import { recordEvent } from "../../lib/commands";

// Only fully configured templates become published definitions. Templates needing
// resource or approver configuration remain drafts with their triggers paused.
export async function publishDefaultVersions(
  tx: Transaction,
  actorId: UserId,
  organisationId: OrganisationId,
  items: Configuration[],
) {
  for (const item of items) {
    const definition = item.definition;
    if (
      !item.templateKey ||
      definition.kind !== "workflow" ||
      validateWorkflow(definition.graph).length ||
      validateWorkflowPolicies(
        definition.graph,
        items.filter((v) => v.definition.kind === "policy"),
      ).length
    )
      continue;
    const [latest] = await tx
      .select()
      .from(workflowVersion)
      .where(eq(workflowVersion.workflowId, item.id))
      .orderBy(desc(workflowVersion.number))
      .limit(1);
    const id = crypto.randomUUID(),
      number = (latest?.number ?? 0) + 1;
    await tx.insert(workflowVersion).values({
      id,
      organisationId,
      workflowId: item.id,
      number,
      definition,
      changelog: "Restore editable defaults",
      createdBy: actorId,
      contentHash: createHash("sha256")
        .update(JSON.stringify(definition))
        .digest("hex"),
    });
    await recordEvent(tx, actorId, organisationId, "workflow.published", {
      workflowId: item.id,
      versionId: id,
      number,
    });
  }
}
