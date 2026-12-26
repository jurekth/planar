import { Children, type ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { faded, useTheme } from "../lib/theme";
import { Icon, type IconSource } from "./icon";
import { Press } from "./press";
import { Heading } from "./text";

/** A rounded surface that groups what belongs together. */
export function Panel({
  title,
  icon,
  color,
  aside,
  onPress,
  label,
  selected = false,
  style,
  children,
}: {
  title?: string;
  icon?: IconSource;
  /** Of the icon. */
  color?: string;
  /** Stands across from the title. */
  aside?: ReactNode;
  onPress?: () => void;
  /** Names it for assistive technology where it can be pressed. */
  label?: string;
  selected?: boolean;
  style?: ViewStyle;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const content = (
    <>
      {(title || aside) && (
        <View style={styles.head}>
          {icon && (
            <Icon of={icon} size={17} color={color ?? theme.foreground} />
          )}
          <Heading size="small" numberOfLines={2} style={styles.title}>
            {title}
          </Heading>
          {aside}
        </View>
      )}
      {children}
    </>
  );
  const surface = [styles.panel, { backgroundColor: theme.card }, style];
  if (!onPress) return <View style={surface}>{content}</View>;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={(pressed) => [
        surface,
        pressed && { backgroundColor: theme.control },
        selected && {
          backgroundColor: color ? faded(color, 0.18) : theme.control,
        },
      ]}
    >
      {content}
    </Press>
  );
}

/** Children side by side in equal columns, wrapping onto further rows. */
export function Columns({
  count,
  gap = 12,
  children,
}: {
  count: number;
  gap?: number;
  children: ReactNode;
}) {
  const items = Children.toArray(children);
  const rows = Array.from({ length: Math.ceil(items.length / count) }, (_, i) =>
    items.slice(i * count, (i + 1) * count),
  );
  return (
    <View style={{ gap }}>
      {rows.map((row, i) => (
        <View key={i} style={[styles.row, { gap }]}>
          {Array.from({ length: count }, (_, j) => (
            <View key={j} style={styles.column}>
              {row[j]}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flexGrow: 1, gap: 12, padding: 16, borderRadius: 22 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 24,
  },
  title: { flex: 1 },
  row: { flexDirection: "row" },
  column: { flex: 1 },
});
