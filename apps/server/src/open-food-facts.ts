import {
  nutrients,
  type Food,
  type NutrientAmounts,
  type NutrientId,
  type Serving,
} from "@newfront/domain";
import { z } from "zod";

/**
 * Packaged products from Open Food Facts, contributed by its users.
 * https://openfoodfacts.github.io/openfoodfacts-server/api/
 *
 * Only the words searched for or the barcode leave this server.
 */
const searchUrl = "https://search.openfoodfacts.org/search";
const productUrl = "https://world.openfoodfacts.org/api/v2/product/";
const fields =
  "code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit,product_quantity,product_quantity_unit,unique_scans_n";
const timeout = 8000;
const remembered = 500;
/** Packages up to this size, like a can or a bar, are usually finished at once. */
const oneSitting = 350;

/** Open Food Facts did not answer, or not in a way this can read. */
export class ProductSourceError extends Error {
  override name = "ProductSourceError";
}

/** Reported per 100 g or ml, in grams unless noted. */
const keys: Partial<Record<NutrientId, string>> = {
  energy: "energy-kcal",
  protein: "proteins",
  carbs: "carbohydrates",
  fiber: "fiber",
  sugar: "sugars",
  addedSugar: "added-sugars",
  water: "water",
  caffeine: "caffeine",
  fat: "fat",
  saturated: "saturated-fat",
  monounsaturated: "monounsaturated-fat",
  polyunsaturated: "polyunsaturated-fat",
  omega3: "omega-3-fat",
  omega6: "omega-6-fat",
  trans: "trans-fat",
  cholesterol: "cholesterol",
  sodium: "sodium",
  potassium: "potassium",
  calcium: "calcium",
  phosphorus: "phosphorus",
  chloride: "chloride",
  magnesium: "magnesium",
  iron: "iron",
  zinc: "zinc",
  copper: "copper",
  manganese: "manganese",
  selenium: "selenium",
  iodine: "iodine",
  chromium: "chromium",
  molybdenum: "molybdenum",
  vitaminA: "vitamin-a",
  vitaminC: "vitamin-c",
  vitaminD: "vitamin-d",
  vitaminE: "vitamin-e",
  vitaminK: "vitamin-k",
  thiamin: "vitamin-b1",
  riboflavin: "vitamin-b2",
  niacin: "vitamin-pp",
  pantothenicAcid: "pantothenic-acid",
  vitaminB6: "vitamin-b6",
  biotin: "biotin",
  folate: "vitamin-b9",
  vitaminB12: "vitamin-b12",
  choline: "choline",
};
const perGram: Record<string, number> = { mg: 1e3, µg: 1e6 };

const text = z.string().nullish();
// Contributors leave gaps and typos, so an unreadable figure counts as missing.
const figure = z.coerce.number().positive().nullish().catch(null);
const product = z.object({
  code: z.string(),
  product_name: text,
  product_name_en: text,
  brands: z.union([z.string(), z.array(z.string())]).nullish(),
  nutriments: z.record(z.string(), z.unknown()).nullish(),
  serving_size: text,
  serving_quantity: figure,
  serving_quantity_unit: text,
  product_quantity: figure,
  product_quantity_unit: text,
  unique_scans_n: figure,
});
type Product = z.infer<typeof product>;

const round = (value: number) => Number(value.toPrecision(4));
function amounts(reported: Record<string, unknown>): NutrientAmounts {
  const per100 = (key: string) => {
    const value = Number(reported[key + "_100g"] ?? NaN);
    return Number.isFinite(value) && value >= 0 ? value : undefined;
  };
  const result: NutrientAmounts = {};
  for (const { id, unit } of nutrients) {
    const value = keys[id] ? per100(keys[id]) : undefined;
    if (value !== undefined)
      result[id] = round(value * (id === "energy" ? 1 : (perGram[unit] ?? 1)));
  }
  const kilojoules = per100("energy");
  if (result.energy === undefined && kilojoules !== undefined)
    result.energy = round(kilojoules / 4.184);
  // Labels give alcohol by volume, and a milliliter of it weighs 0.789 g.
  const strength = per100("alcohol");
  if (strength !== undefined) result.alcohol = round(strength * 0.789);
  return result;
}
/** "1 container (150 g)" is one container, and "0.75 cup (190 g)" a serving of 0.75 cup. */
function servingName(label: string) {
  const name = label.replace(/\s*\([^)]*\)\s*$/, "").trim();
  if (!name || /^[\d.,]+\s*(g|ml|cl|l|kg|oz)?$/i.test(name)) return "serving";
  const one = /^1\s+(\D.*)$/.exec(name)?.[1];
  return (one ?? (/^\d/.test(name) ? `serving (${name})` : name)).slice(0, 80);
}
function toFood(item: Product): Food | null {
  // Some names repeat themselves: "Darling - Yogurt - Yogurt".
  const name = [
    ...new Set(
      (item.product_name_en || item.product_name || "")
        .replace(/\s+/g, " ")
        .trim()
        .split(" - "),
    ),
  ]
    .join(" - ")
    .slice(0, 200);
  const nutrients = amounts(item.nutriments ?? {});
  if (!name || nutrients.energy === undefined || nutrients.energy > 1000)
    return null;
  const label = [item.brands ?? []]
    .flat()
    .flatMap((brands) => brands.split(","))[0]
    ?.replace(/^\w\w:/, "")
    .trim();
  // Search returns some brands as identifiers, like "da-cecco".
  const brand = /[A-Z]/.test(label ?? "") ? label : label?.replaceAll("-", " ");
  const servings: Serving[] = [];
  const portion = item.serving_quantity;
  const whole = item.product_quantity;
  if (portion && portion <= 2000)
    servings.push({
      name: servingName(item.serving_size ?? ""),
      size: round(portion),
    });
  if (whole && whole <= 2000 && Math.abs(whole - (portion ?? 0)) >= 1)
    servings.push({ name: "package", size: round(whole) });
  const unit =
    (item.serving_quantity_unit ?? item.product_quantity_unit) === "ml"
      ? "ml"
      : "g";
  // A whole jar is not what someone has when the label states no serving.
  if (!portion && whole && whole > oneSitting)
    servings.unshift({ name: "100 " + unit, size: 100 });
  return {
    food: "off:" + item.code,
    name,
    brand: brand ? brand[0]!.toUpperCase() + brand.slice(1, 80) : null,
    unit,
    servings,
    nutrients,
  };
}

export function createOpenFoodFacts() {
  /** Repeated searches and scans, oldest first. */
  const cache = new Map<string, Promise<unknown>>();
  function get(url: string): Promise<unknown> {
    const known = cache.get(url);
    if (known) return known;
    const answer = fetch(url, {
      headers: { "User-Agent": "Planar/0.1 (personal tracker)" },
      signal: AbortSignal.timeout(timeout),
    }).then((response) => {
      if (response.status === 404) return null;
      if (!response.ok) throw new Error("Status " + response.status);
      return response.json();
    });
    const guarded = answer.catch((cause: unknown) => {
      cache.delete(url);
      throw new ProductSourceError("Open Food Facts is unavailable", { cause });
    });
    cache.set(url, guarded);
    if (cache.size > remembered) cache.delete(cache.keys().next().value!);
    return guarded;
  }
  function read<T>(schema: z.ZodType<T>, body: unknown) {
    const result = schema.safeParse(body);
    if (!result.success)
      throw new ProductSourceError("Open Food Facts answered unexpectedly", {
        cause: result.error,
      });
    return result.data;
  }
  return {
    async search(query: string, limit: number): Promise<Food[]> {
      const parameters = new URLSearchParams({
        q: query,
        page_size: "100",
        fields,
      });
      const { hits } = read(
        z.object({ hits: z.array(product) }),
        await get(`${searchUrl}?${parameters}`),
      );
      // Many entries are near copies. The often scanned one is the maintained one.
      const seen = new Set<string>();
      return hits
        .map((item, rank) => ({
          item,
          score: Math.log2(1 + (item.unique_scans_n ?? 0)) - rank / 10,
        }))
        .toSorted((a, b) => b.score - a.score)
        .flatMap(({ item }) => {
          const food = toFood(item);
          const look = `${food?.name}|${food?.brand}`.toLowerCase();
          if (!food || seen.has(look)) return [];
          seen.add(look);
          return [food];
        })
        .slice(0, limit);
    },
    /** Null for a product nobody has added, or added without its nutrition. */
    async product(barcode: string): Promise<Food | null> {
      const body = await get(`${productUrl}${barcode}?fields=${fields}`);
      if (body === null) return null;
      const { product: item } = read(
        z.object({ product: product.nullish() }),
        body,
      );
      return item ? toFood(item) : null;
    },
  };
}
