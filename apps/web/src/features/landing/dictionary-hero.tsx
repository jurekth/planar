import { useState } from "react";
import type { ItemColor } from "@newfront/domain";
import { mean } from "@newfront/data/statistics";
import { clock, time, whole } from "@newfront/data/vitals";
import type { HeroProps } from "./landing-page";
import { sampleYear, type SampleDay } from "./sample";
import "./concept.css";
import "./dictionary-hero.css";

type Word = {
  word: string;
  sound: string;
  kind: "adjective" | "noun";
  color: ItemColor;
  means: string;
  note: string;
};

/** Everyday words with what they come to in one person's year. */
function wordsOf(year: SampleDay[]): Word[] {
  const at = (of: (day: SampleDay) => number, share: number) =>
    year.map(of).sort((a, b) => a - b)[Math.floor((year.length - 1) * share)]!;
  const count = (of: (day: SampleDay) => boolean) => year.filter(of).length;
  const weekend = ({ day }: SampleDay) =>
    [0, 6].includes(new Date(day + "T12:00:00").getDay());
  const early = at(({ wake }) => wake, 0.08);
  const far = Math.floor(at(({ steps }) => steps, 0.94) / 500) * 500;
  const late = at(({ bedtime }) => bedtime, 0.9);
  const lazy = Math.ceil(at(({ steps }) => steps, 0.06) / 500) * 500;
  const best = year.filter(({ mood }) => mood === 5);
  const sleepIn =
    mean(year.filter(weekend).map(({ wake }) => wake)) -
    mean(year.filter((day) => !weekend(day)).map(({ wake }) => wake));
  return [
    {
      word: "early",
      sound: "ur·lee",
      kind: "adjective",
      color: "yellow",
      means: `Before ${clock(early)}.`,
      note: `It happened ${count(({ wake }) => wake < early)} times this year. Other people call that sleeping in.`,
    },
    {
      word: "enough",
      sound: "ih·nuhf",
      kind: "noun",
      color: "purple",
      means: `${time(mean(best.map(({ asleep }) => asleep)))} of sleep.`,
      note: `What you slept, on average, before your ${best.length} best days.`,
    },
    {
      word: "far",
      sound: "fahr",
      kind: "adjective",
      color: "teal",
      means: `More than ${whole(" steps")(far)}.`,
      note: `You went that far on ${count(({ steps }) => steps > far)} days.`,
    },
    {
      word: "late",
      sound: "layt",
      kind: "adjective",
      color: "blue",
      means: `After ${clock(late + 1440)}.`,
      note: `Said of ${count(({ bedtime }) => bedtime > late)} nights, and of the mornings after them.`,
    },
    {
      word: "lazy",
      sound: "lay·zee",
      kind: "adjective",
      color: "green",
      means: `Under ${whole(" steps")(lazy)}.`,
      note: `Only ${count(({ steps }) => steps < lazy)} days of the year. See also: resting.`,
    },
    {
      word: "weekend",
      sound: "week·end",
      kind: "noun",
      color: "pink",
      means: `Two days that start ${time(sleepIn)} later.`,
      note: "Never long enough in any recorded case.",
    },
  ];
}

/** A dictionary with a single person's meanings. */
export function DictionaryHero({ today, children }: HeroProps) {
  const [words] = useState(() => wordsOf(sampleYear(today)));
  const [at, setAt] = useState(1);
  const { word, sound, kind, color, means, note } = words[at]!;
  return (
    <div className="hero-side">
      <div className="landing-claim">
        <h1>Look yourself up</h1>
        <p>
          Early, late, enough: everyone means something else by them. Planar
          knows what you mean.
        </p>
        {children}
      </div>
      <div className="hero-stage dictionary" data-solid="" data-color={color}>
        <article key={word} aria-live="polite">
          <h2>{word}</h2>
          <p>
            {sound} <i>{kind}</i>
          </p>
          <strong>{means}</strong>
          <p>{note}</p>
        </article>
        <div role="group" aria-label="Word">
          {words.map(({ word }, i) => (
            <button
              key={word}
              type="button"
              aria-pressed={i === at}
              onClick={() => setAt(i)}
            >
              {word}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
