import { z } from "zod";
import { bodyMassIndex, type Sex } from "./body";

/** The energy each gram of a macro supplies, in kcal. */
export const macros = [
  { id: "protein", energy: 4 },
  { id: "carbs", energy: 4 },
  { id: "fat", energy: 9 },
] as const;
export type MacroId = (typeof macros)[number]["id"];
const perGram = Object.fromEntries(
  macros.map(({ id, energy }) => [id, energy]),
) as Record<MacroId, number>;

const grams = z.int().min(0);
export const energyRange = { min: 500, max: 10000 };
/**
 * What a day of eating aims for. The macros supply the energy, as near as whole grams
 * come to it: within half a gram of fat.
 */
export const nutritionGoals = z
  .object({
    energy: z.int().min(energyRange.min).max(energyRange.max),
    protein: grams,
    carbs: grams,
    fat: grams,
  })
  .refine(
    (goals) =>
      Math.abs(
        goals.energy -
          macros.reduce((sum, { id, energy }) => sum + goals[id] * energy, 0),
      ) <=
      perGram.fat / 2,
    "The macros must add up to the energy",
  );
export type NutritionGoals = z.infer<typeof nutritionGoals>;
/** The FDA reference amounts for adults. */
export const referenceGoals: NutritionGoals = {
  energy: 2000,
  protein: 50,
  carbs: 275,
  fat: 78,
};

/** Fills the energy that protein and fat leave with carbs. */
function balance(energy: number, protein: number, fat: number): NutritionGoals {
  const p = Math.min(Math.round(protein), Math.floor(energy / perGram.protein));
  const rest = energy - p * perGram.protein;
  const f = Math.min(Math.round(fat), Math.floor(rest / perGram.fat));
  return {
    energy,
    protein: p,
    carbs: Math.round((rest - f * perGram.fat) / perGram.carbs),
    fat: f,
  };
}

/** The same split of another amount of energy. */
export const scaleGoals = (goals: NutritionGoals, energy: number) =>
  balance(
    energy,
    (goals.protein * energy) / goals.energy,
    (goals.fat * energy) / goals.energy,
  );

/** What a macro can take the place of: carbs give way to the others, and fat to carbs. */
const givesWay = (id: MacroId): MacroId => (id === "carbs" ? "fat" : "carbs");

/** The most grams a macro can have while the one that doesn't give way stays. */
export function macroRoom(goals: NutritionGoals, id: MacroId) {
  const kept = macros.find((m) => m.id !== id && m.id !== givesWay(id))!;
  const left = goals.energy - goals[kept.id] * kept.energy;
  return Math.max(0, Math.floor(left / perGram[id]));
}

/** Changes one macro and keeps the energy, by trading it against another. */
export function tradeMacro(
  goals: NutritionGoals,
  id: MacroId,
  grams: number,
): NutritionGoals {
  const other = givesWay(id);
  const room = macroRoom(goals, id);
  const amount = Math.min(room, Math.max(0, Math.round(grams)));
  const kept = macros.find((m) => m.id !== id && m.id !== other)!;
  const left =
    goals.energy - goals[kept.id] * kept.energy - amount * perGram[id];
  return {
    ...goals,
    [id]: amount,
    [other]: Math.max(0, Math.round(left / perGram[other])),
  };
}

/** How much a usual week moves someone, as a multiple of the energy used at rest. */
export const activityLevels = [
  { id: "sitting", label: "Mostly sitting", factor: 1.2 },
  { id: "light", label: "1–2 workouts a week", factor: 1.375 },
  { id: "moderate", label: "3–5 workouts a week", factor: 1.55 },
  { id: "high", label: "6–7 workouts a week", factor: 1.725 },
] as const;
export type ActivityLevel = (typeof activityLevels)[number]["id"];
/** What the weight should do, as a part of the energy that keeps it. */
export const weightAims = [
  { id: "lose", label: "Lose", factor: 0.8 },
  { id: "keep", label: "Maintain", factor: 1 },
  { id: "gain", label: "Gain", factor: 1.1 },
] as const;
export type WeightAim = (typeof weightAims)[number]["id"];

/** The formula rests on studies of adults. */
export const energyEstimateFrom = 18;
/** Eating less than this takes medical advice. */
const leastEnergy: Record<Sex, number> = { female: 1200, male: 1500 };
/** Losing weight below this body mass index is a health risk. */
const leastBodyMassIndex = 18.5;

export type GoalsEstimate =
  { goals: NutritionGoals } | { unfit: "young" | "underweight" };

/**
 * Goals from the energy a body uses, by Mifflin-St Jeor (1990). Protein is 1.6 g for
 * each kg, up to 30% of the energy, fat is 30%, and carbs are the rest.
 */
export function estimateGoals({
  sex,
  age,
  height,
  weight,
  activity,
  aim,
}: {
  sex: Sex;
  age: number;
  height: number;
  weight: number;
  activity: ActivityLevel;
  aim: WeightAim;
}): GoalsEstimate {
  if (age < energyEstimateFrom) return { unfit: "young" };
  if (aim === "lose" && bodyMassIndex(weight, height) < leastBodyMassIndex)
    return { unfit: "underweight" };
  const atRest =
    10 * weight + 6.25 * height - 5 * age + (sex === "male" ? 5 : -161);
  const used =
    atRest *
    activityLevels.find(({ id }) => id === activity)!.factor *
    weightAims.find(({ id }) => id === aim)!.factor;
  const energy = Math.min(
    energyRange.max,
    Math.max(leastEnergy[sex], Math.round(used / 50) * 50),
  );
  return {
    goals: balance(
      energy,
      Math.min(1.6 * weight, (0.3 * energy) / perGram.protein),
      (0.3 * energy) / perGram.fat,
    ),
  };
}
