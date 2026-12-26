import { useEffect, useRef, useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { clock } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { fitCanvas, useFont, useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./shadow-hero.css";

const word = "TODAY";
const rises = 6.5 * 60;
const sets = 20.5 * 60;
/** The color of the light from a time on. */
const lights: [from: number, color: ItemColor][] = [
  [0, "yellow"],
  [10 * 60, "teal"],
  [16 * 60, "orange"],
  [18.6 * 60, "pink"],
];

/** The day as a word with the sun above it, which the pointer moves. */
export function ShadowHero({ children }: HeroProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(canvas);
  const ready = useFont('700 20px "Inter Variable"');
  const [minute, setMinute] = useState(8.2 * 60);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held || still()) return;
    const timer = setInterval(
      () => setMinute((minute) => (minute >= sets ? rises : minute + 1.5)),
      40,
    );
    return () => clearInterval(timer);
  }, [held]);

  // From -1 at sunrise to 1 at sunset.
  const across = ((minute - rises) / (sets - rises)) * 2 - 1;
  useEffect(() => {
    if (!size.width || !ready) return;
    const context = fitCanvas(canvas.current!, size);
    const on = getComputedStyle(canvas.current!).color;
    // As wide as the stage, and no higher than what the claim leaves.
    const fontOf = (pixels: number) => `700 ${pixels}px "Inter Variable"`;
    context.font = fontOf(100);
    context.letterSpacing = "-6px";
    const wide = context.measureText(word).width;
    const pixels = Math.min(
      ((size.width * 0.9) / wide) * 100,
      size.height * 0.52,
    );
    const x = size.width / 2;
    const y = size.height * (size.width < 760 ? 0.72 : 0.8);
    const write = (to: CanvasRenderingContext2D, color: string) => {
      to.font = fontOf(pixels);
      to.letterSpacing = `${-pixels * 0.06}px`;
      to.textAlign = "center";
      to.fillStyle = color;
      to.fillText(word, x, y);
    };
    // The word smeared away from the sun: every pass doubles how far it goes.
    const smear = document.createElement("canvas");
    const shade = fitCanvas(smear, size);
    write(shade, on);
    const reach = Math.max(size.width, size.height) * 1.2;
    const away = across * 2.2;
    const long = Math.hypot(away, 1);
    const step = { x: -away / long, y: 1 / long };
    for (let far = 1; far < reach; far *= 2)
      shade.drawImage(
        smear,
        step.x * far,
        step.y * far,
        size.width,
        size.height,
      );
    context.globalAlpha = 0.3;
    context.drawImage(smear, 0, 0, size.width, size.height);
    context.globalAlpha = 1;
    write(context, on);
  }, [size, across, ready]);

  const light = lights.findLast(([from]) => minute >= from)![1];
  return (
    <div
      className="hero-full shadow-stage"
      data-solid=""
      data-color={light}
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        setHeld(true);
        setMinute(
          rises + ((event.clientX - box.left) / box.width) * (sets - rises),
        );
      }}
      onPointerLeave={() => setHeld(false)}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <i
        className="shadow-sun"
        aria-hidden="true"
        style={{
          left: `${((across + 1) / 2) * 100}%`,
          top: `${8 + across ** 2 * 30}%`,
        }}
      />
      <div className="landing-claim">
        <h1>Every day leaves something behind</h1>
        <p>
          Then the light moves on, and most of it is gone by {clock(sets)}.
          Planar keeps what the day drew.
        </p>
        {children}
      </div>
    </div>
  );
}
