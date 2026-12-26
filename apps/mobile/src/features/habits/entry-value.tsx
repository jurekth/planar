import { amountsFor, type Cell } from "@newfront/data/activity";
import { ratingFaces } from "@newfront/data/activity-icon";
import { display, formatNumber, quantity, roundAmount } from "@newfront/domain";
import { CheckIcon } from "@newfront/ui/components/icons";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import { Icon } from "../../components/icon";
import { PickerField } from "../../components/pickers";
import { Text } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";

type Entry = {
  cell: Cell;
  /** Saves at once. Null clears the entry. */
  onSave: (value: number | null) => void;
};

/** One amount to add, "+20m". */
export function AddAmount({
  cell: { day, item },
  amount,
  max,
  onSave,
}: Entry & {
  amount: number;
  /** The most the day can hold. */
  max: number;
}) {
  const saved = day.values[item.id] ?? 0;
  return (
    <Button
      size="small"
      variant="secondary"
      label={
        "+" +
        (item.kind === "time" ? quantity(item, amount) : formatNumber(amount))
      }
      accessibilityLabel={`Add ${quantity(item, amount)}`}
      disabled={saved + amount > max}
      onPress={() => onSave(roundAmount(saved + amount))}
    />
  );
}

/** Five faces or numbers, of which one can be chosen. */
export function Rating({
  cell: { day, item },
  large = false,
  onSave,
}: Entry & { large?: boolean }) {
  const theme = useTheme();
  const hue = theme.hues[item.color];
  const face = ratingFaces[item.id];
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={`${item.name} rating`}
      style={styles.ratings}
    >
      {[1, 2, 3, 4, 5].map((level) => {
        const chosen = level === day.values[item.id];
        const color = chosen ? theme.background : theme.foreground;
        return (
          <Pressable
            key={level}
            accessibilityRole="radio"
            accessibilityLabel={display(item, level)}
            accessibilityState={{ checked: chosen }}
            onPress={() => onSave(level)}
            style={({ pressed }) => [
              large ? styles.largeRating : styles.rating,
              {
                backgroundColor: chosen
                  ? hue
                  : pressed
                    ? faded(hue, 0.28)
                    : theme.control,
              },
            ]}
          >
            {face ? (
              <Icon
                // A face is drawn for its level.
                of={({ size }) => face({ level, size })}
                size={large ? 26 : 20}
                color={color}
              />
            ) : (
              <Text
                size={large ? "section" : "small"}
                weight="medium"
                color={color}
              >
                {level}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Logs a habit where it is listed, in one tap where its kind allows it. */
export function QuickEntry({
  cell,
  recent,
  onSave,
  onOpen,
}: Entry & {
  /** The latest earlier amount. */
  recent: number | undefined;
  /** Opens the panel for an exact amount. */
  onOpen: () => void;
}) {
  const theme = useTheme();
  const { day, item } = cell;
  const value = day.values[item.id];
  if (item.kind === "rating") return <Rating cell={cell} onSave={onSave} />;
  if (item.kind === "answer")
    return (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={item.name}
        accessibilityState={{ checked: !!value }}
        hitSlop={6}
        onPress={() => onSave(value ? null : 1)}
        style={({ pressed }) => [
          styles.answer,
          value
            ? { backgroundColor: theme.hues[item.color] }
            : { borderWidth: 1.5, borderColor: theme.handle },
          pressed && styles.pressed,
        ]}
      >
        {!!value && <Icon of={CheckIcon} size={20} color={theme.background} />}
      </Pressable>
    );
  const { max, amounts } = amountsFor(cell, recent);
  return (
    <View style={styles.amount}>
      <AddAmount cell={cell} amount={amounts[0]!} max={max} onSave={onSave} />
      <PickerField
        label={item.name}
        value={
          value === undefined
            ? item.kind === "time"
              ? "0m"
              : quantity(item, 0)
            : quantity(item, value)
        }
        placeholder={value === undefined}
        onPress={onOpen}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ratings: { flexDirection: "row", gap: 4 },
  rating: {
    width: 36,
    height: 40,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  largeRating: {
    flex: 1,
    height: 56,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  answer: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.6 },
  amount: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
});
