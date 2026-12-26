import { z } from "zod";
import { addMonths, moveDay, weekStart } from "./calendar";
import { activityId, amount } from "./values";
import { sportIds, sports } from "./workouts";

const day = z.iso
  .date()
  .refine((day) => day >= "1900-01-01" && day < "2200-01-01");
/** Something recorded that adds up from day to day. */
export const goalMeasure = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("habit"), id: activityId }),
  z.object({
    kind: z.literal("health"),
    of: z.enum(["steps", "activeMinutes", "sleepMinutes"]),
  }),
  z
    .object({
      kind: z.literal("workout"),
      /** Null counts every sport. */
      sport: z.enum(sportIds).nullable(),
      of: z.enum(["sessions", "minutes", "distance"]),
    })
    .refine(
      ({ sport, of }) =>
        of !== "distance" ||
        (sport !== null && sports[sport].measures === "distance"),
      "The sport doesn't record this",
    ),
]);
export type GoalMeasure = z.infer<typeof goalMeasure>;
export const goalPeriods = ["day", "week", "month", "year"] as const;
export type GoalPeriod = (typeof goalPeriods)[number];
export const goalContent = z.object({
  measure: goalMeasure,
  /** In the measure's own unit, where durations are minutes. */
  target: amount.positive(),
  /** Starts over every period, or is reached once. */
  span: z.union([
    z.object({ every: z.enum(goalPeriods) }),
    z
      .object({ from: day, due: day.nullable() })
      .refine(({ from, due }) => due === null || due >= from),
  ]),
});
export type GoalContent = z.infer<typeof goalContent>;
export const goal = z.object({
  id: z.uuid(),
  version: z.uuid(),
  content: goalContent,
});
export type Goal = z.infer<typeof goal>;

/** The first and last day of the period that holds `day`. Weeks start on Monday. */
export function periodAt(every: GoalPeriod, day: string) {
  switch (every) {
    case "day":
      return { from: day, to: day };
    case "week": {
      const from = weekStart(day);
      return { from, to: moveDay(from, 6) };
    }
    case "month":
      return { from: addMonths(day, 0), to: moveDay(addMonths(day, 1), -1) };
    case "year":
      return {
        from: day.slice(0, 4) + "-01-01",
        to: day.slice(0, 4) + "-12-31",
      };
  }
}
