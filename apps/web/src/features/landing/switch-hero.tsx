import { useState } from "react";
import { mean } from "@newfront/data/statistics";
import { clock, time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./switch-hero.css";

/** A page that can be turned off, by a tracker that would rather you slept. */
export function SwitchHero({ today, children }: HeroProps) {
  const [on, setOn] = useState(true);
  const [{ bed, up }] = useState(() => {
    const nights = sampleYear(today).slice(-14);
    return {
      bed: mean(nights.map(({ bedtime }) => bedtime)),
      up: mean(nights.map(({ wake }) => wake)),
    };
  });
  return (
    <div
      className="hero-full switch"
      data-solid=""
      data-color="yellow"
      data-off={on ? undefined : ""}
    >
      <div className="landing-claim">
        <h1>{on ? "This page has an off switch" : "Good night"}</h1>
        <p aria-live="polite">
          {on
            ? "Most apps want five more minutes of you. We’d rather you went to bed."
            : `In bed by ${clock(bed + 1440)} and up at ${clock(up)} is ${time(up - bed)} to yourself. We’ll write it down.`}
        </p>
        {children}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="This page"
        onClick={() => setOn(!on)}
      >
        <span>{on ? "On" : "Off"}</span>
      </button>
    </div>
  );
}
