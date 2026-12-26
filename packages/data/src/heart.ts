import {
  bedtime,
  heartPartMinutes,
  isNight,
  minutesPerDay,
  moveDay,
  type HeartDay,
  type HeartPart,
  type ScoredReading,
} from "@newfront/domain";
import { useQuery } from "@tanstack/react-query";
import { inBed } from "./night";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  HeartIcon,
  MoonIcon,
} from "@newfront/ui/components/icons";
import { mean } from "./statistics";
import { orpc } from "./orpc";
import { clock, time, whole, type Series } from "./vitals";
import { useProductWorkspace } from "./workspace";
import type { Workout } from "./workouts";

/** Heart rate through one day, or null for a day without any. */
export function useHeart(day: string) {
  const { workspaceId } = useProductWorkspace();
  return useQuery(
    orpc.health.heart.queryOptions({ input: { workspaceId, day } }),
  );
}

/** A stretch of the day that explains its heart rate. */
export type HeartSpan = {
  series: Series;
  label: string;
  /** Minutes after midnight. */
  from: number;
  to: number;
  /** Its times in words, or null for a night that belongs to the next day. */
  text: string | null;
};
/** The sleep and the workouts of a day, in order, where their times are known. */
export function heartSpans(
  day: string,
  readings: ScoredReading[],
  workouts: Workout[],
): HeartSpan[] {
  // The night that ended this day, then the one that began on it.
  const nights = [day, moveDay(day, 1)].flatMap((woke, i) => {
    const night = readings.find((r) => r.day === woke);
    if (!night || !isNight(night)) return [];
    // A bedtime counts from midnight a day before waking up.
    const start = bedtime(night) - (1 - i) * minutesPerDay;
    const from = Math.max(0, start);
    const to = Math.min(minutesPerDay, start + inBed(night));
    return from < to
      ? [
          {
            series: "sleepMinutes" as const,
            label: "Asleep",
            from,
            to,
            text: i ? null : `${clock(start + minutesPerDay)} – ${clock(to)}`,
          },
        ]
      : [];
  });
  const sessions = workouts.flatMap(({ day: on, content }) =>
    on === day && content.start !== null
      ? [
          {
            series: "activeMinutes" as const,
            label: content.name,
            from: content.start,
            to: Math.min(minutesPerDay, content.start + content.minutes),
            text: `${clock(content.start)}, ${time(content.minutes)}`,
          },
        ]
      : [],
  );
  return [...nights, ...sessions].toSorted((a, b) => a.from - b.from);
}

const bpm = whole(" bpm");
/** The labels of the vertical scale fall on tens. */
const scaleStep = 20;
/** Longer pauses than this break the line. */
const bridgedParts = 2;

const recordedParts = (parts: HeartDay["parts"]) =>
  parts.flatMap((part, at) => (part ? [{ at, part }] : []));

/** What a day's heart rate comes to. */
export function heartFigures({ parts }: HeartDay, spans: HeartSpan[]) {
  const points = recordedParts(parts);
  const highest = points.reduce((a, b) => (b.part[2] > a.part[2] ? b : a));
  const lowest = points.reduce((a, b) => (b.part[0] < a.part[0] ? b : a));
  // The night that ended this day, not the one that began on it.
  const night = spans.find(
    ({ series, text }) => series === "sleepMinutes" && text,
  );
  const asleep = points.filter(({ at }) => {
    const minute = at * heartPartMinutes;
    return night && minute >= night.from && minute < night.to;
  });
  const average = (of: typeof points) =>
    bpm(mean(of.map(({ part }) => part[1])));
  const at = (point: (typeof points)[number]) =>
    clock(point.at * heartPartMinutes);
  return [
    { label: "Average HR", icon: HeartIcon, value: average(points) },
    {
      label: "Max HR",
      icon: ArrowUpIcon,
      value: bpm(highest.part[2]),
      note: at(highest),
    },
    {
      label: "Min HR",
      icon: ArrowDownIcon,
      value: bpm(lowest.part[0]),
      note: at(lowest),
    },
    ...(asleep.length
      ? [{ label: "Asleep HR", icon: MoonIcon, value: average(asleep) }]
      : []),
  ];
}

/** Places a day's heart rate in a square of 100 by 100, whose y runs downwards. */
export function plotHeart({ parts }: HeartDay, spans: HeartSpan[]) {
  const points = recordedParts(parts);
  const lowest = Math.min(...points.map(({ part }) => part[0]));
  const highest = Math.max(...points.map(({ part }) => part[2]));
  const low = Math.floor(lowest / scaleStep) * scaleStep;
  const high = Math.max(
    low + scaleStep,
    Math.ceil(highest / scaleStep) * scaleStep,
  );
  const across = (minute: number) => (minute / minutesPerDay) * 100;
  /** The middle of a part. */
  const x = (at: number) => across((at + 0.5) * heartPartMinutes);
  const y = (rate: number) => 100 - ((rate - low) / (high - low)) * 100;
  const runs: (typeof points)[] = [];
  for (const point of points) {
    const run = runs.at(-1);
    if (run && point.at - run.at(-1)!.at <= bridgedParts + 1) run.push(point);
    else runs.push([point]);
  }
  const through = (run: typeof points, of: (part: HeartPart) => number) =>
    run.map(({ at, part }) => `${x(at)},${y(of(part))}`).join("L");
  const during = (at: number) => {
    const minute = (at + 0.5) * heartPartMinutes;
    return spans.find(({ from, to }) => minute >= from && minute < to)?.label;
  };
  return {
    x,
    y: (at: number) => y(parts[at]![1]),
    /** The averages. A single part still shows as a dot. */
    line: runs.map((run) => `M${through(run, (p) => p[1])}h0.01`).join(""),
    /** Everything between the lows and the highs. */
    band: runs
      .map(
        (run) =>
          `M${through(run, (p) => p[2])}L${through(run.toReversed(), (p) => p[0])}Z`,
      )
      .join(""),
    spans: spans.map(({ from, to, ...span }) => ({
      ...span,
      from,
      left: across(from),
      width: across(to - from),
    })),
    /** The spans to name beside the chart. */
    key: spans.flatMap(({ text, ...span }) =>
      text ? [{ ...span, text }] : [],
    ),
    marks: [0, 50, 100],
    scale: [high, (high + low) / 2, low],
    hours: [0, 6, 12, 18, 24].map((hour) =>
      clock(hour * 60).replace(":00", ""),
    ),
    /** The recorded parts, in order. */
    recorded: points.map(({ at }) => at),
    /** One part in figures, with what was going on. */
    summary(at: number) {
      const [least, average, most] = parts[at]!;
      return {
        value: bpm(average),
        note: [clock(at * heartPartMinutes), `${least}–${most}`, during(at)]
          .filter(Boolean)
          .join(" · "),
      };
    },
    /** The recorded part nearest to a place across, from 0 to 100. */
    nearest: (place: number) =>
      points.reduce((best, { at }) =>
        Math.abs(x(at) - place) < Math.abs(x(best.at) - place)
          ? { at, part: parts[at]! }
          : best,
      ).at,
  };
}
