import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { ItemColor } from "@newfront/domain";
import { dayDate } from "@newfront/data/days";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import { fitCanvas, readColors, useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./dots-hero.css";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const month = new Intl.DateTimeFormat("en-US", { month: "short" });
type Question = {
  ask: string;
  color: ItemColor;
  /** The days that count, which take the color. */
  counts: (day: SampleDay) => boolean;
  /** What stands below each pile, and which pile a day goes on. */
  piles: (year: SampleDay[]) => string[];
  pile: (day: SampleDay, piles: string[]) => number;
  answer: (pile: string, share: number) => string;
};
const monthOf = (day: SampleDay) => month.format(dayDate(day.day));
const upTo = (value: number, limits: number[]) =>
  limits.filter((limit) => value >= limit).length;
const longNames: Record<string, string> = {
  Mon: "Mondays",
  Tue: "Tuesdays",
  Wed: "Wednesdays",
  Thu: "Thursdays",
  Fri: "Fridays",
  Sat: "Saturdays",
  Sun: "Sundays",
};
const questions: Question[] = [
  {
    ask: "When do I work out?",
    color: "orange",
    counts: (day) => day.training > 0,
    piles: () => weekdays,
    pile: (day) => (dayDate(day.day).getDay() + 6) % 7,
    answer: (pile) => `Mostly on ${longNames[pile]}.`,
  },
  {
    ask: "Does sleep make me happier?",
    color: "purple",
    counts: (day) => day.mood >= 4,
    piles: () => [
      "Less than 6h 30m",
      "6h 30m to 7h",
      "7h to 7h 30m",
      "7h 30m or more",
    ],
    pile: (day) => upTo(day.asleep, [390, 420, 450]),
    answer: (pile, share) =>
      `It peaks at ${pile.toLowerCase()}, with ${Math.round(share * 100)}% good days.`,
  },
  {
    ask: "Which month did I read the most?",
    color: "blue",
    counts: (day) => day.reading >= 20,
    piles: (year) => [...new Set(year.map(monthOf))],
    pile: (day, piles) => piles.indexOf(monthOf(day)),
    answer: (pile, share) =>
      `In ${pile}, on ${Math.round(share * 100)}% of the days.`,
  },
  {
    ask: "Do weekends feel better?",
    color: "pink",
    counts: (day) => day.mood >= 4,
    piles: () => ["Weekdays", "Weekends"],
    pile: (day) => Number([0, 6].includes(dayDate(day.day).getDay())),
    answer: (pile, share) =>
      `${pile} win, with ${Math.round(share * 100)}% good ones.`,
  },
];

/** A year of days that sort themselves into the answer. */
export function DotsHero({ today, children }: HeroProps) {
  // Whole months only, since the year begins late in one it also ends in.
  const [year] = useState(() => {
    const days = sampleYear(today);
    const first = days[0]!.day.slice(0, 7);
    return days.filter(({ day }) => !day.startsWith(first));
  });
  const [asked, setAsked] = useState(0);
  const [chosen, setChosen] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useSize(canvas);
  const question = questions[asked]!;
  const piles = useMemo(() => question.piles(year), [question, year]);
  const sorted = useMemo(
    () =>
      piles.map((_, pile) => {
        const here = year.flatMap((day, id) =>
          question.pile(day, piles) === pile
            ? [{ id, counts: question.counts(day) }]
            : [],
        );
        // Days that count lie at the bottom, where piles compare best.
        return here.sort((a, b) => Number(b.counts) - Number(a.counts));
      }),
    [piles, question, year],
  );
  const shares = sorted.map(
    (days) => days.filter(({ counts }) => counts).length / (days.length || 1),
  );
  const best = shares.indexOf(Math.max(...shares));

  /** Where every day is now, so that a new question can start from there. */
  const places = useRef<{ x: number; y: number; on: number }[]>([]);
  useEffect(() => {
    const { width, height } = size;
    if (!width) return;
    const context = fitCanvas(canvas.current!, size);
    const colors = readColors(canvas.current!);
    const wide = width / piles.length;
    const largest = Math.max(...sorted.map((days) => days.length));
    // As many side by side as makes the days largest.
    const cell = (across: number) =>
      Math.min((wide * 0.88) / across, height / Math.ceil(largest / across));
    let across = 1;
    while (cell(across + 1) > cell(across)) across++;
    const step = cell(across);
    const radius = step * 0.44;
    const goals: { x: number; y: number; on: number; wait: number }[] = [];
    sorted.forEach((days, pile) =>
      days.forEach(({ id, counts }, i) => {
        goals[id] = {
          x: (pile + 0.5) * wide + ((i % across) - (across - 1) / 2) * step,
          y: height - (Math.floor(i / across) + 0.5) * step,
          on: Number(counts),
          wait: pile * 40 + Math.floor(i / across) * 22,
        };
      }),
    );
    const from =
      places.current.length > 0
        ? places.current
        : goals.map(({ x }, id) => ({
            x: x + Math.sin(id * 12.9) * 90,
            y: -40 - ((id * 47) % 300),
            on: 0,
          }));
    const muted = `color-mix(in srgb, ${colors.foreground} 14%, ${colors.background})`;
    const start = performance.now();
    let frame = 0;
    function draw(now: number) {
      context.clearRect(0, 0, width, height);
      let moving = false;
      places.current = goals.map((goal, id) => {
        const passed = still()
          ? 1
          : Math.max(0, Math.min(1, (now - start - goal.wait) / 850));
        moving ||= passed < 1;
        const eased = 1 - (1 - passed) ** 4;
        const { x, y, on } = from[id]!;
        return {
          x: x + (goal.x - x) * eased,
          // Up and over on the way.
          y: y + (goal.y - y) * eased - Math.sin(eased * Math.PI) * 70,
          on: on + (goal.on - on) * eased,
        };
      });
      for (const { x, y, on } of places.current) {
        context.beginPath();
        context.arc(x, y, radius, 0, 2 * Math.PI);
        context.fillStyle = muted;
        context.fill();
        if (on > 0.01) {
          context.globalAlpha = on;
          context.fillStyle = colors[question.color];
          context.fill();
          context.globalAlpha = 1;
        }
      }
      if (moving) frame = requestAnimationFrame(draw);
    }
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [size, sorted, piles, question]);

  useEffect(() => {
    if (chosen || still()) return;
    const timer = setTimeout(
      () => setAsked((asked) => (asked + 1) % questions.length),
      5200,
    );
    return () => clearTimeout(timer);
  }, [asked, chosen]);

  return (
    <div className="dots-hero">
      <div className="dots-head">
        <div className="landing-claim">
          <h1>Ask your year a question</h1>
          {children}
        </div>
        <div className="dots-asks" role="group" aria-label="Questions">
          {questions.map(({ ask, color }, i) => (
            <button
              key={ask}
              type="button"
              aria-pressed={i === asked}
              data-color={color}
              data-solid={i === asked ? "" : undefined}
              onClick={() => {
                setChosen(true);
                setAsked(i);
              }}
            >
              {ask}
            </button>
          ))}
        </div>
      </div>
      <p className="dots-answer" data-color={question.color}>
        {question.answer(piles[best]!, shares[best]!)}
      </p>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`Every day of a sample year, sorted. ${question.answer(piles[best]!, shares[best]!)}`}
      />
      <div
        className="dots-piles"
        aria-hidden="true"
        style={{ "--piles": piles.length } as CSSProperties}
      >
        {piles.map((pile, i) => (
          <span key={pile} data-best={i === best ? "" : undefined}>
            {pile}
          </span>
        ))}
      </div>
    </div>
  );
}
