import type { WorkflowDefinition } from "@/types/workspace";
import type { SimulationState } from "@/types/workspace";
export type { SimulationState } from "@/types/workspace";
export function startSimulation(d: WorkflowDefinition): SimulationState {
  const active = d.nodes.filter((n) => n.type === "trigger").map((n) => n.id);
  return {
    node: active[0] || "",
    active,
    completed: [],
    path: [],
    cost: 0,
    seconds: 0,
    counts: {},
  };
}
/** Explicit local traversal only: no expressions, tools or external effects run. */
export function advanceSimulation(
  d: WorkflowDefinition,
  state: SimulationState,
  outcome: string,
): SimulationState {
  const node = d.nodes.find((n) => n.id === state.node);
  if (!node || !state.active.includes(node.id)) return state;
  const edges = d.edges.filter(
    (e) => e.source === node.id && e.outcome === outcome,
  );
  if (!edges.length) return state;
  const chosen = node.type === "fork" ? edges : edges.slice(0, 1);
  const next = {
    ...state,
    active: state.active.filter((id) => id !== node.id),
    completed: [...state.completed, node.id],
    path: [...state.path],
    counts: { ...state.counts },
    notice: undefined as string | undefined,
  };
  for (const edge of chosen) {
    let target = d.nodes.find((n) => n.id === edge.target);
    if (!target) continue;
    next.path.push(edge.id);
    const count = (next.counts[target.id] || 0) + 1;
    next.counts[target.id] = count;
    if (target.type === "loop" && count > target.config.maxAttempts) {
      const loopId = target.id,
        exitOutcome = target.config.exitOutcome;
      const exit = d.edges.find(
        (e) => e.source === loopId && e.outcome === exitOutcome,
      );
      if (exit) {
        next.path.push(exit.id);
        target = d.nodes.find((n) => n.id === exit.target);
      } else {
        next.notice = "Loop exhausted without an exit.";
        continue;
      }
    }
    if (!target) continue;
    if (target.type === "join") {
      const parents = d.edges
        .filter((e) => e.target === target!.id)
        .map((e) => e.source);
      const completed = parents.filter((id) =>
        next.completed.includes(id),
      ).length;
      const required =
        target.config.rule === "all"
          ? parents.length
          : target.config.rule === "any"
            ? 1
            : target.config.count;
      if (completed < required) {
        next.notice = `Join waiting: ${completed}/${required} branches completed.`;
        continue;
      }
    }
    if (!next.active.includes(target.id) && !next.completed.includes(target.id))
      next.active.push(target.id);
    // Loops and changes-requested checkpoints can revisit completed steps.
    else if (next.completed.includes(target.id) && target.type !== "join") {
      next.completed = next.completed.filter((id) => id !== target!.id);
      if (!next.active.includes(target.id)) next.active.push(target.id);
    }
    next.cost +=
      target.type === "agent" ? Math.min(0.4, target.config.budget) : 0;
  }
  next.seconds += 30;
  next.node = next.active[0] || "";
  if (next.cost > d.budget)
    next.notice =
      "Simulation exceeded the workflow budget; execution would pause.";
  return next;
}
