import type { ReactNode } from "react";
import {
  duration,
  quantity,
  roundAmount,
  type Activity,
} from "@newfront/domain";
import { CheckIcon, MoodIcon } from "@newfront/ui/components/icons";
import { activityIcon } from "./activity-icon";
import { dayDate } from "./days";
import { rounded, type SummaryPart } from "./insight-text";
import { longDay, shortDay } from "./review-days";
import {
  recordedIn,
  type Days,
  type Measured,
  type Nights,
  type WeekReview,
} from "./review-week";
import { sportLooks } from "./sports";
import { time, whole, type Series } from "./vitals";
import { count, totalMinutes, type Workout } from "./workouts";

type Icon = (props: { size?: number }) => ReactNode;
/**
 * A height on the stage, as how many times it takes the stage's height, a shape's
 * width and the gap between two shapes. Each app knows those lengths itself.
 */
export type Length = { tall: number; width: number; gap: number };
/** A share of the height. `room` keeps free what other shapes take. */
const tall = (share: number, room: Partial<Length> = {}): Length => ({
  tall: share,
  width: -share * (room.width ?? 0),
  gap: -share * (room.gap ?? 0),
});
/** One part of several that fill the whole height together. */
const filling = (share: number, parts: number) =>
  tall(share, { gap: parts - 1 });
/** As high as it is wide, which makes a disc. */
const round: Length = { tall: 0, width: 1, gap: 0 };

/** One filled shape of a day. */
export type Shape = {
  series: Series;
  /** A pill unless told otherwise, which is a disc where it is as high as wide.
   * An arch stands on the ground, and a leaf comes to a point at two corners. */
  form?: "arch" | "leaf" | "block";
  /** The color chosen for a habit. */
  color?: Activity["color"];
  height: Length;
  /** How far it floats above the ground or the shape below it. */
  lift?: Length;
  inside?: { icon: Icon; title?: string } | { more: number };
};
/** The week as seven days of shapes. */
export type Picture = {
  id: "week" | "sleep" | "movement" | "habits" | "done" | "mood";
  /** The shapes of each day, from the ground up. No day has more than `mostShapes`. */
  shapes: Shape[][];
  /** What each day came to. */
  labels: string[];
};
export const mostShapes = 5;
/** How wide a day without anything is beside the others. */
const slim = 0.3;
/** Each day's share of the width. */
export function dayShares({ shapes }: Picture) {
  const widths = shapes.map((day) => (day.length ? 1 : slim));
  const total = widths.reduce((sum, width) => sum + width, 0);
  return widths.map((width) => width / total);
}

const moodLabels = ["Very low", "Low", "Okay", "Good", "Great"];
const faces = moodLabels.map(
  (_, i): Icon =>
    ({ size }) =>
      MoodIcon({ level: i + 1, size }),
);

/** One page of the review: a sentence, sometimes more below it, and a picture. */
export type Chapter = SummaryPart & {
  /** The color chosen for what the figure names, instead of the series. */
  color?: Activity["color"];
  note?: string;
  /** What the shapes stand for, where that isn't one thing. */
  legend?: {
    id: string;
    color?: Activity["color"];
    icon: Icon;
    name: string;
    detail: string;
  }[];
  picture: Picture;
};

/** The chapters a week has something to say in. */
export const chaptersOf = (week: WeekReview): Chapter[] =>
  [
    sleepChapter(week),
    movementChapter(week),
    habitsChapter(week),
    doneChapter(week),
    moodChapter(week),
  ].filter((chapter) => chapter !== null);

const greatest = (values: Days) => Math.max(...recordedIn(values), 0);
const dates = (days: string[]) =>
  days.map((day) => String(dayDate(day).getDate()));

/** The days with the most, by name. With many of them, none stands out. */
function best(days: string[], values: Days) {
  const top = greatest(values);
  const named = days.filter((_, i) => values[i] === top).map(longDay);
  return named.length <= 2 ? named.join(" and ") : null;
}
/** Differences smaller than this share of the usual amount aren't worth naming. */
const noticeable = 0.03;
function againstUsual({ average, usual, format }: Measured, per = "") {
  if (usual === null) return null;
  const difference = average - usual;
  if (Math.abs(difference) < usual * noticeable) return "About usual";
  const by = rounded({ format }, Math.abs(difference));
  return `${difference > 0 ? "+" : "−"}${by}${per} vs usual`;
}
const sentences = (...parts: (string | null | false)[]) =>
  parts.filter(Boolean).join(" · ") || undefined;

function sleepChapter({ days, sleep }: WeekReview): Chapter | null {
  if (!sleep) return null;
  const { values, nights } = sleep;
  const longest = best(days, values);
  return {
    id: "sleep",
    series: "sleepMinutes",
    figure: rounded(sleep, sleep.average),
    words: ["slept", "a night"],
    note: sentences(againstUsual(sleep), longest && `Longest: ${longest}`),
    picture: {
      id: "sleep",
      shapes: nightShapes(values, nights),
      labels: values.map((value) => (value === null ? "—" : time(value))),
    },
  };
}
/** Each night hangs from its bedtime down to waking up, the evening above and the
 * morning below. Where those aren't known it stands as tall as it was long. */
function nightShapes(values: Days, nights: Nights): Shape[][] {
  const series = "sleepMinutes";
  const known = nights.filter((night) => night !== null);
  const timed = known.length === recordedIn(values).length;
  const evening = Math.min(...known.map(({ from }) => from));
  const morning = Math.max(...known.map(({ to }) => to));
  return values.map((value, i): Shape[] => {
    if (value === null) return [];
    const night = nights[i];
    if (!timed || !night)
      return [{ series, height: tall(value / greatest(values)) }];
    const share = (minutes: number) => minutes / (morning - evening);
    return [
      {
        series,
        height: tall(share(night.to - night.from)),
        lift: tall(share(morning - night.to)),
      },
    ];
  });
}

/** Workouts drawn on one day at most. */
const shownWorkouts = 2;
function movementChapter({
  days,
  steps,
  training,
}: WeekReview): Chapter | null {
  const workouts = training?.days ?? days.map(() => []);
  const trained =
    training &&
    (training.count === 1
      ? "worked out once"
      : `did ${training.count} workouts`);
  const minutes = workouts.map((day) =>
    day.length ? totalMinutes(day) : null,
  );
  const values = steps?.values ?? minutes;
  const about = {
    id: "movement",
    series: "steps",
    picture: {
      id: "movement",
      shapes: climbs(values, workouts),
      labels: values.map((value) =>
        value === null ? "—" : steps ? whole()(value) : time(value),
      ),
    },
  } as const;
  const top = best(days, values);
  if (steps)
    return {
      ...about,
      figure: whole()(recordedIn(values).reduce((a, b) => a + b, 0)),
      words: ["walked", "steps"],
      note: sentences(
        !trained && againstUsual(steps, "/day"),
        top && `Most: ${top}`,
        trained &&
          `${count(training.count, "workout")} (${duration(training.minutes)})`,
      ),
    };
  return (
    training && {
      ...about,
      figure: count(training.count, "workout"),
      words: ["did", ""],
      note: sentences(
        duration(training.minutes),
        top && training.count > 1 && `Most: ${top}`,
      ),
    }
  );
}
/** Each day rises as high as its amount, with its workouts resting on top. */
function climbs(values: Days, workouts: Workout[][]): Shape[][] {
  const discs = Math.max(
    ...workouts.map((day) => Math.min(day.length, shownWorkouts)),
  );
  const room = { width: discs, gap: discs };
  return values.map((value, i) => [
    ...(value
      ? [
          {
            series: "steps",
            form: "arch",
            height: tall(value / greatest(values), room),
          } as const,
        ]
      : []),
    ...workouts[i]!.slice(0, shownWorkouts).map(({ content }): Shape => {
      const { icon, series } = sportLooks[content.sport];
      return { series, height: round, inside: { icon } };
    }),
  ]);
}

const shownHabits = 4;
function habitsChapter({ days, habits }: WeekReview): Chapter | null {
  const [first] = habits;
  if (!first) return null;
  const shown = habits.slice(0, shownHabits);
  return {
    id: "habits",
    series: "habit",
    color: first.item.color,
    figure: first.item.name,
    words:
      first.times > 1
        ? ["came back to", `on ${first.times} days`]
        : ["made time for", ""],
    legend: shown.map(({ item, times, total }) => ({
      id: item.id,
      color: item.color,
      icon: activityIcon(item),
      name: item.name,
      detail:
        item.kind === "answer"
          ? count(times, "day")
          : quantity(item, roundAmount(total)),
    })),
    picture: {
      id: "habits",
      shapes: days.map((_, i) =>
        shown
          .filter(({ levels }) => levels[i])
          .map(({ item }, _, kept): Shape => ({
            series: "habit",
            form: "leaf",
            color: item.color,
            height: filling(1 / kept.length, kept.length),
            inside: { icon: activityIcon(item) },
          })),
      ),
      labels: dates(days),
    },
  };
}

/** Blocks a day has room for. */
const shownTodos = 3;
const listedTodos = 5;
function doneChapter({ days, done }: WeekReview): Chapter | null {
  if (!done.length) return null;
  const perDay = days.map((day) => done.filter((todo) => todo.day === day));
  const look = { series: "biologicalAge", form: "block" } as const;
  return {
    id: "done",
    series: look.series,
    figure: count(done.length, "thing"),
    words: ["finished", ""],
    legend: done.slice(0, listedTodos).map(({ id, title, day }) => ({
      id,
      icon: CheckIcon,
      name: title,
      detail: shortDay(day),
    })),
    picture: {
      id: "done",
      shapes: perDay.map((todos) => {
        const parts = Math.min(todos.length, shownTodos);
        const block = { ...look, height: filling(1 / parts, parts) };
        const fits = todos.length > shownTodos ? shownTodos - 1 : shownTodos;
        return [
          ...todos.slice(0, fits).map(({ title }): Shape => ({
            ...block,
            inside: { icon: CheckIcon, title },
          })),
          ...(todos.length > fits
            ? [{ ...block, inside: { more: todos.length - fits } }]
            : []),
        ];
      }),
      labels: dates(days),
    },
  };
}

function moodChapter({ days, mood }: WeekReview): Chapter | null {
  if (!mood) return null;
  const { values } = mood;
  const top = best(days, values);
  return {
    id: "mood",
    series: "mood",
    figure: moodLabels[Math.round(mood.average) - 1]!.toLowerCase(),
    words: ["felt", "overall"],
    note: top ? `Best: ${top}` : undefined,
    picture: {
      id: "mood",
      // The better the day, the higher it floats.
      shapes: values.map((value): Shape[] =>
        value === null
          ? []
          : [
              {
                series: "mood",
                height: round,
                lift: tall((value - 1) / (moodLabels.length - 1), { width: 1 }),
                inside: { icon: faces[value - 1]! },
              },
            ],
      ),
      labels: values.map((value) =>
        value === null ? "—" : moodLabels[value - 1]!,
      ),
    },
  };
}

/** What one day held, in the words the week is told in. */
export function dayParts(
  { days, sleep, steps, training, habits, done, mood }: WeekReview,
  i: number,
) {
  const kept = habits.filter(({ levels }) => levels[i]);
  const finished = done.filter(({ day }) => day === days[i]);
  const workouts = training?.days[i] ?? [];
  const [slept, walked, felt] = [sleep, steps, mood].map(
    (measured) => measured?.values[i],
  );
  const parts: (SummaryPart | 0 | null | undefined)[] = [
    slept && {
      id: "sleep",
      series: "sleepMinutes",
      words: ["slept", ""],
      figure: time(slept),
    },
    walked && {
      id: "movement",
      series: "steps",
      words: ["walked", "steps"],
      figure: whole()(walked),
    },
    workouts.length && {
      id: "workouts",
      series: sportLooks[workouts[0]!.content.sport].series,
      words: ["worked out for", ""],
      figure: duration(totalMinutes(workouts)),
    },
    kept.length && {
      id: "habits",
      series: "habit",
      words: ["made time for", ""],
      figure:
        kept.length > 2
          ? count(kept.length, "habit")
          : kept.map(({ item }) => item.name).join(" and "),
    },
    finished.length && {
      id: "done",
      series: "biologicalAge",
      words: ["finished", ""],
      figure: count(finished.length, "thing"),
    },
    felt && {
      id: "mood",
      series: "mood",
      words: ["felt", ""],
      figure: moodLabels[felt - 1]!.toLowerCase(),
    },
  ];
  return parts.filter((part) => !!part);
}

/**
 * Everything a day held, one shape for each chapter, from its night on the ground
 * to its mood on top. Each day fills the whole height, however much there was, so
 * that no day looks better than another.
 */
export function weekPicture({
  days,
  sleep,
  steps,
  training,
  habits,
  done,
  mood,
}: WeekReview): Picture {
  const layers: (Pick<Shape, "series" | "form"> & {
    /** How much of the day it takes beside the others. */
    weight: number;
    values: Days;
  })[] = [
    { series: "sleepMinutes", weight: 3, values: sleep?.values ?? [] },
    {
      series: "steps",
      form: "arch",
      weight: 2.4,
      values: steps?.values ?? training?.days.map(totalMinutes) ?? [],
    },
    {
      series: "habit",
      form: "leaf",
      weight: 1.6,
      values: days.map(
        (_, i) => habits.filter(({ levels }) => levels[i]).length,
      ),
    },
    {
      series: "biologicalAge",
      form: "block",
      weight: 1.2,
      values: days.map((day) => done.filter((todo) => todo.day === day).length),
    },
    { series: "mood", weight: 2, values: mood?.values ?? [] },
  ];
  return {
    id: "week",
    shapes: days.map((_, i) => {
      const held = layers.filter(({ values }) => values[i]);
      const total = held.reduce((sum, { weight }) => sum + weight, 0);
      return held.map(({ weight, values, ...look }) => ({
        ...look,
        height: filling(weight / total, held.length),
      }));
    }),
    labels: dates(days),
  };
}
