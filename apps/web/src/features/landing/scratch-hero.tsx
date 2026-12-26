import { useCallback, useEffect, useRef, useState } from "react";
import { moveDay } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { dayDate } from "@newfront/data/days";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import { fitCanvas, useFont, useSize } from "./stage";
import "./concept.css";
import "./scratch-hero.css";

const long = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
const moods = ["Awful", "Meh", "Fine", "Good", "Great"];
const font = '600 30px "Inter Variable"';
const [silver, print] = ["#c9ccd2", "#a3a8b1"];
const coin = 76;
/** Once this much is off, the rest comes by itself. */
const enough = 0.6;

/** Yesterday under a silver layer, to rub off like a ticket. */
export function ScratchHero({ today, children }: HeroProps) {
  const [day] = useState(() => sampleYear(today).at(-2)!);
  const [done, setDone] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number }>(undefined);
  const size = useSize(stage);
  const ready = useFont(font);

  const scratch = useCallback((x: number, y: number) => {
    const context = canvas.current!.getContext("2d")!;
    context.globalCompositeOperation = "destination-out";
    context.lineWidth = coin;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(last.current?.x ?? x, last.current?.y ?? y);
    context.lineTo(x, y);
    context.stroke();
    last.current = { x, y };
  }, []);

  useEffect(() => {
    if (!size.width || !ready || done) return;
    const context = fitCanvas(canvas.current!, size);
    context.fillStyle = silver;
    context.fillRect(0, 0, size.width, size.height);
    context.fillStyle = print;
    context.font = font;
    context.letterSpacing = "-1px";
    const text = "Scratch here";
    for (let row = 0; row * 74 < size.height + 74; row++)
      for (let x = -((row * 97) % 236); x < size.width; x += 236)
        context.fillText(text, x, row * 74 + 46);
    // A first scratch, to show that something is under it.
    last.current = undefined;
    for (let i = 0; i <= 40; i++)
      scratch(
        size.width * (0.05 + (i / 40) * 0.3),
        size.height * (0.44 + Math.sin(i * 0.85) * 0.17),
      );
    last.current = undefined;
  }, [size, ready, done, scratch]);

  /** Looks at a few of the pixels, which is enough to tell how much is off. */
  const check = () => {
    last.current = undefined;
    const { width, height } = canvas.current!;
    const { data } = canvas
      .current!.getContext("2d")!
      .getImageData(0, 0, width, height);
    let off = 0;
    let all = 0;
    for (let i = 3; i < data.length; i += 4 * 97) {
      all++;
      if (data[i]! < 128) off++;
    }
    if (off / all > enough) setDone(true);
  };
  const facts = [
    ["Asleep", time(day.asleep)],
    ["Steps", whole()(day.steps)],
    ["Up at", clock(day.wake)],
    ["Mood", moods[day.mood - 1]!],
  ];
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>Scratch off yesterday</h1>
        <div>
          <p>
            {done
              ? "Every day wins you something, if you keep the ticket."
              : `What did you get on ${long.format(dayDate(moveDay(today, -1)))}? You were there, but do you remember?`}
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setDone(!done)}
            >
              {done ? "Another ticket" : "Show all"}
            </Button>
          </div>
        </div>
      </div>
      <div
        className="hero-stage scratch"
        data-solid=""
        data-color="pink"
        ref={stage}
      >
        <dl>
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <canvas
          ref={canvas}
          aria-hidden="true"
          data-done={done ? "" : undefined}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            const box = event.currentTarget.getBoundingClientRect();
            scratch(event.clientX - box.left, event.clientY - box.top);
          }}
          onPointerMove={(event) => {
            if (!event.buttons) return;
            const box = event.currentTarget.getBoundingClientRect();
            scratch(event.clientX - box.left, event.clientY - box.top);
          }}
          onPointerUp={check}
          onPointerCancel={check}
        />
      </div>
    </div>
  );
}
