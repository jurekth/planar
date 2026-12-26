import { useState, type CSSProperties } from "react";
import { dayNumber, moveDay, moveMonths } from "@newfront/domain";
import { Input } from "@newfront/ui/components/input";
import { dayDate } from "@newfront/data/days";
import { mean } from "@newfront/data/statistics";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./odometer-hero.css";

const date = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
});
const drums = 5;
const oldest = -120 * 12;

/** The days someone has lived, on the counter of a car. */
export function OdometerHero({ today, children }: HeroProps) {
  const [born, setBorn] = useState(() => moveMonths(today, -34 * 12 - 5));
  const [asleep] = useState(
    () => mean(sampleYear(today).map(({ asleep }) => asleep)) / 1440,
  );
  const days = dayNumber(today) - dayNumber(born);
  const round = (Math.floor(days / 1000) + 1) * 1000;
  const facts = [
    [whole()(days * asleep), "of them asleep, at your rate"],
    [
      date.format(dayDate(moveDay(born, round))),
      `when it turns ${whole()(round)}`,
    ],
  ];
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>How many days have you got on the clock?</h1>
        <div>
          <label className="odometer-born">
            <span>Born on</span>
            <Input
              type="date"
              value={born}
              min={moveMonths(today, oldest)}
              max={today}
              onChange={(event) => {
                const { value, validity } = event.currentTarget;
                // While a year is typed, the date isn't one yet.
                if (value && validity.valid) setBorn(value);
              }}
            />
          </label>
          {children}
        </div>
      </div>
      <div className="hero-stage odometer" data-solid="" data-color="orange">
        <div
          className="odometer-drums"
          role="img"
          aria-label={`${whole()(days)} days`}
        >
          {Array.from({ length: drums }, (_, i) => {
            const digit = Math.floor(days / 10 ** (drums - 1 - i)) % 10;
            return (
              <div key={i} style={{ "--digit": digit } as CSSProperties}>
                <span>
                  {Array.from({ length: 10 }, (_, digit) => (
                    <b key={digit}>{digit}</b>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
        <dl>
          {facts.map(([value, name]) => (
            <div key={name}>
              <dd>{value}</dd>
              <dt>{name}</dt>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
