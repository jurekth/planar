import { z } from "zod";
import { changeOf } from "./changes";
import {
  foodName,
  scaleNutrients,
  servedFood,
  unweighed,
  type Food,
} from "./foods";
import { addNutrients } from "./nutrients";

export const maxDishFoods = 50;
const combined = z.object({
  name: foodName,
  foods: z.array(servedFood).min(1).max(maxDishFoods),
});
/** Foods kept together under a name, as they were when they were added. */
export const dishContent = z.discriminatedUnion("kind", [
  /** Logs each of its foods. */
  combined.extend({ kind: z.literal("meal") }),
  /** Logs as one food, by the serving. */
  combined.extend({
    kind: z.literal("recipe"),
    /** How many servings the foods make. */
    servings: z.number().positive().max(1000),
  }),
]);
export type DishContent = z.infer<typeof dishContent>;
export const dish = z.object({
  id: z.uuid(),
  version: z.uuid(),
  content: dishContent,
});
export type Dish = z.infer<typeof dish>;
export const dishChange = changeOf(dishContent);

export const dishNutrients = ({ foods }: Pick<DishContent, "foods">) =>
  addNutrients(foods.map((food) => food.nutrients));
/** A recipe as the food its servings are logged from. */
export const recipeFood = (
  id: string,
  recipe: Extract<DishContent, { kind: "recipe" }>,
): Food => ({
  food: "recipe:" + id,
  name: recipe.name,
  brand: null,
  unit: null,
  servings: [unweighed],
  nutrients: scaleNutrients(dishNutrients(recipe), 1 / recipe.servings),
});
