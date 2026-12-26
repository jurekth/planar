import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Slider } from "@newfront/ui/components/slider";
import { mean } from "@newfront/data/statistics";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./axis-hero.css";

/** The same two weeks with an axis that can start anywhere, and what it makes of them. */
export function AxisHero({ today, children }: HeroProps) {
  const [weeks] = useState(() => {
    const year = sampleYear(today);
    const week = (ago: number) =>
      mean(
        year
          .slice(year.length - 7 * (ago + 1), year.length - 7 * ago)
          .map(({ steps }) => steps),
      );
    // Two weeks in a row that hardly differ, but do go up.
    const ago = Array.from({ length: 51 }, (_, i) => i).find((i) => {
      const rise = week(i) / week(i + 1) - 1;
      return rise > 0.02 && rise < 0.06;
    })!;
    return { before: week(ago + 1), after: week(ago) };
  });
  const { before, after } = weeks;
  // It can start as high as leaves something of the lower bar.
  const highest = Math.floor((before * 0.985) / 100) * 100;
  const [from, setFrom] = useState(highest);
  const top = after * 1.06;
  const level = (steps: number) => (steps - from) / (top - from);
  const looks = level(after) / level(before);
  const real = Math.round((after / before - 1) * 100);
  const [headline, color]: [string, ItemColor] =
    looks > 2
      ? ["Steps explode!", "pink"]
      : looks > 1.3
        ? ["Steps soar!", "orange"]
        : looks > 1.09
          ? ["Steps go up", "teal"]
          : [`Steps up ${real}%`, "blue"];
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>This chart is lying to you</h1>
        <p>
          Nothing in it is wrong. It just doesn’t start at zero. Drag it down
          and watch the news get smaller.
        </p>
        <div className="axis-from">
          <p>
            Starts at <strong>{whole()(from)}</strong>
          </p>
          <Slider
            aria-label="Where the axis starts"
            value={from}
            onValueChange={setFrom}
            min={0}
            max={highest}
            step={100}
            text={(value) => whole(" steps")(value)}
          />
        </div>
        {children}
      </div>
      <div className="hero-stage axis" data-solid="" data-color={color}>
        <h2 aria-live="polite">{headline}</h2>
        <div>
          {[
            ["Last week", before],
            ["This week", after],
          ].map(([name, steps]) => (
            <figure
              key={name}
              style={{ "--level": level(steps as number) } as CSSProperties}
            >
              <i>
                <b>{whole()(steps as number)}</b>
              </i>
              <figcaption>{name}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}
