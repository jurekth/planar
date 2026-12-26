import { useState } from "react";
import { Segmented } from "@newfront/ui/components/segmented";
import { mean } from "@newfront/data/statistics";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./recipe-hero.css";

type Kind = "great" | "rough";
const kinds: Record<
  Kind,
  { title: string; is: (day: SampleDay) => boolean; method: string }
> = {
  great: {
    title: "One great day",
    is: ({ mood }) => mood === 5,
    method:
      "Sleep first, then add the rest in any order. Don’t stir. Best shared.",
  },
  rough: {
    title: "One rough day",
    is: ({ mood }) => mood <= 2,
    method:
      "Leave out the training and rush the sleep. Goes off by the afternoon.",
  },
};

/** What the best and worst days of the year had in them, as a recipe. */
export function RecipeHero({ today, children }: HeroProps) {
  const [year] = useState(() => sampleYear(today));
  const [kind, setKind] = useState<Kind>("great");
  const { title, is, method } = kinds[kind];
  const days = year.filter(is);
  const usual = (of: (day: SampleDay) => number) => mean(days.map(of));
  const parts = [
    [time(usual(({ asleep }) => asleep)), "sleep"],
    [
      whole()(Math.round(usual(({ steps }) => steps) / 100) * 100),
      "steps, loosely packed",
    ],
    [time(usual(({ training }) => training)), "training"],
    [time(usual(({ learning }) => learning)), "something new"],
    [
      clock(usual(({ bedtime }) => bedtime) + 1440),
      "bedtime, the night before",
    ],
  ];
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>You’ve been a great cook all along</h1>
        <p>
          Some days come out just right. Planar tells you what was in them, so
          you can make them again.
        </p>
        <div className="landing-actions">
          {children}
          <Segmented
            aria-label="Kind of day"
            options={[
              { value: "great", label: "Great day" },
              { value: "rough", label: "Rough day" },
            ]}
            value={kind}
            onValueChange={setKind}
          />
        </div>
      </div>
      <div
        className="hero-stage recipe-stage"
        data-solid=""
        data-color={kind === "great" ? "yellow" : "blue"}
      >
        <article key={kind} className="recipe" aria-live="polite">
          <header>
            <h2>{title}</h2>
            <p>Serves 1. Made {days.length} times this year.</p>
          </header>
          <ul>
            {parts.map(([amount, name]) => (
              <li key={name}>
                <b>{amount}</b>
                {name}
              </li>
            ))}
          </ul>
          <p>{method}</p>
        </article>
      </div>
    </div>
  );
}
