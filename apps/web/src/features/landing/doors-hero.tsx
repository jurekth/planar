import { useState } from "react";
import { moveDay, type ItemColor } from "@newfront/domain";
import { dayDate, daysThrough } from "@newfront/data/days";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./doors-hero.css";

const month = new Intl.DateTimeFormat("en-US", { month: "short" });
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const colors: ItemColor[] = [
  "purple",
  "teal",
  "orange",
  "blue",
  "pink",
  "green",
  "yellow",
];
const [count, ahead] = [28, 3];

/** What a day is remembered by: whatever it had that few others do. */
function behind(day: SampleDay): [value: string, name: string] {
  if (day.asleep >= 480) return [time(day.asleep), "slept in"];
  if (day.steps >= 9000) return [whole()(day.steps), "steps"];
  if (day.training) return [time(day.training), "of training"];
  if (day.learning) return [time(day.learning), "of learning"];
  if (day.reading >= 20) return [time(day.reading), "with a book"];
  if (day.asleep < 400) return [time(day.asleep), "slept, sorry"];
  return [clock(day.wake), "and up"];
}

/** An advent calendar where every past day can be opened. */
export function DoorsHero({ today, children }: HeroProps) {
  const [doors] = useState(() => {
    const year = new Map(sampleYear(today).map((day) => [day.day, day]));
    return daysThrough(moveDay(today, ahead), count).map((day) => ({
      day,
      found: year.has(day) ? behind(year.get(day)!) : undefined,
    }));
  });
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set([3, 12, 15, count - ahead - 1].map((i) => doors[i]!.day)),
  );
  const [tried, setTried] = useState<string>();
  return (
    <div className="hero-side doors-hero">
      <div className="landing-claim">
        <h1>There’s something behind every day</h1>
        <p aria-live="polite">
          {tried
            ? `No peeking. ${weekday.format(dayDate(tried))} hasn’t happened yet.`
            : "Even the ones that looked like nothing. Open a few and see what you got."}
        </p>
        {children}
      </div>
      <div className="doors">
        {doors.map(({ day, found }, i) => {
          const date = dayDate(day);
          const isOpen = open.has(day);
          return (
            <button
              key={day}
              type="button"
              data-open={isOpen ? "" : undefined}
              data-locked={found ? undefined : ""}
              data-color={colors[(i * 3 + Math.floor(i / 7)) % colors.length]}
              aria-expanded={isOpen}
              aria-label={`${month.format(date)} ${date.getDate()}`}
              onClick={() => {
                setTried(found ? undefined : day);
                if (!found) return;
                const next = new Set(open);
                if (!next.delete(day)) next.add(day);
                setOpen(next);
              }}
            >
              {found && (
                <span className="doors-behind" aria-hidden={!isOpen}>
                  <b>{found[0]}</b>
                  {found[1]}
                </span>
              )}
              <span
                key={tried === day ? "tried" : "door"}
                className="doors-door"
                data-solid={found && ""}
                data-tried={tried === day ? "" : undefined}
              >
                {(i === 0 || date.getDate() === 1) && (
                  <small>{month.format(date)}</small>
                )}
                {date.getDate()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
