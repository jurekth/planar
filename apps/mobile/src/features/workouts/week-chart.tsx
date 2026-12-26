import { duration } from "@newfront/domain";
import { dayDate, formatDay } from "@newfront/data/days";
import { sportLooks } from "@newfront/data/sports";
import { blockLabel, weekPlan } from "@newfront/data/training";
import { count, totalMinutes, type Workout } from "@newfront/data/workouts";
import { PlusIcon } from "@newfront/ui/components/icons";
import { Pressable, StyleSheet, View } from "react-native";
import { Value } from "../../components/figures";
import { Icon } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" });
const plot = 128;
/** The least height that is easy to hit. */
const target = 40;

/** Time spent on each day of the week, with a block for each workout. */
export function WeekChart({
  start,
  today,
  workouts,
  before,
  onOpen,
  onLog,
}: {
  start: string;
  today: string;
  workouts: Workout[];
  before: Workout[];
  onOpen: (workout: Workout) => void;
  onLog: (day: string) => void;
}) {
  const theme = useTheme();
  const { days, reach } = weekPlan(start, workouts);
  return (
    <Panel title="Training time">
      <View>
        <Value size="hero">{duration(totalMinutes(workouts))}</Value>
        <Text size="mini" tone="muted">
          {count(workouts.length, "workout") +
            (before.length
              ? ` · ${duration(totalMinutes(before))} the week before`
              : "")}
        </Text>
      </View>
      <View style={styles.days}>
        {days.map(({ day, sessions, minutes }) => (
          <View key={day} style={styles.day}>
            <View style={styles.blocks}>
              {minutes > 0 && (
                <Text size="micro" weight="medium" align="center">
                  {duration(minutes)}
                </Text>
              )}
              {sessions.map((workout, i) => {
                const { icon, series } = sportLooks[workout.content.sport];
                const height = Math.max(
                  8,
                  (workout.content.minutes / reach) * plot,
                );
                return (
                  <Pressable
                    key={workout.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatDay(day)}: ${blockLabel(workout)}`}
                    // The top block of a day has room above it.
                    hitSlop={{ top: i ? 0 : Math.max(0, target - height) }}
                    onPress={() => onOpen(workout)}
                    style={({ pressed }) => [
                      styles.block,
                      { height, backgroundColor: theme.series[series] },
                      pressed && styles.pressed,
                    ]}
                  >
                    {/* A short workout has no room for its icon. */}
                    {height >= 22 && (
                      <Icon of={icon} size={17} color={theme.background} />
                    )}
                  </Pressable>
                );
              })}
              {!sessions.length && day <= today && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Log a workout on ${formatDay(day)}`}
                  onPress={() => onLog(day)}
                  style={({ pressed }) => [
                    styles.add,
                    {
                      backgroundColor: pressed ? theme.pressed : theme.control,
                    },
                  ]}
                >
                  <Icon of={PlusIcon} size={16} color={theme.muted} />
                </Pressable>
              )}
            </View>
            <View style={styles.name}>
              <Text
                size="micro"
                weight={day === today ? "semibold" : "normal"}
                tone={day === today ? "foreground" : "muted"}
              >
                {weekday.format(dayDate(day))}
              </Text>
              <Text size="mini" weight={day === today ? "semibold" : "medium"}>
                {dayDate(day).getDate()}
              </Text>
            </View>
          </View>
        ))}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: "row", gap: 6 },
  day: { flex: 1, gap: 6 },
  blocks: {
    // Room for the figure above the tallest bar.
    height: plot + 20,
    justifyContent: "flex-end",
    gap: 2,
  },
  block: {
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 1,
  },
  pressed: { opacity: 0.8 },
  add: {
    height: target,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { alignItems: "center" },
});
