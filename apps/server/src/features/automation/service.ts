import { publishDefaultVersions } from "./defaults";
import { createHash } from "node:crypto";
import { and, eq, desc } from "drizzle-orm";
import type { Db, Transaction } from "@newfront/db";
import { configuration, workflowVersion } from "@newfront/db/schema/automation";
import { membership } from "@newfront/db/schema/workspace";
import { repository } from "@newfront/db/schema/repository";
import { issue, issueTag } from "@newfront/db/schema/issue";
import {
  ConfigurationSchema,
  WorkflowVersionSchema,
  configurationReferences,
  validateWorkflow,
  workflowParameters,
  workflowValuesProblems,
  workflowResourceReferences,
  type WorkflowValue,
  validateWorkflowPolicies,
  matchesIssue,
  executionUnavailable,
  type Configuration,
  type ConfigurationDefinition,
  type OrganisationId,
  type UserId,
  type DefinitionProblem,
  type IssueFilter,
  type TriggerDefinition,
} from "@newfront/domain";
import {
  requireActor,
  ProductError,
  type Actor,
} from "../../lib/authorization";
import { workspaceAccess } from "../../lib/workspace-access";
import { command, writableWorkspace } from "../../lib/product-store";
import { recordCommand, replayCommand, recordEvent } from "../../lib/commands";
import { defaultConfiguration } from "./templates";

type Reader = Db | Transaction;
type Workspace = { organisationId: OrganisationId };
type Ref = Workspace & { id: string };
type Mutation = Workspace & { idempotencyKey: string };
type Revision = Ref & Mutation & { expectedRevision: number };
async function items(
  db: Reader,
  organisationId: OrganisationId,
): Promise<Configuration[]> {
  return (
    await db
      .select()
      .from(configuration)
      .where(eq(configuration.organisationId, organisationId))
      .orderBy(configuration.createdAt, configuration.id)
  ).map((v) => ConfigurationSchema.parse(v));
}
async function find(db: Reader, input: Ref) {
  const [row] = await db
    .select()
    .from(configuration)
    .where(
      and(
        eq(configuration.id, input.id),
        eq(configuration.organisationId, input.organisationId),
      ),
    );
  if (!row) throw new ProductError("NOT_FOUND");
  return ConfigurationSchema.parse(row);
}
export async function configurationProblems(
  db: Reader,
  organisationId: OrganisationId,
  definition: ConfigurationDefinition,
  all: Configuration[],
): Promise<DefinitionProblem[]> {
  const problems: DefinitionProblem[] = [];
  for (const ref of configurationReferences(definition)) {
    let valid = false;
    if (ref.kind === "repository")
      valid =
        (
          await db
            .select({ id: repository.id })
            .from(repository)
            .where(
              and(
                eq(repository.id, ref.id),
                eq(repository.organisationId, organisationId),
              ),
            )
        ).length > 0;
    else if (ref.kind === "member")
      valid =
        (
          await db
            .select({ id: membership.userId })
            .from(membership)
            .where(
              and(
                eq(membership.userId, ref.id),
                eq(membership.organisationId, organisationId),
              ),
            )
        ).length > 0;
    else if (ref.kind === "issue")
      valid =
        (
          await db
            .select({ id: issue.id })
            .from(issue)
            .where(
              and(
                eq(issue.id, ref.id),
                eq(issue.organisationId, organisationId),
              ),
            )
        ).length > 0;
    else if (ref.kind === "version")
      valid =
        (
          await db
            .select({ id: workflowVersion.id })
            .from(workflowVersion)
            .where(
              and(
                eq(workflowVersion.id, ref.id),
                eq(workflowVersion.organisationId, organisationId),
                ...(definition.kind === "trigger"
                  ? [eq(workflowVersion.workflowId, definition.workflowId)]
                  : []),
              ),
            )
        ).length > 0;
    else
      valid = all.some(
        (v) => v.id === ref.id && v.definition.kind === ref.kind,
      );
    if (!valid)
      problems.push({
        nodeId: null,
        code: "invalid_reference",
        message: `Missing ${ref.kind.replaceAll("_", " ")} reference: ${ref.id}`,
      });
  }
  if (definition.kind === "workflow") {
    problems.push(
      ...validateWorkflow(definition.graph),
      ...validateWorkflowPolicies(
        definition.graph,
        all.filter((v) => v.definition.kind === "policy"),
      ),
    );
    for (const node of definition.graph.nodes)
      if (node.kind === "action" && node.action.kind === "add_tags") {
        const groups = node.action.tagIds.flatMap((id) => {
          const tag = all.find((v) => v.id === id)?.definition;
          if (tag?.kind !== "tag" || !tag.groupId) return [];
          const group = all.find((v) => v.id === tag.groupId);
          return group?.definition.kind === "tag_group" &&
            group.definition.exclusive
            ? [group.id]
            : [];
        });
        if (new Set(groups).size !== groups.length)
          problems.push({
            nodeId: node.id,
            message:
              "An action cannot add multiple values from an exclusive tag group",
          });
      }
  }
  if (definition.kind === "trigger" && definition.status === "active") {
    const versions = await db
      .select()
      .from(workflowVersion)
      .where(
        and(
          eq(workflowVersion.workflowId, definition.workflowId),
          eq(workflowVersion.organisationId, organisationId),
          ...(definition.versionId
            ? [eq(workflowVersion.id, definition.versionId)]
            : []),
        ),
      )
      .orderBy(desc(workflowVersion.number))
      .limit(1);
    if (!versions.length)
      problems.push({
        nodeId: null,
        message: "Publish the workflow before activating this trigger",
      });
  }
  return problems;
}
// Re-grouping cannot silently remove user assignments. Conflicts require an
// explicit issue edit before changing group exclusivity.
async function reconcileExclusiveGroups(
  tx: Transaction,
  organisationId: OrganisationId,
  all: Configuration[],
) {
  const assignments = await tx
    .select()
    .from(issueTag)
    .where(eq(issueTag.organisationId, organisationId));
  const occupied = new Set<string>();
  const changes = assignments.map((assignment) => {
    const d = all.find((v) => v.id === assignment.tagId)?.definition;
    const group =
      d?.kind === "tag"
        ? all.find((v) => v.id === d.groupId)?.definition
        : null;
    const groupId =
      d?.kind === "tag" && group?.kind === "tag_group" && group.exclusive
        ? d.groupId
        : null;
    const key = `${assignment.issueId}:${groupId}`;
    if (groupId && occupied.has(key)) throw new ProductError("CONFLICT");
    if (groupId) occupied.add(key);
    return { ...assignment, exclusiveGroupId: groupId };
  });
  await tx.delete(issueTag).where(eq(issueTag.organisationId, organisationId));
  if (changes.length) await tx.insert(issueTag).values(changes);
}
export class AutomationService {
  constructor(private readonly db: Db) {}
  async list(actor: Actor | null, input: Workspace) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    return {
      items: await items(this.db, input.organisationId),
      execution: executionUnavailable,
    };
  }
  private mutate<T>(
    actor: Actor | null,
    input: Mutation,
    kind: string,
    run: (tx: Transaction, actorId: UserId) => Promise<T>,
    admin = false,
  ) {
    const actorId = requireActor(actor).id;
    return command(this.db, actorId, input.idempotencyKey, async (tx) => {
      const access = await writableWorkspace(tx, actorId, input.organisationId);
      if (admin && access.role !== "owner") throw new ProductError("FORBIDDEN");
      const { idempotencyKey, ...request } = input;
      const prior = await replayCommand(
        tx,
        actorId,
        kind,
        idempotencyKey,
        request,
      );
      // Receipts hold JSON; re-read results with date/schema ownership in each operation.
      if (prior) return { prior: true as const, result: prior["value"] as T };
      const result = await run(tx, actorId);
      await recordCommand(tx, actorId, kind, idempotencyKey, request, {
        value: JSON.parse(JSON.stringify(result ?? null)),
      });
      if (!(
        result &&
        typeof result === "object" &&
        "kind" in result &&
        (result.kind === "blocked" || result.kind === "invalid")
      ))
        await recordEvent(tx, actorId, input.organisationId, kind, request);
      return { prior: false as const, result };
    });
  }
  async save(
    actor: Actor | null,
    input: Mutation & {
      id: string;
      expectedRevision: number;
      definition: ConfigurationDefinition;
    },
  ) {
    await this.mutate(actor, input, "configuration.saved", async (tx) => {
      const all = await items(tx, input.organisationId),
        current = all.find((v) => v.id === input.id);
      if (
        current?.definition.kind === "policy" ||
        input.definition.kind === "policy"
      ) {
        const access = await workspaceAccess(
          tx,
          requireActor(actor).id,
          input.organisationId,
          true,
        );
        if (access.role !== "owner") throw new ProductError("FORBIDDEN");
      }
      if (
        (current?.revision ?? 0) !== input.expectedRevision ||
        (current && current.definition.kind !== input.definition.kind)
      )
        throw new ProductError("CONFLICT");
      // Draft graph errors may be saved. Foreign references are never admitted.
      const problems = await configurationProblems(
        tx,
        input.organisationId,
        input.definition,
        all,
      );
      if (problems.some((p) => p.code === "invalid_reference"))
        throw new ProductError("CONFLICT");
      if (
        input.definition.kind === "trigger" &&
        input.definition.status === "active" &&
        problems.length
      )
        throw new ProductError("CONFLICT");
      if (
        current &&
        (input.definition.kind === "tag" ||
          input.definition.kind === "tag_group")
      ) {
        const next = all.map((v) =>
          v.id === input.id ? { ...v, definition: input.definition } : v,
        );
        await reconcileExclusiveGroups(tx, input.organisationId, next);
      }
      if (current)
        await tx
          .update(configuration)
          .set({
            definition: input.definition,
            revision: current.revision + 1,
            updatedAt: new Date(),
          })
          .where(eq(configuration.id, input.id));
      else
        await tx.insert(configuration).values({
          id: input.id,
          organisationId: input.organisationId,
          definition: input.definition,
        });
    });
    const item = await find(this.db, input);
    return {
      item,
      problems: await configurationProblems(
        this.db,
        input.organisationId,
        item.definition,
        await items(this.db, input.organisationId),
      ),
    };
  }
  async remove(actor: Actor | null, input: Revision) {
    const result = await this.mutate(
      actor,
      input,
      "configuration.deleted",
      async (tx) => {
        const current = await find(tx, input);
        if (current.revision !== input.expectedRevision)
          throw new ProductError("CONFLICT");
        if (
          current.definition.kind === "policy" &&
          (
            await workspaceAccess(
              tx,
              requireActor(actor).id,
              input.organisationId,
              true,
            )
          ).role !== "owner"
        )
          throw new ProductError("FORBIDDEN");
        const dependencies: { id: string; name: string; kind: string }[] = (
          await items(tx, input.organisationId)
        )
          .filter(
            (v) =>
              v.id !== input.id &&
              configurationReferences(v.definition).some(
                (r) => r.id === input.id,
              ),
          )
          .map((v) => ({
            id: v.id,
            name: v.definition.name,
            kind: v.definition.kind,
          }));
        const versions = await tx
          .select()
          .from(workflowVersion)
          .where(eq(workflowVersion.organisationId, input.organisationId));
        for (const v of versions)
          if (
            v.workflowId === input.id ||
            configurationReferences(v.definition).some((r) => r.id === input.id)
          )
            dependencies.push({
              id: v.id,
              name: `${v.definition.name} v${v.number}`,
              kind: "published_version",
            });
        const assigned = await tx
          .select()
          .from(issueTag)
          .where(eq(issueTag.tagId, input.id));
        const issues = await tx
          .select()
          .from(issue)
          .where(eq(issue.organisationId, input.organisationId));
        for (const issue of issues)
          if (
            assigned.some((a) => a.issueId === issue.id) ||
            issue.delegateAgentId === input.id ||
            issue.projectIds.includes(input.id)
          )
            dependencies.push({
              id: issue.id,
              name: issue.title,
              kind: "issue",
            });
        if (dependencies.length)
          return { kind: "blocked" as const, dependencies };
        await tx.delete(configuration).where(eq(configuration.id, input.id));
        return { kind: "deleted" as const, dependencies: [] };
      },
    );
    return result.result;
  }
  async validate(actor: Actor | null, input: Ref) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    return configurationProblems(
      this.db,
      input.organisationId,
      (await find(this.db, input)).definition,
      await items(this.db, input.organisationId),
    );
  }
  async publish(actor: Actor | null, input: Revision & { changelog: string }) {
    const result = await this.mutate(
      actor,
      input,
      "workflow.published",
      async (tx, actorId) => {
        const current = await find(tx, input);
        if (
          current.revision !== input.expectedRevision ||
          current.definition.kind !== "workflow"
        )
          throw new ProductError("CONFLICT");
        const problems = await configurationProblems(
          tx,
          input.organisationId,
          current.definition,
          await items(tx, input.organisationId),
        );
        if (problems.length) return { kind: "invalid" as const, problems };
        const [latest] = await tx
          .select()
          .from(workflowVersion)
          .where(eq(workflowVersion.workflowId, input.id))
          .orderBy(desc(workflowVersion.number))
          .limit(1);
        const [row] = await tx
          .insert(workflowVersion)
          .values({
            id: crypto.randomUUID(),
            workflowId: input.id,
            organisationId: input.organisationId,
            number: (latest?.number ?? 0) + 1,
            definition: current.definition,
            changelog: input.changelog,
            createdBy: actorId,
            contentHash: createHash("sha256")
              .update(JSON.stringify(current.definition))
              .digest("hex"),
          })
          .returning();
        return {
          kind: "published" as const,
          version: WorkflowVersionSchema.parse(row),
        };
      },
    );
    if (result.result.kind === "published")
      return {
        kind: "published" as const,
        version: WorkflowVersionSchema.parse({
          ...result.result.version,
          createdAt: new Date(result.result.version.createdAt),
        }),
      };
    return result.result;
  }
  async history(actor: Actor | null, input: Ref) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    const current = await find(this.db, input);
    if (current.definition.kind !== "workflow")
      throw new ProductError("CONFLICT");
    return (
      await this.db
        .select()
        .from(workflowVersion)
        .where(
          and(
            eq(workflowVersion.workflowId, input.id),
            eq(workflowVersion.organisationId, input.organisationId),
          ),
        )
        .orderBy(desc(workflowVersion.number))
    ).map((v) => WorkflowVersionSchema.parse(v));
  }
  async restore(actor: Actor | null, input: Revision & { versionId: string }) {
    await this.mutate(actor, input, "workflow.restored", async (tx) => {
      const current = await find(tx, input);
      if (current.revision !== input.expectedRevision)
        throw new ProductError("CONFLICT");
      const [version] = await tx
        .select()
        .from(workflowVersion)
        .where(
          and(
            eq(workflowVersion.id, input.versionId),
            eq(workflowVersion.workflowId, input.id),
            eq(workflowVersion.organisationId, input.organisationId),
          ),
        );
      if (!version) throw new ProductError("NOT_FOUND");
      await tx
        .update(configuration)
        .set({
          definition: version.definition,
          revision: current.revision + 1,
          updatedAt: new Date(),
        })
        .where(eq(configuration.id, input.id));
    });
    return find(this.db, input);
  }
  async invoke(
    actor: Actor | null,
    input: Ref & {
      issueId: string | null;
      expectedVersionId: string | null;
      parameters: Record<string, WorkflowValue>;
    },
  ) {
    const actorId = requireActor(actor).id;
    return this.db.transaction(async (tx) => {
      await writableWorkspace(tx, actorId, input.organisationId);
      const current = await find(tx, input),
        d = current.definition;
      if (d.kind !== "trigger" && d.kind !== "workflow" && d.kind !== "agent")
        throw new ProductError("CONFLICT");
      if (
        !input.issueId &&
        d.kind === "trigger" &&
        d.target.kind === "event_issue"
      )
        throw new ProductError("CONFLICT");
      if (
        d.kind === "agent" &&
        (input.expectedVersionId !== null ||
          Object.keys(input.parameters).length)
      )
        throw new ProductError("CONFLICT");
      if (input.issueId) {
        const [selectedIssue] = await tx
          .select()
          .from(issue)
          .where(
            and(
              eq(issue.id, input.issueId),
              eq(issue.organisationId, input.organisationId),
            ),
          );
        if (!selectedIssue) throw new ProductError("FORBIDDEN");
      }
      if (d.kind === "workflow" || d.kind === "trigger") {
        const workflowId = d.kind === "workflow" ? current.id : d.workflowId;
        const [version] = await tx
          .select()
          .from(workflowVersion)
          .where(
            and(
              eq(workflowVersion.workflowId, workflowId),
              eq(workflowVersion.organisationId, input.organisationId),
              ...(d.kind === "trigger" && d.versionId
                ? [eq(workflowVersion.id, d.versionId)]
                : []),
            ),
          )
          .orderBy(desc(workflowVersion.number))
          .limit(1);
        if (!version || version.id !== input.expectedVersionId)
          throw new ProductError("CONFLICT");
        const definition = WorkflowVersionSchema.parse(version).definition;
        const parameters = workflowParameters(definition.graph);
        if (workflowValuesProblems(parameters, input.parameters).length)
          throw new ProductError("CONFLICT");
        for (const parameter of parameters) {
          for (const ref of workflowResourceReferences(
            parameter.type,
            input.parameters[parameter.name]!,
          )) {
            if (ref.kind === "issue" || ref.kind === "repository") {
              const table = ref.kind === "issue" ? issue : repository;
              const [resource] = await tx
                .select({ id: table.id })
                .from(table)
                .where(
                  and(
                    eq(table.id, ref.id),
                    eq(table.organisationId, input.organisationId),
                  ),
                );
              if (!resource) throw new ProductError("FORBIDDEN");
            } else {
              const [resource] = await tx
                .select()
                .from(configuration)
                .where(
                  and(
                    eq(configuration.id, ref.id),
                    eq(configuration.organisationId, input.organisationId),
                  ),
                );
              if (!resource || resource.definition.kind !== ref.kind)
                throw new ProductError("FORBIDDEN");
            }
          }
        }
        if (
          (
            await configurationProblems(
              tx,
              input.organisationId,
              definition,
              await items(tx, input.organisationId),
            )
          ).length
        )
          throw new ProductError("CONFLICT");
      }
      return executionUnavailable;
    });
  }
  async dryRun(
    actor: Actor | null,
    input: Ref & {
      sample: {
        event: TriggerDefinition["event"];
        eventTagId: string | null;
        tagIds: string[];
        status: "backlog" | "active" | "done" | "canceled";
        assigneeId: string | null;
      };
    },
  ) {
    await workspaceAccess(
      this.db,
      requireActor(actor).id,
      input.organisationId,
    );
    const current = await find(this.db, input),
      all = await items(this.db, input.organisationId),
      d = current.definition;
    if (
      input.sample.tagIds.some(
        (id) => !all.some((v) => v.id === id && v.definition.kind === "tag"),
      )
    )
      throw new ProductError("CONFLICT");
    const problems = await configurationProblems(
      this.db,
      input.organisationId,
      d,
      all,
    );
    if (input.sample.assigneeId)
      await workspaceAccess(
        this.db,
        input.sample.assigneeId as UserId,
        input.organisationId,
      );
    if (
      input.sample.eventTagId &&
      !all.some(
        (v) => v.id === input.sample.eventTagId && v.definition.kind === "tag",
      )
    )
      throw new ProductError("CONFLICT");
    const filter: IssueFilter | null =
      d.kind === "trigger" || d.kind === "policy" ? d.filter : null;
    const matches =
      (!filter || matchesIssue(filter, input.sample)) &&
      (d.kind !== "trigger" ||
        (d.event === input.sample.event &&
          (!d.eventTagId || d.eventTagId === input.sample.eventTagId)));
    return {
      matches,
      problems,
      effects:
        matches && d.kind === "trigger"
          ? [
              `Would invoke ${all.find((v) => v.id === d.workflowId)?.definition.name ?? "workflow"}`,
            ]
          : [],
      execution: executionUnavailable,
    };
  }
  async tagFlow(actor: Actor | null, input: Workspace) {
    const all = (await this.list(actor, input)).items;
    const flows = all
      .filter((v) => v.definition.kind === "tag")
      .map((tag) => {
        const producers = all.flatMap((v) =>
          v.definition.kind === "workflow"
            ? v.definition.graph.nodes.flatMap((n) =>
                n.kind === "action" &&
                (n.action.kind === "add_tags" ||
                  n.action.kind === "remove_tags") &&
                n.action.tagIds.includes(tag.id)
                  ? [
                      {
                        id: v.id,
                        name: v.definition.name,
                        effect:
                          n.action.kind === "add_tags"
                            ? ("add" as const)
                            : ("remove" as const),
                      },
                    ]
                  : [],
              )
            : [],
        );
        const consumers = all
          .filter(
            (v) =>
              v.definition.kind === "trigger" &&
              (v.definition.eventTagId === tag.id ||
                [
                  ...v.definition.filter.allTags,
                  ...v.definition.filter.anyTags,
                  ...v.definition.filter.withoutTags,
                ].includes(tag.id)),
          )
          .map((v) => ({ id: v.id, name: v.definition.name }));
        return { tagId: tag.id, producers, consumers };
      });
    const links: { from: string; to: string; tagId: string }[] = [];
    for (const flow of flows)
      for (const producer of flow.producers)
        for (const consumer of flow.consumers) {
          const d = all.find((v) => v.id === consumer.id)?.definition;
          if (
            d?.kind === "trigger" &&
            d.eventTagId === flow.tagId &&
            ((d.event === "tag_added" && producer.effect === "add") ||
              (d.event === "tag_removed" && producer.effect === "remove"))
          )
            links.push({
              from: producer.id,
              to: d.workflowId,
              tagId: flow.tagId,
            });
        }
    function reaches(
      from: string,
      to: string,
      seen = new Set<string>(),
    ): boolean {
      if (from === to) return true;
      if (seen.has(from)) return false;
      seen.add(from);
      return links
        .filter((l) => l.from === from)
        .some((l) => reaches(l.to, to, seen));
    }
    return flows.map((flow) => ({
      ...flow,
      warnings: links.some(
        (l) => l.tagId === flow.tagId && reaches(l.to, l.from),
      )
        ? ["Possible feedback loop across workflows and tag triggers"]
        : [],
    }));
  }
  async defaults(actor: Actor | null, input: Workspace) {
    const all = (await this.list(actor, input)).items;
    return {
      replacements: all
        .filter((v) => v.templateKey)
        .map((v) => ({
          id: v.id,
          name: v.definition.name,
          kind: v.definition.kind,
        })),
    };
  }
  async resetDefaults(
    actor: Actor | null,
    input: Mutation & {
      expectedRevisions: { id: string; revision: number }[];
      confirmed: true;
    },
  ) {
    await this.mutate(
      actor,
      input,
      "configuration.defaults.reset",
      async (tx) => {
        const all = await items(tx, input.organisationId),
          templates = all.filter((v) => v.templateKey);
        if (
          templates.length !== input.expectedRevisions.length ||
          templates.some(
            (v) =>
              !input.expectedRevisions.some(
                (r) => r.id === v.id && r.revision === v.revision,
              ),
          )
        )
          throw new ProductError("CONFLICT");
        const definitions = defaultConfiguration(
          new Map(templates.map((v) => [v.templateKey!, v.id])),
        );
        await reconcileExclusiveGroups(tx, input.organisationId, [
          ...all.filter((v) => !v.templateKey),
          ...definitions.map((entry) => ({
            ...entry,
            organisationId: input.organisationId,
            revision: 1,
            createdAt: new Date(),
            updatedAt: new Date(),
          })),
        ]);
        for (const entry of definitions) {
          const current = templates.find((v) => v.id === entry.id);
          if (current)
            await tx
              .update(configuration)
              .set({
                definition: entry.definition,
                revision: current.revision + 1,
                updatedAt: new Date(),
              })
              .where(eq(configuration.id, entry.id));
          else
            await tx
              .insert(configuration)
              .values({ ...entry, organisationId: input.organisationId });
        }
        await publishDefaultVersions(
          tx,
          requireActor(actor).id,
          input.organisationId,
          await items(tx, input.organisationId),
        );
      },
      true,
    );
    return (await this.list(actor, input)).items;
  }
}
