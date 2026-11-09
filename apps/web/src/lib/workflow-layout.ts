import { Graph, layout } from "@dagrejs/dagre";
import type { WorkflowDefinition } from "@/types/workspace";
export const workflowGeometry = { width: 240, height: 128, gap: 96 };
export type GraphDirection = "LR" | "TB";
/** Layout is presentation metadata; neither graph library leaks into the JSON schema. */
export function layoutWorkflow(
  definition: WorkflowDefinition,
  direction: GraphDirection = "LR",
): WorkflowDefinition {
  if (!definition.nodes.length) return definition;
  const graph = new Graph({ multigraph: true });
  graph.setGraph({
    rankdir: direction,
    ranksep: workflowGeometry.gap,
    nodesep: 72,
    edgesep: 28,
    marginx: 48,
    marginy: 48,
    acyclicer: "greedy",
    ranker: "tight-tree",
  });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const node of definition.nodes)
    graph.setNode(node.id, {
      width: workflowGeometry.width,
      height: workflowGeometry.height,
    });
  for (const edge of definition.edges) {
    if (!graph.hasNode(edge.source) || !graph.hasNode(edge.target)) continue;
    const primary = ["success", "approved", "pass", "patch"].includes(
      edge.outcome,
    );
    graph.setEdge(
      edge.source,
      edge.target,
      { weight: primary ? 4 : 1, minlen: 1 },
      edge.id,
    );
  }
  layout(graph);
  return {
    ...definition,
    nodes: definition.nodes.map((node) => {
      const point = graph.node(node.id);
      return {
        ...node,
        position: {
          x: Math.round((point.x - workflowGeometry.width / 2) / 16) * 16,
          y: Math.round((point.y - workflowGeometry.height / 2) / 16) * 16,
        },
      };
    }),
  };
}
