import { z } from "zod";

type SportDefinition = {
  label: string;
  /** What a session records besides its time. */
  measures: "distance" | "sets" | null;
};
const define = <Id extends string>(sports: Record<Id, SportDefinition>) =>
  sports;
/** Workouts keep these IDs, so one stays valid even when it is no longer offered. */
export const sports = define({
  running: { label: "Running", measures: "distance" },
  strength: { label: "Strength", measures: "sets" },
  cycling: { label: "Cycling", measures: "distance" },
  swimming: { label: "Swimming", measures: "distance" },
  walking: { label: "Walking", measures: "distance" },
  hiking: { label: "Hiking", measures: "distance" },
  climbing: { label: "Climbing", measures: null },
  yoga: { label: "Yoga", measures: null },
  football: { label: "Football", measures: null },
  basketball: { label: "Basketball", measures: null },
  tennis: { label: "Tennis", measures: null },
  rowing: { label: "Rowing", measures: "distance" },
  skiing: { label: "Skiing", measures: "distance" },
  intervals: { label: "Intervals", measures: "sets" },
  dance: { label: "Dance", measures: null },
  other: { label: "Other", measures: null },
});
export type Sport = keyof typeof sports;
export const sportIds = Object.keys(sports) as [Sport, ...Sport[]];

export const maxDistance = 2000;
export const maxWeight = 1000;
export const maxReps = 1000;
export const maxExercises = 30;
export const maxSets = 30;
/** At most three decimals. */
const exact = (n: number) => Math.round(n * 1000) / 1000 === n;
const exerciseSet = z.object({
  /** In kilograms, or null without added weight. */
  weight: z.number().positive().max(maxWeight).refine(exact).nullable(),
  reps: z.int().min(1).max(maxReps),
});
export type ExerciseSet = z.infer<typeof exerciseSet>;
export const exerciseName = z.string().trim().min(1).max(60);
const exercise = z.object({
  name: exerciseName,
  sets: z.array(exerciseSet).min(1).max(maxSets),
});
export type Exercise = z.infer<typeof exercise>;
/** One session of a sport. */
export const workoutContent = z
  .object({
    kind: z.literal("workout"),
    sport: z.enum(sportIds),
    /** The sport's own name until the user gives another. */
    name: z.string().trim().min(1).max(60),
    /** Minutes after midnight, or null where only the day is known. */
    start: z.int().min(0).max(1439).nullable(),
    minutes: z.int().min(1).max(1440),
    /** In kilometers. */
    distance: z.number().positive().max(maxDistance).refine(exact).nullable(),
    /** From 1 for easy to 5 for all out. */
    effort: z.int().min(1).max(5).nullable(),
    exercises: z.array(exercise).max(maxExercises),
    notes: z.string().trim().max(5000),
  })
  .refine(
    ({ sport, distance, exercises }) =>
      (distance === null || sports[sport].measures === "distance") &&
      (!exercises.length || sports[sport].measures === "sets"),
    "The sport doesn't record this",
  );
export type WorkoutContent = z.infer<typeof workoutContent>;

/** Exercises to start from until the user has their own. */
export const commonExercises = [
  "Squat",
  "Bench press",
  "Deadlift",
  "Overhead press",
  "Barbell row",
  "Pull-up",
  "Romanian deadlift",
  "Leg press",
  "Lat pulldown",
  "Dumbbell press",
  "Lunge",
  "Push-up",
  "Dip",
  "Biceps curl",
  "Triceps extension",
  "Lateral raise",
  "Leg curl",
  "Leg extension",
  "Calf raise",
  "Hip thrust",
];
