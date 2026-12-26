import { useState } from "react";
import { dayMinutes } from "@newfront/domain";
import { dayDate } from "@newfront/data/days";
import { clock, time } from "@newfront/data/vitals";
import { Letter, Moon, Word } from "../letter";
import { sampleYear } from "../sample";
import { Part } from "./part";

const shownNights = 14;
const named = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});

/** Two weeks of nights, each hanging from its bedtime down to waking up. */
export function SleepPart({ today }: { today: string }) {
  const [nights] = useState(() => sampleYear(today).slice(-shownNights));
  const [open, setOpen] = useState(shownNights - 1);
  const night = nights[open]!;
  const evening = Math.min(...nights.map(({ bedtime }) => bedtime));
  const morning = Math.max(...nights.map(({ wake }) => wake));
  const share = (minutes: number) => (minutes / (morning - evening)) * 100;
  const name = (day: string) => named.format(dayDate(day));
  return (
    <Part
      id="sleep"
      label="How you slept"
      title={
        <>
          <Word>
            H
            <Letter form="o" color="purple">
              <Moon />
            </Letter>
            w
          </Word>{" "}
          you slept
        </>
      }
      text="Each bar runs from bedtime to waking up. Pick a night to see how long you slept."
      className="part-sleep"
    >
      <p className="part-told" aria-live="polite">
        On {name(night.day)}, you slept <strong>{time(night.asleep)}</strong>,
        from {clock((night.bedtime + dayMinutes) % dayMinutes)} to{" "}
        {clock(night.wake)}.
      </p>
      <ol data-color="purple">
        {nights.map(({ day, bedtime, wake }, i) => (
          <li key={day}>
            <button
              type="button"
              aria-label={name(day)}
              aria-pressed={i === open}
              onPointerEnter={() => setOpen(i)}
              onFocus={() => setOpen(i)}
              onClick={() => setOpen(i)}
            >
              <i
                style={{
                  top: `${share(bedtime - evening)}%`,
                  height: `${share(wake - bedtime)}%`,
                }}
              />
            </button>
          </li>
        ))}
      </ol>
    </Part>
  );
}
