import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import {
  BookIcon,
  DumbbellIcon,
  LearningIcon,
  SleepIcon,
  SmileIcon,
  StepsIcon,
} from "@newfront/ui/components/icons";
import { dayDate, shortDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./cards-hero.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const kinds: {
  name: string;
  color: ItemColor;
  icon: typeof SleepIcon;
  /** How strong a day is at this, where 1 is a very good one. */
  power: (day: SampleDay) => number;
}[] = [
  {
    name: "The Sleeper",
    color: "purple",
    icon: SleepIcon,
    power: (day) => (day.asleep - 300) / 200,
  },
  {
    name: "The Walker",
    color: "green",
    icon: StepsIcon,
    power: (day) => day.steps / 13000,
  },
  {
    name: "The Athlete",
    color: "orange",
    icon: DumbbellIcon,
    power: (day) => day.training / 75,
  },
  {
    name: "The Reader",
    color: "blue",
    icon: BookIcon,
    power: (day) => day.reading / 50,
  },
  {
    name: "The Student",
    color: "teal",
    icon: LearningIcon,
    power: (day) => day.learning / 60,
  },
  {
    name: "The Optimist",
    color: "pink",
    icon: SmileIcon,
    power: (day) => day.mood / 5.5,
  },
];
const size = 5;
/** Days of a year apart, so that a pack is never one week. */
const pack = (year: SampleDay[], round: number) => {
  const taken = new Set<string>();
  return Array.from({ length: size }, (_, i) => {
    const from = (round * 29 + i * 71) % (year.length - 14);
    // The strongest of two weeks at something the pack doesn't have yet.
    const [best] = year
      .slice(from, from + 14)
      .flatMap((day) => kinds.map((kind) => ({ day, kind })))
      .filter(({ kind }) => !taken.has(kind.name))
      .sort((a, b) => b.kind.power(b.day) - a.kind.power(a.day));
    taken.add(best!.kind.name);
    return best!;
  });
};

/** Days as cards to collect. The one pointed at turns with the pointer and shines. */
export function CardsHero({ today, children }: HeroProps) {
  const [year] = useState(() => sampleYear(today));
  /** The best day of the year at each thing, which scores the others. */
  const [best] = useState(
    () =>
      new Map(
        kinds.map(({ name, power }) => [name, Math.max(...year.map(power))]),
      ),
  );
  const [round, setRound] = useState(0);
  const [front, setFront] = useState(2);
  return (
    <div className="cards-hero">
      <div className="landing-claim">
        <h1>There’s only one of every day</h1>
        <div className="landing-actions">
          {children}
          <Button
            size="lg"
            variant="secondary"
            onClick={() => {
              setRound(round + 1);
              setFront(2);
            }}
          >
            Open another pack
          </Button>
        </div>
      </div>
      <ul key={round} className="hand">
        {pack(year, round).map(({ day, kind }, i) => {
          const Icon = kind.icon;
          const score = Math.round(
            (kind.power(day) / best.get(kind.name)!) * 99,
          );
          return (
            <li
              key={day.day}
              data-front={i === front ? "" : undefined}
              style={
                {
                  "--from-middle": i - 2,
                  "--away": Math.abs(i - 2),
                  zIndex: 10 - Math.abs(i - front),
                } as CSSProperties
              }
            >
              <button
                type="button"
                className="day-card"
                data-solid=""
                data-color={kind.color}
                aria-pressed={i === front}
                aria-label={`${kind.name}, ${shortDate.format(dayDate(day.day))}`}
                onClick={() => setFront(i)}
                onFocus={() => setFront(i)}
                onPointerMove={(event) => {
                  if (event.pointerType === "touch") return;
                  setFront(i);
                  const { offsetX, offsetY } = event.nativeEvent;
                  const { style, offsetWidth, offsetHeight } =
                    event.currentTarget;
                  style.setProperty("--x", String(offsetX / offsetWidth));
                  style.setProperty("--y", String(offsetY / offsetHeight));
                }}
                onPointerLeave={(event) => {
                  event.currentTarget.style.removeProperty("--x");
                  event.currentTarget.style.removeProperty("--y");
                }}
              >
                <span className="day-card-top">
                  <strong>{kind.name}</strong>
                  <b>{score}</b>
                </span>
                <Icon />
                <span className="day-card-date">
                  {weekday.format(dayDate(day.day))}
                  <br />
                  {shortDate.format(dayDate(day.day))}
                </span>
                <span className="day-card-facts">
                  <span>
                    <b>{time(day.asleep)}</b>asleep
                  </span>
                  <span>
                    <b>{whole("")(day.steps)}</b>steps
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
