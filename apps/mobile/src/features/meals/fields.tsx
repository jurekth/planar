import {
  ChevronDownIcon,
  ChevronRightIcon,
} from "@newfront/ui/components/icons";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { FigureInput } from "../../components/amount";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

/** A figure to type after its name, with what keeps it from being used. */
export function FigureRow({
  name,
  unit,
  onProblem,
  ...input
}: Omit<ComponentProps<typeof FigureInput>, "style"> & {
  name: string;
  unit: string;
}) {
  const [problem, setProblem] = useState<string>();
  return (
    <View>
      <View style={styles.row}>
        <Text style={styles.fill}>{name}</Text>
        <FigureInput
          {...input}
          placeholder="—"
          onProblem={(next) => {
            setProblem(next);
            onProblem?.(next);
          }}
        />
        <Text size="mini" tone="muted" style={styles.unit}>
          {unit}
        </Text>
      </View>
      {problem && (
        <Text size="mini" tone="danger" align="right">
          {problem}
        </Text>
      )}
    </View>
  );
}

/** Details that open under their title. */
export function Disclosure({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  // Once opened it is only hidden, which keeps what was typed.
  const [opened, setOpened] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => {
          setOpen(!open);
          setOpened(true);
        }}
        style={styles.title}
      >
        <Icon
          of={open ? ChevronDownIcon : ChevronRightIcon}
          size={18}
          color={theme.muted}
        />
        <Text weight="medium">{title}</Text>
      </Pressable>
      {opened && (
        <View style={[styles.details, !open && styles.hidden]}>{children}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 },
  unit: { width: 52 },
  title: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
  },
  details: { gap: 12, paddingBottom: 12 },
  hidden: { display: "none" },
});
