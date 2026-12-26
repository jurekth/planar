import {
  announcements,
  dateKey,
  moveDay,
  notifications,
  place,
  startOf,
  type Noticed,
  type Notification,
  type NotificationRead,
} from "@newfront/domain";
import {
  CalendarIcon,
  ConnectionsIcon,
  PeopleIcon,
  TodoIcon,
} from "@newfront/ui/components/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { dayDate, shortDate } from "./days";
import type { Target } from "./destinations";
import { brief, timeRange, useEvents } from "./events";
import { useHealth } from "./health";
import { useNow } from "./now";
import { orpc, platform } from "./orpc";
import { usePeople } from "./people";
import { useTodos } from "./todos";
import { useProductWorkspace } from "./workspace";

const dayName = (day: string) => shortDate.format(dayDate(day));
function nearDay(day: string, today: string) {
  if (day === today) return "Today";
  if (day === moveDay(today, 1)) return "Tomorrow";
  if (day === moveDay(today, -1)) return "Yesterday";
  return dayName(day);
}

type Description = {
  icon: typeof TodoIcon;
  title: string;
  detail: string;
  /** What it opens. */
  target: Target;
};
/** How a notification reads at `now`. */
export function describe(item: Notification, now: number): Description {
  const today = place(now).day;
  switch (item.kind) {
    case "event": {
      const { content } = item.event;
      const wait = startOf({ ...content, day: item.day }) - now;
      return {
        icon: CalendarIcon,
        title: content.title,
        detail: content.allDay
          ? "All day"
          : `${wait > 0 ? `In ${wait} min` : "Now"} · ${timeRange(content)}`,
        target: { to: "/calendar", day: item.day },
      };
    }
    case "todo":
      return {
        icon: TodoIcon,
        title: item.todo.content.title,
        detail:
          item.due === today
            ? "Due today"
            : `Overdue since ${dayName(item.due)}`,
        target: { to: "/todo", item: item.todo.id },
      };
    case "birthday":
      return {
        icon: PeopleIcon,
        title: `${item.person.content.name}’s birthday`,
        detail:
          nearDay(item.day, today) +
          (item.age === null
            ? ""
            : ` · ${item.day < today ? "turned" : "turns"} ${item.age}`),
        target: { to: "/people", item: item.person.id },
      };
    case "sync":
      return {
        icon: ConnectionsIcon,
        title: "Google Health is out of date",
        detail: `Last synced ${dayName(item.synced)}`,
        target: { to: "/connections" },
      };
  }
}

/** When what concerns a whole day is brought up, rather than at midnight. */
const morning = 9 * 60;
/** How far ahead reminders are planned. Opening the app plans them again. */
const reminderDays = 30;
/** A phone lets an app plan only so many. */
const maxReminders = 100;
export type Reminder = Pick<Description, "title" | "detail" | "target"> &
  NotificationRead & {
    /** When to show it, in wall-clock minutes since 1970. */
    at: number;
  };
/** What to announce after `now` while the app is closed, soonest first. */
export function reminders(
  noticed: Noticed,
  read: string[],
  now: number,
): Reminder[] {
  const seen = new Set(read);
  return announcements(noticed, now, moveDay(place(now).day, reminderDays))
    .map((item) => {
      const timed = item.kind === "event" && !item.event.content.allDay;
      const at = timed ? item.at : item.at + morning;
      const { title, detail, target } = describe(item, at);
      return {
        key: item.key,
        until: item.until,
        at,
        title,
        // It may arrive a little late, so it doesn't count the minutes.
        detail: timed ? timeRange(item.event.content) : detail,
        target,
      };
    })
    .filter(({ key, at }) => at > now && !seen.has(key))
    .sort((a, b) => a.at - b.at)
    .slice(0, maxReminders);
}

function useRead() {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const options = orpc.notifications.read.queryOptions({
    input: { workspaceId },
  });
  const read = useQuery(options);
  const save = useMutation(
    orpc.notifications.markRead.mutationOptions({
      networkMode: "always",
      onMutate: async ({ items }) => {
        await cache.cancelQueries({ queryKey: options.queryKey });
        cache.setQueryData(options.queryKey, (keys) => [
          ...(keys ?? []),
          ...items.map(({ key }) => key),
        ]);
      },
      onError: () => cache.invalidateQueries({ queryKey: options.queryKey }),
    }),
  );
  return {
    read,
    failed: save.isError,
    mark: (items: Notification[]) => {
      if (items.length)
        save.mutate({
          workspaceId,
          items: items.map(({ key, until }) => ({ key, until })),
        });
    },
  };
}

/** Everything that deserves attention now. Used once, by the bell. */
export function useNotifications(
  /** Whether the system announced it already, so it isn't said twice. */
  announced: (item: Notification) => boolean = () => false,
) {
  const now = useNow();
  const events = useEvents();
  const todos = useTodos();
  const people = usePeople();
  const health = useHealth();
  const { read, mark, failed } = useRead();
  const queries = [events, todos, people, health, read];
  const connection = health.data?.connection;
  const synced =
    connection?.provider === "google"
      ? dateKey(new Date(connection.syncedAt))
      : null;
  const noticed = useMemo(
    () =>
      events.data && todos.data && people.data && health.data
        ? {
            events: events.data,
            todos: todos.data,
            people: people.data,
            synced,
          }
        : null,
    [events.data, todos.data, people.data, health.data, synced],
  );
  const items = useMemo(
    () => (noticed && read.data ? notifications(noticed, now) : null),
    [noticed, read.data, now],
  );
  const seen = new Set(read.data);
  const unread = items?.filter(({ key }) => !seen.has(key)) ?? [];

  const before = useRef<{ keys: Set<string>; now: number } | null>(null);
  useEffect(() => {
    if (!items) return;
    const last = before.current;
    before.current = { keys: new Set(items.map(({ key }) => key)), now };
    if (!last) return;
    const added = unread.filter(({ key }) => !last.keys.has(key));
    // Those due earlier appeared through an edit, which the user just made.
    mark(added.filter(({ at }) => at <= last.now));
    for (const item of added)
      if (item.at > last.now && item.kind === "event" && !announced(item)) {
        const { title, allDay, minute } = item.event.content;
        if (!allDay) platform.remind(`${title} at ${brief(minute)}`);
      }
    // Only a change to what is shown can add something.
  }, [items, now]);

  return {
    now,
    items,
    unread,
    mark,
    /** What they follow from, once it is loaded. */
    noticed,
    /** The keys of those read, once they are loaded. */
    read: read.data,
    /** Reading them couldn't be saved. */
    unsaved: failed,
    error: queries.find((query) => query.isError && !query.data)?.error,
    retry: () => {
      for (const query of queries) if (query.isError) void query.refetch();
    },
  };
}
