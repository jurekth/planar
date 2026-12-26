import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { clock, time } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleDashboard, sampleNight, sampleYear } from "./sample";
import { still } from "./still";
import "./concept.css";
import "./private-hero.css";

/** A page about a life. What is private in it is given with its color. */
type Words = (string | [text: string, color: ItemColor])[];
const pageOf = (today: string): Words => {
  const night = sampleNight(today);
  const { heartRate } = sampleYear(today).at(-1)!;
  const { ages } = sampleDashboard(today);
  return [
    "Went to bed at ",
    [clock(night.from), "purple"],
    " and slept for ",
    [time(night.asleep), "purple"],
    ". Woke up feeling ",
    ["a bit nervous", "pink"],
    ". Dentist about ",
    ["that wisdom tooth", "teal"],
    " at ",
    ["4:00 PM", "blue"],
    ". Lunch with ",
    ["Mara, who is moving to Lisbon", "green"],
    ". Ate ",
    ["two desserts", "pink"],
    " and regret ",
    ["nothing", "pink"],
    ". Resting heart rate is ",
    [`${heartRate} bpm`, "teal"],
    ", weight ",
    ["none of yours", "orange"],
    ". Skipped ",
    ["the gym", "orange"],
    " again, but climbed for ",
    ["1h 10m", "orange"],
    " with ",
    ["Jonas", "green"],
    ". Must buy ",
    ["a ring", "yellow"],
    " before ",
    ["Ana’s birthday", "yellow"],
    ". Read ",
    ["35 minutes of a terrible novel", "blue"],
    ". Biological age ",
    [ages.at(-1)!.biologicalAge.toFixed(1), "blue"],
    ". Told ",
    ["no one", "purple"],
    ".",
  ];
};

function Page({ words, open }: { words: Words; open: boolean }) {
  return words.map((part, i): ReactNode =>
    typeof part === "string" ? (
      part
    ) : (
      <mark key={i} data-color={part[1]} data-open={open ? "" : undefined}>
        {part[0]}
      </mark>
    ),
  );
}

/** A diary with everything personal blacked out, except where its owner looks. */
export function PrivateHero({ today, children }: HeroProps) {
  const [words] = useState(() => pageOf(today));
  const [open, setOpen] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ x: number; y: number }>(undefined);
  useEffect(() => {
    const element = stage.current!;
    const place = (x: number, y: number) => {
      element.style.setProperty("--x", `${x}px`);
      element.style.setProperty("--y", `${y}px`);
    };
    if (still()) {
      place(element.clientWidth * 0.62, element.clientHeight * 0.5);
      return;
    }
    const now = {
      x: element.clientWidth * 0.5,
      y: element.clientHeight * 0.5,
    };
    let frame = 0;
    function step(time: number) {
      // On its own, it reads along the lines.
      const aim = pointer.current ?? {
        x: element.clientWidth * (0.5 + 0.36 * Math.sin(time / 1900)),
        y: element.clientHeight * (0.52 + 0.3 * Math.sin(time / 4300 + 1)),
      };
      now.x += (aim.x - now.x) * 0.16;
      now.y += (aim.y - now.y) * 0.16;
      place(now.x, now.y);
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="private-hero">
      <div className="landing-claim">
        <h1>None of our business</h1>
        <div>
          <p>
            Planar has no feed, no followers and no sharing. What you write down
            is yours alone.
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              aria-pressed={open}
              onClick={() => setOpen(!open)}
            >
              {open ? "Black it out" : "Show everything"}
            </Button>
          </div>
        </div>
      </div>
      <div
        ref={stage}
        className="private-page"
        data-open={open ? "" : undefined}
        onPointerMove={(event) => {
          const { left, top } = event.currentTarget.getBoundingClientRect();
          pointer.current = {
            x: event.clientX - left,
            y: event.clientY - top,
          };
        }}
        onPointerLeave={() => (pointer.current = undefined)}
      >
        <p aria-hidden={open}>
          <Page words={words} open={false} />
        </p>
        <p aria-hidden={!open}>
          <Page words={words} open />
        </p>
      </div>
    </div>
  );
}
