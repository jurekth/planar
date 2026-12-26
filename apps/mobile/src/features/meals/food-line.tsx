import { energyText } from "@newfront/data/foods";
import type { NutrientAmounts } from "@newfront/domain";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";

/** Something eaten, or to eat, with its energy. Pressing it opens it. */
export function FoodLine({
  name,
  detail,
  amounts,
  onOpen,
  children,
}: {
  name: string;
  detail: string;
  amounts: NutrientAmounts;
  onOpen?: () => void;
  /** Stands at the end, apart from what opens the line. */
  children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.line}>
      <Pressable
        accessibilityRole={onOpen && "button"}
        disabled={!onOpen}
        onPress={onOpen}
        style={({ pressed }) => [
          styles.food,
          pressed && { backgroundColor: theme.pressed },
        ]}
      >
        <View style={styles.fill}>
          <Text weight="medium" numberOfLines={1}>
            {name}
          </Text>
          <Text size="mini" tone="muted" numberOfLines={1}>
            {detail}
          </Text>
        </View>
        <Text weight="semibold">
          {energyText(amounts)}
          <Text size="mini" tone="muted">
            {" kcal"}
          </Text>
        </Text>
      </Pressable>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  line: { flexDirection: "row", alignItems: "center", gap: 4 },
  food: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    marginLeft: -10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
  },
});
