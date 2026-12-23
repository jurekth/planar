// Configuration-only multi-agent examples. Called by the opt-in dev seed;
// these definitions do not execute agents or manufacture run results.
import { and, eq, like, sql } from "drizzle-orm";
import type { Transaction } from "@newfront/db";
import { configuration } from "@newfront/db/schema/automation";
import {
  defaultAgentModel,
  parallelAgentGraph,
  defaultLimits,
  WorkflowDefinitionSchema,
  validateWorkflow,
  type ConfigurationDefinition,
  type Input,
  type WorkflowGraph,
  type WorkflowNode,
  type Output,
  type WorkflowValueType,
} from "@newfront/domain";

const MARK = "[dev fixture]";
const PREFIX = "dev.multi-agent.";
type Step = WorkflowNode extends infer N
  ? N extends WorkflowNode
    ? Omit<N, "id" | "position" | "maxIterations">
    : never
  : never;

export async function seedMultiAgentWorkflows(
  tx: Transaction,
  { organisationId }: { organisationId: string },
) {
  const existing = await tx
    .select()
    .from(configuration)
    .where(
      and(
        eq(configuration.organisationId, organisationId),
        like(configuration.templateKey, `${PREFIX}%`),
      ),
    );
  const ids = new Map(existing.map((v) => [v.templateKey!, v.id]));
  const id = (key: string) => {
    const full = PREFIX + key;
    let value = ids.get(full);
    if (!value) {
      value = crypto.randomUUID();
      ids.set(full, value);
    }
    return value;
  };
  async function save(key: string, definition: ConfigurationDefinition) {
    await tx
      .insert(configuration)
      .values({
        id: id(key),
        organisationId,
        templateKey: PREFIX + key,
        definition,
      })
      .onConflictDoUpdate({
        target: [configuration.organisationId, configuration.templateKey],
        set: {
          definition,
          revision: sql`${configuration.revision}+1`,
          updatedAt: new Date(),
        },
      });
  }
  const roles = [
    [
      "research",
      "Researcher",
      "Investigate the brief, cite evidence, and distinguish findings from assumptions.",
    ],
    [
      "planning",
      "Architect",
      "Turn the supplied requirements into a concrete design and identify tradeoffs.",
    ],
    [
      "implementation",
      "Implementer",
      "Implement the supplied design using admitted workspace resources and report the candidate.",
    ],
    [
      "review",
      "Reviewer",
      "Review the supplied candidate for correctness, edge cases, and maintainability.",
    ],
    [
      "security",
      "Security reviewer",
      "Review the supplied candidate for authorization, isolation, and security failures.",
    ],
    [
      "synthesis",
      "Synthesizer",
      "Combine the supplied specialist findings into a coherent recommendation, preserving disagreements.",
    ],
  ] as const;
  for (const [role, name, instructions] of roles)
    await save(`agent.${role}`, {
      kind: "agent",
      name: `${MARK} ${name}`,
      description: `${MARK} Multi-agent workflow example.`,
      instructions,
      repositoryIds: [],
      model: defaultAgentModel,
      mcpServers: [],
    });

  await save("project.examples", {
    kind: "project",
    name: `${MARK} Agent collaboration`,
    description: `${MARK} Shared context for multi-agent workflow examples.`,
  });
  const analysis: WorkflowValueType = {
    kind: "object",
    fields: [
      { name: "summary", type: "string" },
      { name: "findings", type: { kind: "array", items: "string" } },
    ],
  };
  function graph(resource: "issue" | "project" = "issue") {
    const nodes: WorkflowNode[] = [],
      edges: WorkflowGraph["edges"] = [],
      outputs: Output[] = [];
    const node = (value: Step, bound: number | null = null) => {
      const n = {
        ...value,
        id: crypto.randomUUID(),
        position: null,
        maxIterations: bound,
      } as WorkflowNode;
      nodes.push(n);
      return n.id;
    };
    const edge = (
      from: string,
      to: string,
      outcome: WorkflowGraph["edges"][number]["outcome"],
    ) => edges.push({ id: crypto.randomUUID(), from, to, outcome });
    const start = node({
      kind: "start",
      name: "Start",
      parameters: [
        { name: resource, type: resource },
        {
          name: "brief",
          type: {
            kind: "object",
            fields: [
              { name: "goal", type: "string" },
              { name: "constraints", type: { kind: "array", items: "string" } },
            ],
          },
        },
      ],
    });
    const done = node({
      kind: "end",
      name: "Done",
      outcome: "succeeded",
      inputs: [],
    });
    const failed = node({
      kind: "end",
      name: "Failed",
      outcome: "failed",
      inputs: [],
    });
    const input = (
      name: string,
      producer: string,
      output = "result",
    ): Input => ({ name, from: { nodeId: producer, output } });
    const brief = () => [
      input(resource, start, resource),
      input("brief", start, "brief"),
    ];
    const agent = (
      name: string,
      role: (typeof roles)[number][0],
      inputs: Input[],
      failure = failed,
      bound: number | null = null,
    ) => {
      const result = node(
        {
          kind: "agent",
          name,
          agentId: id(`agent.${role}`),
          instructions: `${MARK} ${name}. Use the named inputs and return your findings in result.`,
          repositoryIds: [],
          tools: { allowLatestContext: false },
          inputs,
          outputs: [{ name: "result", type: analysis }],
        },
        bound,
      );
      edge(result, failure, "failure");
      return result;
    };
    const parallel = (name: string) => {
      const join = node({
        kind: "join",
        name: `${name} complete`,
        require: "all",
      });
      const fork = node({ kind: "parallel", name, joinId: join });
      edge(join, failed, "failure");
      return { fork, join };
    };
    const returns = (
      name: string,
      type: WorkflowValueType,
      from: string,
      output = "result",
    ) => {
      outputs.push({ name, type });
      const end = nodes.find((n) => n.id === done)!;
      if (end.kind === "end") end.inputs.push(input(name, from, output));
    };
    return {
      outputs,
      returns,
      nodes,
      edges,
      node,
      edge,
      start,
      done,
      failed,
      input,
      brief,
      agent,
      parallel,
    };
  }
  const workflows: {
    key: string;
    name: string;
    description: string;
    graph: WorkflowGraph;
  }[] = [];
  {
    const g = graph(),
      p = g.parallel("Research in parallel");
    const product = g.agent("Product research", "research", g.brief(), p.join);
    const technical = g.agent(
      "Technical research",
      "planning",
      g.brief(),
      p.join,
    );
    const critique = g.agent(
      "Challenge assumptions",
      "review",
      g.brief(),
      p.join,
    );
    const synthesis = g.agent("Synthesize findings", "synthesis", [
      g.input("product", product),
      g.input("technical", technical),
      g.input("critique", critique),
    ]);
    g.edge(g.start, p.fork, "next");
    for (const branch of [product, technical, critique]) {
      g.edge(p.fork, branch, "branch");
      g.edge(branch, p.join, "success");
    }
    g.edge(p.join, synthesis, "success");
    g.edge(synthesis, g.done, "success");
    g.returns("research", analysis, synthesis);
    g.returns("issue", "issue", g.start, "issue");
    workflows.push({
      key: "research",
      name: "Parallel research and synthesis",
      description:
        "Three specialists research a shared brief; synthesis reads their results only after every branch succeeds.",
      graph: g,
    });
  }
  {
    const g = graph(),
      p = g.parallel("Review in parallel");
    const plan = g.agent("Plan the change", "planning", g.brief());
    const implement = g.agent("Implement the plan", "implementation", [
      g.input("plan", plan),
    ]);
    const security = g.agent(
      "Security review",
      "security",
      [g.input("candidate", implement)],
      p.join,
    );
    const quality = g.agent(
      "Correctness review",
      "review",
      [g.input("candidate", implement)],
      p.join,
    );
    const summarize = g.agent("Summarize reviews", "synthesis", [
      g.input("candidate", implement),
      g.input("security", security),
      g.input("quality", quality),
    ]);
    g.edge(g.start, plan, "next");
    g.edge(plan, implement, "success");
    g.edge(implement, p.fork, "success");
    for (const branch of [security, quality]) {
      g.edge(p.fork, branch, "branch");
      g.edge(branch, p.join, "success");
    }
    g.edge(p.join, summarize, "success");
    g.edge(summarize, g.done, "success");
    g.returns("review", analysis, summarize);
    g.returns("issue", "issue", g.start, "issue");
    workflows.push({
      key: "review",
      name: "Implement with parallel reviews",
      description:
        "An architect hands a plan to an implementer, then security and correctness reviewers work in parallel before synthesis.",
      graph: g,
    });
  }
  {
    const g = graph("project");
    const research = g.agent("Clarify requirements", "research", g.brief());
    const design = g.agent("Design the solution", "planning", [
      g.input("requirements", research),
    ]);
    const build = g.agent(
      "Build the candidate",
      "implementation",
      [g.input("design", design)],
      g.failed,
      3,
    );
    const review = g.agent("Review the candidate", "review", [
      g.input("candidate", build),
    ]);
    const approval = g.node({
      kind: "checkpoint",
      name: "Accept the candidate",
      checkpointKind: "review",
      policyIds: [],
      prompt:
        "Review the specialist findings and candidate. Request changes, reject, or approve.",
      inputs: [g.input("candidate", build)],
    });
    g.edge(g.start, research, "next");
    g.edge(research, design, "success");
    g.edge(design, build, "success");
    g.edge(build, review, "success");
    g.edge(review, approval, "success");
    g.edge(approval, g.done, "approved");
    g.edge(approval, build, "changes_requested");
    g.edge(approval, g.failed, "rejected");
    g.edge(approval, g.failed, "timeout");
    g.returns("project", "project", g.start, "project");
    g.returns("review", analysis, review);
    workflows.push({
      key: "handoff",
      name: "Specialist handoff and acceptance",
      description:
        "Research, architecture, implementation, and review hand off typed results; human-requested corrections have a three-iteration bound.",
      graph: g,
    });
  }
  workflows.push({
    key: "parallel-items",
    name: "Divide, work in parallel, integrate",
    description:
      "A coordinator returns work items; up to eight workers run concurrently and an integration agent combines their ordered results. Edit the item limit and concurrency to scale to hundreds of items.",
    graph: parallelAgentGraph(id("agent.implementation")),
  });
  {
    const g = graph();
    const complete = g.node({
      kind: "loop_end",
      name: "Refinement complete",
      inputs: [],
      until: null,
    });
    const repeat = g.node(
      { kind: "loop", name: "Refine until complete", endId: complete },
      3,
    );
    const worker = g.agent("Own and refine the solution", "implementation", [
      ...g.brief(),
      g.input("previous", repeat, "previous"),
    ]);
    const agent = g.nodes.find((n) => n.id === worker)!;
    if (agent.kind === "agent") {
      agent.outputs.push({ name: "done", type: "boolean" });
      agent.instructions =
        "Own the brief through investigation, implementation, verification, and correction. Read prior iteration results and return done only when the acceptance criteria are met.";
    }
    const boundary = g.nodes.find((n) => n.id === complete)!;
    if (boundary.kind === "loop_end") {
      boundary.inputs = [g.input("result", worker)];
      boundary.until = { nodeId: worker, output: "done" };
    }
    g.edge(g.start, repeat, "next");
    g.edge(repeat, worker, "item");
    g.edge(worker, complete, "success");
    g.edge(complete, g.done, "done");
    g.edge(complete, g.failed, "failure");
    g.returns(
      "iterations",
      {
        kind: "array",
        items: { kind: "object", fields: [{ name: "result", type: analysis }] },
      },
      complete,
      "results",
    );
    workflows.push({
      key: "repeat",
      name: "Refine until complete",
      description:
        "One agent owns the problem, with an explicit stopping condition and a three-iteration limit. The body finishes at the right boundary; no return wire is needed.",
      graph: g,
    });
  }
  for (const workflow of workflows) {
    const definition = WorkflowDefinitionSchema.parse({
      kind: "workflow",
      name: `${MARK} ${workflow.name}`,
      description: `${MARK} ${workflow.description} Fabricated run history is labelled; real runs use the configured agent runtime.`,
      limits: defaultLimits,
      graph: {
        outputs: workflow.graph.outputs,
        nodes: workflow.graph.nodes,
        edges: workflow.graph.edges,
      },
    });
    const problems = validateWorkflow(definition.graph);
    if (problems.length)
      throw new Error(
        `Invalid fixture ${workflow.key}: ${problems.map((p) => p.message).join("; ")}`,
      );
    await save(`workflow.${workflow.key}`, definition);
  }
  return workflows.map((w) => w.name);
}
