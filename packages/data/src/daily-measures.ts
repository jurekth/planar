import { daysThrough } from "./days";
import {
  nutrient,
  nutrientCards,
  nutrientSeries,
  total,
  type Meal,
} from "./nutrition";
import { amount, clock, time, whole, type Format, type Series } from "./vitals";
import {
  bedtime,
  dayNumber,
  isNight,
  type Activity,
  type DayRecord,
  type Entries,
  type NutrientId,
  type RecordContent,
  type ScoredReading,
} from "@newfront/domain";
import {
  ActivityIcon,
  BedIcon,
  SunIcon,
  TriggerIcon,
} from "@newfront/ui/components/icons";
import { activityIcon } from "./activity-icon";
import { vitals } from "./health-measures";
import { answered, doing, level, quantity, type Wording } from "./insight-text";

/** Areas of life, from what a person does to how they fare. */
export const areas = [
  "Habits",
  "Food",
  "Activity",
  "Sleep",
  "Body",
  "Mood",
] as const;
export type Area = (typeof areas)[number];
type Best = { name: string; unit?: string; least?: boolean };
/** Any measure with one value a day, whichever screen it comes from. */
export type DailyMeasure = {
  id: string;
  label: string;
  area: Area;
  /** A morning measure describes the night before, so it precedes the day's others. */
  settled: "morning" | "day";
  series: Series;
  icon: typeof ActivityIcon;
  format: Format;
  /** Yes (1) or No (0), where any day without a Yes since the first is a No. */
  answer?: boolean;
  wording: Wording;
  /** Words around its average in a summary: "You slept 7h a night". */
  usual?: [before: string, after: string];
  /** What its best day is called, where one is better than another. */
  best?: Best;
  days: Map<string, number>;
};

type Place = Pick<DailyMeasure, "area" | "settled" | "wording">;
const vitalPlaces: Partial<Record<Series, Place>> = {
  sleepMinutes: {
    area: "Sleep",
    settled: "morning",
    wording: doing("sleep longer", "sleep less"),
  },
  deepMinutes: {
    area: "Sleep",
    settled: "morning",
    wording: quantity("get", "deep sleep"),
  },
  restingHeartRate: {
    area: "Body",
    settled: "morning",
    wording: level("resting heart rate"),
  },
  hrv: { area: "Body", settled: "morning", wording: level("HRV") },
  stress: {
    area: "Body",
    settled: "day",
    wording: level("stress"),
  },
  steps: {
    area: "Activity",
    settled: "day",
    wording: doing("walk more", "walk less"),
  },
  activeMinutes: {
    area: "Activity",
    settled: "day",
    wording: doing("move more", "move less"),
  },
  strain: {
    area: "Activity",
    settled: "day",
    wording: level("strain"),
  },
};
/** Suggested activities that belong with measures from other sources. */
const activityAreas: Partial<Record<Activity["id"], Area>> = {
  Sleep: "Sleep",
  steps: "Activity",
  running: "Activity",
  gym: "Activity",
  climbing: "Activity",
  Exercise: "Activity",
  mood: "Mood",
  energy: "Mood",
};
/** Suggested activities logged by hand for what another source also measures. */
const sameAs: Partial<Record<Activity["id"], string>> = {
  Sleep: "sleepMinutes",
  steps: "steps",
};
const usual: Partial<Record<string, DailyMeasure["usual"]>> = {
  sleepMinutes: ["slept", "a night"],
  bedtime: ["went to bed around", ""],
  steps: ["walked", "steps a day"],
  mood: ["rated your mood", "out of 5"],
};
const best: Partial<Record<string, Best>> = {
  sleepMinutes: { name: "Longest night" },
  recovery: { name: "Best recovery" },
  stress: { name: "Calmest day", unit: "stress", least: true },
  steps: { name: "Most steps", unit: "steps" },
  activeMinutes: { name: "Most active" },
  running: { name: "Longest run" },
};
/** How suggested activities read. Others go by the name their owner gave them. */
const activityWordings: Partial<Record<Activity["id"], Wording>> = {
  Sleep: doing("sleep longer", "sleep less"),
  steps: doing("walk more", "walk less"),
  running: doing("run farther", "run less far"),
  mood: level("mood"),
  energy: level("energy"),
};
function activityWording({ id, kind, name }: Activity): Wording {
  const known = activityWordings[id];
  if (known) return known;
  switch (kind) {
    case "answer":
      return answered(name);
    case "rating":
      return level(name);
    case "time":
      return {
        ...quantity("spend", `time on ${name}`),
        ends: [`Less ${name}`, `More ${name}`],
      };
    case "count":
      return {
        ...quantity("log", name),
        ends: [`Less ${name}`, `More ${name}`],
      };
  }
}
/** Measures that a plainer one already sums up, so both would say the same twice. */
const summedUpBy: Record<string, string> = {
  hrv: "recovery",
  restingHeartRate: "recovery",
  deepMinutes: "sleepMinutes",
  strain: "activeMinutes",
};
const eaten: NutrientId[] = [
  "energy",
  "protein",
  "fiber",
  "sugar",
  "caffeine",
  "alcohol",
];
const rating: Format = (value) => value.toFixed(1);
const answerRate: Format = (value) => whole("%")(value * 100);
function activityFormat({ kind, unit }: Activity): Format {
  switch (kind) {
    case "time":
      return time;
    case "answer":
      return answerRate;
    case "rating":
      return rating;
    case "count":
      return (value) => amount(value, unit ?? "");
  }
}

/** Everything recorded, one series of days per measure. Measures without days are left out,
 * and so are those that repeat another: of two sources for the same thing, the one
 * with more days stays. */
export function dailyMeasures({
  readings,
  records,
  activities,
  rows,
  today,
}: {
  readings: ScoredReading[];
  records: DayRecord<RecordContent>[];
  activities: Activity[];
  rows: { day: string; totals: Entries }[];
  today: string;
}): DailyMeasure[] {
  const collect = (
    settled: DailyMeasure["settled"],
    values: Iterable<readonly [string, number | null | undefined]>,
  ) =>
    new Map(
      [...values].filter(
        (entry): entry is [string, number] =>
          entry[1] != null &&
          // The day is still under way, so its amounts are not final.
          (settled === "morning" ? entry[0] <= today : entry[0] < today),
      ),
    );
  const read = (
    settled: DailyMeasure["settled"],
    of: (r: ScoredReading) => number | null,
  ) =>
    collect(
      settled,
      readings.map((r) => [r.day, of(r)] as const),
    );
  const mealsByDay = Map.groupBy(
    records.filter((r): r is Meal => r.content.kind === "meal"),
    (meal) => meal.day,
  );
  const answers = (logged: (readonly [string, number | undefined])[]) => {
    const yes = new Set(logged.flatMap(([day, value]) => (value ? day : [])));
    const [first] = [...yes].toSorted();
    return first === undefined
      ? []
      : daysThrough(today, dayNumber(today) - dayNumber(first) + 1).map(
          (day) => [day, Number(yes.has(day))] as const,
        );
  };
  const measures: DailyMeasure[] = [
    ...vitals.flatMap((vital): DailyMeasure[] => {
      const place = vitalPlaces[vital.key];
      if (!place) return [];
      return [
        {
          ...vital,
          ...place,
          id: vital.key,
          series: vital.key,
          usual: usual[vital.key],
          best: best[vital.key],
          days: read(place.settled, vital.of),
        },
      ];
    }),
    {
      id: "bedtime",
      label: "Bedtime",
      area: "Sleep",
      settled: "morning",
      series: "bedtimeMinutes",
      icon: BedIcon,
      format: clock,
      wording: doing("go to bed later", "go to bed earlier"),
      usual: usual.bedtime,
      days: read("morning", (r) => (isNight(r) ? bedtime(r) : null)),
    },
    {
      id: "recovery",
      label: "Recovery",
      area: "Body",
      settled: "morning",
      series: "recovery",
      icon: SunIcon,
      format: whole(),
      wording: level("recovery"),
      best: best.recovery,
      days: read("morning", (r) => r.recovery),
    },
    ...eaten.map((id): DailyMeasure => {
      const { label, unit } = nutrient(id);
      return {
        id: "food-" + id,
        label: id === "energy" ? "Calories" : label,
        area: "Food",
        settled: "day",
        series: nutrientSeries(id),
        icon: nutrientCards.find((card) => card.id === id)?.icon ?? TriggerIcon,
        format: (value) => amount(value, unit),
        wording:
          id === "energy"
            ? doing("eat more", "eat less")
            : quantity("have", label.toLowerCase()),
        days: collect(
          "day",
          [...mealsByDay].map(([day, meals]) => [day, total(meals, id)]),
        ),
      };
    }),
    ...activities.map((item): DailyMeasure => {
      const area = activityAreas[item.id] ?? "Habits";
      const settled = area === "Sleep" ? "morning" : "day";
      const logged = rows.map(
        ({ day, totals }) => [day, totals[item.id]] as const,
      );
      const feeling = item.id === "mood" || item.id === "energy";
      return {
        id: "activity-" + item.id,
        label: item.name,
        area,
        settled,
        series: feeling ? (item.id as "mood" | "energy") : "neutral",
        icon: activityIcon(item),
        format: activityFormat(item),
        answer: item.kind === "answer",
        wording: activityWording(item),
        usual: usual[sameAs[item.id] ?? item.id],
        best: best[sameAs[item.id] ?? item.id],
        days: collect(
          settled,
          item.kind === "answer" ? answers(logged) : logged,
        ),
      };
    }),
  ];
  const days = new Map(measures.map(({ id, days }) => [id, days.size]));
  const repeated = new Set(
    activities.flatMap(({ id }) => {
      const other = sameAs[id];
      if (!other) return [];
      const own = "activity-" + id;
      return days.get(own)! > (days.get(other) ?? 0) ? other : own;
    }),
  );
  return measures.filter(
    (measure) =>
      measure.days.size > 0 &&
      !repeated.has(measure.id) &&
      !days.get(summedUpBy[measure.id] ?? ""),
  );
}
