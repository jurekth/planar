import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { dayMinutes, type ItemColor } from "@newfront/domain";
import {
  BookIcon,
  CalendarIcon,
  LearningIcon,
  MealsIcon,
  PeopleIcon,
  SleepIcon,
  TodoIcon,
  WorkoutsIcon,
} from "@newfront/ui/components/icons";
import { clock, time } from "@newfront/data/vitals";
import { Arc } from "../wellness/vitals";
import type { HeroProps } from "./landing-page";
import { sampleNight } from "./sample";
import { still } from "./still";

type Moment = {
  title: string;
  detail: string;
  icon: typeof SleepIcon;
  color: ItemColor;
  /** Which of the three rings it lies on, from the outside in. */
  ring: 0 | 1 | 2;
  /** Minutes from midnight. */
  from: number;
  length: number;
};
/** One day with something from every part of Planar. */
function dayOf(today: string): Moment[] {
  const night = sampleNight(today);
  return [
    {
      title: `Slept ${time(night.asleep)}`,
      detail: `${clock(night.from)} – ${clock(night.from + night.length)}`,
      icon: SleepIcon,
      color: "purple",
      ring: 0,
      from: night.from,
      length: night.length,
    },
    {
      title: "Breakfast",
      detail: "480 kcal",
      icon: MealsIcon,
      color: "pink",
      ring: 2,
      from: 7.75 * 60,
      length: 25,
    },
    {
      title: "Stand-up",
      detail: "9:15 AM",
      icon: CalendarIcon,
      color: "blue",
      ring: 1,
      from: 9.25 * 60,
      length: 15,
    },
    {
      title: "Learning",
      detail: "Four focus rounds",
      icon: LearningIcon,
      color: "purple",
      ring: 2,
      from: 10 * 60,
      length: 110,
    },
    {
      title: "Lunch with Mara",
      detail: "12:30 PM",
      icon: CalendarIcon,
      color: "green",
      ring: 1,
      from: 12.5 * 60,
      length: 75,
    },
    {
      title: "Book train tickets",
      detail: "Due today",
      icon: TodoIcon,
      color: "teal",
      ring: 2,
      from: 15 * 60,
      length: 20,
    },
    {
      title: "Climbing",
      detail: "1h 10m",
      icon: WorkoutsIcon,
      color: "orange",
      ring: 0,
      from: 18.5 * 60,
      length: 70,
    },
    {
      title: "Ana’s birthday",
      detail: "Turns 34",
      icon: PeopleIcon,
      color: "pink",
      ring: 1,
      from: 20 * 60,
      length: 20,
    },
    {
      title: "Reading",
      detail: "35m",
      icon: BookIcon,
      color: "blue",
      ring: 2,
      from: 21 * 60,
      length: 35,
    },
  ];
}

/** Out of 100, the dial's own radius. */
const radii = [91, 77, 63];
const width = 11;
/**
 * Where the middle of a moment lies, in degrees from midnight at the top. A short one
 * is drawn as a full circle, which takes more than its own time.
 */
function angle({ from, length, ring }: Moment) {
  const circle = (width / (2 * Math.PI * radii[ring]!)) * dayMinutes;
  const middle = from + Math.max(length, circle) / 2;
  return ((middle / dayMinutes) * 360) % 360;
}
const hours = Array.from({ length: 24 }, (_, i) => i);
const pause = 3200;

/**
 * A whole day on one dial, which turns from one moment to the next until one is
 * selected. The moment at the top is told in the middle.
 */
function DayDial({ today }: { today: string }) {
  const [moments] = useState(() => dayOf(today));
  const [{ current, turn }, setPlace] = useState(() => ({
    current: 0,
    turn: -angle(moments[0]!),
  }));
  const [playing, setPlaying] = useState(() => !still());
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const { title, detail, color } = moments[current]!;

  /** Turns the shorter way round, so the day also runs on past midnight. */
  function turnTo(next: number) {
    setPlace((place) => {
      const apart = (-angle(moments[next]!) - place.turn) % 360;
      const by = ((apart + 540) % 360) - 180;
      return { current: next, turn: place.turn + by };
    });
  }
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(
      () => turnTo((current + 1) % moments.length),
      pause,
    );
    return () => clearTimeout(timer);
  });
  function select(next: number) {
    setPlaying(false);
    turnTo(next);
  }
  function step(event: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    const next = (current + by + moments.length) % moments.length;
    select(next);
    buttons.current[next]!.focus({ preventScroll: true });
  }

  return (
    <div className="day-dial" data-color={color}>
      <div
        role="group"
        aria-label="A sample day"
        onKeyDown={step}
        style={{ "--turn": turn + "deg" } as CSSProperties}
      >
        <svg viewBox="-100 -100 200 200" aria-hidden="true">
          {radii.map((radius) => (
            <Arc
              key={radius}
              series="neutral"
              radius={radius}
              width={width}
              length={0}
            />
          ))}
          {hours.map((hour) => (
            <g key={hour} transform={`rotate(${hour * 15})`}>
              <line y1={-53.5} y2={hour % 3 ? -52.5 : -51.5} />
              {hour % 3 === 0 && (
                <text y={-47.5}>
                  {hour % 12 || 12} {hour < 12 ? "AM" : "PM"}
                </text>
              )}
            </g>
          ))}
          {moments.map((moment, i) => (
            <g
              key={moment.title}
              data-color={moment.color}
              onClick={() => select(i)}
            >
              <Arc
                series="habit"
                radius={radii[moment.ring]!}
                width={width}
                start={moment.from / dayMinutes}
                length={moment.length / dayMinutes}
                track={false}
              />
            </g>
          ))}
        </svg>
        {moments.map((moment, i) => {
          const Icon = moment.icon;
          return (
            <button
              key={moment.title}
              ref={(button) => {
                buttons.current[i] = button;
              }}
              type="button"
              aria-label={`${moment.title}, ${moment.detail}`}
              aria-pressed={i === current}
              tabIndex={i === current ? 0 : -1}
              onClick={() => select(i)}
              style={
                {
                  "--angle": angle(moment) + "deg",
                  "--radius": radii[moment.ring],
                } as CSSProperties
              }
            >
              <Icon />
            </button>
          );
        })}
      </div>
      <p key={current}>
        <strong>{title}</strong>
        {detail}
      </p>
    </div>
  );
}

/** The claim over the day as it turns. */
export function DialHero({ today, children }: HeroProps) {
  return (
    <div className="landing-hero">
      <h1>Your whole life in one place</h1>
      <p>
        Calendar, todos, habits, meals, workouts and sleep, together and
        private.
      </p>
      {children}
      <DayDial today={today} />
    </div>
  );
}
