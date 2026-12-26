import { useEffect, useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleDashboard, sampleYear } from "./sample";
import "./concept.css";
import "./keyboard-hero.css";

type Entry = [name: string, value: string, color: ItemColor];
const rows = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];

/** Something of a day for every letter. */
function lettersOf(today: string): Record<string, Entry> {
  const day = sampleYear(today).at(-1)!;
  const { ages, eaten } = sampleDashboard(today);
  const number = whole();
  return {
    A: ["Age, biological", ages.at(-1)!.biologicalAge.toFixed(1), "teal"],
    B: ["Birthdays", "Ana on Monday", "pink"],
    C: ["Climbing", time(day.training), "orange"],
    D: ["Dentist", "tomorrow at 4", "blue"],
    E: ["Energy", `${number(eaten.energy)} kcal`, "green"],
    F: ["Fat", `${eaten.fat} g`, "yellow"],
    G: ["Goals", "3 of 4 this week", "pink"],
    H: ["Heart, at rest", `${day.heartRate} bpm`, "teal"],
    I: ["Insights", "2 new ones", "blue"],
    J: ["Jogging", "not today", "orange"],
    K: ["Keeping it private", "always", "purple"],
    L: ["Learning", time(day.learning), "blue"],
    M: ["Mood", `${day.mood} of 5`, "pink"],
    N: ["Nap", "none, sadly", "purple"],
    O: ["Overdue", "library books", "yellow"],
    P: ["Protein", `${eaten.protein} g`, "green"],
    Q: ["Quiet minute", "one, at 7:20", "pink"],
    R: ["Reading", time(day.reading), "blue"],
    S: ["Steps", number(day.steps), "teal"],
    T: ["Todos", "4 open", "yellow"],
    U: [
      "Up at",
      `${Math.floor(day.wake / 60)}:${String(day.wake % 60).padStart(2, "0")}`,
      "purple",
    ],
    V: ["Vegetables", "some", "green"],
    W: ["Watering the plants", "today", "green"],
    X: ["X-ray", "clear, last May", "teal"],
    Y: ["Yoga", "someday", "orange"],
    Z: ["Zzz", time(day.asleep), "purple"],
  };
}

/** A keyboard where every key has something from the day on it. */
export function KeyboardHero({ today, children }: HeroProps) {
  const [letters] = useState(() => lettersOf(today));
  const [at, setAt] = useState("Z");
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const letter = event.key.toUpperCase();
      // Shortcuts of the browser aren't meant for the page.
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (!(letter in letters)) return;
      setAt(letter);
      setPressed(true);
    };
    const release = () => setPressed(false);
    addEventListener("keydown", press);
    addEventListener("keyup", release);
    return () => {
      removeEventListener("keydown", press);
      removeEventListener("keyup", release);
    };
  }, [letters]);
  const [name, value] = letters[at]!;
  return (
    <div className="hero-top keyboard-hero">
      <div className="landing-claim">
        <h1>Press any key</h1>
        <div>
          <p>
            Everything in your life from A to Z, in one place. Go on, use your
            keyboard.
          </p>
          {children}
        </div>
      </div>
      <div className="keyboard">
        <p key={at} aria-live="polite">
          <span>{name}</span> <strong>{value}</strong>
        </p>
        {rows.map((row) => (
          <div key={row}>
            {[...row].map((letter) => (
              <button
                key={letter}
                type="button"
                data-solid=""
                data-color={letters[letter]![2]}
                data-at={letter === at ? "" : undefined}
                data-pressed={letter === at && pressed ? "" : undefined}
                aria-label={`${letter}, ${letters[letter]![0]}`}
                onClick={() => setAt(letter)}
              >
                {letter}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
