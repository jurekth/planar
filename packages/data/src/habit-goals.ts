import {
  type Activity,
  type Goal,
  type GoalContent,
  dayNumber,
  historyDays,
} from "@newfront/domain";
import { dayDate, shortDate, todayKey } from "./days";
import { type Counted, countedBy } from "./goal-measures";
import {
  type Progress,
  currentProgress,
  goalOrder,
  standing,
  stretchAt,
} from "./goal-progress";
import type { Tracker } from "./tracker";

/** A goal of one habit and where it stood on the latest day shown. */
export type HabitGoal = {
  goal: Goal;
  counted: Counted;
  progress: Progress;
  /** Whether that day counts toward it. */
  running: boolean;
};

/** What a habit's goals are counted from. */
export const goalSources = ({ items, query }: Tracker) => ({
  activities: items,
  rows: query.data?.rows ?? [],
  readings: [],
  records: [],
});

export const measureOf = ({ id }: Activity) => ({ kind: "habit" as const, id });

/** The goals of one habit, the one that comes round soonest first. */
export function goalsOf(
  item: Activity,
  goals: Goal[],
  tracker: Tracker,
  through: string,
): HabitGoal[] {
  const counted = countedBy(measureOf(item), goalSources(tracker));
  if (!counted) return [];
  return goals
    .filter(
      ({ content: { measure } }) =>
        measure.kind === "habit" && measure.id === item.id,
    )
    .map((goal) => {
      const progress = currentProgress(goal.content, counted, through);
      const { from, to } = progress;
      return {
        goal,
        counted,
        progress,
        running: from <= through && (to === null || to >= through),
        order: goalOrder(goal.content, progress, through),
      };
    })
    .toSorted(
      (a, b) => a.order - b.order || a.goal.id.localeCompare(b.goal.id),
    );
}

const date = (day: string) => shortDate.format(dayDate(day));
/** The days that count: "this week", or "week to Dec 17" when looking back. */
function stretch(
  { span }: GoalContent,
  { from, to }: Progress,
  through: string,
) {
  if ("every" in span)
    return through === todayKey()
      ? span.every === "day"
        ? "today"
        : "this " + span.every
      : span.every === "day"
        ? date(through)
        : `${span.every} to ${date(through)}`;
  if (from > through) return "from " + date(from);
  return to ? "by " + date(to) : "since " + date(from);
}
/** Where a goal stands, short enough for a table: "2 of 4 days" and "this week". */
export function goalTally(
  { goal: { content }, counted, progress }: HabitGoal,
  through: string,
) {
  return {
    reached: progress.reached !== null,
    standing: standing(counted, content.target, progress.total),
    stretch: stretch(content, progress, through),
  };
}

/** What one habit is shown over. */
export const yearDays = 365;
/** How many days up to `through` show a year and add up every goal of a habit. */
export const daysNeeded = (goals: Goal[], through: string) =>
  Math.min(
    historyDays,
    Math.max(
      yearDays,
      ...goals.flatMap(({ content }) =>
        content.measure.kind === "habit"
          ? [
              dayNumber(through) -
                dayNumber(stretchAt(content, through).from) +
                1,
            ]
          : [],
      ),
    ),
  );
