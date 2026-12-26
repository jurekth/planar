import { activityIcon } from "./activity-icon";
import { vitals } from "./health-measures";
import { sportLooks } from "./sports";
import { time, type Format, type Series } from "./vitals";
import {
  maxCount,
  minutesPerDay,
  roundAmount,
  sports,
  type Activity,
  type DayRecord,
  type Entries,
  type GoalContent,
  type GoalMeasure,
  type GoalPeriod,
  type ItemColor,
  type RecordContent,
  type ScoredReading,
} from "@newfront/domain";
import { StepsIcon, WorkoutsIcon } from "@newfront/ui/components/icons";

/** Everything a goal can count. */
export type GoalSources = {
  readings: ScoredReading[];
  records: DayRecord<RecordContent>[];
  activities: Activity[];
  rows: { day: string; totals: Entries }[];
};
/** What a goal counts, with the words, look and days it has. */
export type Counted = {
  label: string;
  icon: typeof StepsIcon;
  series: Series;
  /** A habit’s own color, which its series takes on. */
  color: ItemColor | null;
  /** Amounts are minutes. */
  time: boolean;
  /** What a typed amount is in, where it isn't a duration. */
  unit: string;
  /** An amount alone: "100 km". */
  amount: Format;
  /** The most one day can add. */
  most: number;
  periods: readonly GoalPeriod[];
  /** A day without an entry is unknown rather than nothing done. */
  gaps: boolean;
  days: Map<string, number>;
};

const number: Format = (value) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 3 });
/** What to reach, beside the name of what is counted: "3h a week". */
export const aim = ({ amount }: Counted, { target, span }: GoalContent) =>
  amount(target) + ("every" in span ? ` a ${span.every}` : "");
/** Adds up entries by day. */
function daily(entries: (readonly [string, number])[]) {
  const days = new Map<string, number>();
  for (const [day, value] of entries)
    days.set(day, roundAmount((days.get(day) ?? 0) + value));
  return days;
}
const anyPeriod = ["day", "week", "month", "year"] as const;

/** Ratings don't add up, so they can't be counted. */
export const countable = (item: Activity) =>
  !item.archived && item.kind !== "rating";
function habit(item: Activity, rows: GoalSources["rows"]): Counted {
  const shared = {
    label: item.name,
    icon: activityIcon(item),
    series: "habit" as const,
    color: item.color,
    gaps: false,
    periods: anyPeriod,
    days: new Map(
      rows.flatMap(({ day, totals }) =>
        totals[item.id] ? [[day, totals[item.id]!] as const] : [],
      ),
    ),
  };
  if (item.kind === "time")
    return {
      ...shared,
      time: true,
      unit: "",
      amount: time,
      most: minutesPerDay,
    };
  if (item.kind === "answer")
    return {
      ...shared,
      time: false,
      unit: "days",
      amount: (value) => `${number(value)} ${value === 1 ? "day" : "days"}`,
      most: 1,
      // Once a day is seven days a week.
      periods: ["week", "month", "year"],
    };
  const { unit } = item;
  return {
    ...shared,
    time: false,
    unit: unit ?? "",
    amount: (value) => number(value) + (unit ? " " + unit : ""),
    most: maxCount,
  };
}

const healthLimits = {
  steps: { most: maxCount, periods: anyPeriod },
  activeMinutes: {
    most: minutesPerDay,
    periods: anyPeriod,
  },
  // Nobody makes up for a night within a longer stretch.
  sleepMinutes: { most: minutesPerDay, periods: ["day"] },
} as const;
export type HealthCount = keyof typeof healthLimits;
export const healthCounts = Object.keys(healthLimits) as HealthCount[];
function health(id: HealthCount, readings: ScoredReading[]): Counted {
  const { label, icon } = vitals.find(({ key }) => key === id)!;
  const { most, periods } = healthLimits[id];
  const inTime = id !== "steps";
  return {
    label,
    icon,
    series: id,
    color: null,
    time: inTime,
    unit: inTime ? "" : "steps",
    amount: inTime ? time : number,
    most,
    periods,
    gaps: true,
    days: new Map(
      readings.flatMap((reading) =>
        reading[id] === null ? [] : [[reading.day, reading[id]] as const],
      ),
    ),
  };
}

function workouts(
  { sport, of }: Extract<GoalMeasure, { kind: "workout" }>,
  records: GoalSources["records"],
): Counted {
  const amount: Format =
    of === "minutes"
      ? time
      : of === "distance"
        ? (value) => number(value) + " km"
        : number;
  return {
    label: sport
      ? sports[sport].label + (of === "sessions" ? " workouts" : "")
      : "Workouts",
    color: null,
    ...(sport ? sportLooks[sport] : { icon: WorkoutsIcon, series: "recovery" }),
    time: of === "minutes",
    unit: { minutes: "", distance: "km", sessions: "workouts" }[of],
    amount,
    most: of === "minutes" ? minutesPerDay : maxCount,
    periods: anyPeriod,
    gaps: false,
    days: daily(
      records.flatMap(({ day, content }) =>
        content.kind === "workout" && (!sport || content.sport === sport)
          ? [
              [
                day,
                of === "sessions"
                  ? 1
                  : of === "minutes"
                    ? content.minutes
                    : (content.distance ?? 0),
              ] as const,
            ]
          : [],
      ),
    ),
  };
}

/** Null once the habit is removed or archived, so nothing counts toward it anymore. */
export function countedBy(
  measure: GoalMeasure,
  { activities, rows, readings, records }: GoalSources,
): Counted | null {
  switch (measure.kind) {
    case "habit": {
      const item = activities.find(({ id }) => id === measure.id);
      return item && countable(item) ? habit(item, rows) : null;
    }
    case "health":
      return health(measure.of, readings);
    case "workout":
      return workouts(measure, records);
  }
}
