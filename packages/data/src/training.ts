import {
  duration,
  moveDay,
  sports,
  weekStart,
  type Sport,
} from "@newfront/domain";
import {
  DumbbellIcon,
  FlameIcon,
  GaugeIcon,
  RepeatIcon,
  RouteIcon,
  TimerIcon,
} from "@newfront/ui/components/icons";
import { dayDate, dayNote, formatDay, shortDate } from "./days";
import { bySessions, sportLooks } from "./sports";
import { average, mean } from "./statistics";
import type { Trend } from "./trend";
import { amount, change, type Series } from "./vitals";
import {
  count,
  exerciseHistories,
  headline,
  totalMinutes,
  weeklyMeasures,
  weeksThrough,
  weekStreak,
  type ExerciseHistory,
  type WeeklyMeasure,
  type Workout,
} from "./workouts";

const longWeekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
/** Weeks that a trend covers, and that the calendar beside the week shows. */
const trendWeeks = 12;
export const calendarWeeks = 26;
const weekDays = (start: string) =>
  Array.from({ length: 7 }, (_, i) => moveDay(start, i));

/** What the training screen shows for the week that starts on `start`, for one sport or all. */
export function trainingWeek({
  all,
  start,
  today,
  chosen,
}: {
  all: Workout[];
  start: string;
  today: string;
  chosen: Sport | null;
}) {
  const recorded = all.map(({ content }) => content.sport);
  const options = bySessions(recorded).filter((id) => recorded.includes(id));
  // The last workout of the chosen sport can be deleted.
  const sport = chosen && options.includes(chosen) ? chosen : null;
  const workouts = sport
    ? all.filter(({ content }) => content.sport === sport)
    : all;
  const inWeek = (from: string) =>
    workouts.filter((w) => weekStart(w.day) === from);
  const current = start === weekStart(today);
  const series: Series = sport ? sportLooks[sport].series : "activeMinutes";
  return {
    /** The sports to choose from, the most recorded first. */
    options,
    sport,
    series,
    workouts,
    current,
    week: inWeek(start),
    before: inWeek(moveDay(start, -7)),
    empty: sport
      ? `No ${sports[sport].label.toLowerCase()} in this week.`
      : "No workouts in this week.",
    /** The day to log on. */
    logDay: current ? today : start,
    /** The day to go to a week back or ahead. */
    step(by: 1 | -1) {
      const next = moveDay(start, by * 7);
      return next >= weekStart(today) ? today : next;
    },
    // A week under way would read as a slow one.
    trends: weeklyTrends(current ? moveDay(start, -7) : start, sport, workouts),
    exercises: exerciseHistories(
      workouts.filter(
        (w) =>
          w.day < moveDay(start, 7) &&
          w.day >= moveDay(start, (1 - calendarWeeks) * 7),
      ),
    ),
  };
}

/** The week's days with their workouts in the order they were done. */
export function weekPlan(start: string, workouts: Workout[]) {
  const days = weekDays(start).map((day) => {
    const sessions = workouts.filter((w) => w.day === day).toReversed();
    return { day, sessions, minutes: totalMinutes(sessions) };
  });
  // A short session shouldn't fill the chart.
  return { days, reach: Math.max(60, ...days.map(({ minutes }) => minutes)) };
}
/** Says what a block of the week stands for. */
export const blockLabel = ({ content }: Workout) =>
  [content.name, duration(content.minutes), headline(content)?.value]
    .filter(Boolean)
    .join(" · ");

/** Half a year of weeks around the one that starts on `start`. */
export function trainingCalendar(
  start: string,
  today: string,
  workouts: Workout[],
) {
  // Stays put while stepping through the weeks it shows.
  const latest = weekStart(today);
  const last =
    start > moveDay(latest, -calendarWeeks * 7)
      ? latest
      : moveDay(start, 7 * (calendarWeeks / 2));
  const weeks = Array.from({ length: calendarWeeks }, (_, i) => {
    const week = moveDay(last, (i + 1 - calendarWeeks) * 7);
    return {
      start: week,
      days: weekDays(week),
      /** Whether a month starts in it, with room for its name. */
      month: dayDate(week).getDate() <= 7 && i < calendarWeeks - 1,
    };
  });
  const byDay = Map.groupBy(workouts, ({ day }) => day);
  return {
    last,
    weeks,
    active: [...byDay.keys()].filter(
      (day) => day >= weeks[0]!.start && day < moveDay(last, 7),
    ).length,
    streak: weekStreak(workouts, today),
    minutesOn: (day: string) => totalMinutes(byDay.get(day) ?? []),
    label: (day: string) =>
      [
        formatDay(day),
        ...(byDay
          .get(day)
          ?.map(
            ({ content }) => `${content.name} ${duration(content.minutes)}`,
          ) ?? ["No workout"]),
      ].join(" · "),
  };
}

/** What a list says under a workout's name. */
export const workoutDetails = ({ day, content }: Workout) =>
  [
    dayNote(day, longWeekday),
    content.name !== sports[content.sport].label &&
      !content.exercises.length &&
      sports[content.sport].label,
    content.exercises.map(({ name }) => name).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");

const measureIcons: Record<WeeklyMeasure["id"], typeof TimerIcon> = {
  time: TimerIcon,
  sessions: RepeatIcon,
  distance: RouteIcon,
  pace: GaugeIcon,
  lifted: DumbbellIcon,
  effort: FlameIcon,
};
/** How a usual week through `last` went, and what it was made of. Null without two weeks. */
function weeklyTrends(last: string, sport: Sport | null, workouts: Workout[]) {
  const weeks = weeksThrough(last, trendWeeks, workouts);
  const earlier = weeksThrough(
    moveDay(last, -trendWeeks * 7),
    trendWeeks,
    workouts,
  );
  const measures = weeklyMeasures(
    sport,
    weeks.flatMap((week) => week.workouts),
  );
  if (weeks.length < 2 || !measures.length) return null;
  const pointsOf = ({ of }: WeeklyMeasure, list: typeof weeks) =>
    list.flatMap(({ start, workouts }) => {
      const value = of(workouts);
      return value === null ? [] : [{ day: start, value }];
    });
  return {
    span: `${weeks.length}w to ${shortDate.format(dayDate(moveDay(last, 6)))}`,
    cards: measures.map((measure) => {
      const { id, label, format, adds } = measure;
      const points = pointsOf(measure, weeks);
      const values = points.map((p) => p.value);
      const before = pointsOf(measure, earlier).map((p) => p.value);
      return {
        id,
        icon: measureIcons[id],
        label,
        value: average(values, format),
        note: before.length
          ? change(mean(values), mean(before), format)
          : undefined,
        against: "compared with the 12 weeks before",
        values,
        trend: {
          label,
          format,
          span: `${weeks.length}w`,
          weekly: true,
          bars: adds,
          points,
        },
      };
    }),
  };
}

/** An exercise's heaviest set of each session. Without weight, progress shows in the repetitions. */
export function exerciseTrend({
  name,
  days,
}: ExerciseHistory): Trend & { label: string } {
  const weighted = days.some(({ top }) => top.weight !== null);
  return {
    label: name,
    series: "powerSports",
    format: weighted
      ? (value) => amount(value, "kg")
      : (reps) => count(Math.round(reps), "rep"),
    span: `${days.length} sessions`,
    points: days.flatMap(({ day, top }) =>
      weighted && top.weight === null
        ? []
        : [{ day, value: weighted ? top.weight! : top.reps }],
    ),
  };
}
