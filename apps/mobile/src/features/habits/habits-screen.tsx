import { recentAmount, type Cell } from "@newfront/data/activity";
import { dayTitle, offsetDay } from "@newfront/data/days";
import { useGoals } from "@newfront/data/goals";
import { useHabitDialogs } from "@newfront/data/habit-dialogs";
import { daysNeeded } from "@newfront/data/habit-goals";
import { together } from "@newfront/data/queries";
import { useTracker } from "@newfront/data/tracker";
import { measured, type Activity } from "@newfront/domain";
import { PlusIcon } from "@newfront/ui/components/icons";
import { useCallback, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Button,
  Failure,
  IconButton,
  Problem,
} from "../../components/controls";
import { DayLinks } from "../../components/day-links";
import { DateSteps, DateTitle, DayHead } from "../../components/pickers";
import { Empty, Screen, Skeleton } from "../../components/screen";
import { useDay, useNavigation } from "../../lib/navigation";
import { useToday } from "../../lib/today";
import { StartTimer } from "../timer/start-timer";
import { ArchivedSheet } from "./archived-sheet";
import { Entries } from "./entries";
import { EntrySheet } from "./entry-sheet";
import { HabitDetail } from "./habit-detail";
import { HabitEditor } from "./habit-editor";
import { DayPanel, HistoryPanel } from "./habit-list";
import type { PressSquare } from "./heat";
import { ReorderSheet } from "./reorder-sheet";
import { Start } from "./start";

/** A day's habits above their last weeks, or the year of the one opened. */
export function HabitsScreen() {
  const [through, setThrough] = useDay();
  const today = useToday();
  const { place, replace } = useNavigation();
  const goals = useGoals();
  const tracker = useTracker(through, daysNeeded(goals.data ?? [], through));
  const { query, days, items, archived } = tracker;
  /** What is being entered, by its day and habit. */
  const [entry, setEntry] = useState<[string, Activity["id"]] | null>(null);
  const [reordering, setReordering] = useState(false);
  const show = (item?: Activity["id"]) => replace({ day: place.day, item });
  const dialogs = useHabitDialogs(tracker, () => show());

  function cellOf(key: string, id: Activity["id"]): Cell | null {
    const day = days.find((day) => day.key === key);
    const item = items.find((item) => item.id === id);
    return day && item ? { day, item } : null;
  }
  const save = (cell: Cell, value: number | null) =>
    tracker.saveEntry(cell, value, measured(cell.item.kind));
  const enter = ({ day, item }: Cell) => setEntry([day.key, item.id]);
  // The squares get one lasting function, so that an entry draws only its own again.
  const press = useRef<PressSquare>(null);
  press.current = (day, id, held) => {
    const cell = cellOf(day, id);
    if (!cell) return;
    if (cell.item.kind === "answer" && !held)
      save(cell, cell.day.values[id] ? null : 1);
    else enter(cell);
  };
  const onSquare = useCallback<PressSquare>(
    (day, id, held) => press.current?.(day, id, held),
    [],
  );

  if (!query.data || !goals.data) {
    const { isError, refetch } = together(query, goals);
    return (
      <Screen>
        {isError ? (
          <Failure
            title="Couldn’t load habits"
            onRetry={() => void refetch()}
          />
        ) : (
          <Skeleton label="Loading habits" />
        )}
      </Screen>
    );
  }
  if (!items.length && !archived.length)
    return (
      <Screen>
        <Start
          pending={tracker.configuring}
          error={dialogs.props.error}
          onStart={dialogs.save}
        />
      </Screen>
    );

  const chosen = items.find(({ id }) => id === place.item);
  const cell = entry && cellOf(...entry);
  const steps = (
    <DateSteps
      unit="week"
      // The list has this button beside its day.
      atToday={!chosen || through === today}
      atEnd={through === today}
      onToday={() => setThrough(today)}
      onStep={(by) => {
        const next = offsetDay(through, by * 7);
        setThrough(next < today ? next : today);
      }}
    />
  );
  const problem = tracker.entryProblem && (
    <Problem>{tracker.entryProblem}</Problem>
  );
  return (
    // Each habit's year starts at the top.
    <Screen key={chosen?.id}>
      {chosen ? (
        <HabitDetail
          tracker={tracker}
          goals={goals.data}
          item={chosen}
          open={through === today}
          onSave={save}
          onEntry={enter}
          onSquare={onSquare}
          onEdit={() => dialogs.open("edit")}
          onClose={() => show()}
        >
          <View style={styles.dates}>
            <DateTitle
              size="section"
              max={today}
              value={through}
              onPick={setThrough}
            >
              {dayTitle(through)}
            </DateTitle>
            {steps}
          </View>
          {problem}
        </HabitDetail>
      ) : (
        <>
          <DayHead day={through} onChange={setThrough}>
            <StartTimer />
            <IconButton
              filled
              label="New habit"
              icon={PlusIcon}
              onPress={() => dialogs.open("new")}
            />
          </DayHead>
          {problem}
          {items.length ? (
            <Entries tracker={tracker}>
              <DayPanel
                tracker={tracker}
                goals={goals.data}
                onOpen={({ id }) => show(id)}
                onEntry={enter}
                onSave={save}
              />
              <HistoryPanel
                tracker={tracker}
                steps={steps}
                onDay={setThrough}
                onOpen={({ id }) => show(id)}
                onSquare={onSquare}
              />
            </Entries>
          ) : (
            <Empty title="All habits are archived" />
          )}
          {(items.length > 1 || archived.length > 0) && (
            <View style={styles.more}>
              {items.length > 1 && (
                <Button
                  size="small"
                  variant="secondary"
                  label="Reorder"
                  onPress={() => setReordering(true)}
                />
              )}
              {archived.length > 0 && (
                <Button
                  size="small"
                  variant="secondary"
                  label={`${archived.length} archived`}
                  onPress={() => dialogs.open("archive")}
                />
              )}
            </View>
          )}
          <DayLinks day={through} from="/habits" />
        </>
      )}
      {cell && (
        <EntrySheet
          cell={cell}
          recent={recentAmount(days, cell)}
          onSave={(value) => save(cell, value)}
          onClose={() => setEntry(null)}
        />
      )}
      {reordering && (
        <ReorderSheet
          items={items}
          onMove={tracker.move}
          onClose={() => setReordering(false)}
        />
      )}
      {dialogs.dialog === "archive" && (
        <ArchivedSheet
          {...dialogs.props}
          items={archived}
          onSave={(change) => dialogs.save([change])}
        />
      )}
      {(dialogs.dialog === "new" || (dialogs.dialog === "edit" && chosen)) && (
        <HabitEditor
          {...dialogs.props}
          item={dialogs.dialog === "edit" ? chosen! : null}
          items={items}
          unused={
            !!chosen &&
            days.every(({ values }) => values[chosen.id] === undefined)
          }
          onSave={(change, position) => dialogs.save([change], position)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dates: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  more: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
