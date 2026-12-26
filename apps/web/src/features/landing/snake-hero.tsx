import { useEffect, useRef, useState } from "react";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import { fitCanvas, useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./snake-hero.css";

type Cell = { x: number; y: number };
const turns: Record<string, Cell> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const add = (a: Cell, b: Cell) => ({ x: a.x + b.x, y: a.y + b.y });
const beginning = 9;
/** Milliseconds for one cell. */
const pace = 120;

/** The free way that leads to the next day soonest, for when nobody plays. */
function steer(body: Cell[], food: Cell, free: (cell: Cell) => boolean) {
  const far = (cell: Cell) =>
    Math.abs(cell.x - food.x) + Math.abs(cell.y - food.y);
  return Object.values(turns)
    .filter((way) => free(add(body[0]!, way)))
    .sort((a, b) => far(add(body[0]!, a)) - far(add(body[0]!, b)))[0];
}

/** A streak as a snake: a day longer each time, and harder to keep. */
export function SnakeHero({ children }: HeroProps) {
  const board = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(board);
  const [state, setState] = useState<"demo" | "playing" | "over">("demo");
  const [days, setDays] = useState(beginning);
  const [best, setBest] = useState(0);
  // What the next step takes, so that two quick turns both count.
  const wanted = useRef<Cell[]>([]);

  useEffect(() => {
    if (!size.width || state === "over") return;
    const cell = Math.max(30, Math.min(58, size.width / 22));
    const columns = Math.floor(size.width / cell);
    const rows = Math.floor(size.height / cell);
    const left = (size.width - columns * cell) / 2;
    const top = (size.height - rows * cell) / 2;
    const context = fitCanvas(canvas.current!, size);
    const { color } = getComputedStyle(canvas.current!);
    const row = Math.floor(rows / 2);
    let body: Cell[] = Array.from({ length: beginning }, (_, i) => ({
      x: beginning - i - 1,
      y: row,
    })).filter(({ x }) => x < columns - 2);
    let way: Cell = turns.ArrowRight!;
    let leaving = body.at(-1)!;
    wanted.current = [];
    const place = (): Cell => {
      const spots = Array.from({ length: columns * rows }, (_, i) => ({
        x: i % columns,
        y: Math.floor(i / columns),
      })).filter((spot) => !body.some((part) => same(part, spot)));
      return spots[Math.floor(Math.random() * spots.length)]!;
    };
    let food: Cell = { x: columns - 3, y: Math.max(1, row - 2) };
    const inside = ({ x, y }: Cell) =>
      x >= 0 && y >= 0 && x < columns && y < rows;
    const free = (spot: Cell) =>
      inside(spot) && !body.slice(0, -1).some((part) => same(part, spot));
    setDays(body.length);

    const at = ({ x, y }: Cell): [number, number] => [
      left + (x + 0.5) * cell,
      top + (y + 0.5) * cell,
    ];
    const draw = (share: number) => {
      context.clearRect(0, 0, size.width, size.height);
      context.fillStyle = "#f2c43a";
      context.beginPath();
      context.arc(...at(food), cell * 0.4, 0, Math.PI * 2);
      context.fill();
      const [head, neck] = body as [Cell, Cell];
      const end = body.at(-1)!;
      const between = (a: Cell, b: Cell) => ({
        x: a.x + (b.x - a.x) * share,
        y: a.y + (b.y - a.y) * share,
      });
      const front = between(neck, head);
      context.strokeStyle = color;
      context.lineWidth = cell * 0.8;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.beginPath();
      context.moveTo(...at(front));
      for (const part of body.slice(1)) context.lineTo(...at(part));
      // The tail lets go of the cell it leaves.
      context.lineTo(...at(between(leaving, end)));
      context.stroke();
      const [x, y] = at(front);
      context.fillStyle = "#f2c43a";
      for (const side of [-1, 1]) {
        context.beginPath();
        context.arc(
          x + way.x * cell * 0.1 + way.y * side * cell * 0.17,
          y + way.y * cell * 0.1 + way.x * side * cell * 0.17,
          cell * 0.08,
          0,
          Math.PI * 2,
        );
        context.fill();
      }
    };
    if (state === "demo" && still()) {
      draw(1);
      return;
    }
    let frame = 0;
    let then = performance.now();
    const step = (): boolean => {
      if (state === "demo") way = steer(body, food, free) ?? way;
      else {
        const next = wanted.current.shift();
        // It can only turn to the side, as its neck is behind it.
        if (next && next.x !== -way.x && next.y !== -way.y) way = next;
      }
      const head = add(body[0]!, way);
      if (!free(head)) return false;
      leaving = body.at(-1)!;
      body = [head, ...body];
      if (same(head, food)) {
        food = place();
        setDays(body.length);
      } else body.pop();
      return true;
    };
    const loop = (now: number) => {
      // A tab that was away goes on where it stopped.
      if (now - then > pace * 4) then = now;
      if (now - then >= pace) {
        then += pace;
        if (!step()) {
          if (state === "playing") {
            setBest((best) => Math.max(best, body.length));
            setState("over");
            return;
          }
          // The demo starts over.
          body = body.slice(0, beginning).map((_, i) => ({
            x: beginning - i - 1,
            y: row,
          }));
          way = turns.ArrowRight!;
          leaving = body.at(-1)!;
          setDays(body.length);
        }
      }
      draw(Math.min(1, (now - then) / pace));
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [size, state]);

  const from = useRef<Cell>(undefined);
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Don’t break the streak</h1>
        <div>
          <p aria-live="polite">
            {state === "over"
              ? `${days} days, then life got in the way. In Planar the ${days} stay, and you start the next one.`
              : "Every day makes it longer, and a little harder to keep. Steer with the arrow keys or by swiping."}
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              onClick={() => {
                setState("playing");
                board.current!.focus({ preventScroll: true });
              }}
              disabled={state === "playing"}
            >
              {state === "over" ? "Start again" : "Play"}
            </Button>
          </div>
        </div>
      </div>
      <div
        className="hero-stage snake"
        data-solid=""
        data-color="green"
        role="application"
        aria-label="A snake steered with the arrow keys"
        tabIndex={0}
        onKeyDown={(event) => {
          const way = turns[event.key];
          if (!way) return;
          event.preventDefault();
          wanted.current.push(way);
          if (state === "demo") setState("playing");
        }}
        onPointerDown={(event) => {
          from.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (!from.current || !event.buttons) return;
          const x = event.clientX - from.current.x;
          const y = event.clientY - from.current.y;
          if (Math.max(Math.abs(x), Math.abs(y)) < 24) return;
          wanted.current.push(
            Math.abs(x) > Math.abs(y)
              ? { x: Math.sign(x), y: 0 }
              : { x: 0, y: Math.sign(y) },
          );
          from.current = { x: event.clientX, y: event.clientY };
        }}
        ref={board}
        data-playing={state === "playing" ? "" : undefined}
      >
        <strong>
          {days}
          <span>{best > 0 ? `days, ${best} at best` : "days"}</span>
        </strong>
        <canvas ref={canvas} aria-hidden="true" />
      </div>
    </div>
  );
}
