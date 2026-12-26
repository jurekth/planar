import {
  addMonths,
  dayMinutes,
  monthDays,
  moveDay,
  weekStart,
  type EventContent,
  type EventScope,
  type EventSpan,
  type Todo,
} from "@newfront/domain";
import { useState } from "react";
import { dayDate, dayRange, namedDay, todayKey } from "./days";
import {
  eventTitle,
  newOccurrence,
  useSaveEvent,
  type Occurrence,
} from "./events";
import { platform } from "./orpc";
import { saveProblem, useSaveTodo } from "./todos";

export const calendarViews = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
] as const;
export type CalendarView = (typeof calendarViews)[number]["value"];

const datedDay = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});
const monthName = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});
const sameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7);

/** The days a view shows around the day it is on. */
function daysOf(view: CalendarView, day: string) {
  if (view === "day") return [day];
  if (view === "month") return monthDays(day);
  const start = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => moveDay(start, i));
}

/** What a view shows and is called, and where its controls lead. */
export function calendarPage(view: CalendarView, day: string) {
  const today = todayKey();
  const days = daysOf(view, day);
  /** A month stands on today while it holds it. */
  const settle = (picked: string) =>
    view === "month" && sameMonth(picked, today) ? today : picked;
  return {
    days,
    title:
      view === "day"
        ? (day.slice(0, 4) === today.slice(0, 4) ? namedDay : datedDay).format(
            dayDate(day),
          )
        : view === "month"
          ? monthName.format(dayDate(day))
          : `${dayRange(days[0]!, days[6]!)}, ${days[6]!.slice(0, 4)}`,
    showsToday: view === "month" ? sameMonth(day, today) : days.includes(today),
    settle,
    /** The day to be on after the period before or after. */
    step: (direction: 1 | -1) =>
      view === "month"
        ? settle(addMonths(day, direction))
        : moveDay(day, direction * days.length),
  };
}

/** An hour from 9 AM, or from the next full one later today. */
export function suggestedSpan(day: string, now: number): EventSpan {
  const morning = 9 * 60;
  const next = Math.ceil((now % dayMinutes) / 60) * 60;
  return {
    day,
    minute:
      day === todayKey()
        ? Math.min(Math.max(next, morning), dayMinutes - 60)
        : morning,
    length: 60,
    allDay: false,
  };
}

export const scopeLabels: Record<EventScope, string> = {
  one: "This event",
  following: "This and following events",
  all: "All events",
};
/** The parts of a repeating event that a change can apply to. */
function scopesOf({ event, day }: Occurrence, next: EventContent | null) {
  const repeats = event?.content.repeat;
  const scopes: EventScope[] = [];
  // A new rule can't apply to a single day.
  if (
    !next ||
    (next.repeat?.every === repeats?.every &&
      next.repeat?.until === repeats?.until)
  )
    scopes.push("one");
  if (day !== event?.content.day) scopes.push("following");
  scopes.push("all");
  return scopes;
}

type Question =
  | { kind: "discard" }
  /** Which of a repeating event's days to change, or to delete for null. */
  | { kind: "scope"; next: EventContent | null };

/**
 * Writing, moving and deleting what the calendar shows, with what is asked on
 * the way.
 */
export function useCalendarEditing() {
  const save = useSaveEvent();
  const saveTodo = useSaveTodo();
  const [todo, setTodo] = useState<Todo>();
  const [todoError, setTodoError] = useState<string | null>(null);
  /** The event being written, dragged or saved, drawn in place of its saved version. */
  const [active, setActive] = useState<Occurrence | null>(null);
  /** The event as it was when its editor opened. */
  const [opened, setOpened] = useState<Occurrence | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);

  function open(item: Occurrence) {
    save.reset();
    setTodoError(null);
    if (item.todo) return setTodo(item.todo);
    setActive(item);
    setOpened(item);
  }
  function close() {
    save.reset();
    setActive(null);
    setOpened(null);
    setQuestion(null);
  }
  function write(
    item: Occurrence,
    next: EventContent | null,
    scope?: EventScope,
  ) {
    void save.write(item, next, scope).then(
      (undo) => {
        close();
        // What the editor saved was meant. A drag or a delete can be a slip.
        if (!next) platform.undoable(`${eventTitle(item)} deleted`, undo);
        else if (!opened) platform.undoable(`${eventTitle(item)} moved`, undo);
      },
      () => {
        // The editor or question stays open with the error. A drag goes back.
        if (!opened && !question) setActive(null);
      },
    );
  }
  /** Saves at once, or asks first which of a repeating event's days to change. */
  function commit(item: Occurrence, next: EventContent | null) {
    if (item.event?.content.repeat) setQuestion({ kind: "scope", next });
    else write(item, next);
  }
  function changeTodo(todo: Todo, part: Partial<Todo["content"]>) {
    setTodoError(null);
    saveTodo(todo.id, todo, { ...todo.content, ...part }).catch((problem) =>
      setTodoError(saveProblem(problem)),
    );
  }
  function reschedule(todo: Todo, due: string) {
    setActive(null);
    if (due !== todo.content.due) changeTodo(todo, { due });
  }
  return {
    todo,
    /** Completes a todo, or opens it again. */
    checkTodo: (todo: Todo) =>
      changeTodo(todo, { done: todo.content.done ? null : todayKey() }),
    closeTodo: () => setTodo(undefined),
    active,
    opened,
    /** Holds the scopes to choose from, where that is asked. */
    question:
      question?.kind === "scope"
        ? {
            ...question,
            scopes: active ? scopesOf(active, question.next) : [],
          }
        : question,
    pending: save.pending,
    error: save.error,
    /** What went wrong after a drag, which has no editor to say it. */
    dragErrors: [opened || question ? null : save.error, todoError].filter(
      (error) => error !== null,
    ),
    /** Something is being written, so the grid can't be used. */
    busy: !!active && !!(opened || question || save.pending),
    open,
    create: (span: EventSpan) => open(newOccurrence(span)),
    /** Shows an event as it is dragged, or for null as it was. */
    preview: setActive,
    /** Ends a drag. */
    drop(item: Occurrence) {
      save.reset();
      const { content } = item;
      if (item.todo) return reschedule(item.todo, content.day);
      if (!item.event) return open(item);
      const { day, minute, length, allDay, repeat } = item.event.content;
      const same =
        content.day === (repeat ? item.day : day) &&
        content.minute === minute &&
        content.length === length &&
        content.allDay === allDay;
      if (same) return setActive(null);
      setActive(item);
      commit(item, content);
    },
    change: (content: EventContent) =>
      active && setActive({ ...active, content }),
    submit: (content: EventContent) => active && commit(active, content),
    /** Deletes the opened event, or asks which days of a repeating one. */
    remove() {
      save.reset();
      if (active) commit(active, null);
    },
    /** Closes the editor, or asks first if there are changes to lose. */
    requestClose() {
      if (save.pending || !active || !opened) return;
      const changed =
        JSON.stringify(active.content) !== JSON.stringify(opened.content);
      const empty =
        !active.event && !active.content.title && !active.content.notes;
      if (changed && !empty) setQuestion({ kind: "discard" });
      else close();
    },
    /** Answers yes to discarding, or names the days to change. */
    answer(scope?: EventScope) {
      if (!active || !question) return;
      if (question.kind === "discard") close();
      else write(active, question.next, scope);
    },
    /** Leaves the question, back to the editor if it was asked from there. */
    dismiss: () => (opened ? setQuestion(null) : close()),
  };
}
