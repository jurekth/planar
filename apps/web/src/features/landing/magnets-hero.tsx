import { useRef, useState, type CSSProperties } from "react";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./magnets-hero.css";

type Spot = { x: number; y: number };
const sentence = "slept like a rock but woke up like one too".split(" ");
const spare =
  "ran coffee again mum called and nobody cried climbed a wall read two pages very tired happy bed late the end".split(
    " ",
  );
const nudge = 24;
const keys: Record<string, Spot> = {
  ArrowUp: { x: 0, y: -nudge },
  ArrowDown: { x: 0, y: nudge },
  ArrowLeft: { x: -nudge, y: 0 },
  ArrowRight: { x: nudge, y: 0 },
};

/** A fridge door with words to tell a day in, which is a slow way to do it. */
export function MagnetsHero({ children }: HeroProps) {
  // How far each word was moved from where the page put it.
  const [moved, setMoved] = useState<Record<number, Spot>>({});
  const [top, setTop] = useState<number[]>([]);
  const held = useRef<{ from: Spot; start: Spot }>(undefined);
  const move = (i: number, spot: Spot) =>
    setMoved((moved) => ({ ...moved, [i]: spot }));
  const magnet = (word: string, i: number) => {
    const { x, y } = moved[i] ?? { x: 0, y: 0 };
    return (
      <button
        key={i}
        type="button"
        style={
          {
            "--x": `${x}px`,
            "--y": `${y}px`,
            "--turn": `${((i * 37) % 9) - 4}deg`,
            zIndex: top.indexOf(i) + 1,
          } as CSSProperties
        }
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          held.current = {
            from: { x: event.clientX, y: event.clientY },
            start: { x, y },
          };
          setTop([...top.filter((other) => other !== i), i]);
        }}
        onPointerMove={(event) => {
          if (!held.current) return;
          const { from, start } = held.current;
          move(i, {
            x: start.x + event.clientX - from.x,
            y: start.y + event.clientY - from.y,
          });
        }}
        onLostPointerCapture={() => {
          held.current = undefined;
        }}
        onKeyDown={(event) => {
          const way = keys[event.key];
          if (!way) return;
          event.preventDefault();
          move(i, { x: x + way.x, y: y + way.y });
        }}
      >
        {word}
      </button>
    );
  };
  return (
    <div className="hero-full magnets" data-solid="" data-color="teal">
      <div className="landing-claim">
        <h1>Say it with magnets</h1>
        <p>
          Or tell Planar in two taps. Then the fridge door is free for the
          holiday photos.
        </p>
        <div className="landing-actions">
          {children}
          {top.length + Object.keys(moved).length > 0 && (
            <Button
              size="lg"
              variant="secondary"
              onClick={() => {
                setMoved({});
                setTop([]);
              }}
            >
              Tidy up
            </Button>
          )}
        </div>
      </div>
      <div
        className="magnets-door"
        role="group"
        aria-label="Magnets, moved by dragging or with the arrow keys"
      >
        <div>{sentence.map((word, i) => magnet(word, i))}</div>
        <div>{spare.map((word, i) => magnet(word, sentence.length + i))}</div>
      </div>
      <i className="magnets-handle" aria-hidden="true" />
    </div>
  );
}
