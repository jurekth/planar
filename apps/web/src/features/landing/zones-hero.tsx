import { useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { Slider } from "@newfront/ui/components/slider";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./zones-hero.css";

/** Cities by how many hours their clocks are off from Zurich's in winter. */
const cities = [
  { off: -9, name: "San Francisco" },
  { off: -7, name: "Chicago" },
  { off: -6, name: "New York" },
  { off: -4, name: "Rio" },
  { off: -1, name: "London" },
  { off: 0, name: "Nowhere" },
  { off: 1, name: "Athens" },
  { off: 3, name: "Dubai" },
  { off: 6, name: "Bangkok" },
  { off: 8, name: "Tokyo" },
  { off: 10, name: "Sydney" },
];
const pace = 420;
const colorAt = (hour: number): ItemColor =>
  hour < 7 || hour >= 23
    ? "purple"
    : hour < 12
      ? "yellow"
      : hour < 18
        ? "orange"
        : "pink";

/** Days of travel are longer or shorter than 24 hours, which daily totals ignore. */
export function ZonesHero({ children }: HeroProps) {
  const [at, setAt] = useState(0);
  const { off, name } = cities[at]!;
  const length = 24 - off;
  // Clocks turn along the way, between getting up and going to bed.
  const hours = Array.from({ length }, (_, i) =>
    Math.round(i + off * Math.max(0, Math.min(1, (i - 9) / (length - 14)))),
  );
  const walked = whole(" steps")(pace * length);
  const story =
    off === 0
      ? "Fly somewhere and that changes, but a daily total never says so."
      : off < 0
        ? `Fly west and the day grows. At your usual pace that’s ${walked}, a record that isn’t one.`
        : `Fly east and the day shrinks. At your usual pace that’s ${walked}, a lazy day that wasn’t.`;
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>
          {length === 24
            ? "Stay home and get 24 hours"
            : `Your Tuesday had ${length} hours`}
        </h1>
        <div>
          <p>{story}</p>
          {children}
        </div>
      </div>
      <div className="zones">
        <div
          className="zones-hours"
          role="img"
          aria-label={`A day with ${length} hours`}
        >
          {hours.map((hour, i) => (
            <i key={i} data-solid="" data-color={colorAt(hour)}>
              {i % 3 === 0 && <b>{i}</b>}
            </i>
          ))}
        </div>
        <div className="zones-foot">
          <p>
            Zurich to <strong>{name}</strong>
          </p>
          <Slider
            aria-label="Destination"
            value={at}
            onValueChange={setAt}
            min={0}
            max={cities.length - 1}
            step={1}
            text={(value) => cities[value]!.name}
          />
          <p>
            <strong>
              {off === 0 ? "24" : `24 ${off < 0 ? "+" : "−"} ${Math.abs(off)}`}
            </strong>{" "}
            hours
          </p>
        </div>
      </div>
    </div>
  );
}
