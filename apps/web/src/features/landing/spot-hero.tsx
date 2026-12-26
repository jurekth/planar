import { useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./spot-hero.css";

type Fact = { value: string; about: string; color: ItemColor };
/** Six records of a day, of which one can't be, and what really happened. */
const rounds: { facts: Fact[]; wrong: number; why: string }[] = [
  {
    facts: [
      { value: "7h 18m", about: "asleep last night", color: "purple" },
      { value: "54 bpm", about: "resting heart rate", color: "teal" },
      { value: "35m", about: "reading in bed", color: "blue" },
      { value: "9,400", about: "steps from 3 to 4 AM", color: "green" },
      { value: "1h 10m", about: "climbing with Jonas", color: "orange" },
      { value: "1,340", about: "kcal by the afternoon", color: "pink" },
    ],
    wrong: 3,
    why: "The dog had the watch.",
  },
  {
    facts: [
      { value: "211 bpm", about: "while reading", color: "teal" },
      { value: "12.4 km", about: "run in 1h 9m", color: "orange" },
      { value: "9h 8m", about: "asleep after the Alps", color: "purple" },
      { value: "2.1 l", about: "of water", color: "blue" },
      { value: "820 kcal", about: "in one bowl of ramen", color: "pink" },
      { value: "14,940", about: "steps on a Sunday", color: "green" },
    ],
    wrong: 0,
    why: "Good book, but a loose strap.",
  },
  {
    facts: [
      { value: "6h 25m", about: "asleep after a party", color: "purple" },
      { value: "62 g", about: "of protein", color: "pink" },
      { value: "48 bpm", about: "lowest heart rate", color: "teal" },
      { value: "1h 30m", about: "of Italian", color: "blue" },
      { value: "10 km", about: "run in 14 minutes", color: "orange" },
      { value: "4,518", about: "steps on a rainy day", color: "green" },
    ],
    wrong: 4,
    why: "That was the bus.",
  },
];

/** A game of finding the record that can't be true. */
export function SpotHero({ children }: HeroProps) {
  const [at, setAt] = useState(0);
  const [cleared, setCleared] = useState<number[]>([]);
  const { facts, wrong, why } = rounds[at]!;
  const found = cleared.includes(wrong);
  return (
    <div className="spot-hero">
      <div className="landing-claim">
        <h1>One of these is wrong</h1>
        <p aria-live="polite">
          {found
            ? `${why} One bad number spoils the whole average.`
            : cleared.length
              ? "That one really happened. Try another."
              : "Devices make things up. Find the number that can’t be true."}
        </p>
        <div className="landing-actions">
          {children}
          {found && (
            <Button
              size="lg"
              variant="secondary"
              onClick={() => {
                setAt((at + 1) % rounds.length);
                setCleared([]);
              }}
            >
              Try another day
            </Button>
          )}
        </div>
      </div>
      <div key={at} className="spot-facts">
        {facts.map(({ value, about, color }, i) => {
          const state = !cleared.includes(i)
            ? undefined
            : i === wrong
              ? "wrong"
              : "right";
          return (
            <button
              key={value}
              type="button"
              data-solid=""
              data-color={color}
              data-state={state}
              disabled={found || !!state}
              onClick={() => setCleared([...cleared, i])}
            >
              <span>
                <strong>{value}</strong>
                {state === "wrong" ? why : about}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
