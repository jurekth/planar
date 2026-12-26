import { display } from "@newfront/domain";
import {
  CalendarIcon,
  HabitsIcon,
  MealsIcon,
  SleepIcon,
  StepsIcon,
  TodoIcon,
  WorkoutsIcon,
} from "@newfront/ui/components/icons";
import { useQuery } from "@tanstack/react-query";
import { occurrencesBetween, useEvents } from "./events";
import { useHealth } from "./health";
import { total, type Meal } from "./nutrition";
import { orpc } from "./orpc";
import { useRecords } from "./records";
import { useTodos } from "./todos";
import { amount, time, whole } from "./vitals";
import { useProductWorkspace } from "./workspace";

export type DayScreen =
  | "/calendar"
  | "/todo"
  | "/habits"
  | "/sleep"
  | "/health"
  | "/workouts"
  | "/meals";
const count = (items: unknown[], word: string) =>
  `${items.length} ${word}${items.length === 1 ? "" : "s"}`;

/** What the other screens hold for a day, except the one it is shown on. */
export function useDayLinks(day: string, from: DayScreen) {
  const { workspaceId } = useProductWorkspace();
  const events = useEvents();
  const todos = useTodos();
  const health = useHealth();
  const records = useRecords();
  const tracker = useQuery(
    orpc.tracker.list.queryOptions({
      input: { workspaceId, through: day, days: 1 },
    }),
  );
  const queries = [events, todos, health, records, tracker];
  const failed = queries.filter((query) => query.isError && !query.data);
  const pending = queries.some((query) => query.isPending);
  const happening = occurrencesBetween(events.data ?? [], [], day, day, null);
  const done = (todos.data ?? []).filter(({ content }) => content.done === day);
  const reading = health.data?.readings.find((r) => r.day === day);
  const energy = total(
    (records.data ?? []).filter(
      (record): record is Meal =>
        record.day === day && record.content.kind === "meal",
    ),
    "energy",
  );
  const workouts = (records.data ?? []).flatMap((record) =>
    record.day === day && record.content.kind === "workout"
      ? [record.content]
      : [],
  );
  const totals = tracker.data?.rows[0]?.totals ?? {};
  const logged = (tracker.data?.items ?? []).filter(
    ({ id }) => totals[id] !== undefined,
  );
  const links: {
    to: DayScreen;
    icon: typeof TodoIcon;
    label: string;
    /** Names what a count stands for. */
    names?: string[];
  }[] = [];
  if (happening.length)
    links.push({
      to: "/calendar",
      icon: CalendarIcon,
      label: count(happening, "event"),
      names: happening.map(({ content }) => content.title),
    });
  if (done.length)
    links.push({
      to: "/todo",
      icon: TodoIcon,
      label: count(done, "todo") + " done",
      names: done.map(({ content }) => content.title),
    });
  if (logged.length)
    links.push({
      to: "/habits",
      icon: HabitsIcon,
      label: logged.length === 1 ? "1 habit" : `${logged.length} habits`,
      names: logged.map(
        (item) => `${item.name}: ${display(item, totals[item.id])}`,
      ),
    });
  if (reading && reading.sleepMinutes !== null)
    links.push({
      to: "/sleep",
      icon: SleepIcon,
      label: time(reading.sleepMinutes) + " asleep",
    });
  if (reading && reading.steps !== null)
    links.push({
      to: "/health",
      icon: StepsIcon,
      label: whole(" steps")(reading.steps),
    });
  if (workouts.length)
    links.push({
      to: "/workouts",
      icon: WorkoutsIcon,
      label:
        workouts.length === 1
          ? `${workouts[0]!.name}, ${time(workouts[0]!.minutes)}`
          : count(workouts, "workout"),
      names: workouts.map(({ name, minutes }) => `${name}: ${time(minutes)}`),
    });
  if (energy !== undefined)
    links.push({
      to: "/meals",
      icon: MealsIcon,
      label: amount(energy, "kcal"),
    });
  return {
    pending,
    links: links.filter(({ to }) => to !== from),
    /** Whether something is missing because it couldn't be loaded. */
    failed: failed.length > 0,
    retry: () => failed.forEach((query) => void query.refetch()),
  };
}
