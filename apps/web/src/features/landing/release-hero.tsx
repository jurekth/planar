import { useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { IconButton } from "@newfront/ui/components/button";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@newfront/ui/components/icons";
import { dayDate, shortDate } from "@newfront/data/days";
import { mean } from "@newfront/data/statistics";
import { time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./release-hero.css";

const length = 28;
const age = 34;
/** What can change between versions, said for when it goes up and down. */
const measures: {
  of: (day: SampleDay) => number;
  up: (by: string) => string;
  down: (by: string) => string;
  format: (by: number) => string;
  /** The least change worth a note. */
  least: number;
}[] = [
  {
    of: ({ steps }) => steps,
    up: (by) => `Walks ${by} more steps a day`,
    down: (by) => `Now runs on ${by} fewer steps a day`,
    format: whole(),
    least: 150,
  },
  {
    of: ({ asleep }) => asleep,
    up: (by) => `Sleeps ${by} longer`,
    down: (by) => `Known issue: sleeps ${by} less`,
    format: time,
    least: 3,
  },
  {
    of: ({ reading }) => reading,
    up: (by) => `Reads ${by} more a day`,
    down: (by) => `Reads ${by} less a day, book unchanged`,
    format: time,
    least: 1,
  },
  {
    of: ({ training }) => training,
    up: (by) => `Trains ${by} more a day`,
    down: (by) => `Trains ${by} less a day, still sore`,
    format: time,
    least: 1,
  },
  {
    of: ({ bedtime }) => bedtime,
    up: (by) => `Shuts down ${by} later`,
    down: (by) => `Shuts down ${by} earlier`,
    format: time,
    least: 3,
  },
  {
    of: ({ mood }) => mood,
    up: () => "General mood improvements",
    down: () => "Mood is being looked into",
    format: () => "",
    least: 0.05,
  },
];
const colors: ItemColor[] = [
  "yellow",
  "orange",
  "pink",
  "purple",
  "blue",
  "teal",
  "green",
];

/** Four weeks of someone, as the release notes of a new version. */
export function ReleaseHero({ today, children }: HeroProps) {
  const [versions] = useState(() => {
    const year = sampleYear(today);
    return Array.from({ length: 12 }, (_, ago) => {
      const end = year.length - ago * length;
      const now = year.slice(end - length, end);
      const before = year.slice(end - 2 * length, end - length);
      return {
        name: `${age}.${12 - ago}`,
        from: now[0]!.day,
        to: now.at(-1)!.day,
        notes: measures.flatMap(({ of, up, down, format, least }) => {
          const by = mean(now.map(of)) - mean(before.map(of));
          if (Math.abs(by) < least) return [];
          return (by > 0 ? up : down)(format(Math.abs(by)));
        }),
      };
    });
  });
  const [ago, setAgo] = useState(0);
  const { name, from, to, notes } = versions[ago]!;
  return (
    <div
      className="hero-full release"
      data-solid=""
      data-color={colors[ago % colors.length]}
    >
      <div className="landing-claim">
        <h1>What’s new in you</h1>
        <p>
          You ship a new version every month. Planar writes the release notes.
        </p>
        {children}
      </div>
      <strong key={name}>{name}</strong>
      <section aria-live="polite">
        <header>
          <h2>
            {shortDate.format(dayDate(from))} to {shortDate.format(dayDate(to))}
          </h2>
          <IconButton
            label="Earlier version"
            disabled={ago === versions.length - 1}
            onClick={() => setAgo(ago + 1)}
          >
            <ChevronLeftIcon />
          </IconButton>
          <IconButton
            label="Later version"
            disabled={ago === 0}
            onClick={() => setAgo(ago - 1)}
          >
            <ChevronRightIcon />
          </IconButton>
        </header>
        <ul key={name}>
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
          <li>Various small fixes nobody will notice</li>
        </ul>
      </section>
    </div>
  );
}
