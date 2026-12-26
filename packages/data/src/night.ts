import {
  type Night,
  type SleepStage,
  bedtime,
  duration,
} from "@newfront/domain";
import { type Series, clock } from "./vitals";

export type Stage = {
  /** "asleep" stands for sleep whose stages are unknown. */
  id: SleepStage | "asleep";
  label: string;
  series: Series;
  /** Null on nights recorded without it. */
  minutes: (r: Night) => number | null;
};

export const stages: Stage[] = [
  {
    id: "deep",
    label: "Deep",
    series: "deepMinutes",
    minutes: (r) => r.deepMinutes,
  },
  {
    id: "rem",
    label: "REM",
    series: "remMinutes",
    minutes: (r) => r.remMinutes,
  },
  {
    id: "light",
    label: "Light",
    series: "lightMinutes",
    minutes: (r) =>
      r.deepMinutes === null || r.remMinutes === null
        ? null
        : r.sleepMinutes - r.deepMinutes - r.remMinutes,
  },
  {
    id: "asleep",
    label: "Asleep",
    series: "sleepMinutes",
    minutes: (r) => (r.deepMinutes === null ? r.sleepMinutes : null),
  },
  {
    id: "awake",
    label: "Awake",
    series: "awakeMinutes",
    minutes: (r) => r.awakeMinutes,
  },
];

export const stagesOf = (r: Night) =>
  stages.flatMap(({ label, series, minutes: of }) => {
    const minutes = of(r);
    return minutes === null ? [] : [{ label, series, minutes }];
  });

export const inBed = (r: Night) => r.sleepMinutes + (r.awakeMinutes ?? 0);

export const efficiency = (r: Night) =>
  r.awakeMinutes !== null && inBed(r)
    ? (r.sleepMinutes / inBed(r)) * 100
    : null;

export const wakeUp = (r: Night) => bedtime(r) + inBed(r);

export const hours = (r: Night) => `${clock(bedtime(r))} – ${clock(wakeUp(r))}`;

export const stageSeries = Object.fromEntries(
  stages.map(({ id, series }) => [id, series]),
) as Record<Stage["id"], Series>;

type Span = { stage: Stage["id"]; minutes: number };
/** One block of the night, with everything recorded during it. */
type Block = { stage: Stage["id"]; spans: Span[] };
export type Phase = {
  stage: Stage["id"];
  /** When it starts, on the clock `bedtime` counts by. */
  from: number;
  minutes: number;
  /** Its name and length, its times, and what else it covers if anything. */
  lines: string[];
};
const lengthOf = (spans: Span[]) =>
  spans.reduce((sum, span) => sum + span.minutes, 0);
/** Shorter phases would only show as stripes. */
const shortestPhase = 15;
/** Phases too short to read join the longer one beside them. */
function readable(recorded: Span[]): Block[] {
  let blocks = recorded.map((span): Block => ({
    stage: span.stage,
    spans: [span],
  }));
  for (;;) {
    blocks = blocks.reduce<Block[]>((joined, block) => {
      const last = joined.at(-1);
      if (last?.stage !== block.stage) return [...joined, block];
      return [
        ...joined.slice(0, -1),
        { stage: last.stage, spans: [...last.spans, ...block.spans] },
      ];
    }, []);
    const lengths = blocks.map(({ spans }) => lengthOf(spans));
    const shortest = Math.min(...lengths);
    if (shortest >= shortestPhase || blocks.length === 1) return blocks;
    const at = lengths.indexOf(shortest);
    const into =
      (lengths[at - 1] ?? 0) >= (lengths[at + 1] ?? 0) ? at - 1 : at + 1;
    blocks = blocks.with(at, {
      stage: blocks[into]!.stage,
      spans: blocks[at]!.spans,
    });
  }
}
/** Names a block with its length and times, and what else it covers. */
function describe({ stage, spans }: Block, from: number, minutes: number) {
  const others = stages.flatMap(({ id, label }) => {
    const covered = lengthOf(spans.filter((span) => span.stage === id));
    return id === stage || !covered
      ? []
      : [`${duration(covered)} ${id === "rem" ? label : label.toLowerCase()}`];
  });
  return [
    `${stages.find(({ id }) => id === stage)!.label} ${duration(minutes)}`,
    `${clock(from)} – ${clock(from + minutes)}`,
    ...(others.length ? [`Includes ${others.join(", ")}`] : []),
  ];
}
/**
 * The night from bedtime to wake-up as it is drawn. In one piece where the order
 * of its stages is unknown.
 */
export function timeline(r: Night): Phase[] {
  let from = bedtime(r);
  return readable(r.stages ?? [{ stage: "asleep", minutes: inBed(r) }]).map(
    (block) => {
      const minutes = lengthOf(block.spans);
      const phase = {
        stage: block.stage,
        from,
        minutes,
        lines: describe(block, from, minutes),
      };
      from += minutes;
      return phase;
    },
  );
}

const hourStep = 120;
/** The clock that has room for every one of the nights. */
export function nightClock(nights: Night[]) {
  const from =
    Math.floor(Math.min(...nights.map(bedtime)) / hourStep) * hourStep;
  const to = Math.ceil(Math.max(...nights.map(wakeUp)) / hourStep) * hourStep;
  const length = to - from || hourStep;
  return {
    from,
    length,
    /** How far down a time is, from 0 to 100. */
    at: (minutes: number) => ((minutes - from) / length) * 100,
    /** Every second hour. */
    marks: Array.from({ length: (to - from) / hourStep + 1 }, (_, i) => {
      const minutes = from + i * hourStep;
      return { minutes, label: clock(minutes).replace(":00", "") };
    }),
  };
}
