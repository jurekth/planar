import {
  recentAmount,
  summarize,
  weeksOf,
  type Cell,
} from "@newfront/data/activity";
import { activityIcon } from "@newfront/data/activity-icon";
import { dayNote } from "@newfront/data/days";
import { aim, countable } from "@newfront/data/goal-measures";
import {
  goalsOf,
  goalSources,
  measureOf,
  yearDays,
} from "@newfront/data/habit-goals";
import type { Tracker } from "@newfront/data/tracker";
import { quantity, type Activity, type Goal } from "@newfront/domain";
import { ChevronLeftIcon } from "@newfront/ui/components/icons";
import { useEffect, useRef, type ReactNode } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";
import { Button, IconButton } from "../../components/controls";
import { Dot, Meter, Value } from "../../components/figures";
import { Icon } from "../../components/icon";
import { Columns, Panel } from "../../components/panel";
import { Heading, Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { useGoalDialogs } from "../goals/goal-dialogs";
import { Entries } from "./entries";
import { QuickEntry } from "./entry-value";
import { GoalTally } from "./goal-tally";
import { cellSize, HeatColumns, Square, type PressSquare } from "./heat";

const weekdays = ["Mon", "", "Wed", "", "Fri", "", ""];
/** One habit over a year, with its figures and goals. */
export function HabitDetail({
  tracker,
  goals,
  item,
  open,
  children,
  onSave,
  onEntry,
  onSquare,
  onEdit,
  onClose,
}: {
  tracker: Tracker;
  goals: Goal[];
  item: Activity;
  /** Whether the latest day can still be recorded. */
  open: boolean;
  /** Stands between the name and the year. */
  children: ReactNode;
  onSave: (cell: Cell, value: number | null) => void;
  /** Opens the panel for an exact amount. */
  onEntry: (cell: Cell) => void;
  onSquare: PressSquare;
  onEdit: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const hue = theme.hues[item.color];
  const days = tracker.days.slice(0, yearDays);
  const latest = days[0]!;
  const cell = { day: latest, item };
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      close.current();
      return true;
    });
    return () => listener.remove();
  }, []);
  return (
    <>
      <View style={styles.head}>
        <IconButton
          label="All habits"
          icon={ChevronLeftIcon}
          onPress={onClose}
        />
        <Icon of={activityIcon(item)} size={20} color={hue} />
        <Heading size="title" numberOfLines={2} style={styles.fill}>
          {item.name}
        </Heading>
        <Button
          size="small"
          variant="secondary"
          label="Edit"
          onPress={onEdit}
        />
      </View>
      {children}
      <Entries tracker={tracker}>
        <Panel
          title={dayNote(latest.key)}
          aside={
            <QuickEntry
              cell={cell}
              recent={recentAmount(tracker.days, cell)}
              onSave={(value) => onSave(cell, value)}
              onOpen={() => onEntry(cell)}
            />
          }
          style={styles.fixed}
        />
        <Panel style={styles.fixed}>
          <Columns count={2} gap={16}>
            {summarize(days, item, open).map(([label, value, unit]) => (
              <View key={label} accessible>
                <Text size="mini" tone="muted">
                  {label}
                </Text>
                <Value>{unit ? `${value} ${unit}` : String(value)}</Value>
              </View>
            ))}
          </Columns>
        </Panel>
        {countable(item) && (
          <HabitGoals tracker={tracker} goals={goals} item={item} />
        )}
        <Panel title={`Last ${yearDays} days`} style={styles.fixed}>
          <View style={styles.year}>
            <View style={styles.weekdays}>
              {weekdays.map((name, i) => (
                <View key={i} style={styles.weekday}>
                  <Text size="micro" tone="muted">
                    {name}
                  </Text>
                </View>
              ))}
            </View>
            <HeatColumns
              columns={weeksOf(days).toReversed()}
              // A week holds at least one day.
              keyOf={({ days }) => days.find((day) => day)!.key}
              through={latest.key}
            >
              {({ month, days }) => (
                <View>
                  <View style={styles.month}>
                    {month && (
                      <Text size="micro" tone="muted">
                        {month}
                      </Text>
                    )}
                  </View>
                  {days.map((day, i) =>
                    day ? (
                      <Square
                        key={i}
                        numbered
                        day={day}
                        item={item}
                        latest={day === latest}
                        onPress={onSquare}
                      />
                    ) : (
                      <View key={i} style={styles.gap} />
                    ),
                  )}
                </View>
              )}
            </HeatColumns>
          </View>
          {item.kind !== "answer" && (
            <View accessible style={styles.key}>
              <Text size="mini" tone="muted">
                Less
              </Text>
              {[1, 2, 3, 4, 5].map((level) => (
                <Dot key={level} level={level} color={hue} size={14} />
              ))}
              <Text size="mini" tone="muted">
                {item.full === null
                  ? "More"
                  : quantity(item, item.full) + " or more"}
              </Text>
            </View>
          )}
        </Panel>
      </Entries>
    </>
  );
}

/** A habit's goals, each opening its editor. */
function HabitGoals({
  tracker,
  goals,
  item,
}: {
  tracker: Tracker;
  goals: Goal[];
  item: Activity;
}) {
  const hue = useTheme().hues[item.color];
  const through = tracker.days[0]!.key;
  const own = goalsOf(item, goals, tracker, through);
  const { open, dialogs } = useGoalDialogs(
    goalSources(tracker),
    measureOf(item),
  );
  return (
    <Panel
      title="Goals"
      aside={
        <Button
          size="small"
          variant="secondary"
          label={own.length ? "Add goal" : "Set goal"}
          onPress={() => open(null)}
        />
      }
      style={styles.fixed}
    >
      {own.map((entry) => {
        const { goal, counted, progress } = entry;
        return (
          <Pressable
            key={goal.id}
            accessibilityRole="button"
            onPress={() => open(goal)}
            style={({ pressed }) => [styles.goal, pressed && styles.pressed]}
          >
            <Text weight="medium">{aim(counted, goal.content)}</Text>
            <Meter color={hue} value={progress.total / goal.content.target} />
            <GoalTally goal={entry} through={through} color={hue} />
          </Pressable>
        );
      })}
      {dialogs}
    </Panel>
  );
}

const monthHeight = 20;
const styles = StyleSheet.create({
  fill: { flex: 1 },
  fixed: { flexGrow: 0 },
  pressed: { opacity: 0.6 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginLeft: -10,
  },
  goal: { gap: 8, minHeight: 48, paddingVertical: 4 },
  year: { flexDirection: "row", gap: 8 },
  weekdays: { width: 30, paddingTop: monthHeight },
  weekday: { height: cellSize, justifyContent: "center" },
  month: { width: cellSize, height: monthHeight, paddingLeft: 3 },
  gap: { width: cellSize, height: cellSize },
  key: { flexDirection: "row", alignItems: "center", gap: 4 },
});
