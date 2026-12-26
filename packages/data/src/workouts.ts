import { mean } from "./statistics";
import { amount, time, whole, type Format } from "./vitals";
import {
  moveDay,
  weekStart,
  type DayRecord,
  type Exercise,
  type ExerciseSet,
  type Sport,
  type WorkoutContent,
} from "@newfront/domain";
import { paceOf } from "./sports";

export type Workout = DayRecord<WorkoutContent>;

export const effortNames = ["Easy", "Steady", "Hard", "Very hard", "All out"];
export const kilometers: Format = (value) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " km";
export const kilograms: Format = (value) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " kg";
export const count = (n: number, word: string) =>
  `${n} ${word}${n === 1 ? "" : "s"}`;

const sum = <T>(items: T[], of: (item: T) => number) =>
  items.reduce((total, item) => total + of(item), 0);
export const totalMinutes = (workouts: Workout[]) =>
  sum(workouts, ({ content }) => content.minutes);
const totalDistance = (workouts: Workout[]) =>
  sum(workouts, ({ content }) => content.distance ?? 0);
const liftedIn = (exercises: Exercise[]) =>
  sum(exercises, ({ sets }) =>
    sum(sets, ({ weight, reps }) => (weight ?? 0) * reps),
  );
const lifted = (workouts: Workout[]) =>
  sum(workouts, ({ content }) => liftedIn(content.exercises));

/** The heavier set, or the longer one at the same weight. */
const heavier = (a: ExerciseSet, b: ExerciseSet) =>
  (a.weight ?? 0) - (b.weight ?? 0) || a.reps - b.reps;
export const topSet = ({ sets }: Exercise) =>
  sets.reduce((best, set) => (heavier(set, best) > 0 ? set : best));
export const setText = ({ weight, reps }: ExerciseSet) =>
  weight === null ? count(reps, "rep") : `${kilograms(weight)} × ${reps}`;

/** Names differ in case between people and days, but mean one exercise. */
export const exerciseKey = (name: string) => name.trim().toLowerCase();
export type ExerciseHistory = {
  key: string;
  name: string;
  /** The top set of each day that had it, oldest first. */
  days: { day: string; top: ExerciseSet; sets: ExerciseSet[] }[];
};
/** Every exercise done, the latest first. */
export function exerciseHistories(workouts: Workout[]): ExerciseHistory[] {
  const histories = new Map<string, ExerciseHistory>();
  for (const { day, content } of workouts.toSorted((a, b) =>
    a.day < b.day ? -1 : a.day > b.day ? 1 : 0,
  ))
    for (const exercise of content.exercises) {
      const key = exerciseKey(exercise.name);
      const history = histories.get(key) ?? { key, name: "", days: [] };
      const last = history.days.at(-1);
      const sets =
        last?.day === day ? [...last.sets, ...exercise.sets] : exercise.sets;
      const entry = { day, sets, top: topSet({ name: "", sets }) };
      if (last?.day === day) history.days.pop();
      history.days.push(entry);
      history.name = exercise.name;
      histories.set(key, history);
    }
  return [...histories.values()].toSorted((a, b) =>
    b.days.at(-1)!.day.localeCompare(a.days.at(-1)!.day),
  );
}

/** A first few sessions beat each other all the time, so records start after them. */
const settled = 3;
/** What a workout did better than every one before it. */
export function newBest(workout: Workout, all: Workout[]): string | null {
  const { day, content } = workout;
  const earlier = all.filter(
    (other) => other.day < day && other.content.sport === content.sport,
  );
  if (content.distance !== null) {
    const before = earlier.flatMap((other) => other.content.distance ?? []);
    if (before.length >= settled && content.distance > Math.max(...before))
      return "Longest yet";
  }
  const histories = new Map(exerciseHistories(earlier).map((h) => [h.key, h]));
  const beaten = content.exercises.filter((exercise) => {
    const days = histories.get(exerciseKey(exercise.name))?.days ?? [];
    const top = topSet(exercise);
    return (
      days.length >= settled &&
      top.weight !== null &&
      days.every((d) => top.weight! > (d.top.weight ?? 0))
    );
  });
  return !beaten.length
    ? null
    : beaten.length === 1
      ? `${beaten[0]!.name} best`
      : `${beaten.length} new bests`;
}

export type Week = { start: string; workouts: Workout[] };
/** Weeks through the one starting on `last`, oldest first, from the first with a workout. */
export function weeksThrough(
  last: string,
  length: number,
  workouts: Workout[],
): Week[] {
  const byWeek = Map.groupBy(workouts, ({ day }) => weekStart(day));
  const first = [...byWeek.keys()].reduce((a, b) => (a < b ? a : b), "9999");
  return Array.from({ length }, (_, i) => moveDay(last, (i + 1 - length) * 7))
    .filter((start) => start >= first)
    .map((start) => ({ start, workouts: byWeek.get(start) ?? [] }));
}
/** Weeks in a row with a workout. The week under way extends the run but can't end it. */
export function weekStreak(workouts: Workout[], today: string) {
  const active = new Set(workouts.map(({ day }) => weekStart(day)));
  const current = weekStart(today);
  let streak = active.has(current) ? 1 : 0;
  for (
    let week = moveDay(current, -7);
    active.has(week);
    week = moveDay(week, -7)
  )
    streak++;
  return streak;
}
/** Shade from 1 to 5 by time, or 0 for a day without a workout. */
export const dayLevel = (minutes: number) =>
  minutes ? 1 + [20, 40, 60, 90].filter((step) => minutes >= step).length : 0;

export type WeeklyMeasure = {
  id: "time" | "sessions" | "distance" | "pace" | "lifted" | "effort";
  label: string;
  /** Null for a week that says nothing about it. */
  of: (workouts: Workout[]) => number | null;
  format: Format;
  /** An amount that adds up over weeks. */
  adds: boolean;
};
/** What the workouts can be followed by, for one sport or all of them. */
export function weeklyMeasures(
  sport: Sport | null,
  workouts: Workout[],
): WeeklyMeasure[] {
  const pace = sport && paceOf(sport);
  const measured = (list: Workout[]) =>
    list.filter(({ content }) => content.distance !== null);
  const measures: (WeeklyMeasure | null)[] = [
    {
      id: "time",
      label: "Time",
      of: totalMinutes,
      format: time,
      adds: true,
    },
    {
      id: "sessions",
      label: "Workouts",
      of: (list) => list.length,
      format: (value) => amount(value),
      adds: true,
    },
    {
      id: "distance",
      label: "Distance",
      of: totalDistance,
      format: (value) => amount(value, "km"),
      adds: true,
    },
    pace && {
      id: "pace",
      label: pace.label,
      of: (list) => {
        const runs = measured(list);
        return runs.length
          ? pace.of(totalMinutes(runs), totalDistance(runs))
          : null;
      },
      format: pace.format,
      adds: false,
    },
    {
      id: "lifted",
      label: "Lifted",
      of: lifted,
      format: whole(" kg"),
      adds: true,
    },
    {
      id: "effort",
      label: "Effort",
      of: (list) => {
        const rated = list.flatMap(({ content }) => content.effort ?? []);
        return rated.length ? mean(rated) : null;
      },
      format: (value) => value.toFixed(1) + " / 5",
      adds: false,
    },
  ];
  return measures
    .filter((measure) => measure !== null)
    .filter(({ of }) => of(workouts))
    .slice(0, 4);
}

/** What tells one workout from another, shortest first. */
export function headline({
  sport,
  minutes,
  distance,
  exercises,
}: WorkoutContent): {
  value: string;
  note?: string;
} | null {
  if (distance !== null) {
    const pace = paceOf(sport);
    return {
      value: kilometers(distance),
      note: pace?.format(pace.of(minutes, distance)),
    };
  }
  if (!exercises.length) return null;
  const sets = count(
    sum(exercises, (e) => e.sets.length),
    "set",
  );
  const weight = liftedIn(exercises);
  return weight ? { value: whole(" kg")(weight), note: sets } : { value: sets };
}
