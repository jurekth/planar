import { useEffect, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./domino-hero.css";

const chain: { text: string; color: ItemColor }[] = [
  { text: "One more episode", color: "purple" },
  { text: "Bed at 1:40", color: "blue" },
  { text: "Slept 5h 10m", color: "teal" },
  { text: "Three coffees", color: "orange" },
  { text: "Skipped the run", color: "green" },
  { text: "Fries for dinner", color: "yellow" },
  { text: "Awake at 2 AM", color: "pink" },
];

/** A bad week as dominoes, where the first is the one to catch. */
export function DominoHero({ children }: HeroProps) {
  const [fallen, setFallen] = useState(false);
  useEffect(() => {
    if (still()) return;
    const timer = setTimeout(() => setFallen(true), 1500);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>It started with one more episode</h1>
        <div>
          <p>
            Bad weeks have a first domino. Planar shows you which one it was, so
            next time you can catch it.
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setFallen(!fallen)}
            >
              {fallen ? "Stand them up" : "Push the first"}
            </Button>
          </div>
        </div>
      </div>
      <ol className="dominoes" data-fallen={fallen ? "" : undefined}>
        {chain.map(({ text, color }, i) => (
          <li
            key={text}
            data-solid=""
            data-color={color}
            style={{ "--i": i } as CSSProperties}
          >
            <span>{text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
