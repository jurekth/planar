import { goalInsights, type GoalPlot } from "@newfront/data/goal-insights";
import type { GoalSources } from "@newfront/data/goal-measures";
import type { Goal } from "@newfront/domain";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Button } from "../../components/controls";
import { soft } from "../../components/figures";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { useNavigation } from "../../lib/navigation";
import { faded, useTheme } from "../../lib/theme";
import { Section } from "./section";

/** How each goal went, for those with something recorded. */
export function GoalInsights({
  goals,
  sources,
  since,
  today,
}: {
  goals: Goal[];
  sources: GoalSources;
  /** The first day of the period shown. */
  since: string;
  today: string;
}) {
  const theme = useTheme();
  const { open } = useNavigation();
  const insights = useMemo(
    () => goalInsights(goals, sources, since, today),
    [goals, sources, since, today],
  );
  if (!insights.length) return null;
  return (
    <Section
      title="Goals"
      aside={
        <Button
          size="small"
          variant="plain"
          label="Edit goals"
          onPress={() => open("/goals")}
        />
      }
    >
      {insights.map((insight) => {
        const color = insight.color
          ? theme.hues[insight.color]
          : theme.series[insight.series];
        return (
          <Panel
            key={insight.id}
            title={insight.label}
            icon={insight.icon}
            color={color}
            aside={<Text weight="semibold">{insight.figure}</Text>}
          >
            <View style={styles.notes}>
              <Text size="mini" tone="muted">
                {insight.aim}
              </Text>
              {insight.note && (
                <Text size="mini" tone="muted">
                  {insight.note}
                </Text>
              )}
            </View>
            <GoalFigure plot={insight.plot} color={color} />
          </Panel>
        );
      })}
    </Section>
  );
}

function GoalFigure({ plot, color }: { plot: GoalPlot; color: string }) {
  const theme = useTheme();
  const line = { fill: "none", stroke: color, strokeWidth: 2 } as const;
  return (
    <View importantForAccessibility="no-hide-descendants" style={styles.figure}>
      <View style={styles.plot}>
        {plot.kind === "past" ? (
          <View style={[styles.bars, { gap: plot.bars.length > 30 ? 1 : 4 }]}>
            {plot.bars.map(({ from, height, reached }) => (
              <View
                key={from}
                style={[
                  styles.bar,
                  {
                    height: `${height}%`,
                    backgroundColor: reached ? color : faded(color, 0.28),
                  },
                ]}
              />
            ))}
          </View>
        ) : (
          <>
            <Svg
              width="100%"
              height="100%"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              <Path d={plot.area} fill={soft(color)} />
              <Path
                {...line}
                d={plot.line}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
              {plot.lead && (
                <Path
                  {...line}
                  d={plot.lead}
                  strokeDasharray={[1, 5]}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </Svg>
            <View
              style={[
                styles.now,
                {
                  left: `${plot.now.left}%`,
                  bottom: `${plot.now.bottom}%`,
                  backgroundColor: color,
                  borderColor: theme.card,
                },
              ]}
            />
          </>
        )}
        <View
          style={[
            styles.target,
            {
              bottom: `${plot.target}%`,
              borderColor: faded(theme.foreground, 0.4),
            },
          ]}
        />
      </View>
      <View style={styles.ends}>
        {plot.ends.map((end, i) => (
          <Text key={i} size="micro" tone="muted">
            {end}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notes: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  figure: { gap: 8 },
  plot: { height: 88 },
  bars: { flex: 1, flexDirection: "row", alignItems: "flex-end" },
  bar: { flex: 1, minHeight: 2, borderRadius: 3 },
  now: {
    position: "absolute",
    width: 16,
    height: 16,
    marginLeft: -8,
    marginBottom: -8,
    borderWidth: 3,
    borderRadius: 8,
  },
  target: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1.5,
    borderStyle: "dashed",
  },
  ends: { flexDirection: "row", justifyContent: "space-between" },
});
