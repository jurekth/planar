import { useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./snooze-hero.css";

const nap = 9;
/** What an hour of morning is for, in the order it gets given up. */
const morning: { name: string; color: ItemColor; gone: string }[] = [
  { name: "Stretching", color: "teal", gone: "You weren’t going to stretch." },
  { name: "A page of the book", color: "blue", gone: "The book can wait." },
  {
    name: "Sitting down",
    color: "green",
    gone: "Breakfast works standing up.",
  },
  { name: "Breakfast", color: "yellow", gone: "Breakfast works on the train." },
  { name: "The slow way", color: "pink", gone: "Run, then." },
  { name: "Shower", color: "orange", gone: "Hope nobody sits close." },
];

/** An alarm where each snooze costs a piece of the morning. */
export function SnoozeHero({ children }: HeroProps) {
  const [times, setTimes] = useState(0);
  const out = times === morning.length;
  const minutes = times * nap;
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>
          {times === 0
            ? "Just nine more minutes"
            : `Just ${minutes} more minutes`}
        </h1>
        <div>
          <p aria-live="polite">
            {times === 0
              ? "Every snooze is paid for by something later on. Press it and see what goes."
              : morning[times - 1]!.gone}
          </p>
          <div className="landing-actions">
            {children}
            {times > 0 && (
              <Button size="lg" variant="secondary" onClick={() => setTimes(0)}>
                Get up at 7:00
              </Button>
            )}
          </div>
        </div>
      </div>
      <div className="snooze">
        <div className="snooze-clock">
          <time>7:{String(minutes).padStart(2, "0")}</time>
          <button
            type="button"
            data-solid=""
            data-color="orange"
            disabled={out}
            onClick={() => setTimes(times + 1)}
          >
            {out ? "Late" : "Snooze"}
          </button>
        </div>
        <div className="snooze-morning">
          <div
            data-solid=""
            data-color="purple"
            className="snooze-asleep"
            style={{ flexGrow: times }}
          >
            {times > 0 && <span>Asleep</span>}
          </div>
          {morning.map(({ name, color }, i) => (
            <div
              key={name}
              data-solid=""
              data-color={color}
              data-gone={i < times ? "" : undefined}
              aria-hidden={i < times}
            >
              <span>{name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
