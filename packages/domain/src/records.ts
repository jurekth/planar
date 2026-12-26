import { z } from "zod";
import { bodyContent } from "./body";
import { changeOf } from "./changes";
import { servedFood } from "./foods";
import { healthSource } from "./wellness";
import { workoutContent } from "./workouts";

export const mealSlots = ["Breakfast", "Lunch", "Dinner", "Snack"] as const;
/** One food or dish eaten at a meal. */
const mealContent = servedFood.extend({
  kind: z.literal("meal"),
  slot: z.enum(mealSlots),
});
export type MealContent = z.infer<typeof mealContent>;

export const clinicalGroups = [
  "Vitals",
  "Blood count",
  "Lipids",
  "Metabolic",
  "Organs",
  "Vitamins and iron",
  "Other",
] as const;
export type ClinicalGroup = (typeof clinicalGroups)[number];
/** Ranges differ between laboratories, so each result keeps the one it was reported with. */
const testDefinition = z.object({
  name: z.string().trim().min(1).max(60),
  group: z.enum(clinicalGroups),
  unit: z.string().trim().max(20),
  low: z.number().nullable(),
  high: z.number().nullable(),
});
export type TestDefinition = z.infer<typeof testDefinition>;
const clinicalContent = testDefinition.extend({
  kind: z.literal("clinical"),
  value: z.number().min(-1000000).max(1000000),
});
export type ClinicalContent = z.infer<typeof clinicalContent>;

const test = (
  group: ClinicalGroup,
  name: string,
  unit: string,
  low: number | null,
  high: number | null,
): TestDefinition => ({ group, name, unit, low, high });
/** Common tests with typical adult ranges to start from. */
export const commonTests: TestDefinition[] = [
  test("Vitals", "Systolic pressure", "mmHg", 90, 120),
  test("Vitals", "Diastolic pressure", "mmHg", 60, 80),
  test("Vitals", "Oxygen saturation", "%", 95, 100),
  test("Vitals", "Body temperature", "°C", 36.1, 37.2),
  test("Blood count", "Hemoglobin", "g/dL", 12, 17.5),
  test("Blood count", "Hematocrit", "%", 36, 50),
  test("Blood count", "White blood cells", "10⁹/L", 4, 11),
  test("Blood count", "Platelets", "10⁹/L", 150, 400),
  test("Lipids", "Total cholesterol", "mg/dL", null, 200),
  test("Lipids", "LDL cholesterol", "mg/dL", null, 100),
  test("Lipids", "HDL cholesterol", "mg/dL", 40, null),
  test("Lipids", "Triglycerides", "mg/dL", null, 150),
  test("Metabolic", "Fasting glucose", "mg/dL", 70, 99),
  test("Metabolic", "HbA1c", "%", 4, 5.6),
  test("Metabolic", "TSH", "mIU/L", 0.4, 4),
  test("Metabolic", "C-reactive protein", "mg/L", null, 5),
  test("Organs", "Creatinine", "mg/dL", 0.6, 1.3),
  test("Organs", "ALT", "U/L", 7, 56),
  test("Organs", "AST", "U/L", 10, 40),
  test("Vitamins and iron", "Vitamin D", "ng/mL", 30, 100),
  test("Vitamins and iron", "Vitamin B12", "pg/mL", 200, 900),
  test("Vitamins and iron", "Ferritin", "ng/mL", 30, 300),
  // Imported sample results take their IDs from this order, so new tests go last.
  test("Organs", "Albumin", "g/dL", 3.5, 5),
  test("Organs", "Alkaline phosphatase", "U/L", 44, 147),
  test("Blood count", "Lymphocytes", "%", 20, 40),
  test("Blood count", "Mean cell volume", "fL", 80, 100),
  test("Blood count", "Red cell width", "%", 11.5, 14.5),
];

export const recordContent = z
  .discriminatedUnion("kind", [
    mealContent,
    clinicalContent,
    workoutContent,
    bodyContent,
  ])
  .refine(
    (content) =>
      content.kind !== "clinical" ||
      content.low === null ||
      content.high === null ||
      content.low <= content.high,
    "The range must start below its end",
  )
  .refine(
    (content) =>
      content.kind !== "body" ||
      content.weight !== null ||
      content.bodyFat !== null ||
      content.waist !== null,
    "Enter at least one measurement",
  );
export type RecordContent = z.infer<typeof recordContent>;
export const recordChange = changeOf(
  z.object({ day: z.iso.date(), content: recordContent }),
);
/** Something noted on a day, any number of times: a meal, a clinical result, a workout or body measurements. */
export const dayRecord = z.object({
  id: z.uuid(),
  day: z.iso.date(),
  version: z.uuid(),
  /** Where it was imported from. Saving an edit makes the record the user's own, with no source. */
  source: healthSource.nullable(),
  content: recordContent,
});
export type DayRecord<C extends RecordContent = RecordContent> = Omit<
  z.infer<typeof dayRecord>,
  "content"
> & { content: C };
