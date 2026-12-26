import {
  type Entries,
  type Activity,
  increments,
  maxCount,
  minutesPerDay,
  quantity,
  roundAmount,
} from "@newfront/domain";

/** What saving a draft records. Zero is no entry. */
export const settle = (draft: number) => draft || null;
export type Day = {
  date: Date;
  key: string;
  /** Includes archived activities, whose history still counts. */
  values: Entries;
  /** Minutes taken by every duration. */
  total: number;
};

export type Cell = { day: Day; item: Activity };

/** The latest amount before a cell's day. `days` are newest first. */
export const recentAmount = (days: Day[], { day, item }: Cell) =>
  days
    .slice(days.findIndex(({ key }) => key === day.key) + 1)
    .map(({ values }) => values[item.id])
    .find((value) => value !== undefined);
/** What a duration or quantity can grow to on its day, and what to offer to add. */
export function amountsFor({ item, day }: Cell, recent: number | undefined) {
  const saved = day.values[item.id] ?? 0;
  const common = increments(item).slice(0, 3);
  return {
    // Durations share the 24 hours of their day.
    max: item.kind === "time" ? minutesPerDay - day.total + saved : maxCount,
    amounts:
      saved || !recent || common.includes(recent)
        ? common
        : [recent, ...common.slice(0, 2)],
  };
}

/** Activities as the user arranged them: `order` lists their IDs, new ones come last. */
export function inOrder(items: Activity[], order: string) {
  const positions = order.split(",");
  const rank = ({ id }: Activity) =>
    positions.includes(id) ? positions.indexOf(id) : Infinity;
  return items.toSorted((a, b) => rank(a) - rank(b));
}

export const plural = (n: number, word: string) =>
  `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

/** What one habit adds up to over `days`, short enough for a table. */
export function tally(days: Day[], item: Activity) {
  const values = days.flatMap(({ values }) => values[item.id] ?? []);
  if (!values.length) return "—";
  const total = roundAmount(values.reduce((sum, value) => sum + value, 0));
  switch (item.kind) {
    case "answer":
      return plural(total, "day");
    case "rating":
      return (total / values.length).toFixed(1) + " / 5";
    default:
      return quantity(item, total);
  }
}

const month = new Intl.DateTimeFormat("en-US", { month: "short" });
/** Days, newest first, as Monday–Sunday weeks from the oldest on. */
export function weeksOf(days: Day[]) {
  const ordered = days.toReversed();
  const offset = (ordered[0]!.date.getDay() + 6) % 7;
  const count = Math.ceil((offset + days.length) / 7);
  return Array.from({ length: count }, (_, week) => {
    const monday = ordered[week * 7 - offset]?.date;
    return {
      /** Named where a month begins, unless there is no room left for it. */
      month:
        monday && monday.getDate() <= 7 && week < count - 1
          ? month.format(monday)
          : null,
      /** From Monday. Days outside the period are missing. */
      days: Array.from({ length: 7 }, (_, i) => ordered[week * 7 + i - offset]),
    };
  });
}

export type Figure = readonly [
  label: string,
  value: string | number,
  unit?: string,
];

/** What one habit adds up to over `days`, newest first. */
export function summarize(
  days: Day[],
  item: Activity,
  /** Whether the newest day is still open, so that it can't end a streak yet. */
  open: boolean,
): Figure[] {
  const values = days.map((day) => day.values[item.id]);
  const recorded = values.filter((value) => value !== undefined);
  if (item.kind === "rating")
    return [
      ["Average", tally(days, item)],
      ["Days rated", recorded.length],
    ];
  let current: number | undefined;
  let run = 0;
  let longest = 0;
  values.forEach((value, i) => {
    if (value) longest = Math.max(longest, ++run);
    else if (i > 0 || !open) {
      current ??= run;
      run = 0;
    }
  });
  current ??= run;
  const unit = (count: number) => (count === 1 ? "day" : "days");
  const figures: Figure[] = [
    ["Days done", recorded.length],
    ["Current streak", current, unit(current)],
    ["Longest streak", longest, unit(longest)],
  ];
  return item.kind === "answer"
    ? figures
    : [["Total", tally(days, item)], ...figures];
}
