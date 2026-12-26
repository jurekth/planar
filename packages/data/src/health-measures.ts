import { dayNote } from "./days";
import { useDisplayPreference } from "./display-preference";
import { mean, recordedOf } from "./statistics";
import {
  change,
  scores,
  time,
  whole,
  type Format,
  type Series,
} from "./vitals";
import type { Score, ScoredReading } from "@newfront/domain";
import {
  ActivityIcon,
  DeepSleepIcon,
  DumbbellIcon,
  FlameIcon,
  GaugeIcon,
  HeartIcon,
  MoonIcon,
  StepsIcon,
  SunIcon,
  TimerIcon,
} from "@newfront/ui/components/icons";

export type Measure = {
  key: Series;
  label: string;
  icon: typeof ActivityIcon;
  format: Format;
  of: (r: ScoredReading) => number | null;
  /** An amount measured from zero. */
  bars?: boolean;
};
const scoreIcons = {
  sleepScore: MoonIcon,
  recovery: SunIcon,
  activityScore: DumbbellIcon,
};
export const scoreMeasures: Measure[] = scores.map(({ series, label, of }) => ({
  key: series,
  label: label + " score",
  icon: scoreIcons[series],
  format: whole(),
  of,
}));
export const vitals: Measure[] = [
  {
    key: "strain",
    label: "Strain",
    icon: FlameIcon,
    format: (value) => value.toFixed(1),
    of: (r) => r.strain,
    bars: true,
  },
  {
    key: "sleepMinutes",
    label: "Time asleep",
    icon: MoonIcon,
    format: time,
    of: (r) => r.sleepMinutes,
    bars: true,
  },
  {
    key: "restingHeartRate",
    label: "Resting HR",
    icon: HeartIcon,
    format: whole(" bpm"),
    of: (r) => r.restingHeartRate,
  },
  {
    key: "hrv",
    label: "HRV",
    icon: ActivityIcon,
    format: whole(" ms"),
    of: (r) => r.hrv,
  },
  {
    key: "stress",
    label: "Stress",
    icon: GaugeIcon,
    format: whole(),
    of: (r) => r.stress,
  },
  {
    key: "steps",
    label: "Steps",
    icon: StepsIcon,
    format: whole(),
    of: (r) => r.steps,
    bars: true,
  },
  {
    key: "activeMinutes",
    label: "Active time",
    icon: TimerIcon,
    format: time,
    of: (r) => r.activeMinutes,
    bars: true,
  },
  {
    key: "deepMinutes",
    label: "Deep sleep",
    icon: DeepSleepIcon,
    format: time,
    of: (r) => r.deepMinutes,
    bars: true,
  },
];

/** What the readings hold, with the measures pinned on this device first. */
export function useHealthMeasures(readings: ScoredReading[]) {
  const [pins, savePins] = useDisplayPreference("health-pins");
  const pinned = pins.split(",").filter(Boolean);
  // Sources differ in what they measure, so the rest is left out.
  const provided = (m: Measure) => readings.some((r) => m.of(r) !== null);
  const isPinned = ({ key }: Measure) => pinned.includes(key);
  const cards = vitals
    .filter(provided)
    .toSorted((a, b) => Number(isPinned(b)) - Number(isPinned(a)));
  return {
    cards,
    /** The scores and the cards. */
    all: [...scoreMeasures.filter(provided), ...cards],
    /** Only cards have a place to move to. */
    canPin: (m: Measure) => vitals.includes(m),
    isPinned,
    togglePin: (m: Measure) =>
      savePins(
        (isPinned(m)
          ? pinned.filter((key) => key !== m.key)
          : [...pinned, m.key]
        ).join(","),
      ),
  };
}
/** What a card says of a measure over the days shown, whose last reading is on `day`. */
export function healthFigure(
  { of, format }: Measure,
  recorded: ScoredReading[],
  day: string,
) {
  const values = recordedOf(recorded, of);
  const last = recorded.findLast((r) => of(r) !== null);
  const value = values.at(-1);
  return {
    values,
    value: value === undefined ? "—" : format(value),
    note:
      value === undefined
        ? undefined
        : last!.day === day
          ? change(value, mean(values), format)
          : dayNote(last!.day),
    against: last?.day === day ? "compared with the average" : undefined,
  };
}
/** The points of a score that has parts, as recovery comes from the source. */
export const scoreOf = (key: Series, r: ScoredReading): Score | null =>
  key === "sleepScore" ? r.sleep : key === "activityScore" ? r.activity : null;
