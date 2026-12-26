import type { WeekNutrition } from "@newfront/data/nutrition-score";
import { nutritionSeries } from "@newfront/data/vitals";
import { StyleSheet, View } from "react-native";
import { Arc, Gauge, Meter, ScoreParts } from "../../components/figures";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";

/** How much of each nutrient's target the week's food supplied. */
export function NutritionScore({ week }: { week: WeekNutrition }) {
  return (
    <Panel
      title="Nutrition score"
      aside={
        <Text size="mini" tone="muted">
          {week.kind === "ready" ? "Last 7 days" : week.note}
        </Text>
      }
    >
      {week.kind === "ready" && (
        <>
          <View style={styles.score}>
            <Gauge
              size={120}
              arcs={
                <Arc
                  series={nutritionSeries(week.score.total / 100)}
                  radius={91}
                  width={15}
                  length={week.score.total / 100}
                />
              }
            >
              <Text size="headline" weight="semibold">
                {week.score.total}
              </Text>
              <Text size="mini" tone="muted">
                {week.level}
              </Text>
            </Gauge>
            <View style={styles.fill}>
              <ScoreParts score={week.score} series={nutritionSeries} />
            </View>
          </View>
          {week.lowest.length > 0 && (
            <View style={styles.lowest}>
              <Text size="mini" tone="muted">
                Lowest
              </Text>
              {week.lowest.map(({ id, label, value, reached }) => (
                <View key={id} accessible style={styles.nutrient}>
                  <View style={styles.line}>
                    <Text style={styles.fill}>{label}</Text>
                    <Text weight="medium">{value}</Text>
                  </View>
                  <Meter series={nutritionSeries(reached)} value={reached} />
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  score: { flexDirection: "row", alignItems: "center", gap: 20 },
  lowest: { gap: 12, marginTop: 12 },
  nutrient: { gap: 6 },
  line: { flexDirection: "row", alignItems: "baseline", gap: 8 },
});
