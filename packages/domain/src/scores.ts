import {
  type Nutrient,
  type NutrientAmounts,
  type NutrientId,
  nutrients,
} from "./nutrients";
import { dailyTarget, type HealthReading } from "./wellness";
import type { NutritionGoals } from "./nutrition-goals";

export type ScorePart = {
  id:
    | "duration"
    | "bedtime"
    | "interruptions"
    | "steps"
    | "active"
    | "macros"
    | "vitamins"
    | "minerals";
  points: number;
  of: number;
  /** What earned the points: minutes, a number of steps, or the average percentage of nutrient targets. */
  value: number;
  /** The value that earns every point. */
  full: number;
};
/** Points out of 100, with where they came from. */
export type Score = { total: number; parts: ScorePart[] };
/** A score is null on days that lack one of its parts. */
export type ScoredReading = HealthReading & {
  sleep: Score | null;
  activity: Score | null;
};
/** Time awake and stages depend on what recorded the night. */
type Slept = { sleepMinutes: number; bedtimeMinutes: number };
export type Night = ScoredReading & Slept;
export const isNight = <R extends HealthReading>(r: R): r is R & Slept =>
  r.sleepMinutes !== null && r.bedtimeMinutes !== null;

const minutesPerDay = 1440;
/** Nights that set the usual bedtime, including the scored one. */
const usualNights = 14;

/** Minutes counted from the noon before, so bedtimes around midnight stay in order. */
export const bedtime = (r: Pick<Slept, "bedtimeMinutes">) =>
  r.bedtimeMinutes < minutesPerDay / 2
    ? r.bedtimeMinutes + minutesPerDay
    : r.bedtimeMinutes;

/** Points rise evenly from `none` to `full`, which may lie on either side. */
function part(
  id: ScorePart["id"],
  value: number,
  { of, none, full }: { of: number; none: number; full: number },
): ScorePart {
  const reached = (Math.abs(value) - none) / (full - none);
  return {
    id,
    value,
    full,
    of,
    points: Math.round(of * Math.min(1, Math.max(0, reached))),
  };
}
const score = (...parts: ScorePart[]): Score => ({
  total: parts.reduce((sum, p) => sum + p.points, 0),
  parts,
});

/** `bedtimes` are those of every night so far, ending with this one. */
function sleepScore(r: HealthReading, bedtimes: number[]) {
  if (!isNight(r) || r.awakeMinutes === null) return null;
  const recent = bedtimes.slice(-usualNights);
  const usual = recent.reduce((sum, time) => sum + time, 0) / recent.length;
  return score(
    part("duration", r.sleepMinutes, { of: 50, none: 240, full: 450 }),
    part("bedtime", Math.round(bedtime(r) - usual), {
      of: 30,
      none: 120,
      full: 15,
    }),
    part("interruptions", r.awakeMinutes, { of: 20, none: 75, full: 15 }),
  );
}
function activityScore(r: HealthReading) {
  if (r.steps === null || r.activeMinutes === null) return null;
  return score(
    part("steps", r.steps, { of: 50, none: 0, full: 8000 }),
    part("active", r.activeMinutes, { of: 50, none: 0, full: 30 }),
  );
}

/** Scores every reading, oldest first. */
export function scoreReadings(readings: HealthReading[]): ScoredReading[] {
  const ordered = readings.toSorted((a, b) => a.day.localeCompare(b.day));
  const bedtimes: number[] = [];
  return ordered.map((r) => {
    if (isNight(r)) bedtimes.push(bedtime(r));
    return { ...r, sleep: sleepScore(r, bedtimes), activity: activityScore(r) };
  });
}
/** Daily values to stay under, which a score for eating enough leaves out. */
const limits: NutrientId[] = [
  "sodium",
  "saturated",
  "addedSugar",
  "cholesterol",
];
const nutritionParts: {
  id: ScorePart["id"];
  of: number;
  groups: Nutrient["group"][];
}[] = [
  { id: "macros", of: 50, groups: ["Macros", "Fats"] },
  { id: "vitamins", of: 25, groups: ["Vitamins"] },
  { id: "minerals", of: 25, groups: ["Minerals"] },
];
export type NutrientIntake = {
  id: NutrientId;
  /** The daily average as a part of its target. */
  reached: number;
};
/**
 * How much of every nutrient with a target several days of eating supplied, from
 * what each day added up to. Points rise with the average amount up to its
 * target, so one day makes up for another but one nutrient doesn't.
 * Nutrients that no food stated are unknown and don't count. Null while more
 * than half of a part is.
 */
export function nutritionScore(
  days: NutrientAmounts[],
  goals: NutritionGoals,
): (Score & { intakes: NutrientIntake[] }) | null {
  const scored = nutritionParts.map(({ id, of, groups }) => {
    const needed = nutrients.filter(
      (n) =>
        groups.includes(n.group) &&
        !limits.includes(n.id) &&
        dailyTarget(n.id, goals),
    );
    const intakes = needed.flatMap(({ id }): NutrientIntake[] => {
      const known = days.flatMap((day) => day[id] ?? []);
      if (!known.length) return [];
      const average = known.reduce((sum, v) => sum + v, 0) / days.length;
      return [{ id, reached: average / dailyTarget(id, goals)! }];
    });
    const earned = intakes.reduce((sum, n) => sum + Math.min(1, n.reached), 0);
    return {
      intakes,
      stated: intakes.length * 2 >= needed.length,
      part: {
        id,
        of,
        value: Math.floor((earned / intakes.length) * 100),
        full: 100,
        points: Math.round((of * earned) / intakes.length),
      },
    };
  });
  if (!days.length || scored.some(({ stated }) => !stated)) return null;
  return {
    ...score(...scored.map(({ part }) => part)),
    intakes: scored.flatMap(({ intakes }) => intakes),
  };
}
export function scoreLevel(total: number) {
  if (total > 95) return "Excellent";
  if (total > 80) return "High";
  if (total > 60) return "OK";
  return total > 40 ? "Low" : "Very low";
}
