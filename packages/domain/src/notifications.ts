import { z } from "zod";
import {
  dayMinutes,
  dayNumber,
  endOf,
  moveDay,
  occurrences,
  place,
  startOf,
  type CalendarEvent,
} from "./calendar";
import { nextBirthday, type Person } from "./people";
import type { Todo } from "./todos";

/** Marks a notification as read. */
export const notificationRead = z.object({
  key: z.string().min(1).max(120),
  /** The last day the notification can appear, after which this is forgotten. */
  until: z.iso.date().nullable(),
});
export type NotificationRead = z.infer<typeof notificationRead>;
export type Notification = NotificationRead & {
  /** When it appears, in wall-clock minutes since 1970. */
  at: number;
} & (
    | { kind: "event"; event: CalendarEvent; day: string }
    | { kind: "todo"; todo: Todo; due: string }
    | { kind: "birthday"; person: Person; day: string; age: number | null }
    | { kind: "sync"; synced: string }
  );

/** Minutes before a timed event that it is announced. */
const eventLead = 15;
/** Days before a birthday that it is announced, and after it that it stays. */
const birthdayLead = 7;
const birthdayStay = 3;
/** Days without a sync before a connected source is out of date. */
const syncDays = 7;

const midnight = (day: string) => dayNumber(day) * dayMinutes;

export type Noticed = {
  events: CalendarEvent[];
  todos: Todo[];
  people: Person[];
  /** The day a connected health source last synced. */
  synced: string | null;
};
/**
 * What still applies at `now`, in wall-clock minutes since 1970, and what is
 * announced from then through the day `through`. It follows from the data, so
 * completing a todo also removes its notification. A key names one announcement:
 * a new date brings a new one.
 */
export function announcements(
  { events, todos, people, synced }: Noticed,
  now: number,
  through: string,
): Notification[] {
  const today = place(now).day;
  const found: Notification[] = [];
  for (const event of events)
    // An event just after midnight is announced the evening before.
    for (const day of occurrences(event.content, today, moveDay(through, 1))) {
      const span = { ...event.content, day };
      const at = startOf(span) - (span.allDay ? 0 : eventLead);
      if (endOf(span) > now)
        found.push({
          kind: "event",
          key: `event:${event.id}:${startOf(span)}`,
          at,
          until: place(endOf(span)).day,
          event,
          day,
        });
    }
  for (const todo of todos) {
    const { due, done } = todo.content;
    if (due && !done)
      found.push({
        kind: "todo",
        key: `todo:${todo.id}:${due}`,
        at: midnight(due),
        until: null,
        todo,
        due,
      });
  }
  for (const person of people) {
    if (!person.content.birthday) continue;
    const { day, age } = nextBirthday(
      person.content.birthday,
      moveDay(today, -birthdayStay),
    );
    // Birth itself isn't a birthday.
    if (age !== null && age < 1) continue;
    const key = `birthday:${person.id}:${day}`;
    if (day > today)
      found.push({
        kind: "birthday",
        key: `${key}:early`,
        at: midnight(moveDay(day, -birthdayLead)),
        until: day,
        person,
        day,
        age,
      });
    found.push({
      kind: "birthday",
      key,
      at: midnight(day),
      until: moveDay(day, birthdayStay),
      person,
      day,
      age,
    });
  }
  if (synced)
    found.push({
      kind: "sync",
      key: `sync:${synced}`,
      at: midnight(moveDay(synced, syncDays)),
      until: null,
      synced,
    });
  const end = midnight(moveDay(through, 1));
  return found.filter(({ at }) => at < end);
}

/** What deserves attention at `now`, newest first. */
export const notifications = (noticed: Noticed, now: number) =>
  announcements(noticed, now, place(now).day)
    .filter(({ at }) => at <= now)
    .sort((a, b) => b.at - a.at || a.key.localeCompare(b.key));
