import {
  nutritionScore,
  scoreLevel,
  type NutritionGoals,
} from "@newfront/domain";
import { daysThrough, offsetDay, todayKey } from "./days";
import { mealsOn, nutrient, totals, type Meal } from "./nutrition";

/** Fewer say little about a week. */
const neededDays = 3;
/** Few enough to act on. */
const shownLowest = 4;

/** The score of the 7 days through `day`. Today is still adding up, so it waits until tomorrow. */
export function weekNutrition(
  meals: Meal[],
  day: string,
  goals: NutritionGoals,
) {
  const yesterday = offsetDay(todayKey(), -1);
  const days = daysThrough(day < yesterday ? day : yesterday, 7);
  const logged = days.flatMap((key) => {
    const eaten = mealsOn(meals, key);
    return eaten.length ? [totals(eaten)] : [];
  });
  if (logged.length < neededDays)
    return {
      kind: "missing",
      note: logged.length
        ? `${logged.length} of ${neededDays} days logged`
        : `Log ${neededDays} days of food`,
    } as const;
  const score = nutritionScore(logged, goals);
  if (!score)
    return {
      kind: "missing",
      note: "Foods list too few nutrients",
    } as const;
  return {
    kind: "ready",
    score,
    level: scoreLevel(score.total),
    /** What falls shortest of its target. */
    lowest: score.intakes
      .filter(({ reached }) => reached < 1)
      .toSorted((a, b) => a.reached - b.reached)
      .slice(0, shownLowest)
      .map(({ id, reached }) => ({
        id,
        label: nutrient(id).label,
        reached,
        // Never rounds up to a target it misses.
        value: Math.floor(reached * 100) + "%",
      })),
  } as const;
}
export type WeekNutrition = ReturnType<typeof weekNutrition>;
