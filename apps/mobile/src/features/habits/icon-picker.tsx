import { glyphs } from "@newfront/data/activity-icon";
import { activityIcons, type ActivityIconName } from "@newfront/domain";
import { ChevronDownIcon } from "@newfront/ui/components/icons";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "../../components/icon";
import { Sheet } from "../../components/sheet";
import { useTheme } from "../../lib/theme";

const columns = 7;
/** Shows the activity's icon and opens the others to choose from. */
export function IconPicker({
  value,
  color,
  onChange,
  disabled,
}: {
  value: ActivityIconName;
  color: string;
  onChange: (icon: ActivityIconName) => void;
  disabled: boolean;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Icon: ${value}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          { backgroundColor: pressed ? theme.pressed : theme.control },
        ]}
      >
        <Icon of={glyphs[value]} size={24} color={color} />
        <Icon of={ChevronDownIcon} size={14} color={theme.muted} />
      </Pressable>
      {open && (
        <Sheet title="Icon" onClose={() => setOpen(false)}>
          <View accessibilityRole="radiogroup" style={styles.grid}>
            {activityIcons.map((name) => {
              const chosen = name === value;
              return (
                <Pressable
                  key={name}
                  accessibilityRole="radio"
                  accessibilityLabel={name}
                  accessibilityState={{ checked: chosen }}
                  onPress={() => {
                    onChange(name);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.icon,
                    pressed && { backgroundColor: theme.pressed },
                    chosen && { backgroundColor: theme.primary },
                  ]}
                >
                  <Icon
                    of={glyphs[name]}
                    size={22}
                    color={chosen ? theme.onPrimary : theme.foreground}
                  />
                </Pressable>
              );
            })}
          </View>
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  icon: {
    width: `${100 / columns}%`,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
