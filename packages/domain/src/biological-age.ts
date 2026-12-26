import { z } from "zod";

/**
 * Ways to estimate a biological age. They measure different things and disagree by
 * years, so a person follows one at a time and every screen shows that one.
 */
export const ageMethod = z.enum(["blood", "wearable"]);
export type AgeMethod = z.infer<typeof ageMethod>;

/** Both methods rest on studies of adults. */
export const biologicalAgeFrom = 20;

export type EstimatedAge = {
  day: string;
  /** Calendar age on that day. */
  age: number;
  biologicalAge: number;
};

export const daysBetween = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 86_400_000;
export const ageOn = (birthDate: string, day: string) =>
  daysBetween(birthDate, day) / 365.2425;
