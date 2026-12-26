import { useMemo, useState, type CSSProperties } from "react";
import { dayDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./barcode-hero.css";

const longDay = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const shown = 182;

/** Half a year as one barcode, whose bars are as wide as its days were long on steps. */
export function BarcodeHero({ today, children }: HeroProps) {
  const [days] = useState(() => sampleYear(today).slice(-shown));
  const [at, setAt] = useState(131);
  /** Where every day begins and ends across the code, from 0 to 1. */
  const spans = useMemo(() => {
    const widths = days.map(({ steps }) => 2600 + steps);
    const all = widths.reduce((sum, width) => sum + width, 0);
    let from = 0;
    return widths.map((width) => {
      const span = { from: from / all, width: width / all };
      from += width;
      return span;
    });
  }, [days]);
  const day = days[at]!;
  const { from, width } = spans[at]!;
  const pick = (share: number) =>
    setAt(
      Math.max(
        0,
        spans.findLastIndex(({ from }) => from <= share),
      ),
    );
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Scan yourself</h1>
        <div>
          <p>
            Six months of you, with a wider bar for every longer walk. Run the
            scanner over them to look up a day.
          </p>
          {children}
        </div>
      </div>
      <div className="barcode">
        <div
          className="barcode-bars"
          style={{ "--at": from + width / 2 } as CSSProperties}
          onPointerMove={(event) => {
            const { left, width } = event.currentTarget.getBoundingClientRect();
            pick((event.clientX - left) / width);
          }}
          onPointerDown={(event) => {
            const { left, width } = event.currentTarget.getBoundingClientRect();
            pick((event.clientX - left) / width);
          }}
        >
          <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
            {spans.map(({ from, width }, i) => (
              <rect
                key={days[i]!.day}
                x={from}
                width={width * 0.62}
                height={1}
              />
            ))}
          </svg>
          <b aria-hidden="true" />
          <input
            type="range"
            aria-label="Day"
            aria-valuetext={longDay.format(dayDate(day.day))}
            min={0}
            max={shown - 1}
            value={at}
            onChange={(event) => setAt(event.currentTarget.valueAsNumber)}
          />
        </div>
        <p className="barcode-text">
          <strong>{longDay.format(dayDate(day.day))}</strong>
          <span>{time(day.asleep)} asleep</span>
          <span>{whole(" steps")(day.steps)}</span>
          <span>{day.heartRate} bpm</span>
        </p>
      </div>
    </div>
  );
}
