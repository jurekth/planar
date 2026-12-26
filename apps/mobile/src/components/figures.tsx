import type { Score } from "@newfront/domain";
import { scorePartLabels, type Series } from "@newfront/data/vitals";
import { type ComponentProps, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import { faded, strengths, useTheme } from "../lib/theme";
import type { IconSource } from "./icon";
import { Panel } from "./panel";
import { Text } from "./text";

/** A measure's color behind its own marks. */
export const soft = (color: string) => faded(color, 0.14);

/** A formatted value whose numbers lead and whose units step back. */
export function Value({
  children,
  size = "title",
  weight = "semibold",
  ...props
}: Omit<ComponentProps<typeof Text>, "children"> & { children: string }) {
  return (
    <Text size={size} weight={weight} numberOfLines={1} {...props}>
      {children.split(/([\d.,:]+)/).map((text, i) =>
        // Splitting by a captured group puts the numbers at odd positions.
        i % 2 || text === "—"
          ? text
          : !!text && (
              <Text
                key={i}
                size={size === "hero" ? "title" : "mini"}
                weight="medium"
                tone="muted"
                style={styles.unit}
              >
                {text}
              </Text>
            ),
      )}
    </Text>
  );
}

/** One measure's figure and comparison. */
export function KpiCard({
  series,
  icon,
  label,
  value,
  note,
  against,
  selected = false,
  onSelect,
}: {
  series: Series;
  icon: IconSource;
  label: string;
  value: string;
  note?: string;
  /** What the note compares with, for screen readers. */
  against?: string;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const color = useTheme().series[series];
  return (
    <Panel
      title={label}
      icon={icon}
      color={color}
      label={[label, value, note && [note, against].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(", ")}
      onPress={onSelect}
      selected={selected}
    >
      <View style={styles.kpi}>
        <Value>{value}</Value>
        {note && (
          <Text size="mini" tone="muted" numberOfLines={1}>
            {note}
          </Text>
        )}
      </View>
    </Panel>
  );
}

/**
 * An arc on its own track. `start` and `length` are fractions of a full turn from the
 * top. Without a start its round end is centered on the top, so nested rings line up.
 */
export function Arc({
  series,
  radius,
  start,
  length,
  width = 17,
  round = true,
  track = true,
}: {
  series: Series;
  radius: number;
  start?: number;
  length: number;
  width?: number;
  round?: boolean;
  track?: boolean;
}) {
  const color = useTheme().series[series];
  const around = 2 * Math.PI * radius;
  // Round ends reach past the line, so it is shortened to end at the value.
  const end = round ? width / 2 / around : 0;
  const drawn = Math.max(
    0.001,
    start === undefined
      ? Math.min(length - end, 1 - 2 * end)
      : Math.min(1, length) - 2 * end,
  );
  return (
    <G fill="none" strokeWidth={width}>
      {track && <Circle r={radius} stroke={soft(color)} />}
      {length > 0 && (
        <Circle
          r={radius}
          stroke={color}
          strokeLinecap={round ? "round" : "butt"}
          strokeDasharray={[drawn * around, around]}
          transform={`rotate(${(start === undefined ? 0 : start + end) * 360 - 90})`}
        />
      )}
    </G>
  );
}
/** One or more arcs around a figure. */
export function Gauge({
  arcs,
  size,
  children,
}: {
  arcs: ReactNode;
  size: number;
  children?: ReactNode;
}) {
  return (
    <View style={[styles.gauge, { width: size, height: size }]}>
      <Svg
        width={size}
        height={size}
        viewBox="-100 -100 200 200"
        style={StyleSheet.absoluteFill}
      >
        {arcs}
      </Svg>
      {children}
    </View>
  );
}

export function Meter({
  series,
  color,
  value,
}: {
  series?: Series;
  /** Where it doesn't stand for a measure. */
  color?: string;
  value: number;
}) {
  const theme = useTheme();
  const fill = color ?? theme.series[series ?? "neutral"];
  return (
    <View style={[styles.meter, { backgroundColor: soft(fill) }]}>
      <View
        style={[
          styles.meterFill,
          {
            width: `${Math.min(1, Math.max(0, value)) * 100}%`,
            backgroundColor: fill,
          },
        ]}
      />
    </View>
  );
}

/** Where a score's points came from. */
export function ScoreParts({
  score,
  series,
}: {
  score: Score;
  /** One for all, or one for the part of its points that each earned. */
  series: Series | ((earned: number) => Series);
}) {
  return (
    <View style={styles.parts}>
      {score.parts.map(({ id, points, of, value, full }) => {
        const [label, detail] = scorePartLabels[id];
        return (
          <View key={id} accessible style={styles.part}>
            <View style={styles.partHead}>
              <View style={styles.fill}>
                <Text weight="medium">{label}</Text>
                <Text size="mini" tone="muted">
                  {detail(value, full)}
                </Text>
              </View>
              <Text weight="medium">
                {points}
                <Text size="mini" tone="muted">
                  {" / " + of}
                </Text>
              </Text>
            </View>
            <Meter
              series={
                typeof series === "function" ? series(points / of) : series
              }
              value={points / of}
            />
          </View>
        );
      })}
    </View>
  );
}

/** Several values side by side, each under its color and name. */
export function Figures({
  items,
}: {
  items: { series: Series; label: string; value: string; note?: string }[];
}) {
  const theme = useTheme();
  return (
    <View style={styles.figures}>
      {items.map((item) => (
        <View key={item.label} accessible style={styles.figure}>
          <View style={styles.figureName}>
            <View
              style={[
                styles.key,
                { backgroundColor: theme.series[item.series] },
              ]}
            />
            <Text size="mini" tone="muted" numberOfLines={1}>
              {item.label}
            </Text>
          </View>
          <Value size="section">{item.value}</Value>
          {item.note && (
            <Text size="mini" tone="muted">
              {item.note}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}

/** A square on a color's scale of entry levels. */
export function Dot({
  level,
  color,
  size = 18,
}: {
  level: number;
  color: string;
  size?: number;
}) {
  const { empty } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 3,
        backgroundColor: level ? faded(color, strengths[level]!) : empty,
      }}
    />
  );
}

const styles = StyleSheet.create({
  // Not drawn together like the number it follows.
  unit: { letterSpacing: 0 },
  fill: { flex: 1 },
  kpi: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
  },
  gauge: { alignItems: "center", justifyContent: "center" },
  meter: { height: 6, borderRadius: 3, overflow: "hidden" },
  meterFill: { height: 6, borderRadius: 3 },
  parts: { gap: 16 },
  part: { gap: 6 },
  partHead: { flexDirection: "row", alignItems: "flex-end", gap: 12 },
  figures: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  figure: { flexGrow: 1, flexBasis: 72 },
  figureName: { flexDirection: "row", alignItems: "center", gap: 6 },
  key: { width: 8, height: 8, borderRadius: 4 },
});
