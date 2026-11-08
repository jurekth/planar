import type { AttentionItem, WorkflowRun } from "@/types/workspace";
/** Synchronize the same checkpoint across local task, attention and run views. */
export function attentionToRun(
  run: WorkflowRun,
  items: AttentionItem[],
): WorkflowRun {
  const linked = items.filter((i) => i.origin.runId === run.id);
  if (!linked.length) return run;
  const nodes = run.nodes.map((node) => {
    const item = linked.find((i) => i.origin.nodeId === node.nodeId);
    return item
      ? {
          ...node,
          approvals: item.approvals,
          selectedOptionId: item.selectedOptionId,
          humanInput: item.response,
          ownerId: item.routing.ownerId,
          status:
            item.status === "approved"
              ? ("succeeded" as const)
              : item.status === "changes requested"
                ? ("failed" as const)
                : item.status === "canceled"
                  ? ("canceled" as const)
                  : node.status,
        }
      : node;
  });
  const released =
    run.status === "waiting on human" &&
    !nodes.some((n) => n.status === "waiting on human");
  return {
    ...run,
    nodes,
    status: released
      ? linked.some((i) => i.status === "changes requested")
        ? "resumable"
        : "queued"
      : run.status,
  };
}
export function runToAttention(
  item: AttentionItem,
  runs: WorkflowRun[],
): AttentionItem {
  const run = runs.find((r) => r.id === item.origin.runId),
    node = run?.nodes.find((n) => n.nodeId === item.origin.nodeId);
  return node
    ? {
        ...item,
        approvals: node.approvals,
        selectedOptionId: node.selectedOptionId,
        response: node.humanInput,
        routing: { ...item.routing, ownerId: node.ownerId },
        status:
          run?.status === "canceled" || node.status === "canceled"
            ? "canceled"
            : node.status === "succeeded"
              ? "approved"
              : node.status === "failed"
                ? "changes requested"
                : item.status,
      }
    : item;
}
export function attentionFromRun(
  run: WorkflowRun,
  definition: import("@/types/workspace").WorkflowDefinition,
): AttentionItem[] {
  return run.nodes
    .filter((n) => n.status === "waiting on human")
    .flatMap((n) => {
      const node = definition.nodes.find((x) => x.id === n.nodeId);
      if (node?.type !== "checkpoint") return [];
      return [
        {
          id: `${run.id}:${node.id}`,
          title: `${definition.name}: ${node.name}`,
          teamId: run.teamId,
          type:
            node.config.subtype === "approve plan"
              ? "plan"
              : node.config.subtype === "decision"
                ? "decision"
                : node.config.subtype === "approve deploy"
                  ? "deploy"
                  : "review",
          routing: {
            ownerId: n.ownerId,
            eligible: node.config.approvers,
            slaHours: node.config.slaHours,
          },
          policyId: definition.policyId,
          approvals: n.approvals,
          createdAt: run.startedAt,
          origin: {
            ...run.origin,
            runId: run.id,
            nodeId: node.id,
            workflowId: run.workflowId,
          },
          status: "waiting",
          risk: definition.workType === "standard" ? "low" : "high",
          evidence: JSON.stringify(run.context, null, 2),
          viewers: [],
          decisionOptions: n.options,
          selectedOptionId: n.selectedOptionId,
          response: n.humanInput,
          step: {
            name: node.name,
            index: definition.nodes.findIndex((x) => x.id === node.id) + 1,
            total: definition.nodes.length,
          },
        },
      ];
    });
}
