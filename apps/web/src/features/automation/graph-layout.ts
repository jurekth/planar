import {
  nodeDataOutputs,
  nodeInputs,
  nodeOutcomes,
  workflowTypeLabel,
  type Input,
  type WorkflowGraph,
  type WorkflowOutcome,
} from "@newfront/domain";

/* Automatic placement and manual positions share one port model and one
 * Bézier router. Moving a node changes its coordinates, never its wire style.
 * Virtual lanes help order nodes in the layered arrangement; they are not a
 * second routing mode. Execution rows precede the separate data pin section. */

export const NODE_WIDTH = 224;
export const HEADER_HEIGHT = 52;
export const PORT_HEIGHT = 26;
const PORTS_PADDING = 6;
const NODE_GAP = 32;
const LANE_GAP = 20;
const COLUMN_GAP = 80;
const MARGIN = 24;
const PRIMARY_WEIGHT = 3;
const LANE_WEIGHT = 6;
const PLACEMENT_PASSES = 6;
const STEP_PRIORITY = 1000;

const FREE_SLACK = 320;

export type Point = { x: number; y: number };
export type NodeRow =
  | { kind: "execution-input" }
  | { kind: "add-input" }
  | { kind: "input"; name: string; index: number; connected: boolean }
  | { kind: "outcome"; outcome: WorkflowOutcome; connected: boolean }
  | { kind: "output"; name: string; type: string; connected: boolean };
export type NodeBox = { x: number; y: number; height: number; rows: NodeRow[] };
export type Route = { id: string; d: string; start: Point; end: Point };
export type GraphLayout = {
  width: number;
  height: number;
  /** Width of the steps themselves, excluding room left for dragging. */
  contentWidth: number;
  /** True when at least one step has a saved position. */
  placed: boolean;
  nodes: Map<string, NodeBox>;
  edges: (Route & { from: string; outcome: WorkflowOutcome })[];
  /** One route per input reading another step's output. */
  data: (Route & { from: string; to: string; input: Input; index: number })[];
};

/** Vertical offset of a row's connection point from the top of its node. */
export const portOffset = (index: number) =>
  HEADER_HEIGHT + index * PORT_HEIGHT + PORT_HEIGHT / 2;

function nodeRows(graph: WorkflowGraph, id: string): NodeRow[] {
  const n = graph.nodes.find((v) => v.id === id)!;
  const edges = graph.edges.filter((e) => e.from === id);
  const outcomes = [
    ...new Set([...nodeOutcomes(n), ...edges.map((e) => e.outcome)]),
  ];
  const known = new Set(graph.nodes.map((v) => v.id));
  return [
    ...(outcomes.length
      ? outcomes.map((outcome) => ({
          kind: "outcome" as const,
          outcome,
          connected: edges.some((e) => e.outcome === outcome),
        }))
      : n.kind !== "start"
        ? [{ kind: "execution-input" as const }]
        : []),
    ...nodeInputs(n).map((input, index) => ({
      kind: "input" as const,
      name: input.name,
      index,
      connected: !!input.from && known.has(input.from.nodeId),
    })),
    ...(n.kind === "agent" ? [{ kind: "add-input" as const }] : []),
    ...nodeDataOutputs(n).map((output) => ({
      kind: "output" as const,
      name: output.name,
      type: workflowTypeLabel(output.type),
      connected: graph.nodes.some((v) =>
        nodeInputs(v).some(
          (i) => i.from?.nodeId === id && i.from.output === output.name,
        ),
      ),
    })),
  ];
}
const boxHeight = (rows: number) =>
  HEADER_HEIGHT + (rows ? rows * PORT_HEIGHT + PORTS_PADDING : 0);

/**
 * Geometry for a graph. `moving` overrides one step's position while it is
 * being dragged so the view can follow the pointer without saving.
 */
export function layoutGraph(
  graph: WorkflowGraph,
  moving?: { id: string; position: Point },
): GraphLayout {
  const auto = layeredLayout(graph);
  const placed =
    !!moving ||
    graph.nodes.some((n) => n.position !== null && auto.nodes.has(n.id));
  const nodes = new Map(
    [...auto.nodes].map(([id, box]) => {
      const saved =
        moving && moving.id === id
          ? moving.position
          : graph.nodes.find((n) => n.id === id)?.position;
      return [id, placed && saved ? { ...box, ...saved } : box];
    }),
  );
  const rowPoint = (
    id: string,
    match: (row: NodeRow) => boolean,
    side: "in" | "out",
  ) => {
    const box = nodes.get(id)!;
    const index = box.rows.findIndex(match);
    return {
      x: box.x + (side === "out" ? NODE_WIDTH : 0),
      y: box.y + (index < 0 ? portOffset(0) : portOffset(index)),
    };
  };
  const known = new Set(nodes.keys());
  const data = graph.nodes.flatMap((n) =>
    nodeInputs(n).flatMap((input, index) => {
      if (!input.from || !known.has(input.from.nodeId)) return [];
      const from = input.from;
      const start = rowPoint(
        from.nodeId,
        (r) => r.kind === "output" && r.name === from.output,
        "out",
      );
      const end = {
        x: nodes.get(n.id)!.x,
        y: rowPoint(n.id, (r) => r.kind === "input" && r.index === index, "in")
          .y,
      };
      return [
        {
          id: `${n.id}:${index}`,
          from: input.from.nodeId,
          to: n.id,
          input,
          index,
          start,
          d: curve(start, end),
          end,
        },
      ];
    }),
  );
  const edges = graph.edges
    .filter((e) => known.has(e.from) && known.has(e.to))
    .map((e) => {
      const start = rowPoint(
        e.from,
        (r) => r.kind === "outcome" && r.outcome === e.outcome,
        "out",
      );
      const end = rowPoint(e.to, () => false, "in");
      return {
        id: e.id,
        from: e.from,
        outcome: e.outcome,
        start,
        d: curve(start, end),
        end,
      };
    });
  // Free placement leaves room past the furthest step so it can be dragged outwards.
  const boxes = [...nodes.values()];
  return {
    placed,
    nodes,
    edges,
    data,
    contentWidth: Math.max(...boxes.map((b) => b.x + NODE_WIDTH)) + MARGIN,
    width: Math.max(...boxes.map((b) => b.x + NODE_WIDTH)) + FREE_SLACK,
    height: Math.max(...boxes.map((b) => b.y + b.height)) + FREE_SLACK,
  };
}

/** Horizontal-tangent curve between two ports; loops back around when the target sits left of the source. */
function curve(from: Point, to: Point) {
  const reach = Math.max(48, Math.abs(to.x - from.x) / 2);
  return `M ${from.x} ${from.y} C ${from.x + reach} ${from.y}, ${to.x - reach} ${to.y}, ${to.x} ${to.y}`;
}

// A step, or a lane a long route occupies in a column it passes through.
type Item = {
  id: string;
  rank: number;
  real: boolean;
  /** For a lane: the step its routes end at. */
  bus: string | null;
  height: number;
  inputOffset: number;
  y: number;
};
// One hop between adjacent columns; several edges may share a link.
// `weight` is how strongly the layout keeps the hop straight.
type Link = {
  from: string;
  offset: number;
  order: number;
  to: string;
  weight: number;
};
type Layered = { nodes: Map<string, NodeBox> };
const layered = new WeakMap<WorkflowGraph, Layered>();
function layeredLayout(graph: WorkflowGraph): Layered {
  const cached = layered.get(graph);
  if (cached) return cached;
  const result = computeLayered(graph);
  layered.set(graph, result);
  return result;
}

function computeLayered(graph: WorkflowGraph): Layered {
  const nodes = [...new Map(graph.nodes.map((n) => [n.id, n])).values()];
  const known = new Set(nodes.map((n) => n.id));
  const edges = graph.edges.filter((e) => known.has(e.from) && known.has(e.to));

  // Ports: declared outcomes first; an edge with an undeclared outcome still
  // gets a port so no persisted route is ever hidden.
  const ports = new Map<string, WorkflowOutcome[]>();
  for (const n of nodes)
    ports.set(n.id, [
      ...new Set([
        ...nodeOutcomes(n),
        ...edges.filter((e) => e.from === n.id).map((e) => e.outcome),
      ]),
    ]);
  const rows = new Map(nodes.map((n) => [n.id, nodeRows(graph, n.id)]));
  const portIndex = (e: (typeof edges)[number]) =>
    ports.get(e.from)!.indexOf(e.outcome);
  // Execution rows precede the separate data section.
  const outcomeRow = (e: (typeof edges)[number]) =>
    rows
      .get(e.from)!
      .findIndex((r) => r.kind === "outcome" && r.outcome === e.outcome);
  const outgoing = new Map(
    nodes.map((n) => [
      n.id,
      edges
        .filter((e) => e.from === n.id)
        .sort((a, b) => portIndex(a) - portIndex(b)),
    ]),
  );

  // Edges that close a cycle (found depth-first from the entry) return below
  // the graph; the rest form a DAG that is ranked by longest path.
  const returning = new Set<string>();
  const visiting = new Map<string, boolean>();
  const roots = [
    ...nodes.filter((n) => n.kind === "start").map((n) => n.id),
    ...nodes.map((n) => n.id),
  ];
  function classify(id: string) {
    visiting.set(id, true);
    for (const e of outgoing.get(id)!) {
      const state = visiting.get(e.to);
      if (state === true) returning.add(e.id);
      else if (state === undefined) classify(e.to);
    }
    visiting.set(id, false);
  }
  for (const id of roots) if (!visiting.has(id)) classify(id);
  const forward = edges.filter((e) => !returning.has(e.id));
  const ranks = new Map<string, number>();
  function rankOf(id: string): number {
    const cached = ranks.get(id);
    if (cached !== undefined) return cached;
    const rank = Math.max(
      0,
      ...forward.filter((e) => e.to === id).map((e) => rankOf(e.from) + 1),
    );
    ranks.set(id, rank);
    return rank;
  }
  const lastRank = Math.max(0, ...nodes.map((n) => rankOf(n.id)));

  const items = new Map<string, Item>();
  for (const n of nodes) {
    items.set(n.id, {
      id: n.id,
      rank: rankOf(n.id),
      real: true,
      bus: null,
      height: boxHeight(rows.get(n.id)!.length),
      inputOffset: portOffset(0),
      y: 0,
    });
  }
  // Lanes are keyed by target, so every route skipping a column towards the
  // same step shares that column's lane.
  const links = new Map<string, Link>();
  for (const e of forward) {
    const path: string[] = [];
    for (let rank = rankOf(e.from) + 1; rank < rankOf(e.to); rank++) {
      const id = `${e.to}@${rank}`;
      if (!items.has(id))
        items.set(id, {
          id,
          rank,
          real: false,
          bus: e.to,
          height: 0,
          inputOffset: 0,
          y: 0,
        });
      path.push(id);
    }
    path.push(e.to);
    const count = ports.get(e.from)!.length;
    let from = e.from,
      offset = portOffset(outcomeRow(e)),
      order = (portIndex(e) + 1) / (count + 1),
      // Straight lines go to a step's first outcome and to lanes, so the main
      // path and long buses stay level.
      weight = portIndex(e) === 0 ? PRIMARY_WEIGHT : 1;
    for (const to of path) {
      links.set(`${from}:${offset}:${to}`, { from, offset, order, to, weight });
      from = to;
      offset = 0;
      order = 0.5;
      weight = LANE_WEIGHT;
    }
  }
  const linksFrom = new Map<string, Link[]>(),
    linksTo = new Map<string, Link[]>();
  for (const link of links.values()) {
    linksFrom.set(link.from, [...(linksFrom.get(link.from) ?? []), link]);
    linksTo.set(link.to, [...(linksTo.get(link.to) ?? []), link]);
  }

  // Order within columns: depth-first from the entry keeps each step's first
  // outcome on top, then barycenter sweeps keep whichever order crosses least.
  let layers: string[][] = Array.from({ length: lastRank + 1 }, () => []);
  const placed = new Set<string>();
  function place(id: string) {
    if (placed.has(id)) return;
    placed.add(id);
    layers[items.get(id)!.rank]!.push(id);
    for (const link of [...(linksFrom.get(id) ?? [])].sort(
      (a, b) => a.offset - b.offset,
    ))
      place(link.to);
  }
  roots.forEach(place);
  const index = new Map<string, number>();
  const reindex = () =>
    layers.forEach((layer) => layer.forEach((id, i) => index.set(id, i)));
  function crossings() {
    let total = 0;
    for (const layer of layers) {
      const spans = layer.flatMap((id) =>
        (linksFrom.get(id) ?? []).map(
          (link) => [index.get(id)! + link.order, index.get(link.to)!] as const,
        ),
      );
      for (let i = 0; i < spans.length; i++)
        for (let j = i + 1; j < spans.length; j++)
          if ((spans[i]![0] - spans[j]![0]) * (spans[i]![1] - spans[j]![1]) < 0)
            total++;
    }
    return total;
  }
  const mean = (values: number[]) =>
    values.reduce((sum, v) => sum + v, 0) / values.length;
  function sortLayer(rank: number, value: (id: string) => number | null) {
    layers[rank] = layers[rank]!.map((id, i) => ({ id, value: value(id) ?? i }))
      .sort((a, b) => a.value - b.value)
      .map((v) => v.id);
    layers[rank]!.forEach((id, i) => index.set(id, i));
  }
  reindex();
  let best = { layers: layers.map((l) => [...l]), crossings: crossings() };
  for (let sweep = 0; sweep < 6 && best.crossings > 0; sweep++) {
    for (let rank = 1; rank <= lastRank; rank++)
      sortLayer(rank, (id) => {
        const incoming = linksTo.get(id);
        return incoming
          ? mean(incoming.map((l) => index.get(l.from)! + l.order))
          : null;
      });
    for (let rank = lastRank - 1; rank >= 0; rank--)
      sortLayer(rank, (id) => {
        const out = linksFrom.get(id);
        return out ? mean(out.map((l) => index.get(l.to)!)) : null;
      });
    const count = crossings();
    if (count < best.crossings)
      best = { layers: layers.map((l) => [...l]), crossings: count };
  }
  layers = best.layers;

  // Vertical placement: pull each item towards the connections it joins so
  // routes run straight, keeping column order and minimum spacing. `settle`
  // is the least-squares solution under those constraints (isotonic regression).
  const columns = layers.map((layer) => layer.map((id) => items.get(id)!));
  function settle(column: Item[], desired: number[]) {
    let offset = 0;
    const offsets = column.map((item, i) => {
      const current = offset;
      const next = column[i + 1];
      offset += item.height + (next?.real && item.real ? NODE_GAP : LANE_GAP);
      return current;
    });
    // Steps outweigh lanes: where both want the same space the lane moves.
    const blocks: { sum: number; weight: number; count: number }[] = [];
    desired.forEach((value, i) => {
      const weight = column[i]!.real ? STEP_PRIORITY : 1;
      blocks.push({ sum: (value - offsets[i]!) * weight, weight, count: 1 });
      while (blocks.length > 1) {
        const last = blocks[blocks.length - 1]!,
          previous = blocks[blocks.length - 2]!;
        if (previous.sum / previous.weight <= last.sum / last.weight) break;
        previous.sum += last.sum;
        previous.weight += last.weight;
        previous.count += last.count;
        blocks.pop();
      }
    });
    let i = 0;
    for (const block of blocks)
      for (let k = 0; k < block.count; k++, i++)
        column[i]!.y = Math.round(block.sum / block.weight + offsets[i]!);
  }
  // Weighted median: an item lines up exactly with its dominant connection
  // instead of settling between several and bending all of them.
  const weighted = (values: (readonly [value: number, weight: number])[]) => {
    const sorted = [...values].sort((a, b) => a[0] - b[0]);
    const half = sorted.reduce((sum, [, weight]) => sum + weight, 0) / 2;
    let seen = 0;
    for (const [i, [value, weight]] of sorted.entries()) {
      seen += weight;
      if (seen > half) return value;
      if (seen === half) return (value + sorted[i + 1]![0]) / 2;
    }
    return sorted[0]![0];
  };
  const alignToSources = (item: Item) => {
    const incoming = linksTo.get(item.id);
    return incoming
      ? weighted(
          incoming.map((l) => [items.get(l.from)!.y + l.offset, l.weight]),
        ) - item.inputOffset
      : item.y;
  };
  const alignToTargets = (item: Item) => {
    const out = linksFrom.get(item.id);
    return out
      ? weighted(
          out.map((l) => {
            const target = items.get(l.to)!;
            return [target.y + target.inputOffset - l.offset, l.weight];
          }),
        )
      : item.y;
  };
  for (const column of columns)
    settle(
      column,
      column.map(() => 0),
    );
  for (let pass = 0; pass < PLACEMENT_PASSES; pass++) {
    for (const column of columns.slice(1))
      settle(column, column.map(alignToSources));
    if (pass === PLACEMENT_PASSES - 1) break;
    for (const column of columns.slice(0, -1).reverse())
      settle(column, column.map(alignToTargets));
  }
  // Level each bus: its lanes follow the steps of their own columns, so move
  // them all to the lowest one. Repeats because buses can push each other.
  for (let pass = 0; pass < PLACEMENT_PASSES; pass++) {
    const level = new Map<string, number>();
    for (const item of items.values())
      if (item.bus)
        level.set(item.bus, Math.max(level.get(item.bus) ?? item.y, item.y));
    for (const column of columns)
      settle(
        column,
        column.map((item) => (item.bus ? level.get(item.bus)! : item.y)),
      );
  }
  const top = Math.min(...[...items.values()].map((item) => item.y));
  for (const item of items.values()) item.y += MARGIN - top;
  return {
    nodes: new Map(
      nodes.map((n) => {
        const item = items.get(n.id)!;
        return [
          n.id,
          {
            x: MARGIN + item.rank * (NODE_WIDTH + COLUMN_GAP),
            y: item.y,
            height: item.height,
            rows: rows.get(n.id)!,
          },
        ];
      }),
    ),
  };
}
