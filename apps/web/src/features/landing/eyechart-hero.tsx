import { useState, type CSSProperties } from "react";
import { Button } from "@newfront/ui/components/button";
import { dayDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./eyechart-hero.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const month = new Intl.DateTimeFormat("en-US", { month: "long" });

/** An eye test for memory: each line is further back, smaller and less clear. */
export function EyechartHero({ today, children }: HeroProps) {
  const [lines] = useState(() => {
    const year = sampleYear(today);
    const ago = (days: number) => year.at(-1 - days)!;
    const named = (days: number) => weekday.format(dayDate(ago(days).day));
    return [
      "Today",
      `Slept ${time(ago(0).asleep)}`,
      `${named(1)} ${whole(" steps")(ago(1).steps)}`,
      `${named(3)} read for ${time(ago(3).reading)}`,
      `Two weeks ago up at ${Math.floor(ago(14).wake / 60)}:${String(ago(14).wake % 60).padStart(2, "0")}`,
      `One day in ${month.format(dayDate(ago(90).day))} ${whole(" steps")(ago(90).steps)}`,
      `One day in ${month.format(dayDate(ago(200).day))} slept ${time(ago(200).asleep)}`,
      `One day in ${month.format(dayDate(ago(300).day))} heart at ${ago(300).heartRate} bpm`,
    ];
  });
  const [clear, setClear] = useState(false);
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>Read this without your glasses</h1>
        <p>
          Yesterday is easy. Last month is a guess. Planar keeps every line as
          sharp as the first.
        </p>
        <div className="landing-actions">
          {children}
          <Button
            size="lg"
            variant="secondary"
            aria-pressed={clear}
            onClick={() => setClear(!clear)}
          >
            {clear ? "Take them off" : "Put on glasses"}
          </Button>
        </div>
      </div>
      <div className="hero-stage eyechart" data-clear={clear ? "" : undefined}>
        <ol>
          {lines.map((line, i) => (
            <li
              key={line}
              style={{ "--i": i, "--letters": line.length } as CSSProperties}
            >
              <span>{line}</span>
              <b>{i + 1}</b>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
