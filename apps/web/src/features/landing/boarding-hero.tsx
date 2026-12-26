import { useEffect, useState } from "react";
import { moveDay } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { dayDate } from "@newfront/data/days";
import { mean } from "@newfront/data/statistics";
import { clock, time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./boarding-hero.css";

const short = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const long = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const minuteNow = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

/** A night as a flight to tomorrow, leaving at the usual bedtime. */
export function BoardingHero({ today, children }: HeroProps) {
  const [{ leaves, arrives, takes }] = useState(() => {
    const nights = sampleYear(today).slice(-14);
    const leaves = Math.round(mean(nights.map(({ bedtime }) => bedtime)));
    const arrives = Math.round(mean(nights.map(({ wake }) => wake)));
    return {
      leaves: (leaves + 1440) % 1440,
      arrives,
      takes: arrives - leaves,
    };
  });
  const [now, setNow] = useState(minuteNow);
  const [checkedIn, setCheckedIn] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(minuteNow()), 10_000);
    return () => clearInterval(timer);
  }, []);
  const left = (leaves - now + 1440) % 1440;
  const from = short.format(dayDate(today)).toUpperCase();
  const to = short.format(dayDate(moveDay(today, 1))).toUpperCase();
  const facts = [
    ["Boarding", clock(leaves)],
    ["Lands", clock(arrives)],
    ["Flight time", time(takes)],
    ["Seat", "Left side"],
  ];
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Tomorrow is now boarding</h1>
        <div>
          <p>
            It leaves in {time(left)}, at your usual bedtime. Planar learned
            that from your last 14 nights.
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setCheckedIn(!checkedIn)}
            >
              {checkedIn ? "Stay up" : "Check in"}
            </Button>
          </div>
        </div>
      </div>
      <div className="hero-stage boarding" data-solid="" data-color="purple">
        <div className="pass" data-torn={checkedIn ? "" : undefined}>
          <section>
            <header>
              <span>Planar Night Lines</span>
              <span>{long.format(dayDate(today))}</span>
            </header>
            <p className="pass-route">
              {from}
              <svg viewBox="0 0 100 60" aria-label="to">
                <path d="M4 30h76M58 8l24 22-24 22" />
              </svg>
              {to}
            </p>
            <dl>
              {facts.map(([name, value]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="pass-stub">
            <span>{checkedIn ? "Good night" : "Admit one"}</span>
            <strong>{to}</strong>
            <dl>
              <div>
                <dt>Gate</dt>
                <dd>Bed</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>Off</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
