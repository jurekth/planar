import { useRef, useState } from "react";
import { dayDate, shortDate } from "@newfront/data/days";
import { mean } from "@newfront/data/statistics";
import { time, whole, type Format } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { useSize } from "./stage";
import "./concept.css";
import "./stock-hero.css";

const papers: {
  ticker: string;
  name: string;
  of: (day: SampleDay) => number;
  format: Format;
}[] = [
  { ticker: "SLP", name: "Sleep", of: (day) => day.asleep, format: time },
  { ticker: "STP", name: "Steps", of: (day) => day.steps, format: whole() },
  { ticker: "READ", name: "Reading", of: (day) => day.reading, format: time },
  { ticker: "GYM", name: "Training", of: (day) => day.training, format: time },
  {
    ticker: "MOOD",
    name: "Mood",
    of: (day) => day.mood,
    format: (value) => value.toFixed(2),
  },
];
const weeks = 26;
/** Days in each average, long enough that one lazy Sunday isn't a crash. */
const span = 14;

/** A person's half year as shares, with a chart that fills the floor. */
export function StockHero({ today, children }: HeroProps) {
  const [year] = useState(() => sampleYear(today));
  const [chosen, setChosen] = useState(1);
  const [at, setAt] = useState<number>();
  const chart = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(chart);
  const { name, of, format } = papers[chosen]!;
  const points = Array.from({ length: weeks }, (_, i) => {
    const end = year.length - (weeks - 1 - i) * 7;
    return {
      day: year[end - 1]!.day,
      value: mean(year.slice(end - span, end).map(of)),
    };
  });
  const values = points.map(({ value }) => value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const x = (i: number) => (i / (weeks - 1)) * width;
  const y = (value: number) =>
    height * (0.74 - ((value - low) / (high - low)) * 0.64);
  const shown = points[at ?? weeks - 1]!;
  const start = points[0]!;
  const change = (shown.value / start.value - 1) * 100;
  const up = change >= 0;
  return (
    <div className="hero-full stock" data-color={up ? "green" : "pink"}>
      <div className="stock-top">
        <div className="landing-claim">
          <h1>The one stock you can trade on inside information</h1>
          <p>
            It’s you. No one else can buy in, and no one else sees the chart.
          </p>
          {children}
        </div>
        <div className="stock-price">
          <p>
            {name}, {shortDate.format(dayDate(shown.day))}
          </p>
          <strong>{format(shown.value)}</strong>
          <b>
            {up ? "▲" : "▼"} {Math.abs(change).toFixed(1)}% since{" "}
            {shortDate.format(dayDate(start.day))}
          </b>
        </div>
      </div>
      <div
        className="stock-chart"
        ref={chart}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const share = (event.clientX - box.left) / box.width;
          setAt(
            Math.max(0, Math.min(weeks - 1, Math.round(share * (weeks - 1)))),
          );
        }}
        onPointerLeave={() => setAt(undefined)}
      >
        <svg aria-hidden="true">
          <defs>
            <linearGradient id="stock-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" />
              <stop offset="1" />
            </linearGradient>
          </defs>
          <polygon
            points={[
              `0,${height}`,
              ...points.map(({ value }, i) => `${x(i)},${y(value)}`),
              `${width},${height}`,
            ].join(" ")}
          />
          {at !== undefined && <circle cx={x(at)} cy={y(shown.value)} r="13" />}
        </svg>
      </div>
      <div className="stock-papers" role="group" aria-label="Measure">
        {papers.map(({ ticker, name }, i) => (
          <button
            key={ticker}
            type="button"
            aria-label={name}
            aria-pressed={i === chosen}
            onClick={() => setChosen(i)}
          >
            {ticker}
          </button>
        ))}
      </div>
    </div>
  );
}
