import { useState, type CSSProperties } from "react";
import { dayDate, shortDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./slot-hero.css";

const moods = ["Awful", "Meh", "Fine", "Good", "Great"];
const reels: { name: string; of: (day: SampleDay) => string }[] = [
  { name: "Day", of: ({ day }) => shortDate.format(dayDate(day)) },
  { name: "Asleep", of: ({ asleep }) => time(asleep) },
  { name: "Steps", of: ({ steps }) => whole()(steps) },
  { name: "Mood", of: ({ mood }) => moods[mood - 1]! },
];
/** How many days fly past before the one that stays. */
const passing = 14;

/** A machine that always pays out: a day of one's own. */
export function SlotHero({ today, children }: HeroProps) {
  const [year] = useState(() => sampleYear(today));
  const pick = () => Math.floor(Math.random() * year.length);
  const [spin, setSpin] = useState({ round: 0, from: 78, to: 78 });
  const [spinning, setSpinning] = useState(false);
  const pull = () => {
    setSpinning(true);
    const to = pick();
    setSpin({ round: spin.round + 1, from: spin.to, to });
  };
  // The same days on every reel, so that each row is a day that happened, and one
  // more on top, so that something shows above the one that stays.
  const strip = Array.from({ length: passing + 2 }, (_, row) => {
    const i = row - 1;
    if (i === 0) return year[spin.to]!;
    if (i === passing) return year[spin.from]!;
    return year[(spin.to + (row + 1) * 53) % year.length]!;
  });
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Try your luck with a random day</h1>
        <div>
          <p>
            Every pull is a day you’ve had. With Planar, you’ll know what was in
            it.
          </p>
          {children}
        </div>
      </div>
      <div className="hero-stage slot" data-solid="" data-color="pink">
        <div className="slot-reels" aria-live="polite">
          {reels.map(({ name, of }, reel) => (
            <div key={name} className="slot-reel">
              <span>{name}</span>
              <div>
                <div
                  key={spin.round}
                  data-spun={spin.round ? "" : undefined}
                  style={
                    { "--reel": reel, "--passing": passing } as CSSProperties
                  }
                  onAnimationEnd={() => {
                    if (reel === reels.length - 1) setSpinning(false);
                  }}
                >
                  {strip.map((day, i) => (
                    <b key={i} aria-hidden={i === 1 ? undefined : true}>
                      {of(day)}
                    </b>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="slot-lever"
          data-pulled={spinning ? "" : undefined}
          disabled={spinning}
          onClick={pull}
        >
          <i />
          Pull
        </button>
      </div>
    </div>
  );
}
