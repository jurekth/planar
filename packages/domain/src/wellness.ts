import { z } from "zod";
import { ageMethod } from "./biological-age";
import { height, sex } from "./body";
import { nutrients, type NutrientId } from "./nutrients";
import { nutritionGoals, type NutritionGoals } from "./nutrition-goals";
import { themeId } from "./themes";

const minutes = z.int().min(0).max(1440).nullable();
export const sleepStage = z.enum(["awake", "light", "deep", "rem"]);
export type SleepStage = z.infer<typeof sleepStage>;
/** One day from a health source. Null means the source recorded nothing. */
export const healthReading = z.object({
  day: z.iso.date(),
  sleepMinutes: minutes,
  remMinutes: minutes,
  deepMinutes: minutes,
  awakeMinutes: minutes,
  bedtimeMinutes: z.int().min(0).max(1439).nullable(),
  /** The night in order: each stage starts where the one before it ended. */
  stages: z
    .array(z.object({ stage: sleepStage, minutes: z.int().min(1).max(1440) }))
    .nullable(),
  hrv: z.number().min(0).max(300).nullable(),
  restingHeartRate: z.number().min(20).max(200).nullable(),
  steps: z.int().min(0).nullable(),
  activeMinutes: minutes,
  recovery: z.int().min(0).max(100).nullable(),
  strain: z.number().min(0).max(21).nullable(),
  stress: z.int().min(0).max(100).nullable(),
});
export type HealthReading = z.infer<typeof healthReading>;
/** What a day should hold: the person's own goal, or else the adult daily value. */
export const dailyTarget = (id: NutrientId, goals: NutritionGoals) =>
  id in goals
    ? goals[id as keyof NutritionGoals]
    : nutrients.find((n) => n.id === id)!.daily;
/** Facts and choices about the person that the screens depend on. */
export const profile = z.object({
  /** Null until the person sets their own. */
  goals: nutritionGoals.nullable(),
  birthDate: z.iso
    .date()
    .refine((day) => day >= "1900-01-01" && Date.parse(day) <= Date.now())
    .nullable(),
  sex: sex.nullable(),
  height: height.nullable(),
  /** The one way biological age is estimated on every screen. */
  ageMethod,
  /** The chosen interface theme. Paid themes require active Optional Extras. */
  theme: themeId,
});
export type Profile = z.infer<typeof profile>;
export const healthSource = z.enum(["demo", "google"]);
export type HealthSource = z.infer<typeof healthSource>;
export const healthConnection = z.object({
  provider: healthSource,
  syncedAt: z.iso.datetime(),
  through: z.iso.date(),
});
export type HealthConnection = z.infer<typeof healthConnection>;
