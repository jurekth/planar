import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { enoughToCompare, historyDays } from "@newfront/domain";
import { areas, dailyMeasures, type DailyMeasure } from "./daily-measures";
import { dayDate, daysThrough, shortDate, todayKey } from "./days";
import { useGoals } from "./goals";
import type { GoalSources } from "./goal-measures";
import { useHealth } from "./health";
import {
  changePlot,
  linkPlot,
  weekPlot,
  type InsightPlot,
} from "./insight-charts";
import {
  findLinks,
  findRecentChanges,
  findWeekendChanges,
  sharedDays,
} from "./insight-findings";
import { averages, rounded, type Told } from "./insight-text";
import { orpc } from "./orpc";
import { together } from "./queries";
import { useRecords } from "./records";
import { mean } from "./statistics";
import { useProductWorkspace } from "./workspace";

export const insightPeriods = [30, 90];

/** Everything insights are found in, once all of it is loaded. */
export function useInsightSources() {
  const { workspaceId } = useProductWorkspace();
  const health = useHealth();
  const records = useRecords();
  const goals = useGoals();
  // Goals can reach back further than the period.
  const activity = useQuery(
    orpc.tracker.list.queryOptions({
      input: { workspaceId, through: todayKey(), days: historyDays },
    }),
  );
  const data = useMemo(
    () =>
      health.data && activity.data && records.data && goals.data
        ? {
            goals: goals.data,
            sources: {
              readings: health.data.readings,
              records: records.data,
              activities: activity.data.items.filter((item) => !item.archived),
              rows: activity.data.rows,
            } satisfies GoalSources,
          }
        : undefined,
    [health.data, activity.data, records.data, goals.data],
  );
  return { ...together(health, activity, records, goals), data };
}

/** One finding, as a sentence and a picture of the days behind it. */
type Insight = {
  id: string;
  measure: DailyMeasure;
  told: Told;
  plot: InsightPlot | null;
};
/** A comparison of the average on some days with the one on the others. */
function compared(
  label: string,
  now: number,
  other: number,
  measure: DailyMeasure,
): Told {
  const [value, otherValue] = averages(measure, now, other);
  return {
    label,
    figure: value!,
    after: `vs ${otherValue}`,
  };
}

/** What the last `period` days clearly show. */
export function findInsights(
  sources: GoalSources,
  today: string,
  period: number,
) {
  const days = daysThrough(today, period);
  const recent = period === 30 ? 7 : 30;
  // Older days must not decide which of two sources covers this period better.
  const measures = dailyMeasures({
    ...sources,
    readings: sources.readings.filter(({ day }) => day >= days[0]!),
    rows: sources.rows.filter(({ day }) => day >= days[0]!),
    today,
  });
  const insights: Insight[] = [
    ...findLinks(measures, days).map((link) => {
      const { x, y, relation } = link;
      return {
        id: `link-${x.id}-${y.id}`,
        measure: y,
        told: compared(
          `${x.wording.ends[1]} → ${y.label}`,
          relation.split.high,
          relation.split.low,
          y,
        ),
        plot: linkPlot(link),
      };
    }),
    ...findWeekendChanges(measures, days).map(({ measure, result }) => ({
      id: "weekend-" + measure.id,
      measure,
      told: compared(
        `Weekends · ${measure.label}`,
        result.recent,
        result.before,
        measure,
      ),
      plot: weekPlot(measure, days),
    })),
    ...findRecentChanges(measures, days, recent).map((change) => {
      const { measure, result } = change;
      return {
        id: "lately-" + measure.id,
        measure,
        told: compared(
          `Lately · ${measure.label}`,
          result.recent,
          result.before,
          measure,
        ),
        plot: changePlot(change, days, recent),
      };
    }),
  ];
  return {
    since: days[0]!,
    insights,
    /** Where nothing was found, how many days could have shown it. */
    shared: insights.length ? null : sharedDays(measures, days),
    summary: summaryOf(measures, days),
    standouts: standoutsOf(measures, days),
    usual: usualOf(measures, days),
  };
}

/** What was recorded in the period, oldest first. */
const recorded = (measure: DailyMeasure, days: string[]) =>
  days.flatMap((day) => {
    const value = measure.days.get(day);
    return value === undefined ? [] : [{ day, value }];
  });

/** The period in parts of one sentence, from what was recorded often enough to have a usual. */
const summaryOf = (measures: DailyMeasure[], days: string[]) =>
  measures.flatMap((measure) => {
    const values = recorded(measure, days).map(({ value }) => value);
    return measure.usual && values.length >= enoughToCompare
      ? [
          {
            id: measure.id,
            series: measure.series,
            words: measure.usual,
            figure: rounded(measure, mean(values)),
          },
        ]
      : [];
  });

/** The one day that stands out for each measure that has a best, among all the others. */
const standoutsOf = (measures: DailyMeasure[], days: string[]) =>
  measures.flatMap((measure) => {
    const { id, series, best, format } = measure;
    const entries = recorded(measure, days);
    if (!best || entries.length < enoughToCompare) return [];
    const top = entries.reduce((a, b) =>
      (best.least ? b.value < a.value : b.value > a.value) ? b : a,
    );
    const most = Math.max(...entries.map((entry) => entry.value)) || 1;
    return [
      {
        id,
        series,
        name: best.name,
        date: shortDate.format(dayDate(top.day)),
        value: format(top.value) + (best.unit ? " " + best.unit : ""),
        /** Every recorded day, with its share of the highest value. */
        days: entries.map(({ day, value }) => ({
          day,
          share: value / most,
          best: day === top.day,
        })),
      },
    ];
  });

const shownAverages = 8;
/** The average of what is recorded most, within the range of its days. */
const usualOf = (measures: DailyMeasure[], days: string[]) =>
  measures
    .filter((measure) => !measure.answer)
    .map((measure) => ({
      measure,
      values: recorded(measure, days)
        .map(({ value }) => value)
        .toSorted((a, b) => a - b),
    }))
    .filter(({ values }) => values.length >= enoughToCompare)
    .toSorted((a, b) => b.values.length - a.values.length)
    .slice(0, shownAverages)
    .toSorted(
      (a, b) => areas.indexOf(b.measure.area) - areas.indexOf(a.measure.area),
    )
    .map(({ measure, values }) => {
      const [least, most] = [values[0]!, values.at(-1)!];
      const quarter = (share: number) =>
        values[Math.floor((values.length - 1) * share)]!;
      const at = (value: number) =>
        ((value - least) / (most - least || 1)) * 100;
      const [low, high] = [quarter(0.25), quarter(0.75)];
      const average = mean(values);
      return {
        id: measure.id,
        series: measure.series,
        icon: measure.icon,
        label: measure.label,
        average: rounded(measure, average),
        least: rounded(measure, least),
        most: rounded(measure, most),
        /** Half of the days lie in it. */
        range: `Usually ${rounded(measure, low)} to ${rounded(measure, high)}`,
        /** Percent of the way from the least to the most. */
        low: at(low),
        high: at(high),
        middle: at(average),
      };
    });
