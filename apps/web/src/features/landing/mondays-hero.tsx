import { useState, type CSSProperties } from "react";
import { dayDate } from "@newfront/data/days";
import { deviation, mean } from "@newfront/data/statistics";
import { clock, time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./mondays-hero.css";

const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
/** From nine in the evening to eleven the next morning. */
const from = -180;
const to = 660;
const place = (minute: number) => (minute - from) / (to - from);
const ticks = [-180, 0, 180, 360, 540];

/** Every night before the same weekday, one above the other. */
export function MondaysHero({ today, children }: HeroProps) {
  const [year] = useState(() => sampleYear(today));
  const [at, setAt] = useState(0);
  const nights = year.filter(
    ({ day }) => (dayDate(day).getDay() + 6) % 7 === at,
  );
  const wakes = nights.map(({ wake }) => wake);
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>All your {weekdays[at]}s at once</h1>
        <p aria-live="polite">
          {nights.length} nights, one line each. You get up around{" "}
          {clock(Math.round(mean(wakes)))}, give or take{" "}
          {time(deviation(wakes))}.
        </p>
        <div className="mondays-days" role="group" aria-label="Weekday">
          {weekdays.map((name, i) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              aria-pressed={i === at}
              onClick={() => setAt(i)}
            >
              {name.slice(0, 2)}
            </button>
          ))}
        </div>
        {children}
      </div>
      <div className="hero-stage mondays" data-solid="" data-color="purple">
        <div aria-hidden="true">
          {nights.map(({ bedtime, wake }, i) => (
            <i
              key={i}
              style={
                {
                  "--from": place(bedtime),
                  "--to": place(wake),
                  "--i": i,
                } as CSSProperties
              }
            />
          ))}
          <b style={{ "--at": place(mean(wakes)) } as CSSProperties} />
        </div>
        <p aria-hidden="true">
          {ticks.map((tick) => (
            <span key={tick} style={{ "--at": place(tick) } as CSSProperties}>
              {clock((tick + 1440) % 1440).replace(":00", "")}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
