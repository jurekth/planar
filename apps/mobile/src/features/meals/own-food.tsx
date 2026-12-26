import {
  draftUnit,
  labelNutrients,
  otherNutrients,
  type FoodDraft,
} from "@newfront/data/food-draft";
import { mostEaten } from "@newfront/data/foods";
import type { Nutrient } from "@newfront/domain";
import { StyleSheet, View } from "react-native";
import { Field, Segmented } from "../../components/controls";
import { Heading, Text } from "../../components/text";
import { Disclosure, FigureRow } from "./fields";

/** A food typed in from a label, or corrections to one that was found. */
export function OwnFood({
  draft,
  onChange,
  onProblem,
}: {
  draft: FoodDraft;
  onChange: (draft: FoodDraft) => void;
  /** Told by its name why a figure can't be used, or undefined once it can. */
  onProblem: (name: string, problem: string | undefined) => void;
}) {
  const { food, name, brand, per, size, amounts } = draft;
  const unit = draftUnit(draft);
  const row = (n: Nutrient) => (
    <FigureRow
      key={n.id}
      name={n.label}
      unit={n.unit}
      label={`${n.label} in ${n.unit}`}
      value={amounts[n.id]}
      max={100000}
      onProblem={(problem) => onProblem(n.label, problem)}
      onChange={(value) =>
        onChange({ ...draft, amounts: { ...amounts, [n.id]: value } })
      }
    />
  );
  return (
    <>
      <Field
        autoFocus={!name}
        accessibilityLabel="Name"
        maxLength={200}
        placeholder="Food name"
        returnKeyType="done"
        value={name}
        onChangeText={(name) => onChange({ ...draft, name })}
      />
      {!food && (
        <Segmented
          label="Nutrition is for"
          value={per}
          onChange={(per) => {
            // The serving size leaves the form, and what was wrong with it too.
            onProblem("Serving size", undefined);
            onChange({ ...draft, per });
          }}
          options={[
            { value: "serving", label: "Per serving" },
            { value: "100", label: `Per 100 ${unit}` },
          ]}
        />
      )}
      <View style={styles.rows}>
        <View style={styles.brand}>
          <Text>Brand</Text>
          <Field
            accessibilityLabel="Brand"
            maxLength={80}
            placeholder="Optional"
            returnKeyType="done"
            value={brand}
            onChangeText={(brand) => onChange({ ...draft, brand })}
            style={styles.brandName}
          />
        </View>
        {!food && per === "100" && (
          <FigureRow
            name="Serving size"
            unit={unit}
            label={`Serving size in ${unit}`}
            value={size}
            max={mostEaten}
            onProblem={(problem) => onProblem("Serving size", problem)}
            onChange={(value) =>
              onChange({ ...draft, size: value || undefined })
            }
          />
        )}
      </View>
      <View>
        <Heading size="small">
          {food
            ? food.unit
              ? `Per 100 ${food.unit}`
              : "Per serving"
            : "Nutrition"}
        </Heading>
        {labelNutrients.map(row)}
      </View>
      <View>
        {otherNutrients.map(({ group, nutrients }) => (
          <Disclosure key={group} title={group}>
            <View>{nutrients.map(row)}</View>
          </Disclosure>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 4 },
  brand: { flexDirection: "row", alignItems: "center", gap: 16 },
  brandName: { flex: 1 },
});
