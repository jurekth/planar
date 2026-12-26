import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import {
  ClimbIcon,
  DumbbellIcon,
  MealsIcon,
  MusicIcon,
  PeopleIcon,
  SleepIcon,
  SmileIcon,
  StepsIcon,
} from "@newfront/ui/components/icons";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./missing-hero.css";

const clues: {
  tab: string;
  found: string;
  icon: typeof SleepIcon;
  color: ItemColor;
}[] = [
  { tab: "Sleep", found: "Up at 6:50", icon: SleepIcon, color: "purple" },
  { tab: "Steps", found: "9,214 steps", icon: StepsIcon, color: "green" },
  { tab: "Lunch", found: "Ramen at Miki’s", icon: MealsIcon, color: "orange" },
  {
    tab: "Friends",
    found: "Coffee with Mara",
    icon: PeopleIcon,
    color: "blue",
  },
  { tab: "Gym", found: "45m of squats", icon: DumbbellIcon, color: "pink" },
  { tab: "Music", found: "Piano for 20m", icon: MusicIcon, color: "teal" },
  { tab: "Jonas", found: "Climbed until 9", icon: ClimbIcon, color: "blue" },
  { tab: "Mood", found: "A good one", icon: SmileIcon, color: "purple" },
];

/** A poster for a day nobody can place. Every tab torn off brings some of it back. */
export function MissingHero({ children }: HeroProps) {
  const [torn, setTorn] = useState<number[]>([]);
  const found = torn.length === clues.length;
  return (
    <div className="missing-hero" data-solid="" data-color="yellow">
      <h1>
        <span>{found ? "Found" : "Missing"}</span> <b>last Tuesday</b>
      </h1>
      <div className="missing-body">
        <ul
          className="missing-photo"
          aria-label="What is known"
          aria-live="polite"
        >
          {clues.map(({ found, icon: Icon, color }, i) => (
            <li key={found}>
              {torn.includes(i) ? (
                <span data-solid="" data-color={color}>
                  <Icon />
                  {found}
                </span>
              ) : (
                <i aria-hidden="true">?</i>
              )}
            </li>
          ))}
        </ul>
        <div className="missing-text">
          <p>
            {found
              ? "There it is, and it was a good one. Planar would have known all along."
              : "About 24 hours long. Last seen heading for Wednesday. Answers to “not much, you?”"}
          </p>
          <div className="landing-actions">
            {children}
            {found && (
              <Button size="lg" variant="secondary" onClick={() => setTorn([])}>
                Lose it again
              </Button>
            )}
          </div>
        </div>
      </div>
      <div className="missing-tabs" role="group" aria-label="Tear off a clue">
        {clues.map(({ tab }, i) => (
          <button
            key={tab}
            type="button"
            disabled={torn.includes(i)}
            data-torn={torn.includes(i) ? "" : undefined}
            style={{ "--lean": ((i * 5) % 7) - 3 } as CSSProperties}
            onClick={() => setTorn((torn) => [...torn, i])}
          >
            <span>
              <b>
                {tab}
                <small>Tear here</small>
              </b>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
