import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import {
  CalendarIcon,
  HabitsIcon,
  MealsIcon,
  SleepIcon,
  TodoIcon,
  WorkoutsIcon,
} from "@newfront/ui/components/icons";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleNight, sampleYear } from "./sample";
import "./concept.css";
import "./ribbons-hero.css";

type Ribbon = { color: ItemColor; icon: typeof SleepIcon; words: string[] };
function ribbonsOf(today: string): Ribbon[] {
  const night = sampleNight(today);
  const { steps, heartRate } = sampleYear(today).at(-1)!;
  return [
    {
      color: "purple",
      icon: SleepIcon,
      words: [
        `Slept ${time(night.asleep)}`,
        `Up at ${clock(night.from + night.length)}`,
        whole(" bpm at rest")(heartRate),
      ],
    },
    {
      color: "blue",
      icon: CalendarIcon,
      words: ["Stand-up at 9:15", "Lunch with Mara", "Dentist tomorrow"],
    },
    {
      color: "pink",
      icon: MealsIcon,
      words: ["1,340 kcal eaten", "62 g protein", "Pasta for dinner"],
    },
    {
      color: "orange",
      icon: WorkoutsIcon,
      words: [
        "Climbing at 6:30",
        whole(" steps")(steps),
        "Gym twice this week",
      ],
    },
    {
      color: "green",
      icon: HabitsIcon,
      words: ["Read for 35m", "Meditated for 10m", "Learned for 50m"],
    },
    {
      color: "yellow",
      icon: TodoIcon,
      words: ["Book train tickets", "Ana turns 34", "Water the plants"],
    },
  ];
}

function Band({ ribbon, at }: { ribbon: Ribbon; at: number }) {
  const { color, icon: Icon, words } = ribbon;
  return (
    <div
      className="ribbon"
      data-solid=""
      data-color={color}
      style={{ "--at": at } as CSSProperties}
    >
      {/* Four of the same, so that the next is always there when one has left. */}
      <div>
        {[0, 1, 2, 3].map((copy) => (
          <ul key={copy} aria-hidden={copy > 0}>
            {words.map((word) => (
              <li key={word}>
                {word}
                <Icon />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

/** Everything that happens runs past, and the claim holds still among it. */
export function RibbonsHero({ today, children }: HeroProps) {
  const [ribbons] = useState(() => ribbonsOf(today));
  return (
    <div className="ribbons-hero">
      {ribbons.slice(0, 3).map((ribbon, i) => (
        <Band key={ribbon.color} ribbon={ribbon} at={i} />
      ))}
      <div className="landing-claim">
        <h1>A lot happens in a day</h1>
        {children}
      </div>
      {ribbons.slice(3).map((ribbon, i) => (
        <Band key={ribbon.color} ribbon={ribbon} at={i + 3} />
      ))}
    </div>
  );
}
