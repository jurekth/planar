import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { clock } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./timer-hero.css";

/** The timer started at nine in the evening and was found the next morning. */
const started = 21 * 60;
const found = 684;
const longest = 780;
const ticks = [0, 180, 360, 540, 720];
/** What to say to a length, from the longest down. */
const remarks: { from: number; color: ItemColor; text: string }[] = [
  { from: 600, color: "pink", text: "You fell asleep. The timer didn’t." },
  { from: 180, color: "pink", text: "Still asleep at that point." },
  { from: 75, color: "orange", text: "It wasn’t that good a book." },
  { from: 46, color: "orange", text: "Nearly there." },
  { from: 25, color: "blue", text: "That sounds more like it." },
  { from: 0, color: "teal", text: "Now you’re being modest." },
];

/** A timer that was left running, to pull back to what really happened. */
export function TimerHero({ children }: HeroProps) {
  const [minutes, setMinutes] = useState(found);
  const { color, text } = remarks.find(({ from }) => minutes >= from)!;
  return (
    <div className="timer-hero">
      <div className="landing-claim">
        <h1>You didn’t read for eleven hours</h1>
        <div>
          <p>
            You forgot to press stop. Pull the timer back to when you put the
            book down, and the record is right again.
          </p>
          {children}
        </div>
      </div>
      <div
        className="timer-stage"
        data-solid=""
        data-color={color}
        style={{ "--share": minutes / longest } as CSSProperties}
      >
        <output>
          <strong>
            {Math.floor(minutes / 60)}
            <i>:</i>
            {String(minutes % 60).padStart(2, "0")}
          </strong>
          <span>{text}</span>
        </output>
        <div className="timer-bar">
          <i>
            <b>{clock(started + minutes)}</b>
          </i>
          <input
            type="range"
            aria-label="Read until"
            aria-valuetext={clock(started + minutes)}
            min={0}
            max={longest}
            value={minutes}
            onChange={(event) => setMinutes(event.currentTarget.valueAsNumber)}
          />
        </div>
        <div className="timer-ticks" aria-hidden="true">
          {ticks.map((tick) => (
            <span
              key={tick}
              style={{ "--at": tick / longest } as CSSProperties}
            >
              {clock(started + tick).replace(":00", "")}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
