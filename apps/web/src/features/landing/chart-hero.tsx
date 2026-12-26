import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { dayDate } from "@newfront/data/days";
import { mean } from "@newfront/data/statistics";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./chart-hero.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const rounds: {
  ask: string;
  color: ItemColor;
  of: (day: SampleDay) => number;
  /** The bottom and top of the chart, and how finely it can be drawn. */
  range: [number, number];
  step: number;
  /** What most people would say. */
  say: number;
  format: (value: number) => string;
}[] = [
  {
    ask: "How long did you sleep?",
    color: "purple",
    of: (day) => day.asleep,
    range: [240, 600],
    step: 5,
    say: 480,
    format: time,
  },
  {
    ask: "How far did you walk?",
    color: "green",
    of: (day) => day.steps,
    range: [0, 16000],
    step: 100,
    say: 10000,
    format: whole(" steps"),
  },
  {
    ask: "How long did you read?",
    color: "blue",
    of: (day) => day.reading,
    range: [0, 80],
    step: 1,
    say: 30,
    format: time,
  },
];

/** Draw how the week went, then see how it really went. */
export function ChartHero({ today, children }: HeroProps) {
  const [week] = useState(() => sampleYear(today).slice(-7));
  const [at, setAt] = useState(0);
  const round = rounds[at]!;
  const [guess, setGuess] = useState(() => week.map(() => round.say));
  const [shown, setShown] = useState(false);
  const drawing = useRef(false);
  const [low, high] = round.range;
  const level = (value: number) =>
    Math.max(0, Math.min(1, (value - low) / (high - low)));
  const draw = (index: number, value: number) =>
    setGuess((guess) => guess.map((old, i) => (i === index ? value : old)));
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const { left, top, width, height } =
      event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * 7);
    const share = 1 - (event.clientY - top) / height;
    const value = low + Math.max(0, Math.min(1, share)) * (high - low);
    draw(
      Math.max(0, Math.min(6, index)),
      Math.round(value / round.step) * round.step,
    );
  };
  const off = mean(week.map((day, i) => Math.abs(round.of(day) - guess[i]!)));
  const next = () => {
    const to = (at + 1) % rounds.length;
    setAt(to);
    setShown(false);
    setGuess(week.map(() => rounds[to]!.say));
  };
  return (
    <div className="chart-hero">
      <div className="landing-claim">
        <h1>You’re wrong about last week</h1>
        <p>
          Everyone is. Draw your guess for this sample week, then see what
          Planar wrote down.
        </p>
        {children}
      </div>
      <section
        className="guess"
        data-solid=""
        data-color={round.color}
        data-shown={shown ? "" : undefined}
      >
        <header>
          <h2 aria-live="polite">
            {shown ? `Off by ${round.format(off)} a day` : round.ask}
          </h2>
          <Button size="lg" onClick={shown ? next : () => setShown(true)}>
            {shown ? "Try another" : "Show the truth"}
          </Button>
        </header>
        <div
          className="guess-chart"
          onPointerDown={(event) => {
            if (shown) return;
            drawing.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            follow(event);
          }}
          onPointerMove={(event) => {
            if (drawing.current) follow(event);
          }}
          onPointerUp={() => (drawing.current = false)}
          onPointerCancel={() => (drawing.current = false)}
        >
          {week.map((day, i) => (
            <div
              key={day.day}
              className="guess-day"
              style={
                {
                  "--true": level(round.of(day)),
                  "--guess": level(guess[i]!),
                  "--i": i,
                } as CSSProperties
              }
            >
              <i>
                <b>
                  {shown && round.format(round.of(day)).replace(" steps", "")}
                </b>
              </i>
            </div>
          ))}
          <svg viewBox="0 0 7 1" preserveAspectRatio="none" aria-hidden="true">
            <polyline
              points={guess
                .map((value, i) => `${i + 0.5},${1 - level(value)}`)
                .join(" ")}
            />
          </svg>
          {week.map((day, i) => (
            <input
              key={day.day}
              type="range"
              aria-label={`Your guess for ${weekday.format(dayDate(day.day))}`}
              aria-valuetext={round.format(guess[i]!)}
              disabled={shown}
              min={low}
              max={high}
              step={round.step}
              value={guess[i]}
              style={{ "--guess": level(guess[i]!), "--i": i } as CSSProperties}
              onChange={(event) => draw(i, event.currentTarget.valueAsNumber)}
            />
          ))}
        </div>
        <footer aria-hidden="true">
          {week.map(({ day }) => (
            <span key={day}>{weekday.format(dayDate(day))}</span>
          ))}
        </footer>
      </section>
    </div>
  );
}
