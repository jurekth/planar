import {
  findInsights,
  insightPeriods,
  useInsightSources,
} from "@newfront/data/insights";
import { enoughToRelate } from "@newfront/domain";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import { PeriodPicker } from "../../components/pickers";
import { Loaded, Screen } from "../../components/screen";
import { Heading, Text } from "../../components/text";
import { useNavigation } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import { useToday } from "../../lib/today";
import { GoalInsights } from "./goal-insights";
import { InsightCard, Summary } from "./insight-card";
import { Averages, StandoutDays } from "./insight-overview";
import { InsightsArt } from "./insights-art";
import { PlotFigure } from "./plot";

/** Only what the recorded days clearly show. */
export function InsightsScreen() {
  return (
    <Loaded label="your insights" query={useInsightSources()}>
      {(data) => <Insights {...data} />}
    </Loaded>
  );
}

function Insights({
  goals,
  sources,
}: NonNullable<ReturnType<typeof useInsightSources>["data"]>) {
  const [period, setPeriod] = useState(90);
  const today = useToday();
  const { since, insights, shared, summary, standouts, usual } = useMemo(
    () => findInsights(sources, today, period),
    [sources, today, period],
  );
  return (
    <Screen>
      <PeriodPicker
        periods={insightPeriods}
        value={period}
        onChange={setPeriod}
      />
      {summary.length > 0 && <Summary parts={summary} style={styles.summary} />}
      {shared === null ? (
        insights.map(({ id, measure, told, plot }) => (
          <InsightCard
            // The marks of another period are different ones.
            key={`${id}-${period}`}
            series={measure.series}
            icon={measure.icon}
            told={told}
          >
            {plot && <PlotFigure plot={plot} series={measure.series} />}
          </InsightCard>
        ))
      ) : (
        <NoFindings shared={shared} period={period} />
      )}
      {shared === null && (
        <Text size="mini" tone="muted">
          Patterns, not proof of a cause.
        </Text>
      )}
      <GoalInsights
        goals={goals}
        sources={sources}
        since={since}
        today={today}
      />
      <StandoutDays standouts={standouts} />
      <Averages usual={usual} />
    </Screen>
  );
}

/** How far the records are from a first pattern, or that they show none. */
function NoFindings({ shared, period }: { shared: number; period: number }) {
  const theme = useTheme();
  const { open } = useNavigation();
  const enough = shared >= enoughToRelate;
  return (
    <View style={styles.empty}>
      <InsightsArt />
      <Heading size="title" align="center" style={styles.title}>
        {enough
          ? `No clear patterns in these ${period} days`
          : `${shared} of ${enoughToRelate} days recorded`}
      </Heading>
      {!enough && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Days recorded"
          accessibilityValue={{ min: 0, max: enoughToRelate, now: shared }}
          style={styles.progress}
        >
          {Array.from({ length: enoughToRelate }, (_, i) => (
            <View
              key={i}
              style={[
                styles.step,
                {
                  backgroundColor:
                    i < shared ? theme.foreground : theme.control,
                },
              ]}
            />
          ))}
        </View>
      )}
      <Text tone="muted" align="center">
        {enough
          ? "Keep recording. Only clear findings are shown."
          : "Patterns need days with two things recorded, such as sleep and mood."}
      </Text>
      {!enough && (
        <View style={styles.actions}>
          <Button
            variant="secondary"
            label="Track habits"
            onPress={() => open("/habits")}
          />
          <Button
            variant="secondary"
            label="Connect health data"
            onPress={() => open("/connections")}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { marginBottom: 8, lineHeight: 27 },
  empty: { alignItems: "center", gap: 8, paddingVertical: 24 },
  title: { marginTop: 12 },
  progress: { flexDirection: "row", gap: 3, marginVertical: 8 },
  step: { width: 14, height: 6, borderRadius: 3 },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
  },
});
