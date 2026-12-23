import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { Button } from "@newfront/ui/components/button";
import { ContextMenu } from "@newfront/ui/components/primitives";
import {
  MinusIcon,
  PlusIcon,
  WarningIcon,
  ChevronRightIcon,
  TrashIcon,
} from "@newfront/ui/components/icons";
import { RunStateIcon } from "@newfront/ui/components/indicators";
import {
  findOutput,
  hasOpenInputs,
  inputBindingProblem,
  nodeInputs,
  workflowTypeLabel,
  type Input,
  type OutputRef,
  type RunState,
  type WorkflowGraph,
  type WorkflowOutcome,
} from "@newfront/domain";
import {
  HEADER_HEIGHT,
  NODE_WIDTH,
  PORT_HEIGHT,
  layoutGraph,
  portOffset,
  type Point,
  type Route,
} from "./graph-layout";
import { StepKindIcon, stepSummary } from "./step-kind";

const MIN_ZOOM = 0.2,
  MAX_ZOOM = 1.5,
  DRAG_THRESHOLD = 4,
  GRID = 8;
export type GraphConnection =
  | { kind: "outcome"; edge: WorkflowGraph["edges"][number] }
  | { kind: "data"; to: string; input: Input; index: number };
export type ConnectionEdit = {
  connection: GraphConnection;
  replacement: GraphConnection | null;
};
type Pin = { nodeId: string } & (
  | { kind: "execution"; side: "in" }
  | { kind: "execution"; side: "out"; outcome: WorkflowOutcome }
  | { kind: "data"; side: "in"; index: number | null }
  | { kind: "data"; side: "out"; output: string }
);
type Connection = { id: string; route: Route; connection: GraphConnection };
type Drag = {
  pin: Pin;
  origin: Point;
  items: Connection[];
  at: Point;
  over: Pin | null;
  problem: string | null;
};
type ContextTarget =
  | { kind: "canvas"; at: Point }
  | { kind: "node"; id: string }
  | { kind: "connection"; id: string }
  | { kind: "pin"; pin: Pin };

/** Execution pins schedule steps; data pins only bind values. A pin owns all
 * of its connections, so a detach is one atomic edit even at shared ports. */
export function WorkflowGraphView({
  graph,
  selected,
  onSelect,
  states,
  problems,
  onConnect,
  onBind,
  onReconnect,
  onMove,
  onTidy,
  fullscreen = false,
  inspectorVisible = false,
  controls,
  onInspect,
  onRemoveNode,
  canRemoveNode,
  addStepActions,
}: {
  graph: WorkflowGraph;
  selected: string;
  onSelect: (id: string) => void;
  states?: ReadonlyMap<string, RunState>;
  problems?: ReadonlySet<string | null>;
  onConnect?: (from: string, outcome: WorkflowOutcome, to: string) => void;
  onBind?: (from: OutputRef, to: string, index: number | null) => void;
  onReconnect?: (edits: ConnectionEdit[]) => void;
  onMove?: (positions: Map<string, Point>) => void;
  onTidy?: () => void;
  fullscreen?: boolean;
  inspectorVisible?: boolean;
  controls?: ReactNode;
  onInspect?: (id: string) => void;
  onRemoveNode?: (id: string) => void;
  canRemoveNode?: (id: string) => boolean;
  addStepActions?: {
    label: string;
    icon: ReactNode;
    run: (at: Point) => void;
  }[];
}) {
  const [moving, setMoving] = useState<{ id: string; position: Point }>();
  const layout = useMemo(() => layoutGraph(graph, moving), [graph, moving]);
  const [zoom, setZoom] = useState(1),
    [hovered, setHovered] = useState<string | null>(null),
    [hoveredNode, setHoveredNode] = useState<string | null>(null),
    [selectedConnection, setSelectedConnection] = useState<string | null>(null),
    [drag, setDrag] = useState<Drag | null>(null),
    [panning, setPanning] = useState(false);
  // The step whose wires stand out: the hovered one, else the selected one.
  const focus = drag ? null : (hoveredNode ?? (selected || null));
  const [context, setContext] = useState<ContextTarget>({
    kind: "canvas",
    at: { x: 24, y: 24 },
  });
  const viewport = useRef<HTMLDivElement>(null),
    root = useRef<HTMLDivElement>(null),
    surface = useRef<HTMLDivElement>(null),
    gesture = useRef<(() => void) | null>(null),
    dragged = useRef(false);
  const fit = (minimum: number) => {
    const inspector = viewport.current
      ?.closest(".wf-stage")
      ?.querySelector(".wf-inspector");
    // Reserve the floating panel plus its outer inset and a gap before the graph.
    const inspectorSpace =
      (inspector?.getBoundingClientRect().width ?? 360) + 48;
    return Math.max(
      minimum,
      Math.min(
        1,
        ((viewport.current?.clientWidth ?? layout.contentWidth) -
          (fullscreen ? (inspectorVisible ? inspectorSpace : 48) : 0)) /
          layout.contentWidth,
        ((viewport.current?.clientHeight ?? layout.height) -
          (fullscreen ? 112 : 0)) /
          layout.contentHeight,
      ),
    );
  };
  useLayoutEffect(() => setZoom(fit(MIN_ZOOM)), []);
  useLayoutEffect(() => () => gesture.current?.(), []);
  const connections = useMemo<Connection[]>(
    () => [
      ...layout.edges.map((route) => ({
        id: route.id,
        route,
        connection: {
          kind: "outcome" as const,
          edge: graph.edges.find((e) => e.id === route.id)!,
        },
      })),
      ...layout.data.map((route) => ({
        id: `data:${route.id}`,
        route,
        connection: {
          kind: "data" as const,
          to: route.to,
          input: route.input,
          index: route.index,
        },
      })),
    ],
    [layout, graph],
  );
  /** Tracks one pointer gesture on the window until release or Escape. */
  function track(
    event: ReactPointerEvent,
    handlers: {
      move: (e: PointerEvent) => void;
      end: (e: PointerEvent | null, moved: boolean) => void;
    },
  ) {
    gesture.current?.();
    const origin = { x: event.clientX, y: event.clientY };
    let moved = false;
    const move = (e: PointerEvent) => {
      if (e.pointerId !== event.pointerId) return;
      moved ||=
        Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > DRAG_THRESHOLD;
      if (moved) handlers.move(e);
    };
    const finish = (e: PointerEvent | null) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", cancel);
      gesture.current = null;
      handlers.end(e, moved);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === event.pointerId) finish(e);
    };
    const cancel = () => finish(null);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", cancel);
    gesture.current = cancel;
  }
  const toSurface = (e: PointerEvent) => {
    const bounds = surface.current!.getBoundingClientRect();
    return {
      x: (e.clientX - bounds.left) / zoom,
      y: (e.clientY - bounds.top) / zoom,
    };
  };

  function pinForElement(element: Element | null): Pin | null {
    const el = element?.closest<HTMLElement>("[data-pin-kind]");
    if (!el) return null;
    const nodeId = el.dataset.nodeId!,
      side = el.dataset.pinSide as "in" | "out";
    if (el.dataset.pinKind === "execution")
      return side === "in"
        ? { nodeId, kind: "execution", side }
        : {
            nodeId,
            kind: "execution",
            side,
            outcome: el.dataset.outcome as WorkflowOutcome,
          };
    return side === "out"
      ? { nodeId, kind: "data", side, output: el.dataset.output! }
      : {
          nodeId,
          kind: "data",
          side,
          index:
            el.dataset.inputIndex === "new"
              ? null
              : Number(el.dataset.inputIndex),
        };
  }
  const atPin = (e: PointerEvent) =>
    pinForElement(document.elementFromPoint(e.clientX, e.clientY));
  function attached(pin: Pin) {
    return connections.filter(({ connection: c }) => {
      if (pin.kind === "execution")
        return (
          c.kind === "outcome" &&
          (pin.side === "in"
            ? c.edge.to === pin.nodeId
            : c.edge.from === pin.nodeId && c.edge.outcome === pin.outcome)
        );
      return (
        c.kind === "data" &&
        (pin.side === "in"
          ? c.to === pin.nodeId && c.index === pin.index
          : c.input.from?.nodeId === pin.nodeId &&
            c.input.from.output === pin.output)
      );
    });
  }
  function dataProblem(
    from: OutputRef,
    to: string,
    index: number | null,
  ): string | null {
    const node = graph.nodes.find((n) => n.id === to);
    if (!node) return "Choose another step’s data pin";
    if (index === null && !hasOpenInputs(node)) return "Choose a data input";
    return inputBindingProblem(graph, node, index, from);
  }
  function dropProblem(
    pin: Pin,
    items: Connection[],
    over: Pin | null,
  ): string | null {
    const expectedSide = items.length
      ? pin.side
      : pin.side === "out"
        ? "in"
        : "out";
    if (!over || pin.kind !== over.kind || over.side !== expectedSide)
      return `Choose ${expectedSide === "in" ? "an input" : "an output"} ${pin.kind} pin`;
    // Only input pins detach existing wires. Outputs always start a new wire.
    if (pin.kind === "execution" && over.kind === "execution") return null;
    if (pin.kind !== "data" || over.kind !== "data") return "Choose a data pin";
    if (items.length) {
      for (const { connection: c } of items) {
        if (c.kind !== "data") continue;
        const problem =
          c.input.from && over.side === "in"
            ? dataProblem(c.input.from, over.nodeId, over.index)
            : "Choose a data input";
        if (problem) return problem;
      }
      return null;
    }
    const source = pin.side === "out" ? pin : over,
      target = pin.side === "in" ? pin : over;
    return source.kind === "data" &&
      source.side === "out" &&
      target.kind === "data" &&
      target.side === "in"
      ? dataProblem(
          { nodeId: source.nodeId, output: source.output },
          target.nodeId,
          target.index,
        )
      : "Choose a data pin";
  }
  function startPin(event: ReactPointerEvent, pin: Pin, origin: Point) {
    if (!onReconnect || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedConnection(null);
    const items = pin.side === "out" ? [] : attached(pin);
    track(event, {
      move: (e) => {
        const over = atPin(e);
        setDrag({
          pin,
          origin,
          items,
          at: toSurface(e),
          over,
          problem: dropProblem(pin, items, over),
        });
      },
      end: (e, moved) => {
        setDrag(null);
        if (!e || !moved) {
          if (!moved) onSelect(pin.nodeId);
          return;
        }
        const over = atPin(e),
          problem = dropProblem(pin, items, over);
        if (items.length) {
          onReconnect(
            items.map(({ connection }) => {
              let replacement: GraphConnection | null = null;
              if (!problem && over) {
                if (connection.kind === "outcome" && over.kind === "execution")
                  replacement = {
                    kind: "outcome",
                    edge: {
                      ...connection.edge,
                      to: over.nodeId,
                    },
                  };
                else if (connection.kind === "data" && over.kind === "data")
                  replacement =
                    over.side === "in"
                      ? {
                          ...connection,
                          to: over.nodeId,
                          index: over.index ?? -1,
                        }
                      : null;
              }
              return { connection, replacement };
            }),
          );
        } else if (!problem && over) {
          const source = pin.side === "out" ? pin : over,
            target = pin.side === "in" ? pin : over;
          if (
            source.kind === "execution" &&
            source.side === "out" &&
            target.kind === "execution"
          )
            onConnect?.(source.nodeId, source.outcome, target.nodeId);
          if (
            source.kind === "data" &&
            source.side === "out" &&
            target.kind === "data" &&
            target.side === "in"
          )
            onBind?.(
              { nodeId: source.nodeId, output: source.output },
              target.nodeId,
              target.index,
            );
        }
      },
    });
  }
  function startMoving(event: ReactPointerEvent, id: string) {
    if (!onMove || event.button !== 0) return;
    setSelectedConnection(null);
    const box = layout.nodes.get(id)!;
    const group = layout.blocks.find((block) => block.id === id);
    const minimum = group
      ? { x: box.x - group.x + 24, y: box.y - group.y + 24 }
      : { x: 0, y: 0 };
    const origin = { x: event.clientX, y: event.clientY };
    dragged.current = false;
    let position = { x: box.x, y: box.y };
    track(event, {
      move: (e) => {
        dragged.current = true;
        const snap = (v: number, min: number) =>
          Math.max(min, Math.round(v / GRID) * GRID);
        position = {
          x: snap(box.x + (e.clientX - origin.x) / zoom, minimum.x),
          y: snap(box.y + (e.clientY - origin.y) / zoom, minimum.y),
        };
        setMoving({ id, position });
      },
      end: (e, moved) => {
        setMoving(undefined);
        if (!moved || !e) return;
        onSelect(id);
        // Saving every step's position keeps the rest of the arrangement in
        // place when the graph was still laid out automatically.
        const positions = new Map(
          [...layout.nodes].map(([key, v]) => [key, { x: v.x, y: v.y }]),
        );
        const block = layout.blocks.find((b) => b.id === id);
        for (const memberId of block?.nodeIds ?? [id]) {
          const member = layout.nodes.get(memberId)!;
          positions.set(memberId, {
            x: member.x + position.x - box.x,
            y: member.y + position.y - box.y,
          });
        }
        onMove(positions);
      },
    });
  }

  function startPanning(event: ReactPointerEvent<HTMLDivElement>) {
    const scroller = event.currentTarget;
    if (
      event.button !== 0 ||
      (event.target as Element).closest(".wf-node, .wf-edge, .wf-data-edge")
    )
      return;
    const origin = {
      x: event.clientX + scroller.scrollLeft,
      y: event.clientY + scroller.scrollTop,
    };
    setPanning(true);
    track(event, {
      move: (e) => {
        scroller.scrollLeft = origin.x - e.clientX;
        scroller.scrollTop = origin.y - e.clientY;
      },
      end: (e, moved) => {
        setPanning(false);
        if (e && !moved) {
          setSelectedConnection(null);
          onSelect("");
          root.current?.focus({ preventScroll: true });
        }
      },
    });
  }

  function pinButton(
    pin: Pin,
    point: Point,
    connected: boolean,
    label: string,
  ) {
    const editable = !!onReconnect;
    return (
      <button
        type="button"
        className="wf-pin"
        data-pin-kind={pin.kind}
        data-pin-side={pin.side}
        data-node-id={pin.nodeId}
        data-outcome={
          pin.kind === "execution" && pin.side === "out"
            ? pin.outcome
            : undefined
        }
        data-output={
          pin.kind === "data" && pin.side === "out" ? pin.output : undefined
        }
        data-input-index={
          pin.kind === "data" && pin.side === "in"
            ? (pin.index ?? "new")
            : undefined
        }
        data-connected={connected ? "" : undefined}
        disabled={!editable}
        aria-label={label}
        title={
          pin.side === "out"
            ? `${label}. Drag to create a connection`
            : connected
              ? `${label}. Drag to move all incoming connections`
              : label
        }
        onPointerDown={(e) => startPin(e, pin, point)}
        onKeyDown={(e) => {
          if (editable && (e.key === "Delete" || e.key === "Backspace")) {
            e.preventDefault();
            onReconnect(
              attached(pin).map(({ connection }) => ({
                connection,
                replacement: null,
              })),
            );
          }
        }}
      >
        <span />
      </button>
    );
  }
  const detached = new Set(drag?.items.map((c) => c.id));
  function selectConnection(id: string) {
    setSelectedConnection(id);
    onSelect("");
    root.current?.focus({ preventScroll: true });
  }
  const connectionLabel = (id: string) => {
    const c = connections.find((v) => v.id === id)?.connection;
    if (!c) return "Connection";
    const from = c.kind === "outcome" ? c.edge.from : c.input.from?.nodeId;
    const to = c.kind === "outcome" ? c.edge.to : c.to;
    const name = (nodeId: string | undefined) =>
      graph.nodes.find((n) => n.id === nodeId)?.name ?? "Step";
    return `${name(from)} to ${name(to)} ${c.kind === "outcome" ? c.edge.outcome.replaceAll("_", " ") + " execution" : c.input.name + " data"} connection`;
  };
  function fitView() {
    setZoom(fit(MIN_ZOOM));
    if (viewport.current) {
      viewport.current.scrollLeft = 0;
      viewport.current.scrollTop = 0;
    }
  }
  function contextAt(element: Element, clientX: number, clientY: number) {
    gesture.current?.();
    const pin = pinForElement(element);
    if (pin) {
      onSelect(pin.nodeId);
      setSelectedConnection(null);
      setContext({ kind: "pin", pin });
      return;
    }
    const connection = element.closest<HTMLElement>("[data-connection-id]")
      ?.dataset.connectionId;
    if (connection) {
      selectConnection(connection);
      setContext({ kind: "connection", id: connection });
      return;
    }
    const id = element.closest<HTMLElement>(".wf-node")?.dataset.nodeId;
    setSelectedConnection(null);
    if (id) {
      onSelect(id);
      setContext({ kind: "node", id });
      return;
    }
    onSelect("");
    const bounds = surface.current!.getBoundingClientRect();
    setContext({
      kind: "canvas",
      at: {
        x: Math.max(
          24,
          Math.round((clientX - bounds.left) / zoom / GRID) * GRID,
        ),
        y: Math.max(
          24,
          Math.round((clientY - bounds.top) / zoom / GRID) * GRID,
        ),
      },
    });
  }
  const contextConnections =
    context.kind === "pin"
      ? attached(context.pin)
      : context.kind === "connection"
        ? connections.filter((c) => c.id === context.id)
        : context.kind === "node"
          ? connections.filter(({ connection: c }) =>
              c.kind === "outcome"
                ? c.edge.from === context.id || c.edge.to === context.id
                : c.to === context.id || c.input.from?.nodeId === context.id,
            )
          : [];
  const contextWire =
    context.kind === "connection" ? contextConnections[0]?.connection : null;
  const inspect = (id: string) => {
    setSelectedConnection(null);
    (onInspect ?? onSelect)(id);
  };
  const disconnect = () => {
    onReconnect?.(
      contextConnections.map(({ connection }) => ({
        connection,
        replacement: null,
      })),
    );
    setSelectedConnection(null);
  };
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger
        ref={root}
        className="wf-graph"
        data-fullscreen={fullscreen ? "" : undefined}
        tabIndex={0}
        role="region"
        aria-label="Workflow graph"
        onContextMenu={(e) =>
          contextAt(e.target as Element, e.clientX, e.clientY)
        }
        onKeyDown={(e) => {
          if (
            e.defaultPrevented ||
            (e.target as Element).closest(
              'input, textarea, select, [contenteditable="true"]',
            )
          )
            return;
          if (e.key === "Escape") {
            setSelectedConnection(null);
            onSelect("");
            return;
          }
          if (
            (e.key === "Delete" || e.key === "Backspace") &&
            selectedConnection &&
            onReconnect
          ) {
            const found = connections.find((c) => c.id === selectedConnection);
            if (found) {
              e.preventDefault();
              e.stopPropagation();
              onReconnect([
                { connection: found.connection, replacement: null },
              ]);
              setSelectedConnection(null);
            }
          }
        }}
      >
        <div className="wf-graph-controls">
          {onTidy && layout.placed && (
            <Button variant="ghost" size="xs" onClick={onTidy}>
              Tidy up
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Zoom out"
            onClick={() => setZoom((v) => Math.max(MIN_ZOOM, v / 1.2))}
          >
            <MinusIcon size={14} />
          </Button>
          <Button
            variant="ghost"
            size="xs"
            className="wf-graph-zoom"
            aria-label="Reset zoom to 100%"
            onClick={() => setZoom(1)}
          >
            {Math.round(zoom * 100)}%
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Zoom in"
            onClick={() => setZoom((v) => Math.min(MAX_ZOOM, v * 1.2))}
          >
            <PlusIcon size={14} />
          </Button>
          <Button variant="ghost" size="xs" onClick={fitView}>
            Fit
          </Button>
          {controls}
        </div>

        {drag && (
          <div className="wf-wire-feedback" role="status">
            {drag.problem ?? "Release to connect"}
          </div>
        )}
        <div
          ref={viewport}
          className="wf-graph-scroll"
          data-panning={panning ? "" : undefined}
          onPointerDown={startPanning}
        >
          <div
            style={{ width: layout.width * zoom, height: layout.height * zoom }}
          >
            <div
              ref={surface}
              className="wf-graph-surface"
              data-moving={moving ? "" : undefined}
              style={{
                width: layout.width,
                height: layout.height,
                transform: `scale(${zoom})`,
                transformOrigin: "top left",
              }}
            >
              {[...layout.blocks]
                .sort((a, b) => b.nodeIds.length - a.nodeIds.length)
                .map((block) => (
                  <div
                    key={block.id}
                    className="wf-block"
                    data-selected={
                      selected === block.id || selected === block.endId
                        ? ""
                        : undefined
                    }
                    style={{
                      left: block.x,
                      top: block.y,
                      width: block.width,
                      height: block.height,
                    }}
                  >
                    <Button
                      variant="plain"
                      className="wf-block-heading"
                      data-node-id={block.id}
                      aria-label={`Select ${block.name} block`}
                      aria-pressed={selected === block.id}
                      onPointerDown={(e) => startMoving(e, block.id)}
                      onClick={() => {
                        if (!dragged.current) onSelect(block.id);
                        dragged.current = false;
                      }}
                    >
                      <StepKindIcon kind={block.kind} />
                      <strong>{block.name}</strong>
                      <span>
                        {block.kind === "loop"
                          ? "Repeat"
                          : block.kind === "for_each"
                            ? "For each"
                            : "Parallel"}
                      </span>
                    </Button>
                  </div>
                ))}
              <svg
                width={layout.width}
                height={layout.height}
                aria-label="Connections"
                data-focus={
                  focus || hovered || selectedConnection ? "" : undefined
                }
              >
                {layout.data
                  .filter((r) => !detached.has(`data:${r.id}`))
                  .map((r) => (
                    <g
                      key={r.id}
                      className="wf-data-edge"
                      data-connection-id={`data:${r.id}`}
                      role="button"
                      tabIndex={0}
                      aria-label={connectionLabel(`data:${r.id}`)}
                      aria-pressed={selectedConnection === `data:${r.id}`}
                      data-selected={
                        selectedConnection === `data:${r.id}` ? "" : undefined
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        selectConnection(`data:${r.id}`);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          selectConnection(`data:${r.id}`);
                        }
                      }}
                      data-active={
                        hovered === `data:${r.id}` ||
                        r.from === focus ||
                        r.to === focus
                          ? ""
                          : undefined
                      }
                      onPointerEnter={() => setHovered(`data:${r.id}`)}
                      onPointerLeave={() => setHovered(null)}
                    >
                      <path
                        className="wf-edge-line"
                        data-route-id={`data:${r.id}`}
                        d={r.d}
                      />
                      <path className="wf-edge-hit" d={r.d} />
                    </g>
                  ))}
                {layout.edges
                  .filter((r) => !detached.has(r.id))
                  .map((r) => (
                    <g
                      key={r.id}
                      className="wf-edge"
                      data-connection-id={r.id}
                      role="button"
                      tabIndex={0}
                      aria-label={connectionLabel(r.id)}
                      aria-pressed={selectedConnection === r.id}
                      data-selected={
                        selectedConnection === r.id ? "" : undefined
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        selectConnection(r.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          selectConnection(r.id);
                        }
                      }}
                      data-active={
                        r.id === hovered || r.from === focus || r.to === focus
                          ? ""
                          : undefined
                      }
                      onPointerEnter={() => setHovered(r.id)}
                      onPointerLeave={() => setHovered(null)}
                    >
                      <path
                        className="wf-edge-line"
                        data-route-id={r.id}
                        d={r.d}
                      />
                      <path
                        className="wf-edge-arrow"
                        d={`M ${r.end.x} ${r.end.y} l -7 -4 v 8 z`}
                      />
                      <path className="wf-edge-hit" d={r.d} />
                    </g>
                  ))}
              </svg>
              {graph.nodes.map((n) => {
                const box = layout.nodes.get(n.id)!,
                  state = states?.get(n.id);
                const incoming = connections.some(
                  ({ connection: c }) =>
                    c.kind === "outcome" && c.edge.to === n.id,
                );
                return (
                  <div
                    key={n.id}
                    className="wf-node"
                    data-node-id={n.id}
                    data-kind={n.kind}
                    data-state={state}
                    data-selected={selected === n.id ? "" : undefined}
                    data-drop={
                      drag?.over?.nodeId === n.id && !drag.problem
                        ? ""
                        : undefined
                    }
                    data-moving={moving?.id === n.id ? "" : undefined}
                    onPointerEnter={() => setHoveredNode(n.id)}
                    onPointerLeave={() => setHoveredNode(null)}
                    style={{
                      left: box.x,
                      top: box.y,
                      width: NODE_WIDTH,
                      height: box.height,
                    }}
                  >
                    <Button
                      variant="plain"
                      className="wf-node-head"
                      data-movable={onMove ? "" : undefined}
                      style={{ height: HEADER_HEIGHT }}
                      aria-pressed={selected === n.id}
                      onPointerDown={(e) => startMoving(e, n.id)}
                      onClick={() => {
                        setSelectedConnection(null);
                        if (!dragged.current) onSelect(n.id);
                        dragged.current = false;
                      }}
                    >
                      <StepKindIcon kind={n.kind} />
                      <span className="wf-step-text">
                        <strong>{n.name}</strong>
                        <small>{stepSummary(n)}</small>
                      </span>
                      {problems?.has(n.id) && (
                        <span
                          className="wf-step-warning"
                          role="img"
                          aria-label="Has problems"
                        >
                          <WarningIcon size={14} />
                        </span>
                      )}
                      {state && <RunStateIcon state={state} />}
                    </Button>
                    {n.kind !== "start" && (
                      <div
                        className="wf-execution-input"
                        style={{ top: HEADER_HEIGHT, height: PORT_HEIGHT }}
                      >
                        {pinButton(
                          { nodeId: n.id, kind: "execution", side: "in" },
                          { x: box.x, y: box.y + portOffset(0) },
                          incoming,
                          `${n.name} execution input`,
                        )}
                        <span>In</span>
                      </div>
                    )}
                    {box.rows.map((row, index) => {
                      const y = box.y + portOffset(index),
                        data =
                          row.kind === "input" ||
                          row.kind === "output" ||
                          row.kind === "add-input";
                      const divider =
                        data &&
                        (box.rows[index - 1]?.kind === "outcome" ||
                          box.rows[index - 1]?.kind === "execution-input");
                      if (row.kind === "execution-input")
                        return (
                          <div
                            key="execution"
                            style={{ height: PORT_HEIGHT }}
                          />
                        );
                      if (row.kind === "outcome")
                        return (
                          <div
                            key={`outcome:${row.outcome}`}
                            className="wf-port"
                            data-section="execution"
                            style={{ height: PORT_HEIGHT }}
                          >
                            <span>
                              {row.outcome === "item"
                                ? "Body"
                                : row.outcome === "done"
                                  ? "Done"
                                  : row.outcome.replaceAll("_", " ")}
                            </span>
                            {pinButton(
                              {
                                nodeId: n.id,
                                kind: "execution",
                                side: "out",
                                outcome: row.outcome,
                              },
                              { x: box.x + NODE_WIDTH, y },
                              row.connected,
                              `${n.name} ${row.outcome.replaceAll("_", " ")} execution output`,
                            )}
                          </div>
                        );
                      if (row.kind === "output")
                        return (
                          <div
                            key={`output:${row.name}`}
                            className="wf-port"
                            data-section="data"
                            data-divider={divider ? "" : undefined}
                            style={{ height: PORT_HEIGHT }}
                          >
                            <span>{row.name}</span>
                            <small>{row.type}</small>
                            {pinButton(
                              {
                                nodeId: n.id,
                                kind: "data",
                                side: "out",
                                output: row.name,
                              },
                              { x: box.x + NODE_WIDTH, y },
                              row.connected,
                              `${n.name} ${row.name} data output`,
                            )}
                          </div>
                        );
                      const inputIndex =
                        row.kind === "input" ? row.index : null;
                      const input =
                        inputIndex === null
                          ? undefined
                          : nodeInputs(n)[inputIndex];
                      const type = input?.from
                        ? findOutput(graph, input.from)?.type
                        : undefined;
                      const label =
                        row.kind === "input"
                          ? row.name || "Input"
                          : n.kind === "loop_end"
                            ? "Add field"
                            : "Add input";
                      return (
                        <div
                          key={`input:${inputIndex}`}
                          className="wf-port"
                          data-section="data"
                          data-side="in"
                          data-divider={divider ? "" : undefined}
                          style={{ height: PORT_HEIGHT }}
                        >
                          {pinButton(
                            {
                              nodeId: n.id,
                              kind: "data",
                              side: "in",
                              index: inputIndex,
                            },
                            { x: box.x, y },
                            row.kind === "input" && row.connected,
                            `${n.name} ${label} data input`,
                          )}
                          <span>{label}</span>
                          {type && <small>{workflowTypeLabel(type)}</small>}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
              {drag && (
                <svg
                  width={layout.width}
                  height={layout.height}
                  aria-hidden="true"
                >
                  {drag.items.length ? (
                    drag.items.map(({ id, route }) => (
                      <path
                        key={id}
                        className="wf-edge-draft"
                        data-kind={drag.pin.kind}
                        d={
                          drag.pin.side === "out"
                            ? draftPath(drag.at, route.end)
                            : draftPath(route.start, drag.at)
                        }
                      />
                    ))
                  ) : (
                    <path
                      className="wf-edge-draft"
                      data-kind={drag.pin.kind}
                      d={
                        drag.pin.side === "out"
                          ? draftPath(drag.origin, drag.at)
                          : draftPath(drag.at, drag.origin)
                      }
                    />
                  )}
                </svg>
              )}
            </div>
          </div>
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner>
          <ContextMenu.Popup aria-label="Graph actions">
            {context.kind === "canvas" && (
              <>
                {!!addStepActions?.length && (
                  <ContextMenu.SubmenuRoot>
                    <ContextMenu.SubmenuTrigger className="menu-item">
                      <PlusIcon size={14} />
                      Add step
                      <ChevronRightIcon size={14} className="ml-auto" />
                    </ContextMenu.SubmenuTrigger>
                    <ContextMenu.Portal>
                      <ContextMenu.Positioner side="right" align="start">
                        <ContextMenu.Popup>
                          {addStepActions.map((action) => (
                            <ContextMenu.Item
                              key={action.label}
                              onClick={() => action.run(context.at)}
                            >
                              {action.icon}
                              {action.label}
                            </ContextMenu.Item>
                          ))}
                        </ContextMenu.Popup>
                      </ContextMenu.Positioner>
                    </ContextMenu.Portal>
                  </ContextMenu.SubmenuRoot>
                )}
                <ContextMenu.Item onClick={() => inspect("")}>
                  Workflow settings
                </ContextMenu.Item>
                <ContextMenu.Separator className="ui-separator" />
                <ContextMenu.Item onClick={fitView}>
                  Fit to view
                </ContextMenu.Item>
                <ContextMenu.Item onClick={() => setZoom(1)}>
                  Reset zoom to 100%
                </ContextMenu.Item>
                {onTidy && (
                  <ContextMenu.Item onClick={onTidy}>Tidy up</ContextMenu.Item>
                )}
              </>
            )}
            {context.kind === "node" && (
              <>
                <ContextMenu.Item onClick={() => inspect(context.id)}>
                  Edit step
                </ContextMenu.Item>
                {onReconnect && (
                  <ContextMenu.Item
                    disabled={!contextConnections.length}
                    onClick={disconnect}
                  >
                    Disconnect all
                  </ContextMenu.Item>
                )}
                {onRemoveNode && (
                  <>
                    <ContextMenu.Separator className="ui-separator" />
                    <ContextMenu.Item
                      disabled={!canRemoveNode?.(context.id)}
                      onClick={() => onRemoveNode(context.id)}
                    >
                      <TrashIcon size={14} />
                      Delete step
                    </ContextMenu.Item>
                  </>
                )}
              </>
            )}
            {context.kind === "pin" && (
              <>
                <ContextMenu.Item onClick={() => inspect(context.pin.nodeId)}>
                  Inspect step
                </ContextMenu.Item>
                {onReconnect && (
                  <ContextMenu.Item
                    disabled={!contextConnections.length}
                    onClick={disconnect}
                  >
                    {contextConnections.length > 1
                      ? "Disconnect all connections"
                      : "Disconnect"}
                  </ContextMenu.Item>
                )}
              </>
            )}
            {context.kind === "connection" && contextWire && (
              <>
                <ContextMenu.Item
                  onClick={() =>
                    inspect(
                      contextWire.kind === "outcome"
                        ? contextWire.edge.from
                        : contextWire.input.from!.nodeId,
                    )
                  }
                >
                  Inspect source
                </ContextMenu.Item>
                <ContextMenu.Item
                  onClick={() =>
                    inspect(
                      contextWire.kind === "outcome"
                        ? contextWire.edge.to
                        : contextWire.to,
                    )
                  }
                >
                  Inspect target
                </ContextMenu.Item>
                {onReconnect && (
                  <>
                    <ContextMenu.Separator className="ui-separator" />
                    <ContextMenu.Item onClick={disconnect}>
                      <TrashIcon size={14} />
                      Delete connection
                    </ContextMenu.Item>
                  </>
                )}
              </>
            )}
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}
function draftPath(from: Point, to: Point) {
  const reach = Math.max(40, Math.abs(to.x - from.x) / 2);
  return `M ${from.x} ${from.y} C ${from.x + reach} ${from.y}, ${to.x - reach} ${to.y}, ${to.x} ${to.y}`;
}
