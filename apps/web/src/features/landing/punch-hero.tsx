import { useState, type CSSProperties } from "react";
import { DumbbellIcon, SleepIcon } from "@newfront/ui/components/icons";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./punch-hero.css";

const slots = 10;

/** A loyalty card for showing up, where the last one is a day off. */
export function PunchHero({ children }: HeroProps) {
  const [punched, setPunched] = useState(3);
  const full = punched === slots;
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>Become your own regular</h1>
        <p aria-live="polite">
          {full
            ? "Ten out of ten. Tomorrow is on the house, so stay in bed."
            : `Nine workouts, and the tenth is a day off. ${slots - 1 - punched || "None"} to go.`}
        </p>
        {children}
      </div>
      <div className="hero-stage punch-stage" data-solid="" data-color="teal">
        <div className="punch" data-full={full ? "" : undefined}>
          <header>
            <strong>Workouts</strong>
            <span>{punched} of 10</span>
          </header>
          <ol>
            {Array.from({ length: slots }, (_, i) => {
              const free = i === slots - 1;
              const done = i < punched;
              return (
                <li
                  key={i}
                  style={{ "--turn": (i * 47) % 40 } as CSSProperties}
                >
                  <button
                    type="button"
                    data-done={done ? "" : undefined}
                    disabled={i > punched || (done && i < punched - 1)}
                    aria-label={
                      done
                        ? `Take back workout ${i + 1}`
                        : free
                          ? "Take the day off"
                          : `Punch workout ${i + 1}`
                    }
                    onClick={() => setPunched(done ? i : i + 1)}
                  >
                    {done ? (
                      free ? (
                        <SleepIcon />
                      ) : (
                        <DumbbellIcon />
                      )
                    ) : free ? (
                      "Free"
                    ) : (
                      i + 1
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
          <p>Not transferable. No one can do it for you.</p>
        </div>
      </div>
    </div>
  );
}
