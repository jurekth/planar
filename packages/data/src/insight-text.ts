import { countsMinutes, type Series } from "./vitals";
import type { Pair } from "@newfront/domain";
import type { DailyMeasure } from "./daily-measures";

/** Two measures on one day, or on a day and the morning after it. */
export type DayPair = Pair & { day: string };

/** A finding: what it is about, over its figure and what that compares with. */
export type Told = { label: string; figure: string; after?: string };
/** One part of a sentence that sums up several measures: "slept 7h a night". */
export type SummaryPart = {
  id: string;
  series: Series;
  words: readonly [before: string, after: string];
  figure: string;
};

const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

/** How a measure reads in a sentence. Thresholds stay out of it: they are
 * where the days happen to divide, not numbers a person could aim for. */
export type Wording = {
  /** The days with more of it: "When you sleep longer". */
  when: string;
  /** The way it moved: "you sleep longer". */
  result: (more: boolean) => string;
  /** The days with the least and the most of it, as the ends of a chart. */
  ends: [string, string];
};
/** Something a person does, in its comparative forms. */
export const doing = (more: string, less: string): Wording => ({
  when: `When you ${more}`,
  result: (high) => `you ${high ? more : less}`,
  ends: [capital(less), capital(more)],
});
/** Something a person has: "your stress is lower". */
export const level = (name: string): Wording => ({
  when: `When your ${name} is higher`,
  result: (more) => `your ${name} is ${more ? "higher" : "lower"}`,
  ends: [`Lower ${name}`, `Higher ${name}`],
});
/** An amount of something: "you get more deep sleep". */
export const quantity = (verb: string, of: string) =>
  doing(`${verb} more ${of}`, `${verb} less ${of}`);
/** A yes/no activity, under the name its owner gave it. */
export const answered = (name: string): Wording => ({
  when: `On days with ${name}`,
  result: (more) => `you do ${name} ${more ? "more" : "less"} often`,
  ends: ["Other days", `With ${name}`],
});

/** An average, to the nearest five minutes where it counts minutes. */
export const rounded = (
  { format }: Pick<DailyMeasure, "format">,
  value: number,
) => format(countsMinutes(format) ? Math.round(value / 5) * 5 : value);
/** Two averages, rounded unless that hides their difference. */
export function averages(measure: DailyMeasure, a: number, b: number) {
  const near = [rounded(measure, a), rounded(measure, b)];
  return near[0] === near[1] ? [measure.format(a), measure.format(b)] : near;
}
/** A finding in words, without claiming its cause. */
export const sentence = (
  opening: string,
  measure: DailyMeasure,
  more: boolean,
  timing?: string,
) => `${opening}, ${measure.wording.result(more)}${timing ? " " + timing : ""}`;

/** What happens during a day can only show in the next morning's measures. */
export const nextMorning = (x: DailyMeasure, y: DailyMeasure) =>
  x.settled === "day" && y.settled === "morning";
/** When the second measure follows the first, if it does. */
export function timing(x: DailyMeasure, y: DailyMeasure) {
  if (nextMorning(x, y))
    return y.area === "Sleep" ? "that night" : "the next morning";
  return x.settled === y.settled ? "" : "that day";
}
