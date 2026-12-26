import { useEffect, useState } from "react";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./twice-hero.css";

/** The same loop as each of the two recorded it. */
const watch = 6.7;
const phone = 6.9;
const route =
  "M150,560 C60,440 90,250 230,190 C330,146 380,250 470,240 C590,226 560,80 690,90 C840,102 850,290 770,370 C710,430 610,400 570,470 C530,540 600,640 490,680 C370,722 240,680 150,560Z";

/** A run that two devices recorded, which is laid on itself and counted once. */
export function TwiceHero({ children }: HeroProps) {
  const [once, setOnce] = useState(false);
  const [total, setTotal] = useState(watch + phone);
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    if (pressed || still()) return;
    const timer = setTimeout(() => setOnce(!once), once ? 3400 : 2400);
    return () => clearTimeout(timer);
  }, [once, pressed]);
  useEffect(() => {
    const goal = once ? watch : watch + phone;
    if (still()) return setTotal(goal);
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const passed = Math.min(50, now - last);
      last = now;
      let done = false;
      setTotal((total) => {
        const next = goal + (total - goal) * Math.exp(-passed / 130);
        done = Math.abs(next - goal) < 0.03;
        return done ? goal : next;
      });
      if (!done) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [once]);
  return (
    <div className="twice-hero" data-once={once ? "" : undefined}>
      <div className="landing-claim">
        <h1>One run, counted twice</h1>
        <p>
          Your watch recorded it. So did your phone. Planar sees it’s the same
          run and keeps one.
        </p>
        <div className="landing-actions">
          {children}
          <Button
            size="lg"
            variant="secondary"
            onClick={() => {
              setPressed(true);
              setOnce(!once);
            }}
          >
            {once ? "Count both" : "Count it once"}
          </Button>
        </div>
        <p className="twice-total">
          <strong>{total.toFixed(1)}</strong> km today
        </p>
      </div>
      <svg viewBox="0 0 960 780" aria-hidden="true">
        <g className="twice-run" data-color="orange" data-from="phone">
          <path d={route} pathLength={1} />
          <text x="690" y="60">
            Phone, {phone} km
          </text>
        </g>
        <g className="twice-run" data-color="blue" data-from="watch">
          <path d={route} pathLength={1} />
          <text x="230" y="752">
            Watch, {watch} km
          </text>
        </g>
      </svg>
    </div>
  );
}
