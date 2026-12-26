import { useState, type ReactNode } from "react";
import type { ItemColor } from "@newfront/domain";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { Clock, Smile, Letter, Moon, Ring, useHands } from "./letter";
import { sampleDashboard, sampleNight, sampleYear } from "./sample";
import "./concept.css";
import "./letters-hero.css";

/** The claim as large as the screen, with some of its letters at work. */
export function LettersHero({ today, children }: HeroProps) {
  const [{ asleep, day, activity }] = useState(() => ({
    asleep: sampleNight(today).asleep,
    day: sampleYear(today).at(-1)!,
    activity: sampleDashboard(today).scores.find(
      ({ series }) => series === "activityScore",
    )!.value,
  }));
  const hands = useHands();
  const [told, setTold] = useState<string>();
  const description =
    "Planar keeps your calendar, todos, habits, sleep, workouts and meals together.";
  /** A letter that tells what it shows when it is pointed at or tapped. */
  const letter = (
    form: "o" | "l" | "i",
    color: ItemColor,
    text: string,
    drawing: ReactNode,
  ) => (
    <Letter
      form={form}
      color={color}
      tabIndex={0}
      role="img"
      aria-label={text}
      onFocus={() => setTold(text)}
      onBlur={() => setTold(undefined)}
      onPointerEnter={() => setTold(text)}
      onPointerDown={() => setTold(text)}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setTold(undefined);
      }}
    >
      {drawing}
    </Letter>
  );
  // Even a full score needs an aperture to read as a c.
  const arc = 0.76 * (activity / 100);
  const steps = Math.min(1, day.steps / 10000);
  return (
    <div className="letters-hero">
      <h1 className="letters" aria-label="Your whole life in one place">
        <span>
          Y{letter("o", "pink", `Mood ${day.mood} of 5`, <Smile />)}
          ur wh
          {letter("o", "yellow", `It is ${hands.text}`, <Clock {...hands} />)}
          le
        </span>
        <span>
          {letter(
            "l",
            "orange",
            `${whole()(day.steps)} of 10,000 steps`,
            <>
              <rect width={22} height={100} rx={5} className="letter-rest" />
              <rect
                width={22}
                height={100 * steps}
                y={100 - 100 * steps}
                rx={5}
              />
            </>,
          )}
          {letter(
            "i",
            "pink",
            `${day.heartRate} bpm at rest`,
            <>
              <rect
                x={3}
                y={28}
                width={22}
                height={72}
                rx={2}
                className="letter-ink"
              />
              <circle
                className="letter-beat"
                cx={14}
                cy={11}
                r={14}
                style={{ animationDuration: `${60 / day.heartRate}s` }}
              />
            </>,
          )}
          fe in {letter("o", "purple", `Slept ${time(asleep)}`, <Moon />)}
          ne
        </span>
        <span>
          pla
          {letter(
            "o",
            "teal",
            `Activity ${activity} out of 100`,
            <Ring share={arc} turn={(1 - arc) * 180} />,
          )}
          e
        </span>
      </h1>
      <div className="landing-actions">
        {children}
        <p>
          <span aria-hidden={!!told}>{description}</span>
          {told && <span aria-live="polite">{told}</span>}
        </p>
      </div>
    </div>
  );
}
