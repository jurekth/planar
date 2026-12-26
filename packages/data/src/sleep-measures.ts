import { bedtime, type Night } from "@newfront/domain";
import {
  BedIcon,
  DeepSleepIcon,
  DreamIcon,
  MoonIcon,
  ScoreIcon,
  SunriseIcon,
} from "@newfront/ui/components/icons";
import { wakeUp } from "./night";
import { average, deviation, mean, recordedOf } from "./statistics";
import { change, clock, time, whole, type Format, type Series } from "./vitals";

export type SleepMeasure = {
  label: string;
  /** What one night has, where the label names the average. */
  measure: string;
  series: Series;
  icon: typeof MoonIcon;
  of: (r: Night) => number | null;
  format: Format;
  /** Times of day read better by how much they vary than by their change. */
  varies?: boolean;
  /** An amount measured from zero. */
  bars?: boolean;
};
export const sleepMeasures: SleepMeasure[] = [
  {
    label: "Asleep",
    measure: "Time asleep",
    series: "sleepMinutes",
    icon: MoonIcon,
    of: (r) => r.sleepMinutes,
    format: time,
    bars: true,
  },
  {
    label: "Score",
    measure: "Sleep score",
    series: "sleepScore",
    icon: ScoreIcon,
    of: (r) => r.sleep?.total ?? null,
    format: whole(),
  },
  {
    label: "Deep",
    measure: "Deep sleep",
    series: "deepMinutes",
    icon: DeepSleepIcon,
    of: (r) => r.deepMinutes,
    format: time,
    bars: true,
  },
  {
    label: "REM",
    measure: "REM sleep",
    series: "remMinutes",
    icon: DreamIcon,
    of: (r) => r.remMinutes,
    format: time,
    bars: true,
  },
  {
    label: "Bedtime",
    measure: "Bedtime",
    series: "bedtimeMinutes",
    icon: BedIcon,
    of: bedtime,
    format: clock,
    varies: true,
  },
  {
    label: "Wake-up",
    measure: "Wake-up",
    series: "bedtimeMinutes",
    icon: SunriseIcon,
    of: wakeUp,
    format: clock,
    varies: true,
  },
];

/** What a card says of the nights shown, against the same number before them. */
export function sleepFigure(
  { of, format, varies }: SleepMeasure,
  nights: Night[],
  previous: Night[],
) {
  const values = recordedOf(nights, of);
  const before = recordedOf(previous, of);
  return {
    values,
    value: average(values, format),
    note: !values.length
      ? undefined
      : varies
        ? `±${time(deviation(values))}`
        : before.length
          ? change(mean(values), mean(before), format)
          : undefined,
    against: varies ? "from night to night" : "compared with the days before",
  };
}
