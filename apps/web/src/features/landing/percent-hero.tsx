import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Segmented } from "@newfront/ui/components/segmented";
import type { HeroProps } from "./landing-page";
import "./concept.css";
import "./percent-hero.css";

type Span = "day" | "week" | "month" | "year";
const spans: Record<
  Span,
  {
    label: string;
    name: string;
    color: ItemColor;
    /** After the point, as many as it takes to see it move. */
    digits: number;
    /** When it began and when it ends. */
    around: (now: Date) => [Date, Date];
  }
> = {
  day: {
    label: "Today",
    name: "Today",
    color: "orange",
    digits: 4,
    around: (now) => {
      const [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()];
      return [new Date(y, m, d), new Date(y, m, d + 1)];
    },
  },
  week: {
    label: "Week",
    name: "This week",
    color: "blue",
    digits: 5,
    around: (now) => {
      const [y, m] = [now.getFullYear(), now.getMonth()];
      const monday = now.getDate() - ((now.getDay() + 6) % 7);
      return [new Date(y, m, monday), new Date(y, m, monday + 7)];
    },
  },
  month: {
    label: "Month",
    name: "This month",
    color: "green",
    digits: 5,
    around: (now) => {
      const [y, m] = [now.getFullYear(), now.getMonth()];
      return [new Date(y, m, 1), new Date(y, m + 1, 1)];
    },
  },
  year: {
    label: "Year",
    name: "This year",
    color: "purple",
    digits: 6,
    around: (now) => [
      new Date(now.getFullYear(), 0, 1),
      new Date(now.getFullYear() + 1, 0, 1),
    ],
  },
};
const names = Object.keys(spans) as Span[];

/** How much of today is gone, as it goes. The screen fills along with it. */
export function PercentHero({ children }: HeroProps) {
  const [span, setSpan] = useState<Span>("day");
  const stage = useRef<HTMLDivElement>(null);
  const { name, color, digits, around } = spans[span];
  const [start] = useState(() => new Date());
  const share = (now: Date) => {
    const [from, to] = around(now);
    return (now.getTime() - from.getTime()) / (to.getTime() - from.getTime());
  };
  const text = (now: Date) => (share(now) * 100).toFixed(digits);
  useEffect(() => {
    // Written past React, since it changes with every frame.
    const element = stage.current!;
    const numbers = element.querySelectorAll("[data-number]");
    let frame = 0;
    function step() {
      const now = new Date();
      for (const number of numbers) number.textContent = text(now);
      element.style.setProperty("--share", `${share(now) * 100}%`);
      frame = requestAnimationFrame(step);
    }
    step();
    return () => cancelAnimationFrame(frame);
  }, [span]);
  const words = (
    <>
      <span>{name} is</span>
      <strong>
        <span data-number="">{text(start)}</span>%
      </strong>
      <span>over.</span>
    </>
  );
  return (
    <div className="percent-hero">
      <div
        ref={stage}
        className="percent"
        key={span}
        style={{ "--digits": digits } as CSSProperties}
      >
        <h1 aria-label={`${name} is ${Math.floor(share(start) * 100)}% over`}>
          <span aria-hidden="true">{words}</span>
        </h1>
        <div aria-hidden="true" data-solid="" data-color={color}>
          <span>{words}</span>
        </div>
      </div>
      <div className="landing-actions">
        <p>What did you do with it? Planar remembers.</p>
        <Segmented
          aria-label="Of what"
          options={names.map((value) => ({ value, label: spans[value].label }))}
          value={span}
          onValueChange={setSpan}
        />
        {children}
      </div>
    </div>
  );
}
