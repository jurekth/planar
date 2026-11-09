import { scheduleMatches } from "./schedule";
import type {
  Automation,
  TriggerCandidate,
  Trigger,
  Policy,
  WorkflowDefinition,
} from "@/types/workspace";
export function automationWarnings(
  a: Automation,
  policy?: Policy,
  workflow?: WorkflowDefinition,
): string[] {
  const warnings: string[] = [];
  const policyIssue = automationPolicyIssue(a, policy, workflow);
  if (policyIssue) warnings.push(policyIssue);
  if (a.trigger.type === "issue" && !a.trigger.excludeAgentCreated)
    warnings.push(
      "Loop risk: agent-created tasks can trigger this rule again.",
    );
  if (a.budget.spent >= a.budget.perPeriod)
    warnings.push(
      "Over budget: period limit reached. New runs will be skipped.",
    );
  if (a.budget.runs >= a.budget.maxRuns)
    warnings.push("Rate limit reached. New runs will be skipped.");
  if (
    (workflow?.workType === "security" ||
      workflow?.workType === "production") &&
    (!policy?.planApproval || !policy.reviewRequired)
  )
    warnings.push("High-risk work requires explicit human checkpoints.");
  return warnings;
}
export function runBlockReason(
  a: Automation,
  paused: boolean,
  activeRuns: number,
): string | undefined {
  if (!validAutomationLimits(a)) return "Invalid budget or runtime limits";
  if (paused) return "All automations are paused";
  if (a.status === "paused") return "Rule is paused";
  if (
    a.budget.spent >= a.budget.perPeriod ||
    a.budget.perRun > a.budget.perPeriod - a.budget.spent
  )
    return "Cost budget reached";
  if (a.budget.runs >= a.budget.maxRuns) return "Run limit reached";
  if (activeRuns >= a.concurrency) return "Concurrency limit reached";
  return undefined;
}
export function matchesTrigger(
  trigger: Trigger,
  candidate: TriggerCandidate,
): boolean {
  if (trigger.type !== candidate.kind) return false;
  switch (trigger.type) {
    case "issue":
      return (
        candidate.kind === "issue" &&
        candidate.event === trigger.event &&
        (trigger.event !== "assigned" ||
          candidate.assignee?.kind === "agent") &&
        (!trigger.excludeAgentCreated || !candidate.agentCreated) &&
        (!trigger.issueType || trigger.issueType === candidate.issueType) &&
        (!trigger.label || candidate.labels.includes(trigger.label)) &&
        (!trigger.priority || trigger.priority === candidate.priority) &&
        (!trigger.teamId || trigger.teamId === candidate.teamId) &&
        (!trigger.project || trigger.project === candidate.project) &&
        (!trigger.status || trigger.status === candidate.status)
      );
    case "event":
      return (
        candidate.kind === "event" &&
        trigger.event === candidate.event &&
        (!trigger.branch || trigger.branch === candidate.branch)
      );
    case "chained":
      return (
        candidate.kind === "chained" &&
        trigger.workflowId === candidate.workflowId &&
        trigger.outcome === candidate.outcome
      );
    case "schedule":
      return (
        candidate.kind === "schedule" && scheduleMatches(trigger, candidate.at)
      );
    case "manual":
      return candidate.kind === "manual";
  }
}
export function dryRunMatches(a: Automation, candidates: TriggerCandidate[]) {
  return candidates
    .filter((c) => c.teamId === a.teamId && matchesTrigger(a.trigger, c))
    .map((c) => ({
      id: c.id,
      title: c.title,
      reason: `Sample ${c.kind} candidate in ${c.teamId}`,
    }));
}

export function validAutomationLimits(a: Automation) {
  return (
    [a.budget.perRun, a.budget.perPeriod, a.timeoutMinutes].every(
      (n) => Number.isFinite(n) && n > 0,
    ) &&
    [a.concurrency, a.budget.maxRuns, a.retry.maxAttempts].every(
      (n) => Number.isInteger(n) && n > 0,
    ) &&
    Number.isFinite(a.retry.delaySeconds) &&
    a.retry.delaySeconds >= 0
  );
}

export function automationPolicyIssue(
  a: Automation,
  policy: Policy | undefined,
  workflow?: WorkflowDefinition,
) {
  const security =
    workflow?.workType === "security" ||
    (a.trigger.type === "issue" &&
      [a.trigger.label, a.trigger.issueType].some((value) =>
        value?.toLowerCase().includes("security"),
      ));
  if (
    security &&
    (!policy?.planApproval ||
      !policy.reviewRequired ||
      !policy.requiredRoles.includes("Security approver"))
  )
    return "Security work requires plan/review checkpoints and a Security approver policy.";
  const production =
    workflow?.workType === "production" ||
    workflow?.nodes.some((n) => n.type === "action" && n.config.production);
  if (production && (!policy?.productionApproval || policy.requiredCount < 2))
    return "Production work requires explicit deployment approval from two people.";
  return undefined;
}
