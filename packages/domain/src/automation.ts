import { z } from "zod";
import {
  WorkflowFieldSchema,
  MAX_WORKFLOW_LIST_ITEMS,
  matchesWorkflowValue,
  sameWorkflowType,
  typeAtPath,
  type WorkflowValueType,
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
/** Whether this deployment can execute workflows. Not a run or job state. */
export const ExecutionUnavailableSchema = z
  .object({
    kind: z.literal("unavailable"),
    reason: z.enum(["execution_disabled", "worker_unreachable"]),
  })
  .strict();
export type ExecutionUnavailable = z.infer<typeof ExecutionUnavailableSchema>;
export const ExecutionCapabilitySchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("available"),
      agentRuntime: z.string().min(1),
      /** True when agents or effects are simulated adapters. */
      simulated: z.boolean(),
    })
    .strict(),
  ExecutionUnavailableSchema,
]);
export type ExecutionCapability = z.infer<typeof ExecutionCapabilitySchema>;
/** Result of a start command: admitted only after the run row is committed. */
export const RunAdmissionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("admitted"), runId: z.uuid() }).strict(),
  ExecutionUnavailableSchema,
]);
export type RunAdmission = z.infer<typeof RunAdmissionSchema>;
/** Result of a cancel or checkpoint command. */
export const ExecutionCommandResultSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("accepted") }).strict(),
  ExecutionUnavailableSchema,
]);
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
/** Provider and model an agent runs on; credentials resolve per deployment. */
export const AgentModelSchema = z
  .object({
    provider: z.string().trim().min(1).max(64),
    model: z.string().trim().min(1).max(200),
  })
  .strict();
export const defaultAgentModel: z.infer<typeof AgentModelSchema> = {
  provider: "anthropic",
  model: "claude-sonnet-5-5",
};
/** An external MCP server attached to the agent's sessions alongside the product tools. */
export const ExternalMcpServerSchema = z
  .object({
    name: z.string().regex(/^[a-z][a-z0-9_-]{0,63}$/),
    url: z.url().refine((v) => new URL(v).protocol === "https:", "Use HTTPS"),
  })
  .strict();
export const AgentDefinitionSchema = z
  .object({
    kind: z.literal("agent"),
    name,
    description,
    instructions: description,
    repositoryIds: z.array(RepositoryIdSchema).max(100),
    model: AgentModelSchema,
    mcpServers: z.array(ExternalMcpServerSchema).max(20),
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
/**
 * A value produced by a step: a Start parameter, an Agent or Action output,
 * or a For each item. `path` selects a nested object or reference field.
 */
export const OutputRefSchema = z
  .object({
    nodeId: z.uuid(),
    output: z.string().min(1).max(64),
    path: z.array(outputName).max(8).optional(),
  })
  .strict();
export type OutputRef = z.infer<typeof OutputRefSchema>;
export const InputSchema = z
  .object({ name: outputName, from: OutputRefSchema.nullable() })
  .strict();
export type Input = z.infer<typeof InputSchema>;

/**
 * An Action parameter holds a fixed value by default; connecting a data wire
 * binds it to an earlier step's output instead.
 */
const bindable = <T extends z.ZodType>(value: T) =>
  z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("literal"), value }).strict(),
    z.object({ kind: z.literal("bound"), from: OutputRefSchema }).strict(),
  ]);
/** Proposal-shaped parameters accept wires only; `from` is null while drafting. */
const boundOnly = z
  .object({ kind: z.literal("bound"), from: OutputRefSchema.nullable() })
  .strict();
/** The issue an issue Action changes: the run's issue, or a bound issue reference. */
const issueTarget = bindable(z.literal("run_issue"));
export const runIssueTarget = {
  kind: "literal",
  value: "run_issue",
} as const satisfies z.infer<typeof issueTarget>;
export type BindableParam =
  | { kind: "literal"; value: unknown }
  | z.infer<typeof boundOnly>
  | { kind: "bound"; from: OutputRef };
export const ActionSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("add_tags"),
      issue: issueTarget,
      tagIds: bindable(ids),
    })
    .strict(),
  z
    .object({
      kind: z.literal("remove_tags"),
      issue: issueTarget,
      tagIds: bindable(ids),
    })
    .strict(),
  z
    .object({
      kind: z.literal("set_status"),
      issue: issueTarget,
      status: bindable(IssueStatusSchema),
    })
    .strict(),
  z
    .object({
      kind: z.literal("assign"),
      issue: issueTarget,
      userId: UserIdSchema.nullable(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("delegate"),
      issue: issueTarget,
      agentId: z.uuid().nullable(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("comment"),
      issue: issueTarget,
      body: bindable(description.min(1)),
    })
    .strict(),
  z.object({ kind: z.literal("create_issues"), proposals: boundOnly }).strict(),
  z
    .object({
      kind: z.literal("update_issue"),
      issue: issueTarget,
      proposal: boundOnly,
    })
    .strict(),
  z
    .object({
      kind: z.literal("open_pr"),
      repositoryId: RepositoryIdSchema.nullable(),
      title: name,
      candidate: boundOnly.default({ kind: "bound", from: null }),
    })
    .strict(),
  z
    .object({
      kind: z.literal("update_pr"),
      repositoryId: RepositoryIdSchema.nullable(),
      codeChange: boundOnly.default({ kind: "bound", from: null }),
      candidate: boundOnly.default({ kind: "bound", from: null }),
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
      message: bindable(description),
    })
    .strict(),
  z
    .object({
      kind: z.literal("webhook"),
      url: z.url().refine((v) => new URL(v).protocol === "https:", "Use HTTPS"),
    })
    .strict(),
]);
export type Action = z.infer<typeof ActionSchema>;
export type ActionKind = Action["kind"];

/** Editor presets for proposal shapes; ordinary object schemas, not runtime types. */
export const IssueCreateProposalType: WorkflowValueType = {
  kind: "object",
  fields: [
    { name: "title", type: "string" },
    { name: "description", type: "string" },
    { name: "tagIds", type: { kind: "array", items: "string" } },
  ],
};
export const IssueUpdateProposalType: WorkflowValueType = {
  kind: "object",
  fields: [
    { name: "title", type: "string" },
    { name: "description", type: "string" },
  ],
};
/** Isolated revisions prepared by an agent; opening a PR creates a code-change reference. */
export const CodeCandidatesType: WorkflowValueType = {
  kind: "array",
  items: {
    kind: "object",
    fields: [
      { name: "repositoryId", type: "string" },
      { name: "baseRevision", type: "string" },
      { name: "revision", type: "string" },
    ],
  },
};
export type ActionParam = {
  /** Field name in the Action definition. */
  name: string;
  label: string;
  type: WorkflowValueType;
  param: BindableParam;
  /** Proposal-shaped parameters accept data wires only. */
  wireOnly: boolean;
};
/**
 * The bindable parameters of an Action, in pin order. The single description
 * shared by validation, the editor's data pins and the interpreter.
 */
export function actionParams(action: Action): ActionParam[] {
  const issue = (a: { issue: z.infer<typeof issueTarget> }): ActionParam => ({
    name: "issue",
    label: "Issue",
    type: "issue",
    param: a.issue,
    wireOnly: false,
  });
  const tags = { kind: "array", items: "string" } as const;
  switch (action.kind) {
    case "add_tags":
    case "remove_tags":
      return [
        issue(action),
        {
          name: "tagIds",
          label: "Tags",
          type: tags,
          param: action.tagIds,
          wireOnly: false,
        },
      ];
    case "set_status":
      return [
        issue(action),
        {
          name: "status",
          label: "Status",
          type: "string",
          param: action.status,
          wireOnly: false,
        },
      ];
    case "assign":
    case "delegate":
      return [issue(action)];
    case "comment":
      return [
        issue(action),
        {
          name: "body",
          label: "Comment",
          type: "string",
          param: action.body,
          wireOnly: false,
        },
      ];
    case "create_issues":
      return [
        {
          name: "proposals",
          label: "Proposals",
          type: { kind: "array", items: IssueCreateProposalType },
          param: action.proposals,
          wireOnly: true,
        },
      ];
    case "update_issue":
      return [
        issue(action),
        {
          name: "proposal",
          label: "Proposal",
          type: IssueUpdateProposalType,
          param: action.proposal,
          wireOnly: true,
        },
      ];
    case "open_pr":
      return [
        {
          name: "candidate",
          label: "Code candidates",
          type: CodeCandidatesType,
          param: action.candidate,
          wireOnly: true,
        },
      ];
    case "update_pr":
      return [
        {
          name: "codeChange",
          label: "Pull request",
          type: "code_change",
          param: action.codeChange,
          wireOnly: true,
        },
        {
          name: "candidate",
          label: "Code candidates",
          type: CodeCandidatesType,
          param: action.candidate,
          wireOnly: true,
        },
      ];
    case "notify":
      return [
        {
          name: "message",
          label: "Message",
          type: "string",
          param: action.message,
          wireOnly: false,
        },
      ];
    default:
      return [];
  }
}
/** Committed results an Action returns as new versioned references. */
export function actionOutputs(action: Action): Output[] {
  switch (action.kind) {
    case "add_tags":
    case "remove_tags":
    case "set_status":
    case "assign":
    case "delegate":
    case "comment":
    case "update_issue":
      return [{ name: "issue", type: "issue" }];
    case "create_issues":
      return [{ name: "issues", type: { kind: "array", items: "issue" } }];
    case "open_pr":
    case "update_pr":
      return [{ name: "codeChange", type: "code_change" }];
    default:
      return [];
  }
}
/** Sets or clears the binding of one Action parameter. Clearing restores the default fixed value. */
export function bindActionParam(
  action: Action,
  name: string,
  from: OutputRef | null,
): Action {
  const param = actionParams(action).find((p) => p.name === name);
  if (!param) return action;
  const next: BindableParam = from
    ? { kind: "bound", from }
    : param.wireOnly
      ? { kind: "bound", from: null }
      : { kind: "literal", value: defaultActionLiteral(action.kind, name) };
  return ActionSchema.parse({ ...action, [name]: next });
}
function defaultActionLiteral(kind: ActionKind, name: string): unknown {
  if (name === "issue") return "run_issue";
  if (name === "tagIds") return [];
  if (name === "status") return "active";
  if (name === "body") return kind === "comment" ? "Workflow update" : "";
  return "";
}
const coordinate = z.number().finite().min(0).max(100000);
const node = {
  id: z.uuid(),
  name,
  maxIterations: z.number().int().min(1).max(1000).nullable(),
  /** Graph placement; null means the editor lays the step out automatically. */
  position: z.object({ x: coordinate, y: coordinate }).strict().nullable(),
};
export const AgentToolsSchema = z
  .object({
    /** Grants the `read_*_latest` tools; fresh versions return as new references. */
    allowLatestContext: z.boolean(),
  })
  .strict();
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
      tools: AgentToolsSchema,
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
      /** Values shown to reviewers; the decision is bound to their exact content. */
      inputs: z.array(InputSchema).max(20),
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
            path: z.array(outputName).max(8).optional(),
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
  /** A collection block owns iteration; its paired boundary collects each item. */
  z
    .object({
      ...node,
      kind: z.literal("for_each"),
      endId: z.uuid(),
      items: OutputRefSchema.nullable(),
      concurrency: z.number().int().min(1).max(256).default(1),
    })
    .strict(),
  /** A sequential repeat block stops at its condition or finite iteration limit. */
  z.object({ ...node, kind: z.literal("loop"), endId: z.uuid() }).strict(),
  /** The right boundary of a loop. No route returns to the entry. */
  z
    .object({
      ...node,
      kind: z.literal("loop_end"),
      inputs: z.array(InputSchema).max(50),
      until: OutputRefSchema.nullable(),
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
export type NodeOf<K extends WorkflowNodeKind> = Extract<
  WorkflowNode,
  { kind: K }
>;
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
  "item",
  "done",
]);
export type WorkflowOutcome = z.infer<typeof WorkflowOutcomeSchema>;
/** Outcomes through which a parallel branch counts as succeeded at its join. */
export const successfulOutcomes: ReadonlySet<WorkflowOutcome> = new Set([
  "next",
  "success",
  "approved",
  "true",
  "done",
]);
/** Most items a For each accepts; collections never exceed it. */
export const MAX_FOR_EACH_ITEMS = MAX_WORKFLOW_LIST_ITEMS;
export const MAX_FOR_EACH_CONCURRENCY = 256;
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
    case "for_each":
    case "loop":
      return ["item"];
    case "loop_end":
      return ["done", "failure"];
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
  return graph.nodes.find((n): n is NodeOf<"start"> => n.kind === "start");
}
/** Run parameters are declared by the Start step and read by later steps as its outputs. */
export function workflowParameters(graph: WorkflowGraph): Output[] {
  return startNode(graph)?.parameters ?? [];
}
/** Element type of the collection a For each iterates, when it is bound to a list. */
export function forEachItemType(
  graph: WorkflowGraph,
  node: NodeOf<"for_each">,
): WorkflowValueType | undefined {
  if (!node.items || node.items.nodeId === node.id) return undefined;
  const source = findOutput(graph, node.items);
  return source &&
    typeof source.type === "object" &&
    source.type.kind === "array"
    ? source.type.items
    : undefined;
}
/** Named values a step makes available to later steps. */
export function nodeDataOutputs(
  graph: WorkflowGraph,
  node: WorkflowNode,
  resolving: ReadonlySet<string> = new Set(),
): Output[] {
  if (resolving.has(node.id)) return [];
  const seen = new Set([...resolving, node.id]);
  switch (node.kind) {
    case "start":
      return node.parameters;
    case "agent":
      return node.outputs;
    case "action":
      return actionOutputs(node.action);
    case "checkpoint":
      return node.checkpointKind === "input"
        ? [{ name: "answer", type: "string" }]
        : [];
    case "for_each": {
      const source = node.items
        ? findOutput(graph, node.items, seen)
        : undefined;
      const item =
        source &&
        typeof source.type === "object" &&
        source.type.kind === "array"
          ? source.type.items
          : undefined;
      return [
        ...(item ? [{ name: "item", type: item }] : []),
        { name: "index", type: "number" },
      ];
    }
    case "loop": {
      const end = graph.nodes.find(
        (n) => n.id === node.endId && n.kind === "loop_end",
      );
      const results = end
        ? nodeDataOutputs(graph, end, seen)[0]?.type
        : undefined;
      return [
        { name: "index", type: "number" },
        ...(results ? [{ name: "previous", type: results }] : []),
      ];
    }
    case "loop_end": {
      const fields = node.inputs.flatMap((input) => {
        const output = input.from
          ? findOutput(graph, input.from, seen)
          : undefined;
        return output ? [{ name: input.name, type: output.type }] : [];
      });
      return [
        {
          name: "results",
          type: { kind: "array", items: { kind: "object", fields } },
        },
      ];
    }
    default:
      return [];
  }
}
/** The outcome through which a producer publishes its values. */
export function producingOutcome(node: WorkflowNode): WorkflowOutcome | null {
  switch (node.kind) {
    case "start":
      return "next";
    case "agent":
    case "action":
      return "success";
    case "checkpoint":
      return node.checkpointKind === "input" ? "success" : null;
    case "for_each":
    case "loop":
      return "item";
    case "loop_end":
      return "done";
    default:
      return null;
  }
}
/** Values a step reads from earlier steps, in data pin order. */
export function nodeInputs(node: WorkflowNode): Input[] {
  switch (node.kind) {
    case "agent":
    case "checkpoint":
      return node.inputs;
    case "loop_end":
      return [
        ...node.inputs,
        ...(node.until ? [{ name: "until", from: node.until }] : []),
      ];
    case "end":
      return node.outcome === "succeeded" ? node.inputs : [];
    case "condition":
      return node.condition.kind === "output"
        ? [
            {
              name: node.condition.output,
              from: node.condition.nodeId
                ? {
                    nodeId: node.condition.nodeId,
                    output: node.condition.output,
                    ...(node.condition.path?.length
                      ? { path: node.condition.path }
                      : {}),
                  }
                : null,
            },
          ]
        : [];
    case "action":
      return actionParams(node.action).map((p) => ({
        name: p.name,
        from: p.param.kind === "bound" ? p.param.from : null,
      }));
    case "for_each":
      return [{ name: "items", from: node.items }];
    default:
      return [];
  }
}
/** Steps whose inputs are a list the author extends, rather than fixed slots. */
export function hasOpenInputs(node: WorkflowNode): boolean {
  return (
    node.kind === "agent" ||
    node.kind === "checkpoint" ||
    node.kind === "loop_end"
  );
}
/**
 * Sets or clears the binding of input `index`. Fixed slots (Actions, For each,
 * Conditions, End) keep their names; open inputs (Agent, Checkpoint) append a
 * uniquely named input when `index` is past the end.
 */
export function bindNodeInput(
  node: WorkflowNode,
  index: number,
  from: OutputRef | null,
): WorkflowNode {
  switch (node.kind) {
    case "agent":
    case "checkpoint":
    case "end":
    case "loop_end": {
      if (
        node.kind === "loop_end" &&
        node.until &&
        index === node.inputs.length
      )
        return { ...node, until: from };
      if (node.inputs[index])
        return {
          ...node,
          inputs: node.inputs.map((input, i) =>
            i === index ? { ...input, from } : input,
          ),
        };
      if (!from || node.kind === "end") return node;
      const taken = new Set(node.inputs.map((i) => i.name));
      const base = from.path?.at(-1) ?? from.output;
      let name = base;
      for (let n = 2; taken.has(name); n++) name = `${base}${n}`;
      return { ...node, inputs: [...node.inputs, { name, from }] };
    }
    case "condition":
      return node.condition.kind === "output"
        ? {
            ...node,
            condition: {
              ...node.condition,
              nodeId: from?.nodeId ?? "",
              output: from?.output ?? "",
              path: from?.path,
            },
          }
        : node;
    case "action": {
      const param = actionParams(node.action)[index];
      return param
        ? { ...node, action: bindActionParam(node.action, param.name, from) }
        : node;
    }
    case "for_each":
      return index === 0 ? { ...node, items: from } : node;
    default:
      return node;
  }
}
/** Clears every binding that reads from one of `removed`. */
export function unbindRemovedSources(
  node: WorkflowNode,
  removed: ReadonlySet<string>,
): WorkflowNode {
  return nodeInputs(node).reduceRight(
    (current, input, index) =>
      input.from && removed.has(input.from.nodeId)
        ? bindNodeInput(current, index, null)
        : current,
    node,
  );
}
/** The declared output a reference names, with its type resolved through `path`. */
export function findOutput(
  graph: WorkflowGraph,
  ref: OutputRef,
  resolving: ReadonlySet<string> = new Set(),
): Output | undefined {
  const producer = graph.nodes.find((n) => n.id === ref.nodeId);
  const output = producer
    ? nodeDataOutputs(graph, producer, resolving).find(
        (o) => o.name === ref.output,
      )
    : undefined;
  if (!output || !ref.path?.length) return output;
  const type = typeAtPath(output.type, ref.path);
  return type ? { name: ref.path.at(-1)!, type } : undefined;
}
/**
 * Why `from` cannot feed input `index` of `node`, or null when it can. The one
 * rule shared by publication, source pickers and graph drop feedback.
 */
export function inputBindingProblem(
  graph: WorkflowGraph,
  node: WorkflowNode,
  index: number | null,
  from: OutputRef,
): string | null {
  const output = findOutput(graph, from);
  if (!output || from.nodeId === node.id)
    return "Choose another step’s data pin";
  if (node.kind === "loop_end") {
    if (index === node.inputs.length && node.until)
      return output.type === "boolean" &&
        !collectionBindingProblem(graph, node, from)
        ? null
        : "Choose a boolean from this block’s body";
    return collectionBindingProblem(graph, node, from);
  }
  if (!isOutputAvailable(graph, node.id, from))
    return "The source must succeed before this step on every path";
  const input = index === null ? undefined : nodeInputs(node)[index];
  switch (node.kind) {
    case "condition":
      return node.condition.kind === "output" &&
        typeof node.condition.equals === output.type
        ? null
        : "Connect a value of the same type";
    case "end": {
      const contract = graph.outputs.find((o) => o.name === input?.name);
      return node.outcome === "succeeded" &&
        contract &&
        sameWorkflowType(contract.type, output.type)
        ? null
        : "Connect a matching workflow return value";
    }
    case "action": {
      const param =
        index === null ? undefined : actionParams(node.action)[index];
      if (!param) return "Choose a data input";
      return sameWorkflowType(param.type, output.type)
        ? null
        : `${param.label} needs ${workflowTypeName(param.type)}`;
    }
    case "for_each":
      return typeof output.type === "object" && output.type.kind === "array"
        ? null
        : "For each needs a list";
    case "agent":
    case "checkpoint":
      return null;
    default:
      return "Choose a data input";
  }
}
function workflowTypeName(type: WorkflowValueType): string {
  if (typeof type === "string") return `a ${type.replaceAll("_", " ")}`;
  return type.kind === "array" ? "a list" : "an object with matching fields";
}

export type ParallelRegion = {
  parallel: NodeOf<"parallel">;
  join: NodeOf<"join"> | undefined;
  /** Steps each branch runs before arriving at the join. */
  branches: { edge: WorkflowEdge; nodes: Set<string> }[];
};
/** Steps reachable from `entry` without passing `stop`. */
function regionFrom(graph: WorkflowGraph, entry: string, stop: string) {
  const nodes = new Set<string>(),
    pending = [entry];
  while (pending.length) {
    const id = pending.pop()!;
    if (id === stop || nodes.has(id)) continue;
    nodes.add(id);
    for (const e of graph.edges) if (e.from === id) pending.push(e.to);
  }
  return nodes;
}
/** Each parallel step with the steps its branches cover, stopping at its join. */
export function parallelRegions(graph: WorkflowGraph): ParallelRegion[] {
  return graph.nodes.flatMap((parallel) => {
    if (parallel.kind !== "parallel") return [];
    const join = graph.nodes.find(
      (n): n is NodeOf<"join"> => n.id === parallel.joinId && n.kind === "join",
    );
    const branches = graph.edges
      .filter((e) => e.from === parallel.id && e.outcome === "branch")
      .map((edge) => ({
        edge,
        nodes: regionFrom(graph, edge.to, parallel.joinId),
      }));
    return [{ parallel, join, branches }];
  });
}
export type LoopNode = NodeOf<"for_each"> | NodeOf<"loop">;
export const isLoop = (node: WorkflowNode): node is LoopNode =>
  node.kind === "for_each" || node.kind === "loop";
export type LoopRegion = {
  owner: LoopNode;
  entry: WorkflowEdge | undefined;
  end: NodeOf<"loop_end"> | undefined;
  body: Set<string>;
};
/** Structured body membership stops at the completion boundary, never at the entry. */
export function loopRegions(graph: WorkflowGraph): LoopRegion[] {
  return graph.nodes.filter(isLoop).map((owner) => {
    const entry = graph.edges.find(
      (e) => e.from === owner.id && e.outcome === "item",
    );
    const end = graph.nodes.find(
      (n): n is NodeOf<"loop_end"> =>
        n.id === owner.endId && n.kind === "loop_end",
    );
    const body = entry
      ? regionFrom(graph, entry.to, owner.endId)
      : new Set<string>();
    for (const id of body)
      if (graph.nodes.find((n) => n.id === id)?.kind === "end") body.delete(id);
    return { owner, entry, end, body };
  });
}

/**
 * Producers whose values are guaranteed at each execution input. Data wires
 * never schedule work. A producer contributes values only on its producing
 * outcome (Start next, Agent/Action success, For each item); every new attempt
 * clears its previous values before choosing an outcome.
 *
 * Ordinary merges intersect facts. A structured Join unions the guarantees of
 * its branches, since every branch arrives. Only an `all` Join's success route
 * may assume successful arrivals from every branch; `any` cannot identify a
 * particular successful branch. Starting a Parallel region clears its prior
 * branch values so a repeated region cannot expose an earlier activation. A
 * For each clears its body on every iteration and on `done`, so body values
 * never outlive their iteration.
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
  const loops = new Map(loopRegions(graph).map((r) => [r.owner.id, r]));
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
    graph.nodes
      .filter((n) => nodeDataOutputs(graph, n).length > 0)
      .map((n) => n.id),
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
    if (nodes.get(id)?.kind === "loop_end")
      return intersection(
        (incoming.get(id) ?? []).filter((e) =>
          successfulOutcomes.has(e.outcome),
        ),
      );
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
      if (n?.kind === "parallel")
        for (const branch of parallels.get(n.id)?.branches ?? [])
          for (const id of branch.nodes) next.delete(id);
      if (n && isLoop(n))
        for (const id of loops.get(n.id)?.body ?? []) next.delete(id);
      if (n?.kind === "loop_end") {
        const loop = [...loops.values()].find((r) => r.end?.id === n.id);
        if (loop) {
          next.delete(loop.owner.id);
          for (const id of loop.body) next.delete(id);
        }
      }
      if (
        n &&
        producers.has(edge.from) &&
        reached.has(edge.from) &&
        producingOutcome(n) === edge.outcome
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

/** A loop’s per-iteration values stay inside its body. */
export function isOutputAvailable(
  graph: WorkflowGraph,
  consumerId: string,
  ref: OutputRef,
): boolean {
  if (
    !findOutput(graph, ref) ||
    !availableDataSources(graph).get(consumerId)?.has(ref.nodeId)
  )
    return false;
  const region = loopRegions(graph).find((r) => r.owner.id === ref.nodeId);
  return (
    !region || region.body.has(consumerId) || region.end?.id === consumerId
  );
}
/** Collected fields must be guaranteed on every successful arrival at the boundary. */
export function collectionBindingProblem(
  graph: WorkflowGraph,
  node: NodeOf<"loop_end">,
  ref: OutputRef,
): string | null {
  const region = loopRegions(graph).find((r) => r.end?.id === node.id);
  if (!region?.body.has(ref.nodeId) || !findOutput(graph, ref))
    return "Choose an output from this block’s body";
  if (!isOutputAvailable(graph, node.id, ref))
    return "The collected output must succeed on every successful completion path";
  return null;
}

/** A step bounds every cycle through it when it has an iteration limit or iterates a collection. */
const bounded = (n: WorkflowNode | undefined) =>
  !!n && !isLoop(n) && n.kind !== "loop_end" && !!n.maxIterations;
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
    if (
      n.kind === "loop_end" &&
      new Set(n.inputs.map((i) => i.name)).size !== n.inputs.length
    )
      add("Collected field names must be unique", n.id);
    if (hasOpenInputs(n)) {
      const inputs = nodeInputs(n);
      if (new Set(inputs.map((i) => i.name)).size !== inputs.length)
        add("Input names must be unique", n.id);
    }
    // A fixed Action value needs no wire; every other input slot must be bound.
    const fixed =
      n.kind === "action"
        ? actionParams(n.action).map((p) => p.param.kind === "literal")
        : [];
    if (n.kind !== "end" && n.kind !== "condition")
      for (const [index, input] of nodeInputs(n).entries())
        if (
          !fixed[index] &&
          (!input.from ||
            input.from.nodeId === n.id ||
            !findOutput(graph, input.from))
        )
          add(
            n.kind === "for_each" && index === 0
              ? "Choose the list to iterate"
              : `Choose a source for ${input.name}`,
            n.id,
          );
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
        output = c.nodeId
          ? findOutput(graph, {
              nodeId: c.nodeId,
              output: c.output,
              path: c.path,
            })
          : undefined;
      if (!output || !matchesWorkflowValue(output.type, c.equals))
        add("Choose a declared output with a matching value type", n.id);
    }
    // Typed fixed slots: action parameters and the For each collection.
    if (n.kind === "action" || n.kind === "for_each" || n.kind === "loop_end")
      nodeInputs(n).forEach((input, index) => {
        if (!input.from || !findOutput(graph, input.from)) return;
        const problem = inputBindingProblem(graph, n, index, input.from);
        if (problem && !problem.startsWith("The source must succeed"))
          add(problem, n.id);
      });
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
  const loopOwners = new Map<string, number>();
  for (const { owner, entry, end, body } of loopRegions(graph)) {
    if (!end) {
      add("This block needs its completion boundary", owner.id);
      continue;
    }
    loopOwners.set(end.id, (loopOwners.get(end.id) ?? 0) + 1);
    if (owner.kind === "loop" && !owner.maxIterations)
      add("Set a finite repeat limit", owner.id);
    if (owner.kind === "for_each" && end.until)
      add("Only Repeat blocks have a stopping condition", end.id);
    if (end.until && findOutput(graph, end.until)?.type !== "boolean")
      add("Choose a boolean stopping condition", end.id);
    if (!entry) continue;
    if (!graph.edges.some((e) => e.to === end.id && body.has(e.from)))
      add("Connect the body to its completion boundary", owner.id);
    if (body.has(owner.id))
      add("The body cannot return to the block entry", owner.id);
    for (const id of body) {
      const member = nodes.get(id);
      if (member?.kind === "end") continue;
      if (
        member?.kind === "loop_end" &&
        !graph.nodes.some((n) => isLoop(n) && n.endId === id && body.has(n.id))
      )
        add("A body cannot leave through another block’s completion", id);
      if (
        member?.kind === "join" &&
        !regions.some((r) => r.join?.id === id && body.has(r.parallel.id))
      )
        add("A body cannot leave through another parallel block’s join", id);
      if (
        graph.edges.some(
          (e) => e.to === id && e.id !== entry.id && !body.has(e.from),
        )
      )
        add(`Only ${owner.name} can enter this body`, id);
    }
    for (const e of graph.edges) {
      if (e.to === end.id && !body.has(e.from))
        add("Only this block’s body can reach its completion boundary", end.id);
      if (e.from === end.id && (body.has(e.to) || e.to === owner.id))
        add("Completion must continue outside the block", end.id);
    }
  }
  for (const n of graph.nodes)
    if (n.kind === "loop_end" && loopOwners.get(n.id) !== 1)
      add("A completion boundary belongs to exactly one block", n.id);

  // Item limits bound a block’s internal iteration, never an external graph cycle.
  for (const owner of graph.nodes.filter(isLoop)) {
    const seen = new Set<string>();
    const pending = (adjacency.get(owner.id) ?? []).map((e) => e.to);
    while (pending.length) {
      const id = pending.pop()!;
      if (id === owner.id) {
        add(
          "Use a Repeat enclosure instead of wiring back into a block",
          owner.id,
        );
        break;
      }
      if (seen.has(id)) continue;
      seen.add(id);
      for (const edge of adjacency.get(id) ?? []) pending.push(edge.to);
    }
  }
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
      if (bounded(nodes.get(id))) return false;
      if (id === target) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      return (adjacency.get(id) ?? []).some((e) => reaches(e.to, target));
    }
    if (
      !bounded(n) &&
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
  for (const n of graph.nodes)
    for (const input of nodeInputs(n)) {
      if (
        !input.from ||
        !nodes.has(input.from.nodeId) ||
        input.from.nodeId === n.id
      )
        continue;
      if (!isOutputAvailable(graph, n.id, input.from))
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
          if (
            (a.kind === "add_tags" || a.kind === "remove_tags") &&
            a.tagIds.kind === "literal"
          )
            a.tagIds.value.forEach((id) => add("tag", id));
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
export type AgentDefinition = z.infer<typeof AgentDefinitionSchema>;
export type EventKind = z.infer<typeof EventKindSchema>;
