import { z } from "zod";
import { dayNumber, moveDay, moveMonths, weekdayOf } from "./calendar";
import { changeOf } from "./changes";
import { projectPlace } from "./projects";

const day = z.iso
  .date()
  .refine((day) => day >= "1900-01-01" && day < "2200-01-01");
export const maxSubtodos = 100;
const subtodo = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  done: z.boolean(),
});
export type Subtodo = z.infer<typeof subtodo>;
export const todoRepeats = [
  "day",
  "weekday",
  "week",
  "2 weeks",
  "month",
  "3 months",
  "6 months",
  "year",
] as const;
export type TodoRepeat = (typeof todoRepeats)[number];
/** Most urgent first. */
export const todoUrgencies = ["high", "medium", "low"] as const;
export type TodoUrgency = (typeof todoUrgencies)[number];
const repeat = z.object({
  every: z.enum(todoRepeats),
  /** The due date it counts from. It keeps a 31st through shorter months. */
  from: day,
  /** The todo that took over when this one was completed, as it was created. */
  next: z.object({ id: z.uuid(), version: z.uuid() }).nullable(),
});
export const todoContent = z
  .object({
    title: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(5000),
    due: day.nullable(),
    urgency: z.enum(todoUrgencies).nullable(),
    project: projectPlace.nullable(),
    /** The day it was completed, or null while it is open. */
    done: day.nullable(),
    /** Smaller parts, in order. Checking them off leaves the todo itself open. */
    subtodos: z.array(subtodo).max(maxSubtodos),
    repeat: repeat.nullable(),
  })
  .refine((todo) => !todo.repeat || todo.due, "A repeating todo needs a date");
export type TodoContent = z.infer<typeof todoContent>;
export const todo = z.object({
  id: z.uuid(),
  version: z.uuid(),
  content: todoContent,
});
export type Todo = z.infer<typeof todo>;
export const todoChange = changeOf(todoContent);
export type TodoChange = z.infer<typeof todoChange>;

/** The first day after `after` that the schedule falls on. */
function dueAfter(
  { every, from }: { every: TodoRepeat; from: string },
  after: string,
) {
  const days = (step: number) => {
    const passed = dayNumber(after) - dayNumber(from);
    return moveDay(from, (Math.floor(passed / step) + 1) * step);
  };
  const months = (step: number) => {
    let count = step;
    while (moveMonths(from, count) <= after) count += step;
    return moveMonths(from, count);
  };
  switch (every) {
    case "day":
      return days(1);
    case "weekday": {
      const tomorrow = moveDay(after, 1);
      const weekday = weekdayOf(tomorrow);
      return weekday < 5 ? tomorrow : moveDay(tomorrow, 7 - weekday);
    }
    case "week":
      return days(7);
    case "2 weeks":
      return days(14);
    case "month":
      return months(1);
    case "3 months":
      return months(3);
    case "6 months":
      return months(6);
    case "year":
      return months(12);
  }
}

/**
 * The writes that turn `previous` into `next`, add a todo when there was none,
 * or delete it for a null `next`. They only make sense applied together.
 *
 * Completing a repeating todo keeps it as history and adds the next one, due
 * after both its own date and the day it was done, so missed ones don't pile up.
 * Reopening it takes the next one back, unless that was changed since: then it
 * carries the series and the reopened todo no longer repeats.
 */
export function changeTodo(
  id: string,
  previous: Todo | null,
  next: TodoContent | null,
  todos: Todo[],
): TodoChange[] {
  const write = (next: TodoContent | null): TodoChange => ({
    id,
    previous: previous?.version ?? null,
    version: crypto.randomUUID(),
    next,
  });
  if (!next) return [write(null)];
  const before = previous?.content;
  const { due, done } = next;
  if (!next.repeat || !due) return [write({ ...next, repeat: null })];
  // Moving the date moves the schedule along.
  const from = due === before?.due ? next.repeat.from : due;
  const repeat = { ...next.repeat, from };
  if (done && !before?.done) {
    const successor: TodoChange = {
      id: crypto.randomUUID(),
      previous: null,
      version: crypto.randomUUID(),
      next: {
        ...next,
        due: dueAfter(repeat, done > due ? done : due),
        done: null,
        subtodos: next.subtodos.map((part) => ({ ...part, done: false })),
        repeat: { ...repeat, next: null },
      },
    };
    const { id, version } = successor;
    return [
      write({ ...next, repeat: { ...repeat, next: { id, version } } }),
      successor,
    ];
  }
  const followed = repeat.next;
  if (done || !followed) return [write({ ...next, repeat })];
  const untouched = todos.some(
    ({ id, version }) => id === followed.id && version === followed.version,
  );
  if (!untouched) return [write({ ...next, repeat: null })];
  return [
    write({ ...next, repeat: { ...repeat, next: null } }),
    {
      id: followed.id,
      previous: followed.version,
      version: crypto.randomUUID(),
      next: null,
    },
  ];
}
