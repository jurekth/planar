import { useState } from "react";
import { daysThrough } from "@newfront/data/days";
import { dailyMeasures } from "@newfront/data/daily-measures";
import { findLinks, findWeekendChanges } from "@newfront/data/insight-findings";
import { averages, sentence, timing } from "@newfront/data/insight-text";
import { Smile, Letter, Moon, Word } from "../letter";
import { sampleSources } from "../sample";
import { Part } from "./part";

/** What Insights finds in the sample days, by its own rules. */
function sampleFindings(today: string) {
  const days = daysThrough(today, 90);
  const sources = sampleSources(today);
  const measures = dailyMeasures({
    ...sources,
    readings: sources.readings.filter(({ day }) => day >= days[0]!),
    rows: sources.rows.filter(({ day }) => day >= days[0]!),
    today,
  });
  return [
    ...findLinks(measures, days)
      .slice(0, 2)
      .map(({ x, y, relation: { split } }) => ({
        measure: y,
        opening: x.wording.when,
        timing: timing(x, y),
        now: split.high,
        other: split.low,
      })),
    ...findWeekendChanges(measures, days)
      .slice(0, 1)
      .map(({ measure, result }) => ({
        measure,
        opening: "On weekends",
        timing: undefined,
        now: result.recent,
        other: result.before,
      })),
  ];
}

/** The first findings of each kind, each beside a picture of what it is about. */
export function InsightsPart({
  today,
  id = "insights",
}: {
  today: string;
  id?: string;
}) {
  const [findings] = useState(() => sampleFindings(today));
  return (
    <Part
      id={id}
      label="What goes together"
      title={
        <>
          What{" "}
          <Word>
            g
            <Letter form="o" color="purple">
              <Moon />
            </Letter>
            es
          </Word>{" "}
          <Word>
            t
            <Letter form="o" color="pink">
              <Smile />
            </Letter>
            gether
          </Word>
        </>
      }
      text="Planar compares your days and tells you in a sentence what it finds, and only when a pattern is clear."
      className="part-insights"
    >
      <ul>
        {findings.map(({ measure, opening, timing, now, other }) => {
          const [value, otherValue] = averages(measure, now, other);
          const Icon = measure.icon;
          return (
            <li key={opening + measure.id} data-series={measure.series}>
              <Icon />
              <p>
                {sentence(opening, measure, now > other, timing)}, about{" "}
                <strong>{value}</strong> instead of {otherValue}.
              </p>
            </li>
          );
        })}
      </ul>
    </Part>
  );
}
