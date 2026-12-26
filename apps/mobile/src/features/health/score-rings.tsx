import { dayNote } from "@newfront/data/days";
import { latestScores, type Series } from "@newfront/data/vitals";
import { scoreLevel, type ScoredReading } from "@newfront/domain";
import { Pressable, StyleSheet, View } from "react-native";
import { Arc, Gauge, soft } from "../../components/figures";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

/** The latest scores as rings. Each one opens its history below. */
export function ScoreRings({
  readings,
  today,
  selected,
  onSelect,
}: {
  readings: ScoredReading[];
  /** The day in the heading. Scores from earlier days name theirs. */
  today: string;
  selected: Series;
  onSelect: (key: Series) => void;
}) {
  const theme = useTheme();
  const rings = latestScores(readings);
  if (!rings.length) return null;
  return (
    <Panel style={styles.panel}>
      <Gauge
        size={124}
        arcs={rings.map(({ series, value }, i) => (
          <Arc
            key={series}
            series={series}
            radius={89 - i * 23}
            width={19}
            length={value / 100}
          />
        ))}
      />
      <View style={styles.rows}>
        {rings.map(({ series, label, value, day }) => {
          const note = [
            scoreLevel(value),
            ...(day === today ? [] : [dayNote(day)]),
          ].join(" · ");
          const chosen = series === selected;
          const color = theme.series[series];
          return (
            <Pressable
              key={series}
              accessibilityRole="button"
              accessibilityLabel={`${label} score, ${value}, ${note}`}
              accessibilityState={{ selected: chosen }}
              onPress={() => onSelect(series)}
              style={({ pressed }) => [
                styles.row,
                chosen && { backgroundColor: soft(color) },
                pressed && { backgroundColor: theme.control },
              ]}
            >
              <View style={[styles.key, { backgroundColor: color }]} />
              <View style={styles.fill}>
                <Text weight="medium">{label}</Text>
                <Text size="mini" tone="muted" numberOfLines={1}>
                  {note}
                </Text>
              </View>
              <Text size="title" weight="semibold">
                {value}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: { flexDirection: "row", alignItems: "center", paddingRight: 8 },
  rows: { flex: 1, gap: 2 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  key: { width: 4, height: 32, borderRadius: 2 },
});
