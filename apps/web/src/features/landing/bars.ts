import { useLayoutEffect, useRef, type RefObject } from "react";
import { still } from "./still";

/** A day as a rounded bar around its middle. A dot is as wide as it is long. */
export type Bar = {
  x: number;
  y: number;
  width: number;
  length: number;
  radius: number;
  turn: number;
  /** How strongly it is colored, from 0 for a day without the measure. */
  strength: number;
};
const properties = [
  "x",
  "y",
  "width",
  "length",
  "radius",
  "turn",
  "strength",
] as const satisfies (keyof Bar)[];

const duration = 1300;
/** The days follow each other, so a shape forms from one end. */
const stagger = 1.4;
/** Below this, a bar fades into the neutral one of an empty day. */
const faint = 0.3;

function draw(canvas: HTMLCanvasElement, bars: Bar[]) {
  const context = canvas.getContext("2d")!;
  // The text color is that of the measure, and the outline that of empty days.
  const { color, outlineColor } = getComputedStyle(canvas);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  for (const { x, y, width, length, radius, turn, strength } of bars) {
    context.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    context.translate(x, y);
    context.rotate(turn);
    context.beginPath();
    context.roundRect(-width / 2, -length / 2, width, length, radius);
    if (strength < faint) {
      context.globalAlpha = 0.09 * (1 - strength / faint);
      context.fillStyle = outlineColor;
      context.fill();
    }
    context.globalAlpha = strength;
    context.fillStyle = color;
    context.fill();
  }
}

/**
 * Draws the bars and moves them there from wherever they are. A canvas, because
 * hundreds of elements that all change size can't keep up with the screen.
 */
export function useBars(
  stage: RefObject<HTMLCanvasElement | null>,
  bars: Bar[],
  size: { width: number; height: number },
) {
  const shown = useRef<Bar[]>([]);
  useLayoutEffect(() => {
    // Nothing to draw on until it has been measured.
    if (!size.width) return;
    const canvas = stage.current!;
    canvas.width = Math.round(size.width * devicePixelRatio);
    canvas.height = Math.round(size.height * devicePixelRatio);
    // At first, and where their number changes, they come out of the middle.
    const from =
      shown.current.length === bars.length
        ? shown.current
        : bars.map((bar) => ({
            ...bar,
            x: size.width / 2,
            y: size.height / 2,
            length: bar.width,
            strength: 0,
          }));
    const start = performance.now();
    let frame = 0;
    function step(now: number) {
      const passed = still() ? Infinity : now - start;
      shown.current = bars.map((to, i) => {
        const time = Math.max(
          0,
          Math.min(1, (passed - i * stagger) / duration),
        );
        const share = 1 - (1 - time) ** 4;
        const bar = { ...to };
        for (const property of properties)
          bar[property] =
            from[i]![property] + (to[property] - from[i]![property]) * share;
        return bar;
      });
      draw(canvas, shown.current);
      if (passed < duration + bars.length * stagger)
        frame = requestAnimationFrame(step);
    }
    step(start);
    return () => cancelAnimationFrame(frame);
  }, [stage, bars, size]);
}
