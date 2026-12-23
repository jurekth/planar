import { describe, expect, test } from "bun:test";
import {
  UserIdSchema,
  WorkflowGraphSchema,
  validateWorkflow,
  isOutputAvailable,
  CodeCandidatesType,
  nodeDataOutputs,
  type RunSnapshot,
  type WorkflowGraph,
  type WorkflowNode,
} from "@newfront/domain";
import {
  advance,
  initialState,
  runStatus,
  type Command,
  type RunInput,
  type RunState,
} from "../src";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const AGENT = id(900);
const base = { maxIterations: null, position: null };
const start = (params: WorkflowNode extends never ? never : object[] = []) =>
  ({
    ...base,
    id: id(1),
    name: "Start",
    kind: "start",
    parameters: params,
  }) as WorkflowNode;
const agent = (
  n: number,
  outputs: { name: string; type: unknown }[] = [],
  inputs: object[] = [],
  extra = {},
) =>
  ({
    ...base,
    id: id(n),
    name: `Agent ${n}`,
    kind: "agent",
    agentId: AGENT,
    instructions: "",
    repositoryIds: [],
    tools: { allowLatestContext: false },
    inputs,
    outputs,
    ...extra,
  }) as WorkflowNode;
const end = (n: number, outcome = "succeeded", inputs: object[] = []) =>
  ({
    ...base,
    id: id(n),
    name: `End ${n}`,
    kind: "end",
    outcome,
    inputs,
  }) as WorkflowNode;
const loopEnd = (
  n: number,
  inputs: object[] = [],
  until: object | null = null,
) =>
  ({
    ...base,
    id: id(n),
    name: "Collected results",
    kind: "loop_end",
    inputs,
    until,
  }) as WorkflowNode;
let edgeCounter = 0;
const edge = (
  from: number,
  outcome: WorkflowGraph["edges"][number]["outcome"],
  to: number,
) => ({
  id: id(5000 + ++edgeCounter),
  from: id(from),
  to: id(to),
  outcome,
});
function graph(
  nodes: WorkflowNode[],
  edges: object[],
  outputs: object[] = [],
): WorkflowGraph {
  return WorkflowGraphSchema.parse({ nodes, edges, outputs });
}
const snapshot = (over: Partial<RunSnapshot> = {}): RunSnapshot => ({
  input: {},
  subject: null,
  references: [],
  agents: {
    [AGENT]: {
      kind: "agent",
      name: "Agent",
      description: "",
      instructions: "",
      repositoryIds: [],
      model: { provider: "anthropic", model: "test" },
      mcpServers: [],
    },
  },
  effectivePolicies: [],
  resources: [],
  limits: {
    budgetUsd: 10,
    timeoutSeconds: 3600,
    retryAttempts: 2,
    concurrency: 1,
    maxCausalDepth: 5,
    maxRuns: 10,
  },
  ...over,
});

/** Drives a run, collecting every command it emits. */
class Driver {
  state: RunState;
  commands: Command[] = [];
  constructor(g: WorkflowGraph, snap = snapshot()) {
    this.state = initialState({ runId: id(777), graph: g, snapshot: snap });
    this.send({ kind: "started" });
  }
  send(input: RunInput) {
    const next = advance(this.state, input);
    this.state = next.state;
    this.commands.push(...next.commands);
    return next.commands;
  }
  /** The activity command currently waiting for the given step. */
  pending(node: number) {
    const open = this.commands.filter(
      (c): c is Extract<Command, { kind: "run_activity" }> =>
        c.kind === "run_activity" && c.activity.nodeId === id(node),
    );
    const command = open.findLast((c) => this.state.inFlight[c.commandId]);
    if (!command) throw new Error(`No activity pending for ${node}`);
    return command;
  }
  complete(
    node: number,
    outputs: Record<string, unknown> = {},
    outcome: "success" | "failure" = "success",
  ) {
    return this.send({
      kind: "activity_completed",
      commandId: this.pending(node).commandId,
      outcome,
      outputs: outputs as never,
      usage: null,
      reason: outcome === "failure" ? "agent_failed" : null,
      prompt: null,
      references: [],
      simulated: true,
    });
  }
  finish() {
    return this.commands.find((c) => c.kind === "finish");
  }
}

describe("join", () => {
  // Start → Parallel(2) → A3 | A4 → Join → End(ok) / End(failed)
  const build = (require: "all" | "any") =>
    graph(
      [
        start(),
        {
          ...base,
          id: id(2),
          name: "Parallel",
          kind: "parallel",
          joinId: id(5),
        } as WorkflowNode,
        agent(3),
        agent(4),
        {
          ...base,
          id: id(5),
          name: "Join",
          kind: "join",
          require,
        } as WorkflowNode,
        end(6),
        end(7, "failed"),
      ],
      [
        edge(1, "next", 2),
        edge(2, "branch", 3),
        edge(2, "branch", 4),
        edge(3, "success", 5),
        edge(3, "failure", 5),
        edge(4, "success", 5),
        edge(4, "failure", 5),
        edge(5, "success", 6),
        edge(5, "failure", 7),
      ],
    );
  test.each([
    ["all", "failure", "failed"],
    ["any", "failure", "succeeded"],
    ["all", "success", "succeeded"],
  ] as const)(
    "%s with a branch %s finishes %s",
    (require, second, expected) => {
      const run = new Driver(build(require));
      run.complete(3);
      expect(run.finish()).toBeUndefined();
      run.complete(4, {}, second);
      expect(run.finish()).toMatchObject({ state: expected });
    },
  );
  test("continues once even if an arrival repeats", () => {
    const run = new Driver(build("all"));
    run.complete(3);
    run.complete(4);
    expect(run.commands.filter((c) => c.kind === "finish")).toHaveLength(1);
  });
});

describe("for each", () => {
  // Start(items) → ForEach → body: Agent 3 (reads item) → back; done → End(result = count)
  const listType = { kind: "array", items: "string" };
  const build = (maxIterations: number | null = null) =>
    graph(
      [
        start([{ name: "names", type: listType }]),
        {
          ...base,
          maxIterations,
          id: id(2),
          name: "Each",
          kind: "for_each",
          endId: id(9),
          items: { nodeId: id(1), output: "names" },
        } as WorkflowNode,
        agent(
          3,
          [{ name: "greeting", type: "string" }],
          [{ name: "name", from: { nodeId: id(2), output: "item" } }],
        ),
        loopEnd(9),
        end(4),
        end(5, "failed"),
      ],
      [
        edge(1, "next", 2),
        edge(2, "item", 3),
        edge(3, "success", 9),
        edge(3, "failure", 5),
        edge(9, "done", 4),
        edge(9, "failure", 5),
      ],
    );
  test("runs the body once per item, sequentially, with that item bound", () => {
    const run = new Driver(
      build(),
      snapshot({ input: { names: ["ada", "bo"] } }),
    );
    expect(run.pending(3).activity).toMatchObject({ inputs: { name: "ada" } });
    run.complete(3, { greeting: "hi ada" });
    expect(run.pending(3).activity).toMatchObject({ inputs: { name: "bo" } });
    run.complete(3, { greeting: "hi bo" });
    expect(run.finish()).toMatchObject({ state: "succeeded" });
  });
  test("clears body values between iterations and after done", () => {
    const run = new Driver(
      build(),
      snapshot({ input: { names: ["ada", "bo"] } }),
    );
    run.complete(3, { greeting: "hi ada" });
    // The second iteration has started: the first iteration's value is gone.
    expect(run.state.outputs[id(3)]).toBeUndefined();
    expect(Object.values(run.state.scopes)[0]?.outputs[id(2)]?.values).toEqual({
      item: "bo",
      index: 1,
    });
  });
  test("an empty collection goes straight to done", () => {
    const run = new Driver(build(), snapshot({ input: { names: [] } }));
    expect(run.finish()).toMatchObject({ state: "succeeded" });
  });
  test("a collection over maxIterations fails closed", () => {
    const run = new Driver(
      build(1),
      snapshot({ input: { names: ["a", "b"] } }),
    );
    expect(run.finish()).toMatchObject({ state: "failed" });
  });
});

describe("bounded back edges", () => {
  test("exhausting maxIterations fails the run", () => {
    // Start → Agent 2 (max 2) --failure--> Agent 2 again
    const run = new Driver(
      graph(
        [start(), agent(2, [], [], { maxIterations: 2 }), end(3)],
        [edge(1, "next", 2), edge(2, "success", 3), edge(2, "failure", 2)],
      ),
    );
    run.complete(2, {}, "failure");
    run.complete(2, {}, "failure");
    expect(run.finish()).toMatchObject({
      state: "failed",
      reason: expect.stringContaining("limit of 2"),
    });
  });
});

describe("attempts", () => {
  const g = graph(
    [
      start(),
      agent(2, [{ name: "plan", type: "string" }], [], { maxIterations: 3 }),
      {
        ...base,
        id: id(3),
        name: "Review",
        kind: "checkpoint",
        checkpointKind: "review",
        policyIds: [],
        prompt: "",
        inputs: [{ name: "plan", from: { nodeId: id(2), output: "plan" } }],
      } as WorkflowNode,
      {
        ...base,
        id: id(4),
        name: "Comment",
        kind: "action",
        action: {
          kind: "comment",
          issue: { kind: "literal", value: "run_issue" },
          body: { kind: "bound", from: { nodeId: id(2), output: "plan" } },
        },
      } as WorkflowNode,
      end(5),
      end(6, "failed"),
    ],
    [
      edge(1, "next", 2),
      edge(2, "success", 3),
      edge(2, "failure", 6),
      edge(3, "approved", 4),
      edge(3, "changes_requested", 2),
      edge(3, "rejected", 6),
      edge(3, "timeout", 6),
      edge(4, "success", 5),
      edge(4, "failure", 6),
    ],
  );
  const subject = { kind: "issue" as const, id: id(800), version: 1 };
  const snap = snapshot({
    subject,
    references: [
      {
        key: `issue:${id(800)}@1`,
        fields: {
          title: "t",
          status: "active",
          tags: [],
          assignee: "",
          projects: [],
          version: 1,
        },
      },
    ],
  });
  const decide = (run: Driver, decision: "approved" | "changes_requested") => {
    const open = run.state.checkpoints.findLast(
      (c) => !c.decision && !c.invalidated,
    )!;
    return run.send({
      kind: "checkpoint_decided",
      checkpointId: open.id,
      resultRevision: open.resultRevision,
      decision,
      actorId: "u1",
      body: "",
    });
  };
  test("a new attempt clears the previous attempt's outputs", () => {
    const run = new Driver(g, snap);
    run.complete(2, { plan: "v1" });
    expect(run.state.outputs[id(2)]?.values).toEqual({ plan: "v1" });
    decide(run, "changes_requested");
    // The agent is running again; its old plan must not be readable meanwhile.
    expect(run.state.outputs[id(2)]).toBeUndefined();
  });
  test("an infrastructure failure retries with a fresh idempotency key", () => {
    const run = new Driver(g, snap);
    const first = run.pending(2);
    run.send({
      kind: "activity_failed",
      commandId: first.commandId,
      error: { retryable: true, reason: "sandbox lost" },
    });
    const second = run.pending(2);
    expect(second.idempotencyKey).not.toBe(first.idempotencyKey);
    expect(second.idempotencyKey).toEndWith("/attempt:2");
  });
  test("an invalid agent result fails the attempt", () => {
    const run = new Driver(g, snap);
    run.complete(2, { plan: 42 });
    expect(run.state.attempts[0]).toMatchObject({
      state: "failed",
      failureReason: expect.stringContaining("invalid_output"),
    });
    expect(run.finish()).toMatchObject({ state: "failed" });
  });
  test("a stale checkpoint decision is ignored", () => {
    const run = new Driver(g, snap);
    run.complete(2, { plan: "v1" });
    const open = run.state.checkpoints[0]!;
    run.send({
      kind: "checkpoint_decided",
      checkpointId: open.id,
      resultRevision: "sha256:stale",
      decision: "approved",
      actorId: "u1",
      body: "",
    });
    expect(open.decision).toBeNull();
    expect(runStatus(run.state)).toBe("waiting_on_human");
  });
  test("approval binds to the exact guarded content", () => {
    const run = new Driver(g, snap);
    run.complete(2, { plan: "v1" });
    decide(run, "approved");
    // The guarded Action runs with the approved value.
    expect(run.pending(4).activity).toMatchObject({ params: { body: "v1" } });
    const revision = run.state.checkpoints[0]!.resultRevision;
    run.complete(4, { issue: subject });
    expect(run.finish()).toMatchObject({ state: "succeeded" });
    expect(revision).toStartWith("sha256:");
  });
  test("changed guarded content invalidates the approval and reopens review", () => {
    // Plan → (plan == "v1"?) yes → Review → approved → Plan again → no → Comment(plan).
    // The plan was approved as v1 but the Comment would publish v2.
    const g = graph(
      [
        start(),
        agent(2, [{ name: "plan", type: "string" }], [], { maxIterations: 3 }),
        {
          ...base,
          id: id(7),
          name: "First draft?",
          kind: "condition",
          condition: {
            kind: "output",
            nodeId: id(2),
            output: "plan",
            equals: "v1",
          },
        } as WorkflowNode,
        {
          ...base,
          id: id(3),
          name: "Review",
          kind: "checkpoint",
          checkpointKind: "review",
          policyIds: [],
          prompt: "",
          inputs: [{ name: "plan", from: { nodeId: id(2), output: "plan" } }],
        } as WorkflowNode,
        {
          ...base,
          id: id(4),
          name: "Comment",
          kind: "action",
          action: {
            kind: "comment",
            issue: { kind: "literal", value: "run_issue" },
            body: { kind: "bound", from: { nodeId: id(2), output: "plan" } },
          },
        } as WorkflowNode,
        end(5),
        end(6, "failed"),
      ],
      [
        edge(1, "next", 2),
        edge(2, "success", 7),
        edge(2, "failure", 6),
        edge(7, "true", 3),
        edge(7, "false", 4),
        edge(3, "approved", 2),
        edge(3, "changes_requested", 6),
        edge(3, "rejected", 6),
        edge(3, "timeout", 6),
        edge(4, "success", 5),
        edge(4, "failure", 6),
      ],
    );
    const run = new Driver(g, snap);
    run.complete(2, { plan: "v1" });
    decide(run, "approved");
    run.complete(2, { plan: "v2" });
    // The Comment did not run; review reopened for v2.
    expect(
      run.commands.some(
        (c) => c.kind === "run_activity" && c.activity.nodeId === id(4),
      ),
    ).toBe(false);
    const [first, second] = run.state.checkpoints;
    expect(first).toMatchObject({ decision: "approved", invalidated: true });
    expect(second).toMatchObject({ decision: null, guarded: { plan: "v2" } });
    expect(second!.resultRevision).not.toBe(first!.resultRevision);
  });
});

describe("policies", () => {
  test("requirements carry forward: changes add approvers but never remove them", () => {
    const policyId = id(600);
    const g = graph(
      [
        start(),
        {
          ...base,
          id: id(2),
          name: "Review",
          kind: "checkpoint",
          checkpointKind: "review",
          policyIds: [policyId],
          prompt: "",
          inputs: [],
        } as WorkflowNode,
        end(3),
        end(4, "failed"),
      ],
      [
        edge(1, "next", 2),
        edge(2, "approved", 3),
        edge(2, "changes_requested", 4),
        edge(2, "rejected", 4),
        edge(2, "timeout", 4),
      ],
    );
    const run = new Driver(
      g,
      snapshot({
        effectivePolicies: [
          {
            policyId,
            checkpointKinds: ["review"],
            approverIds: [UserIdSchema.parse("alice")],
          },
        ],
      }),
    );
    run.send({
      kind: "policy_changed",
      effectivePolicies: [
        {
          policyId,
          checkpointKinds: [],
          approverIds: [UserIdSchema.parse("bob")],
        },
      ],
    });
    expect(run.state.policies[0] as unknown).toEqual({
      policyId,
      checkpointKinds: ["review"],
      approverIds: ["alice", "bob"],
    });
    // The open checkpoint keeps its approvers; only alice was required at opening.
    const open = run.state.checkpoints[0]!;
    run.send({
      kind: "checkpoint_decided",
      checkpointId: open.id,
      resultRevision: open.resultRevision,
      decision: "approved",
      actorId: "mallory",
      body: "",
    });
    expect(open.decision).toBeNull();
    run.send({
      kind: "checkpoint_decided",
      checkpointId: open.id,
      resultRevision: open.resultRevision,
      decision: "approved",
      actorId: "alice",
      body: "",
    });
    expect(run.finish()).toMatchObject({ state: "succeeded" });
  });
});

describe("cancellation", () => {
  test("waits for in-flight work to stop before finishing canceled", () => {
    const run = new Driver(
      graph(
        [start(), agent(2), end(3), end(4, "failed")],
        [edge(1, "next", 2), edge(2, "success", 3), edge(2, "failure", 4)],
      ),
    );
    const pending = run.pending(2);
    const commands = run.send({ kind: "cancel_requested", actorId: "u1" });
    expect(commands).toContainEqual({
      kind: "cancel_activity",
      commandId: pending.commandId,
    });
    expect(run.finish()).toBeUndefined();
    run.send({
      kind: "activity_failed",
      commandId: pending.commandId,
      error: { retryable: false, reason: "canceled" },
    });
    expect(run.finish()).toMatchObject({ state: "canceled" });
    expect(run.state.attempts[0]?.state).toBe("canceled");
  });
});

describe("results", () => {
  test("a succeeded End returns the declared result", () => {
    const run = new Driver(
      graph(
        [
          start(),
          agent(2, [{ name: "summary", type: "string" }]),
          end(3, "succeeded", [
            { name: "summary", from: { nodeId: id(2), output: "summary" } },
          ]),
          end(4, "failed"),
        ],
        [edge(1, "next", 2), edge(2, "success", 3), edge(2, "failure", 4)],
        [{ name: "summary", type: "string" }],
      ),
    );
    run.complete(2, { summary: "done" });
    expect(run.finish()).toEqual({
      kind: "finish",
      state: "succeeded",
      result: { summary: "done" },
      reason: null,
    });
  });
});

describe("parallel collections", () => {
  const build = (concurrency = 2) =>
    graph(
      [
        start([{ name: "tasks", type: { kind: "array", items: "string" } }]),
        {
          ...base,
          id: id(2),
          name: "Workers",
          kind: "for_each",
          items: { nodeId: id(1), output: "tasks" },
          concurrency,
          endId: id(9),
        } as WorkflowNode,
        agent(
          3,
          [{ name: "candidate", type: "string" }],
          [{ name: "task", from: { nodeId: id(2), output: "item" } }],
        ),
        agent(
          4,
          [],
          [{ name: "candidates", from: { nodeId: id(9), output: "results" } }],
        ),
        loopEnd(9, [
          { name: "candidate", from: { nodeId: id(3), output: "candidate" } },
        ]),
        end(5),
        end(6, "failed"),
      ],
      [
        edge(1, "next", 2),
        edge(2, "item", 3),
        edge(3, "success", 9),
        edge(3, "failure", 6),
        edge(9, "done", 4),
        edge(9, "failure", 6),
        edge(4, "success", 5),
        edge(4, "failure", 6),
      ],
    );
  const pendingWorkers = (run: Driver) =>
    run.commands.filter(
      (c): c is Extract<Command, { kind: "run_activity" }> =>
        c.kind === "run_activity" &&
        c.activity.nodeId === id(3) &&
        !!run.state.inFlight[c.commandId],
    );
  const complete = (run: Driver, commandId: string, candidate: string) =>
    run.send({
      kind: "activity_completed",
      commandId,
      outcome: "success",
      outputs: { candidate },
      usage: null,
      reason: null,
      prompt: null,
      references: [],
      simulated: true,
    });

  test("validates collection bindings and separates item data from completed results", () => {
    const g = build();
    expect(validateWorkflow(g)).toEqual([]);
    expect(
      isOutputAvailable(g, id(3), { nodeId: id(2), output: "results" }),
    ).toBe(false);
    expect(isOutputAvailable(g, id(4), { nodeId: id(2), output: "item" })).toBe(
      false,
    );
    const broken = structuredClone(g);
    broken.edges.push(edge(3, "failure", 2));
    expect(
      validateWorkflow(broken).some((p) => p.message.includes("cannot return")),
    ).toBe(true);
  });
  test("keeps a multi-step body’s outputs local when sibling items overlap", () => {
    const g = build();
    const loop = g.nodes.find((n) => n.kind === "loop_end")!;
    loop.inputs = [
      { name: "candidate", from: { nodeId: id(7), output: "candidate" } },
    ];
    g.nodes.push(
      agent(
        7,
        [{ name: "candidate", type: "string" }],
        [{ name: "prior", from: { nodeId: id(3), output: "candidate" } }],
      ),
    );
    g.edges = g.edges.map((e) =>
      e.from === id(3) && e.outcome === "success" ? { ...e, to: id(7) } : e,
    );
    g.edges.push(edge(7, "success", 9), edge(7, "failure", 6));
    expect(validateWorkflow(g)).toEqual([]);
    const run = new Driver(g, snapshot({ input: { tasks: ["a", "b"] } }));
    const [a, b] = pendingWorkers(run);
    complete(run, b!.commandId, "B");
    const bNext = run.pending(7);
    complete(run, a!.commandId, "A");
    expect(bNext.activity).toMatchObject({ inputs: { prior: "B" } });
    expect(run.pending(7).activity).toMatchObject({ inputs: { prior: "A" } });
    complete(run, bNext.commandId, "B2");
    run.complete(7, { candidate: "A2" });
    expect(run.pending(4).activity).toMatchObject({
      inputs: { candidates: [{ candidate: "A2" }, { candidate: "B2" }] },
    });
  });
  test("nested collections keep their controllers and results within the owning item", () => {
    const g = build();
    const entry = g.nodes.find((n) => n.kind === "start")!;
    entry.parameters = [
      {
        name: "tasks",
        type: { kind: "array", items: { kind: "array", items: "string" } },
      },
    ];
    const outer = g.nodes.find((n) => n.kind === "loop_end")!;
    outer.inputs = [
      { name: "group", from: { nodeId: id(8), output: "results" } },
    ];
    g.nodes.push({
      ...base,
      id: id(7),
      name: "Inner",
      kind: "for_each",
      concurrency: 2,
      items: { nodeId: id(2), output: "item" },
      endId: id(8),
    });
    g.nodes.push(
      loopEnd(8, [
        { name: "candidate", from: { nodeId: id(3), output: "candidate" } },
      ]),
    );
    const worker = g.nodes.find((n) => n.id === id(3))!;
    if (worker.kind === "agent")
      worker.inputs = [
        { name: "task", from: { nodeId: id(7), output: "item" } },
      ];
    g.edges = g.edges.map((e) =>
      e.from === id(2) && e.outcome === "item"
        ? { ...e, to: id(7) }
        : e.from === id(3) && e.outcome === "success"
          ? { ...e, to: id(8) }
          : e,
    );
    g.edges.push(edge(7, "item", 3), edge(8, "done", 9), edge(8, "failure", 6));
    expect(validateWorkflow(g)).toEqual([]);
    const run = new Driver(
      g,
      snapshot({ input: { tasks: [["a", "b"], ["c"]] } }),
    );
    for (const c of pendingWorkers(run).reverse())
      complete(
        run,
        c.commandId,
        (c.activity as Extract<typeof c.activity, { kind: "agent" }>).inputs[
          "task"
        ] as string,
      );
    expect(run.pending(4).activity).toMatchObject({
      inputs: {
        candidates: [
          { group: [{ candidate: "a" }, { candidate: "b" }] },
          { group: [{ candidate: "c" }] },
        ],
      },
    });
  });
  test("bounds concurrency, isolates items, and collects out-of-order completions in input order", () => {
    const run = new Driver(
      build(),
      snapshot({ input: { tasks: ["a", "b", "c"] } }),
    );
    const [a, b] = pendingWorkers(run);
    expect(a!.activity).toMatchObject({ inputs: { task: "a" } });
    expect(b!.activity).toMatchObject({ inputs: { task: "b" } });
    complete(run, b!.commandId, "B");
    expect(pendingWorkers(run)).toHaveLength(2);
    const c = pendingWorkers(run).find((c) => c.commandId !== a!.commandId)!;
    expect(c.activity).toMatchObject({ inputs: { task: "c" } });
    complete(run, c.commandId, "C");
    expect(run.state.outputs[id(9)]).toBeUndefined();
    complete(run, a!.commandId, "A");
    expect(run.pending(4).activity).toMatchObject({
      inputs: {
        candidates: [
          { candidate: "A" },
          { candidate: "B" },
          { candidate: "C" },
        ],
      },
    });
    expect(run.state.scopes).toEqual({});
    // Duplicate delivery cannot append a result or dispatch integration twice.
    complete(run, b!.commandId, "wrong");
    expect(
      run.commands.filter(
        (c) => c.kind === "run_activity" && c.activity.nodeId === id(4),
      ),
    ).toHaveLength(1);
  });
  test("supports hundreds of items without hundreds of graph nodes", () => {
    const run = new Driver(
      build(32),
      snapshot({
        input: { tasks: Array.from({ length: 300 }, (_, i) => String(i)) },
      }),
    );
    while (pendingWorkers(run).length) {
      const pending = pendingWorkers(run);
      expect(pending.length).toBeLessThanOrEqual(32);
      for (const c of pending)
        complete(
          run,
          c.commandId,
          (c.activity as Extract<typeof c.activity, { kind: "agent" }>).inputs[
            "task"
          ] as string,
        );
    }
    expect(run.state.outputs[id(9)]?.values["results"]).toHaveLength(300);
    expect(run.pending(4)).toBeDefined();
  });
  test("does not dispatch queued items after cancellation and drains active attempts", () => {
    const run = new Driver(
      build(),
      snapshot({ input: { tasks: ["a", "b", "c"] } }),
    );
    const active = pendingWorkers(run);
    run.send({ kind: "cancel_requested", actorId: "u1" });
    for (const c of active) complete(run, c.commandId, "stopped");
    expect(run.finish()).toMatchObject({ state: "canceled" });
    expect(run.commands.filter((c) => c.kind === "run_activity")).toHaveLength(
      2,
    );
  });
  test("a failed item ending the run cancels siblings without exposing partial results", () => {
    const run = new Driver(
      build(),
      snapshot({ input: { tasks: ["a", "b", "c"] } }),
    );
    const [a, b] = pendingWorkers(run);
    run.send({
      kind: "activity_completed",
      commandId: a!.commandId,
      outcome: "failure",
      outputs: {},
      usage: null,
      reason: "agent_failed",
      prompt: null,
      references: [],
      simulated: true,
    });
    expect(run.state.outputs[id(9)]).toBeUndefined();
    expect(run.commands).toContainEqual({
      kind: "cancel_activity",
      commandId: b!.commandId,
    });
    complete(run, b!.commandId, "B");
    expect(run.finish()).toMatchObject({ state: "failed" });
  });
  test("a failed item stops queued work and the completion boundary drains active siblings", () => {
    const g = build();
    g.edges = g.edges.map((e) =>
      e.from === id(3) && e.outcome === "failure" ? { ...e, to: id(9) } : e,
    );
    expect(validateWorkflow(g)).toEqual([]);
    const run = new Driver(g, snapshot({ input: { tasks: ["a", "b", "c"] } }));
    const [a, b] = pendingWorkers(run);
    run.send({
      kind: "activity_completed",
      commandId: a!.commandId,
      outcome: "failure",
      outputs: {},
      usage: null,
      reason: "failed",
      prompt: null,
      references: [],
      simulated: true,
    });
    expect(run.finish()).toBeUndefined();
    expect(pendingWorkers(run)).toHaveLength(1);
    complete(run, b!.commandId, "B");
    expect(run.finish()).toMatchObject({ state: "failed" });
    expect(run.state.outputs[id(9)]).toBeUndefined();
    expect(run.commands.filter((c) => c.kind === "run_activity")).toHaveLength(
      2,
    );
  });
  test("empty collections deliver an empty typed list to integration", () => {
    const run = new Driver(build(), snapshot({ input: { tasks: [] } }));
    expect(run.pending(4).activity).toMatchObject({
      inputs: { candidates: [] },
    });
  });
});

test("Create PR receives typed candidate revisions and exposes a pull request output", () => {
  const candidate = [
    {
      repositoryId: id(801),
      baseRevision: "a".repeat(40),
      revision: "b".repeat(40),
    },
  ];
  const g = graph(
    [
      start(),
      agent(2, [{ name: "candidate", type: CodeCandidatesType }]),
      {
        ...base,
        id: id(3),
        name: "Create PR",
        kind: "action",
        action: {
          kind: "open_pr",
          repositoryId: id(801),
          title: "Change",
          candidate: {
            kind: "bound",
            from: { nodeId: id(2), output: "candidate" },
          },
        },
      } as WorkflowNode,
      end(4),
      end(5, "failed"),
    ],
    [
      edge(1, "next", 2),
      edge(2, "success", 3),
      edge(2, "failure", 5),
      edge(3, "success", 4),
      edge(3, "failure", 5),
    ],
  );
  expect(validateWorkflow(g)).toEqual([]);
  expect(
    nodeDataOutputs(
      g,
      g.nodes.find((n) => n.id === id(3))!,
    ),
  ).toEqual([{ name: "codeChange", type: "code_change" }]);
  const run = new Driver(g);
  run.complete(2, { candidate });
  expect(run.pending(3).activity).toMatchObject({ params: { candidate } });
  run.send({
    kind: "activity_completed",
    commandId: run.pending(3).commandId,
    outcome: "failure",
    outputs: {},
    usage: null,
    reason: "unsupported_action",
    prompt: null,
    references: [],
    simulated: false,
  });
  expect(run.state.outputs[id(3)]).toBeUndefined();
  expect(run.finish()).toMatchObject({ state: "failed" });
});

describe("repeat blocks", () => {
  const build = () =>
    graph(
      [
        start(),
        {
          ...base,
          id: id(2),
          kind: "loop",
          name: "Refine",
          endId: id(9),
          maxIterations: 3,
        } as WorkflowNode,
        agent(
          3,
          [
            { name: "done", type: "boolean" },
            { name: "text", type: "string" },
          ],
          [{ name: "previous", from: { nodeId: id(2), output: "previous" } }],
        ),
        loopEnd(
          9,
          [{ name: "text", from: { nodeId: id(3), output: "text" } }],
          { nodeId: id(3), output: "done" },
        ),
        end(4),
        end(5, "failed"),
      ],
      [
        edge(1, "next", 2),
        edge(2, "item", 3),
        edge(3, "success", 9),
        edge(3, "failure", 9),
        edge(9, "done", 4),
        edge(9, "failure", 5),
      ],
    );
  test("stops on its condition and explicitly passes prior iteration results", () => {
    const g = build();
    expect(validateWorkflow(g)).toEqual([]);
    const run = new Driver(g);
    expect(run.pending(3).activity).toMatchObject({ inputs: { previous: [] } });
    run.complete(3, { done: false, text: "first" });
    expect(run.pending(3).activity).toMatchObject({
      inputs: { previous: [{ text: "first" }] },
    });
    run.complete(3, { done: true, text: "second" });
    expect(run.finish()).toMatchObject({ state: "succeeded" });
    expect(run.state.outputs[id(9)]?.values).toEqual({
      results: [{ text: "first" }, { text: "second" }],
    });
  });
  test("an unmet condition at the limit follows failure without successful results", () => {
    const run = new Driver(build());
    for (let i = 0; i < 3; i++)
      run.complete(3, { done: false, text: String(i) });
    expect(run.finish()).toMatchObject({ state: "failed" });
    expect(run.state.outputs[id(9)]).toBeUndefined();
  });
});
