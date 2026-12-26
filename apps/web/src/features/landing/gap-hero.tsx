import { useState, type CSSProperties } from "react";
import { Segmented } from "@newfront/ui/components/segmented";
import { dayDate } from "@newfront/data/days";
import { mean } from "@newfront/data/statistics";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./gap-hero.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const longDay = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});

/** Two weeks of steps, some without a watch, and what those do to the average. */
export function GapHero({ today, children }: HeroProps) {
  const [days] = useState(() => sampleYear(today).slice(-14));
  const [off, setOff] = useState<number[]>([3, 4, 9]);
  const [as, setAs] = useState<"blank" | "zero">("zero");
  const highest = Math.max(...days.map(({ steps }) => steps));
  const worn = days.flatMap(({ steps }, i) => (off.includes(i) ? [] : [steps]));
  const zeros = as === "zero" ? off.map(() => 0) : [];
  const average = worn.length ? mean([...worn, ...zeros]) : 0;
  return (
    <div className="gap-hero">
      <div className="landing-claim">
        <h1>A forgotten watch isn’t a lazy day</h1>
        <div>
          <p>
            Planar leaves blank days out instead of calling them zero. Press a
            day to take the watch off.
          </p>
          <div className="landing-actions">
            {children}
            <Segmented
              aria-label="Days without the watch"
              options={[
                { value: "zero", label: "Count as zero" },
                { value: "blank", label: "Leave blank" },
              ]}
              value={as}
              onValueChange={setAs}
            />
          </div>
        </div>
      </div>
      <div
        className="gap-days"
        style={{ "--average": average / highest } as CSSProperties}
      >
        {days.map(({ day, steps }, i) => {
          const missing = off.includes(i);
          return (
            <button
              key={day}
              type="button"
              data-color="green"
              aria-pressed={!missing}
              aria-label={`${longDay.format(dayDate(day))}, ${missing ? "watch off" : whole(" steps")(steps)}`}
              data-off={missing ? as : undefined}
              style={{ "--steps": steps / highest } as CSSProperties}
              onClick={() =>
                setOff(missing ? off.filter((at) => at !== i) : [...off, i])
              }
            >
              <span>
                <i data-solid="" data-color="green" />
              </span>
              {weekday.format(dayDate(day))}
            </button>
          );
        })}
        <p className="gap-average" aria-live="polite">
          <span>{whole(" steps a day")(average)}</span>
        </p>
      </div>
    </div>
  );
}
