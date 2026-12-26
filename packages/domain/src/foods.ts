import { z } from "zod";
import { nutrientAmounts, type NutrientAmounts } from "./nutrients";

export const foodName = z.string().trim().min(1).max(200);
const serving = z.object({
  /** Reads after a count, like "cup" or "medium slice". */
  name: z.string().trim().min(1).max(80),
  /** In the food's unit. */
  size: z.number().positive().max(100000),
});
export type Serving = z.infer<typeof serving>;
/** The one serving of a food nobody weighed. Its size makes "per 100" mean per serving. */
export const unweighed: Serving = { name: "serving", size: 100 };
/** What a logged portion keeps of its food, so it can be measured again later. */
const measures = z.object({
  /** Names the source and its own identifier, or null for the user's own food. */
  food: z.string().max(80).nullable(),
  brand: z.string().trim().min(1).max(80).nullable(),
  /** Null when nobody weighed it, which leaves only its one serving to count. */
  unit: z.enum(["g", "ml"]).nullable(),
  /** Household measures, the usual one first. */
  servings: z.array(serving).max(12),
});
export const food = measures.extend({
  name: foodName,
  /** Per 100 of the unit. */
  nutrients: nutrientAmounts,
});
export type Food = z.infer<typeof food>;
export const portion = measures
  .extend({
    /** An index into the servings, or null to measure in the unit itself. */
    serving: z.int().min(0).nullable(),
    quantity: z.number().positive().max(100000),
  })
  .refine(
    ({ serving, servings, unit }) =>
      serving === null ? unit !== null : serving < servings.length,
    "The portion needs a serving or a unit",
  );
export type Portion = z.infer<typeof portion>;
/** A helping of some food and what it held. */
export const servedFood = z.object({
  name: foodName,
  /** What the whole portion held. */
  nutrients: nutrientAmounts,
  /** How the portion was measured. Absent for a dish noted only by its nutrition. */
  portion: portion.optional(),
});
export type ServedFood = z.infer<typeof servedFood>;
/** How much of a food: some number of one serving, or of its unit. */
export type Helping = Pick<Portion, "serving" | "quantity">;

/** The usual helping of a food. */
export const usualHelping = (food: Pick<Food, "servings">): Helping =>
  food.servings.length
    ? { serving: 0, quantity: 1 }
    : { serving: null, quantity: 100 };
/** A helping's size in the food's unit. */
export const helpingSize = (
  { servings }: Pick<Food, "servings">,
  { serving, quantity }: Helping,
) => quantity * (serving === null ? 1 : servings[serving]!.size);

/** Six significant digits outlast any label's precision. */
export const scaleNutrients = (
  amounts: NutrientAmounts,
  factor: number,
): NutrientAmounts =>
  Object.fromEntries(
    Object.entries(amounts).map(([id, value]) => [
      id,
      Number((value * factor).toPrecision(6)),
    ]),
  );
/** Describes a helping of a food the way the diary stores it. */
export function serve(food: Food, helping: Helping) {
  const { name, nutrients, ...measures } = food;
  return {
    name,
    nutrients: scaleNutrients(nutrients, helpingSize(food, helping) / 100),
    portion: { ...measures, ...helping },
  };
}
/** Reads the food and helping back from a diary entry. */
export function unserve({ name, nutrients, portion }: ServedFood): {
  food: Food;
  helping: Helping;
} {
  if (!portion)
    return {
      food: {
        name,
        nutrients,
        food: null,
        brand: null,
        unit: null,
        servings: [unweighed],
      },
      helping: { serving: 0, quantity: 1 },
    };
  const { serving, quantity, ...measures } = portion;
  const helping = { serving, quantity };
  return {
    food: {
      ...measures,
      name,
      nutrients: scaleNutrients(
        nutrients,
        100 / helpingSize(measures, helping),
      ),
    },
    helping,
  };
}
/** A product barcode: EAN-8, UPC-A, EAN-13 or GTIN-14. */
export const barcode = z.string().regex(/^(\d{8}|\d{12,14})$/);
