import { memo, useEffect, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { dayDate, shortDate } from "@newfront/data/days";
import { time, whole, type Format } from "@newfront/data/vitals";
import { smoothPath } from "@newfront/data/smooth-path";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { still } from "./still";
import "./landscape-hero.css";

/** The hills from the farthest to the nearest. */
const hills: {
  id: Exclude<keyof SampleDay, "day">;
  color: ItemColor;
  format: Format;
}[] = [
  { id: "asleep", color: "purple", format: time },
  { id: "heartRate", color: "pink", format: whole(" bpm") },
  { id: "steps", color: "orange", format: whole(" steps") },
  { id: "mood", color: "yellow", format: (v) => `Mood ${v.toFixed(1)}` },
  { id: "learning", color: "teal", format: (v) => `${time(v)} learning` },
  { id: "reading", color: "blue", format: (v) => `${time(v)} reading` },
];
const width = 1000;
const height = 500;
/** Days on either side that a height is averaged over, which turns readings into hills. */
const reach = 7;
const spacing = 4;

/** One height for every few days, as the average around it and as how high it stands. */
function heights(days: SampleDay[], id: (typeof hills)[number]["id"]) {
  const averages: number[] = [];
  for (let i = 0; i < days.length; i += spacing) {
    let sum = 0;
    let weights = 0;
    for (let by = -reach; by <= reach; by++) {
      const day = days[i + by];
      if (!day) continue;
      const weight = Math.cos((by / (reach + 1)) * (Math.PI / 2)) ** 2;
      sum += day[id] * weight;
      weights += weight;
    }
    averages.push(sum / weights);
  }
  const low = Math.min(...averages);
  const high = Math.max(...averages);
  return averages.map((value) => ({
    value,
    level: (value - low) / (high - low),
  }));
}
/** The least distance between two figures. */
const apart = 26;
const ridge = (hill: number, level: number) =>
  130 + hill * 58 - level * (74 + hill * 7);

type Range = ReturnType<typeof heights>[];
const Hills = memo(function Hills({ range }: { range: Range }) {
  return hills.map(({ id, color }, hill) => {
    const levels = range[hill]!;
    const path = smoothPath(
      levels.map(({ level }, i) => ({
        x: (i / (levels.length - 1)) * width,
        y: ridge(hill, level),
      })),
    );
    return (
      <g
        key={id}
        data-color={color}
        style={
          { "--near": hill / (hills.length - 1), "--i": hill } as CSSProperties
        }
      >
        <linearGradient id={`hill-${id}`} x2={0} y2={1}>
          <stop stopColor="var(--slope)" />
          <stop offset={1} stopColor="var(--foot)" />
        </linearGradient>
        <path d={`${path}V${height}H0Z`} fill={`url(#hill-${id})`} />
      </g>
    );
  });
});

/** Half a year as a landscape. The sun stands over one day, whose figures lie on the hills. */
export function LandscapeHero({ today, children }: HeroProps) {
  const [days] = useState(() => sampleYear(today).slice(-181));
  const [range] = useState(() => hills.map(({ id }) => heights(days, id)));
  const last = range[0]!.length - 1;
  const [chosen, setChosen] = useState(Math.round(last * 0.72));
  const [playing, setPlaying] = useState(() => !still());
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => setChosen((i) => (i >= last - 4 ? 4 : i + 1)),
      1400,
    );
    return () => clearInterval(timer);
  }, [playing, last]);
  const figures = hills.map((_, hill) => range[hill]![chosen]!);
  const tops = figures.map(({ level }, hill) => ridge(hill, level));
  // Figures keep their distance where a near hill hides the one behind it.
  for (let i = 1; i < tops.length; i++)
    tops[i] = Math.max(tops[i]!, tops[i - 1]! + apart);
  const sun = { top: (tops[0]! / height) * 100 + "%" };
  return (
    <div
      className="landscape-hero"
      style={{ "--at": chosen / last } as CSSProperties}
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const at = (event.clientX - box.left) / box.width;
        setPlaying(false);
        // Clear of the edges, where the figures would be cut off.
        setChosen(Math.round(Math.max(0.09, Math.min(0.91, at)) * last));
      }}
      onPointerLeave={() => setPlaying(!still())}
    >
      <div className="landing-hero">
        <h1>Your whole life in one place</h1>
        <p>
          Calendar, todos, habits, meals, workouts and sleep, together and
          private.
        </p>
        {children}
      </div>
      <div
        className="landscape"
        data-late={chosen > last * 0.6 || undefined}
        aria-hidden="true"
      >
        <div className="landscape-sun" data-color="yellow" style={sun} />
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
          <Hills range={range} />
        </svg>
        {/* Apart from the sun, so that a hill in front of it leaves it readable. */}
        <time style={sun}>
          {shortDate.format(dayDate(days[chosen * spacing]!.day))}
        </time>
        {hills.map(({ id, color, format }, hill) => (
          <span
            key={id}
            data-color={color}
            style={{ top: (tops[hill]! / height) * 100 + "%" }}
          >
            {format(figures[hill]!.value)}
          </span>
        ))}
      </div>
    </div>
  );
}
