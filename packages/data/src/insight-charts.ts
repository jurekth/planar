import { dayDate, shortDate } from "./days";
import { mean } from "./statistics";
import type { DailyMeasure } from "./daily-measures";
import { weekday, type Change, type Link } from "./insight-findings";
import { smoothPath } from "./smooth-path";

/** One readable place in a plot, in percent from its bottom left. */
export type Mark = {
  left: number;
  bottom: number;
  /** One of the days the finding is about. */
  strong?: boolean;
  /** What it stands for. */
  when: string;
  values: { label: string; value: string }[];
};
/** The picture of a finding, in percent of the width and height. */
export type InsightPlot = {
  label: string;
  marks: Mark[];
  /** Marks lie all over, so height counts too in finding the nearest one. */
  scattered?: boolean;
  /** Everything from here on is shaded. */
  band?: number;
  /** Level lines, measured from the left and the bottom. */
  levels: { from: number; to: number; bottom: number }[];
  /** A straight line, whose y runs downwards. */
  trend?: { x1: number; y1: number; x2: number; y2: number };
  /** A path through the marks in a square of 100 by 100. */
  curve?: string;
  /** Named below the plot: its two ends, or equal parts of it. */
  names: readonly string[];
  /** Each name stands under the middle of its part. */
  centered?: boolean;
};

const date = (day: string) => shortDate.format(dayDate(day));
/** Places values between the edges, with room for the dots at either end. */
function scale(values: number[]) {
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  return (value: number) => 5 + ((value - low) / span) * 90;
}
const readout = (when: string, values: [DailyMeasure, number][]) => ({
  when,
  values: values.map(([{ label, format }, value]) => ({
    label,
    value: format(value),
  })),
});
/** A mark in one sentence, for screen readers. */
export const markText = ({ when, values }: Mark) =>
  `${when}: ${values.map(({ label, value }) => `${label} ${value}`).join(", ")}`;

/**
 * The mark nearest to a place in a plot, both measured in pixels from the bottom
 * left. Where marks are scattered, it must be within `reach`.
 */
export function nearestMark(
  { marks, scattered }: InsightPlot,
  at: { left: number; bottom: number },
  size: { width: number; height: number },
  reach: number,
) {
  const distances = marks.map((mark) =>
    Math.hypot(
      (mark.left / 100) * size.width - at.left,
      scattered ? (mark.bottom / 100) * size.height - at.bottom : 0,
    ),
  );
  const nearest = Math.min(...distances);
  return nearest < (scattered ? reach : Infinity)
    ? distances.indexOf(nearest)
    : undefined;
}

/** One dot a day. A line shows how two amounts go together, and a level one the
 * average of each answer where the days divide into Yes and No. */
export function linkPlot({ x, y, pairs, relation }: Link): InsightPlot | null {
  // Yes and No sit side by side, whichever measure they belong to.
  const swapped = !!y.answer && !x.answer;
  const [flat, upright] = swapped ? [y, x] : [x, y];
  // Two answers make four heaps of dots. The sentence says it better.
  if (upright.answer) return null;
  const places = pairs.map((p) => ({
    ...p,
    flat: swapped ? p.y : p.x,
    upright: swapped ? p.x : p.y,
  }));
  const flats = places.map((p) => p.flat);
  const [first, last] = [Math.min(...flats), Math.max(...flats)];
  const up = scale(places.map((p) => p.upright));
  const across = flat.answer
    ? (value: number) => 25 + value * 50
    : scale(flats);
  // Days with the same answer spread out instead of lying on top of each other.
  const spread = (i: number) =>
    flat.answer ? (((i * 0.618) % 1) - 0.5) * 36 : 0;
  return {
    label: `${upright.label} by ${flat.label}, ${pairs.length} days`,
    scattered: true,
    marks: places.map((p, i) => ({
      left: across(p.flat) + spread(i),
      bottom: up(p.upright),
      ...readout(date(p.day), [
        [x, p.x],
        [y, p.y],
      ]),
    })),
    levels: flat.answer
      ? [0, 1].map((answer) => ({
          from: across(answer) - 20,
          to: across(answer) + 20,
          bottom: up(
            mean(places.filter((p) => p.flat === answer).map((p) => p.upright)),
          ),
        }))
      : [],
    trend: flat.answer
      ? undefined
      : {
          x1: across(first),
          y1: 100 - up(relation.line(first)),
          x2: across(last),
          y2: 100 - up(relation.line(last)),
        },
    names: flat.wording.ends,
    centered: flat.answer,
  };
}

const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
/** The usual week, with the weekend shaded. */
export function weekPlot(measure: DailyMeasure, days: string[]): InsightPlot {
  const recorded = Map.groupBy(
    days.filter((day) => measure.days.has(day)),
    weekday,
  );
  const points = weekdays.flatMap((name, i) => {
    const values = recorded.get(i)?.map((day) => measure.days.get(day)!);
    return values ? [{ name, i, value: mean(values) }] : [];
  });
  const across = (i: number) => ((i + 0.5) / weekdays.length) * 100;
  const up = scale(points.map((p) => p.value));
  return {
    label: `${measure.label} by day of the week`,
    marks: points.map(({ name, i, value }) => ({
      left: across(i),
      bottom: up(value),
      strong: i >= 5,
      ...readout(name + "s", [[measure, value]]),
    })),
    band: (5 / 7) * 100,
    levels: [],
    curve: smoothPath(
      points.map((p) => ({ x: across(p.i), y: 100 - up(p.value) })),
    ),
    names: weekdays.map((name) => name.slice(0, 3)),
    centered: true,
  };
}

/** One dot a day. The latest days are shaded, and a level line shows the average of
 * each stretch, so the change is the step between them. */
export function changePlot(
  { measure, result }: Change,
  days: string[],
  recent: number,
): InsightPlot {
  const recorded = days.flatMap((day, i) => {
    const value = measure.days.get(day);
    return value === undefined ? [] : [{ day, i, value }];
  });
  const up = scale(recorded.map((p) => p.value));
  const edge = (1 - recent / days.length) * 100;
  return {
    label: `${measure.label}, ${date(days[0]!)} to ${date(days.at(-1)!)}`,
    marks: recorded.map(({ day, i, value }) => ({
      left: ((i + 0.5) / days.length) * 100,
      bottom: up(value),
      strong: i >= days.length - recent,
      ...readout(date(day), [[measure, value]]),
    })),
    band: edge,
    levels: [
      { from: 0, to: edge, bottom: up(result.before) },
      { from: edge, to: 100, bottom: up(result.recent) },
    ],
    names: [date(days[0]!), `Last ${recent} days`],
  };
}
