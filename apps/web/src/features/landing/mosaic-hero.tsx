import { memo, useEffect, useState, type ReactNode } from "react";
import { sampleRandom, type ItemColor, duration } from "@newfront/domain";
import { dayDate, shortDate } from "@newfront/data/days";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { still } from "./still";
import "./mosaic-hero.css";

type Glyph = {
  color: ItemColor;
  /** Of the second color, for tiles that have one. */
  other: ItemColor;
  /** The value is that of the last day given, and earlier ones lead up to it. */
  draw: (days: SampleDay[]) => ReactNode;
  tell: (day: SampleDay) => string;
};
const part = (value: number, low: number, high: number) =>
  Math.max(0, Math.min(1, (value - low) / (high - low)));
const latest = (days: SampleDay[]) => days.at(-1)!;

/** Every measure has a shape of its own, which its value cuts to size. */
const glyphs: Glyph[] = [
  {
    // A moon that is full after a full night.
    color: "purple",
    other: "yellow",
    draw: (days) => (
      <>
        <circle className="shape" cx={50} cy={50} r={36} />
        <circle
          className="ground"
          cx={50}
          cy={50}
          r={36}
          style={{
            transform: `translate(${20 + part(latest(days).asleep, 330, 540) * 56}px, ${-12 - part(latest(days).asleep, 330, 540) * 22}px)`,
          }}
        />
      </>
    ),
    tell: (day) => `Slept ${duration(day.asleep)}`,
  },
  {
    // Five days as stairs.
    color: "orange",
    other: "pink",
    draw: (days) =>
      days.slice(-5).map((day, i) => (
        <rect
          key={i}
          className={i % 2 ? "second" : "shape"}
          x={i * 20}
          width={20.4}
          height={100}
          style={{
            transform: `translateY(${100 - 14 - part(day.steps, 1000, 15000) * 80}px)`,
          }}
        />
      )),
    tell: (day) => whole(" steps")(day.steps),
  },
  {
    // Ripples from a corner, as wide as the time spent.
    color: "blue",
    other: "teal",
    draw: (days) =>
      [1, 0.68, 0.36].map((share, i) => (
        <circle
          key={share}
          className={["shape", "second", "ground"][i]}
          cx={0}
          cy={100}
          r={100}
          style={{
            transform: `scale(${share * (0.3 + part(latest(days).reading, 0, 60) * 0.7)})`,
            transformOrigin: "0 100px",
          }}
        />
      )),
    tell: (day) =>
      day.reading ? `Read for ${duration(day.reading)}` : "No reading",
  },
  {
    // A clock face filled by the time learned.
    color: "teal",
    other: "orange",
    draw: (days) => (
      <>
        <circle className="second" cx={50} cy={50} r={36} />
        <circle
          className="pie"
          cx={50}
          cy={50}
          r={18}
          pathLength={100}
          style={{
            strokeDasharray: `${part(latest(days).learning, 0, 120) * 100} 100`,
          }}
        />
      </>
    ),
    tell: (day) =>
      day.learning ? `Learned for ${duration(day.learning)}` : "No learning",
  },
  {
    // A half circle that lies like a smile on good days and tips over on others.
    color: "pink",
    other: "yellow",
    draw: (days) => (
      <path
        className="shape"
        d="M0,50A50,50 0 0 0 100,50Z"
        style={{
          transform: `rotate(${(5 - latest(days).mood) * 45}deg)`,
          transformOrigin: "50px 50px",
        }}
      />
    ),
    tell: (day) => `Mood ${day.mood} of 5`,
  },
  {
    // A ring for each of the last four days with meditation.
    color: "green",
    other: "yellow",
    draw: (days) =>
      days
        .slice(-4)
        .map((day, i) => (
          <circle
            key={i}
            className="line"
            cx={50}
            cy={50}
            r={8 + i * 11}
            style={{ opacity: day.meditation ? 1 : 0.16 }}
          />
        )),
    tell: (day) => (day.meditation ? "Meditated" : "No meditation"),
  },
  {
    // A dumbbell as heavy as the workout was long.
    color: "yellow",
    other: "purple",
    draw: (days) => {
      const weight = 0.34 + part(latest(days).training, 0, 90) * 0.66;
      return (
        <>
          <rect className="second" x={0} y={44} width={100} height={12} />
          {[0, 100].map((x) => (
            <circle
              key={x}
              className="shape"
              cx={x}
              cy={50}
              r={48}
              style={{
                transform: `scale(${weight})`,
                transformOrigin: `${x}px 50px`,
              }}
            />
          ))}
        </>
      );
    },
    tell: (day) =>
      day.training ? `Trained for ${duration(day.training)}` : "Rest day",
  },
  {
    // A beat as tall as the resting heart rate.
    color: "pink",
    other: "blue",
    draw: (days) => (
      <path
        className="shape"
        d="M0,100L25,0L50,100L75,0L100,100Z"
        style={{
          transform: `scaleY(${0.25 + part(latest(days).heartRate, 48, 64) * 0.7})`,
          transformOrigin: "0 100px",
        }}
      />
    ),
    tell: (day) => `Resting at ${day.heartRate} bpm`,
  },
];
const looks = ["soft", "solid", "soft", "duo", "solid"] as const;

const Tile = memo(function Tile({
  index,
  days,
  onTell,
}: {
  index: number;
  days: SampleDay[];
  onTell: (text: string) => void;
}) {
  const { color, other, draw, tell } =
    glyphs[(index * 3 + Math.floor(index / 8)) % glyphs.length]!;
  return (
    <svg
      viewBox="0 0 100 100"
      data-color={color}
      data-look={looks[(index * 2 + Math.floor(index / 5)) % looks.length]}
      onPointerEnter={() =>
        onTell(
          `${tell(latest(days))} on ${shortDate.format(dayDate(latest(days).day))}`,
        )
      }
    >
      <g data-color={other} className="other">
        <g>{draw(days)}</g>
      </g>
    </svg>
  );
});

/** As many as the widest layout has. Smaller ones leave the last away. */
const count = 14 * 7 - 8 * 3;
const run = 5;

/** Tiles cut to shape by single days, which keep giving way to other days. */
export function MosaicHero({ today, children }: HeroProps) {
  const [days] = useState(() => sampleYear(today));
  const [shown, setShown] = useState(() => {
    const random = sampleRandom(3);
    return Array.from(
      { length: count },
      () => run + Math.floor(random() * (days.length - run)),
    );
  });
  const [told, setTold] = useState<string>();
  useEffect(() => {
    if (still()) return;
    const any = (below: number) => Math.floor(Math.random() * below);
    const timer = setInterval(
      () =>
        setShown((shown) =>
          shown.with(any(count), run + any(days.length - run)),
        ),
      320,
    );
    return () => clearInterval(timer);
  }, [days]);
  const [windows] = useState(() =>
    days.map((_, i) => days.slice(Math.max(0, i - run + 1), i + 1)),
  );
  return (
    <div className="mosaic-hero" onPointerLeave={() => setTold(undefined)}>
      <div onPointerEnter={() => setTold(undefined)}>
        <h1>Your whole life in one place</h1>
        <p>
          {told ?? "Each shape is the sleep, steps, habits or mood of one day."}
        </p>
        {children}
      </div>
      {shown.map((day, i) => (
        <Tile key={i} index={i} days={windows[day]!} onTell={setTold} />
      ))}
    </div>
  );
}
