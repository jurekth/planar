import { memo, useMemo, useState } from "react";
import {
  Background,
  ViewportPortal,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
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
const WorkflowCard = memo(function WorkflowCard({
  data,
  selected,
}: NodeProps<CanvasNode>) {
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
        <Handle type="target" position={Position.Left} id="in" />
      )}
      {n.inputs.map((port, i) => (
        <Handle
          key={port.id}
          type="target"
          position={Position.Left}
          id={port.id}
          title={`${port.name}: ${port.type}`}
          style={{ top: 24 + i * 14 }}
        />
      ))}
      {n.outputs.map((port, i) => (
        <Handle
          key={port.id}
          type="source"
          position={Position.Right}
          id={port.id}
          title={`${port.name}: ${port.type}`}
          style={{ top: 24 + i * 14 }}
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
          {data.state} · {data.duration}s · ${data.cost?.toFixed(2)}{" "}
          {data.attempt}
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
        <Handle type="source" position={Position.Right} id="out" />
      )}
    </div>
  );
});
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
  editable = false,
  changes,
  heatmap = false,
  onEdgeClick,
  onQuickAdd,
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
  editable?: boolean;
  changes?: {
    nodes: { added: string[]; removed: string[]; changed: string[] };
    edges: { added: string[]; removed: string[]; changed: string[] };
  };
  heatmap?: boolean | "cost" | "wait" | "failures";
  onEdgeClick?: (id: string) => void;
  onQuickAdd?: (id: string) => void;
}) {
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [multiSelection, setMultiSelection] = useState<string[]>([]);
  const nodes: CanvasNode[] = useMemo(
    () =>
      definition.nodes.map((n) => {
        const r = run?.nodes.find((r) => r.nodeId === n.id);
        return {
          id: n.id,
          type: "workflow",
          position: n.position,
          ariaLabel: n.name,
          selected:
            multiSelection.length > 1
              ? multiSelection.includes(n.id)
              : n.id === selectedId,
          deletable: !n.lockedByPolicy,
          data: {
            node: n,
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
    [
      definition,
      run,
      selectedId,
      changes,
      heatmap,
      multiSelection,
      editable,
      onQuickAdd,
    ],
  );
  const edges: Edge[] = useMemo(
    () =>
      definition.edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourcePort || "out",
        targetHandle: e.targetPort || "in",
        type: "smoothstep",
        label: `${e.outcome}${e.artifacts.length ? ` · ${e.artifacts.join(", ")}` : ""}`,
        markerEnd: { type: MarkerType.ArrowClosed },
        style: {
          opacity: run && !run.takenEdges.includes(e.id) ? 0.35 : 1,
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
      })),
    [definition, run, changes],
  );
  return (
    <div className="workflow-canvas" aria-label="Workflow graph">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={types}
        onNodeClick={(_, n) => onSelect?.(n.id)}
        onNodeDrag={(_, node) => {
          const rest = definition.nodes.filter((n) => n.id !== node.id);
          setGuides({
            x: rest.find((n) => Math.abs(n.position.x - node.position.x) < 8)
              ?.position.x,
            y: rest.find((n) => Math.abs(n.position.y - node.position.y) < 8)
              ?.position.y,
          });
        }}
        onNodeDragStop={() => setGuides({})}
        onNodeDoubleClick={(_, n) => onSelect?.(n.id)}
        onEdgeClick={(_, e) => onEdgeClick?.(e.id)}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onConnectEnd={onConnectEnd}
        onSelectionChange={({ nodes }) => {
          const ids = nodes.map((n) => n.id);
          setMultiSelection((previous) =>
            previous.join() === ids.join() ? previous : ids,
          );
          onSelectionChange?.(ids);
        }}
        nodesDraggable={editable}
        nodesConnectable={editable}
        elementsSelectable
        snapToGrid
        snapGrid={[16, 16]}
        fitView
        minZoom={0.15}
        maxZoom={2}
        deleteKeyCode={null}
        attributionPosition="bottom-left"
        colorMode="system"
      >
        <ViewportPortal>
          {guides.x !== undefined && (
            <div className="align-guide vertical" style={{ left: guides.x }} />
          )}
          {guides.y !== undefined && (
            <div className="align-guide horizontal" style={{ top: guides.y }} />
          )}
        </ViewportPortal>
        <Background gap={16} size={1} color="var(--input)" />
        <Controls showInteractive={false} />
        <MiniMap
          pannable
          zoomable
          nodeColor="var(--input)"
          maskColor="transparent"
        />
      </ReactFlow>
    </div>
  );
}
