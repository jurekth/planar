import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import type { ItemColor } from "@newfront/domain";
import { dayDate, shortDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { fitCanvas, readColors, useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./city-hero.css";

type District = {
  color: ItemColor;
  /** From 0 to 1, as high as it is built. */
  level: (day: SampleDay) => number;
  tell: (day: SampleDay) => string;
};
const share = (value: number, low: number, high: number) =>
  Math.max(0, Math.min(1, (value - low) / (high - low)));
/** From the back to the front, so the low ones don't hide behind the high. */
const districts: District[] = [
  {
    color: "purple",
    level: (day) => share(day.asleep, 250, 560),
    tell: (day) => `Slept ${time(day.asleep)}`,
  },
  {
    color: "blue",
    level: (day) => share(day.reading, 0, 70),
    tell: (day) =>
      day.reading ? `Read for ${time(day.reading)}` : "No reading",
  },
  {
    color: "yellow",
    level: (day) => share(day.steps, 0, 17000),
    tell: (day) => whole(" steps")(day.steps),
  },
  {
    color: "orange",
    level: (day) => share(day.training, 0, 120),
    tell: (day) =>
      day.training ? `Worked out for ${time(day.training)}` : "Rest day",
  },
  {
    color: "teal",
    level: (day) => share(day.learning, 0, 130),
    tell: (day) =>
      day.learning ? `Learned for ${time(day.learning)}` : "No learning",
  },
];
const weeks = 52;
/** A street between two districts, in days. */
const street = 1.4;
const deep = districts.length * 7 + (districts.length - 1) * street;

type Block = {
  x: number;
  y: number;
  level: number;
  district: number;
  day: number;
};
type View = { width: number; height: number; turn: number; grown: number };

/** Where a block stands on the screen, and how large one is. */
function camera({ width, height, turn }: View) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  // It runs out of the screen to the right and below, clear of the claim. On a
  // narrow one, only a part of it is large enough to see.
  const wide = width > 860;
  const unit = Math.max(
    15,
    Math.min(width / ((weeks + deep) * 0.72), height / ((weeks + deep) * 0.4)),
  );
  const flat = 0.45;
  return {
    unit,
    flat,
    cos,
    sin,
    at: (x: number, y: number) => {
      const [dx, dy] = [x - weeks / 2, y - deep / 2];
      return [
        width * (wide ? 0.62 : 0.4) + (dx * cos - dy * sin) * unit,
        height * (wide ? 0.77 : 0.72) + (dx * sin + dy * cos) * unit * flat,
      ] as const;
    },
    tall: unit * 6,
  };
}
const grownTo = ({ x, y, level }: Block, grown: number) => {
  const late = ((x + y) / (weeks + deep)) * 0.55;
  const passed = Math.max(0, Math.min(1, (grown - late) / 0.45));
  return level * (1 - (1 - passed) ** 3);
};

function draw(
  context: CanvasRenderingContext2D,
  blocks: Block[],
  colors: { top: string; left: string; right: string; empty: string }[],
  view: View,
  pointed?: Block,
) {
  const { at, unit, flat, cos, sin, tall } = camera(view);
  context.clearRect(0, 0, view.width, view.height);
  const size = 0.84;
  // The four corners, seen from the block's own back one.
  const corner = (x: number, y: number) =>
    [(x * cos - y * sin) * unit, (x * sin + y * cos) * unit * flat] as const;
  const [bx, by] = corner(size, 0);
  const [cx, cy] = corner(size, size);
  const [dx, dy] = corner(0, size);
  const face = (color: string, points: (readonly [number, number])[]) => {
    context.fillStyle = color;
    context.beginPath();
    for (const [x, y] of points) context.lineTo(x, y);
    context.fill();
  };
  for (const block of blocks) {
    const [x, y] = at(block.x, block.y);
    if (x < -unit * 2 || x > view.width + unit * 2) continue;
    const tint = colors[block.district]!;
    const up = grownTo(block, view.grown) * tall;
    const top = y - up;
    if (up > 0.5) {
      face(tint.left, [
        [x + dx, top + dy],
        [x + cx, top + cy],
        [x + cx, y + cy],
        [x + dx, y + dy],
      ]);
      face(tint.right, [
        [x + bx, top + by],
        [x + cx, top + cy],
        [x + cx, y + cy],
        [x + bx, y + by],
      ]);
    }
    face(block === pointed ? tint.left : up > 0.5 ? tint.top : tint.empty, [
      [x, top],
      [x + bx, top + by],
      [x + cx, top + cy],
      [x + dx, top + dy],
    ]);
  }
}

/** A year as a city: every day a building in each of its districts. */
export function CityHero({ today, children }: HeroProps) {
  const [days] = useState(() => sampleYear(today));
  const blocks = useMemo(
    () =>
      districts
        .flatMap(({ level }, district) =>
          days.map((day, i) => ({
            x: Math.floor(i / 7),
            y: district * (7 + street) + (i % 7),
            level: level(day),
            district,
            day: i,
          })),
        )
        // The nearer ones cover those behind, at any angle it turns to.
        .sort((a, b) => a.x + a.y - (b.x + b.y)),
    [days],
  );
  const stage = useRef<HTMLCanvasElement>(null);
  const size = useSize(stage);
  const view = useRef({ turn: Math.PI / 4, grown: 0 });
  const aim = useRef(Math.PI / 4);
  const redraw = useRef(() => {});
  const [pointed, setPointed] = useState<Block>();
  const marked = useRef<Block>(undefined);
  useEffect(() => {
    marked.current = pointed;
    redraw.current();
  }, [pointed]);

  useLayoutEffect(() => {
    if (!size.width) return;
    const context = fitCanvas(stage.current!, size);
    const colors = readColors(stage.current!);
    const tints = districts.map(({ color }) => ({
      top: `color-mix(in oklab, ${colors[color]} 78%, white)`,
      left: colors[color],
      right: `color-mix(in oklab, ${colors[color]} 76%, black)`,
      empty: `color-mix(in oklab, ${colors[color]} 20%, ${colors.background})`,
    }));
    let frame = 0;
    let last = 0;
    function step(now: number) {
      const passed = Math.min(50, now - (last || now - 16));
      last = now;
      const { current } = view;
      current.grown = still() ? 1 : Math.min(1, current.grown + passed / 2600);
      const left = aim.current - current.turn;
      current.turn += left * (1 - Math.exp(-passed / 260));
      draw(context, blocks, tints, { ...size, ...current }, marked.current);
      frame =
        current.grown < 1 || Math.abs(left) > 0.0005
          ? requestAnimationFrame(step)
          : 0;
    }
    redraw.current = () => {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(step);
    };
    redraw.current();
    return () => cancelAnimationFrame(frame);
  }, [size, blocks]);

  const point = (event: PointerEvent) => {
    const { left, top } = stage.current!.getBoundingClientRect();
    const [px, py] = [event.clientX - left, event.clientY - top];
    // It turns a little with the pointer, as if one leaned to look around.
    if (event.pointerType === "mouse" && !still())
      aim.current = Math.PI / 4 + (px / size.width - 0.5) * 0.3;
    const now = { ...size, ...view.current };
    const { at, unit, flat, tall } = camera(now);
    // The nearest one the pointer is on, as a column as wide as the block.
    setPointed(
      blocks.findLast((block) => {
        const [x, y] = at(block.x + 0.42, block.y + 0.42);
        const half = unit * 0.6;
        const across = Math.abs(px - x) / half;
        if (across > 1) return false;
        const slope = half * flat * (1 - across);
        return (
          py < y + slope && py > y - grownTo(block, now.grown) * tall - slope
        );
      }),
    );
    redraw.current();
  };
  const day = pointed && days[pointed.day]!;
  return (
    <div
      className="city-hero"
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={() => {
        setPointed(undefined);
        aim.current = Math.PI / 4;
        redraw.current();
      }}
    >
      <canvas ref={stage} aria-hidden="true" />
      <div className="landing-claim">
        <h1>Look what you built this year</h1>
        <p>
          {day
            ? `${districts[pointed.district]!.tell(day)} on ${shortDate.format(dayDate(day.day))}`
            : "Each building is one day of sleep, reading, steps, workouts or learning."}
        </p>
        {children}
      </div>
    </div>
  );
}
