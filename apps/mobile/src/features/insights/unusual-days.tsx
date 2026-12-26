import type { Measure } from "@newfront/data/health-measures";
import {
  trackPosition,
  unusualDays,
  unusualText,
} from "@newfront/data/unusual-days";
import type { Series } from "@newfront/data/vitals";
import type { ScoredReading } from "@newfront/domain";
import { Pressable, StyleSheet, View } from "react-native";
import { soft } from "../../components/figures";
import { Icon } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";

/** What was out of the ordinary, over how far it was from usual. */
export function UnusualDays({
  readings,
  measures,
  through,
  period,
  selected,
  onSelect,
}: {
  readings: ScoredReading[];
  measures: Measure[];
  through: string;
  period: number;
  selected: { series: Series; day?: string };
  onSelect: (series: Series, day: string) => void;
}) {
  const theme = useTheme();
  const days = unusualDays(readings, measures, through, period);
  return (
    <Panel title="Days that stood out">
      {days.length ? (
        <View style={styles.rows}>
          {days.map((unusual) => {
            const { day, measure } = unusual;
            const { date, label, value, delta } = unusualText(unusual);
            const color = theme.series[measure.key];
            const chosen =
              selected.series === measure.key && selected.day === day;
            return (
              <Pressable
                key={day}
                accessibilityRole="button"
                accessibilityLabel={`${date}. ${label} ${value}, ${delta} from usual`}
                accessibilityState={{ selected: chosen }}
                onPress={() => onSelect(measure.key, day)}
                style={({ pressed }) => [
                  styles.row,
                  chosen && { backgroundColor: soft(color) },
                  pressed && { backgroundColor: theme.control },
                ]}
              >
                <View style={styles.icon}>
                  <Icon of={measure.icon} size={17} color={color} />
                </View>
                <View style={styles.told}>
                  <View style={styles.line}>
                    <Text numberOfLines={1} style={styles.fill}>
                      {label}{" "}
                      <Text size="mini" tone="muted">
                        {date}
                      </Text>
                    </Text>
                    <Text weight="semibold">{value}</Text>
                    <Text size="mini" tone="muted">
                      {delta}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.track,
                      { backgroundColor: faded(theme.series.neutral, 0.16) },
                    ]}
                  >
                    <View
                      style={[
                        styles.usual,
                        { backgroundColor: faded(theme.series.neutral, 0.45) },
                      ]}
                    />
                    <View
                      style={[
                        styles.mark,
                        {
                          left: `${trackPosition(unusual)}%`,
                          backgroundColor: color,
                        },
                      ]}
                    />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text tone="muted">Nothing unusual in these {period} days.</Text>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  rows: { marginHorizontal: -12, marginBottom: -8 },
  row: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
  },
  icon: { paddingTop: 1 },
  fill: { flex: 1 },
  told: { flex: 1 },
  line: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  track: { height: 6, marginTop: 8, marginBottom: 6, borderRadius: 3 },
  /** The band in the middle is the usual range, and the mark is the day. */
  usual: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: "37.5%",
    width: "25%",
  },
  mark: {
    position: "absolute",
    top: -3,
    width: 12,
    height: 12,
    marginLeft: -6,
    borderRadius: 6,
  },
});
