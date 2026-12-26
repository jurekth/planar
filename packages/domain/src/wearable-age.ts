import {
  ageOn,
  biologicalAgeFrom,
  daysBetween,
  type EstimatedAge,
} from "./biological-age";
import { bedtime, isNight } from "./scores";
import type { HealthReading } from "./wellness";

/**
 * Age from a month of sleep, movement and heart rate. Each measure's risk of death
 * against a typical adult's comes from published cohort studies. Risk grows by about
 * a tenth with each year of life, which turns that ratio into years (Spiegelhalter
 * 2016, doi:10.1186/s12911-016-0342-z).
 *
 * WHOOP Age rests on the same idea, but its weights are not published and it also
 * uses VO2 max, heart rate zones and lean mass, which readings don't carry.
 */
const yearsOf = (risk: number) => Math.log(risk) / Math.log(1.1);

/** Days averaged, and how many of them each measure needs. */
export const wearableWindow = 30;
export const wearableDays = 21;
/** Days between estimates. */
const step = 7;

const mean = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;
const spread = (values: number[]) => {
  const middle = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - middle) ** 2)));
};

/** Steps and active time record much of the same movement, so each counts half. */
const shared = 0.5;
type Factor = {
  /** What a typical adult reaches, which adds no years. */
  typical: number;
  /** Beyond these values the studies show no clear further change. */
  from: number;
  to: number;
  /** Years for a value within those limits. */
  years: (value: number) => number;
};
const define = <Id extends string>(factors: Record<Id, Factor>) => factors;
const factors = define({
  /**
   * Minutes a night. Risk is lowest around 7 hours and rises for each hour either side
   * (Yin 2017, doi:10.1161/JAHA.117.005947). Guidelines recommend 7 to 9 hours, so
   * the eighth adds nothing here.
   */
  sleep: {
    typical: 420,
    from: 240,
    to: 600,
    years: (v) =>
      (Math.max(0, 420 - v) / 60) * yearsOf(1.06) +
      (Math.max(0, v - 480) / 60) * yearsOf(1.13),
  },
  /**
   * Standard deviation of bedtimes in minutes. The most regular fifth of sleepers kept
   * to about one hour on most days and the least regular to about three, at 0.70 times
   * the risk (Windred 2024, doi:10.1093/sleep/zsad253). Those windows are read here as
   * one standard deviation either side.
   */
  bedtime: {
    typical: 60,
    from: 30,
    to: 90,
    years: (v) => ((v - 60) / 60) * yearsOf(1 / 0.7),
  },
  /** A day. 7,000 against 2,000 (Ding 2025, doi:10.1016/S2468-2667(25)00164-1). */
  steps: {
    typical: 5000,
    from: 2000,
    to: 7000,
    years: (v) => shared * ((v - 5000) / 5000) * yearsOf(0.53),
  },
  /** Minutes a week. 150 against none (Garcia 2023, doi:10.1136/bjsports-2022-105669). */
  active: {
    typical: 75,
    from: 0,
    to: 150,
    years: (v) => shared * ((v - 75) / 150) * yearsOf(0.69),
  },
  /** Beats a minute. For every 10 (Zhang 2016, doi:10.1503/cmaj.150535). */
  restingHeartRate: {
    typical: 65,
    from: 45,
    to: 90,
    years: (v) => ((v - 65) / 10) * yearsOf(1.09),
  },
  /**
   * Minutes a week. The benefit of 10–17% is reached from 30 minutes, whatever other
   * exercise is done (Momma 2022, doi:10.1136/bjsports-2021-105061). Most adults do
   * none, so leaving workouts unlogged adds no years.
   */
  strength: {
    typical: 0,
    from: 0,
    to: 30,
    years: (v) => (v / 30) * yearsOf(0.865),
  },
});
export type WearableFactor = keyof typeof factors;
const factorIds = Object.keys(factors) as WearableFactor[];

export type WearableEstimate = EstimatedAge & {
  method: "wearable";
  factors: {
    id: WearableFactor;
    value: number;
    typical: number;
    /** Years added or removed against a typical adult. */
    effect: number;
  }[];
};
/** What readings must hold. Strength comes from logged workouts and is optional. */
export type WearableNeed = "sleep" | "steps" | "active" | "restingHeartRate";

/**
 * One estimate a week, oldest first, counted back from the latest reading. `readings`
 * should hold finished days only. `missing` gives the days the latest one still lacks.
 */
export function estimateWearableAges(
  readings: HealthReading[],
  strength: { day: string; minutes: number }[],
  birthDate: string,
) {
  const days = readings.map((r) => r.day).toSorted();
  const last = days.at(-1);
  const windowTo = (day: string) => {
    const within = <T extends { day: string }>(rows: T[]) =>
      rows.filter((row) => {
        const ago = daysBetween(row.day, day);
        return ago >= 0 && ago < wearableWindow;
      });
    const recent = within(readings);
    return {
      nights: recent.filter(isNight),
      recorded: {
        steps: recent.flatMap((r) => r.steps ?? []),
        active: recent.flatMap((r) => r.activeMinutes ?? []),
        restingHeartRate: recent.flatMap((r) => r.restingHeartRate ?? []),
      },
      strength: within(strength).reduce((sum, w) => sum + w.minutes, 0),
    };
  };
  const lacking = (window?: ReturnType<typeof windowTo>) => {
    const lacks = (id: WearableNeed, count = 0) =>
      count < wearableDays ? [{ id, days: wearableDays - count }] : [];
    return [
      ...lacks("sleep", window?.nights.length),
      ...lacks("steps", window?.recorded.steps.length),
      ...lacks("active", window?.recorded.active.length),
      ...lacks("restingHeartRate", window?.recorded.restingHeartRate.length),
    ];
  };
  const estimates: WearableEstimate[] = [];
  const length = last ? daysBetween(days[0]!, last) : -1;
  for (let ago = 0; ago <= length; ago += step) {
    const day = new Date(Date.parse(last!) - ago * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const age = ageOn(birthDate, day);
    const window = windowTo(day);
    if (age < biologicalAgeFrom || lacking(window).length) continue;
    const { nights, recorded } = window;
    const values: Record<WearableFactor, number> = {
      sleep: mean(nights.map((n) => n.sleepMinutes)),
      bedtime: spread(nights.map(bedtime)),
      steps: mean(recorded.steps),
      active: mean(recorded.active) * 7,
      restingHeartRate: mean(recorded.restingHeartRate),
      strength: (window.strength / wearableWindow) * 7,
    };
    const found = factorIds.map((id) => {
      const { typical, from, to, years } = factors[id];
      const value = values[id];
      return {
        id,
        value,
        typical,
        effect: years(Math.min(to, Math.max(from, value))),
      };
    });
    estimates.push({
      method: "wearable",
      day,
      age,
      biologicalAge: age + found.reduce((sum, f) => sum + f.effect, 0),
      factors: found,
    });
  }
  return {
    estimates: estimates.reverse(),
    missing: lacking(last ? windowTo(last) : undefined),
  };
}
