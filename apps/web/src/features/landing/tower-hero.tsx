import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./tower-hero.css";

/** From the ground up. Shift is how far off the middle it was put. */
const blocks: {
  name: string;
  color: ItemColor;
  width: number;
  shift: number;
  /** What comes of pulling it. */
  after: string;
}[] = [
  {
    name: "Sleep",
    color: "purple",
    width: 1.12,
    shift: 0,
    after: "That was all of it. Next time, leave the bottom one in.",
  },
  {
    name: "Food",
    color: "green",
    width: 1.02,
    shift: 0.05,
    after: "Skipping lunch worked until about three.",
  },
  {
    name: "Movement",
    color: "orange",
    width: 1.06,
    shift: -0.05,
    after: "No walk, no patience, no fun. In that order.",
  },
  {
    name: "Focus",
    color: "blue",
    width: 0.94,
    shift: 0.04,
    after: "Without focus, the evening goes to what the day didn’t finish.",
  },
  {
    name: "Patience",
    color: "yellow",
    width: 0.98,
    shift: -0.06,
    after: "Someone asked how you are, and you told them.",
  },
  {
    name: "Fun",
    color: "pink",
    width: 0.86,
    shift: 0.03,
    after: "Still standing, but what for?",
  },
];

/** A day stacked on what holds it up. Take one out and see what falls. */
export function TowerHero({ children }: HeroProps) {
  const [pulled, setPulled] = useState<number>();
  return (
    <div className="hero-full tower">
      <div className="landing-claim">
        <h1>It all stands on your sleep</h1>
        <p aria-live="polite">
          {pulled === undefined
            ? "Pull out a block and see how much of the day comes down with it."
            : blocks[pulled]!.after}
        </p>
        <div className="landing-actions">
          {children}
          <Button
            size="lg"
            variant="secondary"
            onClick={() => setPulled(pulled === undefined ? 0 : undefined)}
          >
            {pulled === undefined ? "Pull out sleep" : "Build it again"}
          </Button>
        </div>
      </div>
      <div
        className="tower-blocks"
        data-leveled={pulled === 0 ? "" : undefined}
      >
        {blocks.map(({ name, color, width, shift }, i) => (
          <button
            key={name}
            type="button"
            data-solid=""
            data-color={color}
            data-state={
              pulled === undefined
                ? undefined
                : i === pulled
                  ? "pulled"
                  : i > pulled
                    ? "fallen"
                    : undefined
            }
            data-fall={
              pulled !== undefined && i > pulled ? i - pulled : undefined
            }
            disabled={pulled !== undefined}
            style={
              {
                "--i": i,
                "--width": width,
                "--shift": shift,
                "--fall": i - (pulled ?? 0),
              } as CSSProperties
            }
            aria-label={`Pull out ${name}`}
            onClick={() => setPulled(i)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
