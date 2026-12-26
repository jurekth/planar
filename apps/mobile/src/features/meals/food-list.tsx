import { CheckIcon, PlusIcon } from "@newfront/ui/components/icons";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Heading } from "../../components/text";
import { useTheme } from "../../lib/theme";

/** Foods under a title. The first few show before asking for the rest. */
export function FoodGroup({
  title,
  aside,
  brief,
  children,
}: {
  title: string;
  aside?: ReactNode;
  brief: number;
  children: ReactNode[];
}) {
  const [all, setAll] = useState(false);
  return (
    <View>
      <View style={styles.head}>
        <Heading size="small" style={styles.fill}>
          {title}
        </Heading>
        {aside}
      </View>
      {all ? children : children.slice(0, brief)}
      {!all && children.length > brief && (
        <View style={styles.more}>
          <Button
            size="small"
            variant="plain"
            label={`Show ${children.length - brief} more`}
            onPress={() => setAll(true)}
          />
        </View>
      )}
    </View>
  );
}

/** Adds what its line shows at once, and confirms it with a check mark. */
export function AddButton({
  name,
  added,
  pending,
  onAdd,
}: {
  name: string;
  added: boolean;
  pending: boolean;
  onAdd: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={added ? `${name} added` : `Add ${name}`}
      accessibilityState={{ disabled: pending }}
      disabled={pending}
      hitSlop={6}
      onPress={onAdd}
      style={({ pressed }) => [
        styles.add,
        {
          backgroundColor: added
            ? theme.primary
            : pressed
              ? theme.pressed
              : theme.control,
        },
        pending && !added && styles.disabled,
      ]}
    >
      <Icon
        of={added ? CheckIcon : PlusIcon}
        size={18}
        color={added ? theme.onPrimary : theme.foreground}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", minHeight: 36 },
  more: { flexDirection: "row", marginLeft: -12 },
  add: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.45 },
});
