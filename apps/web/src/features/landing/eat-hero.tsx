import { useEffect, useState } from "react";
import type { ItemColor } from "@newfront/domain";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./eat-hero.css";

/** A month of meals as shares of their energy, from the feet up. */
const foods: { name: string; share: number; color: ItemColor }[] = [
  { name: "pasta", share: 22, color: "yellow" },
  { name: "bread", share: 18, color: "orange" },
  { name: "chocolate", share: 16, color: "pink" },
  { name: "eggs", share: 13, color: "purple" },
  { name: "cheese", share: 9, color: "blue" },
  { name: "fruit", share: 10, color: "teal" },
  { name: "vegetables", share: 12, color: "green" },
];
const height = 474;

/** The saying taken at its word: you, filled up with what you ate. */
export function EatHero({ children }: HeroProps) {
  const [at, setAt] = useState(2);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held || still()) return;
    const timer = setInterval(
      () => setAt((at) => (at + 1) % foods.length),
      2200,
    );
    return () => clearInterval(timer);
  }, [held]);
  const show = (i: number) => {
    setHeld(true);
    setAt(i);
  };
  const { name, share } = foods[at]!;
  let below = 0;
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>
          You are {share}% {name}
        </h1>
        <div>
          <p>
            You are what you eat, so that’s a month of your meals by energy. Log
            yours and see what you’re made of.
          </p>
          {children}
        </div>
      </div>
      <div className="eat">
        <svg
          viewBox={`0 0 1400 ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <clipPath id="eat-you">
            <text x="700" y={height - 9} textAnchor="middle" textLength="1390">
              YOU
            </text>
          </clipPath>
          <g clipPath="url(#eat-you)">
            {foods.map(({ name, share, color }, i) => {
              const top = height * (1 - (below + share) / 100);
              below += share;
              return (
                <rect
                  key={name}
                  data-color={color}
                  data-shown={i === at ? "" : undefined}
                  y={top}
                  width="1400"
                  height={(height * share) / 100 + 1}
                  onPointerEnter={() => show(i)}
                />
              );
            })}
          </g>
        </svg>
        <div className="eat-foods" role="group" aria-label="Food">
          {foods.map(({ name, share, color }, i) => (
            <button
              key={name}
              type="button"
              data-solid=""
              data-color={color}
              aria-pressed={i === at}
              style={{ flexGrow: share }}
              onPointerEnter={() => show(i)}
              onFocus={() => show(i)}
              onClick={() => show(i)}
            >
              <b>{share}%</b>
              <span>{name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
