import { dateKey, moveDay, weekStart } from "@newfront/domain";

export const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

export const fullDate = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
});
export const dayDate = (day: string) => new Date(day + "T12:00:00");

export const todayKey = () => dateKey(new Date());

export function offsetDay(day: string, offset: number) {
  const date = dayDate(day);
  date.setDate(date.getDate() + offset);
  return dateKey(date);
}

export const formatDay = (day: string) => fullDate.format(dayDate(day));

export const namedDay = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});

/** A day as a heading, relative where that is clearer. */
export function dayTitle(day: string) {
  const today = todayKey();
  if (day === today) return "Today";
  if (day === offsetDay(today, -1)) return "Yesterday";
  return day.slice(0, 4) === today.slice(0, 4)
    ? namedDay.format(dayDate(day))
    : formatDay(day);
}

/** The days from one to another, without their year. */
export function dayRange(start: string, end: string) {
  const [from, to] = [dayDate(start), dayDate(end)];
  return start.slice(0, 7) === end.slice(0, 7)
    ? `${shortDate.format(from)} – ${to.getDate()}`
    : `${shortDate.format(from)} – ${shortDate.format(to)}`;
}
/** A week as a heading, by its Monday. */
export function weekTitle(start: string, today: string) {
  const current = weekStart(today);
  if (start === current) return "This week";
  if (start === moveDay(current, -7)) return "Last week";
  const end = moveDay(start, 6);
  const days = dayRange(start, end);
  return end.slice(0, 4) === today.slice(0, 4)
    ? days
    : `${days}, ${end.slice(0, 4)}`;
}

/** The last `count` days through `day`, oldest first. */
export const daysThrough = (day: string, count: number) =>
  Array.from({ length: count }, (_, i) => offsetDay(day, i + 1 - count));

/** A day as a short aside, by its date unless given another way to name it. */
export function dayNote(day: string, named = shortDate) {
  const title = dayTitle(day);
  return title === "Today" || title === "Yesterday"
    ? title
    : named.format(dayDate(day));
}
export const nearDay = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

export const farDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** A due date, relative where that is clearer. */
export function dayLabel(day: string) {
  const today = todayKey();
  if (day === offsetDay(today, 1)) return "Tomorrow";
  if (day === today || day === offsetDay(today, -1)) return dayTitle(day);
  return (day.slice(0, 4) === today.slice(0, 4) ? nearDay : farDay).format(
    dayDate(day),
  );
}
/** The dashboard's heading. */
export const longDay = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});
