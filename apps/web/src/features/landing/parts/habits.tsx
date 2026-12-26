import { level } from "@newfront/domain";
import { useState, type CSSProperties } from "react";
import { Letter, Word } from "../letter";
import { sampleHabitYear } from "../sample";
import { Part } from "./part";

/** As many as fill their lines at every width. */
const shownDays = 360;

/** A year of one habit out of a few, as squares that grow with how much it was. */
export function HabitsPart({ today }: { today: string }) {
  const [{ habits, rows }] = useState(() => {
    const { habits, rows } = sampleHabitYear(today);
    return { habits, rows: rows.slice(-shownDays) };
  });
  const [id, setId] = useState<string>("reading");
  const habit = habits.find((item) => item.id === id)!;
  const levels = rows.map(({ totals }) => level(habit, totals[habit.id]));
  return (
    <Part
      id="habits"
      label="A year of habits"
      title={
        <>
          A year of{" "}
          <Word>
            hab
            <Letter form="i" color={habit.color}>
              <rect
                x={3}
                y={28}
                width={22}
                height={72}
                rx={2}
                className="letter-ink"
              />
              {/* A day done, as in the squares below. It drops in for each habit. */}
              <rect
                key={id}
                className="letter-dot"
                x={1}
                y={-3}
                width={26}
                height={26}
                rx={7}
              />
            </Letter>
            ts
          </Word>
        </>
      }
      text="Keep track of what a watch can’t know. Every square is a day, and it grows with how much you did."
      className="part-habits"
    >
      <div className="habit-words" role="group" aria-label="Habit">
        {habits.map((item) => (
          <button
            key={item.id}
            type="button"
            data-color={item.color}
            aria-pressed={item === habit}
            onClick={() => setId(item.id)}
          >
            {item.name}
          </button>
        ))}
      </div>
      <div className="habit-days" data-color={habit.color} aria-hidden="true">
        {levels.map((size, i) => (
          <i
            key={rows[i]!.day}
            data-size={size}
            style={{ "--at": i / levels.length } as CSSProperties}
          />
        ))}
      </div>
      <p className="part-told" aria-live="polite" data-color={habit.color}>
        {habit.name} on <strong>{levels.filter(Boolean).length}</strong> of the
        last {shownDays} days
      </p>
    </Part>
  );
}
