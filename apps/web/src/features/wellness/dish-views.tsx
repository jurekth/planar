import { useState, type ReactNode } from "react";
import {
  dishNutrients,
  maxDishFoods,
  type Dish,
  type NutrientAmounts,
  type NutritionGoals,
} from "@newfront/domain";
import { Button, IconButton } from "@newfront/ui/components/button";
import { CloseIcon, PlusIcon } from "@newfront/ui/components/icons";
import { Input } from "@newfront/ui/components/input";
import { Segmented } from "@newfront/ui/components/segmented";
import { draftAmounts, type DishDraft } from "@newfront/data/dish-draft";
import { describeDish, dishAmounts } from "@newfront/data/dishes";
import { describeServed, energyText } from "@newfront/data/foods";
import { FigureInput } from "@/components/amount";
import { FoodRow } from "./food-row";
import { EnergyRing, MacroMeters } from "./nutrition-facts";

function Nutrition({
  amounts,
  goals,
  children,
}: {
  amounts: NutrientAmounts;
  goals: NutritionGoals;
  /** What the energy is for. */
  children?: ReactNode;
}) {
  return (
    <div className="portion-nutrition">
      <EnergyRing amounts={amounts}>
        <strong>{energyText(amounts)}</strong>
        kcal
        {children && <span>{children}</span>}
      </EnergyRing>
      <MacroMeters amounts={amounts} goals={goals} />
    </div>
  );
}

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
  const [all, setAll] = useState(false);
  const brief = 4;
  return (
    <section className="food-list">
      <header>
        <h3>Meals and recipes</h3>
        {onNew && (
          <Button size="xs" variant="ghost" onClick={onNew}>
            <PlusIcon size={13} />
            New
          </Button>
        )}
      </header>
      {dishes.length > 0 && (
        <ul>
          {(all ? dishes : dishes.slice(0, brief)).map((dish) => {
            const { id, content } = dish;
            return (
              <FoodRow
                key={id}
                name={content.name}
                detail={describeDish(dish)}
                amounts={dishAmounts(dish)}
                added={id === added}
                pending={pending}
                onOpen={() => onOpen(dish)}
                onAdd={() => onAdd(dish)}
              />
            );
          })}
        </ul>
      )}
      {!all && dishes.length > brief && (
        <Button size="sm" variant="ghost" onClick={() => setAll(true)}>
          Show {dishes.length - brief} more
        </Button>
      )}
    </section>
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
      <header className="portion-head">
        <h3>{content.name}</h3>
      </header>
      <Nutrition amounts={dishNutrients(content)} goals={goals} />
      <ul className="dish-foods">
        {content.foods.map((food, i) => (
          <li key={i}>
            <span>
              <strong>{food.name}</strong>
              <small>{describeServed(food)}</small>
            </span>
            <span>{energyText(food.nutrients)}</span>
          </li>
        ))}
      </ul>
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
      <Input
        data-autofocus
        autoFocus={!name}
        aria-label="Name"
        variant="title"
        required
        maxLength={200}
        placeholder={recipe ? "Recipe name" : "Meal name"}
        value={name}
        onChange={(e) => onChange({ ...draft, name: e.target.value })}
      />
      <div className="dish-kind">
        <Segmented
          aria-label="Type"
          value={kind}
          onValueChange={(kind) => onChange({ ...draft, kind })}
          options={[
            { value: "meal", label: "Meal" },
            { value: "recipe", label: "Recipe" },
          ]}
        />
        <p>
          {recipe
            ? "Logs one food, by the serving."
            : "Logs each food on its own."}
        </p>
      </div>
      {recipe && (
        <div className="figure-rows">
          <label>
            <span>Makes</span>
            <FigureInput
              label="Servings"
              value={servings}
              max={1000}
              placeholder="—"
              required
              onChange={(value) =>
                onChange({ ...draft, servings: value || undefined })
              }
            />
            <small>servings</small>
          </label>
        </div>
      )}
      {foods.length > 0 && (
        <Nutrition amounts={total.amounts} goals={goals}>
          {total.of}
        </Nutrition>
      )}
      <section>
        <h3 className="dish-heading">{recipe ? "Ingredients" : "Foods"}</h3>
        <ul className="dish-foods">
          {foods.map((food, i) => (
            <li key={i}>
              <button type="button" onClick={() => onOpenFood(i)}>
                <span>
                  <strong>{food.name}</strong>
                  <small>{describeServed(food)}</small>
                </span>
                <span>{energyText(food.nutrients)}</span>
              </button>
              <IconButton
                label={"Remove " + food.name}
                onClick={() =>
                  onChange({ ...draft, foods: foods.toSpliced(i, 1) })
                }
              >
                <CloseIcon size={14} />
              </IconButton>
            </li>
          ))}
        </ul>
        <Button
          className="dish-add"
          size="sm"
          variant="ghost"
          disabled={foods.length >= maxDishFoods}
          onClick={onAddFood}
        >
          <PlusIcon size={14} />
          {recipe ? "Add ingredient" : "Add food"}
        </Button>
      </section>
    </>
  );
}
