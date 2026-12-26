import { dayDate, offsetDay } from "./days";
import { relate, shift, type Relation, type Shift } from "@newfront/domain";
import { areas, type DailyMeasure } from "./daily-measures";
import { nextMorning, type DayPair } from "./insight-text";

export type Link = {
  x: DailyMeasure;
  y: DailyMeasure;
  pairs: DayPair[];
  relation: Relation<DayPair>;
};
export type Change = {
  measure: DailyMeasure;
  /** The weekend or the latest days against the others. */
  result: Shift;
};

function pairUp(x: DailyMeasure, y: DailyMeasure, days: string[]): DayPair[] {
  const later = nextMorning(x, y) ? 1 : 0;
  return days.flatMap((day) => {
    const from = x.days.get(day);
    const to = y.days.get(later ? offsetDay(day, later) : day);
    return from === undefined || to === undefined
      ? []
      : [{ day, x: from, y: to }];
  });
}
/** Measures of one area move together by nature, so only links across areas are news. */
const comparable = (x: DailyMeasure, y: DailyMeasure) => x.area !== y.area;
/** The most days any two measures share that could be linked. */
export const sharedDays = (measures: DailyMeasure[], days: string[]) =>
  measures.reduce(
    (most, x) =>
      measures.reduce(
        (count, y) =>
          comparable(x, y) ? Math.max(count, pairUp(x, y, days).length) : count,
        most,
      ),
    0,
  );
/** Links that start with something a person can act on lead. */
const actionable = ({ x }: Link) => x.area !== "Body" && x.area !== "Mood";

export function findLinks(measures: DailyMeasure[], days: string[]): Link[] {
  const strongest = new Map<string, Link>();
  const rank = (m: DailyMeasure) => areas.indexOf(m.area);
  const strength = (link: Link) => Math.abs(link.relation.strength);
  for (const x of measures)
    for (const y of measures) {
      if (!comparable(x, y)) continue;
      // Measured at the same time, either could come first; one order is enough.
      if (x.settled === y.settled && rank(x) > rank(y)) continue;
      const pairs = pairUp(x, y, days);
      const relation = relate(pairs);
      if (!relation?.clear) continue;
      const link: Link = { x, y, pairs, relation };
      // Steps and active time would tell the same story about recovery.
      const story = x.area + y.id;
      const known = strongest.get(story);
      if (!known || strength(link) > strength(known))
        strongest.set(story, link);
    }
  return [...strongest.values()]
    .toSorted(
      (a, b) =>
        Number(actionable(b)) - Number(actionable(a)) ||
        strength(b) - strength(a),
    )
    .slice(0, 6);
}

/** The clearest differences, ranked by their evidence rather than incompatible units. */
function findChanges(
  measures: DailyMeasure[],
  days: string[],
  later: (day: string) => boolean,
): Change[] {
  return measures
    .flatMap((measure) => {
      const side = (wanted: boolean) =>
        days
          .filter((day) => later(day) === wanted)
          .flatMap((day) => measure.days.get(day) ?? []);
      const result = shift(side(true), side(false));
      return result ? [{ measure, result }] : [];
    })
    .toSorted((a, b) => Math.abs(b.result.size) - Math.abs(a.result.size))
    .slice(0, 4);
}
/** Days of the week from Monday, so the weekend stays together. */
export const weekday = (day: string) => (dayDate(day).getDay() + 6) % 7;
export const findWeekendChanges = (measures: DailyMeasure[], days: string[]) =>
  findChanges(measures, days, (day) => weekday(day) >= 5);
export const findRecentChanges = (
  measures: DailyMeasure[],
  days: string[],
  recent: number,
) => {
  const from = days.at(-recent)!;
  return findChanges(measures, days, (day) => day >= from);
};
