import { dayDate, formatDay, shortDate } from "./days";
import { smoothPath } from "./smooth-path";
import { mean } from "./statistics";
import type { Format, Series } from "./vitals";

export type TrendPoint = {
  day: string;
  value: number;
  /** What the value adds up from, in the order of the trend's `parts`. */
  parts?: number[];
};
/** What a trend shows, which both apps draw in the same way. */
export type Trend = {
  points: TrendPoint[];
  series: Series;
  format: Format;
  /** The time covered, in words. */
  span: string;
  /** Shaded as the expected values, in place of the average. A missing side is open. */
  range?: { low: number | null; high: number | null; text: string };
  /** An amount measured from zero, drawn as one bar a day. */
  bars?: boolean;
  /** Stacks each bar from its points' parts, from the bottom up. */
  parts?: { series: Series; label: string; format: Format }[];
  /** Each point stands for the week that starts on its day. */
  weekly?: boolean;
};

/** Places a trend in a square of 100 by 100, whose y runs downwards. */
export function plotTrend({
  points,
  series,
  format,
  span,
  range,
  bars,
  parts: keys = [],
  weekly,
}: Trend) {
  const values = points.map((p) => p.value);
  const shown = [...values, range?.low ?? [], range?.high ?? []].flat();
  const low = bars ? 0 : Math.min(...shown);
  const high = Math.max(...shown);
  const at = (day: string) => dayDate(day).getTime();
  const start = points.length ? at(points[0]!.day) : 0;
  const length = points.length ? at(points.at(-1)!.day) - start : 0;
  // A bar is centered in its share of the width; a line runs edge to edge.
  const slot = bars
    ? 100 / (Math.round(length / (weekly ? 7 : 1) / 86_400_000) + 1)
    : 0;
  const x = (day: string) =>
    slot / 2 + ((at(day) - start) / (length || 1)) * (100 - slot);
  // Room above and below keeps an expected range visible past its limits.
  const top = range ? 14 : 4;
  const floor = bars ? 100 : 100 - top;
  const y = (value: number) =>
    floor - ((value - low) / (high - low || 1)) * (floor - top);
  const years = new Set(points.map((p) => p.day.slice(0, 4))).size > 1;
  const date = (day: string) =>
    years ? formatDay(day) : shortDate.format(dayDate(day));
  const named = (day: string) => (weekly ? "Week of " : "") + formatDay(day);
  const read = (parts: number[]) =>
    keys.map(({ format, ...key }, i) => ({ ...key, text: format(parts[i]!) }));
  const bandTop = range?.high == null ? 0 : y(range.high);
  return {
    x,
    y,
    /** The width of a bar's share. */
    slot,
    line: smoothPath(points.map((p) => ({ x: x(p.day), y: y(p.value) }))),
    marks: [top, (top + floor) / 2, floor],
    /** The expected values, unless both sides are open. */
    band:
      range && (range.low !== null || range.high !== null)
        ? {
            y: bandTop,
            height: (range.low === null ? 100 : y(range.low)) - bandTop,
          }
        : null,
    average: range || !points.length ? null : y(mean(values)),
    scale: high > low ? [high, (high + low) / 2, low] : [high],
    dates: points.length
      ? [date(points[0]!.day), date(points.at(-1)!.day)]
      : [],
    named,
    /** What each part comes to, for a chosen point or on average. */
    key: (chosen: TrendPoint | undefined) =>
      read(
        chosen?.parts ??
          keys.map((_, i) => mean(points.map((p) => p.parts?.[i] ?? 0))),
      ),
    /** A point's figures in words. */
    reading: (point: TrendPoint) =>
      [
        format(point.value),
        ...(point.parts ? read(point.parts) : []).map(
          ({ label, text }) => `${label} ${text}`,
        ),
      ].join(", "),
    /** The figure beside the title, for a chosen point or for all of them. */
    summary(chosen: TrendPoint | undefined) {
      const point = chosen ?? (range && points.at(-1));
      return point
        ? {
            value: format(point.value),
            note: [named(point.day), range?.text].filter(Boolean).join(" · "),
          }
        : { value: format(mean(values)), note: `Avg · ${span}` };
    },
    status: (value: number): Series =>
      !range || (range.low === null && range.high === null)
        ? series
        : value < (range.low ?? -Infinity) || value > (range.high ?? Infinity)
          ? "outsideRange"
          : "inRange",
    /** The point nearest to a place across, from 0 to 100. */
    nearest(across: number) {
      const gaps = points.map((p) => Math.abs(x(p.day) - across));
      return points[gaps.indexOf(Math.min(...gaps))]!.day;
    },
  };
}
