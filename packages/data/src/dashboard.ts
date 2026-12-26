import {
  dayMinutes,
  dayNumber,
  endOf,
  moveDay,
  place,
  referenceGoals,
  startOf,
  type CalendarEvent,
  type Project,
  type Todo,
} from "@newfront/domain";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { inOrder } from "./activity";
import { dayTitle, todayKey } from "./days";
import { useDisplayPreference } from "./display-preference";
import {
  isBar,
  occurrencesBetween,
  timeRange,
  useEvents,
  type Occurrence,
} from "./events";
import { useHealth } from "./health";
import { totals, type Meal } from "./nutrition";
import { weekNutrition } from "./nutrition-score";
import { orpc } from "./orpc";
import { useProfile } from "./profile";
import { useProjects } from "./projects";
import { useRecords, useRecordsOf } from "./records";
import { groupTodos } from "./todo-sorting";
import { saveProblem, useSaveTodo, useTodos } from "./todos";
import { latestScores } from "./vitals";
import { useProductWorkspace } from "./workspace";

/** Two weeks, of which a narrow card shows the last. */
export const habitDays = 14;
/** Rows that a list shows before leaving the rest to its screen. */
const shownEvents = 5;
export const shownHabits = 10;
const shownTodos = 6;

/** Everything the dashboard sums up for the day that `now` is on. */
export function useDashboard(now: number) {
  const { workspaceId } = useProductWorkspace();
  const today = place(now).day;
  const health = useHealth();
  const events = useEvents();
  const todos = useTodos();
  const projects = useProjects();
  const tracker = useQuery(
    orpc.tracker.list.queryOptions({
      input: { workspaceId, through: today, days: habitDays },
    }),
  );
  const [order] = useDisplayPreference("activity-order");
  const records = useRecords();
  const goals = useProfile().data?.goals ?? referenceGoals;
  const due = todos.data?.filter(
    ({ content }) => !content.done && content.due && content.due <= today,
  ).length;
  // Everything the dashboard shows. Until some of it exists there is nothing to sum up.
  const queries = [health, events, todos, tracker, records];
  const started =
    !!health.data?.connection ||
    !!tracker.data?.items.length ||
    [events, todos, records].some((query) => query.data?.length);
  const failed = queries.some((query) => query.isError);
  return {
    today,
    state:
      started || failed
        ? "summary"
        : queries.every((query) => query.data)
          ? "welcome"
          : "loading",
    health,
    events,
    todos,
    projects,
    tracker,
    records,
    /** As in "2 due". */
    due: due ? `${due} due` : undefined,
    /** In the order to list them. */
    habits: inOrder(tracker.data?.items ?? [], order).filter(
      ({ archived }) => !archived,
    ),
    /** What today's meals add up to. */
    eaten: totals(
      (records.data ?? []).filter(
        (record): record is Meal =>
          record.day === today && record.content.kind === "meal",
      ),
    ),
    goals,
  } as const;
}

/** What is on now and what comes in the next seven days, always starting with today. */
export function upcoming(events: CalendarEvent[], now: number) {
  const today = place(now).day;
  // One that began earlier counts from midnight, as it is listed under today.
  const listedAt = ({ content }: Occurrence) =>
    Math.max(startOf(content), dayNumber(today) * dayMinutes);
  const ahead = occurrencesBetween(events, [], today, moveDay(today, 6), null)
    .filter(({ content }) => endOf(content) > now)
    .sort((a, b) => listedAt(a) - listedAt(b) || a.key.localeCompare(b.key));
  const byDay = Map.groupBy(ahead.slice(0, shownEvents), ({ content }) =>
    content.day < today ? today : content.day,
  );
  if (ahead.length && !byDay.has(today)) byDay.set(today, []);
  return {
    days: [...byDay]
      .toSorted(([a], [b]) => a.localeCompare(b))
      .map(([day, items]) => ({
        day,
        title: day === moveDay(today, 1) ? "Tomorrow" : dayTitle(day),
        /** The day to open the calendar on, which follows today without one. */
        opens: day === today ? undefined : day,
        items: items.map(({ key, content }) => ({
          key,
          content,
          current: !isBar(content) && startOf(content) <= now,
          time: isBar(content) ? "All day" : timeRange(content),
        })),
      })),
    more: ahead.length - shownEvents,
  };
}

/** Open todos, the most pressing first, with what it takes to check them off. */
export function useOpenTodos(todos: Todo[], projects: Project[]) {
  const save = useSaveTodo();
  const [error, setError] = useState<string | null>(null);
  // One checked off here stays in its place, crossed out.
  const [checked, setChecked] = useState<string[]>([]);
  const listed = groupTodos(
    todos.filter(({ id, content }) => !content.done || checked.includes(id)),
    "due",
    projects,
  ).flatMap(({ items }) => items);
  return {
    shown: listed.slice(0, shownTodos),
    more: listed.length - shownTodos,
    error,
    change(todo: Todo, part: Partial<Todo["content"]>) {
      setError(null);
      if (part.done) setChecked([...checked, todo.id]);
      save(todo.id, todo, { ...todo.content, ...part }).catch(
        (problem: unknown) => setError(saveProblem(problem)),
      );
    },
  };
}

/** The latest scores, ending with the week's nutrition, or why there are none. */
export function useLatestScores() {
  const health = useHealth();
  const meals = useRecordsOf("meal");
  const goals = useProfile().data?.goals ?? referenceGoals;
  const waiting = [health, meals].filter((query) => !query.data);
  if (waiting.some((query) => query.isError))
    return {
      kind: "failed",
      retry: () => waiting.forEach((query) => void query.refetch()),
    } as const;
  if (!health.data || !meals.data) return { kind: "loading" } as const;
  const tiles = latestScores(health.data.readings);
  const nutrition = weekNutrition(meals.data, todayKey(), goals);
  if (tiles.length || (health.data.connection && nutrition.kind === "ready"))
    return { kind: "ready", tiles, nutrition } as const;
  // A connected source without scores has nothing to offer.
  return health.data.connection
    ? ({ kind: "none" } as const)
    : ({ kind: "offer", nutrition } as const);
}
