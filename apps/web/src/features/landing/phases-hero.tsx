import { useState } from "react";
import { dayDate, shortDate } from "@newfront/data/days";
import { time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./phases-hero.css";

const [dark, full] = [5 * 60, 8 * 60];
const litOf = (asleep: number) =>
  Math.max(0, Math.min(1, (asleep - dark) / (full - dark)));

/** The lit part of a moon that is waxing, from none to all of it. */
function Moon({ lit }: { lit: number }) {
  const inner = Math.abs(1 - 2 * lit) * 50;
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="50" />
      <path
        d={`M0,-50 A50,50 0 0 1 0,50 A${inner},50 0 0 ${lit > 0.5 ? 1 : 0} 0,-50`}
      />
    </svg>
  );
}

/** Four weeks of nights as moons, which are full after eight hours. */
export function PhasesHero({ today, children }: HeroProps) {
  const [nights] = useState(() => sampleYear(today).slice(-28));
  const [at, setAt] = useState(27);
  const count = nights.filter(({ asleep }) => asleep >= full).length;
  const { day, asleep } = nights[at]!;
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>
          You had {count || "no"} full moon{count === 1 ? "" : "s"} last month
        </h1>
        <p>
          Eight hours of sleep make a full one, and five leave it dark. The real
          moon only manages one a month.
        </p>
        {children}
      </div>
      <div className="hero-stage phases" data-solid="" data-color="purple">
        <p aria-live="polite">
          <strong>{time(asleep)}</strong>
          <span>{shortDate.format(dayDate(day))}</span>
        </p>
        <div>
          {nights.map(({ day, asleep }, i) => (
            <button
              key={day}
              type="button"
              aria-label={`${shortDate.format(dayDate(day))}, ${time(asleep)}`}
              aria-pressed={i === at}
              onPointerEnter={() => setAt(i)}
              onFocus={() => setAt(i)}
              onClick={() => setAt(i)}
            >
              <Moon lit={litOf(asleep)} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
