import {
  dishNutrients,
  scaleNutrients,
  type Dish,
  type DishContent,
  type ServedFood,
} from "@newfront/domain";

/** A saved meal or recipe while it is being put together. */
export type DishDraft = {
  /** The saved one being changed, or null for a new one. */
  dish: Dish | null;
  kind: DishContent["kind"];
  name: string;
  foods: ServedFood[];
  servings: number | undefined;
};

export const emptyDraft: DishDraft = {
  dish: null,
  kind: "meal",
  name: "",
  foods: [],
  servings: undefined,
};
export const draftOf = (dish: Dish): DishDraft => ({
  dish,
  kind: dish.content.kind,
  name: dish.content.name,
  foods: dish.content.foods,
  servings: dish.content.kind === "recipe" ? dish.content.servings : undefined,
});

/** What saving the draft records, or null while something is missing. */
export function settleDraft(draft: DishDraft): DishContent | null {
  const { kind, foods, servings } = draft;
  const name = draft.name.trim();
  if (!name || !foods.length) return null;
  if (kind === "meal") return { kind, name, foods };
  return servings ? { kind, name, foods, servings } : null;
}

/** What a serving of a recipe holds, or the whole while its servings aren't known. */
export function draftAmounts(draft: DishDraft) {
  const all = dishNutrients(draft);
  return draft.kind === "recipe" && draft.servings
    ? { amounts: scaleNutrients(all, 1 / draft.servings), of: "a serving" }
    : { amounts: all, of: "in total" };
}
