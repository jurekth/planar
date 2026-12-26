import {
  useEffect,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { dayMinutes, type ItemColor } from "@newfront/domain";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleNight, sampleYear } from "./sample";
import { still } from "./still";
import "./concept.css";
import "./clock-hero.css";

type Part = {
  from: number;
  color: ItemColor;
  tell: (minute: number) => string;
};
/** One day without gaps, each part up to the start of the next. */
function partsOf(today: string): Part[] {
  const night = sampleNight(today);
  const woke = (night.from + night.length) % dayMinutes;
  const walked = sampleYear(today).at(-1)!.steps;
  const steps = (minute: number) =>
    whole(" steps so far")(((minute - woke) / (1320 - woke)) * walked);
  const said = (text: string) => () => text;
  return [
    {
      from: 0,
      color: "purple",
      tell: (minute) =>
        `Asleep for ${time((minute + dayMinutes - night.from) % dayMinutes)}`,
    },
    { from: woke, color: "pink", tell: said("Breakfast, 480 kcal") },
    { from: 465, color: "teal", tell: said("Book train tickets") },
    { from: 530, color: "yellow", tell: steps },
    { from: 555, color: "blue", tell: said("Stand-up") },
    {
      from: 600,
      color: "teal",
      tell: (minute) =>
        `Focus round ${Math.floor((minute - 600) / 37.5) + 1} of 4`,
    },
    { from: 750, color: "green", tell: said("Lunch with Mara") },
    { from: 825, color: "yellow", tell: steps },
    { from: 915, color: "pink", tell: said("Call Ana, she turns 34") },
    { from: 960, color: "blue", tell: said("Dentist") },
    { from: 1020, color: "yellow", tell: steps },
    {
      from: 1110,
      color: "orange",
      tell: (minute) => `Climbing for ${time(Math.max(1, minute - 1110))}`,
    },
    { from: 1180, color: "pink", tell: said("Dinner, 640 kcal") },
    {
      from: 1250,
      color: "blue",
      tell: (minute) => `Reading for ${time(Math.max(1, minute - 1250))}`,
    },
    { from: 1310, color: "green", tell: said("Meditating for 10m") },
    { from: night.from, color: "purple", tell: said("Going to sleep") },
  ];
}
const rest = 2600;
const glide = 1100;

/** A whole day to move through, as large and as colorful as the screen. */
export function ClockHero({ today, children }: HeroProps) {
  const [parts] = useState(() => partsOf(today));
  const partAt = (minute: number) =>
    parts.findLastIndex(({ from }) => from <= minute);
  const ends = (i: number) => parts[i + 1]?.from ?? dayMinutes;
  const [minute, setMinute] = useState(750);
  const [playing, setPlaying] = useState(() => !still());
  /** The minute on display while time glides on by itself. */
  const [shown, setShown] = useState(minute);

  // Left alone, it goes on to the middle of the next part.
  useEffect(() => {
    if (!playing) return;
    const next = (partAt(minute) + 1) % parts.length;
    const to = Math.round((parts[next]!.from + ends(next)) / 2);
    let frame = 0;
    const timer = setTimeout(() => {
      const start = performance.now();
      function step(now: number) {
        const passed = Math.min(1, (now - start) / glide);
        const eased =
          passed < 0.5 ? 2 * passed ** 2 : 1 - 2 * (1 - passed) ** 2;
        // Past midnight the day begins again.
        const ahead = to < minute ? to + dayMinutes : to;
        setShown(Math.round(minute + (ahead - minute) * eased) % dayMinutes);
        if (passed < 1) frame = requestAnimationFrame(step);
        else setMinute(to);
      }
      frame = requestAnimationFrame(step);
    }, rest);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
    // Each arrival sets the minute, which starts the next stretch.
  }, [playing, minute]);
  const display = playing ? shown : minute;
  const now = partAt(display);
  const { color, tell } = parts[now]!;
  const [digits, half] = clock(display).split(" ");

  const choose = (minute: number) => {
    setPlaying(false);
    setMinute(Math.max(0, Math.min(dayMinutes - 1, Math.round(minute))));
  };
  const follow = (event: PointerEvent<HTMLElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    choose(((event.clientX - left) / width) * dayMinutes);
  };
  return (
    <div
      className="clock-hero"
      data-solid=""
      data-color={color}
      onPointerMove={(event) => {
        if (event.pointerType === "mouse") follow(event);
      }}
    >
      <div className="landing-claim">
        <h1>What do you do all day?</h1>
        {children}
      </div>
      <p>
        <span>{tell(display)}</span>
        <strong>
          {digits}
          <small>{half}</small>
        </strong>
      </p>
      <div
        className="clock-day"
        style={{ "--at": display / dayMinutes } as CSSProperties}
        onPointerDown={follow}
        onPointerMove={(event) => {
          if (event.buttons) follow(event);
        }}
      >
        {parts.map(({ from }, i) => (
          <i
            key={from}
            data-now={i === now ? "" : undefined}
            style={{ flexGrow: ends(i) - from }}
          />
        ))}
        <input
          type="range"
          aria-label="Time of day"
          aria-valuetext={`${clock(display)}, ${tell(display)}`}
          min={0}
          max={dayMinutes - 1}
          step={15}
          value={display}
          onChange={(event) => choose(event.currentTarget.valueAsNumber)}
        />
      </div>
    </div>
  );
}
