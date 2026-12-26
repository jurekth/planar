import { useState, type CSSProperties } from "react";
import { Slider } from "@newfront/ui/components/slider";
import { mean } from "@newfront/data/statistics";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./average-hero.css";

/** The share of the average that both of a day's numbers are away from it, at most. */
const widest = 0.4;

/** Every day of a year around the average one, which none of them was. */
export function AverageHero({ today, children }: HeroProps) {
  const [{ asleep, steps, days, none }] = useState(() => {
    const year = sampleYear(today);
    const asleep = mean(year.map((day) => day.asleep));
    const steps = mean(year.map((day) => day.steps));
    const days = year.map((day) => {
      const across = day.asleep / asleep - 1;
      const up = day.steps / steps - 1;
      return {
        day: day.day,
        across,
        up,
        off: Math.max(Math.abs(across), Math.abs(up)),
      };
    });
    // The most that can be allowed before any day counts as average.
    const nearest = Math.min(...days.map(({ off }) => off));
    return {
      asleep,
      steps,
      days,
      none: Math.max(0.5, Math.floor(nearest * 200) / 2),
    };
  });
  const [percent, setPercent] = useState(none);
  const inside = days.filter(({ off }) => off <= percent / 100).length;
  return (
    <div className="average-hero">
      <div className="average-text">
        <div className="landing-claim">
          <h1>You’ve never had an average day</h1>
          <p>
            On average you slept {time(asleep)} and walked{" "}
            {whole(" steps")(steps)}. Not one day of this sample year was that.
            Planar shows you the days too.
          </p>
          {children}
        </div>
        <div className="average-control">
          <p aria-live="polite">
            <strong>{inside}</strong> of {days.length} days came within{" "}
            {percent}% of average
          </p>
          <Slider
            aria-label="How close counts as average"
            value={percent}
            onValueChange={setPercent}
            min={0.5}
            max={widest * 100}
            step={0.5}
            text={(value) => `${value}%`}
          />
        </div>
      </div>
      <div
        className="average-days"
        aria-hidden="true"
        style={{ "--near": percent / 100 } as CSSProperties}
      >
        <b data-color="pink" />
        {days.map(({ day, across, up, off }) => (
          <i
            key={day}
            data-color="pink"
            data-in={off <= percent / 100 ? "" : undefined}
            style={{ "--across": across, "--up": up } as CSSProperties}
          />
        ))}
        <span>More steps</span>
        <span>More sleep</span>
      </div>
    </div>
  );
}
