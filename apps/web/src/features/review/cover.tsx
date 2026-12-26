import { useState, type ReactNode } from "react";
import {
  dayParts,
  weekPicture,
  type Chapter,
} from "@newfront/data/review-chapters";
import { longDay } from "@newfront/data/review-days";
import type { WeekReview } from "@newfront/data/review-week";
import { Summary } from "../wellness/insight-card";
import { Stage } from "./stage";

/** The week in one sentence and one picture. Pointing at a day tells that day instead. */
export function Cover({
  week,
  chapters,
  children,
}: {
  week: WeekReview;
  chapters: Chapter[];
  /** The way into the review. */
  children: ReactNode;
}) {
  const [pointed, point] = useState<number | null>(null);
  return (
    <div className="review-cover">
      {/* Every sentence keeps its place, so that nothing moves between them. */}
      <div className="review-told">
        <div data-told={pointed === null}>
          <Summary parts={chapters} />
        </div>
        {week.days.map((day, i) => {
          const parts = dayParts(week, i);
          return (
            <div key={day} data-told={pointed === i}>
              {parts.length ? (
                <Summary opening={`On ${longDay(day)}, you`} parts={parts} />
              ) : (
                <p className="insight-summary">
                  Nothing was recorded on {longDay(day)}.
                </p>
              )}
            </div>
          );
        })}
      </div>
      {children}
      <Stage
        days={week.days}
        picture={weekPicture(week)}
        pointed={pointed}
        onPoint={point}
      />
    </div>
  );
}
