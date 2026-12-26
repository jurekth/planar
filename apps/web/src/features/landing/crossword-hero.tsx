import { useRef, useState } from "react";
import { Button } from "@newfront/ui/components/button";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear } from "./sample";
import "./concept.css";
import "./crossword-hero.css";

/** The answers, with a dot where nothing goes. */
const solution = ["SLEEP", "T...A", "EAGER", "P...T", "STUDY"];
const wide = solution[0]!.length;
const numbers: Record<number, number> = { 0: 1, 4: 2, 10: 3, 20: 4 };
const answer = solution.join("");
const cells = [...answer].flatMap((letter, i) => (letter === "." ? [] : [i]));

/** A day as a crossword, with the solution one press away. */
export function CrosswordHero({ today, children }: HeroProps) {
  const [day] = useState(() => sampleYear(today).at(-1)!);
  const [letters, setLetters] = useState<Record<number, string>>({});
  const [down, setDown] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  const focus = (cell: number) =>
    grid.current!.querySelector<HTMLElement>(`[data-cell="${cell}"]`)?.focus();
  const step = (cell: number, by: number) => {
    const to = cell + by;
    // Rows end, and so does the grid.
    const stays =
      Math.abs(by) === 1 && Math.floor(to / wide) !== Math.floor(cell / wide);
    if (!stays && cells.includes(to)) focus(to);
  };
  const solved = cells.every((cell) => letters[cell] === answer[cell]);
  const clues = {
    Across: [
      [1, `${time(day.asleep)} of it last night`],
      [3, "How nobody feels on Mondays"],
      [4, `${time(day.learning)} of Italian`],
    ],
    Down: [
      [1, `${whole()(day.steps)} of them today`],
      [2, "Why bed was so late on Saturday"],
    ],
  } satisfies Record<string, [number, string][]>;
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>Stuck on your own day?</h1>
        <div className="crossword-clues">
          {Object.entries(clues).map(([way, list]) => (
            <div key={way}>
              <h2>{way}</h2>
              <ol>
                {list.map(([number, clue]) => (
                  <li key={number}>
                    <b>{number}</b> {clue}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <div className="landing-actions">
          {children}
          <Button
            size="lg"
            variant="secondary"
            onClick={() =>
              setLetters(
                solved
                  ? {}
                  : Object.fromEntries(
                      cells.map((cell) => [cell, answer[cell]!]),
                    ),
              )
            }
          >
            {solved ? "Start over" : "Ask Planar"}
          </Button>
        </div>
      </div>
      <div
        className="hero-stage crossword-stage"
        data-solid=""
        data-color={solved ? "green" : "orange"}
      >
        <div
          ref={grid}
          className="crossword"
          role="group"
          aria-label="Crossword"
        >
          {[...answer].map((letter, cell) =>
            letter === "." ? (
              <i key={cell} />
            ) : (
              <label key={cell} style={{ transitionDelay: `${cell * 22}ms` }}>
                <span>{numbers[cell]}</span>
                <input
                  data-cell={cell}
                  data-wrong={
                    letters[cell] && letters[cell] !== letter ? "" : undefined
                  }
                  aria-label={`Row ${Math.floor(cell / wide) + 1}, column ${(cell % wide) + 1}`}
                  autoComplete="off"
                  autoCapitalize="characters"
                  value={letters[cell] ?? ""}
                  onFocus={(event) => event.currentTarget.select()}
                  onChange={(event) => {
                    const typed = event.currentTarget.value
                      .slice(-1)
                      .toUpperCase();
                    if (typed && !/[A-Z]/.test(typed)) return;
                    setLetters({ ...letters, [cell]: typed });
                    if (typed) step(cell, down ? wide : 1);
                  }}
                  onKeyDown={(event) => {
                    const by = {
                      ArrowRight: 1,
                      ArrowLeft: -1,
                      ArrowDown: wide,
                      ArrowUp: -wide,
                    }[event.key];
                    if (by) {
                      event.preventDefault();
                      setDown(Math.abs(by) === wide);
                      step(cell, by);
                    } else if (event.key === "Backspace" && !letters[cell])
                      step(cell, down ? -wide : -1);
                  }}
                  onClick={() => {
                    // Where only one word runs, that is the way to go.
                    const right = cells.includes(cell + 1) && cell % wide < 4;
                    const left = cells.includes(cell - 1) && cell % wide > 0;
                    if (!right && !left) setDown(true);
                    else if (!cells.includes(cell + wide)) setDown(false);
                  }}
                />
              </label>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
