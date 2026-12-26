import type { Meal, Slot } from "./nutrition";
import { orpc } from "./orpc";
import { amount } from "./vitals";
import {
  barcode,
  helpingSize,
  scaleNutrients,
  unserve,
  usualHelping,
  type Food,
  type Helping,
  type ServedFood,
} from "@newfront/domain";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

const figure = (value: number) =>
  value.toLocaleString("en-US", {
    maximumFractionDigits: value < 10 ? 2 : value < 100 ? 1 : 0,
  });
/** "1 cup", "2 × cup" or "150 g". */
export function describeHelping(food: Food, { serving, quantity }: Helping) {
  if (serving === null) return `${figure(quantity)} ${food.unit}`;
  const { name } = food.servings[serving]!;
  if (quantity !== 1) return `${figure(quantity)} × ${name}`;
  // "6 oz container" already starts with a number.
  return /^\d/.test(name) ? name : `1 ${name}`;
}
/** The helping's weight, where that adds something. */
export function weigh(food: Food, helping: Helping) {
  return food.unit && helping.serving !== null
    ? `${figure(helpingSize(food, helping))} ${food.unit}`
    : null;
}
export const helpingNutrients = (food: Food, helping: Helping) =>
  scaleNutrients(food.nutrients, helpingSize(food, helping) / 100);

/** "Fage · 2 × cup", for something already measured. */
export function describeServed(served: ServedFood) {
  const { food, helping } = unserve(served);
  return [food.brand, describeHelping(food, helping)]
    .filter(Boolean)
    .join(" · ");
}
/** Energy in a list, where a dash means it wasn't stated. */
export const energyText = ({ energy }: { energy?: number }) =>
  energy === undefined ? "—" : amount(energy);

export type Choice = { food: Food; helping: Helping };
export const usual = (food: Food): Choice => ({
  food,
  helping: usualHelping(food),
});
/** "Fage · 1 cup (245 g)". */
export function describeChoice({ food, helping }: Choice) {
  const weight = weigh(food, helping);
  return [
    food.brand,
    describeHelping(food, helping) + (weight ? ` (${weight})` : ""),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The most of one food that can be logged at once, in its unit. */
export const mostEaten = 10000;
/** How the quantity is set: what it counts, and a slider suited to the food. */
export function quantityScale({ food, helping: { serving } }: Choice) {
  const size = helpingSize(food, { serving, quantity: 1 });
  // Some servings are a single nut and others a whole pizza.
  const small = size * 4 < 20;
  const [reach, step] =
    serving === null
      ? [Math.max(200, 2 * helpingSize(food, usualHelping(food))), 5]
      : small
        ? [Math.ceil(40 / size), 1]
        : [4, 0.5];
  return {
    unit: serving === null ? food.unit : "× " + food.servings[serving]!.name,
    reach,
    step,
    max: Math.floor(mostEaten / size),
  };
}
/** The ways to measure a food, with the helping each one starts from. */
export function measuresOf({ food, helping }: Choice) {
  const { servings, unit } = food;
  const measures: {
    name: string;
    /** Its weight, where the name doesn't say so. */
    note?: string;
    chosen: boolean;
    helping: Helping;
  }[] = servings.map(({ name, size }, i) => ({
    name,
    note: /^\d+ (g|ml)$/.test(name) ? undefined : `${amount(size)} ${unit}`,
    chosen: i === helping.serving,
    helping: { serving: i, quantity: 1 },
  }));
  if (unit) {
    const chosen = helping.serving === null;
    measures.push({
      name: unit === "g" ? "Grams" : "Milliliters",
      chosen,
      helping: chosen
        ? helping
        : {
            serving: null,
            quantity: Math.max(
              1,
              Math.round(helpingSize(food, helping)) || 100,
            ),
          },
    });
  }
  return measures;
}
const identity = ({ food, name, brand }: Food) =>
  food ?? `${name}|${brand ?? ""}`.toLowerCase();
/**
 * Every food eaten before with its latest helping, starting with those had at
 * this meal. `listed` holds the food IDs that are offered elsewhere.
 */
export function pastFoods(
  meals: Meal[],
  slot: Slot,
  listed: Set<string>,
): Choice[] {
  const found = new Map<string, Choice & { here: boolean }>();
  const latest = meals.toSorted((a, b) =>
    a.day + a.id < b.day + b.id ? 1 : -1,
  );
  for (const { content } of latest) {
    const choice = unserve(content);
    if (choice.food.food && listed.has(choice.food.food)) continue;
    const key = identity(choice.food);
    const known = found.get(key);
    const here = content.slot === slot;
    if (!known) found.set(key, { ...choice, here });
    else known.here ||= here;
  }
  return [...found.values()].toSorted(
    (a, b) => Number(b.here) - Number(a.here),
  );
}
/** Whether the start of some word matches each word typed. */
export function matches(
  { name, brand }: { name: string; brand?: string | null },
  text: string,
) {
  const words = `${name} ${brand ?? ""}`.toLowerCase().split(/[^\p{L}\p{N}]+/u);
  return text
    .toLowerCase()
    .split(/\s+/)
    .every((typed) => words.some((word) => word.startsWith(typed)));
}

function useSettled(value: string, ms: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
/** Food data doesn't change while someone is logging a meal. */
const lasting = { staleTime: Infinity, retry: false } as const;
/** Searches both sources, each at its own pace, or looks up a typed or scanned barcode. */
export function useFoodSearch(typed: string) {
  const text = typed.trim().slice(0, 80);
  const code = text.replaceAll(/[\s-]/g, "");
  const scanned = barcode.safeParse(code).success ? code : null;
  const quick = useSettled(text, 120);
  // Every change here is a request to a shared public service.
  const slow = useSettled(text, 450);
  const foods = useQuery({
    ...orpc.foods.search.queryOptions({ input: { text: quick } }),
    enabled: !!text && !!quick && !scanned,
    placeholderData: keepPreviousData,
    ...lasting,
  });
  const products = useQuery({
    ...orpc.foods.products.queryOptions({ input: { text: slow } }),
    enabled: text.length > 1 && slow.length > 1 && !scanned,
    placeholderData: keepPreviousData,
    ...lasting,
  });
  const product = useQuery({
    ...orpc.foods.product.queryOptions({ input: { barcode: code } }),
    enabled: !!scanned,
    ...lasting,
  });
  return {
    text,
    scanned,
    foods,
    products,
    product,
    /** Results still belong to earlier text. */
    settling: quick !== text || slow !== text,
  };
}

export type FoodSearch = ReturnType<typeof useFoodSearch>;
/** One part of what a search shows, from the top down. */
export type SearchPart =
  | {
      show: "foods";
      title: "Recent" | "Yours" | "Foods" | "Product" | "Products";
      choices: Choice[];
      source?: "USDA" | "Open Food Facts";
    }
  | { show: "failure"; what: string; retry: () => void }
  | { show: "loading"; of: "foods" | "products" }
  | { show: "note"; text: string };
/**
 * What to show for a search under the saved meals and recipes that match it.
 * `past` is what was eaten before.
 */
export function searchParts(
  { text, scanned, foods, products, product, settling }: FoodSearch,
  past: Choice[],
  dishesMatch: boolean,
): SearchPart[] {
  const failure = (
    what: string,
    query: { refetch: () => Promise<unknown> },
  ): SearchPart => ({
    show: "failure",
    what,
    retry: () => void query.refetch(),
  });
  const note = (text: string): SearchPart => ({ show: "note", text });
  if (!text)
    return past.length
      ? [{ show: "foods", title: "Recent", choices: past.slice(0, 30) }]
      : [note("Search by name, brand or barcode.")];
  if (scanned) {
    if (product.data)
      return [
        {
          show: "foods",
          title: "Product",
          choices: [usual(product.data)],
          source: "Open Food Facts",
        },
      ];
    if (product.isError) return [failure("packaged products", product)];
    return product.data === null
      ? [note("No product has this barcode.")]
      : [{ show: "loading", of: "products" }];
  }
  const parts: SearchPart[] = [];
  const mine = past.filter(({ food }) => matches(food, text)).slice(0, 5);
  if (mine.length) parts.push({ show: "foods", title: "Yours", choices: mine });
  if (foods.data?.length)
    parts.push({
      show: "foods",
      title: "Foods",
      choices: foods.data.map(usual),
      source: "USDA",
    });
  else if (!foods.data)
    parts.push(
      foods.isError
        ? failure("foods", foods)
        : { show: "loading", of: "foods" },
    );
  if (products.data?.length)
    parts.push({
      show: "foods",
      title: "Products",
      choices: products.data.map(usual),
      source: "Open Food Facts",
    });
  else if (!products.data) {
    if (products.isError) parts.push(failure("packaged products", products));
    else if (text.length > 1) parts.push({ show: "loading", of: "products" });
  }
  // Only once both sources answered with nothing for this very text.
  if (!parts.length && !dishesMatch && !settling && products.data)
    parts.push(note(`Nothing matches “${text}”.`));
  return parts;
}
