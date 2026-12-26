import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./mixer-hero.css";

const channels: { name: string; color: ItemColor }[] = [
  { name: "Sleep", color: "purple" },
  { name: "Work", color: "blue" },
  { name: "Screen", color: "pink" },
  { name: "Friends", color: "green" },
  { name: "Sport", color: "orange" },
  { name: "The rest", color: "yellow" },
];
const day = 1440;
const step = 15;
const highest = 960;

/** Gives one channel its new share and takes it from the others in proportion. */
function mix(levels: number[], channel: number, to: number) {
  const others = day - levels[channel]!;
  const left = day - to;
  const next = levels.map((level, i) =>
    i === channel
      ? to
      : Math.round((others ? (level / others) * left : left / 5) / step) * step,
  );
  // Rounding leaves a few minutes over, which the largest other one takes.
  const over = day - next.reduce((sum, level) => sum + level, 0);
  const largest = next.reduce(
    (best, level, i) =>
      i !== channel && (best < 0 || level > next[best]!) ? i : best,
    -1,
  );
  next[largest]! += over;
  return next;
}

/** A mixing desk where every fader pulls on the others, as a day has only 24 hours. */
export function MixerHero({ children }: HeroProps) {
  const [levels, setLevels] = useState([435, 480, 195, 90, 45, 195]);
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>It always adds up to 24 hours</h1>
        <div>
          <p>
            Push one up and the others go down. Planar shows what your screen
            time really cost you.
          </p>
          {children}
        </div>
      </div>
      <div className="mixer">
        {channels.map(({ name, color }, i) => (
          <label
            key={name}
            data-solid=""
            data-color={color}
            style={{ "--level": levels[i]! / highest } as CSSProperties}
          >
            <i aria-hidden="true" />
            <strong>{time(levels[i]!)}</strong>
            <span>{name}</span>
            <input
              type="range"
              aria-label={name}
              aria-valuetext={time(levels[i]!)}
              min={0}
              max={highest}
              step={step}
              value={levels[i]}
              onChange={(event) =>
                setLevels(mix(levels, i, event.currentTarget.valueAsNumber))
              }
            />
          </label>
        ))}
      </div>
    </div>
  );
}
