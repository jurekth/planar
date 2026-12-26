import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import type { Food, NutrientAmounts, Serving } from "@newfront/domain";

/** One line of data/foods.json.gz, which scripts/build-foods.ts writes. */
export type FoodRow = {
  id: number;
  name: string;
  /** Described the way it is eaten, rather than as an ingredient. */
  everyday: boolean;
  servings: Serving[];
  /** Per 100 g. */
  nutrients: NutrientAmounts;
};
const singular = (word: string) =>
  word.length > 3
    ? word
        .replace(/(?<=[a-z]{2})ies$/, "y")
        .replace(/oes$/, "o")
        .replace(/(?<![su])s$/, "")
    : word;
/** Lower-case words without accents or plurals, so spellings compare equal. */
export const words = (text: string) =>
  (
    text
      .normalize("NFD")
      .replace(/\p{M}|['’]/gu, "")
      .toLowerCase()
      .match(/[\p{L}\p{N}%]+/gu) ?? []
  ).map(singular);

type Entry = { row: FoodRow; words: string[]; head: number };
/** The plainest form of a food is what people mean by its name alone. */
const plain = new Set(
  "raw fresh whole cooked boiled plain brewed regular white".split(" "),
);
function score({ row, words, head }: Entry, query: string[]) {
  let score = 0;
  const used = new Set<number>();
  for (const [i, typed] of query.entries()) {
    let at = words.findIndex((word, n) => word === typed && !used.has(n));
    const exact = at >= 0;
    // Only the word being typed may be unfinished.
    if (!exact && (i === query.length - 1 || typed.length > 3))
      at = words.findIndex((word, n) => word.startsWith(typed) && !used.has(n));
    if (at < 0) return 0;
    used.add(at);
    score += (exact ? 5 : 3) + (at < head ? 4 : 0) + (at === 0 ? 3 : 0);
  }
  // The part before the first comma names the food; the rest describes it.
  const named = [...used].filter((n) => n < head).length;
  score += (4 * named) / head;
  for (const [n, word] of words.entries())
    if (!used.has(n)) score -= plain.has(word) ? 0.2 : 0.7;
  return Math.max(0.1, score + (row.everyday ? 1 : 0) + 20);
}

const food = ({ id, name, servings, nutrients }: FoodRow): Food => ({
  food: "usda:" + id,
  name,
  brand: null,
  unit: "g",
  servings,
  nutrients,
});
/** Generic foods from USDA FoodData Central, searched in memory. */
export function createFoodCatalog() {
  // Beside the source in development and beside the bundle once built.
  const load = async () => {
    const file = new URL("../data/foods.json.gz", import.meta.url);
    const text = await promisify(gunzip)(await readFile(file));
    return (JSON.parse(text.toString()) as FoodRow[]).map((row): Entry => ({
      row,
      words: words(row.name),
      head: words(row.name.split(",")[0]!).length || 1,
    }));
  };
  let entries: Promise<Entry[]> | undefined;
  return {
    async search(text: string, limit: number): Promise<Food[]> {
      const query = words(text);
      if (!query.length) return [];
      return (await (entries ??= load()))
        .map((entry) => ({ row: entry.row, score: score(entry, query) }))
        .filter((match) => match.score > 0)
        .toSorted((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((match) => food(match.row));
    },
  };
}
