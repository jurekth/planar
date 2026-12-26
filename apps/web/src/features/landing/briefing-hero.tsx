import { Fragment, useState, type CSSProperties, type ReactNode } from "react";
import type { ItemColor } from "@newfront/domain";
import { Checkbox } from "@newfront/ui/components/checkbox";
import {
  BookIcon,
  CalendarIcon,
  LearningIcon,
  MealsIcon,
  PeopleIcon,
  SleepIcon,
  WorkoutsIcon,
} from "@newfront/ui/components/icons";
import { Segmented } from "@newfront/ui/components/segmented";
import { time } from "@newfront/data/vitals";
import { Dot } from "../wellness/shared";
import type { HeroProps } from "./landing-page";
import { sampleNight } from "./sample";
import "./briefing-hero.css";

type Part =
  | string
  | { icon: typeof SleepIcon; color: ItemColor; text: string }
  | { todo: string }
  | { color: ItemColor; streak: number };

const parts = [
  { value: "morning", label: "Morning" },
  { value: "midday", label: "Midday" },
  { value: "evening", label: "Evening" },
] as const;
type PartOfDay = (typeof parts)[number]["value"];

/** What there is to say about one sample day as it goes on. */
const briefings = (today: string): Record<PartOfDay, Part[]> => ({
  morning: [
    "Good morning. You slept",
    { icon: SleepIcon, color: "purple", text: time(sampleNight(today).asleep) },
    "and have",
    { icon: CalendarIcon, color: "blue", text: "Stand-up" },
    "at 9:15, then lunch with",
    { icon: PeopleIcon, color: "green", text: "Mara" },
    "at 12:30. Remember to",
    { todo: "book train tickets" },
    "and",
    { todo: "water the plants" },
  ],
  midday: [
    "Good afternoon. You did",
    { icon: LearningIcon, color: "blue", text: "4 focus rounds" },
    "this morning and have",
    { icon: MealsIcon, color: "pink", text: "860 kcal" },
    "left for today.",
    { icon: WorkoutsIcon, color: "orange", text: "Climbing" },
    "is at 6:30, so first",
    { todo: "return library books" },
  ],
  evening: [
    "Good evening. You climbed for",
    { icon: WorkoutsIcon, color: "orange", text: "1h 10m" },
    "and picked up your",
    { icon: BookIcon, color: "teal", text: "book" },
    "five days in a row.",
    { color: "teal", streak: 5 },
    "Ana’s birthday is on its way, so",
    { todo: "find a present" },
  ],
});
/** The visitor's own, so that the page greets them at the right time. */
function partOfDay(): PartOfDay {
  const hour = new Date().getHours();
  if (hour < 4 || hour >= 17) return "evening";
  return hour < 12 ? "morning" : "midday";
}

/** The app's day as one sentence. Its todos can be checked off right in it. */
export function BriefingHero({ today, children }: HeroProps) {
  const [current, setCurrent] = useState(partOfDay);
  const [texts] = useState(() => briefings(today));
  const [done, setDone] = useState<string[]>([]);

  function show(part: Part): ReactNode {
    if (typeof part === "string") return part;
    if ("todo" in part) {
      const { todo } = part;
      const checked = done.includes(todo);
      return (
        <label
          className="briefing-piece"
          data-color="gray"
          data-done={checked || undefined}
        >
          <Checkbox
            checked={checked}
            onCheckedChange={(now) =>
              setDone(
                now ? [...done, todo] : done.filter((other) => other !== todo),
              )
            }
          />
          <span>{todo}</span>
        </label>
      );
    }
    if ("streak" in part)
      return (
        <span className="briefing-streak" data-color={part.color}>
          {Array.from({ length: part.streak }, (_, i) => (
            <Dot key={i} level={i + 1} />
          ))}
        </span>
      );
    const Icon = part.icon;
    return (
      <span className="briefing-piece" data-color={part.color}>
        <Icon />
        <span>{part.text}</span>
      </span>
    );
  }

  return (
    <div className="briefing-hero" data-part={current}>
      <h1>Your whole life in one place</h1>
      <div className="briefing">
        {parts.map(({ value }) => (
          <p key={value} data-current={value === current || undefined}>
            {texts[value]
              .flatMap((part): Part[] =>
                typeof part === "string" ? part.split(" ") : [part],
              )
              .map((part, i) => (
                <Fragment key={i}>
                  <span style={{ "--i": i } as CSSProperties}>
                    {show(part)}
                  </span>{" "}
                </Fragment>
              ))}
          </p>
        ))}
      </div>
      <footer>
        {children}
        <Segmented
          aria-label="Time of day"
          options={parts}
          value={current}
          onValueChange={setCurrent}
        />
      </footer>
    </div>
  );
}
