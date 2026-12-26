import {
  type CalendarEvent,
  type EventContent,
  type EventSpan,
  type Todo,
  changeOccurrence,
  dayMinutes,
  dayNumber,
  daysCovered,
  endOf,
  moveDay,
  occurrences,
  place,
  startOf,
  type EventChange,
  type EventScope,
  type RepeatRule,
  type TodoRepeat,
} from "@newfront/domain";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dayDate, dayTitle, shortDate } from "./days";
import { orpc } from "./orpc";
import { clock } from "./vitals";
import { useProductWorkspace } from "./workspace";

export const eventTitle = ({ content }: Occurrence) =>
  content.title.trim() || "New event";

export function eventLabel(item: Occurrence) {
  const { day, allDay } = item.content;
  if (item.todo)
    return [
      eventTitle(item),
      dayTitle(day),
      item.todo.content.done ? "completed todo" : "todo",
    ].join(", ");
  const last = moveDay(day, daysCovered(item.content) - 1);
  return [
    eventTitle(item),
    allDay && last !== day
      ? `${dayTitle(day)} – ${dayTitle(last)}`
      : dayTitle(day),
    allDay ? "all day" : timeRange(item.content),
  ].join(", ");
}
export const repeatLabels: Record<RepeatRule | TodoRepeat, string> = {
  day: "Every day",
  weekday: "Every weekday",
  week: "Every week",
  "2 weeks": "Every 2 weeks",
  month: "Every month",
  "3 months": "Every 3 months",
  "6 months": "Every 6 months",
  year: "Every year",
};

/** One appearance of an event. A repeating event has many. */
export type Occurrence = {
  key: string;
  /** The saved event, or null while a new one is being written. */
  event: CalendarEvent | null;
  /** Set for a todo, which stands on the day it is due. */
  todo?: Todo;
  /** The day the saved event starts on here. `content` may have moved from it. */
  day: string;
  content: EventContent;
};

export const newKey = "new";

export function newOccurrence(span: EventSpan): Occurrence {
  return {
    key: newKey,
    event: null,
    day: span.day,
    content: {
      ...span,
      title: "",
      location: "",
      notes: "",
      color: "blue",
      repeat: null,
    },
  };
}

export const todoOccurrence = (todo: Todo, day: string): Occurrence => ({
  key: todo.id,
  event: null,
  todo,
  day,
  content: {
    day,
    minute: 0,
    length: dayMinutes,
    allDay: true,
    title: todo.content.title,
    location: "",
    notes: todo.content.notes,
    color: "gray",
    repeat: null,
  },
});

/** Shown as a bar across days. With times, a day also draws it as a block. */
export const isBar = (span: EventSpan) =>
  span.allDay || span.length >= dayMinutes;

/** Whether it is over. An open todo still matters after its day. */
export const isPast = ({ todo, content }: Occurrence, now: number) =>
  todo ? !!todo.content.done : endOf(content) <= now;

/** A day's events as a list, whole days first. */
export const listed = (items: Occurrence[]) =>
  items.toSorted(
    (a, b) =>
      Number(isBar(b.content)) - Number(isBar(a.content)) ||
      a.content.minute - b.content.minute,
  );
/** When an event of a list is. */
export const listedTime = ({ todo, content }: Occurrence) =>
  todo ? "Todo" : content.allDay ? "All day" : brief(content.minute);

/** What to show between two days, with `active` standing in for its saved version. */
export function occurrencesBetween(
  events: CalendarEvent[],
  todos: Todo[],
  from: string,
  through: string,
  active: Occurrence | null,
): Occurrence[] {
  const shown: Occurrence[] = events.flatMap((event) =>
    occurrences(event.content, from, through).map((day) => ({
      key: event.id + day,
      event,
      day,
      content: { ...event.content, day },
    })),
  );
  for (const todo of todos) {
    const { due } = todo.content;
    if (due && due >= from && due <= through)
      shown.push(todoOccurrence(todo, due));
  }
  if (!active) return shown;
  const { content } = active;
  // While its end is being typed, an event can briefly end before it starts.
  const span = { ...content, length: Math.max(content.length, 15) };
  return [
    ...shown.filter((item) => item.key !== active.key),
    ...(content.day <= through &&
    dayNumber(content.day) + daysCovered(span) > dayNumber(from)
      ? [{ ...active, content: span }]
      : []),
  ];
}

export type Bar = {
  item: Occurrence;
  /** First and last column, limited to the days shown. */
  from: number;
  to: number;
  lane: number;
};

/** Puts events across a row of days into lanes, longest first, so none overlap. */
export function lanes(
  items: Occurrence[],
  first: string,
  count: number,
): Bar[] {
  const start = dayNumber(first);
  const rank = (item: Occurrence) =>
    item.key === newKey ? 0 : item.todo ? 2 : isBar(item.content) ? 1 : 3;
  const taken: boolean[][] = [];
  return items
    .map((item) => {
      const from = dayNumber(item.content.day) - start;
      // A late night belongs to the day it starts on.
      const days = isBar(item.content) ? daysCovered(item.content) : 1;
      return { item, from, to: from + days - 1 };
    })
    .filter(({ from, to }) => to >= 0 && from < count)
    .sort(
      (a, b) =>
        rank(a.item) - rank(b.item) ||
        a.from - b.from ||
        b.to - a.to ||
        a.item.content.minute - b.item.content.minute ||
        a.item.key.localeCompare(b.item.key),
    )
    .map(({ item, ...range }) => {
      const from = Math.max(range.from, 0);
      const to = Math.min(range.to, count - 1);
      const columns = Array.from({ length: to - from + 1 }, (_, i) => from + i);
      let lane = 0;
      while (columns.some((column) => taken[lane]?.[column])) lane++;
      taken[lane] ??= [];
      for (const column of columns) taken[lane]![column] = true;
      return { item, from, to, lane };
    });
}

/** Whether a bar began before its first column, or runs on after its last. */
export const runsOver = (
  { item: { content }, from, to }: Bar,
  columns: string[],
) => ({
  before: content.day < columns[from]!,
  after: endOf(content) > (dayNumber(columns[to]!) + 1) * dayMinutes,
});

/** Keeps what fits in `room` lanes and counts the rest for each day. */
export function fit(bars: Bar[], count: number, room: number) {
  const hidden = new Set(bars.filter((bar) => bar.lane >= room));
  const more = () =>
    Array.from(
      { length: count },
      (_, column) =>
        [...hidden].filter((bar) => bar.from <= column && column <= bar.to)
          .length,
    );
  // A day that hides events gives its last lane to their count, which can hide
  // a bar that reaches into other days.
  for (let size = -1; size !== hidden.size;) {
    size = hidden.size;
    const counts = more();
    for (const bar of bars)
      if (
        bar.lane === room - 1 &&
        counts.slice(bar.from, bar.to + 1).some((n) => n > 0)
      )
        hidden.add(bar);
  }
  return { shown: bars.filter((bar) => !hidden.has(bar)), more: more() };
}

export type Block = {
  item: Occurrence;
  /** Minutes within the day. */
  from: number;
  to: number;
  /** Share of the day's width. */
  left: number;
  width: number;
  /** The event starts on this day, rather than running on from before. */
  starts: boolean;
  /** The event ends on this day, rather than running past midnight. */
  ends: boolean;
};

/** Short events still take this many minutes of height. */
export const shortest = 25;

/** An event that starts this much later leaves the title below it readable. */
const titleMinutes = 45;
/** How much of a longer event stays in sight left of one that lies on it. */
const indent = 0.12;

type Piece = Omit<Block, "left" | "width">;
const overlap = (a: Piece, b: Piece) => a.from < b.to && a.to > b.from;

/**
 * Places a day's timed events. One that starts well into another lies on it,
 * indented, so the longer one wraps around it from the left. Those that start
 * about together stand side by side. Later ones are drawn over earlier ones.
 */
export function blocks(items: Occurrence[], day: string): Block[] {
  const midnight = dayNumber(day) * dayMinutes;
  const pieces: Piece[] = items
    .filter(
      ({ content }) =>
        !content.allDay &&
        startOf(content) < midnight + dayMinutes &&
        endOf(content) > midnight,
    )
    .map((item) => {
      const end = endOf(item.content) - midnight;
      const from = Math.min(
        Math.max(startOf(item.content) - midnight, 0),
        dayMinutes - shortest,
      );
      return {
        item,
        from,
        to: Math.max(Math.min(end, dayMinutes), from + shortest),
        starts: startOf(item.content) >= midnight,
        ends: end <= dayMinutes,
      };
    })
    .sort(
      (a, b) =>
        a.from - b.from || b.to - a.to || a.item.key.localeCompare(b.item.key),
    );
  const groups: Piece[][] = [];
  for (const piece of pieces) {
    const group = groups.find((group) =>
      group.some(
        (other) =>
          overlap(other, piece) && piece.from - other.from < titleMinutes,
      ),
    );
    if (group) group.push(piece);
    else groups.push([piece]);
  }
  const placed: Block[] = [];
  for (const group of groups) {
    // The topmost event below the group is the one it lies on.
    const below = placed
      .filter((block) => group.some((piece) => overlap(block, piece)))
      .reduce<Block | null>(
        (top, block) => (top && top.left >= block.left ? top : block),
        null,
      );
    const left = below ? below.left + below.width * indent : 0;
    const room = below ? below.width * (1 - indent) : 1;
    const ends: number[] = [];
    const columns = group.map((piece) => {
      const free = ends.findIndex((end) => end <= piece.from);
      const column = free < 0 ? ends.length : free;
      ends[column] = piece.to;
      return column;
    });
    group.forEach((piece, i) => {
      // Widens over the columns to its right that are free at this time.
      const taken = columns.filter(
        (column, j) => column > columns[i]! && overlap(group[j]!, piece),
      );
      const reach = Math.min(ends.length, ...taken);
      placed.push({
        ...piece,
        left: left + (room * columns[i]!) / ends.length,
        width: (room * (reach - columns[i]!)) / ends.length,
      });
    });
  }
  return placed;
}

/** The all-day events of more than one day that cover a day. */
export const spansOver = (items: Occurrence[], day: string) =>
  items.filter(
    ({ content }) =>
      content.allDay &&
      daysCovered(content) > 1 &&
      content.day <= day &&
      dayNumber(day) < dayNumber(content.day) + daysCovered(content),
  );

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
/** "9 AM" on the hour and "9:30 AM" otherwise. */
export const brief = (minute: number) => clock(minute).replace(":00", "");

/** "9a" or "9:30a", for the narrow cells of a month. */
export const tiny = (minute: number) =>
  brief(minute).replace(" AM", "a").replace(" PM", "p");

export function timeRange(span: EventSpan) {
  const { minute, length } = span;
  const start = brief(minute);
  const end = brief(minute + length);
  if (length >= dayMinutes) {
    // A weekday is enough to tell the days of a week apart.
    const named = length < 7 * dayMinutes ? weekday : shortDate;
    const on = (day: string) => named.format(dayDate(day));
    return `${on(span.day)} ${start} – ${on(place(endOf(span)).day)} ${end}`;
  }
  // Says AM or PM once when both share it.
  return (
    (start.slice(-2) === end.slice(-2) ? start.slice(0, -3) : start) +
    " – " +
    end
  );
}

export function useEvents() {
  const { workspaceId } = useProductWorkspace();
  return useQuery(orpc.calendar.list.queryOptions({ input: { workspaceId } }));
}

export function useSaveEvent() {
  const { workspaceId } = useProductWorkspace();
  const cache = useQueryClient();
  const save = useMutation(
    orpc.calendar.save.mutationOptions({
      networkMode: "always",
      onSuccess: (_, { changes }) =>
        cache.setQueryData(
          orpc.calendar.list.queryKey({ input: { workspaceId } }),
          (events) =>
            events && [
              ...events.filter((e) => !changes.some(({ id }) => id === e.id)),
              ...changes.flatMap(({ id, version, next }) =>
                next ? [{ id, version, content: next }] : [],
              ),
            ],
        ),
      onError: () =>
        cache.invalidateQueries({ queryKey: orpc.calendar.list.key() }),
    }),
  );
  return {
    /** Saves an occurrence as `next`, or deletes it for null, and gives an undo. */
    async write(
      { event, day }: Occurrence,
      next: EventContent | null,
      scope: EventScope = "all",
    ) {
      const changes: EventChange[] = event
        ? changeOccurrence(event, day, next, scope)
        : [
            {
              id: crypto.randomUUID(),
              previous: null,
              version: crypto.randomUUID(),
              next,
            },
          ];
      const before = cache.getQueryData(
        orpc.calendar.list.queryKey({ input: { workspaceId } }),
      );
      await save.mutateAsync({ workspaceId, changes });
      /** Takes the change back. A failure is reported as `error`. */
      return () =>
        save.mutate({
          workspaceId,
          changes: changes.map(({ id, version, next }) => ({
            id,
            previous: next && version,
            version: crypto.randomUUID(),
            next: before?.find((event) => event.id === id)?.content ?? null,
          })),
        });
    },
    pending: save.isPending,
    error: !save.isError
      ? null
      : "code" in save.error && save.error.code === "CONFLICT"
        ? save.error.message
        : "Couldn’t save. Check your connection and try again.",
    reset: save.reset,
  };
}
