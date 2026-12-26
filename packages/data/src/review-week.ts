import { wakeUp } from "./night";
import { mean } from "./statistics";
import {
  bedtime,
  isNight,
  level,
  moveDay,
  weekStart,
  type Activity,
  type DayRecord,
  type Entries,
  type RecordContent,
  type ScoredReading,
  type Todo,
} from "@newfront/domain";
import { dailyMeasures, type DailyMeasure } from "./daily-measures";
import { totalMinutes, type Workout } from "./workouts";

export type Sources = {
  readings: ScoredReading[];
  records: DayRecord<RecordContent>[];
  activities: Activity[];
  rows: { day: string; totals: Entries }[];
  todos: Todo[];
};
/** One value for each day from Monday, null where nothing was recorded. */
export type Days = (number | null)[];
/** From bedtime to waking up, in minutes from midnight. Null where that isn't known. */
export type Nights = ({ from: number; to: number } | null)[];
export type HabitWeek = {
  item: Activity;
  /** Shades from 1 to 5, or 0 for a day without it. */
  levels: number[];
  times: number;
  total: number;
};

/** The Monday of the latest week that is over. */
export const lastWeek = (today: string) => moveDay(weekStart(today), -7);
/** The week a day is in, or the latest one that is over. */
export function reviewedWeek(day: string, today: string) {
  const [asked, latest] = [weekStart(day), lastWeek(today)];
  return asked < latest ? asked : latest;
}
export const weekDays = (start: string) =>
  Array.from({ length: 7 }, (_, i) => moveDay(start, i));
export const recordedIn = (days: Days) => days.filter((v) => v !== null);

/** Fewer days than this don't speak for a week. */
const enoughOfWeek = 3;
/** The weeks before, which make up what is usual. */
const usualDays = 28;
const enoughForUsual = 7;

/** The first day anything was recorded, or null. */
export const firstDay = (sources: Sources) =>
  [
    ...sources.readings.map(({ day }) => day),
    ...sources.records.map(({ day }) => day),
    ...sources.rows.map(({ day }) => day),
    ...sources.todos.flatMap(({ content }) => content.done ?? []),
  ].reduce<string | null>((a, b) => (a !== null && a <= b ? a : b), null);

/** What one finished week holds. A part without enough days is null or empty. */
export function reviewWeek(sources: Sources, start: string) {
  const days = weekDays(start);
  const end = days[6]!;
  const from = moveDay(start, -usualDays);
  const near = ({ day }: { day: string }) => day >= from && day <= end;
  const inWeek = ({ day }: { day: string }) => day >= start && day <= end;
  const measures = dailyMeasures({
    ...sources,
    readings: sources.readings.filter(near),
    records: sources.records.filter(near),
    rows: sources.rows.filter(near),
    today: moveDay(end, 1),
  });
  /** Whichever source it comes from: a device or a habit. */
  const measured = (...ids: string[]) => {
    const measure = measures.find(({ id }) => ids.includes(id));
    if (!measure) return null;
    const values: Days = days.map((day) => measure.days.get(day) ?? null);
    const recorded = recordedIn(values);
    if (recorded.length < enoughOfWeek) return null;
    const before = [...measure.days].flatMap(([day, value]) =>
      day < start ? value : [],
    );
    return {
      id: measure.id,
      values,
      average: mean(recorded),
      usual: before.length >= enoughForUsual ? mean(before) : null,
      format: measure.format,
    };
  };
  const sleep = measured("sleepMinutes", "activity-Sleep");
  const readings = new Map(sources.readings.map((r) => [r.day, r]));
  /** Only the nights that the time asleep was taken from. */
  const nights = days.map((day) => {
    const night = sleep?.id === "sleepMinutes" ? readings.get(day) : undefined;
    return night && isNight(night)
      ? { from: bedtime(night), to: wakeUp(night) }
      : null;
  });
  const workouts = sources.records.filter(
    (record): record is Workout =>
      record.content.kind === "workout" && inWeek(record),
  );
  const totals = new Map(sources.rows.map((row) => [row.day, row.totals]));
  const habits = sources.activities
    .filter((item) => item.kind !== "rating" && !elsewhere.has(item.id))
    .map((item): HabitWeek => {
      const values = days.map((day) => totals.get(day)?.[item.id]);
      return {
        item,
        levels: values.map((value) => level(item, value)),
        times: values.filter((value) => value !== undefined).length,
        total: values.reduce<number>((sum, value) => sum + (value ?? 0), 0),
      };
    })
    .filter(({ times }) => times > 0)
    .toSorted((a, b) => b.times - a.times);
  return {
    days,
    sleep: sleep && { ...sleep, nights },
    steps: measured("steps", "activity-steps"),
    mood: measured("activity-mood"),
    training: workouts.length
      ? {
          count: workouts.length,
          minutes: totalMinutes(workouts),
          days: days.map((day) =>
            workouts.filter((workout) => workout.day === day),
          ),
        }
      : null,
    habits,
    done: sources.todos
      .filter(({ content }) => content.done && inWeek({ day: content.done }))
      .map(({ id, content }) => ({
        id,
        title: content.title,
        day: content.done!,
      }))
      .toSorted((a, b) => a.day.localeCompare(b.day)),
  };
}
/** Habits that have a part of their own in the review. */
const elsewhere = new Set<Activity["id"]>(["Sleep", "steps"]);

export type WeekReview = ReturnType<typeof reviewWeek>;
export type Measured = {
  values: Days;
  average: number;
  usual: number | null;
  format: DailyMeasure["format"];
};
