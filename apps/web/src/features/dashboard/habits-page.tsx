import { useState, type DragEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { measured, type Activity, type Goal, display } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { PlusIcon } from "@newfront/ui/components/icons";
import { recentAmount, tally, type Cell } from "@newfront/data/activity";
import {
  dayTitle,
  fullDate,
  offsetDay,
  shortDate,
  todayKey,
} from "@newfront/data/days";
import { useHabitDialogs } from "@newfront/data/habit-dialogs";
import { daysNeeded, goalsOf, yearDays } from "@newfront/data/habit-goals";
import { activityIcon } from "@newfront/data/activity-icon";
import { useGoals } from "@newfront/data/goals";
import { listDays, useTracker, type Tracker } from "@newfront/data/tracker";
import { DateSteps, DateTitle } from "@/components/date-picker";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { ViewHeader } from "@/components/view-layout";
import { useDay } from "../day/use-day";
import { PageHead } from "../wellness/shared";
import { ArchivedDialog } from "./archived";
import { CellPopups, Square, type SquareEditor } from "./cell-popups";
import { Configure } from "./editors";
import { GoalTally } from "./habit-goals";
import { HabitYear } from "./habit-year";
import { Start } from "./start";
import "./habits.css";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "narrow" });
type Grid = "list" | "year";
const dragType = "application/x-planar-activity";

/** Every habit's latest days, above the year of one of them. */
export function HabitsPage({ habit }: { habit?: string }) {
  const [through, setThrough] = useDay();
  const today = todayKey();
  const goals = useGoals();
  const tracker = useTracker(through, daysNeeded(goals.data ?? [], through));
  const { query, items, archived } = tracker;
  const navigate = useNavigate();
  /** The square being edited, in the list or in the year. */
  const [square, setSquare] = useState<{ cell: Cell; grid: Grid } | null>(null);
  const dialogs = useHabitDialogs(
    tracker,
    () =>
      void navigate({
        to: "/habits",
        search: ({ day }) => ({ day }),
        replace: true,
      }),
  );

  if (!query.data || !goals.data) {
    const error = query.error ?? goals.error;
    return error ? (
      <QueryFailure
        error={error}
        onRetry={() => {
          void query.refetch();
          void goals.refetch();
        }}
      />
    ) : (
      <PageLoading label="Loading habits" />
    );
  }

  if (!items.length && !archived.length)
    return (
      <section aria-label="Habits" className="tracker">
        <ViewHeader title="Habits" />
        <Start
          pending={tracker.configuring}
          error={dialogs.props.error}
          onStart={dialogs.save}
        />
      </section>
    );

  const editor = (grid: Grid): SquareEditor => ({
    cell: square?.grid === grid ? square.cell : null,
    open: (cell) => setSquare(cell && { cell, grid }),
    save: (cell, value) => {
      tracker.saveEntry(cell, value, measured(cell.item.kind));
      setSquare(null);
    },
    recent: (cell) => recentAmount(tracker.days, cell),
  });
  const chosen = items.find(({ id }) => id === habit) ?? items[0];
  return (
    <section aria-label="Habits" className="tracker habits">
      <div className="dashboard-body">
        <PageHead
          title={
            <DateTitle max={today} value={through} onPick={setThrough}>
              {dayTitle(through)}
            </DateTitle>
          }
        >
          <DateSteps
            unit="week"
            atToday={through === today}
            atEnd={through === today}
            onToday={() => setThrough(today)}
            onStep={(by) => {
              const next = offsetDay(through, by * 7);
              setThrough(next < today ? next : today);
            }}
          />
          <Button variant="secondary" onClick={() => dialogs.open("new")}>
            <PlusIcon />
            New habit
          </Button>
        </PageHead>
        {tracker.entryProblem && (
          <p role="alert" className="tracker-error">
            {tracker.entryProblem}
          </p>
        )}
        {chosen ? (
          <HabitList
            tracker={tracker}
            goals={goals.data}
            chosen={chosen}
            editor={editor("list")}
          />
        ) : (
          <p className="tracker-empty">All habits are archived</p>
        )}
        {archived.length > 0 && (
          <button
            className="habits-archived"
            onClick={() => dialogs.open("archive")}
          >
            {archived.length} archived
          </button>
        )}
        {chosen && (
          <HabitYear
            key={chosen.id}
            tracker={tracker}
            days={tracker.days.slice(0, yearDays)}
            goals={goals.data}
            item={chosen}
            editor={editor("year")}
            open={through === today}
            linked={chosen.id === habit}
            onEdit={() => dialogs.open("edit")}
          />
        )}
      </div>
      {dialogs.dialog === "archive" && (
        <ArchivedDialog
          {...dialogs.props}
          items={archived}
          onSave={(change) => dialogs.save([change])}
        />
      )}
      {(dialogs.dialog === "new" || (dialogs.dialog === "edit" && chosen)) && (
        <Configure
          {...dialogs.props}
          item={dialogs.dialog === "edit" ? chosen! : null}
          items={items}
          unused={
            !!chosen &&
            tracker.days.every(({ values }) => values[chosen.id] === undefined)
          }
          onSave={(change, position) => dialogs.save([change], position)}
        />
      )}
    </section>
  );
}

/** One row per habit, with its days up to the latest. */
function HabitList({
  tracker,
  goals,
  chosen,
  editor,
}: {
  tracker: Tracker;
  goals: Goal[];
  /** The habit whose year is below. */
  chosen: Activity;
  editor: SquareEditor;
}) {
  const { days, items, query, move } = tracker;
  const latest = days[0]!;
  const shown = days.slice(0, listDays);
  const ordered = shown.toReversed();
  return (
    <div className="panel habit-grid" inert={query.isPlaceholderData}>
      <CellPopups days={shown} items={items} editor={editor}>
        <table className="habit-list" aria-label="Habits by day">
          <thead>
            <tr>
              <th aria-label="Habit" />
              {ordered.map((day) => (
                <th
                  key={day.key}
                  scope="col"
                  aria-label={fullDate.format(day.date)}
                  data-latest={day === latest || undefined}
                >
                  <small>{weekday.format(day.date)}</small>
                  {day.date.getDate()}
                </th>
              ))}
              <th scope="col">
                {latest.key === todayKey()
                  ? "Today"
                  : shortDate.format(latest.date)}
              </th>
              <th aria-label="So far" />
            </tr>
          </thead>
          <tbody>
            {items.map((item, row) => {
              const value = latest.values[item.id];
              const goal = goalsOf(item, goals, tracker, latest.key).find(
                ({ running }) => running,
              );
              return (
                <tr key={item.id} data-color={item.color}>
                  <th scope="row">
                    <HabitName
                      item={item}
                      chosen={item === chosen}
                      move={move}
                    />
                  </th>
                  {ordered.map((day) => (
                    <td key={day.key} data-latest={day === latest || undefined}>
                      <Square
                        day={day}
                        item={item}
                        first={row === 0 && day === latest}
                      />
                    </td>
                  ))}
                  <td>{value === undefined ? "—" : display(item, value)}</td>
                  <td>
                    {goal ? (
                      <GoalTally goal={goal} through={latest.key} />
                    ) : (
                      <>
                        <span className="habit-tally">
                          {tally(shown, item)}
                        </span>
                        <small>{listDays} days</small>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </CellPopups>
    </div>
  );
}
function HabitName({
  item,
  chosen,
  move,
}: {
  item: Activity;
  chosen: boolean;
  move: Tracker["move"];
}) {
  const Icon = activityIcon(item);
  const [over, setOver] = useState(false);
  return (
    <Link
      to="/habits"
      search={({ day }) => ({ day, habit: item.id })}
      replace
      resetScroll={false}
      aria-current={chosen || undefined}
      className="habit-name"
      data-drop={over || undefined}
      title="Drag to reorder"
      draggable
      onDragStart={(e: DragEvent) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(dragType, item.id);
      }}
      onDragOver={(e: DragEvent) => {
        if (!e.dataTransfer.types.includes(dragType)) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        move(e.dataTransfer.getData(dragType), item.id);
      }}
    >
      <Icon size={15} />
      <span>{item.name}</span>
    </Link>
  );
}
