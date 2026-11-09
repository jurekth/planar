import { expect, test } from "bun:test";
import { matchesTrigger } from "../src/lib/automations";
import { queueAutomation } from "../src/lib/run-commands";
import { scheduleMatches, validCron } from "../src/lib/schedule";
import {
  automations,
  policies,
  triggerCandidates,
} from "../src/mocks/workspace";
import { workflowVersions } from "../src/mocks/workflows";
test("issue matcher excludes agent loop and applies every issue filter", () => {
  const a = automations[0]!;
  expect(matchesTrigger(a.trigger, triggerCandidates[0]!)).toBe(true);
  expect(matchesTrigger(a.trigger, triggerCandidates[2]!)).toBe(false);
  if (a.trigger.type === "issue")
    expect(
      matchesTrigger(
        { ...a.trigger, priority: "urgent" },
        triggerCandidates[0]!,
      ),
    ).toBe(false);
});
test("budget, pause and concurrency produce skipped records", () => {
  const a = automations[7]!;
  expect(
    queueAutomation(a, false, [], workflowVersions, policies[1]).record.reason,
  ).toContain("budget");
  expect(
    queueAutomation(automations[0]!, true, [], workflowVersions, policies[0])
      .record.status,
  ).toBe("skipped");
  const first = queueAutomation(
    automations[0]!,
    false,
    [],
    workflowVersions,
    policies[0],
  );
  expect(first.workflowRun?.version).toBe(3);
  expect(
    queueAutomation(
      { ...automations[0]!, concurrency: 1 },
      false,
      [first.record],
      workflowVersions,
      policies[0],
    ).record.reason,
  ).toContain("Concurrency");
});
test("cron validates ranges and timezone recurrence", () => {
  expect(validCron("*/15 9-17 * * 1-5")).toBe(true);
  expect(validCron("61 99 * * 8")).toBe(false);
  expect(
    scheduleMatches(
      {
        type: "schedule",
        cron: "0 2 * * *",
        timezone: "Europe/Berlin",
        description: "",
      },
      "2026-11-09T01:00:00Z",
    ),
  ).toBe(true);
  expect(
    scheduleMatches(
      {
        type: "schedule",
        cron: "0 9 * * 1",
        timezone: "Europe/Berlin",
        description: "",
      },
      "2026-11-09T01:00:00Z",
    ),
  ).toBe(false);
});
test("nested invalid import configuration is rejected", async () => {
  const { parseWorkflow } = await import("../src/lib/workflow");
  const w = structuredClone(workflowVersions[0]!.definition);
  const node = w.nodes.find((n) => n.type === "agent")!;
  if (node.type === "agent")
    (node.config as unknown as { tools: unknown }).tools = "not-an-array";
  expect(() => parseWorkflow(JSON.stringify(w))).toThrow("tools");
});
test("agent-assignment triggers exclude human assignment and invalid limits cannot queue", () => {
  const candidate = triggerCandidates[0]!;
  if (candidate.kind !== "issue") throw Error("Expected issue fixture");
  const trigger = {
    type: "issue" as const,
    event: "assigned" as const,
    excludeAgentCreated: true,
  };
  expect(
    matchesTrigger(trigger, {
      ...candidate,
      event: "assigned",
      assignee: { kind: "human", id: "maya" },
    }),
  ).toBe(false);
  expect(
    matchesTrigger(trigger, {
      ...candidate,
      event: "assigned",
      assignee: { kind: "agent", id: "coding" },
    }),
  ).toBe(true);
  const rule = structuredClone(automations[0]!);
  rule.retry.maxAttempts = 0;
  expect(
    queueAutomation(rule, false, [], workflowVersions, policies[0]).record
      .reason,
  ).toContain("Invalid");
});
test("security labels cannot be downgraded to a low-risk workflow policy", () => {
  const a = { ...structuredClone(automations[4]!), policyId: "patch" };
  const result = queueAutomation(a, false, [], workflowVersions, policies[1]);
  expect(result.record.status).toBe("skipped");
  expect(result.record.reason).toContain("Security approver");
});
