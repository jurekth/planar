import {
  AgentsIcon,
  CheckIcon,
  ClockIcon,
  JoinIcon,
  ListIcon,
  ParallelIcon,
  PlayIcon,
  ShieldCheckIcon,
  SplitIcon,
  TriggerIcon,
  type IconProps,
} from "@newfront/ui/components/icons";
import type { ComponentType } from "react";
import type { WorkflowNode } from "@newfront/domain";

/** Icon and label for each workflow step kind; the one place the outline, graph and run page share. */
export const stepKinds: Record<
  WorkflowNode["kind"],
  { label: string; icon: ComponentType<IconProps> }
> = {
  start: { label: "Start", icon: PlayIcon },
  agent: { label: "Agent", icon: AgentsIcon },
  checkpoint: { label: "Checkpoint", icon: ShieldCheckIcon },
  condition: { label: "Condition", icon: SplitIcon },
  action: { label: "Action", icon: TriggerIcon },
  wait: { label: "Wait", icon: ClockIcon },
  parallel: { label: "Parallel", icon: ParallelIcon },
  join: { label: "Join branches", icon: JoinIcon },
  loop: { label: "Repeat", icon: ListIcon },
  loop_end: { label: "Complete", icon: CheckIcon },
  for_each: { label: "For each", icon: ListIcon },
  end: { label: "End", icon: CheckIcon },
};

export function StepKindIcon({
  kind,
  size = 14,
}: {
  kind: WorkflowNode["kind"];
  size?: number;
}) {
  const Icon = stepKinds[kind].icon;
  return (
    <span className="wf-kind-icon" data-kind={kind}>
      <Icon size={size} aria-hidden="true" />
    </span>
  );
}

/** Secondary line for a step: its kind plus the one setting that tells steps of that kind apart. */
export function stepSummary(node: WorkflowNode) {
  switch (node.kind) {
    case "start":
      return node.parameters.length
        ? `Entry · ${node.parameters.length} ${node.parameters.length === 1 ? "parameter" : "parameters"}`
        : "Entry";
    case "checkpoint":
      return `Checkpoint · ${node.checkpointKind.replaceAll("_", " ")}`;
    case "for_each":
      return node.concurrency > 1
        ? `For each · ${node.concurrency} at a time`
        : "For each · one at a time";
    case "join":
      return node.require === "all"
        ? "Join · all must succeed"
        : "Join · any can succeed";
    default:
      return stepKinds[node.kind].label;
  }
}
