import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Icon, type IconSource } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Heading, Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

/** Settings that belong together, under their name. */
export function SettingsGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.group}>
      <Heading size="small" tone="muted" style={styles.title}>
        {title}
      </Heading>
      <Panel style={styles.panel}>{children}</Panel>
    </View>
  );
}

/** One setting: its name, how it stands and its control below or beside them. */
export function Setting({
  icon,
  label,
  note,
  failed = false,
  beside = false,
  children,
}: {
  icon?: IconSource;
  label: string;
  note?: string;
  /** The note says what went wrong. */
  failed?: boolean;
  /** The control is small enough to stand on the right. */
  beside?: boolean;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.setting, beside && styles.row]}>
      <View style={[styles.row, styles.shrink]}>
        {icon && (
          <View style={[styles.icon, { backgroundColor: theme.control }]}>
            <Icon of={icon} size={20} color={theme.foreground} />
          </View>
        )}
        <View style={styles.text}>
          <Text weight="semibold">{label}</Text>
          {note && (
            <Text
              size="mini"
              tone={failed ? "danger" : "muted"}
              accessibilityLiveRegion="polite"
            >
              {note}
            </Text>
          )}
        </View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8, marginBottom: 8 },
  title: { paddingHorizontal: 4 },
  panel: { flexGrow: 0, gap: 24 },
  setting: { gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  shrink: { flexShrink: 1, flexGrow: 1 },
  text: { flex: 1, gap: 2 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
