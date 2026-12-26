import type { findInsights } from "@newfront/data/insights";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { soft, Value } from "../../components/figures";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";
import { SeriesIcon } from "./insight-card";
import { Section } from "./section";

type Insights = ReturnType<typeof findInsights>;
type Standout = Insights["standouts"][number];

/** The one day that stands out for each measure that has a best, among all the others. */
export function StandoutDays({ standouts }: { standouts: Standout[] }) {
  if (!standouts.length) return null;
  return (
    <Section title="Standout days">
      {standouts.map((standout) => (
        <Panel key={standout.id} style={styles.standout}>
          <View accessible>
            <Text tone="muted">
              {standout.name} · <Text weight="medium">{standout.date}</Text>
            </Text>
            <Value size="headline">{standout.value}</Value>
          </View>
          <DayBars {...standout} />
        </Panel>
      ))}
    </Section>
  );
}
/** Every recorded day as a bar, with the best one in full color. */
function DayBars({ days, series }: Standout) {
  const color = useTheme().series[series];
  const bars = (best: boolean) =>
    days
      .flatMap((day, i) =>
        day.best === best
          ? `M${i} 100V${100 - Math.max(4, day.share * 100)}h0.75V100Z`
          : [],
      )
      .join("");
  return (
    <Svg
      importantForAccessibility="no-hide-descendants"
      width="100%"
      height={48}
      viewBox={`0 0 ${days.length - 0.25} 100`}
      preserveAspectRatio="none"
    >
      <Path d={bars(false)} fill={faded(color, 0.28)} />
      {/* The outline keeps a single day visible among ninety. */}
      <Path
        d={bars(true)}
        fill={color}
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </Svg>
  );
}

/** The average of what is recorded most, within the range of its days. */
export function Averages({ usual }: { usual: Insights["usual"] }) {
  const theme = useTheme();
  if (!usual.length) return null;
  return (
    <Section title="Usual ranges">
      <Panel style={styles.usual}>
        {usual.map(({ id, series, icon, label, ...measure }) => {
          const color = theme.series[series];
          return (
            <View
              key={id}
              accessible
              accessibilityLabel={`${label}: ${measure.average}. ${measure.range}, from ${measure.least} to ${measure.most}`}
              style={styles.measure}
            >
              <View style={styles.name}>
                <SeriesIcon icon={icon} color={color} />
                <Text weight="medium" numberOfLines={2} style={styles.fill}>
                  {label}
                </Text>
                <Value size="section">{measure.average}</Value>
              </View>
              <View style={[styles.range, { backgroundColor: soft(color) }]}>
                <View
                  style={[
                    styles.half,
                    {
                      left: `${measure.low}%`,
                      right: `${100 - measure.high}%`,
                      backgroundColor: faded(color, 0.5),
                    },
                  ]}
                />
                <View
                  style={[
                    styles.average,
                    {
                      left: `${measure.middle}%`,
                      backgroundColor: color,
                      borderColor: theme.card,
                    },
                  ]}
                />
              </View>
              <View style={styles.ends}>
                <Text size="mini" tone="muted">
                  {measure.least}
                </Text>
                <Text size="mini" tone="muted">
                  {measure.most}
                </Text>
              </View>
            </View>
          );
        })}
      </Panel>
    </Section>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  standout: { gap: 10 },
  usual: { gap: 22 },
  measure: { gap: 8 },
  name: { flexDirection: "row", alignItems: "center", gap: 12 },
  range: { height: 8, borderRadius: 4 },
  half: { position: "absolute", top: 0, bottom: 0, borderRadius: 4 },
  average: {
    position: "absolute",
    top: -6,
    width: 20,
    height: 20,
    marginLeft: -10,
    borderWidth: 3,
    borderRadius: 10,
  },
  ends: { flexDirection: "row", justifyContent: "space-between" },
});
