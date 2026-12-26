import { useState, type CSSProperties } from "react";
import { sampleRandom, type ItemColor } from "@newfront/domain";
import { Dot } from "../wellness/shared";
import type { HeroProps } from "./landing-page";
import "./wall-hero.css";

/** Each letter is seven rows of five squares. */
const letters = {
  O: [" ### ", "#   #", "#   #", "#   #", "#   #", "#   #", " ### "],
  N: ["#   #", "##  #", "##  #", "# # #", "#  ##", "#  ##", "#   #"],
  E: ["#####", "#    ", "#    ", "#### ", "#    ", "#    ", "#####"],
  P: ["#### ", "#   #", "#   #", "#### ", "#    ", "#    ", "#    "],
  L: ["#    ", "#    ", "#    ", "#    ", "#    ", "#    ", "#####"],
  A: [" ### ", "#   #", "#   #", "#####", "#   #", "#   #", "#   #"],
  C: [" ### ", "#   #", "#    ", "#    ", "#    ", "#   #", " ### "],
};
type Letter = [keyof typeof letters, ItemColor];
/** With these margins the words stand side by side, or as wide as each other when stacked. */
const words: { word: Letter[]; before: number; after: number }[] = [
  {
    word: [
      ["O", "blue"],
      ["N", "teal"],
      ["E", "green"],
    ],
    before: 7,
    after: 7,
  },
  {
    word: [
      ["P", "yellow"],
      ["L", "orange"],
      ["A", "pink"],
      ["C", "purple"],
      ["E", "blue"],
    ],
    before: 1,
    after: 2,
  },
];
/** Rows of the wall above and below the letters. */
const margin = 4;
const rows = 7 + 2 * margin;

type Column = { color: ItemColor; levels: number[] };
/** A wall of habit squares in which the filled days spell the words. */
function wall(): Column[][] {
  const random = sampleRandom(7);
  const column = (color: ItemColor, filled: (row: number) => boolean) => ({
    color,
    levels: Array.from({ length: rows }, (_, row) => {
      const chance = random();
      if (filled(row - margin)) return chance < 0.2 ? 4 : 5;
      // A few other days, away from the letters so that they stay readable.
      const outside = row < margin - 1 || row > rows - margin;
      return outside && chance < 0.16 ? 1 + Math.floor(chance / 0.08) : 0;
    }),
  });
  const blank = (count: number, color: ItemColor) =>
    Array.from({ length: count }, () => column(color, () => false));
  return words.map(({ word, before, after }) => [
    ...blank(before, word[0]![1]),
    ...word.flatMap(([letter, color], i) => [
      ...(i ? blank(1, color) : []),
      ...Array.from({ length: 5 }, (_, x) =>
        column(color, (y) => letters[letter][y]?.[x] === "#"),
      ),
    ]),
    ...blank(after, word.at(-1)![1]),
  ]);
}

/** The claim, finished by a wall of habit squares that fills in like a year does. */
export function WallHero({ children }: HeroProps) {
  const [halves] = useState(wall);
  return (
    <div className="landing-hero wall-hero">
      <h1>
        Your whole life in <span className="sr-only">one place</span>
      </h1>
      <div className="wall" aria-hidden="true">
        {halves.map((columns, half) => (
          <div key={half}>
            {columns.map(({ color, levels }, x) => (
              <div
                key={x}
                data-color={color}
                style={{ "--x": x + half * halves[0]!.length } as CSSProperties}
              >
                {levels.map((level, y) => (
                  <Dot key={y} level={level} />
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      <p>
        Calendar, todos, habits, meals, workouts and sleep, together and
        private.
      </p>
      {children}
    </div>
  );
}
