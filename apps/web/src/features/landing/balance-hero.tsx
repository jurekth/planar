import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./balance-hero.css";

type Load = { name: string; hours: number; color: ItemColor };
const sides: { name: string; loads: Load[] }[] = [
  {
    name: "Have to",
    loads: [
      { name: "Work", hours: 40, color: "blue" },
      { name: "Chores", hours: 9, color: "teal" },
      { name: "Commute", hours: 6, color: "gray" },
    ],
  },
  {
    name: "Want to",
    loads: [
      { name: "Friends", hours: 14, color: "pink" },
      { name: "Doing nothing", hours: 12, color: "yellow" },
      { name: "Climbing", hours: 8, color: "orange" },
      { name: "Reading", hours: 6, color: "green" },
    ],
  },
];
const steepest = 8;

/** A week on a seesaw, where every block can be put down or picked up. */
export function BalanceHero({ children }: HeroProps) {
  const [on, setOn] = useState(["Work", "Chores", "Friends", "Reading"]);
  const [have, want] = sides.map(({ loads }) =>
    loads.reduce(
      (sum, { name, hours }) => sum + (on.includes(name) ? hours : 0),
      0,
    ),
  ) as [number, number];
  const lean = Math.max(-1, Math.min(1, (want - have) / 26)) * steepest;
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>
          {Math.abs(want - have) <= 3
            ? "Look, it balances"
            : "Does your week balance?"}
        </h1>
        <div>
          <p>
            Put things on and take them off. Every block is as big as the hours
            it takes.
          </p>
          {children}
        </div>
      </div>
      <div className="balance">
        <div
          className="balance-plank"
          style={{ "--lean": `${lean}deg` } as CSSProperties}
        >
          {sides.map(({ name, loads }, side) => (
            <div key={name}>
              <ul>
                {loads
                  .filter(({ name }) => on.includes(name))
                  .map(({ name, hours, color }) => (
                    <li
                      key={name}
                      data-solid=""
                      data-color={color}
                      style={{ "--hours": hours } as CSSProperties}
                    >
                      <button
                        type="button"
                        aria-label={`Take off ${name}, ${hours} hours`}
                        onClick={() => setOn(on.filter((at) => at !== name))}
                      >
                        {name}
                        <b>{hours}h</b>
                      </button>
                    </li>
                  ))}
              </ul>
              <span>
                {name}, <b>{side ? want : have}h</b>
              </span>
            </div>
          ))}
        </div>
        <i className="balance-foot" aria-hidden="true" />
        <div className="balance-rest" role="group" aria-label="Put on">
          {sides
            .flatMap(({ loads }) => loads)
            .filter(({ name }) => !on.includes(name))
            .map(({ name, hours, color }) => (
              <button
                key={name}
                type="button"
                data-solid=""
                data-color={color}
                onClick={() => setOn([...on, name])}
              >
                {name}, {hours}h
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
