import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { sampleRandom, type ItemColor } from "@newfront/domain";
import { Slider } from "@newfront/ui/components/slider";
import type { HeroProps } from "./landing-page";
import { fitCanvas, readColors, useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./weeks-hero.css";

const years = 90;
const weeks = 52;
const spectrum: ItemColor[] = [
  "blue",
  "teal",
  "green",
  "yellow",
  "orange",
  "pink",
  "purple",
];
const strengths = (() => {
  const random = sampleRandom(8);
  return Array.from({ length: years * weeks }, () => 0.5 + random() * 0.5);
})();

/** The weeks of a life. Those lived are gray, and those ahead have their color. */
function draw(
  canvas: HTMLCanvasElement,
  size: { width: number; height: number },
  age: number,
) {
  const context = fitCanvas(canvas, size);
  const colors = readColors(canvas);
  // Years run along the longer side.
  const wide = size.width > size.height;
  const [along, across] = wide
    ? [size.width, size.height]
    : [size.height, size.width];
  // Room for the larger dot of this week at the edge.
  const edge = 3;
  const [stepA, stepB] = [
    (along - 2 * edge) / years,
    (across - 2 * edge) / weeks,
  ];
  const cell = Math.min(stepA, stepB);
  const now = Math.floor(age * weeks);
  for (let week = 0; week < years * weeks; week++) {
    const year = Math.floor(week / weeks);
    const a = edge + (year + 0.5) * stepA;
    const b = edge + ((week % weeks) + 0.5) * stepB;
    let radius = cell * 0.36;
    if (week < now) {
      context.globalAlpha = 0.17;
      context.fillStyle = colors.foreground;
    } else if (week === now) {
      context.globalAlpha = 1;
      context.fillStyle = colors.foreground;
      radius = cell * 0.7;
    } else {
      const place = (year / years) * (spectrum.length - 1);
      const [from, to] = [Math.floor(place), Math.ceil(place)];
      context.globalAlpha = strengths[week]!;
      context.fillStyle = `color-mix(in oklab, ${colors[spectrum[to]!]} ${(place - from) * 100}%, ${colors[spectrum[from]!]})`;
    }
    context.beginPath();
    context.arc(wide ? a : b, wide ? b : a, radius, 0, 2 * Math.PI);
    context.fill();
  }
}

/** A dot for every week of ninety years, to set to one's own age. */
export function WeeksHero({ children }: HeroProps) {
  const [age, setAge] = useState(34);
  const stage = useRef<HTMLCanvasElement>(null);
  const size = useSize(stage);
  const shown = useRef(0);
  useLayoutEffect(() => {
    if (!size.width) return;
    const from = shown.current;
    // At first the gray sweeps in, later it follows the hand.
    const duration = still() ? 0 : from ? 260 : 1800;
    const start = performance.now();
    let frame = 0;
    function step(now: number) {
      const passed = duration ? Math.min(1, (now - start) / duration) : 1;
      shown.current = from + (age - from) * (1 - (1 - passed) ** 3);
      draw(stage.current!, size, shown.current);
      if (passed < 1) frame = requestAnimationFrame(step);
    }
    step(start);
    return () => cancelAnimationFrame(frame);
  }, [age, size]);

  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    const release = () => setDragging(false);
    addEventListener("pointerup", release);
    return () => removeEventListener("pointerup", release);
  }, []);
  const point = (x: number) => {
    const { left, width } = stage.current!.getBoundingClientRect();
    const share = (x - left) / width;
    setAge(Math.max(1, Math.min(years - 1, Math.round(share * years))));
  };
  const wide = size.width > size.height;
  return (
    <div className="weeks-hero">
      <div className="landing-claim">
        <h1>How many weeks do you remember?</h1>
        <p>
          Every dot is one week of ninety years. The gray ones are behind you.
          Planar keeps the rest.
        </p>
        {children}
      </div>
      <div>
        <canvas
          ref={stage}
          aria-hidden="true"
          onPointerDown={(event) => {
            if (!wide) return;
            setDragging(true);
            point(event.clientX);
          }}
          onPointerMove={(event) => {
            if (dragging) point(event.clientX);
          }}
        />
        <Slider
          aria-label="Your age"
          value={age}
          onValueChange={setAge}
          min={1}
          max={years - 1}
          step={1}
          text={(value) => `${value} years`}
        />
        <p>
          <span>
            Age <strong>{age}</strong>
          </span>
          <span>
            Week{" "}
            <strong>
              {Math.ceil((age * 365.25) / 7).toLocaleString("en-US")}
            </strong>
          </span>
        </p>
      </div>
    </div>
  );
}
