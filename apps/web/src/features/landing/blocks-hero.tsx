import { useEffect, useRef, useState, type CSSProperties } from "react";
import { moveDay, weekdayOf, type ItemColor } from "@newfront/domain";
import { clock } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./blocks-hero.css";

type Block = {
  id: number;
  title: string;
  color: ItemColor;
  /** From Monday. */
  day: number;
  /** Hours, from and long. */
  from: number;
  length: number;
};
const first = 7;
const hours = 15;
/** In the order they fall. Whatever ends up lower in a column goes first. */
const week: Omit<Block, "id">[] = [
  { title: "Reading", color: "blue", day: 1, from: 20.5, length: 1 },
  { title: "Dinner with Ana", color: "pink", day: 4, from: 19, length: 2 },
  { title: "Climbing", color: "orange", day: 0, from: 18, length: 2 },
  { title: "Movie night", color: "purple", day: 6, from: 19, length: 2.5 },
  { title: "Gym", color: "orange", day: 2, from: 17.5, length: 1.5 },
  { title: "Party at Jonas’s", color: "yellow", day: 5, from: 18, length: 4 },
  { title: "Call the bank", color: "teal", day: 3, from: 17, length: 1 },
  { title: "Learning", color: "teal", day: 1, from: 17.5, length: 2 },
  { title: "Dentist", color: "blue", day: 0, from: 15, length: 1 },
  { title: "Sunday run", color: "orange", day: 6, from: 10, length: 1.5 },
  { title: "Lunch with Mara", color: "green", day: 0, from: 12, length: 1.5 },
  { title: "Farmers market", color: "green", day: 5, from: 10, length: 2 },
  { title: "Tidy up", color: "teal", day: 6, from: 14, length: 1.5 },
  { title: "Stand-up", color: "blue", day: 0, from: 9, length: 1 },
  { title: "Swimming", color: "teal", day: 2, from: 7, length: 1.5 },
  { title: "Breakfast in bed", color: "pink", day: 6, from: 8, length: 1 },
  { title: "Stand-up", color: "blue", day: 1, from: 9, length: 1 },
  { title: "Train to Bern", color: "purple", day: 4, from: 7.5, length: 2 },
  { title: "Nap", color: "purple", day: 5, from: 14, length: 1.5 },
  { title: "Stand-up", color: "blue", day: 3, from: 9, length: 1 },
];
const extras: { title: string; color: ItemColor }[] = [
  { title: "Do nothing", color: "purple" },
  { title: "Ice cream", color: "pink" },
  { title: "Call mom", color: "green" },
  { title: "Water the plants", color: "teal" },
  { title: "Long walk", color: "yellow" },
];
const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** The claim takes up Tuesday to Friday, from ten to four. */
const claim = { days: [1, 4], from: 10.5, to: 16.5 };

/** A week that falls into place, block by block. */
export function BlocksHero({ today, children }: HeroProps) {
  const [blocks, setBlocks] = useState<Block[]>(() =>
    still() ? week.map((block, id) => ({ ...block, id })) : [],
  );
  const added = useRef(0);
  useEffect(() => {
    if (still()) return;
    let next = 0;
    const timer = setInterval(() => {
      const block = week[next];
      if (!block) return clearInterval(timer);
      const id = next++;
      setBlocks((blocks) => [...blocks, { ...block, id }]);
    }, 260);
    return () => clearInterval(timer);
  }, []);
  const monday = moveDay(today, -weekdayOf(today));
  const drop = (day: number, hour: number) => {
    const from = Math.max(first, Math.min(first + hours - 1, hour));
    const taken = (from: number) =>
      blocks.some(
        (block) =>
          block.day === day &&
          block.from < from + 1 &&
          block.from + block.length > from,
      ) ||
      (day >= claim.days[0]! &&
        day <= claim.days[1]! &&
        from < claim.to &&
        from + 1 > claim.from);
    // Half an hour up or down is close enough to where it was dropped.
    const free = [from, from - 0.5, from + 0.5].find((hour) => !taken(hour));
    if (free === undefined) return;
    const extra = extras[added.current++ % extras.length]!;
    setBlocks([
      ...blocks,
      { ...extra, day, from: free, length: 1, id: week.length + added.current },
    ]);
  };
  return (
    <div className="blocks-hero">
      <ol aria-hidden="true">
        {names.map((name, day) => (
          <li key={name}>
            {name}
            <strong>{Number(moveDay(monday, day).slice(8))}</strong>
          </li>
        ))}
      </ol>
      <div className="blocks-week">
        {names.map((name, day) => (
          <button
            key={name}
            type="button"
            aria-label={`Add something on ${name}`}
            onClick={(event) => {
              const { top, height } =
                event.currentTarget.getBoundingClientRect();
              // From the keyboard there is no place in it, so it takes the evening.
              const share = event.detail
                ? (event.clientY - top) / height
                : 0.85;
              drop(day, first + Math.floor(share * hours * 2) / 2);
            }}
          />
        ))}
        {blocks.map(({ id, title, color, day, from, length }) => (
          <div
            key={id}
            className="week-block"
            data-solid=""
            data-color={color}
            data-short={length <= 1 ? "" : undefined}
            style={
              {
                "--day": day,
                "--from": (from - first) / hours,
                "--length": length / hours,
                // In steps, one for every hour it falls.
                animationTimingFunction: `steps(${Math.ceil((from - first + length) / 1.2) + 2})`,
              } as CSSProperties
            }
          >
            <strong>{title}</strong>
            {length > 1 && <span>{clock(from * 60)}</span>}
          </div>
        ))}
        <div className="landing-claim">
          <h1>Somehow, it all fits</h1>
          <p>
            Work, friends, sport and sleep in one week. Press a gap to add to
            it.
          </p>
          {children}
        </div>
      </div>
    </div>
  );
}
