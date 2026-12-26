import { useState } from "react";
import { Button } from "@newfront/ui/components/button";
import { dayDate, shortDate } from "@newfront/data/days";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./spell-hero.css";

type Line = {
  before: string;
  wrong?: string;
  right?: string;
  after: string;
};
const lines: Line[] = [
  { before: "Slept ", wrong: "17h 18m", right: "7h 18m", after: "" },
  { before: "Ran 5 km in ", wrong: "2m 41s", right: "24m 10s", after: "" },
  { before: "Lunch with Mara, 860 kcal", after: "" },
  { before: "Weighed ", wrong: "714 kg", right: "71.4 kg", after: "" },
  { before: "Read for ", wrong: "11h 24m", right: "35m", after: "" },
];
const mistakes = lines.flatMap(({ wrong }, i) => (wrong ? [i] : []));

/** A day's log with its slips underlined, to fix with a press. */
export function SpellHero({ today, children }: HeroProps) {
  const [date] = useState(() =>
    shortDate.format(dayDate(sampleYear(today).at(-2)!.day)),
  );
  const [fixed, setFixed] = useState<number[]>([]);
  const left = mistakes.length - fixed.length;
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Spellcheck for your data</h1>
        <div>
          <p>
            One slipped digit can ruin a whole average. Press what’s underlined
            to put it right.
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setFixed(left ? mistakes : [])}
            >
              {left ? "Fix all" : "Mess it up again"}
            </Button>
          </div>
        </div>
      </div>
      <div className="hero-stage spell">
        <p aria-live="polite">
          <span>{date}</span>
          <span data-left={left ? "" : undefined}>
            {left
              ? `${left} ${left === 1 ? "thing looks" : "things look"} off`
              : "All good"}
          </span>
        </p>
        <ul>
          {lines.map(({ before, wrong, right, after }, i) => (
            <li key={before}>
              {before}
              {wrong &&
                (fixed.includes(i) ? (
                  <ins key="right">{right}</ins>
                ) : (
                  <button
                    key="wrong"
                    type="button"
                    aria-label={`Change ${wrong} to ${right}`}
                    onClick={() => setFixed([...fixed, i])}
                  >
                    {wrong}
                    <span aria-hidden="true">{right}?</span>
                  </button>
                ))}
              {after}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
