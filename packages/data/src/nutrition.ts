import {
  type DayRecord,
  type MealContent,
  type Nutrient,
  type NutrientAmounts,
  addNutrients,
  dailyTarget,
  macros,
  type NutrientId,
  nutrients,
  type NutritionGoals,
} from "@newfront/domain";
import {
  CubeIcon,
  DropletIcon,
  DumbbellIcon,
  FlameIcon,
  GrainIcon,
  HalfDropletIcon,
  LeafIcon,
  MealIcon,
  ShakerIcon,
} from "@newfront/ui/components/icons";
import { daysThrough } from "./days";
import type { Trend } from "./trend";
import { amount, type Series } from "./vitals";

export const percent = (value: number, of: number) =>
  Math.round((value / of) * 100) + "%";
export type Meal = DayRecord<MealContent>;
export type Slot = MealContent["slot"];

/** The meal people usually have at this hour. */
export function slotNow(): Slot {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return "Breakfast";
  if (hour >= 11 && hour < 15) return "Lunch";
  if (hour >= 17 && hour < 22) return "Dinner";
  return "Snack";
}
export const mealsOn = (meals: Meal[], day: string) =>
  meals.filter((meal) => meal.day === day);
/** What was eaten at one meal, in the order it was added. */
export const mealsAt = (meals: Meal[], slot: Slot) =>
  meals
    .filter((meal) => meal.content.slot === slot)
    .toSorted((a, b) => (a.id < b.id ? -1 : 1));

export const nutrient = (id: NutrientId): Nutrient =>
  nutrients.find((n) => n.id === id)!;

/** Undefined when no meal recorded the nutrient, which is not the same as zero. */
export function total(meals: Meal[], id: NutrientId) {
  const values = meals.flatMap((meal) => meal.content.nutrients[id] ?? []);
  return values.length ? values.reduce((a, b) => a + b, 0) : undefined;
}

/** Everything the meals recorded, added up. */
export const totals = (meals: Meal[]): NutrientAmounts =>
  addNutrients(meals.map((meal) => meal.content.nutrients));

export const nutrientCards: { id: NutrientId; icon: typeof MealIcon }[] = [
  { id: "energy", icon: FlameIcon },
  { id: "protein", icon: DumbbellIcon },
  { id: "carbs", icon: GrainIcon },
  { id: "fat", icon: DropletIcon },
  { id: "fiber", icon: LeafIcon },
  { id: "sugar", icon: CubeIcon },
  { id: "saturated", icon: HalfDropletIcon },
  { id: "sodium", icon: ShakerIcon },
];

/** A nutrient wears the color of the macro it is part of. */
export function nutrientSeries(id: NutrientId): Series {
  if (id === "energy" || id === "protein") return id;
  if (["carbs", "fiber", "sugar", "addedSugar"].includes(id)) return "carbs";
  return nutrient(id).group === "Fats" ? "fat" : "neutral";
}

/** An amount against its goal, in a few words. */
export function describeIntake(
  id: NutrientId,
  value: number | undefined,
  goals: NutritionGoals,
) {
  const daily = dailyTarget(id, goals);
  if (value === undefined || !daily) return undefined;
  return `${percent(value, daily)}${id in goals ? "" : " DV"}`;
}

/** Each of the 14 days through `day` that recorded the nutrient. */
const recentAmounts = (meals: Meal[], day: string, id: NutrientId) =>
  daysThrough(day, 14).flatMap((key) => {
    const value = total(mealsOn(meals, key), id);
    return value === undefined ? [] : [{ day: key, value }];
  });

/** What a trend can follow: one nutrient, or the macros together. */
export type Followed = NutrientId | "macros";

/** The last 14 days of a nutrient, or of the energy that each macro supplied. */
export function nutrientTrend(
  meals: Meal[],
  day: string,
  id: Followed,
): Trend & { label: string } {
  if (id !== "macros")
    return {
      label: nutrient(id).label,
      series: nutrientSeries(id),
      format: (value) => amount(value, nutrient(id).unit),
      span: "14d",
      bars: true,
      points: recentAmounts(meals, day, id),
    };
  return {
    label: "Macros",
    series: "energy",
    format: (value) => amount(value, "kcal"),
    span: "14d",
    bars: true,
    parts: macros.map(({ id, energy }) => ({
      series: id,
      label: nutrient(id).label,
      // The bars share a height in energy, but macros are counted in grams.
      format: (value) => amount(value / energy, "g"),
    })),
    points: daysThrough(day, 14).flatMap((key) => {
      const eaten = totals(mealsOn(meals, key));
      if (macros.every(({ id }) => eaten[id] === undefined)) return [];
      const parts = macros.map(({ id, energy }) => (eaten[id] ?? 0) * energy);
      return [{ day: key, value: parts.reduce((a, b) => a + b), parts }];
    }),
  };
}

/** The arcs of the energy ring: filled by each macro up to the goal, or shared out among them without one. */
export function energyArcs(amounts: NutrientAmounts, goal?: number) {
  const parts = macros.map(({ id, energy }) => ({
    id,
    supplied: (amounts[id] ?? 0) * energy,
  }));
  const supplied = parts.reduce((sum, part) => sum + part.supplied, 0);
  // Labels round, so the arcs share the stated energy rather than add up to it.
  const eaten = amounts.energy ?? supplied;
  const filled = goal ? Math.min(1, eaten / goal) : supplied ? 1 : 0;
  const share = (value: number) => (supplied ? (value / supplied) * filled : 0);
  const gap = 0.006;
  return parts.map((part, i) => ({
    id: part.id,
    start: share(parts.slice(0, i).reduce((sum, p) => sum + p.supplied, 0)),
    length: Math.max(0, share(part.supplied) - gap),
  }));
}

/** How the day's energy compares with its goal, as "850" and "kcal left". */
export function energyLeft(amounts: NutrientAmounts, goals: NutritionGoals) {
  const left = goals.energy - (amounts.energy ?? 0);
  return {
    value: amount(Math.abs(left)),
    label: `kcal ${left < 0 ? "over" : "left"}`,
  };
}
