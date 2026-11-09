import { memo, useMemo, useState, useRef, useEffect, useCallback } from "react";
import {
  applyNodeChanges,
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
  Background,
  ViewportPortal,
  Panel,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type ReactFlowInstance,
  type Node,
  type NodeProps,
  type OnNodesChange,
  type Connection,
  type Edge,
  type EdgeChange,
  type OnConnectEnd,
  MarkerType,
} from "@xyflow/react";
import {
  Bot,
  CheckCheck,
  GitBranch,
  Play,
  Lock,
  Split,
  Merge,
  Repeat,
  Zap,
  Clock,
  Layers,
  CircleCheck,
} from "lucide-react";
import type {
  WorkflowDefinition,
  WorkflowNode,
  WorkflowRun,
} from "@/types/workspace";
import { layoutWorkflow, type GraphDirection } from "@/lib/workflow-layout";
import "@xyflow/react/dist/style.css";
import "./workflows.css";
type CardData = {
  node: WorkflowNode;
  state?: string;
  duration?: number;
  cost?: number;
  attempt?: string;
  change?: string;
  heat?: number;
  selected?: boolean;
  onQuickAdd?: (id: string) => void;
  direction: GraphDirection;
  incoming: { id: string; label: string }[];
  outgoing: { id: string; label: string }[];
  outcome?: string;
};
export type CanvasNode = Node<CardData>;
const icons = {
  trigger: Play,
  agent: Bot,
  checkpoint: CheckCheck,
  condition: GitBranch,
  fork: Split,
  join: Merge,
  loop: Repeat,
  action: Zap,
  wait: Clock,
  subworkflow: Layers,
  end: CircleCheck,
};
export function nodeSummary(n: WorkflowNode): string {
  switch (n.type) {
    case "agent":
      return `${n.config.role} · ${n.config.agent}`;
    case "checkpoint":
      return `${n.config.requiredCount} approver(s) · ${n.config.subtype}`;
    case "trigger":
      return n.config.trigger.type;
    case "condition":
      return n.config.expression;
    case "fork":
      return "Parallel fan-out";
    case "join":
      return `${n.config.rule} branches`;
    case "loop":
      return `Max ${n.config.maxAttempts} attempts`;
    case "action":
      return n.config.action;
    case "wait":
      return n.config.kind === "duration"
        ? `${n.config.seconds}s`
        : n.config.kind;
    case "subworkflow":
      return `${n.config.workflowId} · v${n.config.version}`;
    case "end":
      return n.config.outcome;
  }
}
const WorkflowCard = memo(
  function WorkflowCard({ data, selected }: NodeProps<CanvasNode>) {
    const n = data.node;
    const Icon = icons[n.type];
    return (
      <div
        className={`workflow-node ${n.type === "checkpoint" ? "human-node" : ""} ${selected ? "selected" : ""} ${data.change ? `diff-${data.change}` : ""}`}
        data-state={data.state}
        style={
          data.heat ? { borderWidth: Math.min(5, 1 + data.heat) } : undefined
        }
      >
        {n.type !== "trigger" && (
          <Handle
            type="target"
            position={data.direction === "LR" ? Position.Left : Position.Top}
            id="in"
          />
        )}
        {n.inputs.map((port, i) => (
          <Handle
            key={port.id}
            type="target"
            position={data.direction === "LR" ? Position.Left : Position.Top}
            id={port.id}
            title={`${port.name}: ${port.type}`}
            style={{ top: 24 + i * 14 }}
          />
        ))}
        {n.outputs.map((port, i) => (
          <Handle
            key={port.id}
            type="source"
            position={
              data.direction === "LR" ? Position.Right : Position.Bottom
            }
            id={port.id}
            title={`${port.name}: ${port.type}`}
            style={{ top: 24 + i * 14 }}
          />
        ))}
        {data.incoming.map((port, index) => (
          <Handle
            key={port.id}
            id={port.id}
            type="target"
            isConnectable={false}
            className="workflow-route-handle"
            position={data.direction === "LR" ? Position.Left : Position.Top}
            style={
              data.direction === "LR"
                ? {
                    top: `${((index + 1) * 100) / (data.incoming.length + 1)}%`,
                  }
                : {
                    left: `${((index + 1) * 100) / (data.incoming.length + 1)}%`,
                  }
            }
          />
        ))}
        {data.outgoing.map((port, index) => (
          <Handle
            key={port.id}
            id={port.id}
            type="source"
            isConnectable={false}
            className="workflow-route-handle"
            position={
              data.direction === "LR" ? Position.Right : Position.Bottom
            }
            style={
              data.direction === "LR"
                ? {
                    top: `${((index + 1) * 100) / (data.outgoing.length + 1)}%`,
                  }
                : {
                    left: `${((index + 1) * 100) / (data.outgoing.length + 1)}%`,
                  }
            }
          />
        ))}
        <div className="workflow-node-heading">
          <Icon size={15} />
          <strong>{n.name}</strong>
          {n.lockedByPolicy && (
            <span title={`Required by ${n.lockedByPolicy} checkpoint policy`}>
              <Lock size={12} />
            </span>
          )}
        </div>
        <div className="workflow-node-summary">{nodeSummary(n)}</div>
        <div className="workflow-ports">
          {n.inputs.length > 0 && (
            <span>in: {n.inputs.map((p) => p.name).join(", ")}</span>
          )}
          {n.outputs.length > 0 && (
            <span>out: {n.outputs.map((p) => p.name).join(", ")}</span>
          )}
        </div>
        {data.state && (
          <div className="workflow-node-state">
            {data.outcome ? `Routed: ${data.outcome}` : data.state} ·{" "}
            {data.duration}s · ${data.cost?.toFixed(2)} {data.attempt}
          </div>
        )}
        {n.type !== "end" && data.onQuickAdd && (
          <button
            className="node-quick-add nodrag nopan"
            aria-label={`Add node after ${n.name}`}
            onClick={() => data.onQuickAdd?.(n.id)}
          >
            +
          </button>
        )}
        {n.type !== "end" && (
          <Handle
            type="source"
            position={
              data.direction === "LR" ? Position.Right : Position.Bottom
            }
            id="out"
          />
        )}
      </div>
    );
  },
  (previous, next) =>
    previous.selected === next.selected &&
    previous.data.node === next.data.node &&
    previous.data.direction === next.data.direction &&
    previous.data.incoming.map((p) => p.id).join() ===
      next.data.incoming.map((p) => p.id).join() &&
    previous.data.outgoing.map((p) => p.id).join() ===
      next.data.outgoing.map((p) => p.id).join() &&
    previous.data.outcome === next.data.outcome &&
    previous.data.state === next.data.state &&
    previous.data.cost === next.data.cost &&
    previous.data.duration === next.data.duration &&
    previous.data.attempt === next.data.attempt &&
    previous.data.change === next.data.change &&
    previous.data.heat === next.data.heat,
);

type OutcomeEdgeType = Edge<{
  onInsert?: (id: string) => void;
  onSelect?: (id: string) => void;
  showLabel: boolean;
  returnLane?: number;
  direction: GraphDirection;
  top: number;
  left: number;
}>;
const OutcomeEdge = memo(function OutcomeEdge(
  props: EdgeProps<OutcomeEdgeType>,
) {
  const [normalPath, normalX, normalY] = getSmoothStepPath({
    sourceX: props.sourceX,
    sourceY: props.sourceY,
    targetX: props.targetX,
    targetY: props.targetY,
    sourcePosition: props.sourcePosition,
    targetPosition: props.targetPosition,
    borderRadius: 8,
    offset: 28,
  });
  const back = props.data?.returnLane !== undefined;
  const lane = props.data?.returnLane || 0;
  const horizontal = props.data?.direction !== "TB";
  const corridor = horizontal
    ? (props.data?.top || 0) - 64 - lane * 32
    : (props.data?.left || 0) - 64 - lane * 32;
  const path = !back
    ? normalPath
    : horizontal
      ? `M ${props.sourceX} ${props.sourceY} C ${props.sourceX + 56} ${props.sourceY}, ${props.sourceX + 56} ${corridor}, ${props.sourceX} ${corridor} L ${props.targetX} ${corridor} C ${props.targetX - 56} ${corridor}, ${props.targetX - 56} ${props.targetY}, ${props.targetX} ${props.targetY}`
      : `M ${props.sourceX} ${props.sourceY} C ${props.sourceX} ${props.sourceY + 56}, ${corridor} ${props.sourceY + 56}, ${corridor} ${props.sourceY} L ${corridor} ${props.targetY} C ${corridor} ${props.targetY - 56}, ${props.targetX} ${props.targetY - 56}, ${props.targetX} ${props.targetY}`;
  const x = back
      ? horizontal
        ? (props.sourceX + props.targetX) / 2
        : corridor
      : normalX,
    y = back
      ? horizontal
        ? corridor
        : (props.sourceY + props.targetY) / 2
      : normalY;
  return (
    <>
      <g>
        <title>{props.label}</title>
        <BaseEdge path={path} style={props.style} markerEnd={props.markerEnd} />
      </g>
      {(props.data?.showLabel || props.selected) && (
        <EdgeLabelRenderer>
          <div
            className="workflow-edge-label nodrag nopan"
            style={{
              transform: `translate(-50%,-50%) translate(${x}px,${y}px)`,
              opacity: props.style?.opacity,
            }}
          >
            <button
              onClick={() => props.data?.onSelect?.(props.id)}
              aria-label={`Inspect connection ${props.label}`}
            >
              {props.label}
            </button>
            {props.data?.onInsert && (
              <button
                aria-label={`Insert node on ${props.label} connection`}
                onClick={() => props.data?.onInsert?.(props.id)}
              >
                +
              </button>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
const edgeTypes = { outcome: OutcomeEdge };
const types = { workflow: WorkflowCard };
export default function WorkflowGraph({
  definition,
  run,
  onSelect,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onConnectEnd,
  onSelectionChange,
  selectedId,
  selectedIds,
  editable = false,
  changes,
  heatmap = false,
  onEdgeClick,
  onQuickAdd,
  onEdgeInsert,
  onLayout,
}: {
  definition: WorkflowDefinition;
  run?: WorkflowRun;
  onSelect?: (id: string) => void;
  onNodesChange?: OnNodesChange<CanvasNode>;
  onEdgesChange?: (changes: EdgeChange[]) => void;
  onConnect?: (connection: Connection) => void;
  onConnectEnd?: OnConnectEnd;
  onSelectionChange?: (ids: string[]) => void;
  selectedId?: string;
  selectedIds?: string[];
  editable?: boolean;
  changes?: {
    nodes: { added: string[]; removed: string[]; changed: string[] };
    edges: { added: string[]; removed: string[]; changed: string[] };
  };
  heatmap?: boolean | "cost" | "wait" | "failures";
  onEdgeClick?: (id: string) => void;
  onQuickAdd?: (id: string) => void;
  onEdgeInsert?: (id: string) => void;
  onLayout?: (definition: WorkflowDefinition) => void;
}) {
  const [viewMode, setViewMode] = useState<"step" | "path" | "all">(
    run ? "step" : "all",
  );
  const [showMap, setShowMap] = useState(false);
  const [direction, setDirection] = useState<GraphDirection>("LR");
  const [localPositions, setLocalPositions] = useState<
    Record<string, { x: number; y: number }>
  >({});
  const [zoom, setZoom] = useState(1);
  const [dragNodes, setDragNodes] = useState<CanvasNode[]>();
  const dragging = useRef(false),
    overview = useRef(true),
    keyboardNavigation = useRef(false);
  const instance = useRef<ReactFlowInstance<CanvasNode> | null>(null),
    container = useRef<HTMLDivElement>(null);
  const traced = useMemo(
    () => new Set(run?.takenEdges || []),
    [run?.takenEdges],
  );
  const focusId =
    selectedId ||
    run?.nodes.find((n) =>
      ["running", "waiting on human", "failed", "over budget"].includes(
        n.status,
      ),
    )?.nodeId ||
    run?.nodes.filter((n) => n.status === "succeeded").at(-1)?.nodeId;
  const visibleDefinition = useMemo(() => {
    if (!run || viewMode === "all") return definition;
    if (viewMode === "step" && focusId) {
      const ids = new Set([focusId]),
        incoming = definition.edges.filter((edge) => edge.target === focusId),
        takenIncoming = incoming.filter((edge) => traced.has(edge.id));
      for (const edge of takenIncoming.length ? takenIncoming : incoming)
        ids.add(edge.source);
      for (const edge of definition.edges.filter(
        (edge) => edge.source === focusId,
      ))
        ids.add(edge.target);
      return {
        ...definition,
        nodes: definition.nodes.filter((n) => ids.has(n.id)),
        edges: definition.edges.filter(
          (edge) =>
            ids.has(edge.source) &&
            ids.has(edge.target) &&
            (edge.source === focusId || edge.target === focusId),
        ),
      };
    }
    const visible = new Set(
      run.nodes
        .filter((n) => !["pending", "skipped"].includes(n.status))
        .map((n) => n.nodeId),
    );
    for (const edge of definition.edges)
      if (traced.has(edge.id)) {
        visible.add(edge.source);
        visible.add(edge.target);
      }
    return {
      ...definition,
      nodes: definition.nodes.filter((n) => visible.has(n.id)),
      edges: definition.edges.filter(
        (e) =>
          visible.has(e.source) && visible.has(e.target) && traced.has(e.id),
      ),
    };
  }, [definition, run, viewMode, focusId, traced]);
  const arranged = useMemo(
    () =>
      editable
        ? visibleDefinition
        : layoutWorkflow(visibleDefinition, direction),
    [visibleDefinition, direction, editable],
  );
  const drawing = useMemo(
    () => ({
      ...arranged,
      nodes: arranged.nodes.map((n) =>
        localPositions[n.id] ? { ...n, position: localPositions[n.id]! } : n,
      ),
    }),
    [arranged, localPositions],
  );
  const returns = useMemo(
    () =>
      drawing.edges
        .filter((e) => {
          const source = drawing.nodes.find((n) => n.id === e.source),
            target = drawing.nodes.find((n) => n.id === e.target);
          return (
            source &&
            target &&
            (direction === "LR"
              ? target.position.x <= source.position.x
              : target.position.y <= source.position.y)
          );
        })
        .map((e) => e.id),
    [drawing, direction],
  );
  const top = Math.min(0, ...drawing.nodes.map((n) => n.position.y)),
    left = Math.min(0, ...drawing.nodes.map((n) => n.position.x));
  const fitDiagram = useCallback(
    (duration = 0) => {
      const flow = instance.current;
      if (!flow || !drawing.nodes.length) return;
      const xs = drawing.nodes.map((n) => n.position.x),
        ys = drawing.nodes.map((n) => n.position.y),
        extra = returns.length ? 96 + returns.length * 32 : 32;
      const x = Math.min(...xs) - 64 - (direction === "TB" ? extra : 0),
        y = Math.min(...ys) - 64 - (direction === "LR" ? extra : 0);
      overview.current = true;
      void flow
        .fitBounds(
          {
            x,
            y,
            width: Math.max(...xs) + 240 - x + 64,
            height: Math.max(...ys) + 128 - y + 64,
          },
          { padding: 0.08, duration },
        )
        .then(() => {
          if (flow.getViewport().zoom > 1) void flow.zoomTo(1);
        });
    },
    [drawing, returns.length, direction],
  );
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (overview.current && !dragging.current)
        requestAnimationFrame(() => fitDiagram());
    });
    if (container.current) observer.observe(container.current);
    return () => observer.disconnect();
  }, [fitDiagram]);
  useEffect(() => {
    setLocalPositions({});
    overview.current = true;
  }, [definition.id, run?.id, viewMode, direction]);
  useEffect(() => {
    if (overview.current) requestAnimationFrame(() => fitDiagram());
  }, [fitDiagram]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(
          event.key,
        ) &&
        !(
          event.target instanceof HTMLElement &&
          event.target.closest("input,textarea,select,dialog")
        )
      )
        keyboardNavigation.current = true;
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  useEffect(() => {
    const flow = instance.current,
      node = drawing.nodes.find((n) => n.id === selectedId);
    if (!flow || !node || dragging.current || !keyboardNavigation.current)
      return;
    keyboardNavigation.current = false;
    overview.current = false;
    const v = flow.getViewport(),
      width = container.current?.clientWidth || 0,
      height = container.current?.clientHeight || 0,
      x = node.position.x * v.zoom + v.x,
      y = node.position.y * v.zoom + v.y;
    if (
      v.zoom < 0.45 ||
      x < 24 ||
      x + 240 * v.zoom > width - 24 ||
      y < 24 ||
      y + 128 * v.zoom > height - 24
    )
      void flow.setCenter(node.position.x + 120, node.position.y + 64, {
        zoom: Math.max(0.75, v.zoom),
      });
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        container.current
          ?.querySelector<HTMLElement>(`[data-id="${CSS.escape(node.id)}"]`)
          ?.focus(),
      ),
    );
  }, [selectedId, drawing]);
  const arrange = (nextDirection = direction) => {
    const result = layoutWorkflow(visibleDefinition, nextDirection);
    setDirection(nextDirection);
    overview.current = true;
    if (editable && onLayout) onLayout(result);
    else
      setLocalPositions(
        Object.fromEntries(result.nodes.map((n) => [n.id, n.position])),
      );
    requestAnimationFrame(() => fitDiagram());
  };
  const focusStep = () => {
    const node = drawing.nodes.find((n) => n.id === focusId);
    if (node) {
      overview.current = false;
      void instance.current?.setCenter(
        node.position.x + 120,
        node.position.y + 64,
        { zoom: 1, duration: 180 },
      );
    }
  };
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [multiSelection, setMultiSelection] = useState<string[]>([]);
  const baseNodes: CanvasNode[] = useMemo(
    () =>
      drawing.nodes.map((n) => {
        const r = run?.nodes.find((r) => r.nodeId === n.id);
        return {
          id: n.id,
          type: "workflow",
          position: n.position,
          ariaLabel: n.name,
          selected: false,
          deletable: !n.lockedByPolicy,
          data: {
            node:
              definition.nodes.find((original) => original.id === n.id) || n,
            direction,
            incoming: drawing.edges
              .filter((e) => e.target === n.id && !e.targetPort)
              .map((e) => ({ id: `route-in-${e.id}`, label: e.outcome })),
            outgoing: drawing.edges
              .filter((e) => e.source === n.id && !e.sourcePort)
              .map((e) => ({ id: `route-out-${e.id}`, label: e.outcome })),
            outcome:
              n.type === "condition"
                ? drawing.edges
                    .filter((e) => e.source === n.id && traced.has(e.id))
                    .map((e) => e.outcome)
                    .join(", ")
                : undefined,
            onQuickAdd: editable ? onQuickAdd : undefined,
            state: r?.status,
            duration: r?.durationSeconds,
            cost: r?.cost,
            attempt:
              r && r.attempt > 1
                ? `(${r.attempt}/${r.maxAttempts})`
                : undefined,
            change: changes?.nodes.added.includes(n.id)
              ? "added"
              : changes?.nodes.removed.includes(n.id)
                ? "removed"
                : changes?.nodes.changed.includes(n.id)
                  ? "changed"
                  : undefined,
            heat:
              heatmap === "wait"
                ? r?.status === "waiting on human"
                  ? Math.max(1, (r.durationSeconds || 0) / 60)
                  : 0
                : heatmap === "failures"
                  ? r?.status === "failed"
                    ? 4
                    : 0
                  : heatmap
                    ? r?.cost || 0
                    : undefined,
          },
        };
      }),
    [definition, run, changes, heatmap, editable, onQuickAdd],
  );
  const nodes = useMemo(
    () =>
      baseNodes.map((n) => {
        const group = selectedIds || multiSelection;
        const selected =
          group.length > 1 ? group.includes(n.id) : n.id === selectedId;
        return selected ? { ...n, selected } : n;
      }),
    [baseNodes, selectedId, selectedIds, multiSelection],
  );
  const edges: Edge[] = useMemo(
    () =>
      drawing.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourcePort || `route-out-${e.id}`,
        targetHandle: e.targetPort || `route-in-${e.id}`,
        type: "outcome",
        data: {
          onInsert: editable ? onEdgeInsert : undefined,
          onSelect: onEdgeClick,
          showLabel:
            e.outcome !== "success" &&
            (viewMode === "step" ||
              (!!run && traced.has(e.id)) ||
              (!run &&
                ["condition", "checkpoint", "loop"].includes(
                  definition.nodes.find((n) => n.id === e.source)?.type || "",
                ))),
          returnLane: returns.includes(e.id)
            ? returns.indexOf(e.id)
            : undefined,
          direction,
          top,
          left,
        },
        label: `${e.outcome}${e.artifacts.length ? ` · ${e.artifacts.join(", ")}` : ""}`,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: {
          opacity: run && !traced.has(e.id) ? 0.14 : 1,
          strokeWidth: run && traced.has(e.id) ? 1.8 : 1.1,
          stroke: changes?.edges.added.includes(e.id)
            ? "var(--status-verified)"
            : changes?.edges.removed.includes(e.id)
              ? "var(--status-failed)"
              : changes?.edges.changed.includes(e.id)
                ? "var(--status-running)"
                : run?.takenEdges.includes(e.id)
                  ? "var(--status-review)"
                  : "var(--muted-foreground)",
        },
        focusable: true,
        ariaLabel: `${definition.nodes.find((n) => n.id === e.source)?.name} to ${definition.nodes.find((n) => n.id === e.target)?.name}: ${e.outcome}`,
      })),
    [
      drawing,
      run,
      changes,
      editable,
      onEdgeInsert,
      onEdgeClick,
      selectedId,
      returns,
      direction,
      top,
      left,
      traced,
      viewMode,
      definition,
    ],
  );
  return (
    <div className="workflow-graph">
      <div className="workflow-graph-toolbar">
        <div className="flex items-center gap-1">
          <button
            className="tab-pill"
            onClick={() => fitDiagram(180)}
            title="Fit every visible step and return path"
          >
            Fit graph
          </button>
          <button
            className="tab-pill"
            onClick={focusStep}
            disabled={!selectedId && !run}
          >
            Focus step
          </button>
          <button
            className="tab-pill"
            onClick={() => arrange()}
            title={
              editable
                ? "Arrange nodes in the workflow definition"
                : "Arrange this view; the workflow definition stays unchanged"
            }
          >
            Arrange
          </button>
          <select
            aria-label="Graph direction"
            value={direction}
            onChange={(e) => arrange(e.target.value as GraphDirection)}
          >
            <option value="LR">Horizontal</option>
            <option value="TB">Vertical</option>
          </select>
        </div>
        <div className="flex items-center gap-1">
          {run &&
            (["step", "path", "all"] as const).map((mode) => (
              <button
                key={mode}
                className="tab-pill"
                aria-pressed={viewMode === mode}
                onClick={() => setViewMode(mode)}
              >
                {mode === "step"
                  ? "Step focus"
                  : mode === "path"
                    ? "Run path"
                    : "All steps"}
              </button>
            ))}
          <span className="row-meta">
            {drawing.nodes.length}/{definition.nodes.length} steps
          </span>
          <button
            className="tab-pill"
            aria-label="Zoom out graph"
            onClick={() => {
              overview.current = false;
              void instance.current?.zoomOut();
            }}
          >
            −
          </button>
          <button
            className="tab-pill"
            aria-label="Set graph zoom to 100 percent"
            onClick={() => {
              overview.current = false;
              void instance.current?.zoomTo(1);
            }}
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            className="tab-pill"
            aria-label="Zoom in graph"
            onClick={() => {
              overview.current = false;
              void instance.current?.zoomIn();
            }}
          >
            +
          </button>
          <button
            className="tab-pill"
            aria-pressed={showMap}
            onClick={() => setShowMap((v) => !v)}
          >
            Map
          </button>
        </div>
      </div>
      <div
        ref={container}
        className="workflow-canvas"
        aria-label="Workflow graph"
        onKeyDown={(event) => {
          if (editable || !(event.target instanceof HTMLElement)) return;
          const id =
            event.target.closest<HTMLElement>(".react-flow__node")?.dataset.id;
          if (!id) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect?.(id);
          }
          if (
            ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(
              event.key,
            )
          ) {
            event.preventDefault();
            event.stopPropagation();
            const index = definition.nodes.findIndex((n) => n.id === id),
              next =
                definition.nodes[
                  (index +
                    (["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1) +
                    definition.nodes.length) %
                    definition.nodes.length
                ];
            if (next) onSelect?.(next.id);
          }
        }}
      >
        <ReactFlow
          onInit={(flow) => {
            instance.current = flow;
            requestAnimationFrame(() => fitDiagram());
          }}
          onMoveStart={(event) => {
            if (event) overview.current = false;
          }}
          onMove={(_, viewport) => setZoom(viewport.zoom)}
          panOnScroll
          zoomOnScroll={false}
          zoomOnPinch
          zoomActivationKeyCode={["Meta", "Control"]}
          nodes={dragNodes || nodes}
          edges={edges}
          nodeTypes={types}
          edgeTypes={edgeTypes}
          onNodeClick={(_, n) => {
            keyboardNavigation.current = false;
            onSelect?.(n.id);
          }}
          onNodeDragStart={(_, node) => {
            dragging.current = true;
            overview.current = false;
            keyboardNavigation.current = false;
            if (editable) onSelect?.(node.id);
          }}
          onNodeDrag={(_, node) => {
            const rest = definition.nodes.filter((n) => n.id !== node.id);
            setGuides({
              x: rest.find((n) => Math.abs(n.position.x - node.position.x) < 8)
                ?.position.x,
              y: rest.find((n) => Math.abs(n.position.y - node.position.y) < 8)
                ?.position.y,
            });
          }}
          onNodeDragStop={() => {
            dragging.current = false;
            setGuides({});
          }}
          onNodeDoubleClick={(_, n) => onSelect?.(n.id)}
          onEdgeClick={(_, e) => onEdgeClick?.(e.id)}
          onNodesChange={(changes) => {
            const positions = changes.filter((c) => c.type === "position");
            if (positions.length) {
              setDragNodes((previous) =>
                applyNodeChanges(positions, previous || nodes),
              );
              if (positions.some((c) => c.dragging === false)) {
                if (editable) onNodesChange?.(positions);
                else
                  setLocalPositions((previous) => ({
                    ...previous,
                    ...Object.fromEntries(
                      positions
                        .filter((c) => c.position)
                        .map((c) => [c.id, c.position!]),
                    ),
                  }));
                setDragNodes(undefined);
              }
            } else onNodesChange?.(changes);
          }}
          onEdgesChange={(changes) => {
            const selected = changes.find(
              (c) => c.type === "select" && c.selected,
            );
            if (selected?.type === "select") onEdgeClick?.(selected.id);
            onEdgesChange?.(changes);
          }}
          onConnect={onConnect}
          onConnectEnd={onConnectEnd}
          onSelectionChange={({ nodes }) => {
            const ids = nodes.map((n) => n.id);
            setMultiSelection((previous) =>
              previous.join() === ids.join() ? previous : ids,
            );
            onSelectionChange?.(ids);
          }}
          onlyRenderVisibleElements
          ariaLabelConfig={{
            "node.a11yDescription.keyboardDisabled": editable
              ? "Use arrow keys to navigate nodes, Enter for properties, C to connect and Delete to remove unlocked nodes."
              : "Use arrow keys to navigate nodes and Enter to inspect a step.",
            "node.a11yDescription.default": editable
              ? "Use arrow keys to navigate nodes, Enter for properties, C to connect and Delete to remove unlocked nodes."
              : "Use arrow keys to navigate nodes and Enter to inspect a step.",
          }}
          nodesDraggable
          nodesConnectable={editable}
          elementsSelectable
          snapToGrid
          snapGrid={[16, 16]}
          minZoom={0.02}
          maxZoom={2}
          deleteKeyCode={null}
          attributionPosition="bottom-left"
          colorMode="system"
        >
          <ViewportPortal>
            {guides.x !== undefined && (
              <div
                className="align-guide vertical"
                style={{ left: guides.x }}
              />
            )}
            {guides.y !== undefined && (
              <div
                className="align-guide horizontal"
                style={{ top: guides.y }}
              />
            )}
          </ViewportPortal>
          <Background gap={16} size={1} color="var(--input)" />
          <Panel position="bottom-left" className="workflow-canvas-hint">
            Drag nodes to arrange · drag canvas to pan · Ctrl/⌘ + scroll to zoom
          </Panel>
          {showMap && (
            <MiniMap
              pannable
              zoomable
              nodeColor="var(--input)"
              maskColor="var(--background)"
            />
          )}
        </ReactFlow>
      </div>
    </div>
  );
}
