import { useEffect, useRef, useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import { fitCanvas, readColors, useSize } from "./stage";
import "./concept.css";
import "./trace-hero.css";

type Point = { x: number; y: number };
const order: ItemColor[] = [
  "pink",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
];
/** Pixels drawn in one color before the next. */
const stretch = 420;
const width = 34;
/** A CSS inch is 96 pixels, which is as close to a real length as a page gets. */
const metersPerPixel = 0.0254 / 96;
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Loops across the lower half, so there is a line before anyone draws one. */
const opening = (size: { width: number; height: number }): Point[] => {
  const loops = size.width < 760 ? 2 : 4;
  const wide = size.width * (0.34 / loops);
  const high = Math.min(size.height * 0.17, wide * 1.4);
  return Array.from({ length: 240 }, (_, i) => {
    const at = i / 239;
    const turn = at * loops * Math.PI * 2 + 0.6;
    return {
      x: size.width * (0.06 + at * 0.88) + Math.sin(turn) * wide,
      y: size.height * 0.62 + Math.cos(turn) * high,
    };
  });
};

/** Records the pointer on this page, which is what Planar does with a day. */
export function TraceHero({ children }: HeroProps) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(canvas);
  const lines = useRef<Point[][]>([]);
  const [wiped, setWiped] = useState(false);
  const [moved, setMoved] = useState({ pixels: 0, seconds: 0, fastest: 0 });

  useEffect(() => {
    if (!size.width) return;
    const context = fitCanvas(canvas.current!, size);
    const colors = readColors(canvas.current!);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = width;
    let drawn = 0;
    const segment = (a: Point, b: Point) => {
      context.strokeStyle =
        colors[order[Math.floor(drawn / stretch) % order.length]!];
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
      drawn += gap(a, b);
    };
    for (const line of [...(wiped ? [] : [opening(size)]), ...lines.current])
      for (let i = 1; i < line.length; i++) segment(line[i - 1]!, line[i]!);

    const element = stage.current!;
    let last: { point: Point; at: number } | undefined;
    const move = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      const point = {
        x: event.clientX - box.left,
        y: event.clientY - box.top,
      };
      const at = event.timeStamp;
      if (last) {
        const { point: before, at: then } = last;
        const pixels = gap(before, point);
        if (pixels < 3) return;
        segment(before, point);
        lines.current.at(-1)!.push(point);
        const seconds = (at - then) / 1000;
        setMoved((moved) => ({
          pixels: moved.pixels + pixels,
          // A pause isn't movement, so it doesn't count.
          seconds: moved.seconds + Math.min(seconds, 0.5),
          fastest: Math.max(
            moved.fastest,
            seconds > 0.004 ? pixels / seconds : 0,
          ),
        }));
      } else lines.current.push([point]);
      last = { point, at };
    };
    const leave = () => {
      last = undefined;
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", leave);
    element.addEventListener("pointerup", leave);
    return () => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
      element.removeEventListener("pointerup", leave);
    };
  }, [size, wiped]);

  const wipe = () => {
    lines.current = [];
    setMoved({ pixels: 0, seconds: 0, fastest: 0 });
    // Drawn again even if it was wiped before.
    const { width, height } = canvas.current!;
    canvas.current!.getContext("2d")!.clearRect(0, 0, width, height);
    setWiped(true);
  };
  const meters = moved.pixels * metersPerPixel;
  const facts = [
    [
      meters < 1 ? `${Math.round(meters * 100)} cm` : `${meters.toFixed(2)} m`,
      "moved",
    ],
    [`${Math.round(moved.seconds)} s`, "in motion"],
    [
      `${(moved.fastest * metersPerPixel * 3.6).toFixed(1)} km/h`,
      "at your fastest",
    ],
  ];
  return (
    <div className="hero-full trace" ref={stage}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="landing-claim">
        <h1>You’re already leaving a trace</h1>
        <p>
          Every move you make here is on record, and it stays on this page.
          Imagine that for your sleep, your runs and your Tuesdays.
        </p>
        <div className="landing-actions">
          {children}
          <Button size="lg" variant="secondary" onClick={wipe}>
            Wipe it
          </Button>
        </div>
      </div>
      <dl>
        {facts.map(([value, name]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
