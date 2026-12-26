import { plotTrend, type Trend } from "@newfront/data/trend";
import { useId, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  Defs,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import { faded, useTheme } from "../lib/theme";
import { Value } from "./figures";
import { Panel } from "./panel";
import { Scrub } from "./scrub";
import { Text } from "./text";

/** One measure over time. Touching the plot reads out the nearest day. */
export function TrendChart({
  label,
  selected,
  onSelect,
  actions,
  children,
  ...trend
}: Trend & {
  label: string;
  selected?: string;
  onSelect: (day: string | undefined) => void;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const fade = useId();
  const { points, series, format, range, bars } = trend;
  const color = theme.series[series];
  const plot = plotTrend(trend);
  const { x, y, line } = plot;
  const point = points.find((p) => p.day === selected);
  const summary = points.length ? plot.summary(point) : null;
  const key = points.length ? plot.key(point) : [];
  const read = point ?? points.at(-1);
  const step = (by: number) => {
    const index = point ? points.indexOf(point) + by : points.length - 1;
    if (points[index]) onSelect(points[index].day);
  };
  return (
    <Panel title={label} aside={actions}>
      {summary && (
        <View accessible style={styles.summary}>
          <Value size="title">{summary.value}</Value>
          <Text size="mini" tone="muted">
            {summary.note}
          </Text>
        </View>
      )}
      {key.length > 0 && (
        <View style={styles.key}>
          {key.map(({ series, label, text }) => (
            <View key={series} accessible style={styles.part}>
              <View
                style={[styles.dot, { backgroundColor: theme.series[series] }]}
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
      {points.length < 2 ? (
        <Text tone="muted">Not enough readings for a trend.</Text>
      ) : (
        <View>
          <View style={styles.trend}>
            <Scrub
              label={label}
              reading={`${plot.named(read!.day)}, ${plot.reading(read!)}`}
              onStep={step}
              onScrub={(spot, dragged) => {
                const day = plot.nearest(spot.x * 100);
                // Tapping the chosen day again lets go of it.
                onSelect(!dragged && day === selected ? undefined : day);
              }}
              style={styles.plot}
            >
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <Defs>
                  <LinearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={color} stopOpacity={0.22} />
                    <Stop offset="1" stopColor={color} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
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
                {plot.band && (
                  <Rect
                    width={100}
                    {...plot.band}
                    fill={faded(theme.series.inRange, 0.12)}
                  />
                )}
                {!bars && (
                  <>
                    {!range && (
                      <Path fill={`url(#${fade})`} d={line + "V100H0Z"} />
                    )}
                    <Path
                      d={line}
                      fill="none"
                      stroke={range ? theme.muted : color}
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  </>
                )}
              </Svg>
              {bars &&
                points.map((p) => (
                  <View
                    key={p.day}
                    style={[
                      styles.bar,
                      {
                        left: `${x(p.day) - plot.slot * 0.32}%`,
                        width: `${plot.slot * 0.64}%`,
                        top: `${y(p.value)}%`,
                        backgroundColor: p.parts ? "transparent" : color,
                        opacity: point && p !== point ? 0.4 : 1,
                      },
                    ]}
                  >
                    {p.parts?.map((value, i) => (
                      <View
                        key={i}
                        style={{
                          flexGrow: value,
                          flexBasis: 0,
                          backgroundColor: theme.series[key[i]!.series],
                        }}
                      />
                    ))}
                  </View>
                ))}
              {plot.average !== null && (
                <View
                  style={[
                    styles.average,
                    {
                      top: `${plot.average}%`,
                      borderColor: faded(theme.foreground, 0.35),
                    },
                  ]}
                />
              )}
              {point && !bars && (
                <View
                  style={[
                    styles.cursor,
                    {
                      left: `${x(point.day)}%`,
                      backgroundColor: faded(theme.foreground, 0.3),
                    },
                  ]}
                />
              )}
              {!bars &&
                // Results are few and far between, so each one is marked.
                (range ? points : [read!]).map((p) => (
                  <View
                    key={range ? p.day : "mark"}
                    style={[
                      styles.mark,
                      p === read && styles.current,
                      {
                        left: `${x(p.day)}%`,
                        top: `${y(p.value)}%`,
                        backgroundColor: theme.series[plot.status(p.value)],
                        borderColor: theme.card,
                      },
                    ]}
                  />
                ))}
            </Scrub>
            <View
              style={styles.scale}
              importantForAccessibility="no-hide-descendants"
            >
              {plot.scale.map((value) => (
                <Text key={value} size="micro" tone="muted">
                  {format(value)}
                </Text>
              ))}
            </View>
          </View>
          <View style={styles.dates}>
            {plot.dates.map((date, i) => (
              <Text key={i} size="micro" tone="muted">
                {date}
              </Text>
            ))}
          </View>
        </View>
      )}
      {children}
    </Panel>
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: 8,
  },
  key: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4 },
  part: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  trend: { flexDirection: "row", gap: 8 },
  plot: { flex: 1, height: 180 },
  bar: {
    position: "absolute",
    bottom: 0,
    minHeight: 2,
    borderRadius: 4,
    // Parts stack from the bottom up.
    flexDirection: "column-reverse",
    gap: 1.5,
    overflow: "hidden",
  },
  average: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: "dashed",
  },
  cursor: { position: "absolute", top: 0, bottom: 0, width: 1 },
  mark: {
    position: "absolute",
    width: 10,
    height: 10,
    marginLeft: -5,
    marginTop: -5,
    borderWidth: 1.5,
    borderRadius: 5,
  },
  current: {
    width: 13,
    height: 13,
    marginLeft: -6.5,
    marginTop: -6.5,
    borderWidth: 2,
    borderRadius: 6.5,
  },
  scale: { justifyContent: "space-between" },
  dates: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
});
