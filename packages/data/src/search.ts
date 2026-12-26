import {
  CalendarIcon,
  PeopleIcon,
  TodoIcon,
} from "@newfront/ui/components/icons";
import { occurrences, moveDay, type EventContent } from "@newfront/domain";
import { dayDate, formatDay, shortDate, todayKey } from "./days";
import { destinations, type Target } from "./destinations";
import { useEvents } from "./events";
import { birthdayLabel, usePeople } from "./people";
import { useTodos } from "./todos";

type SearchItem = {
  id: string;
  label: string;
  /** Matches a search without being shown. */
  text?: string;
  /** A short aside, such as a date. */
  detail?: string;
  group: string;
  icon: typeof TodoIcon;
  target: Target;
};

/** Names the year only when it isn't this one. */
const dayLabel = (day: string) =>
  day.slice(0, 4) === todayKey().slice(0, 4)
    ? shortDate.format(dayDate(day))
    : formatDay(day);
/** The next day an event starts on, or its first when none is near. */
function nextDay(event: EventContent) {
  const today = todayKey();
  return occurrences(event, today, moveDay(today, 366))[0] ?? event.day;
}

const pages: SearchItem[] = destinations.map(({ to, label, group, icon }) => ({
  id: to,
  label,
  group,
  icon,
  target: { to },
}));
/** Results of one group shown at a time. */
const groupLimit = 8;

/** Every screen, and once something is typed also what matches it. */
export function useSearch(query: string) {
  const todos = useTodos();
  const people = usePeople();
  const events = useEvents();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = (): SearchItem[] => [
    ...(todos.data ?? [])
      .toSorted((a, b) => Number(!!a.content.done) - Number(!!b.content.done))
      .map(({ id, content }) => ({
        id,
        label: content.title,
        text: [content.notes, ...content.subtodos.map((s) => s.title)].join(
          " ",
        ),
        detail: content.done
          ? "Done"
          : content.due
            ? dayLabel(content.due)
            : undefined,
        group: "Todos",
        icon: TodoIcon,
        target: { to: "/todo" as const, item: id },
      })),
    ...(people.data ?? []).map(({ id, content }) => ({
      id,
      label: content.name,
      text: [content.phone, content.email, content.notes].join(" "),
      detail: content.birthday ? birthdayLabel(content.birthday) : undefined,
      group: "People",
      icon: PeopleIcon,
      target: { to: "/people" as const, item: id },
    })),
    ...(events.data ?? []).map(({ id, content }) => {
      const day = nextDay(content);
      return {
        id,
        label: content.title,
        text: content.location + " " + content.notes,
        detail: dayLabel(day),
        group: "Events",
        icon: CalendarIcon,
        target: { to: "/calendar" as const, day },
      };
    }),
  ];
  const matches = words.length
    ? [...pages, ...found()].filter(({ label, text = "" }) => {
        const content = (label + " " + text).toLowerCase();
        return words.every((word) => content.includes(word));
      })
    : pages;
  return {
    groups: [...Map.groupBy(matches, ({ group }) => group)].map(
      ([title, items]) => ({
        title,
        items: words.length ? items.slice(0, groupLimit) : items,
      }),
    ),
    /** Says why results may be missing. */
    problem:
      words.length && [todos, people, events].some((q) => q.isError && !q.data)
        ? "Couldn’t search everything. Reopen to try again."
        : null,
  };
}
