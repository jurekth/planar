import { useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./ten-hero.css";

const goal = 10;
/** How far off a try may be to earn its words, from the closest up. */
const verdicts: { within: number; color: ItemColor; text: string }[] = [
  { within: 0.15, color: "green", text: "Are you a clock?" },
  { within: 0.7, color: "teal", text: "Very close." },
  { within: 2, color: "orange", text: "Not bad, for a feeling." },
  { within: Infinity, color: "pink", text: "And that was only ten seconds." },
];
const judge = (seconds: number) =>
  verdicts.find(({ within }) => Math.abs(seconds - goal) <= within)!;

/** Ten seconds to guess, which shows how well anyone can feel time. */
export function TenHero({ children }: HeroProps) {
  const [started, setStarted] = useState<number>();
  const [tries, setTries] = useState<number[]>([]);
  const running = started !== undefined;
  const last = tries.at(-1);
  const verdict = last === undefined ? undefined : judge(last);
  const press = () => {
    const now = performance.now();
    if (running) {
      setTries([...tries, (now - started) / 1000].slice(-6));
      setStarted(undefined);
    } else setStarted(now);
  };
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Can you feel ten seconds?</h1>
        <div>
          <p>
            Press, wait, press again. Then imagine guessing how long you slept,
            worked or scrolled today.
          </p>
          {children}
        </div>
      </div>
      <button
        type="button"
        className="hero-stage ten"
        data-solid=""
        data-color={running ? "purple" : (verdict?.color ?? "blue")}
        data-running={running ? "" : undefined}
        onClick={press}
      >
        <span className="ten-number" aria-live="polite">
          {running ? (
            <i aria-label="Counting" />
          ) : last === undefined ? (
            "10.0"
          ) : (
            last.toFixed(1)
          )}
        </span>
        <span className="ten-text">
          {running
            ? "Press again when ten seconds are over"
            : verdict
              ? `${verdict.text} Press to try again.`
              : "Press to start"}
        </span>
        <span className="ten-line" aria-hidden="true">
          <b />
          {tries.map((seconds, i) => (
            <i
              key={i}
              data-last={i === tries.length - 1 ? "" : undefined}
              style={
                {
                  "--at": Math.max(0, Math.min(1, seconds / (2 * goal))),
                } as CSSProperties
              }
            />
          ))}
          <span>0</span>
          <span>10 seconds</span>
          <span>20</span>
        </span>
      </button>
    </div>
  );
}
