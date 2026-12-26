import { useEffect, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import {
  BookIcon,
  CalendarIcon,
  ClockIcon,
  DumbbellIcon,
  GoalsIcon,
  HabitsIcon,
  HealthIcon,
  MealsIcon,
  PeopleIcon,
  SleepIcon,
  StepsIcon,
  TodoIcon,
} from "@newfront/ui/components/icons";
import { PlanarMark } from "@/components/planar-mark";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./fold-hero.css";

/** Where each app lies before, in hundredths of half the stage from its middle. */
const apps: {
  name: string;
  icon: typeof SleepIcon;
  color: ItemColor;
  x: number;
  y: number;
}[] = [
  { name: "Calendar", icon: CalendarIcon, color: "blue", x: -84, y: -52 },
  { name: "Sleep", icon: SleepIcon, color: "purple", x: -50, y: -70 },
  { name: "Meals", icon: MealsIcon, color: "pink", x: -17, y: -58 },
  { name: "Steps", icon: StepsIcon, color: "yellow", x: 17, y: -72 },
  { name: "Workouts", icon: DumbbellIcon, color: "orange", x: 51, y: -56 },
  { name: "Heart", icon: HealthIcon, color: "teal", x: 84, y: -68 },
  { name: "Todo", icon: TodoIcon, color: "green", x: -86, y: 46 },
  { name: "Goals", icon: GoalsIcon, color: "orange", x: -52, y: 62 },
  { name: "Reading", icon: BookIcon, color: "blue", x: -18, y: 52 },
  { name: "Timer", icon: ClockIcon, color: "teal", x: 18, y: 66 },
  { name: "People", icon: PeopleIcon, color: "yellow", x: 52, y: 50 },
  { name: "Habits", icon: HabitsIcon, color: "purple", x: 86, y: 60 },
];

/** Twelve apps that become one, and come apart again when it is pressed. */
export function FoldHero({ children }: HeroProps) {
  const [together, setTogether] = useState(still);
  useEffect(() => {
    if (still()) return;
    const timer = setTimeout(() => setTogether(true), 1700);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="fold-hero" data-together={together ? "" : undefined}>
      <div className="fold-stage">
        {apps.map(({ name, icon: Icon, color, x, y }, i) => (
          <span
            key={name}
            className="fold-app"
            aria-hidden="true"
            style={{ "--x": x, "--y": y, "--turn": i } as CSSProperties}
          >
            <i data-solid="" data-color={color}>
              <Icon />
            </i>
            {name}
          </span>
        ))}
        <button
          type="button"
          aria-label={together ? "Take Planar apart" : "Put it together"}
          onClick={() => setTogether(!together)}
        >
          <PlanarMark />
        </button>
      </div>
      <div className="landing-claim">
        <h1>Delete twelve apps</h1>
        <p>
          Calendar, sleep, meals, workouts and the other eight live in here now.
        </p>
        {children}
      </div>
    </div>
  );
}
