import { AvoidLib } from "libavoid-js";
import type { WorkflowDefinition } from "@/types/workspace";
import { workflowGeometry, type GraphDirection } from "./workflow-layout";

// Vite emits the WASM alongside the graph bundle, including production builds.
const wasm = new URL(
  "../../node_modules/libavoid-js/dist/libavoid.wasm",
  import.meta.url,
).href;
const ready = AvoidLib.load(wasm);
const dispose = (value: unknown) => (value as { delete(): void }).delete();
export type RoutedConnection = { path: string; x: number; y: number };

/** One router sees every obstacle and connector; routes are computed as a batch. */
export async function routeWorkflow(
  definition: WorkflowDefinition,
  direction: GraphDirection,
) {
  await ready;
  const avoid = AvoidLib.getInstance();
  const router = new avoid.Router(avoid.RouterFlag.OrthogonalRouting.value);
  try {
    const shapes = new Map(
      definition.nodes.map((node) => {
        const a = new avoid.Point(node.position.x, node.position.y);
        const b = new avoid.Point(
          node.position.x + workflowGeometry.width,
          node.position.y + workflowGeometry.height,
        );
        const rectangle = new avoid.Rectangle(a, b);
        const shape = new avoid.ShapeRef(router, rectangle);
        dispose(rectangle);
        dispose(a);
        dispose(b);
        return [node.id, { shape, node }] as const;
      }),
    );
    const connections = definition.edges.map((edge) => {
      const source = shapes.get(edge.source),
        target = shapes.get(edge.target);
      if (!source || !target)
        throw new Error(`Connection ${edge.id} has a missing endpoint`);
      const horizontal = direction === "LR";
      const fromPoint = new avoid.Point(
        source.node.position.x +
          (horizontal ? workflowGeometry.width : workflowGeometry.width / 2),
        source.node.position.y +
          (horizontal ? workflowGeometry.height / 2 : workflowGeometry.height),
      );
      const toPoint = new avoid.Point(
        target.node.position.x + (horizontal ? 0 : workflowGeometry.width / 2),
        target.node.position.y + (horizontal ? workflowGeometry.height / 2 : 0),
      );
      const from = new avoid.ConnEnd(fromPoint),
        to = new avoid.ConnEnd(toPoint);
      dispose(fromPoint);
      dispose(toPoint);
      const connector = new avoid.ConnRef(router, from, to);
      dispose(from);
      dispose(to);
      return [edge.id, connector] as const;
    });
    router.processTransaction();
    return Object.fromEntries(
      connections.map(([id, connector]) => {
        const route = connector.displayRoute();
        const points = Array.from({ length: route.size() }, (_, i) => {
          const point = route.at(i);
          return { x: point.x, y: point.y };
        });
        const segments = points.slice(1).map((point, index) => {
          const previous = points[index]!;
          return {
            x: (point.x + previous.x) / 2,
            y: (point.y + previous.y) / 2,
            length:
              Math.abs(point.x - previous.x) + Math.abs(point.y - previous.y),
          };
        });
        const middle = segments.sort((a, b) => b.length - a.length)[0];
        if (!middle) throw new Error(`No route for connection ${id}`);
        return [
          id,
          {
            path: points
              .map((p, i) => `${i ? "L" : "M"} ${p.x} ${p.y}`)
              .join(" "),
            x: middle.x,
            y: middle.y,
          },
        ];
      }),
    ) as Record<string, RoutedConnection>;
  } finally {
    router.delete();
  }
}
