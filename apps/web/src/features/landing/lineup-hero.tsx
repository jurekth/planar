import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./lineup-hero.css";

const suspects: {
  name: string;
  minutes: number;
  color: ItemColor;
  says: string;
}[] = [
  {
    name: "Laundry",
    minutes: 50,
    color: "teal",
    says: "I was in the machine. Ask anyone.",
  },
  {
    name: "A quick video",
    minutes: 215,
    color: "pink",
    says: "It was one video. And then the next one.",
  },
  {
    name: "Groceries",
    minutes: 75,
    color: "green",
    says: "You went in hungry. That’s on you.",
  },
  {
    name: "The nap",
    minutes: 130,
    color: "purple",
    says: "They said twenty minutes. I didn’t correct them.",
  },
  {
    name: "Brunch",
    minutes: 165,
    color: "yellow",
    says: "Service was slow. Ask Mara.",
  },
  {
    name: "Lost keys",
    minutes: 25,
    color: "orange",
    says: "We were in the door the whole time.",
  },
];
const longest = Math.max(...suspects.map(({ minutes }) => minutes));
const hours = [1, 2, 3, 4];
const tallest = 4.4 * 60;

/** The things that took a Sunday, lined up by how much of it they took. */
export function LineupHero({ children }: HeroProps) {
  const [accused, setAccused] = useState<number>();
  const suspect = accused === undefined ? undefined : suspects[accused]!;
  const guilty = suspect?.minutes === longest;
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Who stole your Sunday?</h1>
        <div>
          <p aria-live="polite">
            {!suspect
              ? "It was there this morning. Six suspects, and one of them took most of it. Point at someone."
              : guilty
                ? `${time(suspect.minutes)}. That’s the one. Planar had the times all along.`
                : `Only ${time(suspect.minutes)}. Not your thief, so look again.`}
          </p>
          {children}
        </div>
      </div>
      <div className="hero-stage lineup" data-solid="" data-color="blue">
        {hours.map((hour) => (
          <i
            key={hour}
            className="lineup-line"
            style={{ "--share": (hour * 60) / tallest } as CSSProperties}
          >
            {hour}h
          </i>
        ))}
        <div className="lineup-row">
          {suspects.map(({ name, minutes, color, says }, i) => (
            <button
              key={name}
              type="button"
              data-solid=""
              data-color={color}
              aria-pressed={i === accused}
              data-out={accused !== undefined && i !== accused ? "" : undefined}
              style={
                {
                  "--share": minutes / tallest,
                  "--i": i,
                } as CSSProperties
              }
              onClick={() => setAccused(i === accused ? undefined : i)}
            >
              <span className="lineup-eyes" aria-hidden="true">
                <i />
                <i />
              </span>
              <b>{name}</b>
              {i === accused && <q>{says}</q>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
