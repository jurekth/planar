import { roundAmount, type TestDefinition } from "@newfront/domain";
import {
  rangeBand,
  rangePlace,
  rangeStatus,
  resultAmount,
  resultScale,
} from "@newfront/data/clinical";
import { CheckIcon, WarningIcon } from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import { Icon } from "../../components/icon";
import { Scrub } from "../../components/scrub";
import { Text } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";

type Range = Pick<TestDefinition, "low" | "high">;
type Measured = Range & { value: number };

/** Says how a value compares with its range. */
export function Status({
  content,
  note,
}: {
  content: Measured;
  /** Follows the comparison, if there is a range. */
  note?: string;
}) {
  const theme = useTheme();
  const status = rangeStatus(content);
  if (!status) return null;
  return (
    <View style={styles.status}>
      <Icon
        of={status.series === "inRange" ? CheckIcon : WarningIcon}
        size={14}
        color={theme.series[status.series]}
      />
      <Text size="mini" tone="muted" numberOfLines={1} style={styles.shrink}>
        {status.label + (note ? " · " + note : "")}
      </Text>
    </View>
  );
}

/** The range as a band on its scale. */
function Band({ start, end }: { start: number; end: number }) {
  const { series } = useTheme();
  return (
    <View
      style={[
        styles.band,
        {
          left: `${start}%`,
          right: `${100 - end}%`,
          backgroundColor: faded(series.inRange, 0.35),
        },
      ]}
    />
  );
}

/** Where a value falls around its range. */
export function RangeBar({ content }: { content: Measured }) {
  const theme = useTheme();
  const place = rangePlace(content);
  if (!place) return null;
  return (
    <View style={[styles.bar, { backgroundColor: theme.pressed }]}>
      <Band {...place} />
      <View
        style={[
          styles.dot,
          {
            left: `${place.at}%`,
            backgroundColor: theme.series[rangeStatus(content)!.series],
            borderColor: theme.card,
          },
        ]}
      />
    </View>
  );
}

/** Slides a result along its test's range. A test without one has no scale to slide on. */
export function RangeSlider({
  test,
  value,
  guide,
  onChange,
}: {
  test: TestDefinition;
  value: number | undefined;
  /** Where the thumb starts while there is no value. */
  guide: number | undefined;
  onChange: (value: number) => void;
}) {
  const theme = useTheme();
  const scale = resultScale(test, value ?? guide);
  if (!scale) return null;
  const { from, to, step } = scale;
  const shown = value ?? guide ?? (from + to) / 2;
  const status = value === undefined ? null : rangeStatus({ ...test, value });
  const slide = (next: number) => {
    const rounded = roundAmount(Math.min(to, Math.max(from, next)));
    if (rounded !== value) onChange(rounded);
  };
  return (
    <Scrub
      label="Result"
      reading={resultAmount(roundAmount(shown), test.unit)}
      onStep={(by) => slide(shown + by * step)}
      onScrub={({ x }) =>
        slide(from + Math.round((x * (to - from)) / step) * step)
      }
      style={styles.slider}
    >
      <View style={[styles.track, { backgroundColor: theme.control }]}>
        <Band {...rangeBand(test, scale)} />
      </View>
      <View
        style={[
          styles.thumb,
          {
            left: `${((shown - from) / (to - from)) * 100}%`,
            borderColor: theme.series[status?.series ?? "neutral"],
          },
        ]}
      />
    </Scrub>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  status: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  band: { position: "absolute", top: 0, bottom: 0, borderRadius: 5 },
  bar: { height: 6, borderRadius: 3 },
  dot: {
    position: "absolute",
    top: -5,
    width: 16,
    height: 16,
    marginLeft: -8,
    borderWidth: 2,
    borderRadius: 8,
  },
  slider: { height: 40 },
  track: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 15,
    height: 10,
    borderRadius: 5,
  },
  thumb: {
    position: "absolute",
    top: 8,
    width: 24,
    height: 24,
    marginLeft: -12,
    borderWidth: 3,
    borderRadius: 12,
    backgroundColor: "#ffffff",
  },
});
