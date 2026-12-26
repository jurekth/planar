import {
  helpingNutrients,
  measuresOf,
  quantityScale,
  weigh,
  type Choice,
} from "@newfront/data/foods";
import type { Helping, NutritionGoals } from "@newfront/domain";
import { PencilIcon } from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import { Amount } from "../../components/amount";
import { Button, Chip } from "../../components/controls";
import { Heading, Text } from "../../components/text";
import { Disclosure } from "./fields";
import { Nutrition, NutritionFacts } from "./nutrition-facts";

/** How much of a food, and what that holds. */
export function PortionFields({
  choice,
  goals,
  onChange,
  onSubmit,
  edit,
}: {
  choice: Choice;
  goals: NutritionGoals;
  onChange: (helping: Partial<Helping>) => void;
  onSubmit: () => void;
  /** Changes where the figures come from. */
  edit: { label: string; run: () => void };
}) {
  const { food, helping } = choice;
  const amounts = helpingNutrients(food, helping);
  const measures = measuresOf(choice);
  return (
    <>
      <View style={styles.head}>
        <View style={styles.fill}>
          <Heading>{food.name}</Heading>
          {food.brand && <Text tone="muted">{food.brand}</Text>}
        </View>
        <Button
          size="small"
          variant="secondary"
          icon={PencilIcon}
          label={edit.label}
          accessibilityLabel={"Edit " + edit.label.toLowerCase()}
          onPress={edit.run}
        />
      </View>
      <Nutrition amounts={amounts} goals={goals} />
      <Amount
        // The slider's range belongs to the measure.
        key={helping.serving}
        label="Quantity"
        value={helping.quantity || undefined}
        onChange={(next) => onChange({ quantity: next ?? 0 })}
        onSubmit={onSubmit}
        {...quantityScale(choice)}
      >
        {weigh(food, helping)}
      </Amount>
      {measures.length > 1 && (
        <View accessibilityLabel="Measure" style={styles.measures}>
          {measures.map(({ name, note, chosen, helping }) => (
            <Chip
              key={name}
              label={note ? `${name} · ${note}` : name}
              selected={chosen}
              onPress={() => onChange(helping)}
            />
          ))}
        </View>
      )}
      <Disclosure title="All nutrients">
        <NutritionFacts plain amounts={amounts} goals={goals} />
      </Disclosure>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  measures: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
