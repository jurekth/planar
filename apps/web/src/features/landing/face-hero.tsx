import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./face-hero.css";

const moods: { label: string; color: ItemColor; says: string }[] = [
  { label: "Awful", color: "blue", says: "Noted. Tomorrow is another one." },
  {
    label: "Meh",
    color: "teal",
    says: "It happens. Planar looks for the reason.",
  },
  { label: "Fine", color: "green", says: "Fine is fine." },
  { label: "Good", color: "orange", says: "Nice. Let’s find out what did it." },
  { label: "Great", color: "yellow", says: "Whatever this was, do it again." },
];
const last = moods.length - 1;
/** A mouth from a frown to a grin, between -1 and 1. */
const mouth = (joy: number) => {
  const ends = 60 - joy * 34;
  const upper = 60 + joy * 34;
  // It opens as it gets happier.
  const lower = upper + Math.max(0, joy - 0.25) * 120;
  return `M12,${ends} Q150,${upper} 288,${ends} Q150,${lower + joy * 22} 12,${ends}Z`;
};

/** The whole screen is a face, which feels what it is told. */
export function FaceHero({ children }: HeroProps) {
  const [mood, setMood] = useState(3);
  const [told, setTold] = useState(false);
  const [joy, setJoy] = useState(0.5);
  const face = useRef<HTMLDivElement>(null);
  const aim = mood / (last / 2) - 1;
  // Paths of the same shape glide in few browsers, so it moves by hand.
  const shown = useRef(joy);
  useEffect(() => {
    if (still()) return setJoy(aim);
    const from = shown.current;
    const start = performance.now();
    let frame = 0;
    function step(now: number) {
      const passed = Math.min(1, (now - start) / 520);
      // A little too far, then back.
      const eased = 1 + 2.2 * (passed - 1) ** 3 + 1.2 * (passed - 1) ** 2;
      shown.current = from + (aim - from) * eased;
      setJoy(shown.current);
      if (passed < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [aim]);
  useEffect(() => {
    if (told || still()) return;
    const timer = setTimeout(() => setMood((mood) => (mood + 2) % 5), 2200);
    return () => clearTimeout(timer);
  }, [told, mood]);
  const tell = (mood: number) => {
    setTold(true);
    setMood(mood);
  };
  return (
    <div
      ref={face}
      className="face-hero"
      data-color={moods[mood]!.color}
      data-solid=""
      onPointerMove={(event) => {
        const { left, top, width, height } =
          event.currentTarget.getBoundingClientRect();
        const { style } = event.currentTarget;
        style.setProperty(
          "--look-x",
          String((event.clientX - left) / width - 0.5),
        );
        style.setProperty(
          "--look-y",
          String((event.clientY - top) / height - 0.5),
        );
      }}
    >
      <div className="landing-claim">
        <h1>How was today?</h1>
        <p aria-live="polite">
          {told
            ? moods[mood]!.says
            : "Say it once a day. Planar finds out what the good ones have in common."}
        </p>
      </div>
      <div
        className="face"
        aria-hidden="true"
        style={{ "--joy": joy } as CSSProperties}
      >
        <i />
        <i />
        <svg viewBox="0 0 300 150">
          <path d={mouth(joy)} />
        </svg>
      </div>
      <div className="face-moods" role="group" aria-label="Mood">
        {moods.map(({ label }, i) => (
          <button
            key={label}
            type="button"
            aria-pressed={told && i === mood}
            data-now={i === mood ? "" : undefined}
            onClick={() => tell(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
