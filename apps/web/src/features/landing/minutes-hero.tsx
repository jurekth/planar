import { useEffect, useRef, useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { Slider } from "@newfront/ui/components/slider";
import { clock } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { doneToday, sampleNight } from "./sample";
import { fitCanvas, readColors, useSize } from "./stage";
import "./concept.css";
import "./minutes-hero.css";

type Part = { from: number; length: number; name: string; color: ItemColor };
/** What is known about a day. Whatever lies between is left unknown. */
function partsOf(today: string): Part[] {
  const night = sampleNight(today);
  const woke = (night.from + night.length) % 1440;
  return [
    { from: 0, length: woke, name: "Asleep", color: "purple" },
    { from: woke + 14, length: 25, name: "Breakfast", color: "pink" },
    { from: 520, length: 24, name: "Walking", color: "yellow" },
    { from: 555, length: 15, name: "Stand-up", color: "blue" },
    {
      from: 600,
      length: doneToday.learning,
      name: "Learning",
      color: "teal",
    },
    { from: 750, length: 75, name: "Lunch with Mara", color: "green" },
    { from: 836, length: 18, name: "Walking", color: "yellow" },
    { from: 915, length: 20, name: "Call with Ana", color: "green" },
    { from: 1060, length: 20, name: "Walking", color: "yellow" },
    {
      from: 1110,
      length: doneToday.training,
      name: "Climbing",
      color: "orange",
    },
    { from: 1194, length: 50, name: "Dinner", color: "pink" },
    { from: 1260, length: doneToday.reading, name: "Reading", color: "blue" },
    {
      from: night.from,
      length: 1440 - night.from,
      name: "Asleep",
      color: "purple",
    },
  ];
}

/** All minutes of a day, with those nobody recorded left empty. */
export function MinutesHero({ today, children }: HeroProps) {
  const [parts] = useState(() => partsOf(today));
  const [minute, setMinute] = useState(765);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(canvas);
  const partAt = (minute: number) =>
    parts.find(({ from, length }) => minute >= from && minute < from + length);
  const known = parts.reduce((sum, { length }) => sum + length, 0);
  const part = partAt(minute);
  const across = size.width > 700 ? 60 : 36;
  const down = 1440 / across;

  useEffect(() => {
    if (!size.width) return;
    const context = fitCanvas(canvas.current!, size);
    const colors = readColors(canvas.current!);
    const wide = size.width / across;
    const high = size.height / down;
    const unknown = `color-mix(in srgb, ${colors.foreground} 9%, ${colors.background})`;
    for (let i = 0; i < 1440; i++) {
      const here = partAt(i);
      const chosen = i === minute;
      // Those of the part that is pointed at grow together.
      const gap = chosen ? -3 : here && here === part ? 0.5 : 1.75;
      context.beginPath();
      context.roundRect(
        (i % across) * wide + gap,
        Math.floor(i / across) * high + gap,
        wide - 2 * gap,
        high - 2 * gap,
        Math.min(wide, high) * 0.24,
      );
      context.fillStyle = here ? colors[here.color] : unknown;
      context.fill();
    }
    context.beginPath();
    context.roundRect(
      (minute % across) * wide - 3,
      Math.floor(minute / across) * high - 3,
      wide + 6,
      high + 6,
      7,
    );
    context.fillStyle = colors.foreground;
    context.fill();
  }, [size, minute, parts, across]);

  return (
    <div className="minutes-hero">
      <div className="landing-claim">
        <h1>1,440 minutes and none made up</h1>
        <div>
          <p>
            Planar knows {known.toLocaleString("en-US")} minutes of this day.
            The other {(1440 - known).toLocaleString("en-US")} stay empty,
            because nobody wrote them down.
          </p>
          {children}
        </div>
      </div>
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerMove={(event) => {
          const { left, top, width, height } =
            event.currentTarget.getBoundingClientRect();
          const column = Math.floor(((event.clientX - left) / width) * across);
          const row = Math.floor(((event.clientY - top) / height) * down);
          setMinute(Math.max(0, Math.min(1439, row * across + column)));
        }}
      />
      <div className="minutes-foot">
        <p data-color={part?.color}>
          <strong>{clock(minute)}</strong>
          <span data-unknown={part ? undefined : ""}>
            {part?.name ?? "No idea"}
          </span>
        </p>
        <Slider
          aria-label="Minute"
          value={minute}
          onValueChange={setMinute}
          min={0}
          max={1439}
          step={1}
          text={(value) =>
            `${clock(value)}, ${partAt(value)?.name ?? "nothing recorded"}`
          }
        />
      </div>
    </div>
  );
}
