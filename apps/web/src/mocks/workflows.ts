import {
  automations as historyRules,
  automationRuns as historyRecords,
} from "./workspace";
import {
  startSimulation as startHistoricalSimulation,
  advanceSimulation as advanceHistoricalSimulation,
} from "@/lib/simulation";
import type {
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowRun,
  WorkflowVersion,
} from "@/types/workspace";
import { createNode, tidyWorkflow } from "@/lib/workflow";
function node(
  type: WorkflowNode["type"],
  id: string,
  name: string,
): WorkflowNode {
  return { ...createNode(type, id), name };
}
function agent(
  id: string,
  name: string,
  role: "planning" | "coding" | "testing" | "docs" = "coding",
): WorkflowNode {
  const n = createNode("agent", id);
  if (n.type === "agent") {
    n.name = name;
    n.config.role = role;
    n.config.agent = `${role} agent`;
    n.outputs = [
      {
        id: `${id}-result`,
        name: role === "testing" ? "passed" : "result",
        type: role === "testing" ? "boolean" : "summary",
        required: true,
      },
    ];
  }
  return n;
}
function checkpoint(
  id: string,
  name: string,
  subtype: "approve plan" | "review" | "approve deploy" | "decision",
  security = false,
): WorkflowNode {
  const n = createNode("checkpoint", id);
  if (n.type === "checkpoint") {
    n.name = name;
    n.config.subtype = subtype;
    n.config.requiredCount = security ? 2 : 1;
    n.config.approvers = security
      ? [
          { kind: "team", id: "security" },
          { kind: "role", id: "Security approver" },
        ]
      : [{ kind: "team", id: "platform" }];
    n.lockedByPolicy = security ? "security" : "standard";
  }
  return n;
}
function edges(paths: [string, string, string?][]): WorkflowEdge[] {
  return paths.map(([source, target, outcome = "success"], i) => ({
    id: `${source}-${target}-${i}`,
    source,
    target,
    outcome,
    artifacts: [],
  }));
}
function definition(
  id: string,
  name: string,
  nodes: WorkflowNode[],
  paths: [string, string, string?][],
  policyId = "standard",
): WorkflowDefinition {
  return tidyWorkflow({
    schemaVersion: 1,
    id,
    name,
    description: `Reusable ${name.toLowerCase()} pipeline with explicit human checkpoints.`,
    teamId: id === "security" ? "security" : "platform",
    policyId,
    status: "published",
    workType: id === "security" ? "security" : "standard",
    nodes,
    edges: edges(paths),
    variables: [
      {
        name: "issue.title",
        type: "string",
        defaultValue: "Greeting fallback",
        required: true,
      },
      {
        name: "plan.risk",
        type: "string",
        defaultValue: "low",
        required: false,
      },
    ],
    budget: 30,
    editedAt: "2026-11-08T09:00:00Z",
  });
}
const merge = node("action", "merge", "Merge pull request");
if (merge.type === "action") merge.config.action = "merge";
const branch = node("condition", "branch", "Tests pass?");
if (branch.type === "condition") branch.config.expression = "{{tests.passed}}";
const loop = node("loop", "retry", "Fix up to three times");
export const bug = definition(
  "bug",
  "Bug to merge",
  [
    node("trigger", "trigger", "Bug created"),
    agent("plan", "Plan the change", "planning"),
    checkpoint("approve", "Plan approval", "approve plan"),
    agent("code", "Implement the plan"),
    agent("tests", "Run test suite", "testing"),
    branch,
    loop,
    agent("fix", "Fix failing tests"),
    checkpoint("review", "Code review", "review"),
    merge,
    node("end", "done", "Done"),
    {
      ...node("end", "failed", "Hand off after failure"),
      config: { outcome: "handed off" },
    } as WorkflowNode,
  ],
  [
    ["trigger", "plan"],
    ["plan", "approve"],
    ["plan", "failed", "failure"],
    ["approve", "code", "approved"],
    ["approve", "plan", "changes requested"],
    ["approve", "failed", "rejected"],
    ["approve", "failed", "timeout"],
    ["code", "tests"],
    ["code", "failed", "failure"],
    ["tests", "branch"],
    ["tests", "retry", "failure"],
    ["branch", "review", "pass"],
    ["branch", "retry", "fail"],
    ["retry", "fix", "retry"],
    ["retry", "failed", "exhausted"],
    ["fix", "tests"],
    ["fix", "failed", "failure"],
    ["review", "merge", "approved"],
    ["review", "retry", "changes requested"],
    ["review", "failed", "rejected"],
    ["review", "failed", "timeout"],
    ["merge", "done"],
    ["merge", "failed", "failure"],
  ],
);
if (bug.nodes[0]?.type === "trigger")
  bug.nodes[0].config.trigger = {
    type: "issue",
    event: "created",
    issueType: "Bug",
    excludeAgentCreated: true,
  };
const fork = node("fork", "fork", "Fan out by package");
if (fork.type === "fork") fork.config.joinId = "join";
const join = node("join", "join", "All packages verified");
if (join.type === "join") join.config.forkId = "fork";
const major = node("condition", "major", "Major or patch?");
if (major.type === "condition")
  major.config = {
    expression: "{{plan.risk}}",
    branches: ["major", "patch"],
    defaultBranch: "major",
  };
const patchMerge = structuredClone(merge);
patchMerge.id = "patch-merge";
patchMerge.name = "Auto-merge patches";
const notify = node("action", "notify", "Notify maintainers");
export const dependencies = definition(
  "dependencies",
  "Nightly dependency updates",
  [
    node("trigger", "trigger", "Nightly at 02:00"),
    fork,
    agent("package-a", "Update core package"),
    agent("package-b", "Update web package"),
    join,
    major,
    checkpoint("review", "Major update review", "review"),
    patchMerge,
    notify,
    node("end", "done", "Done"),
    node("end", "failed", "Failed"),
  ],
  [
    ["trigger", "fork"],
    ["fork", "package-a"],
    ["fork", "package-b"],
    ["package-a", "join"],
    ["package-b", "join"],
    ["package-a", "failed", "failure"],
    ["package-b", "failed", "failure"],
    ["join", "major"],
    ["major", "review", "major"],
    ["major", "patch-merge", "patch"],
    ["review", "patch-merge", "approved"],
    ["review", "failed", "rejected"],
    ["patch-merge", "notify"],
    ["patch-merge", "failed", "failure"],
    ["notify", "done"],
    ["notify", "failed", "failure"],
  ],
  "patch",
);
if (dependencies.nodes[0]?.type === "trigger")
  dependencies.nodes[0].config.trigger = {
    type: "schedule",
    cron: "0 2 * * *",
    description: "Nightly at 02:00",
    timezone: "Europe/Berlin",
  };
const deploy = node("action", "deploy", "Deploy security fix");
if (deploy.type === "action") {
  deploy.config.action = "deploy";
  deploy.config.production = true;
  deploy.config.target = "production";
}
const release = checkpoint(
  "release",
  "Release approval",
  "approve deploy",
  true,
);
if (release.type === "checkpoint")
  release.config.approvers.push({ kind: "role", id: "Release approver" });
export const security = definition(
  "security",
  "Security fix, full approval",
  [
    node("trigger", "trigger", "Security label added"),
    agent("plan", "Assess vulnerability", "planning"),
    checkpoint("decision", "Choose mitigation", "decision", true),
    checkpoint("approve", "Security plan approval", "approve plan", true),
    agent("code", "Implement mitigation"),
    agent("tests", "Verify mitigation", "testing"),
    checkpoint("review", "Security code review", "review", true),
    release,
    deploy,
    node("end", "done", "Done"),
    node("end", "failed", "Handed off"),
  ],
  [
    ["trigger", "plan"],
    ["plan", "decision"],
    ["plan", "failed", "failure"],
    ["decision", "approve", "approved"],
    ["decision", "failed", "rejected"],
    ["approve", "code", "approved"],
    ["approve", "plan", "changes requested"],
    ["approve", "failed", "timeout"],
    ["approve", "failed", "rejected"],
    ["code", "tests"],
    ["code", "failed", "failure"],
    ["tests", "review"],
    ["tests", "failed", "failure"],
    ["review", "release", "approved"],
    ["review", "failed", "rejected"],
    ["release", "deploy", "approved"],
    ["release", "failed", "timeout"],
    ["release", "failed", "rejected"],
    ["deploy", "done"],
    ["deploy", "failed", "failure"],
  ],
  "security",
);
if (security.nodes[0]?.type === "trigger")
  security.nodes[0].config.trigger = {
    type: "issue",
    event: "labeled",
    label: "security",
    excludeAgentCreated: true,
  };
export const ci = definition(
  "ci",
  "Fix failing CI",
  [
    node("trigger", "trigger", "CI failed on main"),
    agent("plan", "Inspect failure", "planning"),
    checkpoint("approve", "Plan approval", "approve plan"),
    agent("code", "Fix CI failure"),
    agent("tests", "Run CI checks", "testing"),
    checkpoint("review", "Review fix", "review"),
    node("end", "done", "Done"),
    node("end", "failed", "Failed"),
  ],
  [
    ["trigger", "plan"],
    ["plan", "approve"],
    ["plan", "failed", "failure"],
    ["approve", "code", "approved"],
    ["approve", "failed", "rejected"],
    ["code", "tests"],
    ["code", "failed", "failure"],
    ["tests", "review"],
    ["tests", "failed", "failure"],
    ["review", "done", "approved"],
    ["review", "failed", "rejected"],
  ],
);
if (ci.nodes[0]?.type === "trigger")
  ci.nodes[0].config.trigger = {
    type: "event",
    event: "ci failed",
    branch: "main",
  };
export const docs = definition(
  "docs",
  "Docs update",
  [
    node("trigger", "trigger", "Manual docs request"),
    agent("docs", "Update documentation", "docs"),
    checkpoint("review", "Review documentation", "review"),
    node("end", "done", "Done"),
    node("end", "failed", "Failed"),
  ],
  [
    ["trigger", "docs"],
    ["docs", "review"],
    ["docs", "failed", "failure"],
    ["review", "done", "approved"],
    ["review", "failed", "rejected"],
  ],
  "patch",
);
export const report = definition(
  "report",
  "Weekly flaky test report",
  [
    node("trigger", "trigger", "Monday at 09:00"),
    agent("tests", "Analyze flaky tests", "testing"),
    node("action", "notify", "Post summary"),
    node("end", "done", "Done"),
    node("end", "failed", "Failed"),
  ],
  [
    ["trigger", "tests"],
    ["tests", "notify"],
    ["tests", "failed", "failure"],
    ["notify", "done"],
    ["notify", "failed", "failure"],
  ],
  "patch",
);
docs.teamId = "product";
if (report.nodes[0]?.type === "trigger")
  report.nodes[0].config.trigger = {
    type: "schedule",
    cron: "0 9 * * 1",
    description: "Mondays at 09:00",
    timezone: "Europe/Berlin",
  };
const parallel = definition(
  "parallel",
  "Parallel refactor across packages",
  [
    node("trigger", "trigger", "Manual refactor request"),
    agent("plan", "Plan package boundaries", "planning"),
    checkpoint("approve", "Approve refactor plan", "approve plan"),
    fork,
    agent("package-a", "Refactor core package"),
    agent("package-b", "Refactor web package"),
    join,
    agent("tests", "Verify both packages", "testing"),
    checkpoint("review", "Review combined refactor", "review"),
    node("end", "done", "Done"),
    node("end", "failed", "Handed off"),
  ],
  [
    ["trigger", "plan"],
    ["plan", "approve"],
    ["plan", "failed", "failure"],
    ["approve", "fork", "approved"],
    ["approve", "plan", "changes requested"],
    ["approve", "failed", "rejected"],
    ["approve", "failed", "timeout"],
    ["fork", "package-a"],
    ["fork", "package-b"],
    ["package-a", "join"],
    ["package-b", "join"],
    ["package-a", "failed", "failure"],
    ["package-b", "failed", "failure"],
    ["join", "tests"],
    ["tests", "review"],
    ["tests", "failed", "failure"],
    ["review", "done", "approved"],
    ["review", "failed", "rejected"],
    ["review", "failed", "timeout"],
  ],
);
parallel.description =
  "Refactor core and web packages concurrently, then join for human review.";
const invalid = definition(
  "invalid",
  "Draft with problems",
  [
    node("trigger", "trigger", "Manual"),
    agent("code", "Unreachable coding step"),
    {
      ...loop,
      id: "retry",
      config: { maxAttempts: 0, exitOutcome: "exhausted" },
    } as WorkflowNode,
    node("end", "done", "Done"),
  ],
  [
    ["trigger", "retry"],
    ["retry", "done"],
  ],
);
invalid.status = "draft";
const unsafe = definition(
  "unsafe",
  "Production without approval",
  [node("trigger", "trigger", "Manual"), deploy, node("end", "done", "Done")],
  [
    ["trigger", "deploy"],
    ["deploy", "done"],
  ],
  "release",
);
unsafe.status = "draft";
unsafe.workType = "production";
export const workflows: WorkflowDefinition[] = [
  bug,
  dependencies,
  security,
  ci,
  docs,
  report,
  parallel,
  invalid,
  unsafe,
];
export const workflowVersions: WorkflowVersion[] = workflows
  .filter((w) => w.status === "published")
  .flatMap((w) =>
    Array.from({ length: w.id === "bug" ? 3 : 1 }, (_, i) => {
      const d = structuredClone(w);
      if (w.id === "bug" && i === 0) {
        d.nodes = d.nodes.filter((n) => n.id !== "fix");
        d.edges = d.edges.filter(
          (e) => e.source !== "fix" && e.target !== "fix",
        );
      }
      if (w.id === "bug" && i === 1)
        d.nodes = d.nodes.map((n) =>
          n.id === "plan" ? { ...n, name: "Initial planning step" } : n,
        );
      return {
        id: `${w.id}-v${i + 1}`,
        workflowId: w.id,
        version: i + 1,
        definition: d,
        changelog:
          i === 0
            ? "Initial publication"
            : i === 1
              ? "Add bounded fix iteration"
              : "Clarify planning and review",
        publishedBy: "maya",
        publishedAt: `2026-11-0${5 + i}T09:00:00Z`,
      };
    }),
  );
const runSpecs = [
  ["bug", "waiting on human", "approve"],
  ["dependencies", "running", "package-a"],
  ["bug", "failed", "retry"],
  ["security", "over budget", "code"],
  ["bug", "running", "fix"],
  ["bug", "running", "code"],
] as const;
export const workflowRuns: WorkflowRun[] = runSpecs.map(
  ([workflowId, status, active], i) => {
    const d = workflows.find((w) => w.id === workflowId)!;
    const index = d.nodes.findIndex((n) => n.id === active);
    return {
      id: `WR-${i + 1}`,
      workflowId,
      version:
        workflowId === "bug" && i !== 5 ? 3 : workflowId === "bug" ? 2 : 1,
      teamId: d.teamId,
      taskId: i === 0 ? "TASK-1" : undefined,
      status,
      origin: {
        kind: "automation",
        workflowId,
        automationId:
          workflowId === "dependencies"
            ? "auto-2"
            : workflowId === "security"
              ? "auto-5"
              : "auto-1",
        summary:
          workflowId === "dependencies" ? "Nightly dependency updates" : d.name,
      },
      test: false,
      context: { "issue.title": "Greeting fallback", "plan.risk": "low" },
      nodes: d.nodes.map((n, j) => ({
        nodeId: n.id,
        status:
          n.id === active
            ? status
            : i === 1 && n.id === "package-b"
              ? "running"
              : j < index
                ? "succeeded"
                : "pending",
        durationSeconds: j <= index ? 30 + j * 12 : 0,
        cost: j <= index ? (i === 3 ? 6 : 0.3) : 0,
        attempt: n.id === "fix" ? 2 : n.id === "retry" && i === 2 ? 3 : 1,
        maxAttempts: 3,
        logs:
          j <= index
            ? [`Sample ${n.name} started`, `Sample evidence for ${n.id}`]
            : [],
        toolCalls:
          n.type === "agent"
            ? [
                {
                  tool: "read_file",
                  summary: "Inspect repository context",
                  at: "2026-11-08T09:01:00Z",
                },
              ]
            : [],
        artifacts:
          j < index
            ? [
                {
                  id: `artifact-${n.id}`,
                  nodeId: n.id,
                  type: "summary",
                  name: "Evidence",
                  value: "Sample output; no execution performed.",
                },
              ]
            : [],
        approvals: [],
        options:
          n.type === "checkpoint" && n.config.subtype === "decision"
            ? [
                {
                  id: "minimal",
                  label: "Minimal mitigation",
                  description: "Limit scope and verify the vulnerable path.",
                },
                {
                  id: "comprehensive",
                  label: "Comprehensive fix",
                  description:
                    "Update token validation and all dependent entry points.",
                },
              ]
            : undefined,
        events: [
          {
            at: "2026-11-08T09:00:00Z",
            title: "Node queued",
            detail: "Sample workflow context attached",
            status: "queued",
            actorId: "Workflow agent",
            actorKind: "agent",
          },
          {
            at: "2026-11-08T09:01:00Z",
            title:
              n.id === active ? status : j < index ? "Completed" : "Pending",
            detail: `Sample evidence for ${n.name}`,
            status:
              n.id === active ? status : j < index ? "succeeded" : "pending",
            actorId: "Workflow agent",
            actorKind: "agent",
          },
        ],
        ownerId: n.type === "checkpoint" ? "maya" : undefined,
      })),
      takenEdges: d.edges
        .filter(
          (e) =>
            d.nodes.findIndex((n) => n.id === e.source) < index &&
            e.outcome === "success",
        )
        .map((e) => e.id),
      startedAt: "2026-11-08T09:00:00Z",
      budget: d.budget,
    };
  },
);
/** Paths and completed approvals agree with node state, including retry outcomes. */
const samplePaths: [string, string, string][] = [
  ["trigger", "plan", "success"],
  ["plan", "approve", "success"],
  ["approve", "code", "approved"],
  ["code", "tests", "success"],
  ["tests", "branch", "success"],
  ["branch", "retry", "fail"],
  ["retry", "fix", "retry"],
  ["fix", "tests", "success"],
];
for (const [index, run] of workflowRuns.entries()) {
  const def = workflows.find((w) => w.id === run.workflowId)!;
  const path =
    index === 0
      ? samplePaths.slice(0, 2)
      : index === 1
        ? [
            ["trigger", "fork", "success"],
            ["fork", "package-a", "success"],
            ["fork", "package-b", "success"],
          ]
        : index === 2
          ? [...samplePaths, ["retry", "failed", "exhausted"]]
          : index === 3
            ? [
                ["trigger", "plan", "success"],
                ["plan", "decision", "success"],
                ["decision", "approve", "approved"],
                ["approve", "code", "approved"],
              ]
            : index === 4
              ? samplePaths.slice(0, 7)
              : samplePaths.slice(0, 3);
  run.takenEdges = def.edges
    .filter((edge) =>
      path.some(
        ([source, target, outcome]) =>
          edge.source === source &&
          edge.target === target &&
          edge.outcome === outcome,
      ),
    )
    .map((edge) => edge.id);
  const visited = new Set(
    def.edges
      .filter((edge) => run.takenEdges.includes(edge.id))
      .flatMap((edge) => [edge.source, edge.target]),
  );
  run.nodes = run.nodes.map((node) => {
    const definition = def.nodes.find((n) => n.id === node.nodeId)!;
    const status =
      visited.has(node.nodeId) && node.status === "pending"
        ? "succeeded"
        : node.status;
    return {
      ...node,
      status,
      durationSeconds:
        status === "succeeded" && node.durationSeconds === 0
          ? 45
          : node.durationSeconds,
      cost:
        definition.type === "agent" && status === "succeeded" && node.cost === 0
          ? 0.3
          : node.cost,
      events: node.events?.map((event, index) =>
        index === 1
          ? {
              ...event,
              status,
              title: status === "succeeded" ? "Completed" : status,
            }
          : event,
      ),
      attempt:
        node.nodeId === "retry" && index === 2
          ? 3
          : node.nodeId === "fix" && index === 2
            ? 3
            : ["retry", "fix"].includes(node.nodeId) && index === 4
              ? 2
              : 1,
      approvals:
        definition.type === "checkpoint" && status === "succeeded"
          ? run.teamId === "security"
            ? [
                { memberId: "sam", at: run.startedAt },
                { memberId: "noor", at: run.startedAt },
              ]
            : [{ memberId: "maya", at: run.startedAt }]
          : node.approvals,
      artifacts:
        definition.type === "condition" && status === "succeeded"
          ? [
              {
                id: `outcome-${definition.id}`,
                nodeId: definition.id,
                type: "string",
                name: "Chosen branch",
                value: index === 2 || index === 4 ? "fail" : "pass",
              },
            ]
          : node.artifacts,
    };
  });
}

/** Opt-in stress fixture for keyboard and rendering checks; no execution engine. */
export const largeWorkflow = definition(
  "large",
  "Large graph · 60 agent steps",
  [
    node("trigger", "start", "Manual stress test"),
    ...Array.from({ length: 60 }, (_, i) =>
      agent(`step-${i + 1}`, `Agent step ${i + 1}`),
    ),
    node("end", "done", "Done"),
    node("end", "failed", "Failed"),
  ],
  [
    ["start", "step-1"],
    ...Array.from({ length: 60 }, (_, i): [string, string] => [
      `step-${i + 1}`,
      i === 59 ? "done" : `step-${i + 2}`,
    ]),
    ...Array.from({ length: 60 }, (_, i): [string, string, string] => [
      `step-${i + 1}`,
      "failed",
      "failure",
    ]),
  ],
  "patch",
);
largeWorkflow.status = "draft";
workflows.push(largeWorkflow);
export const workflowPresence: import("@/types/workspace").WorkflowPresence[] =
  [
    {
      workflowId: "bug",
      memberIds: ["maya", "alex"],
      editingMemberIds: ["alex"],
      revision: 4,
    },
  ];

/** Historical sample records resolve to the same immutable run graph as live samples. */
for (const record of historyRecords) {
  if (record.status === "skipped") continue;
  const rule = historyRules.find((a) => a.id === record.automationId),
    definition = workflows.find((w) => w.id === rule?.workflowId);
  if (!rule || !definition) continue;
  let state = startHistoricalSimulation(definition);
  for (let step = 0; step < 100 && state.active.length; step++) {
    const current = definition.nodes.find((n) => n.id === state.node);
    if (!current) break;
    if (current.type === "end") {
      state = {
        ...state,
        completed: [...state.completed, current.id],
        active: state.active.filter((id) => id !== current.id),
      };
      state.node = state.active[0] || "";
      continue;
    }
    const outgoing = definition.edges.filter((e) => e.source === current.id);
    const outcome =
      record.status === "failed" && current.type === "agent"
        ? "failure"
        : current.type === "checkpoint"
          ? "approved"
          : current.type === "condition"
            ? outgoing.some((e) => e.outcome === "patch")
              ? "patch"
              : "pass"
            : "success";
    const next = advanceHistoricalSimulation(definition, state, outcome);
    if (next === state) break;
    state = next;
  }
  const id = `history-${record.id}`;
  record.workflowRunId = id;
  workflowRuns.push({
    id,
    workflowId: definition.id,
    version: definition.id === "bug" ? 3 : 1,
    teamId: rule.teamId,
    status: record.status === "failed" ? "failed" : "succeeded",
    origin: {
      kind: "automation",
      workflowId: definition.id,
      automationId: rule.id,
      summary: rule.name,
    },
    test: false,
    context: { "issue.title": record.title },
    takenEdges: state.path,
    startedAt: record.at,
    budget: definition.budget,
    nodes: definition.nodes.map((node) => ({
      nodeId: node.id,
      status: state.completed.includes(node.id)
        ? record.status === "failed" &&
          (node.type === "agent" || node.id === "failed")
          ? "failed"
          : "succeeded"
        : "skipped",
      durationSeconds: state.completed.includes(node.id)
        ? Math.round(
            record.durationSeconds / Math.max(1, state.completed.length),
          )
        : 0,
      cost: state.completed.includes(node.id)
        ? record.cost / Math.max(1, state.completed.length)
        : 0,
      attempt: 1,
      maxAttempts: 3,
      logs: state.completed.includes(node.id)
        ? ["Historical sample; no actual execution."]
        : [],
      toolCalls: [],
      artifacts: [],
      approvals:
        node.type === "checkpoint" && state.completed.includes(node.id)
          ? [
              { memberId: "sam", at: record.at },
              { memberId: "noor", at: record.at },
            ].slice(0, node.config.requiredCount)
          : [],
    })),
  });
}
