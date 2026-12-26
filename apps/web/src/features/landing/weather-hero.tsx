import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { dayDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./weather-hero.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
/** The sky for each mood from 1 to 5. */
const skies: { name: string; color: ItemColor }[] = [
  { name: "Storm", color: "gray" },
  { name: "Rain", color: "blue" },
  { name: "Overcast", color: "teal" },
  { name: "Fair", color: "orange" },
  { name: "Sunshine", color: "yellow" },
];

/** A week of moods as weather, with the sun as high as the day was good. */
export function WeatherHero({ today, children }: HeroProps) {
  const [year] = useState(() => sampleYear(today));
  const [ago, setAgo] = useState(0);
  const days = year.slice(year.length - 7 * (ago + 1), year.length - 7 * ago);
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>You have weather too</h1>
        <div>
          <p>
            Rate the day from 1 to 5. After two weeks, Planar can tell what
            tends to bring the rain.
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setAgo((ago + 1) % 52)}
            >
              Week before
            </Button>
          </div>
        </div>
      </div>
      <ol className="weather">
        {days.map(({ day, mood, asleep, steps }, i) => {
          const { name, color } = skies[mood - 1]!;
          return (
            <li
              key={i}
              data-solid=""
              data-color={color}
              style={{ "--mood": mood, "--i": i } as CSSProperties}
            >
              <i aria-hidden="true" />
              <strong>{weekday.format(dayDate(day))}</strong>
              <p>
                <b>{name}</b>
                <span>{time(asleep)} asleep</span>
                <span>{whole(" steps")(steps)}</span>
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
