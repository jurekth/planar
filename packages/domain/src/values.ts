/** What entries are made of. Other modules refer to these too. */
import { z } from "zod";

export const maxCount = 999999999;
// Entries reference these IDs, so an ID stays valid even when it is no longer suggested.
const catalogIds = [
  "Sleep",
  "Work",
  "Exercise",
  "Meals",
  "Learning",
  "Chores",
  "Social",
  "Hobbies",
  "Relaxation",
  "Other",
  "steps",
  "meditation",
  "mood",
  "reading",
  "running",
  "gym",
  "climbing",
  "energy",
] as const;
export const activityId = z.union([z.enum(catalogIds), z.uuid()]);
/** Quantities keep at most three decimals so repeated additions stay exact. */
export function roundAmount(value: number) {
  return Math.round(value * 1000) / 1000;
}
export const amount = z
  .number()
  .min(0)
  .max(maxCount)
  .refine((n) => roundAmount(n) === n);
/** The colors a person can give what they create. */
export const itemColors = [
  "blue",
  "teal",
  "green",
  "yellow",
  "orange",
  "pink",
  "purple",
  "gray",
] as const;
export type ItemColor = (typeof itemColors)[number];
