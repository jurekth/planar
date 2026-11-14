import { z } from "zod";
import {
  WorkflowFieldSchema,
  matchesWorkflowValue,
  sameWorkflowType,
} from "./workflow-values";
import { OrganisationIdSchema, UserIdSchema, RepositoryIdSchema } from "./ids";

export const IssueStatusSchema = z.enum([
  "backlog",
  "active",
  "done",
  "canceled",
]);
export const RunStateSchema = z.enum([
  "pending",
  "running",
  "waiting_on_human",
  "failed",
  "succeeded",
  "skipped",
  "canceled",
]);
export const CheckpointKindSchema = z.enum([
  "decision",
  "plan_approval",
  "review",
  "input",
]);
export const ExecutionUnavailableSchema = z
  .object({
    kind: z.literal("unavailable"),
    reason: z.literal("execution_not_implemented"),
  })
  .strict();
export const executionUnavailable = {
  kind: "unavailable",
  reason: "execution_not_implemented",
} as const;
const name = z.string().trim().min(1).max(200);
const description = z.string().trim().max(20000);
const ids = z
  .array(z.uuid())
  .max(200)
  .refine((v) => new Set(v).size === v.length, "Choose each item once");
export const PresentationSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("dot"),
      color: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .nullable(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("priority"),
      level: z.number().int().min(0).max(4),
    })
    .strict(),
]);
const metadata = {
  name,
  description,
  order: z.number().int().min(0).max(100000),
};
export const TagGroupDefinitionSchema = z
  .object({ kind: z.literal("tag_group"), ...metadata, exclusive: z.boolean() })
  .strict();
export const TagDefinitionSchema = z
  .object({
    kind: z.literal("tag"),
    ...metadata,
    groupId: z.uuid().nullable(),
    presentation: PresentationSchema,
  })
  .strict();
export const AgentDefinitionSchema = z
  .object({
    kind: z.literal("agent"),
    name,
    description,
    instructions: description,
    repositoryIds: z.array(RepositoryIdSchema).max(100),
  })
  .strict();
export const ProjectDefinitionSchema = z
  .object({ kind: z.literal("project"), name, description })
  .strict();
export const IssueFilterSchema = z
  .object({
    allTags: ids,
    anyTags: ids,
    withoutTags: ids,
    statuses: z.array(IssueStatusSchema).max(4),
    assigneeId: UserIdSchema.nullable(),
  })
  .strict();
export type IssueFilter = z.infer<typeof IssueFilterSchema>;
export const emptyIssueFilter: IssueFilter = {
  allTags: [],
  anyTags: [],
  withoutTags: [],
  statuses: [],
  assigneeId: null,
};
export const PolicyDefinitionSchema = z
  .object({
    kind: z.literal("policy"),
    name,
    description,
    filter: IssueFilterSchema,
    checkpointKinds: z.array(CheckpointKindSchema).min(1).max(4),
    approverIds: z.array(UserIdSchema).max(100),
    unresolvedApprover: z.string().trim().min(1).max(200).nullable(),
  })
  .strict();
export const EventKindSchema = z.enum([
  "issue_created",
  "tag_added",
  "tag_removed",
  "status_changed",
  "schedule",
  "repository_push",
  "pr_opened",
  "pr_updated",
  "ci_passed",
  "ci_failed",
  "run_finished",
  "run_failed",
  "manual",
]);
export const LimitsSchema = z
  .object({
    concurrency: z.number().int().min(1).max(100),
    budgetUsd: z.number().positive().max(100000),
    timeoutSeconds: z.number().int().min(1).max(2592000),
    retryAttempts: z.number().int().min(1).max(10),
  })
  .strict();
export const defaultLimits: z.infer<typeof LimitsSchema> = {
  concurrency: 1,
  budgetUsd: 20,
  timeoutSeconds: 3600,
  retryAttempts: 1,
};
// Numeric five-field cron is the persisted schedule language. Evaluation belongs
// to the future runtime; malformed schedules are rejected when configured.
export function validSchedule(expression: string): boolean {
  const fields = expression.trim().split(/\s+/),
    ranges = [
      [0, 59],
      [0, 23],
      [1, 31],
      [1, 12],
      [0, 7],
    ] as const;
  return (
    fields.length === 5 &&
    fields.every((field, index) =>
      field.split(",").every((part) => {
        const [range, step, ...rest] = part.split("/");
        if (
          !range ||
          rest.length ||
          (step !== undefined &&
            (!/^\d+$/.test(step) ||
              Number(step) < 1 ||
              Number(step) > ranges[index]![1]))
        )
          return false;
        if (range === "*") return true;
        const bounds = range.split("-");
        if (bounds.length > 2 || bounds.some((v) => !/^\d+$/.test(v)))
          return false;
        const first = Number(bounds[0]),
          last = Number(bounds[1] ?? bounds[0]),
          [minimum, maximum] = ranges[index]!;
        return first >= minimum && last <= maximum && first <= last;
      }),
    )
  );
}
export const TriggerDefinitionSchema = z
  .object({
    kind: z.literal("trigger"),
    name,
    description,
    event: EventKindSchema,
    filter: IssueFilterSchema,
    workflowId: z.uuid(),
    versionId: z.uuid().nullable(),
    status: z.enum(["active", "paused", "failing"]),
    target: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("event_issue") }).strict(),
      z.object({ kind: z.literal("issue"), issueId: z.uuid() }).strict(),
      z.object({ kind: z.literal("create_issue"), title: name }).strict(),
    ]),
    schedule: z
      .object({
        expression: z
          .string()
          .trim()
          .min(1)
          .max(200)
          .refine(validSchedule, "Use a numeric five-field cron schedule"),
        timezone: z.string().refine((v) => {
          try {
            new Intl.DateTimeFormat("en", { timeZone: v });
            return true;
          } catch {
            return false;
          }
        }, "Choose a valid timezone"),
      })
      .strict()
      .nullable(),
    repositoryId: RepositoryIdSchema.nullable(),
    eventTagId: z.uuid().nullable(),
    limits: LimitsSchema,
    ownerId: UserIdSchema.nullable(),
    notifyUserIds: z.array(UserIdSchema).max(100),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.event === "schedule" && !v.schedule)
      ctx.addIssue({
        code: "custom",
        path: ["schedule"],
        message: "Configure a schedule",
      });
    if (["tag_added", "tag_removed"].includes(v.event) && !v.eventTagId)
      ctx.addIssue({
        code: "custom",
        path: ["eventTagId"],
        message: "Choose an event tag",
      });
    if (
      [
        "schedule",
        "repository_push",
        "pr_opened",
        "pr_updated",
        "ci_passed",
        "ci_failed",
      ].includes(v.event) &&
      v.target.kind === "event_issue"
    )
      ctx.addIssue({
        code: "custom",
        path: ["target"],
        message: "Choose an issue or configure issue creation",
      });
  });
export const ActionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("add_tags"), tagIds: ids }).strict(),
  z.object({ kind: z.literal("remove_tags"), tagIds: ids }).strict(),
  z
    .object({ kind: z.literal("set_status"), status: IssueStatusSchema })
    .strict(),
  z
    .object({ kind: z.literal("assign"), userId: UserIdSchema.nullable() })
    .strict(),
  z
    .object({ kind: z.literal("delegate"), agentId: z.uuid().nullable() })
    .strict(),
  z.object({ kind: z.literal("comment"), body: name }).strict(),
  z
    .object({
      kind: z.literal("open_pr"),
      repositoryId: RepositoryIdSchema.nullable(),
      title: name,
    })
    .strict(),
  z
    .object({
      kind: z.literal("update_pr"),
      repositoryId: RepositoryIdSchema.nullable(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("merge"),
      repositoryId: RepositoryIdSchema.nullable(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("ci"),
      repositoryId: RepositoryIdSchema.nullable(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("notify"),
      userIds: z.array(UserIdSchema).min(1).max(100),
      message: description,
    })
    .strict(),
  z
    .object({
      kind: z.literal("webhook"),
      url: z.url().refine((v) => new URL(v).protocol === "https:", "Use HTTPS"),
    })
    .strict(),
]);
const outputName = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/);
export const OutputSchema = WorkflowFieldSchema;
export type Output = z.infer<typeof OutputSchema>;
const uniqueOutputs = z
  .array(OutputSchema)
  .max(50)
  .refine(
    (values) => new Set(values.map((v) => v.name)).size === values.length,
    "Names must be unique",
  );
/** A named value produced by a step: a Start parameter or an agent output. */
export const OutputRefSchema = z
  .object({ nodeId: z.uuid(), output: z.string().min(1).max(64) })
  .strict();
export type OutputRef = z.infer<typeof OutputRefSchema>;
export const InputSchema = z
  .object({ name: outputName, from: OutputRefSchema.nullable() })
  .strict();
export type Input = z.infer<typeof InputSchema>;
const coordinate = z.number().finite().min(0).max(100000);
const node = {
  id: z.uuid(),
  name,
  maxIterations: z.number().int().min(1).max(100).nullable(),
  /** Graph placement; null means the editor lays the step out automatically. */
  position: z.object({ x: coordinate, y: coordinate }).strict().nullable(),
};
export const WorkflowNodeSchema = z.discriminatedUnion("kind", [
  z
    .object({ ...node, kind: z.literal("start"), parameters: uniqueOutputs })
    .strict(),
  z
    .object({
      ...node,
      kind: z.literal("agent"),
      agentId: z.uuid(),
      instructions: description,
      repositoryIds: z.array(RepositoryIdSchema).max(100),
      inputs: z.array(InputSchema).max(50),
      outputs: z.array(OutputSchema).max(50),
    })
    .strict(),
  z
    .object({
      ...node,
      kind: z.literal("checkpoint"),
      checkpointKind: CheckpointKindSchema,
      policyIds: ids,
      prompt: description,
    })
    .strict(),
  z
    .object({
      ...node,
      kind: z.literal("condition"),
      condition: z.discriminatedUnion("kind", [
        z
          .object({ kind: z.literal("issue"), filter: IssueFilterSchema })
          .strict(),
        z
          .object({
            kind: z.literal("output"),
            // A draft may retain an output condition after its wire is removed.
            // Publication validation still requires a declared output source.
            nodeId: z.union([z.uuid(), z.literal("")]),
            output: z.string().max(64),
            equals: z.union([
              z.string().max(2000),
              z.number().finite(),
              z.boolean(),
            ]),
          })
          .strict(),
      ]),
    })
    .strict(),
  z
    .object({ ...node, kind: z.literal("action"), action: ActionSchema })
    .strict(),
  z
    .object({
      ...node,
      kind: z.literal("wait"),
      wait: z.discriminatedUnion("kind", [
        z
          .object({
            kind: z.literal("duration"),
            seconds: z.number().int().min(1).max(2592000),
          })
          .strict(),
        z
          .object({
            kind: z.literal("event"),
            event: EventKindSchema,
            correlationKey: name,
          })
          .strict(),
      ]),
      deadlineSeconds: z.number().int().min(1).max(2592000),
    })
    .strict(),
  /** Runs every outgoing branch concurrently; the branches meet at `joinId`. */
  z.object({ ...node, kind: z.literal("parallel"), joinId: z.uuid() }).strict(),
  /**
   * Waits until every branch of its parallel step has arrived. `all` succeeds
   * only when every branch arrived through a successful outcome; `any` succeeds
   * when at least one did.
   */
  z
    .object({
      ...node,
      kind: z.literal("join"),
      require: z.enum(["all", "any"]),
    })
    .strict(),
  z
    .object({
      ...node,
      kind: z.literal("end"),
      outcome: z.enum(["succeeded", "failed", "canceled", "skipped"]),
      inputs: z.array(InputSchema).max(50).default([]),
    })
    .strict(),
]);
export type WorkflowNode = z.infer<typeof WorkflowNodeSchema>;
export type WorkflowNodeKind = WorkflowNode["kind"];
export const WorkflowOutcomeSchema = z.enum([
  "next",
  "branch",
  "success",
  "failure",
  "approved",
  "changes_requested",
  "rejected",
  "timeout",
  "true",
  "false",
]);
export type WorkflowOutcome = z.infer<typeof WorkflowOutcomeSchema>;
/** Outcomes through which a parallel branch counts as succeeded at its join. */
export const successfulOutcomes: ReadonlySet<WorkflowOutcome> = new Set([
  "next",
  "success",
  "approved",
  "true",
]);
export const MAX_PARALLEL_BRANCHES = 16;
export const WorkflowGraphSchema = z
  .object({
    outputs: z.array(OutputSchema).max(50).default([]),
    nodes: z.array(WorkflowNodeSchema).min(1).max(200),
    edges: z
      .array(
        z
          .object({
            id: z.uuid(),
            from: z.uuid(),
            to: z.uuid(),
            outcome: WorkflowOutcomeSchema,
          })
          .strict(),
      )
      .max(600),
  })
  .strict();
export type WorkflowGraph = z.infer<typeof WorkflowGraphSchema>;
export type WorkflowEdge = WorkflowGraph["edges"][number];
export const WorkflowDefinitionSchema = z
  .object({
    kind: z.literal("workflow"),
    name,
    description,
    graph: WorkflowGraphSchema,
    limits: LimitsSchema,
  })
  .strict();
export const ConfigurationDefinitionSchema = z.discriminatedUnion("kind", [
  TagGroupDefinitionSchema,
  TagDefinitionSchema,
  AgentDefinitionSchema,
  ProjectDefinitionSchema,
  PolicyDefinitionSchema,
  TriggerDefinitionSchema,
  WorkflowDefinitionSchema,
]);
export type ConfigurationDefinition = z.infer<
  typeof ConfigurationDefinitionSchema
>;
export const ConfigurationSchema = z.object({
  id: z.uuid(),
  organisationId: OrganisationIdSchema,
  revision: z.number().int().positive(),
  templateKey: z.string().nullable(),
  definition: ConfigurationDefinitionSchema,
  createdAt: z.date(),
  updatedAt: z.date(),
});
export type Configuration = z.infer<typeof ConfigurationSchema>;
export const WorkflowVersionSchema = z.object({
  id: z.uuid(),
  workflowId: z.uuid(),
  organisationId: OrganisationIdSchema,
  number: z.number().int().positive(),
  definition: WorkflowDefinitionSchema,
  changelog: z.string().trim().min(1).max(20000),
  contentHash: z.string(),
  createdBy: UserIdSchema,
  createdAt: z.date(),
});
export type WorkflowVersion = z.infer<typeof WorkflowVersionSchema>;
export type DefinitionProblem = {
  nodeId: string | null;
  message: string;
  code?: "invalid_reference";
};
export const DefinitionProblemSchema = z.object({
  nodeId: z.uuid().nullable(),
  message: z.string(),
  code: z.literal("invalid_reference").optional(),
});
export function nodeOutcomes(node: WorkflowNode): WorkflowOutcome[] {
  switch (node.kind) {
    case "end":
      return [];
    case "start":
      return ["next"];
    case "parallel":
      return ["branch"];
    case "condition":
      return ["true", "false"];
    case "checkpoint":
      return node.checkpointKind === "input"
        ? ["success", "timeout"]
        : ["approved", "changes_requested", "rejected", "timeout"];
    case "wait":
      return ["success", "timeout"];
    default:
      return ["success", "failure"];
  }
}
/** The single Start step, if the graph has one. */
export function startNode(graph: WorkflowGraph) {
  return graph.nodes.find(
    (n): n is Extract<WorkflowNode, { kind: "start" }> => n.kind === "start",
  );
}
/** Run parameters are declared by the Start step and read by later steps as its outputs. */
export function workflowParameters(graph: WorkflowGraph): Output[] {
  return startNode(graph)?.parameters ?? [];
}
/** Named values a step makes available to later steps. */
export function nodeDataOutputs(node: WorkflowNode): Output[] {
  return node.kind === "start"
    ? node.parameters
    : node.kind === "agent"
      ? node.outputs
      : [];
}
/** Values a step reads from earlier steps. */
export function nodeInputs(node: WorkflowNode): Input[] {
  if (
    node.kind === "agent" ||
    (node.kind === "end" && node.outcome === "succeeded")
  )
    return node.inputs;
  if (node.kind === "condition" && node.condition.kind === "output")
    return [
      {
        name: node.condition.output,
        from: { nodeId: node.condition.nodeId, output: node.condition.output },
      },
    ];
  return [];
}
export function findOutput(graph: WorkflowGraph, ref: OutputRef) {
  const producer = graph.nodes.find((n) => n.id === ref.nodeId);
  return producer
    ? nodeDataOutputs(producer).find((o) => o.name === ref.output)
    : undefined;
}

export type ParallelRegion = {
  parallel: Extract<WorkflowNode, { kind: "parallel" }>;
  join: Extract<WorkflowNode, { kind: "join" }> | undefined;
  /** Steps each branch runs before arriving at the join. */
  branches: { edge: WorkflowEdge; nodes: Set<string> }[];
};
/** Each parallel step with the steps its branches cover, stopping at its join. */
export function parallelRegions(graph: WorkflowGraph): ParallelRegion[] {
  return graph.nodes.flatMap((parallel) => {
    if (parallel.kind !== "parallel") return [];
    const join = graph.nodes.find(
      (n): n is Extract<WorkflowNode, { kind: "join" }> =>
        n.id === parallel.joinId && n.kind === "join",
    );
    const branches = graph.edges
      .filter((e) => e.from === parallel.id && e.outcome === "branch")
      .map((edge) => {
        const nodes = new Set<string>(),
          pending = [edge.to];
        while (pending.length) {
          const id = pending.pop()!;
          if (id === parallel.joinId || nodes.has(id)) continue;
          nodes.add(id);
          for (const e of graph.edges) if (e.from === id) pending.push(e.to);
        }
        return { edge, nodes };
      });
    return [{ parallel, join, branches }];
  });
}

/**
 * Producers whose values are guaranteed at each execution input. Data wires
 * never schedule work. An agent contributes values only on its success edge;
 * every new attempt kills its previous values before choosing an outcome.
 *
 * Ordinary merges intersect facts. A structured Join unions the guarantees of
 * its branches, since every branch arrives. Only an `all` Join's success route
 * may assume successful arrivals from every branch; `any` cannot identify a
 * particular successful branch. Starting a Parallel region clears its prior
 * branch values so a repeated region cannot expose an earlier activation.
 */
const availabilityCache = new WeakMap<
  WorkflowGraph,
  Map<string, ReadonlySet<string>>
>();
export function availableDataSources(
  graph: WorkflowGraph,
): Map<string, ReadonlySet<string>> {
  const cached = availabilityCache.get(graph);
  if (cached) return cached;
  const regions = parallelRegions(graph);
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  const joins = new Map(
    regions.flatMap((r) => (r.join ? [[r.join.id, r] as const] : [])),
  );
  const parallels = new Map(regions.map((r) => [r.parallel.id, r]));
  const start = startNode(graph);
  const reached = new Set<string>();
  const pending = start ? [start.id] : [];
  while (pending.length) {
    const id = pending.pop()!;
    if (reached.has(id)) continue;
    reached.add(id);
    for (const edge of graph.edges) if (edge.from === id) pending.push(edge.to);
  }
  const producers = new Set(
    graph.nodes.filter((n) => nodeDataOutputs(n).length > 0).map((n) => n.id),
  );
  const incoming = new Map(
    graph.nodes.map((n) => [
      n.id,
      graph.edges.filter((e) => e.to === n.id && reached.has(e.from)),
    ]),
  );
  const facts = new Map(graph.edges.map((e) => [e, new Set(producers)]));
  const intersection = (edges: WorkflowEdge[]) => {
    if (!edges.length) return new Set<string>();
    return new Set(
      [...producers].filter((id) => edges.every((e) => facts.get(e)?.has(id))),
    );
  };
  const before = (id: string, outcome?: WorkflowOutcome): Set<string> => {
    if (!reached.has(id) || id === start?.id) return new Set();
    const region = joins.get(id);
    if (!region) return intersection(incoming.get(id) ?? []);
    const result = new Set<string>();
    for (const branch of region.branches) {
      const arrivals = (incoming.get(id) ?? []).filter(
        (e) =>
          (branch.nodes.has(e.from) || e.id === branch.edge.id) &&
          !(
            outcome === "success" &&
            region.join?.require === "all" &&
            !successfulOutcomes.has(e.outcome)
          ),
      );
      for (const producer of intersection(arrivals)) result.add(producer);
    }
    return result;
  };
  // Start from the top of the finite lattice; entry paths progressively remove
  // unsupported guarantees, including those carried around bounded loops.
  for (let changed = true; changed;) {
    changed = false;
    for (const edge of graph.edges) {
      const n = nodes.get(edge.from);
      const next = before(edge.from, edge.outcome);
      next.delete(edge.from);
      if (n?.kind === "parallel") {
        const region = parallels.get(n.id);
        for (const branch of region?.branches ?? [])
          for (const id of branch.nodes) next.delete(id);
      }
      if (
        producers.has(edge.from) &&
        reached.has(edge.from) &&
        ((n?.kind === "agent" && edge.outcome === "success") ||
          (n?.kind === "start" && edge.outcome === "next"))
      )
        next.add(edge.from);
      const previous = facts.get(edge)!;
      if (
        previous.size !== next.size ||
        [...previous].some((id) => !next.has(id))
      ) {
        facts.set(edge, next);
        changed = true;
      }
    }
  }
  const result = new Map(
    graph.nodes.map((n) => [n.id, before(n.id) as ReadonlySet<string>]),
  );
  availabilityCache.set(graph, result);
  return result;
}

// Every cycle must pass a bounded node: removing bounded nodes leaves an acyclic graph.
export function validateWorkflow(graph: WorkflowGraph): DefinitionProblem[] {
  const problems: DefinitionProblem[] = [];
  const add = (message: string, nodeId: string | null = null) =>
    problems.push({ nodeId, message });
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  if (nodes.size !== graph.nodes.length) add("Node IDs must be unique");
  if (new Set(graph.edges.map((e) => e.id)).size !== graph.edges.length)
    add("Edge IDs must be unique");
  const starts = graph.nodes.filter((n) => n.kind === "start");
  if (starts.length !== 1) add("Add exactly one Start step");
  const start = starts[0];
  const adjacency = new Map(
    graph.nodes.map((n) => [n.id, graph.edges.filter((e) => e.from === n.id)]),
  );
  for (const edge of graph.edges) {
    if (!nodes.has(edge.from) || !nodes.has(edge.to))
      add(
        "An edge references a missing node",
        nodes.has(edge.from) ? edge.from : null,
      );
    if (nodes.get(edge.to)?.kind === "start")
      add("Start cannot be the target of a route", edge.from);
  }
  const regions = parallelRegions(graph);
  if (new Set(graph.outputs.map((o) => o.name)).size !== graph.outputs.length)
    add("Workflow output names must be unique");
  for (const n of graph.nodes) {
    const edges = adjacency.get(n.id) ?? [];
    const outcomes = nodeOutcomes(n);
    if (n.kind === "parallel") {
      const branches = edges.filter((e) => e.outcome === "branch");
      if (branches.length < 2 || branches.length > MAX_PARALLEL_BRANCHES)
        add(`Connect 2 to ${MAX_PARALLEL_BRANCHES} branches`, n.id);
      if (new Set(branches.map((e) => e.to)).size !== branches.length)
        add("Each branch must start at a different step", n.id);
    } else
      for (const outcome of outcomes)
        if (edges.filter((e) => e.outcome === outcome).length !== 1)
          add(
            `Connect exactly one ${outcome.replaceAll("_", " ")} outcome`,
            n.id,
          );
    if (edges.some((e) => !outcomes.includes(e.outcome)))
      add("Remove unsupported outcomes", n.id);
    if (
      n.kind === "action" &&
      "repositoryId" in n.action &&
      !n.action.repositoryId
    )
      add("Choose a repository for this action", n.id);
    if (
      n.kind === "agent" &&
      new Set(n.outputs.map((o) => o.name)).size !== n.outputs.length
    )
      add("Output names must be unique", n.id);
    if (n.kind === "agent") {
      if (new Set(n.inputs.map((i) => i.name)).size !== n.inputs.length)
        add("Input names must be unique", n.id);
      for (const input of n.inputs)
        if (
          !input.from ||
          input.from.nodeId === n.id ||
          !findOutput(graph, input.from)
        )
          add(`Choose a source for input ${input.name}`, n.id);
    }
    if (n.kind === "end") {
      if (n.outcome !== "succeeded" && n.inputs.length)
        add("Only successful End steps can return values", n.id);
      if (n.outcome === "succeeded") {
        if (
          n.inputs.length !== graph.outputs.length ||
          new Set(n.inputs.map((i) => i.name)).size !== n.inputs.length ||
          n.inputs.some((i) => !graph.outputs.some((o) => o.name === i.name))
        )
          add("Bind every declared workflow output", n.id);
        for (const output of graph.outputs) {
          const binding = n.inputs.find((i) => i.name === output.name);
          const source = binding?.from ? findOutput(graph, binding.from) : null;
          if (!source || !sameWorkflowType(output.type, source.type))
            add(
              `Choose a matching source for workflow output ${output.name}`,
              n.id,
            );
        }
      }
    }
    if (n.kind === "condition" && n.condition.kind === "output") {
      const c = n.condition,
        output = findOutput(graph, c);
      if (!output || !matchesWorkflowValue(output.type, c.equals))
        add("Choose a declared output with a matching value type", n.id);
    }
  }
  // Parallel branches are structured: each one stays separate, cannot end the
  // run or re-enter its parallel step, and arrives only at its own join.
  const joinOwners = new Map<string, number>();
  for (const { parallel, join, branches } of regions) {
    if (!join) {
      add("Choose the join where branches meet", parallel.id);
      continue;
    }
    joinOwners.set(join.id, (joinOwners.get(join.id) ?? 0) + 1);
    const covered = new Map<string, number>();
    for (const { nodes: branch } of branches)
      for (const id of branch) covered.set(id, (covered.get(id) ?? 0) + 1);
    if ([...covered.values()].some((count) => count > 1))
      add("Branches must stay separate until they reach the join", parallel.id);
    const region = new Set(covered.keys());
    for (const id of region) {
      const n = nodes.get(id);
      if (!n) continue;
      if (n.kind === "end" || n.kind === "start")
        add(`Every branch must reach ${join.name} before ending`, parallel.id);
      if (id === parallel.id)
        add("A branch cannot return to its parallel step", parallel.id);
      if (n.kind === "join") {
        const owner = regions.find((r) => r.join?.id === id);
        if (!owner || !region.has(owner.parallel.id))
          add("A branch cannot leave through another join", parallel.id);
      }
      for (const e of graph.edges)
        if (e.to === id && e.from !== parallel.id && !region.has(e.from))
          add(`Only ${parallel.name} can start this branch`, id);
    }
    for (const e of graph.edges)
      if (e.to === join.id && e.from !== parallel.id && !region.has(e.from))
        add(`Only branches of ${parallel.name} can reach this join`, join.id);
  }
  for (const n of graph.nodes)
    if (n.kind === "join" && !joinOwners.has(n.id))
      add("Pair this join with a parallel step", n.id);
    else if (n.kind === "join" && joinOwners.get(n.id)! > 1)
      add("A join belongs to exactly one parallel step", n.id);

  const reachable = new Set<string>();
  function visit(id: string) {
    if (reachable.has(id)) return;
    reachable.add(id);
    for (const e of adjacency.get(id) ?? []) visit(e.to);
  }
  if (start) visit(start.id);
  for (const n of graph.nodes) {
    if (!reachable.has(n.id) && n.kind !== "start")
      add("Node is unreachable", n.id);
    const seen = new Set<string>();
    function reaches(id: string, target: string): boolean {
      if (nodes.get(id)?.maxIterations) return false;
      if (id === target) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      return (adjacency.get(id) ?? []).some((e) => reaches(e.to, target));
    }
    if (
      !n.maxIterations &&
      (adjacency.get(n.id) ?? []).some((e) => reaches(e.to, n.id))
    )
      add("Set a finite iteration bound on a step in this cycle", n.id);
  }
  const terminating = new Set(
    graph.nodes.filter((n) => n.kind === "end").map((n) => n.id),
  );
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of graph.nodes)
      if (
        !terminating.has(n.id) &&
        (adjacency.get(n.id) ?? []).some((e) => terminating.has(e.to))
      ) {
        terminating.add(n.id);
        changed = true;
      }
  }
  for (const n of graph.nodes)
    if (!terminating.has(n.id)) add("No path reaches an End node", n.id);
  const availability = availableDataSources(graph);
  for (const n of graph.nodes)
    for (const input of nodeInputs(n)) {
      if (
        !input.from ||
        !nodes.has(input.from.nodeId) ||
        input.from.nodeId === n.id
      )
        continue;
      if (!availability.get(n.id)?.has(input.from.nodeId))
        add(
          `${nodes.get(input.from.nodeId)!.name} must succeed before this step on every path`,
          n.id,
        );
    }
  return problems;
}
export function matchesIssue(
  filter: IssueFilter,
  issue: {
    tagIds: string[];
    status: z.infer<typeof IssueStatusSchema>;
    assigneeId: string | null;
  },
) {
  const tags = new Set(issue.tagIds);
  return (
    filter.allTags.every((id) => tags.has(id)) &&
    (!filter.anyTags.length || filter.anyTags.some((id) => tags.has(id))) &&
    filter.withoutTags.every((id) => !tags.has(id)) &&
    (!filter.statuses.length || filter.statuses.includes(issue.status)) &&
    (!filter.assigneeId || filter.assigneeId === issue.assigneeId)
  );
}
export type ConfigurationReference = {
  id: string;
  kind:
    | ConfigurationDefinition["kind"]
    | "member"
    | "repository"
    | "issue"
    | "version";
};
export function configurationReferences(
  definition: ConfigurationDefinition,
): ConfigurationReference[] {
  const refs: ConfigurationReference[] = [];
  const add = (kind: ConfigurationReference["kind"], id: string | null) => {
    if (id) refs.push({ kind, id });
  };
  const filter = (f: IssueFilter) => {
    [...f.allTags, ...f.anyTags, ...f.withoutTags].forEach((id) =>
      add("tag", id),
    );
    add("member", f.assigneeId);
  };
  switch (definition.kind) {
    case "tag":
      add("tag_group", definition.groupId);
      break;
    case "agent":
      definition.repositoryIds.forEach((id) => add("repository", id));
      break;
    case "policy":
      filter(definition.filter);
      definition.approverIds.forEach((id) => add("member", id));
      break;
    case "trigger":
      filter(definition.filter);
      add("workflow", definition.workflowId);
      add("version", definition.versionId);
      add("repository", definition.repositoryId);
      add("tag", definition.eventTagId);
      add("member", definition.ownerId);
      definition.notifyUserIds.forEach((id) => add("member", id));
      if (definition.target.kind === "issue")
        add("issue", definition.target.issueId);
      break;
    case "workflow":
      for (const n of definition.graph.nodes) {
        if (n.kind === "agent") {
          add("agent", n.agentId);
          n.repositoryIds.forEach((id) => add("repository", id));
        }
        if (n.kind === "checkpoint")
          n.policyIds.forEach((id) => add("policy", id));
        if (n.kind === "condition" && n.condition.kind === "issue")
          filter(n.condition.filter);
        if (n.kind === "action") {
          const a = n.action;
          if (a.kind === "add_tags" || a.kind === "remove_tags")
            a.tagIds.forEach((id) => add("tag", id));
          if ("repositoryId" in a) add("repository", a.repositoryId);
          if (a.kind === "assign") add("member", a.userId);
          if (a.kind === "delegate") add("agent", a.agentId);
          if (a.kind === "notify") a.userIds.forEach((id) => add("member", id));
        }
      }
      break;
  }
  return [
    ...new Map(refs.map((ref) => [`${ref.kind}:${ref.id}`, ref])).values(),
  ];
}
// Publication is independent of any one issue. Conservatively retain all workspace
// policies so a definition cannot evade a policy by choosing a narrower run filter.
export function validateWorkflowPolicies(
  graph: WorkflowGraph,
  policies: Configuration[],
): DefinitionProblem[] {
  const problems: DefinitionProblem[] = [];
  const protectedNodes = graph.nodes.filter(
    (n) =>
      (n.kind === "agent" && n.repositoryIds.length > 0) ||
      (n.kind === "action" &&
        ["merge", "open_pr", "update_pr", "webhook"].includes(n.action.kind)),
  );
  for (const policy of policies) {
    if (policy.definition.kind !== "policy") continue;
    const p = policy.definition;
    if (
      !protectedNodes.length &&
      !graph.nodes.some(
        (n) => n.kind === "checkpoint" && n.policyIds.includes(policy.id),
      )
    )
      continue;
    if (p.unresolvedApprover)
      problems.push({
        nodeId: null,
        message: `${p.name}: configure ${p.unresolvedApprover} approvers`,
      });
    for (const kind of p.checkpointKinds) {
      const checkpoints = new Set(
        graph.nodes
          .filter(
            (n) =>
              n.kind === "checkpoint" &&
              n.checkpointKind === kind &&
              n.policyIds.includes(policy.id),
          )
          .map((n) => n.id),
      );
      if (!checkpoints.size) {
        problems.push({
          nodeId: null,
          message: `${p.name} requires a ${kind.replaceAll("_", " ")} checkpoint`,
        });
        continue;
      }
      // Plan approval precedes agent work; review precedes external protected effects.
      const targets = protectedNodes.filter(
        (n) =>
          kind === "plan_approval" ||
          kind === "input" ||
          kind === "decision" ||
          n.kind === "action",
      );
      for (const target of targets) {
        const seen = new Set<string>();
        const bypass = (id: string): boolean => {
          if (seen.has(id)) return false;
          if (id === target.id) return true;
          seen.add(id);
          return graph.edges
            .filter(
              (e) =>
                e.from === id &&
                !(
                  checkpoints.has(id) &&
                  (e.outcome === "approved" ||
                    (kind === "input" && e.outcome === "success"))
                ),
            )
            .some((e) => bypass(e.to));
        };
        const entry = startNode(graph);
        if (entry && bypass(entry.id))
          problems.push({
            nodeId: target.id,
            message: `${p.name}: every path to this step requires ${kind.replaceAll("_", " ")}`,
          });
      }
    }
  }
  return problems;
}

export type RunState = z.infer<typeof RunStateSchema>;
export type CheckpointKind = z.infer<typeof CheckpointKindSchema>;

export type TriggerDefinition = z.infer<typeof TriggerDefinitionSchema>;

export type IssueStatus = z.infer<typeof IssueStatusSchema>;
export const issueStatusLabels: Record<IssueStatus, string> = {
  backlog: "Backlog",
  active: "Active",
  done: "Done",
  canceled: "Canceled",
};
