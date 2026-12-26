import {
  markText,
  nearestMark,
  type InsightPlot,
  type Mark,
} from "@newfront/data/insight-charts";
import type { Series } from "@newfront/data/vitals";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Line, Path } from "react-native-svg";
import { soft } from "../../components/figures";
import { Scrub } from "../../components/scrub";
import { Text } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";

const height = 104;
/** How near a finger must come to one of many scattered marks. */
const reach = 44;

/** The picture of a finding. Touching it reads out the nearest mark. */
export function PlotFigure({
  plot,
  series,
}: {
  plot: InsightPlot;
  series: Series;
}) {
  const theme = useTheme();
  const color = theme.series[series];
  const light = faded(color, 0.45);
  const [width, setWidth] = useState(1);
  const [pointed, point] = useState<number>();
  const { label, marks, band, levels, trend, curve, names, centered } = plot;
  const mark = pointed === undefined ? undefined : marks[pointed];
  // In a week there are few marks, on top of their curve.
  const dot = curve ? 9 : 6;
  return (
    <View style={styles.figure}>
      <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        <Scrub
          label={label}
          reading={mark ? markText(mark) : `${marks.length} values`}
          onStep={(by) =>
            point(Math.max(0, Math.min(marks.length - 1, (pointed ?? -1) + by)))
          }
          onScrub={({ x, y }, dragged) => {
            const next = nearestMark(
              plot,
              { left: x * width, bottom: (1 - y) * height },
              { width, height },
              reach,
            );
            // Tapping the same mark again lets go of it.
            point(!dragged && next === pointed ? undefined : next);
          }}
          style={styles.plot}
        >
          {band !== undefined && (
            <View
              style={[
                styles.band,
                { left: `${band}%`, backgroundColor: soft(color) },
              ]}
            />
          )}
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {curve && (
              <>
                <Path
                  d={curve}
                  fill="none"
                  stroke={light}
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />
                <Dots marks={marks} size={dot + 4} color={theme.card} />
              </>
            )}
            <Dots
              marks={marks.filter(({ strong }) => !strong)}
              size={dot}
              color={light}
            />
            <Dots
              marks={marks.filter(({ strong }) => strong)}
              size={dot}
              color={color}
            />
            {trend && (
              <Line
                {...trend}
                stroke={color}
                strokeWidth={2.5}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </Svg>
          {levels.map(({ from, to, bottom }) => (
            <View
              key={from}
              style={[
                styles.level,
                {
                  left: `${from}%`,
                  width: `${to - from}%`,
                  bottom: `${bottom}%`,
                  backgroundColor: color,
                },
              ]}
            />
          ))}
          {mark && <Tip mark={mark} color={color} />}
        </Scrub>
      </View>
      <View
        importantForAccessibility="no-hide-descendants"
        style={styles.names}
      >
        {names.map((name) => (
          <Text
            key={name}
            size="micro"
            tone="muted"
            align={centered ? "center" : undefined}
            style={centered ? styles.fill : undefined}
          >
            {name}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Many round dots in one shape, as lines without a length but with round ends. */
function Dots({
  marks,
  size,
  color,
}: {
  marks: Mark[];
  size: number;
  color: string;
}) {
  return (
    <Path
      d={marks
        .map(({ left, bottom }) => `M${left},${100 - bottom}h0.01`)
        .join("")}
      stroke={color}
      strokeWidth={size}
      strokeLinecap="round"
      vectorEffect="non-scaling-stroke"
    />
  );
}

/** The mark that is read, and what it says on the side with more room. */
function Tip({ mark, color }: { mark: Mark; color: string }) {
  const theme = useTheme();
  const { left, bottom, when, values } = mark;
  const before = left > 50;
  return (
    <>
      <View
        style={[
          styles.pointed,
          {
            left: `${left}%`,
            bottom: `${bottom}%`,
            backgroundColor: color,
            borderColor: theme.card,
          },
        ]}
      />
      <View
        style={[
          styles.tip,
          {
            bottom: `${bottom}%`,
            maxWidth: `${before ? left : 100 - left}%`,
            backgroundColor: theme.foreground,
          },
          before ? { right: `${100 - left}%` } : { left: `${left}%` },
        ]}
      >
        <Text size="micro" color={faded(theme.background, 0.7)}>
          {when}
        </Text>
        {values.map(({ label, value }) => (
          <Text key={label} size="mini" color={theme.background}>
            {label}{" "}
            <Text size="mini" weight="semibold" color={theme.background}>
              {value}
            </Text>
          </Text>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  figure: { gap: 8 },
  plot: { height },
  band: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: 8,
  },
  level: { position: "absolute", height: 2, marginBottom: -1 },
  names: { flexDirection: "row", justifyContent: "space-between" },
  pointed: {
    position: "absolute",
    width: 14,
    height: 14,
    marginLeft: -7,
    marginBottom: -7,
    borderWidth: 2,
    borderRadius: 7,
  },
  tip: {
    position: "absolute",
    marginHorizontal: 10,
    marginBottom: 12,
    gap: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
});
