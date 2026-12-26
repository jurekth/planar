import {
  dayNumber,
  goalContent,
  periodAt,
  sports,
  type Goal,
  type GoalMeasure,
  type GoalPeriod,
  type Sport,
} from "@newfront/domain";
import { useState } from "react";
import { todayKey } from "./days";
import {
  countable,
  countedBy,
  healthCounts,
  type GoalSources,
} from "./goal-measures";
import { bySessions } from "./sports";

type Workout = Extract<GoalMeasure, { kind: "workout" }>;
const anyWorkout: Workout = { kind: "workout", sport: null, of: "sessions" };
/** One choice for every habit and health measure. Workouts share one and are narrowed below it. */
const keyOf = (measure: GoalMeasure) =>
  measure.kind === "habit"
    ? "habit:" + measure.id
    : measure.kind === "health"
      ? "health:" + measure.of
      : "workout";
const periodNames: Record<GoalPeriod, string> = {
  day: "Every day",
  week: "Every week",
  month: "Every month",
  year: "Every year",
};
const workoutCounts: { value: Workout["of"]; label: string }[] = [
  { value: "sessions", label: "Workouts" },
  { value: "minutes", label: "Time" },
  { value: "distance", label: "Distance" },
];

function choices({ activities, readings }: GoalSources) {
  const healthMeasures: GoalMeasure[] = readings.length
    ? healthCounts.map((of) => ({ kind: "health", of }))
    : [];
  return [
    ...activities
      .filter(countable)
      .map(({ id }): GoalMeasure => ({ kind: "habit", id })),
    ...healthMeasures,
    anyWorkout,
  ];
}
const recordsDistance = (sport: Sport | null) =>
  !!sport && sports[sport].measures === "distance";

/** What the form for one goal holds, with the choices it offers. */
export function useGoalDraft(
  /** Null for a new goal. */
  goal: Goal | null,
  sources: GoalSources,
  /** What it counts, where that isn't a choice. */
  only?: GoalMeasure,
) {
  const today = todayKey();
  const offered = only ? [only] : choices(sources);
  const saved = goal?.content;
  // What a goal counted may be gone, and then another has to be chosen.
  const [measure, setMeasure] = useState<GoalMeasure>(() =>
    saved && countedBy(saved.measure, sources) ? saved.measure : offered[0]!,
  );
  const [target, setTarget] = useState<number | undefined>(
    measure === saved?.measure ? saved.target : undefined,
  );
  const [every, setEvery] = useState<GoalPeriod | null>(
    saved ? ("every" in saved.span ? saved.span.every : null) : "week",
  );
  const [dates, setDates] = useState(
    saved && "from" in saved.span ? saved.span : { from: today, due: null },
  );
  const counted = countedBy(measure, sources)!;
  // Kept while another is chosen, so going back brings the choice back.
  const period =
    every && !counted.periods.includes(every) ? counted.periods[0]! : every;
  function count(next: GoalMeasure) {
    const other = countedBy(next, sources)!;
    if (other.time !== counted.time || other.unit !== counted.unit)
      setTarget(undefined);
    setMeasure(next);
  }
  const length = period
    ? periodAt(period, today)
    : { from: dates.from, to: dates.due };
  const days = length.to
    ? dayNumber(length.to) - dayNumber(length.from) + 1
    : Infinity;
  const draft = goalContent.safeParse({
    measure,
    target,
    span: period ? { every: period } : dates,
  });
  return {
    title:
      (goal ? "Edit goal" : "New goal") + (only ? ` · ${counted.label}` : ""),
    /** Null until the form can be saved. */
    content: draft.success ? draft.data : null,
    count: only
      ? null
      : {
          value: keyOf(measure),
          onChange: (key: string) =>
            count(offered.find((option) => keyOf(option) === key)!),
          options: offered.map((option) => {
            const { label, icon } = countedBy(option, sources)!;
            const doubled =
              option.kind === "habit" &&
              offered.some(
                (other) =>
                  other.kind !== "habit" &&
                  countedBy(other, sources)!.label === label,
              );
            return {
              value: keyOf(option),
              label: doubled ? label + " (habit)" : label,
              icon,
            };
          }),
        },
    workout:
      measure.kind === "workout"
        ? workoutChoices(measure, sources.records, count)
        : null,
    target: {
      value: target,
      onChange: setTarget,
      time: counted.time,
      max: Math.min(counted.most * days, 999_999_999),
      placeholder: counted.time ? "0h" : "0",
      unit: counted.unit,
    },
    repeats: {
      value: period ?? ("once" as const),
      onChange: (value: GoalPeriod | "once") =>
        setEvery(value === "once" ? null : value),
      options: [
        ...counted.periods.map((value) => ({
          value,
          label: periodNames[value],
        })),
        { value: "once" as const, label: "Never" },
      ],
    },
    /** The days a goal reached once is counted over. */
    dates: period ? null : { value: dates, onChange: setDates },
  };
}

function workoutChoices(
  measure: Workout,
  records: GoalSources["records"],
  onChange: (measure: Workout) => void,
) {
  const { sport, of } = measure;
  const recorded = records.flatMap(({ content }) =>
    content.kind === "workout" ? [content.sport] : [],
  );
  return {
    sport: {
      value: sport ?? ("any" as const),
      onChange(value: Sport | "any") {
        const next = value === "any" ? null : value;
        onChange({
          ...measure,
          sport: next,
          of: of !== "distance" || recordsDistance(next) ? of : "sessions",
        });
      },
      options: [
        { value: "any" as const, label: "Any" },
        ...bySessions(recorded).map((id) => ({
          value: id,
          label: sports[id].label,
        })),
      ],
    },
    of: {
      value: of,
      onChange: (of: Workout["of"]) => onChange({ ...measure, of }),
      options: workoutCounts.filter(
        ({ value }) => value !== "distance" || recordsDistance(sport),
      ),
    },
  };
}
