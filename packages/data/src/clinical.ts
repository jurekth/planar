import {
  commonTests,
  stepFor,
  type ClinicalContent,
  type DayRecord,
  type TestDefinition,
} from "@newfront/domain";
import { useState } from "react";
import { offsetDay, todayKey } from "./days";
import { useRecords } from "./records";

export type Result = DayRecord<ClinicalContent>;
type Range = Pick<TestDefinition, "low" | "high">;
type Scale = { from: number; to: number };

/** Results show every digit that was reported. */
export function resultAmount(value: number, unit = "") {
  const text = value.toLocaleString("en-US", { maximumFractionDigits: 6 });
  return unit ? `${text}${unit === "%" ? "" : " "}${unit}` : text;
}
/** Results compare only within one test and unit. */
export const testKey = (test: { name: string; unit: string }) =>
  test.name.toLowerCase() + "|" + test.unit;

/** How a value compares with its range, or null without one. */
export function rangeStatus({ value, low, high }: Range & { value: number }) {
  if (low === null && high === null) return null;
  if (low !== null && value < low)
    return { series: "outsideRange", label: "Low" } as const;
  if (high !== null && value > high)
    return { series: "outsideRange", label: "High" } as const;
  return { series: "inRange", label: "In range" } as const;
}
export function rangeText({ low, high, unit }: TestDefinition) {
  if (low !== null && high !== null)
    return `${resultAmount(low)}–${resultAmount(high, unit)}`;
  if (low !== null) return `≥ ${resultAmount(low, unit)}`;
  if (high !== null) return `≤ ${resultAmount(high, unit)}`;
  return "";
}

/** The scale around a range, with room on each closed side. */
function scaleOf({ low, high }: Range): Scale | null {
  if (low === null && high === null) return null;
  const margin =
    (low !== null && high !== null
      ? high - low
      : Math.abs((low ?? high)!) || 1) / 2;
  const from = (low ?? high! - 2 * margin) - (low === null ? 0 : margin);
  const to = (high ?? low! + 2 * margin) + (high === null ? 0 : margin);
  return { from, to };
}
const percent = (point: number, { from, to }: Scale) =>
  ((point - from) / (to - from || 1)) * 100;
/** Where the range lies on a scale, in percent. An open side runs to the edge. */
export const rangeBand = ({ low, high }: Range, scale: Scale) => ({
  start: low === null ? 0 : percent(low, scale),
  end: high === null ? 100 : percent(high, scale),
});
/** Where a value falls around its range, in percent, or null without a range. */
export function rangePlace(content: Range & { value: number }) {
  const scale = scaleOf(content);
  return (
    scale && {
      ...rangeBand(content, scale),
      at: Math.max(2, Math.min(98, percent(content.value, scale))),
    }
  );
}
/** A slider along a test's range, which stretches to a value outside it, in whole steps. */
export function resultScale(test: Range, guide: number | undefined) {
  const scale = scaleOf(test);
  if (!scale) return null;
  const step = stepFor((scale.to - scale.from) / 4, false);
  const from = Math.floor(Math.min(scale.from, guide ?? scale.from) / step);
  const to = Math.ceil(Math.max(scale.to, guide ?? scale.to) / step);
  return from < to ? { from: from * step, to: to * step, step } : null;
}

/** Every test's results. Records arrive latest first, so each list starts with the current one. */
export const resultsByTest = (records: Result[]) =>
  Map.groupBy(records, (r) => testKey(r.content));

/** Splits results into those in range and those outside. Without a range they are neither. */
export function inRange(latest: Result[]) {
  const ranged = latest.filter((r) => rangeStatus(r.content));
  const outside = ranged.filter(
    (r) => rangeStatus(r.content)!.series === "outsideRange",
  );
  return {
    of: ranged.length,
    within: ranged.length - outside.length,
    outside,
  };
}

export const historyPeriods = [
  { value: "90", label: "90d" },
  { value: "365", label: "1y" },
  { value: "all", label: "All" },
] as const;
export type HistoryPeriod = (typeof historyPeriods)[number]["value"];
/** One test's results within a period that ends with its latest, and its trend. */
export function resultHistory(results: Result[], period: HistoryPeriod) {
  const { content, day: latest } = results[0]!;
  const shown =
    period === "all"
      ? results
      : results.filter((r) => r.day >= offsetDay(latest, 1 - Number(period)));
  const byDay = new Map(
    shown.toReversed().map((r) => [r.day, r.content.value]),
  );
  return {
    shown,
    trend: {
      series: "neutral" as const,
      format: (value: number) => resultAmount(value, content.unit),
      span: "",
      range: {
        low: content.low,
        high: content.high,
        text: rangeText(content),
      },
      points: [...byDay].map(([day, value]) => ({ day, value })),
    },
    /** Whether a result is the one the trend shows for a day. */
    marks: (result: Result, day: string | undefined) =>
      result.day === day && result.content.value === byDay.get(day),
  };
}

/** The choice of a test that isn't listed. */
export const customTest = "custom";
const blank: TestDefinition = {
  name: "",
  group: "Other",
  unit: "",
  low: null,
  high: null,
};
/** A result being added or changed. */
export function useResultDraft(record: Result | null) {
  // Tests recorded before keep their own unit and range as the starting point.
  const known = new Map<string, Result>();
  for (const row of useRecords().data ?? [])
    if (row.content.kind === "clinical" && row.id !== record?.id) {
      const key = testKey(row.content);
      if (!known.has(key)) known.set(key, { ...row, content: row.content });
    }
  const names = new Set([...known.values()].map((r) => r.content.name));
  const tests = [
    ...[...known.values()].map((r) => r.content),
    ...commonTests.filter((t) => !names.has(t.name)),
  ].toSorted((a, b) => a.name.localeCompare(b.name));
  const [choice, setChoice] = useState("");
  const [test, setTest] = useState<TestDefinition>(record?.content ?? blank);
  const [value, setValue] = useState(record?.content.value);
  const [day, setDay] = useState(record?.day ?? todayKey());
  return {
    tests,
    choice,
    choose(next: string) {
      setChoice(next);
      const { name, group, unit, low, high } =
        tests.find((t) => testKey(t) === next) ?? blank;
      setTest({ name, group, unit, low, high });
      setValue(undefined);
    },
    test,
    change: (part: Partial<TestDefinition>) => setTest({ ...test, ...part }),
    value,
    setValue,
    day,
    setDay,
    /** The latest other result of the same test. */
    last: known.get(testKey(test)),
    /** Whether there is a test to give a result for. */
    ready: !!record || !!choice,
    /** The test is named by the user. */
    own: choice === customTest,
    reversed: test.low !== null && test.high !== null && test.low > test.high,
    /** What to save, or null while there is no value. */
    content: (): ClinicalContent | null =>
      value === undefined
        ? null
        : {
            kind: "clinical",
            name: test.name.trim(),
            group: test.group,
            unit: test.unit.trim(),
            low: test.low,
            high: test.high,
            value,
          },
  };
}
