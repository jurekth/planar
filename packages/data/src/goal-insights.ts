import {
  dayNumber,
  enoughToCompare,
  roundAmount,
  type Goal,
  type GoalContent,
} from "@newfront/domain";
import { dayDate, shortDate } from "./days";
import {
  countedBy,
  aim,
  type Counted,
  type GoalSources,
} from "./goal-measures";
import {
  currentProgress,
  goalOrder,
  paceOf,
  pastPeriods,
  soFar,
  type Progress,
} from "./goal-progress";

/** How a goal went: "3 of 12 weeks", or "32.4 km" and "On pace for 39 km". */
type Course = { figure: string; note: string | null; plot: GoalPlot };
/** A goal's course, in percent of the width and height. */
export type GoalPlot = {
  /** How far up the line to reach is. */
  target: number;
  /** The first and the last day. */
  ends: [string, string];
} & (
  | {
      /** One bar for each period, in full color where it met the line. */
      kind: "past";
      bars: { from: string; height: number; reached: boolean }[];
    }
  | {
      /** The running total on its way to the line, in a square whose y runs downwards. */
      kind: "climb";
      line: string;
      /** Closes the line into an area. */
      area: string;
      /** The pace carried on to the last day. */
      lead: string | null;
      now: { left: number; bottom: number };
    }
);

const date = (day: string) => shortDate.format(dayDate(day));
/** Weeks this few are told by the one under way instead. */
const enoughWeeks = 2;

/** How each goal is going, for those with something recorded since the period began. */
export const goalInsights = (
  goals: Goal[],
  sources: GoalSources,
  since: string,
  today: string,
) =>
  goals
    .flatMap(({ id, content }) => {
      const counted = countedBy(content.measure, sources);
      const insight = counted && tell(content, counted, since, today);
      if (!insight) return [];
      const progress = currentProgress(content, counted, today);
      const { icon, series, color, label } = counted;
      const order = goalOrder(content, progress, today);
      return [
        {
          id,
          icon,
          series,
          color,
          label,
          aim: aim(counted, content),
          order,
          ...insight,
        },
      ];
    })
    .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));

/** A short period is judged by those that are over, a long one by its pace. */
function tell(
  content: GoalContent,
  counted: Counted,
  since: string,
  today: string,
): Course | null {
  const { span, target } = content;
  const every = "every" in span ? span.every : null;
  if (every === "day" || every === "week") {
    const past = pastPeriods(content, every, counted, since, today);
    if (past.length >= (every === "day" ? enoughToCompare : enoughWeeks)) {
      const met = past.filter(({ reached }) => reached).length;
      return {
        figure: `${met} of ${past.length} ${every}s`,
        note: null,
        plot: pastPlot(past, target),
      };
    }
    if (every === "day") return null;
  }
  const progress = currentProgress(content, counted, today);
  const { total, reached, to } = progress;
  // A goal that was over before the period is old news.
  const over = every ? null : (reached ?? to);
  if (!total || (over && over < since)) return null;
  const pace = paceOf(progress, counted, target, today);
  const plot = climbPlot(
    progress,
    target,
    today,
    pace && "total" in pace ? pace.total : null,
  );
  return {
    figure: counted.amount(soFar(counted, total)),
    note: reached
      ? `Reached ${date(reached)}`
      : to && to < today
        ? `Ended ${date(to)}`
        : pace &&
          `On pace for ${"total" in pace ? counted.amount(roughly(counted, pace.total)) : date(pace.day)}`,
    plot,
  };
}
/** As exact as a forecast can be. */
const roughly = ({ time }: Counted, value: number) =>
  time && value >= 600
    ? Math.round(value / 60) * 60
    : Math.round(Number(value.toPrecision(3)));

function pastPlot(past: Progress[], target: number): GoalPlot {
  // A single huge day must not flatten the others.
  const top = Math.min(
    target * 2,
    Math.max(target * 1.15, ...past.map(({ total }) => total)),
  );
  return {
    kind: "past",
    target: (target / top) * 100,
    ends: [date(past[0]!.from), date(past.at(-1)!.to!)],
    bars: past.map(({ from, total, reached }) => ({
      from,
      height: Math.min(1, total / top) * 100,
      reached: !!reached,
    })),
  };
}

function climbPlot(
  { from, to, climb, total }: Progress,
  target: number,
  today: string,
  /** The total the pace leads to on the last day. */
  lead: number | null,
): GoalPlot {
  const end = to ?? today;
  const now = end < today ? end : today;
  const span = dayNumber(end) - dayNumber(from) || 1;
  const top = roundAmount(Math.max(target, total, lead ?? 0) * 1.08);
  const across = (day: string) =>
    ((dayNumber(day) - dayNumber(from)) / span) * 100;
  const at = (day: string, value: number) =>
    `${across(day)},${100 - (value / top) * 100}`;
  const line = [
    // The first day's own amount rises from nothing.
    at(from, 0),
    ...climb.map((entry) => at(entry.day, entry.total)),
    at(now, total),
  ].join(" L");
  return {
    kind: "climb",
    target: (target / top) * 100,
    ends: [date(from), end === today ? "Today" : date(end)],
    line: `M${line}`,
    area: `M0,100 L${line} L${across(now)},100 Z`,
    lead: lead === null ? null : `M${at(now, total)} L${at(end, lead)}`,
    now: { left: across(now), bottom: (total / top) * 100 },
  };
}
