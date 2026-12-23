import type { WorkflowGraph, WorkflowNode, Output } from "./automation";

/** A complete, editable coordination pattern; concurrency belongs to the loop. */
export function parallelAgentGraph(agentId: string): WorkflowGraph {
  const ids = Object.fromEntries(
    [
      "start",
      "coordinate",
      "each",
      "complete",
      "worker",
      "integrate",
      "done",
      "failed",
    ].map((name) => [name, crypto.randomUUID()]),
  ) as Record<
    | "start"
    | "coordinate"
    | "each"
    | "complete"
    | "worker"
    | "integrate"
    | "done"
    | "failed",
    string
  >;
  const basic = { maxIterations: null, position: null };
  const input = (name: string, nodeId: string, output: string) => ({
    name,
    from: { nodeId, output },
  });
  const agent = (
    id: string,
    name: string,
    instructions: string,
    inputs: ReturnType<typeof input>[],
    outputs: Output[],
  ): WorkflowNode => ({
    ...basic,
    id,
    kind: "agent",
    name,
    agentId,
    instructions,
    inputs,
    outputs,
    repositoryIds: [],
    tools: { allowLatestContext: false },
  });
  return {
    outputs: [{ name: "result", type: "string" }],
    nodes: [
      {
        ...basic,
        id: ids.start,
        kind: "start",
        name: "Start",
        parameters: [{ name: "brief", type: "string" }],
      },
      agent(
        ids.coordinate,
        "Divide the work",
        "Investigate the brief and divide it into independent work items. Include the relevant intent, constraints, and acceptance criteria in each item. Shared integration work belongs to the final step.",
        [input("brief", ids.start, "brief")],
        [{ name: "work_items", type: { kind: "array", items: "string" } }],
      ),
      {
        ...basic,
        id: ids.each,
        kind: "for_each",
        name: "Work in parallel",
        items: { nodeId: ids.coordinate, output: "work_items" },
        concurrency: 8,
        endId: ids.complete,
      },
      agent(
        ids.worker,
        "Complete work item",
        "Complete the supplied work item. Investigate, plan, implement, verify, and correct your work as needed within the admitted resources. Return the completed result and evidence needed for integration. Shared changes require Actions.",
        [input("item", ids.each, "item"), input("brief", ids.start, "brief")],
        [{ name: "result", type: "string" }],
      ),
      {
        ...basic,
        id: ids.complete,
        kind: "loop_end",
        name: "Collected results",
        inputs: [input("result", ids.worker, "result")],
        until: null,
      },
      agent(
        ids.integrate,
        "Integrate results",
        "Combine all worker results against the original brief. Preserve evidence, reconcile disagreements, and resolve conflicts. When working with code candidates, inspect and combine their immutable revisions in your isolated candidate and verify the combined result. Do not claim effects that did not execute; shared delivery requires Actions.",
        [
          input("results", ids.complete, "results"),
          input("brief", ids.start, "brief"),
        ],
        [{ name: "result", type: "string" }],
      ),
      {
        ...basic,
        id: ids.done,
        kind: "end",
        name: "Done",
        outcome: "succeeded",
        inputs: [input("result", ids.integrate, "result")],
      },
      {
        ...basic,
        id: ids.failed,
        kind: "end",
        name: "Failed",
        outcome: "failed",
        inputs: [],
      },
    ],
    edges: [
      [ids.start, "next", ids.coordinate],
      [ids.coordinate, "success", ids.each],
      [ids.each, "item", ids.worker],
      [ids.worker, "success", ids.complete],
      [ids.complete, "done", ids.integrate],
      [ids.complete, "failure", ids.failed],
      [ids.integrate, "success", ids.done],
      ...[ids.coordinate, ids.worker, ids.integrate].map((id) => [
        id,
        "failure",
        ids.failed,
      ]),
    ].map(([from, outcome, to]) => ({
      id: crypto.randomUUID(),
      from: from!,
      outcome: outcome as "next" | "success" | "failure" | "item" | "done",
      to: to!,
    })),
  };
}
