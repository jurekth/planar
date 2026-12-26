import { activityIcon } from "@newfront/data/activity-icon";
import type { Activity, Change } from "@newfront/domain";
import { StyleSheet, View } from "react-native";
import { Button, Problem } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Sheet } from "../../components/sheet";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

/** Activities no longer tracked, to bring back. */
export function ArchivedSheet({
  items,
  pending,
  error,
  onSave,
  onClose,
}: {
  items: Activity[];
  pending: boolean;
  error: string | null;
  onSave: (change: Change) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  return (
    <Sheet
      title="Archived habits"
      onClose={() => {
        if (!pending) onClose();
      }}
    >
      {error && <Problem>{error}</Problem>}
      <View>
        {items.map((item) => (
          <View key={item.id} style={styles.item}>
            <Icon of={activityIcon(item)} size={18} color={theme.muted} />
            <Text weight="medium" numberOfLines={2} style={styles.name}>
              {item.name}
            </Text>
            <Button
              size="small"
              variant="secondary"
              label="Restore"
              accessibilityLabel={`Restore ${item.name}`}
              disabled={pending}
              onPress={() =>
                onSave({ previous: item, next: { ...item, archived: false } })
              }
            />
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
  },
  name: { flex: 1 },
});
