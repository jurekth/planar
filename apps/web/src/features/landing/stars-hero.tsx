import { useState } from "react";
import { dayDate } from "@newfront/data/days";
import { clock, time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./stars-hero.css";

/** The signs with their symbols, kept from turning into emoji. */
const signs = [
  ["Aries", "♈"],
  ["Taurus", "♉"],
  ["Gemini", "♊"],
  ["Cancer", "♋"],
  ["Leo", "♌"],
  ["Virgo", "♍"],
  ["Libra", "♎"],
  ["Scorpio", "♏"],
  ["Sagittarius", "♐"],
  ["Capricorn", "♑"],
  ["Aquarius", "♒"],
  ["Pisces", "♓"],
].map(([name, symbol]) => ({ name: name!, symbol: `${symbol}\uFE0E` }));
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });

/** Horoscopes that all say the same, next to what the week really shows. */
export function StarsHero({ today, children }: HeroProps) {
  const [night] = useState(() =>
    sampleYear(today)
      .slice(-7)
      .reduce((short, day) => (day.asleep < short.asleep ? day : short)),
  );
  const [read, setRead] = useState<string[]>(["Leo"]);
  const sign = read.at(-1)!;
  return (
    <div className="hero-full stars" data-solid="" data-color="purple">
      <div className="landing-claim">
        <h1>Mercury is fine. You’re tired.</h1>
        <p>
          On {weekday.format(dayDate(night.day))} you went to bed at{" "}
          {clock(night.bedtime + 1440)} and slept {time(night.asleep)}, the
          least all week. No planet was involved.
        </p>
        {children}
      </div>
      <figure>
        <figcaption>{sign} this week</figcaption>
        <blockquote key={sign} aria-live="polite">
          Something will ask for your energy. Rest when you can.
        </blockquote>
        <p>
          {new Set(read).size > 2
            ? "Yes, they all say that."
            : "Pick your sign. We’ll wait."}
        </p>
      </figure>
      <div className="stars-signs" role="group" aria-label="Sign">
        {signs.map(({ name, symbol }) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === sign}
            onClick={() => setRead([...read, name])}
          >
            <b aria-hidden="true">{symbol}</b>
            <span>{name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
