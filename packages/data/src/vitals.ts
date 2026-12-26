import {
  type ScoredReading,
  duration,
  type HealthReading,
  type ScorePart,
} from "@newfront/domain";
import { recordedOf } from "./statistics";

/** Charts identify the data. The palette lives in wellness.css. */
export type Series =
  | Exclude<keyof HealthReading, "day" | "stages">
  | "sleepScore"
  | "nutritionScore"
  | "nutritionFair"
  | "nutritionLow"
  | "activityScore"
  | "biologicalAge"
  | "body"
  | "lightMinutes"
  | "efficiency"
  | "energy"
  | "mood"
  | "protein"
  | "carbs"
  | "fat"
  | "inRange"
  | "outsideRange"
  | "footSports"
  | "glideSports"
  | "powerSports"
  | "playSports"
  | "habit"
  | "neutral";

/** Each is out of 100, in the order the rings run from the outside in. */
export const scores = [
  { series: "sleepScore", label: "Sleep", of: (r) => r.sleep?.total ?? null },
  { series: "recovery", label: "Recovery", of: (r) => r.recovery },
  {
    series: "activityScore",
    label: "Activity",
    of: (r) => r.activity?.total ?? null,
  },
] as const satisfies {
  series: Series;
  label: string;
  of: (r: ScoredReading) => number | null;
}[];

/** The latest value of every score the readings have. */
export const latestScores = (readings: ScoredReading[]) =>
  scores.flatMap(({ series, label, of }) => {
    const reading = readings.findLast((r) => of(r) !== null);
    return reading
      ? [{ series, label, day: reading.day, value: of(reading)! }]
      : [];
  });

/** The latest scores, each with all of its values up to then. */
export const scoreHistories = (readings: ScoredReading[]) =>
  latestScores(readings).map((score) => ({
    ...score,
    values: recordedOf(
      readings,
      scores.find(({ series }) => series === score.series)!.of,
    ),
  }));

/** Nutrition warms from lime through yellow to orange as it falls short, by the part of full it reaches. */
export function nutritionSeries(reached: number): Series {
  if (reached > 0.8) return "nutritionScore";
  return reached > 0.6 ? "nutritionFair" : "nutritionLow";
}

export type Format = (value: number) => string;

export const time: Format = (value) => duration(Math.round(value));

export const whole =
  (unit = ""): Format =>
  (value) =>
    Math.round(value).toLocaleString("en-US") + unit;

/** A time of day, from minutes that may run past midnight. */
export const clock: Format = (value) => {
  const minutes = Math.round(value) % 1440;
  const hours = Math.floor(minutes / 60);
  return `${hours % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
};

/** Formats that take minutes, which read best in steps of an hour or its halves. */
export const countsMinutes = (format: Format) =>
  format === time || format === clock;

/** How far a value is from a baseline, in the measure's own unit, if it is. */
export function change(
  value: number,
  baseline: number,
  format: Format,
): string | undefined {
  const amount = format(Math.abs(value - baseline));
  if (amount === format(0)) return undefined;
  return `${value < baseline ? "−" : "+"}${amount}`;
}

export const scorePartLabels: Record<
  ScorePart["id"],
  [label: string, detail: (value: number, full: number) => string]
> = {
  duration: ["Duration", (v) => time(v)],
  bedtime: [
    "Bedtime",
    (v) => (v ? `${time(Math.abs(v))} ${v < 0 ? "early" : "late"}` : "On time"),
  ],
  interruptions: ["Awake", (v) => time(v)],
  steps: ["Steps", (v, full) => `${whole()(v)} / ${whole()(full)}`],
  active: ["Active", (v, full) => `${time(v)} / ${time(full)}`],
  macros: ["Macros", (v) => `${v}%`],
  vitamins: ["Vitamins", (v) => `${v}%`],
  minerals: ["Minerals", (v) => `${v}%`],
};

/** An amount with the precision a person would write it with. */
export function amount(value: number, unit = "") {
  const digits = value !== 0 && Math.abs(value) < 100 ? 1 : 0;
  const text = value.toLocaleString("en-US", { maximumFractionDigits: digits });
  return unit ? `${text}${unit === "%" ? "" : " "}${unit}` : text;
}
