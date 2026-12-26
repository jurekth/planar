import { useEffect, useRef, useState } from "react";
import { type ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { dayDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import { still } from "./still";
import "./concept.css";
import "./torch-hero.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const colors: ItemColor[] = [
  "purple",
  "blue",
  "teal",
  "green",
  "yellow",
  "orange",
  "pink",
];
const moods = ["Awful", "Meh", "Fine", "Good", "Great"];

/** A week in the dark, with a light that shows as much as anyone remembers. */
export function TorchHero({ today, children }: HeroProps) {
  const [week] = useState(() => sampleYear(today).slice(-8, -1));
  const [lit, setLit] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const held = useRef(false);

  useEffect(() => {
    if (still()) return;
    let frame = 0;
    const wander = (now: number) => {
      if (!held.current) {
        const { style } = board.current!;
        style.setProperty("--x", `${50 + Math.sin(now / 2300) * 36}%`);
        style.setProperty("--y", `${50 + Math.sin(now / 1500) * 26}%`);
      }
      frame = requestAnimationFrame(wander);
    };
    frame = requestAnimationFrame(wander);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>You remember about this much</h1>
        <div>
          <p>
            That was last week. The rest of it happened too, it’s only dark in
            there.
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              aria-pressed={lit}
              onClick={() => setLit(!lit)}
            >
              {lit ? "Lights off" : "Turn on the light"}
            </Button>
          </div>
        </div>
      </div>
      <div
        className="torch"
        ref={board}
        data-lit={lit ? "" : undefined}
        onPointerMove={(event) => {
          held.current = true;
          const box = event.currentTarget.getBoundingClientRect();
          const { style } = event.currentTarget;
          style.setProperty("--x", `${event.clientX - box.left}px`);
          style.setProperty("--y", `${event.clientY - box.top}px`);
        }}
        onPointerLeave={() => {
          held.current = false;
        }}
      >
        <div>
          {week.map(({ day, asleep, steps, reading, training, mood }, i) => (
            <dl key={day} data-solid="" data-color={colors[i]}>
              <dt>{weekday.format(dayDate(day))}</dt>
              <dd>
                {time(asleep)} <span>asleep</span>
              </dd>
              <dd>
                {whole()(steps)} <span>steps</span>
              </dd>
              <dd>
                {training || reading ? time(training || reading) : "Rest"}{" "}
                <span>
                  {training ? "training" : reading ? "reading" : "day"}
                </span>
              </dd>
              <dd>
                {moods[mood - 1]} <span>mood</span>
              </dd>
            </dl>
          ))}
        </div>
      </div>
    </div>
  );
}
