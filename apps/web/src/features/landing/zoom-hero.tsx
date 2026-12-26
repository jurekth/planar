import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { weekdayOf, type ItemColor } from "@newfront/domain";
import { Segmented } from "@newfront/ui/components/segmented";
import { dayDate } from "@newfront/data/days";
import { time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { fitCanvas, readColors, useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./zoom-hero.css";

type Block = { from: number; length: number; color: ItemColor; title: string };
/** What a day holds, by its minutes. */
function blocksOf(day: SampleDay, next?: SampleDay): Block[] {
  const all: Block[] = [
    {
      from: 0,
      length: day.wake,
      color: "purple",
      title: `Slept ${time(day.asleep)}`,
    },
    { from: 465, length: 45, color: "pink", title: "Breakfast" },
    { from: 600, length: day.learning, color: "teal", title: "Learning" },
    { from: 750, length: 60, color: "pink", title: "Lunch" },
    {
      from: 1080 - day.training / 2,
      length: day.training,
      color: "orange",
      title: "Workout",
    },
    { from: 1170, length: 60, color: "pink", title: "Dinner" },
    { from: 1260, length: day.reading, color: "blue", title: "Reading" },
  ];
  // Those who go to bed before midnight already sleep on this day.
  if (next && next.bedtime < 0)
    all.push({
      from: 1440 + next.bedtime,
      length: -next.bedtime,
      color: "purple",
      title: "Asleep",
    });
  return all.filter(({ length }) => length > 0);
}

/** A day is one wide and `tall` high. A month is seven days by six weeks. */
const tall = 1;
const month = { width: 8, height: 6 * tall + 1.6 };
const monthName = new Intl.DateTimeFormat("en-US", { month: "long" });
const dayName = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
type Cell = { day: SampleDay; blocks: Block[]; x: number; y: number };

/** The year laid out as a wall calendar, four months across. */
function layOut(days: SampleDay[]) {
  const months: { name: string; x: number; y: number }[] = [];
  let current = "";
  const cells = days.flatMap((day, i): Cell[] => {
    const key = day.day.slice(0, 7);
    const date = dayDate(day.day);
    if (key !== current) {
      current = key;
      const place = months.length;
      months.push({
        name: monthName.format(date),
        x: (place % 4) * month.width,
        y: Math.floor(place / 4) * month.height,
      });
    }
    const { x, y } = months.at(-1)!;
    const first = weekdayOf(`${key}-01`);
    const slot = date.getDate() - 1 + first;
    return [
      {
        day,
        blocks: blocksOf(day, days[i + 1]),
        x: x + (slot % 7),
        y: y + Math.floor(slot / 7) * tall,
      },
    ];
  });
  return { cells, months };
}

const levels = ["day", "month", "year"] as const;
type Level = (typeof levels)[number];
type View = { x: number; y: number; width: number };
const pause = 2600;

/** One calendar seen from close up and from far away. */
export function ZoomHero({ today, children }: HeroProps) {
  const { cells, months } = useMemo(() => {
    // Twelve whole months, so that the wall has no gaps before today.
    const days = sampleYear(today);
    const start = days.findIndex(({ day }) => day.endsWith("-01"));
    return layOut(days.slice(start));
  }, [today]);
  const [level, setLevel] = useState<Level>("day");
  const [chosen, setChosen] = useState(cells.length - 1);
  const [playing, setPlaying] = useState(() => !still());
  const stage = useRef<HTMLCanvasElement>(null);
  const size = useSize(stage);
  const view = useRef<View>(undefined);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(
      () => setLevel(levels[(levels.indexOf(level) + 1) % levels.length]!),
      pause,
    );
    return () => clearTimeout(timer);
  }, [playing, level]);

  useLayoutEffect(() => {
    if (!size.width) return;
    const cell = cells[chosen]!;
    const column = Math.floor(cell.x / month.width);
    const row = Math.floor((cell.y + 0.01) / month.height);
    const shape = size.height / size.width;
    /** The view that shows all of a part of the wall, with some room around it. */
    const around = (
      x: number,
      y: number,
      width: number,
      height: number,
      room: number,
    ): View => ({
      x: x + width / 2,
      y: y + height / 2,
      width: Math.max(width, height / shape) * room,
    });
    const rows = Math.ceil(months.length / 4);
    // The month as far as it has come, without the rows still to be lived.
    const top = row * month.height;
    const lived = Math.max(
      ...cells
        .filter(
          ({ x, y }) =>
            Math.floor(x / month.width) === column &&
            Math.floor((y + 0.01) / month.height) === row,
        )
        .map(({ y }) => y - top + tall),
    );
    const aim = {
      day: around(cell.x, cell.y, 1, tall, 1.12),
      month: around(column * month.width, top - 1, 7, lived + 1, 1.1),
      year: around(0, -1, 4 * month.width - 1, rows * month.height - 0.6, 1.08),
    }[level];
    const context = fitCanvas(stage.current!, size);
    const colors = readColors(stage.current!);
    const from = view.current ?? aim;
    const start = performance.now();
    const length = still() || !view.current ? 0 : 1500;
    let frame = 0;

    function draw({ x, y, width }: View) {
      const unit = size.width / width;
      const left = size.width / 2 - x * unit;
      const top = size.height / 2 - y * unit;
      context.clearRect(0, 0, size.width, size.height);
      context.textBaseline = "alphabetic";
      const title = unit * 0.62;
      if (title < 260)
        for (const { name, x, y } of months) {
          context.fillStyle = colors.foreground;
          context.font = `600 ${title}px "Inter Variable", sans-serif`;
          context.fillText(name, left + x * unit, top + (y - 0.3) * unit);
        }
      for (const [i, cell] of cells.entries()) {
        const at = [left + cell.x * unit, top + cell.y * unit] as const;
        const [wide, high] = [unit * 0.94, unit * tall * 0.95];
        if (
          at[0] > size.width ||
          at[1] > size.height ||
          at[0] + wide < 0 ||
          at[1] + high < 0
        )
          continue;
        context.save();
        context.beginPath();
        context.roundRect(...at, wide, high, Math.min(28, unit * 0.09));
        context.fillStyle = colors.background;
        context.fill();
        context.clip();
        for (const { from, length, color, title } of cell.blocks) {
          const y = at[1] + (from / 1440) * high;
          const h = (length / 1440) * high;
          context.fillStyle = colors[color];
          context.fillRect(at[0], y, wide, h);
          // Words come in once there is room for them.
          const type = Math.min(26, h * 0.5, unit * 0.05);
          if (type > 8) {
            context.globalAlpha = Math.min(1, (type - 8) / 4);
            context.fillStyle = colors.background;
            context.font = `600 ${type}px "Inter Variable", sans-serif`;
            context.fillText(
              title,
              at[0] + type,
              y + Math.min(h / 2 + type * 0.36, type * 1.7),
            );
            context.globalAlpha = 1;
          }
        }
        context.restore();
        const number = unit * 0.2;
        // Gone by the time the words come in, which take its place.
        const near = 190;
        if (number > 11 && unit < near) {
          context.globalAlpha = Math.min(
            1,
            (number - 11) / 4,
            (near - unit) / 25,
          );
          context.fillStyle = colors.background;
          context.font = `600 ${number}px "Inter Variable", sans-serif`;
          context.fillText(
            String(Number(cell.day.day.slice(8))),
            at[0] + number * 0.45,
            at[1] + number * 1.15,
          );
          context.globalAlpha = 1;
        }
        if (i === chosen && unit < 160) {
          context.strokeStyle = colors.foreground;
          context.lineWidth = Math.max(1.5, unit * 0.05);
          context.beginPath();
          context.roundRect(...at, wide, high, Math.min(28, unit * 0.09));
          context.stroke();
        }
      }
    }
    function step(now: number) {
      const passed = length ? Math.min(1, (now - start) / length) : 1;
      const share =
        passed < 0.5 ? 4 * passed ** 3 : 1 - (2 - 2 * passed) ** 3 / 2;
      // Scale by equal factors, so that near and far take equally long, and move
      // along with it, so that the chosen day stays in sight.
      const width = from.width * (aim.width / from.width) ** share;
      const along =
        Math.abs(aim.width - from.width) < 0.01
          ? share
          : (width - from.width) / (aim.width - from.width);
      view.current = {
        x: from.x + (aim.x - from.x) * along,
        y: from.y + (aim.y - from.y) * along,
        width,
      };
      draw(view.current);
      if (passed < 1) frame = requestAnimationFrame(step);
    }
    step(start);
    // The type may arrive after the first drawing.
    if (!length)
      void document.fonts
        .load('600 20px "Inter Variable"')
        .then(() => view.current && draw(view.current));
    return () => cancelAnimationFrame(frame);
  }, [level, chosen, size, cells, months]);

  const choose = (event: PointerEvent<HTMLCanvasElement>) => {
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const { x, y, width } = view.current!;
    const unit = size.width / width;
    const [atX, atY] = [
      x + (event.clientX - left - size.width / 2) / unit,
      y + (event.clientY - top - size.height / 2) / unit,
    ];
    const found = cells.findIndex(
      (cell) =>
        atX >= cell.x &&
        atX < cell.x + 1 &&
        atY >= cell.y &&
        atY < cell.y + tall,
    );
    if (found < 0) return;
    setPlaying(false);
    setChosen(found);
    setLevel(level === "day" ? "month" : "day");
  };
  return (
    <div className="zoom-hero">
      <div className="landing-claim">
        <h1>Zoom out on your life</h1>
        <p>From a single day to a whole year. Press any day to look closer.</p>
        {children}
      </div>
      <div>
        <canvas ref={stage} aria-hidden="true" onPointerUp={choose} />
        <footer>
          <strong>{dayName.format(dayDate(cells[chosen]!.day.day))}</strong>
          <Segmented
            aria-label="How much to see"
            options={levels.map((level) => ({
              value: level,
              label: level[0]!.toUpperCase() + level.slice(1),
            }))}
            value={level}
            onValueChange={(level) => {
              setPlaying(false);
              setLevel(level);
            }}
          />
        </footer>
      </div>
    </div>
  );
}
