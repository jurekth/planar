import { useState, type CSSProperties, type ReactNode } from "react";
import { sampleRandom } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { dayDate } from "@newfront/data/days";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./museum-hero.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const fullDay = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
});
type Painting = {
  title: (weekend: boolean) => string;
  /** What it is made of, as a plaque would say. */
  made: (day: SampleDay) => string;
  width: number;
  height: number;
  paint: (day: SampleDay) => ReactNode;
};
/** The same day always paints the same picture. */
const seed = (day: SampleDay) => dayDate(day.day).getTime() / 3_600_000;
const fill = (color: string) => ({ "data-color": color, className: "paint" });

const paintings: Painting[] = [
  {
    title: () => "Night",
    made: (day) => `${time(day.asleep)} of sleep on cotton`,
    width: 300,
    height: 400,
    // Fields of color, the deepest as high as the night was long.
    paint: (day) => {
      const deep = 80 + (day.asleep - 300) * 0.62;
      return (
        <>
          <rect width="300" height="400" {...fill("purple")} />
          <rect x="22" y="22" width="256" height={deep} rx="7" fill="#1d1a4a" />
          <rect
            x="22"
            y={deep + 38}
            width="256"
            height={400 - deep - 60}
            rx="7"
            {...fill("orange")}
          />
        </>
      );
    },
  },
  {
    title: (weekend) =>
      weekend ? "Walk to nowhere in particular" : "Walk to work and back",
    made: (day) => `${whole(" steps")(day.steps)} on pavement`,
    width: 480,
    height: 340,
    // A drop for every hundred steps.
    paint: (day) => {
      const random = sampleRandom(seed(day));
      return (
        <>
          <rect width="480" height="340" fill="#f3ead7" />
          {Array.from({ length: Math.round(day.steps / 100) }, (_, i) => {
            const along = random();
            const x = along * 480;
            const y =
              170 +
              Math.sin(along * 7 + 1) * 80 +
              (random() - 0.5) * 190 * random();
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={4 + random() ** 3 * 34}
                {...fill(
                  ["green", "teal", "yellow", "green", "blue"][
                    Math.floor(random() * 5)
                  ]!,
                )}
              />
            );
          })}
        </>
      );
    },
  },
  {
    title: () => "Portrait of a mood",
    made: (day) =>
      `${["", "Awful", "Meh", "Fine", "Good", "Great"][day.mood]}, unvarnished`,
    width: 300,
    height: 300,
    // One shape cut from paper, brighter and rounder the better the day.
    paint: (day) => {
      const points = Array.from({ length: 24 }, (_, i) => {
        const far = i % 2 ? 70 + day.mood * 13 : 142;
        const angle = (i / 24) * 2 * Math.PI;
        return `${150 + Math.cos(angle) * far * 0.92},${150 + Math.sin(angle) * far * 0.92}`;
      });
      return (
        <>
          <rect width="300" height="300" {...fill("pink")} />
          <polygon points={points.join(" ")} {...fill("yellow")} />
        </>
      );
    },
  },
  {
    title: (weekend) =>
      weekend ? "Composition without meetings" : "Composition with meetings",
    made: (day) => `Out of bed at ${clock(day.wake)}, oil and coffee`,
    width: 330,
    height: 400,
    // A calendar, taken seriously.
    paint: (day) => {
      const random = sampleRandom(seed(day) + 1);
      const x = 90 + random() * 110;
      const y = 90 + random() * 120;
      const y2 = y + 70 + random() * 90;
      return (
        <>
          <rect width="330" height="400" fill="#161618" />
          <rect width={x - 7} height={y - 7} fill="#f5f2ea" />
          <rect x={x + 7} width={330} height={y2 - 7} {...fill("blue")} />
          <rect y={y + 7} width={x - 7} height={400} {...fill("yellow")} />
          <rect x={x + 7} y={y2 + 7} width={74} height={300} fill="#f5f2ea" />
          <rect
            x={x + 95}
            y={y2 + 7}
            width={300}
            height={300}
            {...fill("orange")}
          />
        </>
      );
    },
  },
];

/** A day's numbers, painted, framed and hung. */
export function MuseumHero({ today, children }: HeroProps) {
  const [year] = useState(() => sampleYear(today));
  const [ago, setAgo] = useState(3);
  const day = year.at(-ago)!;
  const date = dayDate(day.day);
  const weekend = [0, 6].includes(date.getDay());
  return (
    <div className="museum-hero">
      <div className="museum-wall">
        <ul key={day.day}>
          {paintings.map(
            ({ title: titleOf, made, width, height, paint }, i) => {
              const title = titleOf(weekend);
              return (
                <li
                  key={title}
                  style={{ "--wide": width, "--i": i } as CSSProperties}
                >
                  <svg
                    viewBox={`0 0 ${width} ${height}`}
                    role="img"
                    aria-label={title}
                  >
                    {paint(day)}
                  </svg>
                  <p>
                    <strong>{title}</strong>
                    {made(day)}
                  </p>
                </li>
              );
            },
          )}
        </ul>
      </div>
      <div className="museum-foot">
        <h1>An ordinary {weekday.format(date)}, now on show</h1>
        <div>
          <p>
            {fullDay.format(date)}. Someone lived it and Planar kept it. Free
            entry, every day of the week.
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setAgo((ago) => (ago + 37) % 363 || 1)}
            >
              Hang another day
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
