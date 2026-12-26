import { z } from "zod";
import { changeOf } from "./changes";
import { itemColors } from "./values";

export const dayMinutes = 1440;
const dayMs = 86_400_000;
/** Days since 1970, so spans and repeats are plain arithmetic without time zones. */
export const dayNumber = (day: string) => Date.parse(day) / dayMs;
/** The calendar day a moment falls on where the device is. */
export function dateKey(date: Date) {
  return [
    date.getFullYear().toString().padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
export const dayFromNumber = (number: number) =>
  new Date(number * dayMs).toISOString().slice(0, 10);
export const moveDay = (day: string, days: number) =>
  dayFromNumber(dayNumber(day) + days);
/** 0 for Monday through 6 for Sunday. Day 0 was a Thursday. */
export const weekdayOf = (day: string) => (((dayNumber(day) + 3) % 7) + 7) % 7;

/** The Monday on or before a day. */
export const weekStart = (day: string) => moveDay(day, -weekdayOf(day));
/** The first day of the month that is `months` away. */
export function addMonths(day: string, months: number) {
  const index =
    Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + months;
  return [
    String(Math.floor(index / 12)).padStart(4, "0"),
    String((index % 12) + 1).padStart(2, "0"),
    "01",
  ].join("-");
}
/** The same date in another month, or that month's last day. */
export function moveMonths(day: string, months: number) {
  const last = moveDay(addMonths(day, months + 1), -1);
  const same = last.slice(0, 8) + day.slice(8);
  return same < last ? same : last;
}
/** The whole weeks, from Monday, that hold a month. */
export function monthDays(day: string) {
  const start = weekStart(addMonths(day, 0));
  const end = moveDay(weekStart(moveDay(addMonths(day, 1), -1)), 6);
  return Array.from({ length: dayNumber(end) - dayNumber(start) + 1 }, (_, i) =>
    moveDay(start, i),
  );
}

/**
 * When an event happens, in wall-clock time: it starts `minute` minutes into
 * `day` and lasts `length` minutes. An all-day event covers whole days.
 */
const span = z.object({
  day: z.iso.date().refine((day) => day >= "1900-01-01" && day < "2200-01-01"),
  minute: z
    .int()
    .min(0)
    .max(dayMinutes - 1),
  length: z
    .int()
    .min(1)
    .max(366 * dayMinutes),
  allDay: z.boolean(),
});
export type EventSpan = z.infer<typeof span>;
/** Minutes since 1970 on the wall clock, which makes moves plain arithmetic. */
export const startOf = (span: EventSpan) =>
  dayNumber(span.day) * dayMinutes + span.minute;
export const endOf = (span: EventSpan) => startOf(span) + span.length;
/** The day and minute of a point in time. */
export function place(point: number) {
  const number = Math.floor(point / dayMinutes);
  return { day: dayFromNumber(number), minute: point - number * dayMinutes };
}
export const repeatRules = [
  "day",
  "weekday",
  "week",
  "2 weeks",
  "month",
  "year",
] as const;
export type RepeatRule = (typeof repeatRules)[number];
const repeat = z.object({
  every: z.enum(repeatRules),
  /** The last day it can start on. Null repeats without an end. */
  until: z.iso.date().nullable(),
  /** Days it would start on but doesn't. */
  skipped: z.array(z.iso.date()).max(1000),
});
export const eventContent = span
  .extend({
    title: z.string().trim().min(1).max(120),
    location: z.string().trim().max(200),
    notes: z.string().trim().max(5000),
    color: z.enum(itemColors),
    repeat: repeat.nullable(),
  })
  .refine(
    (e) => !e.allDay || (e.minute === 0 && e.length % dayMinutes === 0),
    "An all-day event covers whole days",
  )
  .refine(
    (e) => !e.repeat?.until || e.repeat.until >= e.day,
    "Repeating can't end before the first event",
  );
export type EventContent = z.infer<typeof eventContent>;
export const calendarEvent = z.object({
  id: z.uuid(),
  version: z.uuid(),
  content: eventContent,
});
export type CalendarEvent = z.infer<typeof calendarEvent>;
export const eventChange = changeOf(eventContent);
export type EventChange = z.infer<typeof eventChange>;

/** How many days an event touches. */
export const daysCovered = ({ minute, length }: EventSpan) =>
  Math.ceil((minute + length) / dayMinutes);

function startsOn({ day: first, repeat }: EventContent, day: string) {
  if (!repeat) return day === first;
  if (
    day < first ||
    (repeat.until && day > repeat.until) ||
    repeat.skipped.includes(day)
  )
    return false;
  if (day === first) return true;
  const passed = dayNumber(day) - dayNumber(first);
  switch (repeat.every) {
    case "day":
      return true;
    case "weekday":
      return weekdayOf(day) < 5;
    case "week":
      return passed % 7 === 0;
    case "2 weeks":
      return passed % 14 === 0;
    // Months without that date are left out.
    case "month":
      return day.slice(8) === first.slice(8);
    case "year":
      return day.slice(5) === first.slice(5);
  }
}
/** The days an event starts on that make it visible from `from` through `through`. */
export function occurrences(
  event: EventContent,
  from: string,
  through: string,
): string[] {
  const start = Math.max(
    dayNumber(event.day),
    dayNumber(from) - daysCovered(event) + 1,
  );
  const last = event.repeat ? (event.repeat.until ?? through) : event.day;
  const end = Math.min(dayNumber(last), dayNumber(through));
  const days: string[] = [];
  for (let number = start; number <= end; number++) {
    const day = dayFromNumber(number);
    if (startsOn(event, day)) days.push(day);
  }
  return days;
}

/** Which part of a repeating event a change applies to. */
export type EventScope = "one" | "following" | "all";
/**
 * The writes that change the occurrence of `event` on `day` to `next`, or delete
 * it for a null `next`. They only make sense applied together.
 */
export function changeOccurrence(
  event: CalendarEvent,
  day: string,
  next: EventContent | null,
  scope: EventScope,
): EventChange[] {
  const { id, version: previous, content } = event;
  const write = (next: EventContent | null): EventChange => ({
    id,
    previous,
    version: crypto.randomUUID(),
    next,
  });
  const create = (next: EventContent): EventChange => ({
    id: crypto.randomUUID(),
    previous: null,
    version: crypto.randomUUID(),
    next,
  });
  const series = content.repeat;
  if (!series) return [write(next)];
  // A series left without occurrences would be saved but never shown.
  const remaining = (repeat: NonNullable<EventContent["repeat"]>) => {
    const rest = { ...content, repeat };
    return write(
      repeat.until && !occurrences(rest, content.day, repeat.until).length
        ? null
        : rest,
    );
  };
  if (scope === "one")
    return [
      remaining({ ...series, skipped: [...series.skipped, day] }),
      ...(next ? [create({ ...next, repeat: null })] : []),
    ];
  const moved = next ? dayNumber(next.day) - dayNumber(day) : 0;
  /** `next` as a series, with the original's end and gaps moved along. */
  const shifted = (first: string): EventContent | null =>
    next &&
    (next.repeat
      ? {
          ...next,
          day: moveDay(first, moved),
          repeat: {
            every: next.repeat.every,
            until:
              next.repeat.until && next.repeat.until === series.until
                ? moveDay(series.until, moved)
                : next.repeat.until,
            skipped: series.skipped
              .filter((skipped) => skipped >= first)
              .map((skipped) => moveDay(skipped, moved)),
          },
        }
      : next);
  if (scope === "all" || day === content.day)
    return [write(shifted(content.day))];
  const later = shifted(day);
  return [
    remaining({
      ...series,
      until: moveDay(day, -1),
      skipped: series.skipped.filter((skipped) => skipped < day),
    }),
    ...(later ? [create(later)] : []),
  ];
}
