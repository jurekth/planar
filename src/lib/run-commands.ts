/** Mock-only actions mutate local WorkspaceProvider state; no backend commands are sent. */
import type {
  Automation,
  AutomationRun,
  Policy,
  WorkflowDefinition,
  WorkflowRun,
  WorkflowVersion,
} from "@/types/workspace";
import { runBlockReason, automationPolicyIssue } from "./automations";
import { validateWorkflow } from "./workflow";
export function queueAutomation(
  a: Automation,
  paused: boolean,
  runs: AutomationRun[],
  versions: WorkflowVersion[],
  policy: Policy | undefined,
  parameters: Record<string, string> = {},
) {
  const version = versions
    .filter((v) => v.workflowId === a.workflowId)
    .sort((a, b) => b.version - a.version)[0];
  const blocked =
    runBlockReason(
      a,
      paused,
      runs.filter(
        (r) =>
          r.automationId === a.id &&
          ["triggered", "running"].includes(r.status),
      ).length,
    ) ||
    (!version
      ? "No published workflow"
      : version.definition.teamId !== a.teamId
        ? "Workflow belongs to another team"
        : automationPolicyIssue(a, policy, version.definition) ||
          (validateWorkflow(version.definition, policy).some(
            (i) => i.severity === "error",
          )
            ? "Policy validation blocked run"
            : undefined));
  const id = crypto.randomUUID(),
    at = new Date().toISOString();
  const record: AutomationRun = {
    id,
    automationId: a.id,
    workflowRunId: blocked ? undefined : id,
    title: a.name,
    status: blocked ? "skipped" : "triggered",
    at,
    durationSeconds: 0,
    cost: 0,
    attentionCount: 0,
    reason: blocked,
    parameters,
  };
  const workflowRun: WorkflowRun | undefined =
    !blocked && version
      ? makeTestRun(
          version.definition,
          version.version,
          id,
          {
            kind: "automation",
            automationId: a.id,
            workflowId: a.workflowId,
            summary: a.name,
          },
          parameters,
          a.budget.perRun,
        )
      : undefined;
  return { record, workflowRun };
}
export function makeTestRun(
  definition: WorkflowDefinition,
  version: number,
  id = crypto.randomUUID(),
  origin: WorkflowRun["origin"] = {
    kind: "human",
    workflowId: definition.id,
    summary: "Manual workflow test",
  },
  context: Record<string, unknown> = {},
  budget = definition.budget,
): WorkflowRun {
  return {
    id,
    workflowId: definition.id,
    teamId: definition.teamId,
    version,
    status: "queued",
    origin,
    test: true,
    context,
    nodes: definition.nodes.map((n) => ({
      nodeId: n.id,
      status: n.type === "trigger" ? "queued" : "pending",
      durationSeconds: 0,
      cost: 0,
      attempt: 1,
      maxAttempts: n.type === "agent" ? n.config.retry.maxAttempts : 3,
      logs: [],
      toolCalls: [],
      artifacts: [],
      approvals: [],
    })),
    takenEdges: [],
    startedAt: new Date().toISOString(),
    budget,
  };
}
