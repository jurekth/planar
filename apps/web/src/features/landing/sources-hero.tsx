import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./sources-hero.css";

/** Three accounts of the same day, with why each says what it says. */
export function SourcesHero({ today, children }: HeroProps) {
  const [sources] = useState(() => {
    const { steps } = sampleYear(today).at(-1)!;
    return [
      {
        name: "Your phone",
        color: "orange",
        steps: Math.round(steps * 0.58),
        why: "Spent most of the day on a desk.",
      },
      {
        name: "Your watch",
        color: "green",
        steps,
        why: "On your wrist since you got up. Planar goes with this one.",
      },
      {
        name: "Your memory",
        color: "purple",
        steps: 10000,
        why: "Remembers one long walk and rounds up.",
      },
    ] satisfies {
      name: string;
      color: ItemColor;
      steps: number;
      why: string;
    }[];
  });
  const [open, setOpen] = useState(1);
  return (
    <div className="sources-hero">
      <div className="landing-claim">
        <h1>One day, three answers</h1>
        <div>
          <p>
            Ask how far you walked today and it depends who you ask. Planar
            picks one source and never adds them up.
          </p>
          {children}
        </div>
      </div>
      <div className="sources" role="group" aria-label="Sources">
        {sources.map(({ name, color, steps, why }, i) => (
          <button
            key={name}
            type="button"
            data-solid=""
            data-color={color}
            aria-expanded={i === open}
            style={{ "--steps": steps / 10000 } as CSSProperties}
            onClick={() => setOpen(i)}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setOpen(i);
            }}
          >
            <span className="sources-name">{name}</span>
            <strong>{whole()(steps)}</strong>
            <span className="sources-why">{why}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
