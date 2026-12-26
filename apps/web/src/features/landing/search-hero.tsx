import { useEffect, useRef, useState } from "react";
import type { ItemColor } from "@newfront/domain";
import {
  BookIcon,
  CalendarIcon,
  ClimbIcon,
  MealsIcon,
  PeopleIcon,
  RunIcon,
  SearchIcon,
  SleepIcon,
  SmileIcon,
  TodoIcon,
} from "@newfront/ui/components/icons";
import type { HeroProps } from "./landing-page";
import { still } from "./still";
import "./concept.css";
import "./search-hero.css";

type Memory = {
  title: string;
  detail: string;
  icon: typeof SleepIcon;
  color: ItemColor;
};
/** Newest first, as they are found. */
const memories: Memory[] = [
  {
    title: "Birthday present for Ana",
    detail: "Todo, due Monday",
    icon: TodoIcon,
    color: "teal",
  },
  {
    title: "Climbing with Jonas",
    detail: "Today, 1h 10m",
    icon: ClimbIcon,
    color: "orange",
  },
  {
    title: "Ramen at Miki’s",
    detail: "Tuesday, 820 kcal",
    icon: MealsIcon,
    color: "pink",
  },
  {
    title: "Dinner with Ana at Miki’s",
    detail: "Tuesday, 7:30 PM",
    icon: CalendarIcon,
    color: "blue",
  },
  {
    title: "Mara moves to Lisbon",
    detail: "January 14",
    icon: CalendarIcon,
    color: "blue",
  },
  {
    title: "Slept 9h 8m after the Alps",
    detail: "September 12",
    icon: SleepIcon,
    color: "purple",
  },
  {
    title: "Two days in the Alps with Mara",
    detail: "September 10, all day",
    icon: CalendarIcon,
    color: "green",
  },
  {
    title: "Ran 12.4 km by the lake",
    detail: "August 30, 1h 9m",
    icon: RunIcon,
    color: "orange",
  },
  {
    title: "Swam in the lake",
    detail: "August 2, mood 5 of 5",
    icon: SmileIcon,
    color: "yellow",
  },
  {
    title: "Finished The Glass Hotel",
    detail: "July 19, 40m of reading",
    icon: BookIcon,
    color: "blue",
  },
  {
    title: "Ana",
    detail: "Birthday on December 28, turns 34",
    icon: PeopleIcon,
    color: "yellow",
  },
  {
    title: "Mara",
    detail: "Allergic to walnuts",
    icon: PeopleIcon,
    color: "green",
  },
  {
    title: "Jonas",
    detail: "Met at the climbing gym",
    icon: PeopleIcon,
    color: "orange",
  },
  {
    title: "Walnut cake",
    detail: "May 4, 410 kcal",
    icon: MealsIcon,
    color: "pink",
  },
  {
    title: "Renew passport before Lisbon",
    detail: "Done on April 22",
    icon: TodoIcon,
    color: "teal",
  },
];
const queries = ["ana", "lake", "walnut", "alps", "lisbon"];
const most = 4;

function find(query: string) {
  const text = query.trim().toLowerCase();
  if (!text) return [];
  return memories.filter(({ title, detail }) =>
    `${title} ${detail}`.toLowerCase().includes(text),
  );
}
/** The text with what was searched for set off. */
function Found({ text, query }: { text: string; query: string }) {
  const at = text.toLowerCase().indexOf(query.trim().toLowerCase());
  if (at < 0) return text;
  const end = at + query.trim().length;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, end)}</mark>
      {text.slice(end)}
    </>
  );
}

/** A single field over everything that ever happened. It types until one does. */
export function SearchHero({ children }: HeroProps) {
  const [query, setQuery] = useState(() => (still() ? queries[0]! : ""));
  const [playing, setPlaying] = useState(() => !still());
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!playing) return;
    let at = 0;
    let typed = 0;
    let timer = setTimeout(step, 700);
    function step() {
      const word = queries[at % queries.length]!;
      typed++;
      let wait = 130;
      if (typed <= word.length) {
        setQuery(word.slice(0, typed));
        if (typed === word.length) wait = 2800;
      } else {
        at++;
        typed = 0;
        setQuery("");
        wait = 420;
      }
      timer = setTimeout(step, wait);
    }
    return () => clearTimeout(timer);
  }, [playing]);
  const take = () => {
    if (!playing) return;
    setPlaying(false);
    setQuery("");
  };
  const found = find(query);
  return (
    <div className="search-hero">
      <div className="landing-claim">
        <h1>You remember more than you think</h1>
        <p>
          The place, the book, the night you slept nine hours. Planar finds it.
        </p>
      </div>
      <label data-playing={playing ? "" : undefined}>
        <SearchIcon />
        <input
          ref={field}
          type="text"
          aria-label="Search sample memories"
          placeholder={playing ? "" : "Try mara, lake or walnut"}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onPointerDown={take}
          onKeyDown={(event) => {
            if (event.key !== "Tab" && event.key !== "Shift") take();
          }}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
      </label>
      <ul>
        {found.slice(0, most).map(({ title, detail, icon: Icon, color }) => (
          <li key={title}>
            <i data-solid="" data-color={color}>
              <Icon />
            </i>
            <strong>
              <Found text={title} query={query} />
            </strong>
            <span>
              <Found text={detail} query={query} />
            </span>
          </li>
        ))}
        {!playing && query.trim() && !found.length && (
          <li>Nothing in the sample. Your own days will have more.</li>
        )}
      </ul>
      {children}
    </div>
  );
}
