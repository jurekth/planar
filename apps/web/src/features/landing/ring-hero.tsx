import { memo, useEffect, useState, type CSSProperties } from "react";
import { dayDate, shortDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { still } from "./still";
import "./ring-hero.css";

const month = new Intl.DateTimeFormat("en-US", { month: "short" });
/** Left open at the top, where the year ends and begins. */
const gap = 8;
const turnOf = (i: number, count: number) =>
  gap / 2 + ((i + 0.5) / count) * (360 - gap);

/** Turns over what would stand on its head in the lower half. */
const upright = (turn: number) =>
  turn > 90 && turn < 270 ? "rotate(180 0 -48.6)" : undefined;

/** Distances from the middle, out of 100. */
const nightAt = (minute: number) => 52 + ((minute + 150) / 800) * 15;
const habits = [
  { id: "meditation", color: "teal", at: 71, full: 1 },
  { id: "reading", color: "blue", at: 73.6, full: 60 },
  { id: "learning", color: "pink", at: 76.2, full: 90 },
] as const;
const stepsFrom = 80;
const stepsTo = (steps: number) => stepsFrom + 1 + (steps / 20000) * 19;

/** A night, the habits and the steps of each day on one ray. */
const Rays = memo(function Rays({ days }: { days: SampleDay[] }) {
  return days.map((day, i) => (
    <g key={day.day} transform={`rotate(${turnOf(i, days.length)})`}>
      <g className="ray" style={{ "--i": i } as CSSProperties}>
        <line
          data-color="purple"
          y1={-nightAt(day.bedtime)}
          y2={-nightAt(day.wake)}
        />
        {habits.map(
          ({ id, color, at, full }) =>
            day[id] > 0 && (
              <circle
                key={id}
                data-color={color}
                cy={-at}
                r={0.35 + Math.min(1, day[id] / full) * 0.6}
              />
            ),
        )}
        <line
          data-color="orange"
          data-soft={!day.training || undefined}
          y1={-stepsFrom}
          y2={-stepsTo(day.steps)}
        />
      </g>
      {day.day.endsWith("-01") && (
        <text y={-48} transform={upright(turnOf(i, days.length))}>
          {month.format(dayDate(day.day))}
        </text>
      )}
    </g>
  ));
});

/** The claim inside a year in which every day is a ray. A hand goes round and reads them. */
export function RingHero({ today, children }: HeroProps) {
  const [days] = useState(() => sampleYear(today));
  const [chosen, setChosen] = useState(days.length - 1);
  const [playing, setPlaying] = useState(() => !still());
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => setChosen((i) => (i + 1) % days.length),
      240,
    );
    return () => clearInterval(timer);
  }, [playing, days]);
  const day = days[chosen]!;
  return (
    <div
      className="ring-hero"
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - box.left - box.width / 2;
        const y = event.clientY - box.top - box.height / 2;
        const turn = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
        const i = Math.floor(((turn - gap / 2) / (360 - gap)) * days.length);
        setPlaying(false);
        setChosen(Math.max(0, Math.min(days.length - 1, i)));
      }}
      onPointerLeave={() => setPlaying(!still())}
    >
      <svg viewBox="-100 -100 200 200" aria-hidden="true">
        <Rays days={days} />
        <line
          className="ring-hand"
          y1={-50.5}
          y2={-100}
          transform={`rotate(${turnOf(chosen, days.length)})`}
        />
      </svg>
      <div>
        <h1>Your whole life in one place</h1>
        <p aria-hidden="true">
          <strong>{shortDate.format(dayDate(day.day))}</strong>
          <span data-color="purple">{time(day.asleep)}</span>
          <span data-color="orange">{whole(" steps")(day.steps)}</span>
        </p>
        {children}
      </div>
    </div>
  );
}
