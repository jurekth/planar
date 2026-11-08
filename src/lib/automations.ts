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
