import {
  hasOpenInputs,
  loopRegions,
  parallelRegions,
  nodeDataOutputs,
  nodeInputs,
  nodeOutcomes,
  workflowTypeLabel,
  type Input,
  type WorkflowGraph,
  type WorkflowOutcome,
} from "@newfront/domain";

/* Automatic placement and manual positions share one port model and one
 * orthogonal router. Every wire leaves and enters its pins horizontally and
 * turns only inside the gaps between steps, so it never runs behind a card.
 * In the layered arrangement, a wire that skips columns follows the lane the
 * layout reserved for it; a wire into an earlier column loops below the steps
 * it spans. Execution rows precede the separate data pin section. */

export const NODE_WIDTH = 224;
export const HEADER_HEIGHT = 52;
export const PORT_HEIGHT = 26;
const PORTS_PADDING = 6;
const NODE_GAP = 32;
const LANE_GAP = 20;
const COLUMN_GAP = 96;
const MARGIN = 24;
const PRIMARY_WEIGHT = 3;
const LANE_WEIGHT = 6;
/** Data wires follow the execution order; they barely move steps. */
const DATA_WEIGHT = 0.1;
const PLACEMENT_PASSES = 6;
const STEP_PRIORITY = 1000;
/** Distance between parallel vertical wire segments in one gap. */
const TRACK_SPACING = 10;
/** Minimum horizontal run out of and into a pin before a wire turns. */
const TRACK_PADDING = 16;
/** Clearance between the lowest spanned step and a loop's return run. */
const LOOP_CLEARANCE = 28;
const CORNER_RADIUS = 8;

const FREE_SLACK = 320;

export type Point = { x: number; y: number };
export type NodeRow =
  | { kind: "execution-input" }
  | { kind: "add-input" }
  | { kind: "input"; name: string; index: number; connected: boolean }
  | { kind: "outcome"; outcome: WorkflowOutcome; connected: boolean }
  | { kind: "output"; name: string; type: string; connected: boolean };
export type NodeBox = { x: number; y: number; height: number; rows: NodeRow[] };
export type BlockBox = {
  id: string;
  endId: string;
  kind: "for_each" | "loop" | "parallel";
  name: string;
  nodeIds: string[];
  x: number;
  y: number;
  width: number;
  height: number;
};
export type Route = { id: string; d: string; start: Point; end: Point };
export type GraphLayout = {
  width: number;
  height: number;
  /** Extent of the steps and wires themselves, excluding room left for dragging. */
  contentWidth: number;
  contentHeight: number;
  /** True when at least one step has a saved position. */
  placed: boolean;
  nodes: Map<string, NodeBox>;
  blocks: BlockBox[];
  edges: (Route & { from: string; to: string; outcome: WorkflowOutcome })[];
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
    ...(hasOpenInputs(n) ? [{ kind: "add-input" as const }] : []),
    ...nodeDataOutputs(graph, n).map((output) => ({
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

/** Semantic enclosures are owned by their entry and paired completion boundary. */
function blockMembers(graph: WorkflowGraph) {
  return [
    ...loopRegions(graph).map((r) => ({
      id: r.owner.id,
      endId: r.owner.endId,
      kind: r.owner.kind,
      name: r.owner.name,
      nodeIds: [r.owner.id, r.owner.endId, ...r.body].filter((id) =>
        graph.nodes.some((n) => n.id === id),
      ),
    })),
    ...parallelRegions(graph).map((r) => ({
      id: r.parallel.id,
      endId: r.parallel.joinId,
      kind: "parallel" as const,
      name: r.parallel.name,
      nodeIds: [
        ...new Set([
          r.parallel.id,
          r.parallel.joinId,
          ...r.branches.flatMap((b) => [...b.nodes]),
        ]),
      ].filter((id) =>
        graph.nodes.some((n) => n.id === id && n.kind !== "end"),
      ),
    })),
  ];
}
const BLOCK_INSET = 24;
const BLOCK_HEADER = 48;

/**
 * Geometry for a graph. `moving` overrides one step's position while it is
 * being dragged so the view can follow the pointer without saving.
 */
export function layoutGraph(
  graph: WorkflowGraph,
  moving?: { id: string; position: Point },
): GraphLayout {
  const auto = layeredLayout(graph);
  const members = blockMembers(graph);
  const depth = members.length
    ? Math.max(
        ...members.map(
          (block) =>
            1 +
            members.filter(
              (parent) =>
                parent.id !== block.id && parent.nodeIds.includes(block.id),
            ).length,
        ),
      )
    : 0;
  for (const box of auto.nodes.values()) {
    box.x += depth * BLOCK_INSET;
    box.y += depth * BLOCK_HEADER;
  }
  const placed =
    !!moving ||
    graph.nodes.some((n) => n.position !== null && auto.nodes.has(n.id));
  const nodes = new Map(
    [...auto.nodes].map(([id, box]) => {
      const saved =
        moving && moving.id === id
          ? moving.position
          : graph.nodes.find((n) => n.id === id)?.position;
      return [id, placed && saved ? { ...box, ...saved } : { ...box }];
    }),
  );
  if (moving) {
    const group = members.find((b) => b.id === moving.id);
    if (group) {
      const owner = graph.nodes.find((n) => n.id === moving.id)!;
      const origin = owner.position ?? auto.nodes.get(owner.id)!;
      const delta = {
        x: moving.position.x - origin.x,
        y: moving.position.y - origin.y,
      };
      for (const id of group.nodeIds)
        if (id !== moving.id) {
          const box = nodes.get(id)!;
          nodes.set(id, { ...box, x: box.x + delta.x, y: box.y + delta.y });
        }
    }
  }
  const blocks: BlockBox[] = [];
  // Inner blocks reserve their own header space before their parent is measured.
  for (const block of members.sort(
    (a, b) => a.nodeIds.length - b.nodeIds.length,
  )) {
    const children = block.nodeIds.map((id) => {
      const b = nodes.get(id)!;
      return { ...b, width: NODE_WIDTH };
    });
    const nested = blocks.filter((b) => block.nodeIds.includes(b.id));
    const bounds = [...children, ...nested];
    const x = Math.min(...bounds.map((b) => b.x)) - BLOCK_INSET;
    const y = Math.min(...bounds.map((b) => b.y)) - BLOCK_HEADER;
    blocks.push({
      ...block,
      x,
      y,
      width: Math.max(...bounds.map((b) => b.x + b.width)) - x + BLOCK_INSET,
      height: Math.max(...bounds.map((b) => b.y + b.height)) - y + BLOCK_INSET,
    });
  }
  if (blocks.length) {
    const dx = Math.max(0, MARGIN - Math.min(...blocks.map((b) => b.x)));
    const dy = Math.max(0, MARGIN - Math.min(...blocks.map((b) => b.y)));
    for (const box of nodes.values()) {
      box.x += dx;
      box.y += dy;
    }
    for (const box of blocks) {
      box.x += dx;
      box.y += dy;
    }
  }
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
  // Reserved lanes stay valid while their endpoints keep their layered
  // position and no moved step sits across them.
  const moved = [...nodes.keys()].filter((id) => {
    const a = auto.nodes.get(id)!,
      b = nodes.get(id)!;
    return a.x !== b.x || a.y !== b.y;
  });
  const lanesFor = (key: string, from: string, to: string) => {
    const lanes = auto.lanes.get(key) ?? [];
    if (moved.includes(from) || moved.includes(to)) return [];
    const blocked = lanes.some((lane) =>
      moved.some((id) => {
        const b = nodes.get(id)!;
        return (
          b.x < lane.x + NODE_WIDTH + COLUMN_GAP &&
          b.x + NODE_WIDTH > lane.x - COLUMN_GAP &&
          b.y <= lane.y &&
          b.y + b.height >= lane.y
        );
      }),
    );
    return blocked ? [] : lanes;
  };
  const known = new Set(nodes.keys());
  const plans: Plan[] = [];
  const data = graph.nodes.flatMap((n) =>
    nodeInputs(n).flatMap((input, index) => {
      if (!input.from || !known.has(input.from.nodeId)) return [];
      const from = input.from;
      const id = `${n.id}:${index}`;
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
      const plan = planRoute(
        id,
        start,
        end,
        lanesFor(id, from.nodeId, n.id),
        `${n.id}:data:${index}`,
      );
      plans.push(plan);
      return [{ id, from: from.nodeId, to: n.id, input, index, plan }];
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
      const plan = planRoute(
        e.id,
        start,
        end,
        lanesFor(e.id, e.from, e.to),
        `${e.to}:in`,
      );
      plans.push(plan);
      return { id: e.id, from: e.from, to: e.to, outcome: e.outcome, plan };
    });
  const boxes = [...nodes.values()];
  placeLoops(plans, boxes);
  assignTracks(plans);
  const route = ({ plan }: { plan: Plan }) => ({
    start: plan.start,
    end: plan.end,
    d: roundedPath(planPoints(plan)),
  });
  // Free placement leaves room past the furthest step so it can be dragged outwards.
  const right = Math.max(
      ...boxes.map((b) => b.x + NODE_WIDTH),
      ...blocks.map((b) => b.x + b.width),
    ),
    bottom = Math.max(
      ...boxes.map((b) => b.y + b.height),
      ...plans.flatMap((p) => p.ys),
      ...blocks.map((b) => b.y + b.height),
    );
  return {
    placed,
    nodes,
    blocks,
    edges: edges.map(({ plan, ...e }) => ({ ...e, ...route({ plan }) })),
    data: data.map(({ plan, ...r }) => ({ ...r, ...route({ plan }) })),
    contentWidth: right + MARGIN,
    contentHeight: bottom + MARGIN,
    width: right + FREE_SLACK,
    height: bottom + FREE_SLACK,
  };
}

/* A route is a sequence of horizontal runs at `ys`, joined by vertical
 * segments placed somewhere inside the matching `gaps`. Segments sharing a
 * gap get distinct tracks; segments of one `group` (wires into the same pin)
 * share a track so they merge instead of running side by side. */
type Side = "left" | "right";
type Plan = {
  id: string;
  start: Point;
  end: Point;
  ys: number[];
  gaps: [number, number][];
  /** Which side each vertical segment's two horizontal runs attach from. */
  sides: [Side, Side][];
  groups: string[];
  xs: number[];
  loop: boolean;
};

function planRoute(
  id: string,
  start: Point,
  end: Point,
  lanes: Point[],
  pin: string,
): Plan {
  if (end.x < start.x + 2 * TRACK_PADDING) {
    // Descend clear of both ends, so a target placed below its source is
    // wrapped rather than crossed.
    const right = Math.max(start.x, end.x + NODE_WIDTH);
    return {
      id,
      start,
      end,
      ys: [start.y, NaN, end.y],
      gaps: [
        [right, right + COLUMN_GAP],
        [end.x - COLUMN_GAP, end.x],
      ],
      sides: [
        ["left", "left"],
        ["right", "right"],
      ],
      groups: [`loop:${id}`, pin],
      xs: [],
      loop: true,
    };
  }
  const gaps = [...lanes, end].map((lane, i): [number, number] => [
    i === 0 ? start.x : lanes[i - 1]!.x + NODE_WIDTH,
    lane.x,
  ]);
  return {
    id,
    start,
    end,
    ys: [start.y, ...lanes.map((l) => l.y), end.y],
    gaps,
    sides: gaps.map(() => ["left", "right"]),
    groups: gaps.map(() => pin),
    xs: [],
    loop: false,
  };
}

/** Return runs pass below everything between a loop's ends; nested loops stack outwards. */
function placeLoops(plans: Plan[], boxes: NodeBox[]) {
  const runs = plans
    .filter((p) => !p.loop)
    .flatMap((p) =>
      p.ys
        .slice(1, -1)
        .map((y, i) => ({ y, from: p.gaps[i]![1], to: p.gaps[i + 1]![0] })),
    );
  const placed: { from: number; to: number; y: number }[] = [];
  for (const plan of plans
    .filter((p) => p.loop)
    .sort((a, b) => a.start.x - a.end.x - (b.start.x - b.end.x))) {
    const from = plan.gaps[1]![0],
      to = plan.gaps[0]![1];
    const overlaps = (a: number, b: number) => a < to && b > from;
    let y =
      Math.max(
        ...boxes
          .filter((b) => overlaps(b.x, b.x + NODE_WIDTH))
          .map((b) => b.y + b.height),
        ...runs.filter((r) => overlaps(r.from, r.to)).map((r) => r.y),
      ) + LOOP_CLEARANCE;
    for (const other of placed)
      if (overlaps(other.from, other.to))
        y = Math.max(y, other.y + TRACK_SPACING);
    plan.ys[1] = y;
    placed.push({ from, to, y });
  }
}

/** Gives every vertical segment an x inside its gap, ordered to cross least. */
function assignTracks(plans: Plan[]) {
  type Group = {
    attach: [number, Side][];
    lo: number;
    hi: number;
    members: [Plan, number][];
  };
  const gaps = new Map<
    string,
    { span: [number, number]; groups: Map<string, Group> }
  >();
  for (const plan of plans)
    plan.gaps.forEach((span, i) => {
      const key = `${Math.round(span[0])}:${Math.round(span[1])}`;
      const gap = gaps.get(key) ?? { span, groups: new Map() };
      gaps.set(key, gap);
      const a = plan.ys[i]!,
        b = plan.ys[i + 1]!;
      const group = gap.groups.get(plan.groups[i]!) ?? {
        attach: [],
        lo: Infinity,
        hi: -Infinity,
        members: [],
      };
      gap.groups.set(plan.groups[i]!, group);
      group.attach.push([a, plan.sides[i]![0]], [b, plan.sides[i]![1]]);
      group.lo = Math.min(group.lo, a, b);
      group.hi = Math.max(group.hi, a, b);
      group.members.push([plan, i]);
    });
  // Horizontal runs of `t` that cross `s`'s vertical when `s` sits left of `t`.
  const inside = (y: number, g: Group) => y > g.lo && y < g.hi;
  const cost = (s: Group, t: Group) =>
    t.attach.filter(([y, side]) => side === "left" && inside(y, s)).length +
    s.attach.filter(([y, side]) => side === "right" && inside(y, t)).length;
  for (const { span, groups } of gaps.values()) {
    const mid = (span[0] + span[1]) / 2;
    const vertical = [...groups.values()].filter((g) => g.hi > g.lo);
    const order: Group[] = [];
    for (const group of vertical) {
      let best = 0,
        bestCost = Infinity;
      for (let at = 0; at <= order.length; at++) {
        const total =
          order.slice(0, at).reduce((sum, g) => sum + cost(g, group), 0) +
          order.slice(at).reduce((sum, g) => sum + cost(group, g), 0);
        if (total < bestCost) [best, bestCost] = [at, total];
      }
      order.splice(best, 0, group);
    }
    const room = span[1] - span[0] - 2 * TRACK_PADDING;
    const spacing =
      order.length > 1
        ? Math.max(0, Math.min(TRACK_SPACING, room / (order.length - 1)))
        : 0;
    for (const group of groups.values()) {
      const index = order.indexOf(group);
      const x =
        index < 0 ? mid : mid + (index - (order.length - 1) / 2) * spacing;
      for (const [plan, i] of group.members) plan.xs[i] = x;
    }
  }
}

function planPoints(plan: Plan): Point[] {
  const points = [plan.start];
  plan.xs.forEach((x, i) =>
    points.push({ x, y: plan.ys[i]! }, { x, y: plan.ys[i + 1]! }),
  );
  points.push(plan.end);
  return points;
}

/** Orthogonal polyline with softened corners. */
function roundedPath(raw: Point[]) {
  const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
  const distinct = raw.filter((p, i) => i === 0 || !same(p, raw[i - 1]!));
  const points = distinct.filter((p, i) => {
    const prev = distinct[i - 1],
      next = distinct[i + 1];
    if (!prev || !next) return true;
    return !(
      (prev.x === p.x && p.x === next.x) ||
      (prev.y === p.y && p.y === next.y)
    );
  });
  const toward = (from: Point, to: Point, length: number) => {
    const d = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    return {
      x: from.x + ((to.x - from.x) / d) * length,
      y: from.y + ((to.y - from.y) / d) * length,
    };
  };
  let d = `M ${points[0]!.x} ${points[0]!.y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]!,
      corner = points[i]!,
      next = points[i + 1]!;
    const radius = Math.min(
      CORNER_RADIUS,
      Math.hypot(corner.x - prev.x, corner.y - prev.y) / 2,
      Math.hypot(next.x - corner.x, next.y - corner.y) / 2,
    );
    const a = toward(corner, prev, radius),
      b = toward(corner, next, radius);
    d += ` L ${a.x} ${a.y} Q ${corner.x} ${corner.y} ${b.x} ${b.y}`;
  }
  const last = points[points.length - 1]!;
  return `${d} L ${last.x} ${last.y}`;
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
type Layered = {
  nodes: Map<string, NodeBox>;
  /** Lane points a route crosses, keyed like the route, in column order. */
  lanes: Map<string, Point[]>;
};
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
  // Lanes are keyed by target pin kind, so every route skipping a column
  // towards the same step shares that column's lane.
  const links = new Map<string, Link>();
  const lanePaths = new Map<string, string[]>();
  function chain(
    key: string,
    source: string,
    target: string,
    bus: string,
    first: Omit<Link, "from" | "to">,
    laneWeight: number,
  ) {
    const path: string[] = [];
    for (let rank = rankOf(source) + 1; rank < rankOf(target); rank++) {
      const id = `${bus}@${rank}`;
      if (!items.has(id))
        items.set(id, {
          id,
          rank,
          real: false,
          bus,
          height: 0,
          inputOffset: 0,
          y: 0,
        });
      path.push(id);
    }
    lanePaths.set(key, [...path]);
    let from = source,
      hop = first;
    for (const to of [...path, target]) {
      links.set(`${from}:${hop.offset}:${to}`, { from, to, ...hop });
      from = to;
      hop = { offset: 0, order: 0.5, weight: laneWeight };
    }
  }
  for (const e of forward) {
    const count = ports.get(e.from)!.length;
    chain(
      e.id,
      e.from,
      e.to,
      e.to,
      {
        offset: portOffset(outcomeRow(e)),
        order: (portIndex(e) + 1) / (count + 1),
        // Straight lines go to a step's first outcome and to lanes, so the
        // main path and long buses stay level.
        weight: portIndex(e) === 0 ? PRIMARY_WEIGHT : 1,
      },
      LANE_WEIGHT,
    );
  }
  for (const n of nodes)
    nodeInputs(n).forEach((input, index) => {
      const from = input.from;
      if (!from || !known.has(from.nodeId)) return;
      if (rankOf(n.id) <= rankOf(from.nodeId)) return;
      const sourceRows = rows.get(from.nodeId)!;
      const row = sourceRows.findIndex(
        (r) => r.kind === "output" && r.name === from.output,
      );
      chain(
        `${n.id}:${index}`,
        from.nodeId,
        n.id,
        `${n.id}#data`,
        {
          offset: portOffset(Math.max(0, row)),
          order: (row + 1) / (sourceRows.length + 1),
          weight: DATA_WEIGHT,
        },
        DATA_WEIGHT,
      );
    });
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
  const columnX = (rank: number) => MARGIN + rank * (NODE_WIDTH + COLUMN_GAP);
  return {
    lanes: new Map(
      [...lanePaths].map(([key, path]) => [
        key,
        path.map((id) => {
          const lane = items.get(id)!;
          return { x: columnX(lane.rank), y: lane.y };
        }),
      ]),
    ),
    nodes: new Map(
      nodes.map((n) => {
        const item = items.get(n.id)!;
        return [
          n.id,
          {
            x: columnX(item.rank),
            y: item.y,
            height: item.height,
            rows: rows.get(n.id)!,
          },
        ];
      }),
    ),
  };
}
