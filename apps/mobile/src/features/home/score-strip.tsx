import { useLatestScores } from "@newfront/data/dashboard";
import { dayNote } from "@newfront/data/days";
import type { WeekNutrition } from "@newfront/data/nutrition-score";
import { nutritionSeries, type Series } from "@newfront/data/vitals";
import { scoreLevel } from "@newfront/domain";
import { StyleSheet, View } from "react-native";
import { Button, Loading } from "../../components/controls";
import { Arc, Gauge } from "../../components/figures";
import { Panel } from "../../components/panel";
import { Press } from "../../components/press";
import { Text } from "../../components/text";
import { useNavigation } from "../../lib/navigation";
import { HealthOffer } from "../health/health-setup";

/** One score in the row. */
function Score({
  series,
  label,
  value,
  note,
  onOpen,
}: {
  series: Series;
  label: string;
  /** Out of 100, or null while it is unknown. */
  value: number | null;
  note: string;
  onOpen: () => void;
}) {
  return (
    <Press
      depth={0.95}
      accessibilityRole="button"
      accessibilityLabel={[label, value, note].filter(Boolean).join(", ")}
      onPress={onOpen}
      style={() => styles.score}
    >
      <Gauge
        size={70}
        arcs={
          <Arc
            series={series}
            radius={90}
            width={18}
            length={(value ?? 0) / 100}
          />
        }
      >
        <Text size="title" weight="semibold" maxFontSizeMultiplier={1.15}>
          {value ?? "—"}
        </Text>
      </Gauge>
      <View style={styles.words}>
        <Text weight="medium" numberOfLines={1}>
          {label}
        </Text>
        <Text size="mini" tone="muted" align="center" numberOfLines={2}>
          {note}
        </Text>
      </View>
    </Press>
  );
}
function Nutrition({ week }: { week: WeekNutrition }) {
  const { open } = useNavigation();
  const ready = week.kind === "ready";
  return (
    <Score
      series={nutritionSeries(ready ? week.score.total / 100 : 0)}
      label="Nutrition"
      value={ready ? week.score.total : null}
      note={ready ? week.level : week.note}
      onOpen={() => open("/nutrition")}
    />
  );
}

/** The latest scores, or a way to get them. Each opens its screen. */
export function ScoreStrip({ today }: { today: string }) {
  const { open } = useNavigation();
  const latest = useLatestScores();
  switch (latest.kind) {
    case "failed":
      return (
        <Panel style={styles.failed}>
          <Text
            tone="muted"
            accessibilityLiveRegion="polite"
            style={styles.fill}
          >
            Couldn’t load your scores.
          </Text>
          <Button
            size="small"
            variant="secondary"
            label="Try again"
            onPress={latest.retry}
          />
        </Panel>
      );
    case "loading":
      return (
        <Panel style={styles.loading}>
          <Loading label="Loading scores" />
        </Panel>
      );
    case "none":
      return null;
    case "offer":
      return (
        <>
          <HealthOffer />
          {latest.nutrition.kind === "ready" && (
            <Panel style={styles.scores}>
              <Nutrition week={latest.nutrition} />
            </Panel>
          )}
        </>
      );
    case "ready":
      return (
        <Panel style={styles.scores}>
          {latest.tiles.map(({ series, label, value, day }) => (
            <Score
              key={series}
              series={series}
              label={label}
              value={value}
              note={day === today ? scoreLevel(value) : dayNote(day)}
              onOpen={() =>
                open(series === "sleepScore" ? "/sleep" : "/health")
              }
            />
          ))}
          <Nutrition week={latest.nutrition} />
        </Panel>
      );
  }
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  failed: { flexGrow: 0, flexDirection: "row", alignItems: "center" },
  loading: { flexGrow: 0, minHeight: 168 },
  scores: { flexGrow: 0, flexDirection: "row", gap: 4, paddingHorizontal: 8 },
  score: { flex: 1, alignItems: "center", gap: 10 },
  words: { alignItems: "center" },
});
