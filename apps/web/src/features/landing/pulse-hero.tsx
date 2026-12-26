import { useEffect, useRef, useState, type CSSProperties } from "react";
import { mean } from "@newfront/data/statistics";
import { whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./pulse-hero.css";

/** Presses before the beat can be told, and how many of the latest count. */
const enough = 5;
const latest = 9;
/** Longer than any heart rests between two beats. */
const pause = 2400;

/** A pulse to tap along with, so the heart on screen beats like one's own. */
export function PulseHero({ today, children }: HeroProps) {
  const [resting] = useState(() => sampleYear(today).at(-1)!.heartRate);
  const [taps, setTaps] = useState<number[]>([]);
  const heart = useRef<SVGSVGElement>(null);
  const beats = taps.slice(1).map((tap, i) => tap - taps[i]!);
  const rate =
    taps.length >= enough ? Math.round(60_000 / mean(beats)) : undefined;
  const shown = rate ?? resting;
  const tap = () => {
    const now = performance.now();
    // Whoever stopped starts over.
    const goesOn = now - (taps.at(-1) ?? 0) < pause;
    setTaps(goesOn ? [...taps, now].slice(-latest) : [now]);
  };
  // It beats at the pace on display and jumps with every press.
  useEffect(() => {
    if (!taps.length) return;
    heart.current!.animate(
      [{ scale: 1 }, { scale: 1.13, offset: 0.25 }, { scale: 1 }],
      { duration: 260, easing: "ease-out" },
    );
  }, [taps]);
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>All it takes is two fingers</h1>
        <p>
          Find your pulse and press the heart in time with it. That’s all a
          heart rate is. Planar keeps it from there.
        </p>
        {children}
      </div>
      <button
        type="button"
        className="hero-stage pulse"
        data-solid=""
        data-color="pink"
        aria-label="Press with every heartbeat"
        onPointerDown={tap}
        onKeyDown={(event) => {
          if (event.repeat || (event.key !== " " && event.key !== "Enter"))
            return;
          tap();
        }}
      >
        <svg ref={heart} viewBox="0 0 100 92" aria-hidden="true">
          <path
            style={{ "--beat": `${60 / shown}s` } as CSSProperties}
            d="M50 90C22 68 2 50 2 28 2 12 14 2 27 2c10 0 18 6 23 15C55 8 63 2 73 2c13 0 25 10 25 26 0 22-20 40-48 62Z"
          />
        </svg>
        <span className="pulse-rate" aria-live="polite">
          <strong>
            {rate ?? (taps.length ? enough - taps.length : resting)}
          </strong>
          {rate
            ? "bpm, and that’s you"
            : taps.length
              ? "more presses"
              : "bpm in the sample"}
        </span>
        <span className="pulse-day">
          {rate
            ? `At this pace, ${whole(" beats")(rate * 1440)} a day`
            : "Press anywhere here, or use the space bar"}
        </span>
      </button>
    </div>
  );
}
