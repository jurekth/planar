/** How entries read and what an entry is offered. */
import type { Activity, Entries } from "./index";
import { duration } from "./figures";

export function quantity(item: Activity, value: number) {
  if (item.kind === "time") return duration(value);
  const text = value.toLocaleString("en-US", { maximumFractionDigits: 3 });
  return item.unit ? text + " " + item.unit : text;
}
export function display(item: Activity, value: number | undefined) {
  if (item.kind === "answer") return value ? "Yes" : "No";
  if (value === undefined) return "No entry";
  switch (item.kind) {
    case "rating":
      return value + " / 5";
    default:
      return quantity(item, value);
  }
}
/** Shade from 1 to 5, where 0 is no entry. */
export function level(item: Activity, value: number | undefined) {
  if (value === undefined) return 0;
  switch (item.kind) {
    case "answer":
      return 5;
    case "rating":
      return value;
    default:
      return value >= item.full! ? 5 : 1 + Math.floor((value * 4) / item.full!);
  }
}
/** One-press additions, sized to the activity's own scale. */
export function increments(item: Activity) {
  if (item.kind === "time") return [10, 20, 30, 60];
  const full = item.full!;
  if (full < 1) return [full];
  return [
    ...new Set([0.2, 0.5, 1].map((part) => Math.round(full * part) || 1)),
  ];
}

type Row = { day: string; totals: Entries };
/** The recorded days with one entry changed, or cleared by null. */
export function withEntry(
  rows: Row[],
  { day, id }: { day: string; id: Activity["id"] },
  value: number | null,
): Row[] {
  const totals = { ...rows.find((row) => row.day === day)?.totals };
  if (value === null) delete totals[id];
  else totals[id] = value;
  return [...rows.filter((row) => row.day !== day), { day, totals }];
}
