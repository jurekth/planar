import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./abacus-hero.css";

const beads = 7;
const rods: {
  name: string;
  color: ItemColor;
  on: (day: SampleDay) => boolean;
}[] = [
  { name: "Slept 7 hours", color: "purple", on: (day) => day.asleep >= 420 },
  { name: "Walked 7,000", color: "teal", on: (day) => day.steps >= 7000 },
  { name: "Trained", color: "orange", on: (day) => day.training > 0 },
  { name: "Read", color: "blue", on: (day) => day.reading > 0 },
  { name: "Meditated", color: "pink", on: (day) => day.meditation > 0 },
];

/** A week on an abacus: a rod for each habit and a bead for each day. */
export function AbacusHero({ today, children }: HeroProps) {
  const [counts, setCounts] = useState(() => {
    const week = sampleYear(today).slice(-beads);
    return rods.map(({ on }) => week.filter(on).length);
  });
  const total = counts.reduce((sum, count) => sum + count, 0);
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Count on yourself</h1>
        <div>
          <p aria-live="polite">
            Five habits, seven days, and {total} times this week you did what
            you said you would. Slide a bead for the next one.
          </p>
          {children}
        </div>
      </div>
      <div className="abacus">
        {rods.map(({ name, color }, rod) => {
          const count = counts[rod]!;
          return (
            <div
              key={name}
              className="abacus-rod"
              data-color={color}
              role="group"
              aria-label={`${name}: ${count} of ${beads} days`}
            >
              <span>{name}</span>
              <div>
                {Array.from({ length: beads }, (_, i) => {
                  const done = i < count;
                  return (
                    <button
                      key={i}
                      type="button"
                      data-solid=""
                      data-color={color}
                      data-done={done ? "" : undefined}
                      style={{ "--i": i } as CSSProperties}
                      aria-label={done ? `Back to ${i} days` : `${i + 1} days`}
                      onClick={() =>
                        setCounts(counts.with(rod, done ? i : i + 1))
                      }
                    />
                  );
                })}
              </div>
              <b>{count}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}
