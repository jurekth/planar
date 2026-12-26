import type { ScoredReading } from "@newfront/domain";
import { dayDate, daysThrough, todayKey } from "./days";
import type { Measure } from "./health-measures";
import { rounded } from "./insight-text";
import { deviation, mean, recordedOf } from "./statistics";
import type { Series } from "./vitals";

/** Known in the morning. Anything else is still counting until the day ends. */
const settled: Partial<Record<Series, boolean>> = {
  recovery: true,
  sleepMinutes: true,
  deepMinutes: true,
  restingHeartRate: true,
  hrv: true,
  stress: false,
  steps: false,
  activeMinutes: false,
};

/** The days that set what is usual, however short the period shown. */
const usualDays = 90;
const enoughForUsual = 14;
/** Standard deviations from the average at which a day stands out. */
const unusual = 1.5;
/** Standard deviations from the middle of the track to either end. */
const reach = 4;
const shownDays = 5;

export type UnusualDay = {
  day: string;
  measure: Measure;
  value: number;
  usual: number;
  /** Distance from usual in standard deviations, negative below it. */
  distance: number;
};

/** The days furthest from usual, latest first, each with what was most unusual. */
export function unusualDays(
  readings: ScoredReading[],
  measures: Measure[],
  through: string,
  period: number,
): UnusualDay[] {
  const near = new Set(daysThrough(through, usualDays));
  const shown = new Set(daysThrough(through, period));
  const today = todayKey();
  const found = measures.flatMap((measure) => {
    const isSettled = settled[measure.key];
    if (isSettled === undefined) return [];
    const finished = readings.filter(
      ({ day }) => near.has(day) && (isSettled || day !== today),
    );
    const values = recordedOf(finished, measure.of);
    if (values.length < enoughForUsual) return [];
    const usual = mean(values);
    const spread = deviation(values);
    return finished.flatMap((reading): UnusualDay[] => {
      const value = measure.of(reading);
      if (value === null || !spread || !shown.has(reading.day)) return [];
      const distance = (value - usual) / spread;
      return Math.abs(distance) < unusual
        ? []
        : [
            {
              day: reading.day,
              measure,
              value,
              usual,
              distance,
            },
          ];
    });
  });
  const furthest = found.toSorted(
    (a, b) => Math.abs(b.distance) - Math.abs(a.distance),
  );
  return [...Map.groupBy(furthest, ({ day }) => day).values()]
    .map(([first]) => first!)
    .slice(0, shownDays)
    .sort((a, b) => b.day.localeCompare(a.day));
}

const rowDay = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});
/** Concise fields for a day that stood out. */
export const unusualText = ({ day, measure, value, usual }: UnusualDay) => ({
  date: rowDay.format(dayDate(day)),
  label: measure.label,
  value: measure.format(value),
  delta: `${value > usual ? "+" : "−"}${rounded(measure, Math.abs(value - usual))}`,
});
/** Where a day lies on the track, in percent, with the usual in the middle. */
export const trackPosition = ({ distance }: UnusualDay) =>
  50 + (Math.max(-reach, Math.min(reach, distance)) / reach) * 50;
