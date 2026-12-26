import { useState } from "react";
import { Button } from "@newfront/ui/components/button";
import { dayDate, shortDate } from "@newfront/data/days";
import { time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./captcha-hero.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const limit = 7 * 60;

/** A test no person can pass, since nobody remembers their nights. */
export function CaptchaHero({ today, children }: HeroProps) {
  const [nights] = useState(() => sampleYear(today).slice(-10, -1));
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [checked, setChecked] = useState(false);
  const right = nights.filter(
    ({ day, asleep }) => chosen.has(day) === asleep < limit,
  ).length;
  const toggle = (day: string) => {
    const next = new Set(chosen);
    if (!next.delete(day)) next.add(day);
    setChosen(next);
  };
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>Prove you’re human</h1>
        <p aria-live="polite">
          {!checked
            ? "These are your own last nine nights, so it should be easy."
            : right === nights.length
              ? "All nine? Suspicious. Only Planar remembers nights like that."
              : `${right} of ${nights.length} right. Forgetting is very human. Planar does the remembering.`}
        </p>
        {children}
      </div>
      <div className="hero-stage captcha-stage" data-solid="" data-color="blue">
        <div className="captcha">
          <header data-solid="" data-color="blue">
            <p>Select every night you slept</p>
            <h2>less than 7 hours</h2>
          </header>
          <div>
            {nights.map(({ day, asleep }) => {
              const picked = chosen.has(day);
              const short = asleep < limit;
              return (
                <button
                  key={day}
                  type="button"
                  data-solid={checked || undefined}
                  data-color={picked === short ? "green" : "pink"}
                  aria-pressed={picked}
                  disabled={checked}
                  onClick={() => toggle(day)}
                >
                  <span>{weekday.format(dayDate(day))}</span>
                  <b>
                    {checked ? time(asleep) : shortDate.format(dayDate(day))}
                  </b>
                </button>
              );
            })}
          </div>
          <footer>
            <span>
              {checked ? "Colored by who was right" : "I’m not a robot"}
            </span>
            <Button
              size="lg"
              onClick={() => {
                if (checked) setChosen(new Set());
                setChecked(!checked);
              }}
            >
              {checked ? "Try again" : "Verify"}
            </Button>
          </footer>
        </div>
      </div>
    </div>
  );
}
