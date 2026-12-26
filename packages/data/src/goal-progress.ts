import {
  dayNumber,
  moveDay,
  periodAt,
  roundAmount,
  type Goal,
  type GoalContent,
} from "@newfront/domain";
import { formatDay, todayKey } from "./days";
import { countedBy, type Counted, type GoalSources } from "./goal-measures";

/** Where one stretch of a goal stands. */
export type Progress = {
  from: string;
  /** The last day that counts, or null without one. */
  to: string | null;
  total: number;
  /** The total after each day that added to it, oldest first. */
  climb: { day: string; total: number }[];
  /** The day the target was met. */
  reached: string | null;
};
function progressIn(
  { days }: Counted,
  target: number,
  from: string,
  to: string | null,
): Progress {
  let total = 0;
  const climb = [...days]
    .filter(([day]) => day >= from && (to === null || day <= to))
    .toSorted(([a], [b]) => a.localeCompare(b))
    .map(([day, value]) => ({
      day,
      total: (total = roundAmount(total + value)),
    }));
  return {
    from,
    to,
    total,
    climb,
    reached: climb.find((entry) => entry.total >= target)?.day ?? null,
  };
}
/** The period under way on `day`, or the whole goal when it is reached once. */
export const stretchAt = ({ span }: GoalContent, day: string) =>
  "every" in span
    ? periodAt(span.every, day)
    : { from: span.from, to: span.due };
export function currentProgress(
  content: GoalContent,
  counted: Counted,
  today: string,
) {
  const { from, to } = stretchAt(content, today);
  return progressIn(counted, content.target, from, to);
}

/**
 * The days or weeks that are over, back to `since` or the first record. A day
 * left out of the source's records says nothing, so it isn't one.
 */
export function pastPeriods(
  { target }: GoalContent,
  every: "day" | "week",
  counted: Counted,
  since: string,
  today: string,
): Progress[] {
  const first = [...counted.days.keys()].toSorted()[0];
  if (first === undefined) return [];
  const result: Progress[] = [];
  let { from } = periodAt(every, moveDay(periodAt(every, today).from, -1));
  while (from >= since && periodAt(every, from).to >= first) {
    const progress = progressIn(
      counted,
      target,
      from,
      periodAt(every, from).to,
    );
    if (!counted.gaps || progress.climb.length) result.unshift(progress);
    from = periodAt(every, moveDay(from, -1)).from;
  }
  return result;
}

/** Fewer days than this say little about the rest. */
const enoughForPace = 7;
/**
 * Where the pace so far leads: the total on the last day, or the day the target
 * is met where there is none. Null when it is too early to tell.
 */
export function paceOf(
  { from, to, total, reached, climb }: Progress,
  { days }: Counted,
  target: number,
  today: string,
): { total: number } | { day: string } | null {
  if (reached || !climb.length || (to !== null && to <= today)) return null;
  // Whoever began recording partway through wasn't idle before.
  const recorded = [...days.keys()].some((day) => day < from);
  const start = recorded ? from : climb[0]!.day;
  const gone = dayNumber(today) - dayNumber(start) + 1;
  if (gone < enoughForPace) return null;
  const rate = total / gone;
  if (to !== null)
    return { total: total + rate * (dayNumber(to) - dayNumber(today)) };
  const needed = Math.ceil((target - total) / rate);
  // Years away is no forecast.
  return needed > 3 * 365 ? null : { day: moveDay(today, needed) };
}

/** Rounded down, so nothing reads as reached before it is. */
export const soFar = ({ time }: Counted, total: number) =>
  time ? Math.floor(total) : Math.floor(roundAmount(total * 10)) / 10;
/** Sorts what comes round soonest first, and what is over last. */
export function goalOrder(
  { span }: GoalContent,
  progress: Progress | null,
  today: string,
) {
  if (!progress) return 6;
  if ("every" in span)
    return ["day", "week", "month", "year"].indexOf(span.every);
  return progress.reached || (progress.to && progress.to < today) ? 5 : 4;
}

/** How much of a goal is done: "1h 10m of 3h". The unit is said once. */
export function standing(counted: Counted, target: number, total: number) {
  const done = soFar(counted, total);
  return `${counted.time ? counted.amount(done) : done.toLocaleString("en-US")} of ${counted.amount(target)}`;
}

/** What each `goalOrder` is called. */
const groupTitles = [
  "Today",
  "This week",
  "This month",
  "This year",
  "One time",
  "Finished",
  "Habit missing",
];
/** Goals that run over the same days, or are at the same point. */
export type GoalGroup = {
  title: string;
  /** The days left, where they are the same for all. */
  left: string | null;
  standings: {
    goal: Goal;
    /** Null together with its progress, once the habit it counted is gone. */
    counted: Counted | null;
    progress: Progress | null;
  }[];
};
/** Where every goal stands, what comes round soonest first. */
export function goalGroups(goals: Goal[], sources: GoalSources): GoalGroup[] {
  const today = todayKey();
  const standings = goals
    .map((goal) => {
      const counted = countedBy(goal.content.measure, sources);
      const progress = counted && currentProgress(goal.content, counted, today);
      return {
        goal,
        counted,
        progress,
        order: goalOrder(goal.content, progress, today),
      };
    })
    .toSorted((a, b) => a.goal.id.localeCompare(b.goal.id));
  return groupTitles.flatMap((title, order) => {
    const group = standings.filter((entry) => entry.order === order);
    if (!group.length) return [];
    const { span } = group[0]!.goal.content;
    return [
      {
        title,
        left:
          order < 4 && "every" in span && span.every !== "day"
            ? daysLeft(periodAt(span.every, today).to, today)
            : null,
        standings: group,
      },
    ];
  });
}

function daysLeft(to: string, today: string) {
  const left = dayNumber(to) - dayNumber(today) + 1;
  return left === 1 ? "Last day" : `${left} days left`;
}
/** When a goal reached once is due or was over. Null for one that repeats. */
export function timing({ span }: GoalContent, { from, to, reached }: Progress) {
  if ("every" in span) return null;
  const today = todayKey();
  if (from > today) return `Starts ${formatDay(from)}`;
  if (reached) return `Reached ${formatDay(reached)}`;
  if (!to) return from === today ? "Since today" : `Since ${formatDay(from)}`;
  return to < today
    ? `Ended ${formatDay(to)}`
    : `By ${formatDay(to)} · ${daysLeft(to, today)}`;
}
/** What is missing, or how it turned out. */
export function outcome(
  counted: Counted,
  { target }: GoalContent,
  { total, to, reached }: Progress,
) {
  if (reached) return "Reached";
  if (to && to < todayKey()) return "Not reached";
  return `${counted.amount(roundAmount(target - soFar(counted, total)))} to go`;
}
