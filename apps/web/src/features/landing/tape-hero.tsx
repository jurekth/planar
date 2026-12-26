import { useState, type CSSProperties } from "react";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./tape-hero.css";

const sum = (days: SampleDay[], of: (day: SampleDay) => number) =>
  days.reduce((total, day) => total + of(day), 0);

/** A measuring tape with a day to every mark, to pull out as far as one likes. */
export function TapeHero({ today, children }: HeroProps) {
  const [year] = useState(() => sampleYear(today));
  const [length, setLength] = useState(196);
  const days = year.slice(-length);
  const facts = [
    [`${whole()(sum(days, (day) => day.asleep) / 60)} h`, "asleep"],
    [whole()(sum(days, (day) => day.steps)), "steps"],
    [String(days.filter((day) => day.training).length), "workouts"],
    [`${whole()(sum(days, (day) => day.reading) / 60)} h`, "of reading"],
  ];
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Measure any stretch of your life</h1>
        <div>
          <p>Pull the tape. Every mark on it is one day you recorded.</p>
          {children}
        </div>
      </div>
      <div className="hero-stage tape" data-solid="" data-color="blue">
        <dl aria-live="polite">
          {facts.map(([value, name]) => (
            <div key={name}>
              <dd>{value}</dd>
              <dt>{name}</dt>
            </div>
          ))}
        </dl>
        <div
          className="tape-measure"
          style={{ "--share": length / year.length } as CSSProperties}
        >
          <output>
            <strong>{length}</strong>
            {length === 1 ? "day" : "days"}
          </output>
          <div className="tape-run">
            <div className="tape-strip">
              <div className="tape-marks" aria-hidden="true">
                {Array.from({ length: 13 }, (_, i) => (
                  <span
                    key={i}
                    style={{ "--at": (i * 28) / year.length } as CSSProperties}
                  >
                    {i * 28 || ""}
                  </span>
                ))}
              </div>
            </div>
            <input
              type="range"
              aria-label="Days back from today"
              aria-valuetext={`${length} days`}
              min={1}
              max={year.length}
              value={length}
              onChange={(event) => setLength(event.currentTarget.valueAsNumber)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
