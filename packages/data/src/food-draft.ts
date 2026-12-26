import {
  nutrientGroups,
  nutrients,
  unweighed,
  type Food,
  type NutrientAmounts,
} from "@newfront/domain";
import { nutrientCards } from "./nutrition";

/** A food typed in from a label, or corrections to one that was found. */
export type FoodDraft = {
  /** The one being corrected, or null for a new one. */
  food: Food | null;
  name: string;
  brand: string;
  /** What the figures are for. */
  per: "serving" | "100";
  /** Of one serving, in the unit. */
  size: number | undefined;
  amounts: NutrientAmounts;
};

/** `typed` is what was searched for before creating a food. */
export const foodDraft = (food: Food | null, typed: string): FoodDraft => ({
  food,
  name: food?.name ?? (/\p{L}/u.test(typed) ? typed.trim() : ""),
  brand: food?.brand ?? "",
  per: food?.unit ? "100" : "serving",
  size: undefined,
  amounts: food?.nutrients ?? {},
});
export const draftUnit = ({ food }: FoodDraft) => food?.unit ?? "g";

export function settleFood(draft: FoodDraft): Food {
  const { food, name, brand, per, size, amounts } = draft;
  const weighed = per === "100";
  return {
    // Corrected figures no longer come from the source.
    food: null,
    name: name.trim(),
    brand: brand.trim() || null,
    unit: weighed ? draftUnit(draft) : null,
    servings:
      food && (food.unit !== null) === weighed
        ? food.servings
        : !weighed
          ? [unweighed]
          : size
            ? [{ name: "serving", size }]
            : [],
    nutrients: Object.fromEntries(
      Object.entries(amounts).filter(([, value]) => value !== undefined),
    ),
  };
}

const main = nutrientCards.map(({ id }) => id);
/** What most labels state. */
export const labelNutrients = nutrients.filter((n) => main.includes(n.id));
/** The rest, which few people fill in. */
export const otherNutrients = nutrientGroups.map((group) => ({
  group,
  nutrients: nutrients.filter((n) => n.group === group && !main.includes(n.id)),
}));
