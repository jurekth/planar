import { useEffect, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { dayDate } from "@newfront/data/days";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { still } from "./still";
import "./concept.css";
import "./recap-hero.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
type Scene = { color: ItemColor; big: string; line: string };

/** The one of the days that has most of something. */
const most = (days: SampleDay[], of: (day: SampleDay) => number) =>
  days.reduce((best, day) => (of(day) > of(best) ? day : best));

function scenesOf(today: string): Scene[] {
  const week = sampleYear(today).slice(-7, -1);
  const on = ({ day }: SampleDay) => weekday.format(dayDate(day));
  const walked = most(week, ({ steps }) => steps);
  const late = most(week, ({ bedtime }) => bedtime);
  const short = most(week, ({ asleep }) => -asleep);
  const read = most(week, ({ reading }) => reading);
  const best = most(week, ({ mood }) => mood);
  return [
    {
      color: "purple",
      big: clock(late.bedtime + 1440),
      line: `One more episode, you said, the night before ${on(late)}.`,
    },
    {
      color: "blue",
      big: time(short.asleep),
      line: `Everything that went wrong on ${on(short)} had slept this long.`,
    },
    {
      color: "teal",
      big: whole()(walked.steps),
      line: `Steps on ${on(walked)}. No one asked, so you told no one.`,
    },
    {
      color: "green",
      big: time(read.reading),
      line: `With a book on ${on(read)}, phone in the other room.`,
    },
    {
      color: "pink",
      big: `${best.mood} of 5`,
      line: `And yet ${on(best)} was the best day of the week.`,
    },
    {
      color: "orange",
      big: weekday.format(dayDate(today)),
      line: "And now, the new episode.",
    },
  ];
}

/** Last week the way a series sums up what came before. */
export function RecapHero({ today, children }: HeroProps) {
  const [scenes] = useState(() => scenesOf(today));
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(still);
  const last = at === scenes.length - 1;
  useEffect(() => {
    if (paused || last) return;
    const timer = setTimeout(() => setAt(at + 1), 3400);
    return () => clearTimeout(timer);
  }, [at, last, paused]);
  const { color, big, line } = scenes[at]!;
  return (
    <div className="hero-full recap">
      <div className="recap-scene" data-solid="" data-color={color}>
        <h1>Previously on you</h1>
        <strong key={at}>{big}</strong>
      </div>
      <div className="recap-foot">
        <p key={at} aria-live="polite">
          {line}
        </p>
        <div className="recap-parts">
          {scenes.map(({ big, color }, i) => (
            <button
              key={color}
              type="button"
              aria-label={big}
              aria-current={i === at}
              onClick={() => {
                setPaused(true);
                setAt(i);
              }}
            >
              <i
                data-state={i < at ? "seen" : i === at ? "now" : undefined}
                data-paused={paused || last ? "" : undefined}
                style={{ "--takes": "3400ms" } as CSSProperties}
              />
            </button>
          ))}
        </div>
        <div className="landing-actions">
          {children}
          <Button
            size="lg"
            variant="secondary"
            onClick={() => {
              setPaused(false);
              setAt(last ? 0 : scenes.length - 1);
            }}
          >
            {last ? "Watch again" : "Skip recap"}
          </Button>
        </div>
      </div>
    </div>
  );
}
