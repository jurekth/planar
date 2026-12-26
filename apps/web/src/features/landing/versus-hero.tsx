import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { mean } from "@newfront/data/statistics";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import { still } from "./still";
import "./concept.css";
import "./versus-hero.css";

function roundsOf(today: string) {
  const year = sampleYear(today);
  const trained = year.filter(({ training }) => training > 0).length;
  return [
    {
      what: "asleep a night",
      now: time(mean(year.map(({ asleep }) => asleep))),
      then: "6h 41m",
    },
    {
      what: "steps a day",
      now: whole()(mean(year.map(({ steps }) => steps))),
      then: "5,960",
    },
    { what: "workouts", now: String(trained), then: "97" },
    { what: "books", now: "19", then: "19" },
  ];
}

/** This year and last year in the same place, with a line to drag between them. */
export function VersusHero({ today, children }: HeroProps) {
  const [rounds] = useState(() => roundsOf(today));
  const [share, setShare] = useState(56);
  const [playing, setPlaying] = useState(() => !still());
  const holding = useRef(false);
  // It sways until someone takes it.
  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    let frame = 0;
    function step(now: number) {
      setShare(56 + 17 * Math.sin((now - start) / 1500));
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  const take = (share: number) => {
    setPlaying(false);
    setShare(Math.max(3, Math.min(97, share)));
  };
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    take(((event.clientX - left) / width) * 100);
  };
  const side = (year: "now" | "then") => (
    <div
      className="versus-side"
      data-solid=""
      data-side={year}
      data-color={year === "now" ? "orange" : "blue"}
    >
      <p>{year === "now" ? "You, this year" : "You, last year"}</p>
      <dl>
        {rounds.map((round) => (
          <div key={round.what}>
            <dd>{round[year]}</dd>
            <dt>{round.what}</dt>
          </div>
        ))}
      </dl>
    </div>
  );
  return (
    <div className="versus-hero">
      <div className="landing-claim">
        <h1>The only one to beat is you</h1>
        {children}
      </div>
      <div
        className="versus-ring"
        style={{ "--share": `${share}%` } as CSSProperties}
        onPointerDown={(event) => {
          holding.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          follow(event);
        }}
        onPointerMove={(event) => {
          if (holding.current) follow(event);
        }}
        onPointerUp={() => (holding.current = false)}
        onPointerCancel={() => (holding.current = false)}
      >
        {side("then")}
        {side("now")}
        <input
          type="range"
          aria-label="How much of this year to show"
          min={3}
          max={97}
          value={Math.round(share)}
          onChange={(event) => take(event.currentTarget.valueAsNumber)}
        />
        <span className="versus-line" aria-hidden="true">
          vs
        </span>
      </div>
    </div>
  );
}
