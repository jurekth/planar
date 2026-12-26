import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { dayDate } from "@newfront/data/days";
import { deviation, mean } from "@newfront/data/statistics";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./claim-hero.css";

/** A day with the night that followed it. */
type Pair = SampleDay & { next: SampleDay };
type Hunch = {
  says: string;
  color: ItemColor;
  /** The days it is about, and what to call them and the others. */
  about: (day: Pair) => boolean;
  names: [string, string];
  of: (day: Pair) => number;
  range: [number, number];
  format: (value: number) => string;
};
const hunches: Hunch[] = [
  {
    says: "I sleep longer on weekends",
    color: "purple",
    about: (day) => [0, 6].includes(dayDate(day.day).getDay()),
    names: ["Weekends", "Weekdays"],
    of: (day) => day.asleep,
    range: [270, 580],
    format: time,
  },
  {
    says: "Reading helps me sleep",
    color: "blue",
    about: (day) => day.reading > 0,
    names: ["After reading", "After not reading"],
    of: (day) => day.next.asleep,
    range: [270, 580],
    format: time,
  },
  {
    says: "I walk more after a long night",
    color: "green",
    about: (day) => day.asleep >= 450,
    names: ["7h 30m or more", "Shorter nights"],
    of: (day) => day.steps,
    range: [0, 19000],
    format: whole(" steps"),
  },
  {
    says: "Meditating slows my heart",
    color: "teal",
    about: (day) => day.meditation > 0,
    names: ["After meditating", "After not meditating"],
    of: (day) => day.next.heartRate,
    range: [46, 68],
    format: (value) => `${value.toFixed(1)} bpm`,
  },
];
/** How many standard errors apart two averages must be to not be chance. */
const clear = 2.6;

function judge(hunch: Hunch, pairs: Pair[]) {
  const groups = [true, false].map((side) => {
    const days = pairs.filter((day) => hunch.about(day) === side);
    const values = days.map(hunch.of);
    return {
      days: days.map((day, i) => ({ day: day.day, value: values[i]! })),
      average: mean(values),
      error: deviation(values) ** 2 / values.length,
    };
  });
  const [there, others] = groups as [
    (typeof groups)[number],
    (typeof groups)[number],
  ];
  const apart =
    Math.abs(there.average - others.average) /
    Math.sqrt(there.error + others.error);
  return { groups, holds: apart > clear };
}

/** Hunches held against a year of days, where some turn out to be chance. */
export function ClaimHero({ today, children }: HeroProps) {
  const [judged] = useState(() => {
    const year = sampleYear(today);
    const pairs = year
      .slice(0, -1)
      .map((day, i) => ({ ...day, next: year[i + 1]! }));
    return hunches.map((hunch) => ({ ...hunch, ...judge(hunch, pairs) }));
  });
  const [at, setAt] = useState(1);
  const { color, names, groups, holds, range, format } = judged[at]!;
  const [low, high] = range;
  const place = (value: number) =>
    Math.max(0, Math.min(1, (value - low) / (high - low)));
  const [there, others] = groups;
  return (
    <div className="claim-hero">
      <div className="claim-text">
        <div className="landing-claim">
          <h1>Not every hunch holds up</h1>
          <p>
            Planar checks what you believe against what you recorded. If it
            could be chance, it keeps quiet.
          </p>
          {children}
        </div>
        <div className="claim-hunches" role="group" aria-label="Hunches">
          {judged.map(({ says, color }, i) => (
            <button
              key={says}
              type="button"
              aria-pressed={i === at}
              data-color={color}
              data-solid={i === at ? "" : undefined}
              onClick={() => setAt(i)}
            >
              {says}
            </button>
          ))}
        </div>
      </div>
      <section
        className="claim-proof"
        data-solid=""
        data-color={holds ? color : "gray"}
      >
        <h2 aria-live="polite">
          {holds ? "It holds up." : "Could be chance."}
        </h2>
        {groups.map(({ days, average }, side) => (
          <div key={side} className="claim-side">
            <p>
              <strong>{format(average)}</strong> {names[side]}
            </p>
            <div aria-hidden="true">
              {days.map(({ day, value }, i) => (
                <i
                  key={i}
                  style={
                    {
                      "--at": place(value),
                      // Spread evenly without a pattern.
                      "--high": ((i * 0.618) % 1).toFixed(3),
                    } as CSSProperties
                  }
                  title={day}
                />
              ))}
              <b style={{ "--at": place(average) } as CSSProperties} />
            </div>
          </div>
        ))}
        <p className="claim-why">
          {holds
            ? `${format(Math.abs(there!.average - others!.average))} apart, over ${there!.days.length + others!.days.length} days.`
            : `Only ${format(Math.abs(there!.average - others!.average))} apart. Any two piles of days differ by that.`}
        </p>
      </section>
    </div>
  );
}
