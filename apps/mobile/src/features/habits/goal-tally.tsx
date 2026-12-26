import { goalTally, type HabitGoal } from "@newfront/data/habit-goals";
import { CheckIcon } from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

/** Where a goal stands, in one line: "2 of 4 days this week". */
export function GoalTally({
  goal,
  through,
  color,
}: {
  goal: HabitGoal;
  through: string;
  /** Of the check mark. */
  color: string;
}) {
  const { muted } = useTheme();
  const { reached, standing, stretch } = goalTally(goal, through);
  return (
    <View
      accessible
      accessibilityLabel={[reached && "Reached", standing, stretch]
        .filter(Boolean)
        .join(", ")}
      style={styles.tally}
    >
      {reached && <Icon of={CheckIcon} size={14} color={color} />}
      <Text size="mini" style={styles.text}>
        {standing}
        <Text size="mini" color={muted}>
          {" " + stretch}
        </Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tally: { flexDirection: "row", alignItems: "center", gap: 4 },
  text: { flexShrink: 1 },
});
