import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { Segmented } from "@newfront/ui/components/segmented";
import { time, whole } from "@newfront/data/vitals";
import { useBars, type Bar } from "./bars";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { still } from "./still";
import "./shapes-hero.css";

type Space = { width: number; height: number; days: SampleDay[] };
type Shape = {
  id: string;
  label: string;
  color: ItemColor;
  /** A bar stands upright unless it is turned. */
  place: (
    day: SampleDay,
    i: number,
    space: Space,
  ) => Omit<Bar, "turn"> & { turn?: number };
  sum: (days: SampleDay[]) => string;
};
const dot = (x: number, y: number, size: number, strength: number) => ({
  x,
  y,
  width: size,
  length: size,
  radius: size / 2,
  strength,
});
const mean = (days: SampleDay[], of: (day: SampleDay) => number) =>
  days.reduce((sum, day) => sum + of(day), 0) / days.length;
const golden = Math.PI * (3 - Math.sqrt(5));

const shapes: Shape[] = [
  {
    // Nights around a clock, from going to bed on the inside to waking up.
    id: "sleep",
    label: "Sleep",
    color: "purple",
    place: ({ bedtime, wake }, i, { width, height, days }) => {
      const count = days.length;
      const reach = Math.min(width, height) / 2;
      const at = (minute: number) =>
        reach * (0.32 + ((minute + 150) / 780) * 0.66);
      const middle = at((bedtime + wake) / 2);
      const angle = (i / count) * 2 * Math.PI;
      const thick = ((2 * Math.PI * reach * 0.5) / count) * 0.62;
      return {
        x: width / 2 + Math.sin(angle) * middle,
        y: height / 2 - Math.cos(angle) * middle,
        width: thick,
        length: at(wake) - at(bedtime),
        radius: thick / 2,
        turn: angle,
        strength: 1,
      };
    },
    sum: (days) => `${time(mean(days, (d) => d.asleep))} a night`,
  },
  {
    // A year of walking, mirrored like a sound.
    id: "steps",
    label: "Steps",
    color: "orange",
    place: ({ steps }, i, { width, height, days: { length: count } }) => ({
      x: ((i + 0.5) / count) * width,
      y: height / 2,
      width: (width / count) * 0.62,
      length: Math.min(1, steps / 17000) * height,
      radius: (width / count) * 0.31,
      strength: 1,
    }),
    sum: (days) => `${whole()(mean(days, (d) => d.steps))} steps a day`,
  },
  {
    // Thirteen rows of four weeks.
    id: "reading",
    label: "Reading",
    color: "blue",
    place: ({ reading }, i, { width, height, days }) => {
      const count = days.length;
      const across = count / 13;
      const cell = Math.min(width / across, (height * 0.97) / 13);
      return {
        x: width / 2 + ((i % across) - (across - 1) / 2) * cell,
        y: height / 2 + (Math.floor(i / across) - 6) * cell,
        width: cell * 0.86,
        length: cell * 0.86,
        radius: cell * 0.24,
        strength: reading && 0.3 + Math.min(1, reading / 60) * 0.7,
      };
    },
    sum: (days) => `${days.filter((d) => d.reading).length} days with a book`,
  },
  {
    // Seeds of a sunflower, which grow with the workout.
    id: "training",
    label: "Workouts",
    color: "green",
    place: ({ training }, i, { width, height, days }) => {
      const count = days.length;
      const reach = Math.min(width, height) / 2 - 14;
      const away = reach * Math.sqrt((count - i) / count);
      const size = reach / Math.sqrt(count);
      return dot(
        width / 2 + Math.cos(i * golden) * away,
        height / 2 + Math.sin(i * golden) * away,
        size * (training ? 0.75 + training / 90 : 0.5),
        training && 1,
      );
    },
    sum: (days) => `${days.filter((d) => d.training).length} workouts`,
  },
  {
    // Days stacked at their own rate, so the usual one stands tallest.
    id: "heart",
    label: "Heart",
    color: "pink",
    place: ({ heartRate }, i, { width, height, days }) => {
      const rates = days.map((day) => day.heartRate);
      const low = Math.min(...rates);
      const across = Math.max(...rates) - low + 1;
      const stack = (rate: number) => rates.filter((r) => r === rate).length;
      const tallest = Math.max(
        ...Array.from({ length: across }, (_, r) => stack(low + r)),
      );
      const column = Math.min(width / across, 56);
      const row = height / tallest;
      const below = rates.slice(0, i).filter((r) => r === heartRate).length;
      return {
        x: width / 2 + (heartRate - low - (across - 1) / 2) * column,
        y: height / 2 + (below - (stack(heartRate) - 1) / 2) * row,
        width: column * 0.84,
        length: row * 0.68,
        radius: row * 0.34,
        strength: 0.4 + 0.6 * (stack(heartRate) / tallest),
      };
    },
    sum: (days) => `${whole(" bpm")(mean(days, (d) => d.heartRate))} at rest`,
  },
];
const pause = 4600;

/** One set of days that falls into another shape for every part of a life. */
export function ShapesHero({ today, children }: HeroProps) {
  const [year] = useState(() => sampleYear(today));
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(() => !still());
  const stage = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const watcher = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      setSize({ width, height });
    });
    watcher.observe(stage.current!);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(
      () => setCurrent((current + 1) % shapes.length),
      pause,
    );
    return () => clearTimeout(timer);
  }, [playing, current]);

  // Half the year where a whole one would be too fine to see.
  const small = Math.min(size.width, 2 * size.height) < 700;
  const days = useMemo(() => (small ? year.slice(-182) : year), [small, year]);
  const shape = shapes[current]!;
  const bars = useMemo(
    () =>
      days.map((day, i) => ({
        turn: 0,
        ...shape.place(day, i, { ...size, days }),
      })),
    [days, shape, size],
  );
  useBars(stage, bars, size);
  return (
    <div className="shapes-hero">
      <h1>Your whole life in one place</h1>
      {children}
      <div data-color={shape.color}>
        <canvas ref={stage} aria-hidden="true" />
      </div>
      <p>{shape.sum(days)}</p>
      <Segmented
        aria-label="Measure"
        options={shapes.map(({ id, label }) => ({ value: id, label }))}
        value={shape.id}
        onValueChange={(id) => {
          setPlaying(false);
          setCurrent(shapes.findIndex((s) => s.id === id));
        }}
      />
    </div>
  );
}
