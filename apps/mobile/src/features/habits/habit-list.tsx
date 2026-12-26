import { recentAmount, tally, type Cell } from "@newfront/data/activity";
import { activityIcon } from "@newfront/data/activity-icon";
import { dayRange, fullDate } from "@newfront/data/days";
import { goalsOf } from "@newfront/data/habit-goals";
import { listDays, type Tracker } from "@newfront/data/tracker";
import type { Activity, Goal } from "@newfront/domain";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { QuickEntry } from "./entry-value";
import { GoalTally } from "./goal-tally";
import { cellSize, HeatColumns, Square, type PressSquare } from "./heat";

/** Every habit on the latest day, each logged where it stands. */
export function DayPanel({
  tracker,
  goals,
  onOpen,
  onEntry,
  onSave,
}: {
  tracker: Tracker;
  goals: Goal[];
  /** Shows a habit's year. */
  onOpen: (item: Activity) => void;
  /** Opens the panel for an exact amount. */
  onEntry: (cell: Cell) => void;
  onSave: (cell: Cell, value: number | null) => void;
}) {
  const theme = useTheme();
  const { days, items } = tracker;
  const latest = days[0]!;
  const shown = days.slice(0, listDays);
  return (
    <Panel style={styles.day}>
      {items.map((item) => {
        const cell = { day: latest, item };
        const goal = goalsOf(item, goals, tracker, latest.key).find(
          ({ running }) => running,
        );
        const total = tally(shown, item);
        const hue = theme.hues[item.color];
        return (
          <View key={item.id} style={styles.habit}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Opens its year"
              onPress={() => onOpen(item)}
              style={({ pressed }) => [styles.name, pressed && styles.pressed]}
            >
              <Icon of={activityIcon(item)} size={18} color={hue} />
              <View style={styles.fill}>
                <Text weight="medium" numberOfLines={2}>
                  {item.name}
                </Text>
                {goal ? (
                  <GoalTally goal={goal} through={latest.key} color={hue} />
                ) : (
                  total !== "—" && (
                    <Text size="mini" tone="muted">
                      {total} in {listDays} days
                    </Text>
                  )
                )}
              </View>
            </Pressable>
            <QuickEntry
              cell={cell}
              recent={recentAmount(days, cell)}
              onSave={(value) => onSave(cell, value)}
              onOpen={() => onEntry(cell)}
            />
          </View>
        );
      })}
    </Panel>
  );
}

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "narrow" });
/** One row per habit, with its last four weeks up to the latest day. */
export function HistoryPanel({
  tracker,
  steps,
  onDay,
  onOpen,
  onSquare,
}: {
  tracker: Tracker;
  /** Moves the days shown. */
  steps: ReactNode;
  /** Makes a day the latest. */
  onDay: (day: string) => void;
  onOpen: (item: Activity) => void;
  onSquare: PressSquare;
}) {
  const theme = useTheme();
  const { items } = tracker;
  const days = tracker.days.slice(0, listDays);
  const latest = days[0]!;
  return (
    <Panel
      title={dayRange(days.at(-1)!.key, latest.key)}
      aside={steps}
      style={styles.fixed}
    >
      <View style={styles.history}>
        <View style={styles.names}>
          {items.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.name}
              accessibilityHint="Opens its year"
              hitSlop={{ left: 12 }}
              onPress={() => onOpen(item)}
              style={({ pressed }) => [
                styles.rowName,
                pressed && styles.pressed,
              ]}
            >
              <Icon
                of={activityIcon(item)}
                size={18}
                color={theme.hues[item.color]}
              />
            </Pressable>
          ))}
        </View>
        <HeatColumns
          columns={days}
          keyOf={({ key }) => key}
          through={latest.key}
        >
          {(day) => (
            <View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={fullDate.format(day.date)}
                accessibilityState={{ selected: day === latest }}
                disabled={day === latest}
                onPress={() => onDay(day.key)}
                style={styles.date}
              >
                <Text size="micro" tone="muted">
                  {weekday.format(day.date)}
                </Text>
                <Text
                  size="mini"
                  weight={day === latest ? "semibold" : "normal"}
                  tone={day === latest ? "foreground" : "muted"}
                >
                  {day.date.getDate()}
                </Text>
              </Pressable>
              {items.map((item) => (
                <Square
                  key={item.id}
                  day={day}
                  item={item}
                  latest={day === latest}
                  onPress={onSquare}
                />
              ))}
            </View>
          )}
        </HeatColumns>
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fixed: { flexGrow: 0 },
  pressed: { opacity: 0.6 },
  day: { flexGrow: 0, gap: 4, paddingVertical: 10 },
  habit: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    minHeight: 56,
  },
  name: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
  },
  history: { flexDirection: "row", gap: 8 },
  names: { width: 32, paddingTop: cellSize },
  rowName: { justifyContent: "center", height: cellSize },
  date: {
    width: cellSize,
    height: cellSize,
    alignItems: "center",
    justifyContent: "center",
  },
});
