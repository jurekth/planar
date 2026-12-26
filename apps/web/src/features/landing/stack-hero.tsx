import { useEffect, useRef, useState } from "react";
import type { ItemColor } from "@newfront/domain";
import {
  BookIcon,
  DumbbellIcon,
  LearningIcon,
  SleepIcon,
  SmileIcon,
  StepsIcon,
} from "@newfront/ui/components/icons";
import { Slider } from "@newfront/ui/components/slider";
import { dayDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { still } from "./still";
import "./concept.css";
import "./stack-hero.css";

const longDate = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
/** What a day is remembered by: whatever there was most of, against a full measure of it. */
const highlights: {
  color: ItemColor;
  icon: typeof SleepIcon;
  share: (day: SampleDay) => number;
  title: (day: SampleDay) => string;
}[] = [
  {
    color: "orange",
    icon: DumbbellIcon,
    share: (day) => day.training / 75,
    title: (day) => `Worked out for ${time(day.training)}`,
  },
  {
    color: "purple",
    icon: SleepIcon,
    share: (day) => (day.asleep - 300) / 180,
    title: (day) => `Slept for ${time(day.asleep)}`,
  },
  {
    color: "blue",
    icon: BookIcon,
    share: (day) => day.reading / 45,
    title: (day) => `Read for ${time(day.reading)}`,
  },
  {
    color: "teal",
    icon: LearningIcon,
    share: (day) => day.learning / 60,
    title: (day) => `Learned for ${time(day.learning)}`,
  },
  {
    color: "pink",
    icon: SmileIcon,
    share: (day) => day.mood / 4.4,
    title: () => "In a good mood",
  },
  {
    color: "yellow",
    icon: StepsIcon,
    share: (day) => day.steps / 9500,
    title: (day) => `Walked ${whole(" steps")(day.steps)}`,
  },
];
const highlight = (day: SampleDay) =>
  highlights.reduce((best, next) =>
    next.share(day) > best.share(day) ? next : best,
  );

/** How many days lie behind the one in front. */
const depth = 7;

function Card({ day }: { day: SampleDay }) {
  const { title, icon: Icon } = highlight(day);
  return (
    <>
      <header>
        <span>{longDate.format(dayDate(day.day))}</span>
        <Icon size={26} />
      </header>
      <strong>{title(day)}</strong>
      <dl>
        <div>
          <dt>Sleep</dt>
          <dd>{time(day.asleep)}</dd>
        </div>
        <div>
          <dt>Steps</dt>
          <dd>{whole()(day.steps)}</dd>
        </div>
        <div>
          <dt>Workout</dt>
          <dd>{day.training ? time(day.training) : "–"}</dd>
        </div>
        <div>
          <dt>Mood</dt>
          <dd>{day.mood} of 5</dd>
        </div>
      </dl>
    </>
  );
}

/** The days of a year behind each other, to fly back through. */
export function StackHero({ today, children }: HeroProps) {
  const [days] = useState(() => sampleYear(today));
  const last = days.length - 1;
  const [target, setTarget] = useState(last);
  /** Which day is in front, with fractions while flying. */
  const [place, setPlace] = useState(() => (still() ? last : last - 90));
  const moving = useRef(place);
  useEffect(() => {
    if (still()) {
      moving.current = target;
      setPlace(target);
      return;
    }
    let frame = 0;
    let before = performance.now();
    function step(now: number) {
      const passed = Math.min(50, now - before);
      before = now;
      const left = target - moving.current;
      moving.current =
        Math.abs(left) < 0.002
          ? target
          : moving.current + left * (1 - Math.exp(-passed / 340));
      setPlace(moving.current);
      if (moving.current !== target) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const front = Math.ceil(place);
  const shown = Array.from({ length: depth + 2 }, (_, i) => front + 1 - i);
  return (
    <div className="stack-hero">
      <div className="landing-claim">
        <h1>Go back to any day</h1>
        {children}
      </div>
      <div className="stack">
        {shown
          .filter((index) => index >= 0 && index <= last)
          .map((index) => {
            const behind = place - index;
            const near = Math.max(0, -behind);
            return (
              <article
                key={index}
                data-solid=""
                data-color={highlight(days[index]!).color}
                aria-hidden={index !== target}
                onClick={() => setTarget(index)}
                style={{
                  zIndex: index,
                  // Behind, each is smaller and higher. In front, it flies past.
                  transform: `translate3d(0, calc(var(--step) * ${-behind} + ${near * 130}px), ${-behind * 105 + near * 240}px)`,
                  opacity:
                    near > 0
                      ? Math.max(0, 1 - near * 2.2)
                      : Math.min(1, depth - behind),
                  pointerEvents: near > 0.3 ? "none" : undefined,
                }}
              >
                <Card day={days[index]!} />
              </article>
            );
          })}
      </div>
      <div className="stack-track">
        <span>{longDate.format(dayDate(days[target]!.day))}</span>
        <Slider
          aria-label="Day"
          value={target}
          onValueChange={setTarget}
          max={last}
          step={1}
          text={(value) => longDate.format(dayDate(days[value]!.day))}
        />
        <span>Today</span>
      </div>
    </div>
  );
}
