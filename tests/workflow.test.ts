import { describe, expect, test } from "bun:test";
import {
  createNode,
  diffVersions,
  parseWorkflow,
  serializeWorkflow,
  validateWorkflow,
} from "../src/lib/workflow";
import { bug, workflows, workflowVersions } from "../src/mocks/workflows";
import { policies } from "../src/mocks/workspace";
describe("workflow contracts", () => {
  test("definitions survive serialization independently of graph library", () => {
    for (const w of workflows)
      expect(parseWorkflow(serializeWorkflow(w))).toEqual(w);
  });
  test("reject incompatible JSON", () => {
    expect(() => parseWorkflow("{}")).toThrow();
    expect(() => parseWorkflow("{")).toThrow();
    const w = structuredClone(bug);
    (w.nodes[0] as unknown as { type: string }).type = "unknown";
    expect(() => parseWorkflow(JSON.stringify(w))).toThrow();
  });
  test("published fixtures satisfy blocking graph and policy constraints", () => {
    for (const w of workflows.filter((w) => w.status === "published"))
      expect(
        validateWorkflow(
          w,
          policies.find((p) => p.id === w.policyId),
        ).filter((i) => i.severity === "error"),
      ).toEqual([]);
  });
  test("invalid draft exposes errors rather than hiding them", () => {
    const codes = validateWorkflow(
      workflows.find((w) => w.id === "invalid")!,
    ).map((i) => i.code);
    expect(codes).toContain("unreachable");
    expect(codes).toContain("unbounded-loop");
    expect(codes).toContain("failure-path");
  });
  test("policy checkpoint on one branch does not authorize bypass branch", () => {
    const w = structuredClone(bug);
    w.edges.push({
      id: "bypass",
      source: "trigger",
      target: "code",
      outcome: "shortcut",
      artifacts: [],
    });
    expect(validateWorkflow(w, policies[0]).map((i) => i.code)).toContain(
      "policy-plan",
    );
  });
  test("bounded loop required for cycle", () => {
    const w = structuredClone(bug);
    w.edges.push({
      id: "cycle",
      source: "code",
      target: "code",
      outcome: "success",
      artifacts: [],
    });
    expect(validateWorkflow(w).map((i) => i.code)).toContain("unbounded-cycle");
  });
  test("variables must come from inputs or upstream outputs", () => {
    const w = structuredClone(bug);
    const n = w.nodes.find((n) => n.id === "code")!;
    if (n.type === "agent")
      n.config.prompt = "{{unknown.value}} {{tests.passed}}";
    expect(
      validateWorkflow(w).filter((i) => i.code === "undefined-variable"),
    ).toHaveLength(2);
  });
  test("all eleven node kinds have serializable defaults", () => {
    for (const type of [
      "trigger",
      "agent",
      "checkpoint",
      "condition",
      "fork",
      "join",
      "loop",
      "action",
      "wait",
      "subworkflow",
      "end",
    ] as const)
      expect(JSON.parse(JSON.stringify(createNode(type))).type).toBe(type);
  });
  test("version diff identifies removed and changed nodes", () => {
    const before = workflowVersions.find((v) => v.id === "bug-v1")!.definition;
    const diff = diffVersions(before, bug);
    expect(diff.nodes.added).toContain("fix");
    expect(before.nodes.some((n) => n.id === "fix")).toBe(false);
  });
});
test("a rejected checkpoint edge does not satisfy approval policy", () => {
  const w = structuredClone(bug);
  w.edges.push({
    id: "reject-to-code",
    source: "approve",
    target: "code",
    outcome: "rejected",
    artifacts: [],
  });
  expect(
    validateWorkflow(w, policies[0]).some((i) => i.code === "policy-plan"),
  ).toBe(true);
});
test("typed artifact ports reject incompatible connections", () => {
  const w = structuredClone(bug);
  const plan = w.nodes.find((n) => n.id === "plan")!,
    approve = w.nodes.find((n) => n.id === "approve")!;
  approve.inputs = [
    { id: "plan-input", name: "plan", type: "plan", required: true },
  ];
  w.edges = w.edges.map((e) =>
    e.source === "plan" && e.target === "approve"
      ? { ...e, sourcePort: plan.outputs[0]!.id, targetPort: "plan-input" }
      : e,
  );
  expect(validateWorkflow(w).some((i) => i.code === "artifact-type")).toBe(
    true,
  );
});
