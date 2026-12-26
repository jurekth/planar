import {
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import type { ItemColor } from "@newfront/domain";
import { dayDate, shortDate } from "@newfront/data/days";
import { mean } from "@newfront/data/statistics";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./shelf-hero.css";

const total = (days: SampleDay[], of: (day: SampleDay) => number) =>
  days.reduce((sum, day) => sum + of(day), 0);
const numbers = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven"];

/** What a week can be remembered by, and the title it gives. */
const themes: {
  color: ItemColor;
  measure: (days: SampleDay[]) => number;
  title: (days: SampleDay[]) => string;
}[] = [
  {
    color: "purple",
    measure: (days) => mean(days.map((day) => day.asleep)),
    title: (days) => `Slept ${time(mean(days.map((day) => day.asleep)))}`,
  },
  {
    color: "orange",
    measure: (days) => days.filter((day) => day.training).length,
    title: (days) =>
      `${numbers[days.filter((day) => day.training).length]} workouts`,
  },
  {
    color: "yellow",
    measure: (days) => total(days, (day) => day.steps),
    title: (days) => whole(" steps")(total(days, (day) => day.steps)),
  },
  {
    color: "blue",
    measure: (days) => total(days, (day) => day.reading),
    title: (days) => `Read for ${time(total(days, (day) => day.reading))}`,
  },
  {
    color: "teal",
    measure: (days) => total(days, (day) => day.learning),
    title: (days) => `Learned for ${time(total(days, (day) => day.learning))}`,
  },
  {
    color: "green",
    measure: (days) => total(days, (day) => day.meditation),
    title: (days) => `Meditated ${total(days, (day) => day.meditation)} times`,
  },
  {
    color: "pink",
    measure: (days) => mean(days.map((day) => day.mood)),
    title: () => "In a good mood",
  },
];

/** A year of weeks, each named for what stood out most against the others. */
function booksOf(today: string) {
  const year = sampleYear(today);
  const weeks = Array.from({ length: 52 }, (_, i) =>
    year.slice(i * 7, i * 7 + 7),
  );
  const ranked = themes.map(({ measure }) => {
    const values = weeks.map(measure);
    const sorted = values.toSorted((a, b) => a - b);
    return values.map((value) => sorted.indexOf(value) / (weeks.length - 1));
  });
  const thick = weeks.map((days) => total(days, (day) => day.steps));
  const most = Math.max(...thick);
  return weeks.map((days, i) => {
    const best = ranked.reduce(
      (best, ranks, theme) => (ranks[i]! > ranked[best]![i]! ? theme : best),
      0,
    );
    const { color, title } = themes[best]!;
    const asleep = mean(days.map((day) => day.asleep));
    const workouts = days.filter((day) => day.training).length;
    return {
      color,
      title: title(days),
      from: days[0]!.day,
      thick: 0.5 + 0.7 * (thick[i]! / most),
      tall: 70 + 30 * ranked[0]![i]!,
      story: [
        `${time(asleep)} of sleep a night`,
        whole(" steps a day")(mean(days.map((day) => day.steps))),
        `${workouts} ${workouts === 1 ? "workout" : "workouts"}`,
      ].join(", "),
    };
  });
}

/** The weeks of a year as books, to pull out and look into. */
export function ShelfHero({ today, children }: HeroProps) {
  const books = useMemo(() => booksOf(today), [today]);
  const [open, setOpen] = useState(books.length - 9);
  const book = books[open]!;
  const move = (event: KeyboardEvent<HTMLElement>) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(books.length - 1, open + by));
    setOpen(next);
    event.currentTarget
      .querySelector<HTMLElement>(`[data-book="${next}"]`)
      ?.focus();
  };
  return (
    <div className="shelf-hero">
      <div className="landing-claim">
        <h1>A year worth rereading</h1>
        <div>
          <p aria-live="polite">
            <strong>Week of {shortDate.format(dayDate(book.from))}</strong>
            {book.story}
          </p>
          {children}
        </div>
      </div>
      <div
        className="shelves"
        role="group"
        aria-label="Weeks of the year"
        onKeyDown={move}
      >
        {[0, 26].map((first) => (
          <div key={first}>
            {books.slice(first, first + 26).map((book, i) => {
              const index = first + i;
              return (
                <button
                  key={book.from}
                  type="button"
                  data-book={index}
                  data-solid=""
                  data-color={book.color}
                  aria-pressed={index === open}
                  aria-label={`Week of ${shortDate.format(dayDate(book.from))}: ${book.title}`}
                  tabIndex={index === open ? 0 : -1}
                  style={
                    {
                      "--thick": book.thick,
                      "--tall": `${book.tall}%`,
                      "--turn": i,
                    } as CSSProperties
                  }
                  onPointerEnter={() => setOpen(index)}
                  onFocus={() => setOpen(index)}
                  onClick={() => setOpen(index)}
                >
                  <span>{book.title}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
