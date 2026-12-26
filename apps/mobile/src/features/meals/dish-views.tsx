import { draftAmounts, type DishDraft } from "@newfront/data/dish-draft";
import { describeDish, dishAmounts } from "@newfront/data/dishes";
import { describeServed } from "@newfront/data/foods";
import {
  dishNutrients,
  maxDishFoods,
  type Dish,
  type NutritionGoals,
} from "@newfront/domain";
import { CloseIcon, PlusIcon } from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import {
  Button,
  Field,
  IconButton,
  Segmented,
} from "../../components/controls";
import { Heading, Text } from "../../components/text";
import { FigureRow } from "./fields";
import { FoodLine } from "./food-line";
import { AddButton, FoodGroup } from "./food-list";
import { Nutrition } from "./nutrition-facts";

/** Saved meals and recipes to log from, with a way to make another. */
export function DishList({
  dishes,
  added,
  pending,
  onOpen,
  onAdd,
  onNew,
}: {
  dishes: Dish[];
  added: string | undefined;
  pending: boolean;
  onOpen: (dish: Dish) => void;
  onAdd: (dish: Dish) => void;
  /** Null while searching, where only matches show. */
  onNew: (() => void) | null;
}) {
  return (
    <FoodGroup
      title="Meals and recipes"
      brief={4}
      aside={
        onNew && (
          <Button
            size="small"
            variant="plain"
            icon={PlusIcon}
            label="New"
            accessibilityLabel="New meal or recipe"
            onPress={onNew}
          />
        )
      }
    >
      {dishes.map((dish) => (
        <FoodLine
          key={dish.id}
          name={dish.content.name}
          detail={describeDish(dish)}
          amounts={dishAmounts(dish)}
          onOpen={() => onOpen(dish)}
        >
          <AddButton
            name={dish.content.name}
            added={dish.id === added}
            pending={pending}
            onAdd={() => onAdd(dish)}
          />
        </FoodLine>
      ))}
    </FoodGroup>
  );
}

/** What adding a saved meal logs. */
export function MealSummary({
  dish: { content },
  goals,
}: {
  dish: Dish;
  goals: NutritionGoals;
}) {
  return (
    <>
      <Heading>{content.name}</Heading>
      <Nutrition amounts={dishNutrients(content)} goals={goals} />
      <View>
        {content.foods.map((food, i) => (
          <FoodLine
            key={i}
            name={food.name}
            detail={describeServed(food)}
            amounts={food.nutrients}
          />
        ))}
      </View>
    </>
  );
}

/** Names a saved meal or recipe and sets its foods. */
export function DishFields({
  draft,
  goals,
  onChange,
  onAddFood,
  onOpenFood,
}: {
  draft: DishDraft;
  goals: NutritionGoals;
  onChange: (draft: DishDraft) => void;
  onAddFood: () => void;
  onOpenFood: (index: number) => void;
}) {
  const { kind, name, foods, servings } = draft;
  const recipe = kind === "recipe";
  const total = draftAmounts(draft);
  return (
    <>
      <Field
        autoFocus={!name}
        accessibilityLabel="Name"
        maxLength={200}
        placeholder={recipe ? "Recipe name" : "Meal name"}
        returnKeyType="done"
        value={name}
        onChangeText={(name) => onChange({ ...draft, name })}
      />
      <View style={styles.kind}>
        <Segmented
          label="Type"
          value={kind}
          onChange={(kind) => onChange({ ...draft, kind })}
          options={[
            { value: "meal", label: "Meal" },
            { value: "recipe", label: "Recipe" },
          ]}
        />
        <Text size="mini" tone="muted">
          {recipe
            ? "Logs one food, by the serving."
            : "Logs each food on its own."}
        </Text>
      </View>
      {recipe && (
        <FigureRow
          name="Makes"
          unit="servings"
          label="Servings"
          value={servings}
          max={1000}
          onChange={(value) =>
            onChange({ ...draft, servings: value || undefined })
          }
        />
      )}
      {foods.length > 0 && (
        <Nutrition amounts={total.amounts} goals={goals} note={total.of} />
      )}
      <View>
        <Heading size="small">{recipe ? "Ingredients" : "Foods"}</Heading>
        {foods.map((food, i) => (
          <FoodLine
            key={i}
            name={food.name}
            detail={describeServed(food)}
            amounts={food.nutrients}
            onOpen={() => onOpenFood(i)}
          >
            <IconButton
              label={"Remove " + food.name}
              icon={CloseIcon}
              size={16}
              onPress={() =>
                onChange({ ...draft, foods: foods.toSpliced(i, 1) })
              }
            />
          </FoodLine>
        ))}
        <View style={styles.add}>
          <Button
            size="small"
            variant="secondary"
            icon={PlusIcon}
            label={recipe ? "Add ingredient" : "Add food"}
            disabled={foods.length >= maxDishFoods}
            onPress={onAddFood}
          />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  kind: { gap: 8 },
  add: { flexDirection: "row", marginTop: 8 },
});
