import { useEffect, useState } from "react";
import type { ItemColor } from "@newfront/domain";
import {
  BookIcon,
  DumbbellIcon,
  MealsIcon,
  PeopleIcon,
  RunIcon,
  SleepIcon,
  SmileIcon,
  StepsIcon,
  TodoIcon,
} from "@newfront/ui/components/icons";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./type-hero.css";

type Kind = { name: string; color: ItemColor; icon: typeof SleepIcon };
/** What gives away what a phrase is about, the most telling first. */
const kinds: (Kind & { said: RegExp })[] = [
  { name: "Sleep", color: "purple", icon: SleepIcon, said: /sle(ep|pt)|nap/ },
  { name: "Run", color: "orange", icon: RunIcon, said: /\b(ran|run|jog)/ },
  { name: "Steps", color: "green", icon: StepsIcon, said: /step|walk/ },
  { name: "Reading", color: "blue", icon: BookIcon, said: /\bread|book|page/ },
  {
    name: "Workout",
    color: "orange",
    icon: DumbbellIcon,
    said: /gym|climb|squat|swam|swim|yoga|lift/,
  },
  {
    name: "People",
    color: "teal",
    icon: PeopleIcon,
    said: /\b(with|met|called|saw)\b/,
  },
  {
    name: "Meal",
    color: "pink",
    icon: MealsIcon,
    said: /\b(ate|had)\b|coffee|lunch|dinner|breakfast|ramen|pizza|cake/,
  },
  {
    name: "Mood",
    color: "yellow",
    icon: SmileIcon,
    said: /feel|felt|happy|sad|tired|great|awful|good|mood/,
  },
];
const note: Kind = { name: "Note", color: "gray", icon: TodoIcon };
const demo = "slept 7h, ran 5 km, coffee with Mara, feeling great";

function read(text: string) {
  return text
    .split(/,(?!\d)|\.\s|\band\b|\n/)
    .map((phrase) => phrase.trim())
    .filter((phrase) => phrase.length > 2)
    .map((phrase) => {
      const kind = kinds.find(({ said }) => said.test(phrase.toLowerCase()));
      const amount = phrase.match(
        /\d+([.,:]\d+)?\s?(km|k|h|hours?|m|min(utes)?|steps|pages|kcal|kg)?(\s?\d+\s?m)?\b/i,
      )?.[0];
      return { phrase, kind: kind ?? note, amount };
    });
}

/** One field for everything, which sorts out what was said. */
export function TypeHero({ children }: HeroProps) {
  const [text, setText] = useState(() => (still() ? demo : ""));
  const [own, setOwn] = useState(false);
  useEffect(() => {
    if (own || still() || text.length === demo.length) return;
    const timer = setTimeout(
      () => setText(demo.slice(0, text.length + 1)),
      demo[text.length - 1] === "," ? 520 : 62,
    );
    return () => clearTimeout(timer);
  }, [own, text]);
  const entries = read(text).slice(0, 6);
  return (
    <div className="hero-top type-hero">
      <div className="landing-claim">
        <h1>Just say what happened</h1>
        <div>
          <p>
            No forms and no categories. Write it like you’d text a friend, and
            it lands where it belongs.
          </p>
          {children}
        </div>
      </div>
      <div className="hero-stage type">
        <textarea
          aria-label="What happened today"
          placeholder="slept 7h, ran 5 km"
          rows={2}
          maxLength={110}
          spellCheck={false}
          value={text}
          onFocus={(event) => {
            if (own) return;
            setOwn(true);
            event.currentTarget.select();
          }}
          onChange={(event) => setText(event.currentTarget.value)}
        />
        <ul aria-label="Understood as">
          {entries.map(({ phrase, kind, amount }, i) => {
            const Icon = kind.icon;
            return (
              <li
                key={`${i}-${kind.name}`}
                data-solid=""
                data-color={kind.color}
              >
                <Icon />
                <span>
                  {kind.name}
                  <strong>{amount ?? phrase}</strong>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
