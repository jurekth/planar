import { expect, test } from "bun:test";
import { advanceSimulation, startSimulation } from "../src/lib/simulation";
import { dependencies, bug } from "../src/mocks/workflows";
test("fork activates both branches and join waits for both completions", () => {
  let state = startSimulation(dependencies);
  state = advanceSimulation(dependencies, state, "success");
  state = advanceSimulation(dependencies, state, "success");
  expect(state.active).toEqual(["package-a", "package-b"]);
  state = advanceSimulation(dependencies, state, "success");
  expect(state.active).toEqual(["package-b"]);
  state = advanceSimulation(dependencies, state, "success");
  expect(state.active).toEqual(["join"]);
  expect(state.cost).toBeCloseTo(0.8);
});
test("simulation exhaustion traverses explicit loop exit", () => {
  const state = {
    ...startSimulation(bug),
    node: "branch",
    active: ["branch"],
    counts: { retry: 3 },
  };
  const next = advanceSimulation(bug, state, "fail");
  expect(next.node).toBe("failed");
  expect(next.path).toHaveLength(2);
});
