import { z } from "zod";

/** Decides which formula estimates the energy a body uses. */
export const sex = z.enum(["female", "male"]);
export type Sex = z.infer<typeof sex>;
/** In centimeters. */
export const heightRange = { min: 50, max: 260 };
export const height = z.number().min(heightRange.min).max(heightRange.max);

/** What changes over time, so each is recorded by day. */
export const bodyMeasures = [
  { id: "weight", label: "Weight", unit: "kg", min: 20, max: 400 },
  { id: "bodyFat", label: "Body fat", unit: "%", min: 2, max: 75 },
  { id: "waist", label: "Waist", unit: "cm", min: 30, max: 250 },
] as const;
export type BodyMeasure = (typeof bodyMeasures)[number];
export type BodyMeasureId = BodyMeasure["id"];

const measured = (of: BodyMeasureId) => {
  const { min, max } = bodyMeasures.find(({ id }) => id === of)!;
  return z.number().min(min).max(max).nullable();
};
/** One day's measurements. Null means it wasn't measured. */
export const bodyContent = z.object({
  kind: z.literal("body"),
  weight: measured("weight"),
  bodyFat: measured("bodyFat"),
  waist: measured("waist"),
});
export type BodyContent = z.infer<typeof bodyContent>;

export const bodyMassIndex = (weight: number, height: number) =>
  weight / (height / 100) ** 2;
