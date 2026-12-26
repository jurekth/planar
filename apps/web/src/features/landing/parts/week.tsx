import { useState } from "react";
import {
  chaptersOf,
  dayParts,
  weekPicture,
} from "@newfront/data/review-chapters";
import { longDay } from "@newfront/data/review-days";
import { lastWeek, reviewWeek } from "@newfront/data/review-week";
import { Stage } from "../../review/stage";
import { Summary } from "../../wellness/insight-card";
import { Disc, Letter, Word } from "../letter";
import { sampleSources } from "../sample";
import { Part } from "./part";
import "../../review/review.css";

/** The weekly review: the days as shapes that turn into those of each chapter. */
export function WeekPart({ today }: { today: string }) {
  const [{ week, chapters, whole }] = useState(() => {
    const week = reviewWeek(sampleSources(today), lastWeek(today));
    return { week, chapters: chaptersOf(week), whole: weekPicture(week) };
  });
  const [id, setId] = useState("week");
  const [pointed, setPointed] = useState<number | null>(null);
  const chapter = chapters.find((one) => one.id === id);
  // Each figure turns the shapes into its own part of the week, and back.
  const all = chapters.map((one) => ({
    ...one,
    figure: (
      <button
        type="button"
        aria-pressed={one === chapter}
        onClick={() => setId(one === chapter ? "week" : one.id)}
      >
        {one.figure}
      </button>
    ),
  }));
  // Every sentence keeps its place, so that nothing moves between them.
  const told = [
    { key: "week", parts: all, opening: undefined },
    ...week.days.map((day, i) => ({
      key: day,
      parts: dayParts(week, i),
      opening: `On ${longDay(day)}, you`,
    })),
  ];
  const shown = !chapter && pointed !== null ? week.days[pointed]! : "week";
  const eye = (
    <Letter form="o" color="orange">
      <Disc />
      {/* They follow the day that is pointed at. */}
      <circle
        className="letter-pupil"
        cx={50}
        cy={50}
        r={19}
        style={
          pointed === null
            ? undefined
            : { translate: `${(pointed - 3) * 7}px 16px` }
        }
      />
    </Letter>
  );
  return (
    <Part
      id="week"
      label="Look back on your week"
      title={
        <>
          <Word>
            L{eye}
            {eye}k
          </Word>{" "}
          back on your week
        </>
      }
      text="Every finished week is ready to look through. Select a day or a colored word to see more of it."
      className="part-week"
    >
      <div className="review-told" aria-live="polite">
        {told.map(({ key, parts, opening }) => (
          <div key={key} data-told={key === shown}>
            <Summary opening={opening} parts={parts} />
          </div>
        ))}
      </div>
      <Stage
        days={week.days}
        picture={chapter?.picture ?? whole}
        pointed={chapter ? null : pointed}
        onPoint={setPointed}
      />
    </Part>
  );
}
