import type { SummaryPart, Told } from "@newfront/data/insight-text";
import type { Series } from "@newfront/data/vitals";
import { type ComponentProps, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { soft } from "../../components/figures";
import { Icon, type IconSource } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

/** One finding over a small picture of the days behind it. */
export function InsightCard({
  series,
  icon,
  told: { label, figure, after },
  children,
}: {
  series: Series;
  icon: IconSource;
  told: Told;
  children?: ReactNode;
}) {
  const color = useTheme().series[series];
  return (
    <Panel>
      <View style={styles.head}>
        <SeriesIcon icon={icon} color={color} />
        <View accessible style={styles.told}>
          <Text size="body" weight="medium">
            {label}
          </Text>
          <Text tone="muted">
            <Text weight="semibold" color={color}>
              {figure}
            </Text>
            {after && " " + after}
          </Text>
        </View>
      </View>
      {children}
    </Panel>
  );
}

/** An icon on a disc in a measure's color. */
export function SeriesIcon({
  icon,
  color,
}: {
  icon: IconSource;
  color: string;
}) {
  return (
    <View style={[styles.icon, { backgroundColor: soft(color) }]}>
      <Icon of={icon} size={17} color={color} />
    </View>
  );
}

/** What a period came to, as one sentence with its figures in color. */
export function Summary({
  opening = "You",
  parts,
  onSelect,
  size = "section",
  style,
}: {
  opening?: string;
  parts: SummaryPart[];
  /** Makes the figures lead somewhere. */
  onSelect?: (index: number) => void;
} & Pick<ComponentProps<typeof Text>, "size" | "style">) {
  const theme = useTheme();
  return (
    <Text size={size} weight="medium" tone="muted" style={style}>
      {opening}{" "}
      {parts.map(({ id, series, words: [before, after], figure }, i) => (
        <Text key={id} size={size} weight="medium" tone="muted" style={style}>
          {i > 0 && (i === parts.length - 1 ? " and " : ", ")}
          {before}{" "}
          <Text
            size={size}
            weight="semibold"
            color={theme.series[series]}
            style={style}
            {...(onSelect && {
              accessibilityRole: "link",
              onPress: () => onSelect(i),
            })}
          >
            {figure}
          </Text>
          {after && " " + after}
        </Text>
      ))}
      .
    </Text>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  told: { flex: 1 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
});
