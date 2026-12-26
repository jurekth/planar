import type { Counted, GoalSources } from "@newfront/data/goal-measures";
import {
  goalGroups,
  outcome,
  standing,
  timing,
  type Progress,
} from "@newfront/data/goal-progress";
import { useInsightSources } from "@newfront/data/insights";
import type { Goal, GoalContent } from "@newfront/domain";
import { PlusIcon } from "@newfront/ui/components/icons";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { G, Path } from "react-native-svg";
import { Button } from "../../components/controls";
import { Meter } from "../../components/figures";
import { Icon } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Loaded, PageHead, Screen } from "../../components/screen";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { Art, Part, Sparkle } from "../../components/illustrations";
import { useGoalDialogs } from "./goal-dialogs";

export function GoalsScreen() {
  const query = useInsightSources();
  return (
    <Screen>
      <Loaded label="goals" query={query}>
        {(data) => <Goals {...data} />}
      </Loaded>
    </Screen>
  );
}

function Goals({ goals, sources }: { goals: Goal[]; sources: GoalSources }) {
  const { open, dialogs } = useGoalDialogs(sources);
  return (
    <>
      {goals.length ? (
        <>
          <PageHead
            title={`${goals.length} ${goals.length === 1 ? "goal" : "goals"}`}
          >
            <Button
              size="small"
              icon={PlusIcon}
              label="Add goal"
              onPress={() => open(null)}
            />
          </PageHead>
          {goalGroups(goals, sources).map(({ title, left, standings }) => (
            <Panel
              key={title}
              title={title}
              aside={
                left && (
                  <Text size="mini" tone="muted">
                    {left}
                  </Text>
                )
              }
              style={styles.group}
            >
              {standings.map(({ goal, counted, progress }) => (
                <GoalRow
                  key={goal.id}
                  content={goal.content}
                  counted={counted}
                  progress={progress}
                  onOpen={() => open(goal)}
                />
              ))}
            </Panel>
          ))}
        </>
      ) : (
        <View style={styles.empty}>
          <GoalsArt />
          <Text size="section" weight="semibold" align="center">
            No goals yet
          </Text>
          <Text tone="muted" align="center">
            Set one for a habit, your workouts or your health data, such as 3
            workouts a week.
          </Text>
          <Button label="Add goal" onPress={() => open(null)} />
        </View>
      )}
      {dialogs}
    </>
  );
}

function GoalRow({
  content,
  counted,
  progress,
  onOpen,
}: {
  content: GoalContent;
  counted: Counted | null;
  progress: Progress | null;
  onOpen: () => void;
}) {
  const theme = useTheme();
  const row = (label: string, children: ReactNode) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onOpen}
      style={({ pressed }) => [styles.goal, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
  if (!counted || !progress)
    return row(
      "Choose another habit",
      <>
        <Text weight="medium">Choose another habit</Text>
        <Text size="mini" tone="muted">
          This goal’s habit was archived or removed.
        </Text>
      </>,
    );
  const color = counted.color
    ? theme.hues[counted.color]
    : theme.series[counted.series];
  const done = standing(counted, content.target, progress.total);
  const rest = outcome(counted, content, progress);
  const when = timing(content, progress);
  return row(
    [counted.label, done, rest, when].filter(Boolean).join(", "),
    <>
      <View style={styles.line}>
        <Icon of={counted.icon} size={17} color={color} />
        <Text weight="medium" numberOfLines={2} style={styles.fill}>
          {counted.label}
        </Text>
        <Text>{done}</Text>
      </View>
      <Meter color={color} value={progress.total / content.target} />
      <View style={styles.line}>
        <Text size="mini" tone="muted" style={styles.fill}>
          {rest}
        </Text>
        {when && (
          <Text size="mini" tone="muted">
            {when}
          </Text>
        )}
      </View>
    </>,
  );
}

/** A summit to reach, like the web app's drawing. */
function GoalsArt() {
  const { series } = useTheme();
  return (
    <Art glow="inRange">
      <Part at={[160, 112]}>
        <G fill={series.recovery} opacity={0.55}>
          <Path d="M-138 62Q-146 62-140 54L-84-20Q-76-30-68-20L-6 62Z" />
          <Path d="M10 62L76-4Q84-12 92-4L140 54Q146 62 138 62Z" />
        </G>
        <Path
          fill={series.recovery}
          d="M-104 62Q-114 62-107 53L-12-54Q0-67 12-54L107 53Q114 62 104 62Z"
        />
        <Path
          fill="#ffffff"
          d="M-36-27L-12-54Q0-67 12-54L36-27Q30-18 22-26Q14-12 4-24Q-6-12-14-26Q-24-16-36-27Z"
        />
        <Path
          stroke="#ffffff"
          strokeDasharray={[1, 9]}
          strokeWidth={4}
          d="M-62 54C-20 48 40 44 34 26S-24 14-16-4"
        />
      </Part>
      <Part at={[160, 52]}>
        <Path stroke="#6b6b78" strokeWidth={4} d="M0 0V-38" />
        <Path fill={series.activityScore} d="M2-39H36L27-28L36-17H2Z" />
      </Part>
      <Sparkle x={238} y={40} r={9} fill={series.outsideRange} />
      <Sparkle x={82} y={52} r={6} fill={series.outsideRange} />
    </Art>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  group: { flexGrow: 0 },
  goal: { gap: 8, minHeight: 48, paddingVertical: 4 },
  pressed: { opacity: 0.6 },
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  empty: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 16,
  },
});
