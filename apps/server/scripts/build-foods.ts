/**
 * Builds data/foods.json.gz from two USDA FoodData Central downloads, which are in the
 * public domain: https://fdc.nal.usda.gov/download-datasets
 *
 *   bun scripts/build-foods.ts <SR Legacy JSON> <Survey (FNDDS) JSON>
 *
 * SR Legacy describes ingredients down to their amino acids. FNDDS describes foods as
 * eaten, with the portion people usually have.
 */
import { gzipSync } from "node:zlib";
import type { NutrientAmounts, NutrientId, Serving } from "@newfront/domain";
import { words, type FoodRow } from "../src/food-catalog";

type Source = {
  fdcId: number;
  description: string;
  foodCategory?: { description: string };
  foodNutrients: { nutrient: { number: string }; amount?: number }[];
  foodPortions: {
    amount?: number;
    modifier?: string;
    portionDescription?: string;
    gramWeight: number;
    sequenceNumber?: number;
  }[];
};
const [legacyPath, surveyPath] = process.argv.slice(2);
if (!legacyPath || !surveyPath)
  throw new Error("Pass the SR Legacy and the FNDDS JSON file");
const legacy: Source[] = (await Bun.file(legacyPath).json()).SRLegacyFoods;
const survey: Source[] = (await Bun.file(surveyPath).json()).SurveyFoods;

/** USDA nutrient numbers. The first one a food reports is used. */
const numbers: Partial<Record<NutrientId, string[]>> = {
  energy: ["208"],
  protein: ["203"],
  carbs: ["205"],
  fiber: ["291"],
  sugar: ["269"],
  addedSugar: ["539"],
  water: ["255"],
  caffeine: ["262"],
  alcohol: ["221"],
  fat: ["204"],
  saturated: ["606"],
  monounsaturated: ["645"],
  polyunsaturated: ["646"],
  trans: ["605"],
  cholesterol: ["601"],
  sodium: ["307"],
  potassium: ["306"],
  calcium: ["301"],
  phosphorus: ["305"],
  magnesium: ["304"],
  iron: ["303"],
  zinc: ["309"],
  copper: ["312"],
  manganese: ["315"],
  selenium: ["317"],
  vitaminA: ["320"],
  vitaminC: ["401"],
  vitaminD: ["328"],
  vitaminE: ["323"],
  vitaminK: ["430"],
  thiamin: ["404"],
  riboflavin: ["405"],
  niacin: ["406"],
  pantothenicAcid: ["410"],
  vitaminB6: ["415"],
  folate: ["435", "417"],
  vitaminB12: ["418"],
  choline: ["421"],
  histidine: ["512"],
  isoleucine: ["503"],
  leucine: ["504"],
  lysine: ["505"],
  methionine: ["506"],
  phenylalanine: ["508"],
  threonine: ["502"],
  tryptophan: ["501"],
  valine: ["510"],
};
const round = (value: number) => Number(value.toPrecision(4));
function read({ foodNutrients }: Source) {
  const reported = new Map(
    foodNutrients.flatMap(({ nutrient, amount }) =>
      amount === undefined ? [] : [[nutrient.number, amount] as const],
    ),
  );
  const amounts: NutrientAmounts = {};
  for (const [id, options] of Object.entries(numbers)) {
    const number = options.find((n) => reported.has(n));
    if (number) amounts[id as NutrientId] = round(reported.get(number)!);
  }
  // Each family is only known when its main fatty acid was measured.
  const family = (main: string[], others: string[]) => {
    const first = main.find((n) => reported.has(n));
    return first === undefined
      ? undefined
      : round(
          [first, ...others].reduce(
            (sum, n) => sum + (reported.get(n) ?? 0),
            0,
          ),
        );
  };
  const omega3 = family(["851", "619"], ["629", "631", "621"]);
  const omega6 = family(["675", "618"], ["620"]);
  if (omega3 !== undefined) amounts.omega3 = omega3;
  if (omega6 !== undefined) amounts.omega6 = omega6;
  return amounts;
}

const awkward = /\binch\b|yields|guideline|^oz\b|^lb\b|\bfl oz$|^fl oz|NLEA/i;
function measures({ foodPortions }: Source): Serving[] {
  const usual = foodPortions.find(
    (p) => p.portionDescription === "Quantity not specified",
  )?.gramWeight;
  const all = foodPortions
    .toSorted((a, b) => (a.sequenceNumber ?? 0) - (b.sequenceNumber ?? 0))
    .flatMap((p) => {
      const name = (p.portionDescription ?? p.modifier ?? "")
        .replace(/^1 /, "")
        .replace(/, NFS$| \(NFS\)$/, "")
        .trim();
      const size = round(p.gramWeight / (p.amount || 1));
      return name && name !== "Quantity not specified" && size > 0
        ? [{ name: name.slice(0, 80), size }]
        : [];
    });
  const handy = all.filter(({ name }) => !awkward.test(name));
  const servings = [
    ...new Map((handy.length ? handy : all).map((s) => [s.name, s])).values(),
  ].slice(0, 7);
  const at = servings.findIndex(({ name, size }) =>
    usual ? size === usual : /^medium\b/.test(name),
  );
  if (at > 0) servings.unshift(...servings.splice(at, 1));
  else if (at < 0 && usual) servings.unshift({ name: "serving", size: usual });
  return servings;
}

/** Names lead with the food itself: "Salmon, raw" rather than "Fish, salmon, raw". */
function title(description: string) {
  const name = description
    .replace(/, NFS\b/, "")
    .replace(
      /^(fish|nuts|seeds|spices|crustaceans|mollusks|snacks|candies|beverages|fast foods|restaurant|cereals ready-to-eat|cereals), (?!mixed)/i,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();
  return name[0]!.toUpperCase() + name.slice(1);
}
/** Survey bookkeeping: unknown answers, and amounts that only exist inside a dish. */
const bookkeeping = /\bNS as to\b|as ingredient|for use on/;
const rows = new Map<string, FoodRow>();
const key = (name: string) => words(name).toSorted().join(" ");
for (const source of legacy) {
  if (source.foodCategory?.description === "Baby Foods") continue;
  const name = title(source.description);
  rows.set(key(name), {
    id: source.fdcId,
    name,
    everyday: false,
    servings: measures(source),
    nutrients: read(source),
  });
}
for (const source of survey) {
  if (bookkeeping.test(source.description)) continue;
  const name = title(source.description);
  const nutrients = read(source);
  if (nutrients.energy === undefined) continue;
  const same = rows.get(key(name));
  rows.set(key(name), {
    id: source.fdcId,
    name,
    everyday: true,
    servings: measures(source),
    // The ingredient table analyses the same food in more detail.
    nutrients: { ...nutrients, ...same?.nutrients },
  });
}
const output = new URL("../data/foods.json.gz", import.meta.url).pathname;
const bytes = gzipSync(JSON.stringify([...rows.values()]), { level: 9 });
await Bun.write(output, bytes);
console.log(`${rows.size} foods, ${(bytes.length / 1e6).toFixed(1)} MB`);
