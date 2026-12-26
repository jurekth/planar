import { useEffect, useRef, useState } from "react";
import { moveDay, type ItemColor } from "@newfront/domain";
import { Segmented } from "@newfront/ui/components/segmented";
import { dayDate } from "@newfront/data/days";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleDashboard, sampleNight, sampleYear } from "./sample";
import { useSize } from "./stage";
import { still } from "./still";
import "./concept.css";
import "./flap-hero.css";

type Row = { color: ItemColor; lead: string; title: string; value: string };
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });

function pagesOf(today: string) {
  const { asleep, from, length } = sampleNight(today);
  const { steps, heartRate } = sampleYear(today).at(-1)!;
  const { ages } = sampleDashboard(today);
  const on = (days: number) => weekday.format(dayDate(moveDay(today, days)));
  const woke = (from + length) % 1440;
  const at = `${String(Math.floor(woke / 60)).padStart(2, "0")}:${String(woke % 60).padStart(2, "0")}`;
  const row = (
    color: ItemColor,
    lead: string,
    title: string,
    value: string,
  ): Row => ({ color, lead, title, value });
  return [
    {
      id: "today",
      label: "Today",
      rows: [
        row("purple", at, "Woke up", time(asleep)),
        row("blue", "09:15", "Stand-up", "15m"),
        row("green", "12:30", "Lunch with Mara", "1h 15m"),
        row("orange", "18:30", "Climbing", "1h 10m"),
        row("blue", "21:00", "Reading", "35m"),
      ],
    },
    {
      id: "todos",
      label: "Todos",
      rows: [
        row("pink", "Today", "Train tickets", "High"),
        row("teal", "Today", "Water plants", ""),
        row("teal", on(1), "Library books", ""),
        row("yellow", on(3), "Gift for Ana", "Medium"),
        row("teal", on(4), "Call the bank", ""),
      ],
    },
    {
      id: "habits",
      label: "Habits",
      rows: [
        row("green", "Done", "Meditation", "10m"),
        row("blue", "Done", "Reading", "35m"),
        row("teal", "Done", "Learning", "50m"),
        row("orange", "Open", "Gym", "2 of 3"),
        row("pink", "Open", "Mood", ""),
      ],
    },
    {
      id: "health",
      label: "Health",
      rows: [
        row("purple", "Night", "Asleep", time(asleep)),
        row("yellow", "Today", "Steps", whole()(steps)),
        row("pink", "Night", "Resting heart", whole(" bpm")(heartRate)),
        row("orange", "Today", "Active", "1h 10m"),
        row(
          "blue",
          "Now",
          "Biological age",
          ages.at(-1)!.biologicalAge.toFixed(1),
        ),
      ],
    },
  ];
}

/** The characters in the order they lie on the drum of every flap. */
const drum = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.,-";
type Flap = { character: number; color?: ItemColor };
const line = (text: string, columns: number): Flap[] =>
  [...text.toUpperCase().padEnd(columns).slice(0, columns)].map((c) => ({
    character: Math.max(0, drum.indexOf(c)),
  }));
/** A row as the board has room for it: the narrow one shows only the title. */
function flaps({ color, lead, title, value }: Row, columns: number): Flap[] {
  const text =
    columns < wideColumns
      ? title
      : `${lead.padEnd(6)}${title.padEnd(columns - 15)} ${value.padStart(6)}`;
  return [{ character: 0, color }, ...line(` ${text}`, columns - 1)];
}
const wideColumns = 30;
const narrowColumns = 17;
const claim = ["Your day", "runs on time"];
const tick = 42;
const pause = 6500;

/** The day as a station has its departures, on flaps that turn to each new page. */
export function FlapHero({ today, children }: HeroProps) {
  const [pages] = useState(() => pagesOf(today));
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(() => !still());
  const board = useRef<HTMLDivElement>(null);
  const { width } = useSize(board);
  const columns = width < 720 ? narrowColumns : wideColumns;
  const { rows } = pages[current]!;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(
      () => setCurrent((current + 1) % pages.length),
      pause,
    );
    return () => clearTimeout(timer);
  }, [playing, current, pages]);

  // Written past React: up to 240 flaps turn 24 times a second.
  useEffect(() => {
    const target = [
      ...claim.map((text) => line(`  ${text}`, columns)),
      line("", columns),
      ...rows.map((row) => flaps(row, columns)),
    ].flat();
    const cells = [...board.current!.children] as HTMLElement[];
    const show = (cell: HTMLElement, at: number) => {
      cell.dataset.at = String(at);
      cell.textContent = drum[at]!;
    };
    const settle = (cell: HTMLElement, { color }: Flap) => {
      if (color) cell.dataset.color = color;
      else delete cell.dataset.color;
    };
    if (still()) {
      target.forEach((flap, i) => {
        show(cells[i]!, flap.character);
        settle(cells[i]!, flap);
      });
      return;
    }
    let round = 0;
    const timer = setInterval(() => {
      let turning = false;
      target.forEach((flap, i) => {
        const cell = cells[i]!;
        const at = Number(cell.dataset.at ?? 0);
        const done = at === flap.character && cell.dataset.color === flap.color;
        if (done) return;
        turning = true;
        // The change runs over the board from the left.
        if (round < (i % columns) * 0.5 + Math.floor(i / columns)) return;
        const next = at === flap.character ? at : (at + 1) % drum.length;
        show(cell, next);
        cell.dataset.turn = cell.dataset.turn === "a" ? "b" : "a";
        if (next === flap.character) settle(cell, flap);
      });
      round++;
      if (!turning) clearInterval(timer);
    }, tick);
    return () => clearInterval(timer);
  }, [rows, columns]);

  return (
    <div className="flap-hero">
      <h1 className="sr-only">Your day runs on time</h1>
      <div
        ref={board}
        className="flap-board"
        aria-hidden="true"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {Array.from(
          { length: columns * (claim.length + 1 + rows.length) },
          (_, i) => (
            <i key={`${columns}-${i}`} />
          ),
        )}
      </div>
      <ul className="sr-only">
        {rows.map(({ lead, title, value }) => (
          <li key={title}>
            {lead} {title} {value}
          </li>
        ))}
      </ul>
      <div className="landing-actions">
        {children}
        <Segmented
          aria-label="Page"
          options={pages.map(({ id, label }) => ({ value: id, label }))}
          value={pages[current]!.id}
          onValueChange={(id) => {
            setPlaying(false);
            setCurrent(pages.findIndex((page) => page.id === id));
          }}
        />
      </div>
    </div>
  );
}
