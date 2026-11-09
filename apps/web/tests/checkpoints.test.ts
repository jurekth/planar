import { expect, test } from "bun:test";
import { attentionToRun, runToAttention } from "../src/lib/checkpoints";
import { attention } from "../src/mocks/workspace";
import { workflowRuns } from "../src/mocks/workflows";
test("attention approval updates pinned graph checkpoint and releases waiting run", () => {
  const item = {
    ...attention[0]!,
    status: "approved" as const,
    approvals: [{ memberId: "maya", at: "" }],
  };
  const run = attentionToRun(workflowRuns[0]!, [item]);
  expect(run.status).toBe("queued");
  expect(run.nodes.find((n) => n.nodeId === "approve")?.status).toBe(
    "succeeded",
  );
  expect(run.version).toBe(3);
  expect(runToAttention(attention[0]!, [run]).status).toBe("approved");
});
test("canceled run clears matching attention without recording approval", () => {
  const run = { ...workflowRuns[0]!, status: "canceled" as const };
  const item = runToAttention(attention[0]!, [run]);
  expect(item.status).toBe("canceled");
  expect(item.approvals).toHaveLength(0);
});
test("new waiting workflow checkpoints become routed attention with pinned origins", async () => {
  const { attentionFromRun } = await import("../src/lib/checkpoints");
  const { bug } = await import("../src/mocks/workflows");
  const items = attentionFromRun(workflowRuns[0]!, bug);
  expect(items).toHaveLength(1);
  expect(items[0]!.origin.nodeId).toBe("approve");
  expect(items[0]!.policyId).toBe("standard");
  expect(items[0]!.routing.eligible).toEqual([
    { kind: "team", id: "platform" },
  ]);
});
