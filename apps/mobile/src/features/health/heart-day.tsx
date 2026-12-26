import {
  heartFigures,
  heartSpans,
  plotHeart,
  useHeart,
} from "@newfront/data/heart";
import { useRecordsOf } from "@newfront/data/records";
import type { Workout } from "@newfront/data/workouts";
import type { HeartDay, ScoredReading } from "@newfront/domain";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Line, Path } from "react-native-svg";
import { Button } from "../../components/controls";
import { KpiCard, Value } from "../../components/figures";
import { Columns, Panel } from "../../components/panel";
import { Scrub } from "../../components/scrub";
import { Text } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";

/** Heart rate through one day, with the sleep and workouts behind it. */
export function HeartPanel({
  day,
  readings,
}: {
  day: string;
  readings: ScoredReading[];
}) {
  const heart = useHeart(day);
  const workouts = useRecordsOf("workout").data ?? [];
  if (heart.data)
    return (
      <HeartChart
        key={day}
        heart={heart.data}
        readings={readings}
        workouts={workouts}
      />
    );
  if (heart.data === null) return null;
  return (
    <Panel title="Heart rate" style={styles.waiting}>
      {heart.isError && (
        <>
          <Text tone="muted">Couldn’t load your heart rate.</Text>
          <Button
            size="small"
            variant="secondary"
            label="Try again"
            onPress={() => void heart.refetch()}
          />
        </>
      )}
    </Panel>
  );
}

function HeartChart({
  heart,
  readings,
  workouts,
}: {
  heart: HeartDay;
  readings: ScoredReading[];
  workouts: Workout[];
}) {
  const theme = useTheme();
  const [chosen, choose] = useState<number>();
  const spans = heartSpans(heart.day, readings, workouts);
  const plot = plotHeart(heart, spans);
  const { recorded } = plot;
  // The latest until another is chosen, which a new sync may have removed.
  const picked = chosen !== undefined && recorded.includes(chosen);
  const at = picked ? chosen : recorded.at(-1)!;
  const index = recorded.indexOf(at);
  const summary = plot.summary(at);
  const color = theme.series.restingHeartRate;
  return (
    <>
      <Columns count={2}>
        {heartFigures(heart, spans).map((figure) => (
          <KpiCard key={figure.label} series="restingHeartRate" {...figure} />
        ))}
      </Columns>
      <Panel title="Heart rate">
        <View accessible style={styles.summary}>
          <Value size="title">{summary.value}</Value>
          <Text size="mini" tone="muted">
            {summary.note}
          </Text>
        </View>
        {plot.key.length > 0 && (
          <View style={styles.key}>
            {plot.key.map(({ series, label, from, text }) => (
              <View key={from} accessible style={styles.part}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: theme.series[series] },
                  ]}
                />
                <Text size="mini" tone="muted">
                  {label}{" "}
                  <Text size="mini" weight="semibold">
                    {text}
                  </Text>
                </Text>
              </View>
            ))}
          </View>
        )}
        <View>
          <View style={styles.chart}>
            <Scrub
              label="Heart rate through the day"
              reading={`${summary.value}, ${summary.note}`}
              onStep={(by) => {
                // Half an hour at a time, as five minutes would take all day.
                const next = Math.min(
                  recorded.length - 1,
                  Math.max(0, index + by * 6),
                );
                choose(recorded[next]);
              }}
              onScrub={(spot, dragged) => {
                const nearest = plot.nearest(spot.x * 100);
                choose(
                  !dragged && picked && nearest === at ? undefined : nearest,
                );
              }}
              style={styles.plot}
            >
              {plot.spans.map(({ series, from, left, width }) => (
                <View
                  key={from}
                  style={[
                    styles.span,
                    {
                      left: `${left}%`,
                      width: `${width}%`,
                      backgroundColor: faded(theme.series[series], 0.14),
                    },
                  ]}
                />
              ))}
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                {plot.marks.map((mark) => (
                  <Line
                    key={mark}
                    x2={100}
                    y1={mark}
                    y2={mark}
                    stroke={theme.border}
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <Path d={plot.band} fill={faded(color, 0.22)} />
                <Path
                  d={plot.line}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </Svg>
              {picked && (
                <View
                  style={[
                    styles.cursor,
                    {
                      left: `${plot.x(at)}%`,
                      backgroundColor: faded(theme.foreground, 0.3),
                    },
                  ]}
                />
              )}
              <View
                style={[
                  styles.mark,
                  {
                    left: `${plot.x(at)}%`,
                    top: `${plot.y(at)}%`,
                    backgroundColor: color,
                    borderColor: theme.card,
                  },
                ]}
              />
            </Scrub>
            <View
              style={styles.scale}
              importantForAccessibility="no-hide-descendants"
            >
              {plot.scale.map((rate) => (
                <Text key={rate} size="micro" tone="muted">
                  {rate}
                </Text>
              ))}
            </View>
          </View>
          <View
            style={styles.hours}
            importantForAccessibility="no-hide-descendants"
          >
            {plot.hours.map((hour, i) => (
              <Text key={i} size="micro" tone="muted">
                {hour}
              </Text>
            ))}
          </View>
        </View>
      </Panel>
    </>
  );
}

const styles = StyleSheet.create({
  /** As tall as the chart that is on its way. */
  waiting: { minHeight: 300, alignItems: "flex-start" },
  summary: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: 8,
  },
  key: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4 },
  part: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chart: { flexDirection: "row", gap: 8 },
  plot: { flex: 1, height: 180 },
  span: { position: "absolute", top: 0, bottom: 0, borderRadius: 4 },
  cursor: { position: "absolute", top: 0, bottom: 0, width: 1 },
  mark: {
    position: "absolute",
    width: 13,
    height: 13,
    marginLeft: -6.5,
    marginTop: -6.5,
    borderWidth: 2,
    borderRadius: 6.5,
  },
  scale: { justifyContent: "space-between" },
  hours: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
});
