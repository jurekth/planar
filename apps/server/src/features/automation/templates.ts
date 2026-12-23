import {
  defaultAgentModel,
  runIssueTarget,
  defaultLimits,
  emptyIssueFilter,
  type ConfigurationDefinition,
  type UserId,
  type WorkflowGraph,
  type WorkflowNode,
} from "@newfront/domain";

// Keys identify editable template records, never executable names or tag semantics.
// `ownerId` is the member installing the defaults; template triggers act for them.
export function defaultConfiguration(
  ownerId: UserId,
  existing = new Map<string, string>(),
) {
  const records: {
    id: string;
    templateKey: string;
    definition: ConfigurationDefinition;
  }[] = [];
  const id = (key: string) => {
    let value = existing.get(key);
    if (!value) {
      value = crypto.randomUUID();
      existing.set(key, value);
    }
    return value;
  };
  const add = (key: string, definition: ConfigurationDefinition) =>
    records.push({ id: id(key), templateKey: key, definition });
  const group = (key: string, values: string[], priority = false) => {
    add(`group.${key}`, {
      kind: "tag_group",
      name: key,
      description: "",
      order: records.length,
      exclusive: true,
    });
    values.forEach((value, order) =>
      add(`tag.${key}.${value}`, {
        kind: "tag",
        name: value,
        description: "",
        order,
        groupId: id(`group.${key}`),
        presentation: priority
          ? { kind: "priority", level: 4 - order }
          : { kind: "dot", color: null },
      }),
    );
  };
  group("type", ["bug", "feature", "chore", "docs"]);
  group("priority", ["urgent", "high", "medium", "low"], true);
  group("risk", ["low", "medium", "high"]);
  group("area", ["security"]);
  for (const [order, key] of [
    "needs-triage",
    "triaged",
    "ready",
    "plan-approved",
  ].entries())
    add(`tag.${key}`, {
      kind: "tag",
      name: key,
      description: "",
      order,
      groupId: null,
      presentation: { kind: "dot", color: null },
    });
  for (const key of ["triage", "planning", "coding"])
    add(`agent.${key}`, {
      kind: "agent",
      name: key[0]!.toUpperCase() + key.slice(1),
      description: "",
      instructions: `Perform ${key} using admitted workspace context. Report uncertainty and failures explicitly.`,
      repositoryIds: [],
      model: defaultAgentModel,
      mcpServers: [],
    });
  add("policy.high-risk", {
    kind: "policy",
    name: "High risk plan approval",
    description: "",
    filter: { ...emptyIssueFilter, allTags: [id("tag.risk.high")] },
    checkpointKinds: ["plan_approval"],
    approverIds: [],
    unresolvedApprover: null,
  });
  add("policy.security", {
    kind: "policy",
    name: "Security review",
    description: "",
    filter: { ...emptyIssueFilter, allTags: [id("tag.area.security")] },
    checkpointKinds: ["review"],
    approverIds: [],
    unresolvedApprover: "Security",
  });
  const graph = (key: string) => {
    const nodes: WorkflowNode[] = [],
      edges: WorkflowGraph["edges"] = [];
    // Template steps omit generated fields; positions stay null so the editor lays them out.
    type Step = WorkflowNode extends infer N
      ? N extends WorkflowNode
        ? Omit<N, "id" | "maxIterations" | "position">
        : never
      : never;
    const node = (suffix: string, value: Step, bound: number | null = null) => {
      const n = {
        ...value,
        id: id(`node.${key}.${suffix}`),
        maxIterations: bound,
        position: null,
      } as WorkflowNode;
      nodes.push(n);
      return n.id;
    };
    const start = node("start", {
      kind: "start",
      name: "Start",
      parameters: [],
    });
    const edge = (
      from: string,
      to: string,
      outcome: WorkflowGraph["edges"][number]["outcome"],
    ) => edges.push({ id: crypto.randomUUID(), from, to, outcome });
    return { nodes, edges, node, edge, start };
  };
  {
    const g = graph("triage");
    const start = g.start;
    const mark = g.node("mark", {
      kind: "action",
      name: "Mark for triage",
      action: {
        kind: "add_tags",
        issue: runIssueTarget,
        tagIds: { kind: "literal", value: [id("tag.needs-triage")] },
      },
    });
    const classify = g.node("classify", {
      kind: "agent",
      name: "Dedupe and classify",
      agentId: id("agent.triage"),
      instructions:
        "Classify intent and detect possible duplicates. Report low confidence and possible duplicates separately.",
      repositoryIds: [],
      tools: { allowLatestContext: false },
      inputs: [],
      outputs: [
        { name: "lowConfidence", type: "boolean" },
        { name: "possibleDuplicate", type: "boolean" },
      ],
    });
    const branch = g.node("branch", {
      kind: "condition",
      name: "Needs clarification?",
      condition: {
        kind: "output",
        nodeId: classify,
        output: "lowConfidence",
        equals: true,
      },
    });
    const input = g.node(
      "input",
      {
        kind: "checkpoint",
        name: "Clarify intent",
        checkpointKind: "input",
        policyIds: [],
        prompt: "Clarify the issue before classification continues.",
        inputs: [],
      },
      3,
    );
    const duplicate = g.node(
      "duplicate",
      {
        kind: "condition",
        name: "Possible duplicate?",
        condition: {
          kind: "output",
          nodeId: classify,
          output: "possibleDuplicate",
          equals: true,
        },
      },
      3,
    );
    const decision = g.node(
      "decision",
      {
        kind: "checkpoint",
        name: "Resolve possible duplicate",
        checkpointKind: "decision",
        policyIds: [],
        prompt: "Keep this issue, request clarification, or stop triage.",
        inputs: [],
      },
      3,
    );
    const triaged = g.node("triaged", {
      kind: "action",
      name: "Mark triaged",
      action: {
        kind: "add_tags",
        issue: runIssueTarget,
        tagIds: { kind: "literal", value: [id("tag.triaged")] },
      },
    });
    const clear = g.node("clear", {
      kind: "action",
      name: "Clear needs triage",
      action: {
        kind: "remove_tags",
        issue: runIssueTarget,
        tagIds: { kind: "literal", value: [id("tag.needs-triage")] },
      },
    });
    const end = g.node("end", {
      kind: "end",
      name: "Triaged",
      outcome: "succeeded",
      inputs: [],
    });
    const failed = g.node("failed", {
      kind: "end",
      name: "Triage stopped",
      outcome: "failed",
      inputs: [],
    });
    g.edge(start, mark, "next");
    g.edge(mark, classify, "success");
    g.edge(mark, failed, "failure");
    g.edge(classify, branch, "success");
    g.edge(classify, failed, "failure");
    g.edge(branch, input, "true");
    g.edge(branch, duplicate, "false");
    g.edge(input, duplicate, "success");
    g.edge(duplicate, decision, "true");
    g.edge(duplicate, triaged, "false");
    g.edge(decision, triaged, "approved");
    g.edge(decision, input, "changes_requested");
    g.edge(decision, failed, "rejected");
    g.edge(decision, failed, "timeout");
    g.edge(input, failed, "timeout");
    g.edge(triaged, clear, "success");
    g.edge(triaged, failed, "failure");
    g.edge(clear, end, "success");
    g.edge(clear, failed, "failure");
    add("workflow.triage", {
      kind: "workflow",
      name: "Triage",
      description: "Dedupe, classify, and resolve uncertainty.",
      graph: { outputs: [], nodes: g.nodes, edges: g.edges },
      limits: defaultLimits,
    });
  }
  for (const [key, label] of [
    ["delivery", "Plan, implement, review"],
    ["repair", "Repair failing CI"],
  ] as const) {
    const g = graph(key);
    const plan = g.node(
      "plan",
      {
        kind: "agent",
        name: "Plan",
        agentId: id("agent.planning"),
        instructions: "Propose a plan for the issue.",
        repositoryIds: [],
        tools: { allowLatestContext: false },
        inputs: [],
        outputs: [{ name: "plan", type: "string" }],
      },
      3,
    );
    const approval = g.node(
      "approval",
      {
        kind: "checkpoint",
        name: "Plan approval",
        checkpointKind: "plan_approval",
        policyIds: [id("policy.high-risk")],
        prompt: "Approve the plan or request changes.",
        inputs: [{ name: "plan", from: { nodeId: plan, output: "plan" } }],
      },
      3,
    );
    const code = g.node(
      "code",
      {
        kind: "agent",
        name: key === "repair" ? "Repair on an isolated branch" : "Implement",
        agentId: id("agent.coding"),
        instructions:
          "Work on an isolated branch. Never edit a protected branch. Verify the candidate before requesting review.",
        repositoryIds: [],
        tools: { allowLatestContext: false },
        inputs: [{ name: "plan", from: { nodeId: plan, output: "plan" } }],
        outputs: [{ name: "checksPassed", type: "boolean" }],
      },
      3,
    );
    const verification = g.node(
      "verification",
      {
        kind: "action",
        name: "Verify CI",
        action: { kind: "ci", repositoryId: null },
      },
      3,
    );
    const review = g.node(
      "review",
      {
        kind: "checkpoint",
        name: "Review",
        checkpointKind: "review",
        policyIds: [id("policy.security")],
        prompt: "Review the exact candidate and immutable revisions.",
        inputs: [],
      },
      3,
    );
    const merge =
      key === "delivery"
        ? g.node("merge", {
            kind: "action",
            name: "Protected merge",
            action: { kind: "merge", repositoryId: null },
          })
        : null;
    const end = g.node("end", {
      kind: "end",
      name: "Reviewed",
      outcome: "succeeded",
      inputs: [],
    });
    const failed = g.node("failed", {
      kind: "end",
      name: "Stopped",
      outcome: "failed",
      inputs: [],
    });
    g.edge(g.start, plan, "next");
    g.edge(plan, approval, "success");
    g.edge(plan, failed, "failure");
    g.edge(approval, code, "approved");
    g.edge(approval, plan, "changes_requested");
    g.edge(approval, failed, "rejected");
    g.edge(approval, failed, "timeout");
    g.edge(code, verification, "success");
    g.edge(code, failed, "failure");
    g.edge(verification, review, "success");
    g.edge(verification, code, "failure");
    g.edge(review, merge ?? end, "approved");
    g.edge(review, code, "changes_requested");
    g.edge(review, failed, "rejected");
    g.edge(review, failed, "timeout");
    if (merge) {
      g.edge(merge, end, "success");
      g.edge(merge, failed, "failure");
    }
    add(`workflow.${key}`, {
      kind: "workflow",
      name: label,
      description:
        "Configure a repository, CI verification, and protected merge before publishing.",
      graph: { outputs: [], nodes: g.nodes, edges: g.edges },
      limits: defaultLimits,
    });
  }
  for (const [key, event, workflow, eventTagId] of [
    ["triage", "issue_created", "triage", null],
    ["ready", "tag_added", "delivery", id("tag.ready")],
    ["repair", "ci_failed", "repair", null],
  ] as const)
    add(`trigger.${key}`, {
      kind: "trigger",
      name:
        key === "triage"
          ? "Triage new issues"
          : key === "ready"
            ? "Start ready issues"
            : "Repair failing CI",
      description: "",
      event,
      filter: emptyIssueFilter,
      workflowId: id(`workflow.${workflow}`),
      versionId: null,
      status: key === "triage" ? "active" : "paused",
      target:
        key === "repair"
          ? { kind: "create_issue", title: "Repair failing CI" }
          : { kind: "event_issue" },
      schedule: null,
      repositoryId: null,
      eventTagId,
      limits: defaultLimits,
      ownerId,
      notifyUserIds: [],
    });
  return records;
}
