import { useRef, useState, type CSSProperties } from "react";
import type { ItemColor } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import type { HeroProps } from "./landing-page";
import { useSize } from "./stage";
import "./concept.css";
import "./bubbles-hero.css";

/** Things that take less time than putting them off. */
const todos = [
  "Water the plants",
  "Reply to Jonas",
  "Book the train",
  "Change the bulb",
  "Return the library books",
  "Pay the plumber",
  "Call the dentist",
  "Find the other sock",
  "Buy stamps",
  "Unsubscribe",
  "Descale the kettle",
  "Back up the phone",
  "Fix the squeaky door",
  "Send the photos",
  "Empty the inbox",
  "Take out the glass",
  "Sew on the button",
  "Cancel the trial",
  "Clean the bike",
  "Thank grandma",
  "Label the leftovers",
  "Charge the headphones",
  "Print the ticket",
  "Sharpen the knife",
  "Oil the pan",
  "Renew the passport",
  "Wash the good jumper",
  "Text Mara back",
  "Measure the shelf",
  "Drink some water",
  "Close some tabs",
  "Buy a present",
  "Fold the laundry",
  "Update the laptop",
  "Defrost the freezer",
  "Learn to whistle",
];
/** The least width of a bubble that has words in it. */
const smallest = 112;
/** How far down the next row starts, in bubbles, where it settles in the gaps. */
const overlap = 0.88;
const colors: ItemColor[] = ["pink", "orange", "yellow", "green", "blue"];

/** Small todos as bubble wrap, because checking one off is as good. */
export function BubblesHero({ children }: HeroProps) {
  const [popped, setPopped] = useState<ReadonlySet<number>>(
    new Set([2, 9, 15]),
  );
  const sheet = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(sheet);
  // As large as they can be with room for all, or as many as fit when that is
  // too small to read. Every other row is shifted by half a bubble.
  const most = Math.max(3, Math.floor(width / smallest));
  const acrossOf = (columns: number) => width / (columns + 0.5);
  const rowsOf = (columns: number) =>
    Math.max(1, Math.floor((height / acrossOf(columns) - 1) / overlap + 1));
  let columns = 3;
  while (columns < most && columns * rowsOf(columns) < todos.length) columns++;
  const across = acrossOf(columns);
  const count = width ? Math.min(todos.length, columns * rowsOf(columns)) : 0;
  const done = [...popped].filter((i) => i < count).length;
  const pop = (i: number) => setPopped((popped) => new Set(popped).add(i));
  return (
    <div className="hero-top">
      <div className="landing-claim">
        <h1>The small stuff feels so good</h1>
        <div>
          <p aria-live="polite">
            {count > 0 && done === count
              ? "All of it, done. You may now lie down on the wrapping."
              : `${done} done, ${count - done} to go. Press one, or drag across them all.`}
          </p>
          <div className="landing-actions">
            {children}
            <Button
              size="lg"
              variant="secondary"
              onClick={() => setPopped(new Set())}
            >
              New sheet
            </Button>
          </div>
        </div>
      </div>
      <div
        className="bubbles"
        ref={sheet}
        style={{ "--across": `${across}px` } as CSSProperties}
      >
        {todos.slice(0, count).map((todo, i) => {
          const row = Math.floor(i / columns);
          return (
            <button
              key={todo}
              type="button"
              data-solid=""
              data-color={colors[(i + row) % colors.length]}
              data-popped={popped.has(i) ? "" : undefined}
              aria-pressed={popped.has(i)}
              style={
                {
                  "--column": (i % columns) + (row % 2) / 2,
                  "--row": row,
                } as CSSProperties
              }
              onClick={() => pop(i)}
              // A finger stays with the bubble it started on unless it is let go.
              onPointerDown={(event) =>
                event.currentTarget.releasePointerCapture(event.pointerId)
              }
              onPointerEnter={(event) => {
                if (event.buttons) pop(i);
              }}
            >
              <span>{todo}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
