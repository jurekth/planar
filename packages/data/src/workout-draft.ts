import {
  commonExercises,
  maxSets,
  sports,
  type Exercise,
  type ExerciseSet,
  type Sport,
  type WorkoutContent,
} from "@newfront/domain";
import { useState } from "react";
import { dayNote } from "./days";
import {
  exerciseHistories,
  exerciseKey,
  type ExerciseHistory,
  type Workout,
} from "./workouts";

export type SetDraft = {
  id: string;
  weight: number | undefined;
  reps: number | undefined;
};
export type ExerciseDraft = { id: string; name: string; sets: SetDraft[] };

const draftSets = (sets: ExerciseSet[]): SetDraft[] =>
  sets.map(({ weight, reps }) => ({
    id: crypto.randomUUID(),
    weight: weight ?? undefined,
    reps,
  }));
const draftExercises = (exercises: Exercise[]): ExerciseDraft[] =>
  exercises.map(({ name, sets }) => ({
    id: crypto.randomUUID(),
    name,
    sets: draftSets(sets),
  }));
export const blankExercise = (): ExerciseDraft => ({
  id: crypto.randomUUID(),
  name: "",
  sets: [{ id: crypto.randomUUID(), weight: undefined, reps: undefined }],
});
/** Sets mostly repeat the one before. */
export const withNextSet = (sets: SetDraft[]): SetDraft[] => [
  ...sets,
  { ...sets.at(-1)!, id: crypto.randomUUID() },
];

/** Names exercises from what is typed, those done before first. */
export function exerciseSuggestions(
  exercises: ExerciseDraft[],
  histories: ExerciseHistory[],
) {
  const taken = new Set(exercises.map(({ name }) => exerciseKey(name)));
  const known = [
    ...histories.map(({ name }) => name),
    ...commonExercises.filter(
      (name) => !histories.some(({ key }) => key === exerciseKey(name)),
    ),
  ];
  return {
    /** None once the name is one of them. */
    for(name: string) {
      const key = exerciseKey(name);
      return known.some((other) => exerciseKey(other) === key)
        ? []
        : known
            .filter(
              (other) =>
                exerciseKey(other).includes(key) &&
                !taken.has(exerciseKey(other)),
            )
            .slice(0, 6);
    },
    /** Names an exercise, which continues from the sets done last time. */
    pick({ sets }: ExerciseDraft, name: string): Partial<ExerciseDraft> {
      const before = histories.find((h) => h.key === exerciseKey(name))?.days;
      const untouched = sets.every(
        (s) => s.weight === undefined && s.reps === undefined,
      );
      return {
        name,
        sets:
          before && untouched
            ? draftSets(before.at(-1)!.sets.slice(0, maxSets))
            : sets,
      };
    },
  };
}

/** A workout being logged or changed. */
export function useWorkoutDraft({
  workout,
  workouts,
  day: initialDay,
}: {
  /** Null for a new workout. */
  workout: Workout | null;
  /** Every workout, latest first, to start from what was done before. */
  workouts: Workout[];
  /** The day a new workout starts on. */
  day: string;
}) {
  const saved = workout?.content;
  const [sport, setSport] = useState<Sport | null>(saved?.sport ?? null);
  const [choosing, setChoosing] = useState(!saved);
  // Following the sport's name leaves the field empty.
  const [name, setName] = useState(
    saved && saved.name !== sports[saved.sport].label ? saved.name : "",
  );
  const [minutes, setMinutes] = useState(saved?.minutes);
  const [distance, setDistance] = useState(saved?.distance ?? undefined);
  const [effort, setEffort] = useState(saved?.effort ?? null);
  const [day, setDay] = useState(workout?.day ?? initialDay);
  const [exercises, setExercises] = useState(() =>
    draftExercises(saved?.exercises ?? []),
  );
  const [notes, setNotes] = useState(saved?.notes ?? "");
  const others = workouts.filter(({ id }) => id !== workout?.id);
  const usual = others.filter(({ content }) => content.sport === sport);
  const lastSets = usual.find(({ content }) => content.exercises.length);
  return {
    sport,
    /** Whether the sport is still to be chosen. */
    choosing: !sport || choosing,
    changeSport: () => setChoosing(true),
    chooseSport(id: Sport) {
      setSport(id);
      setChoosing(false);
    },
    name,
    setName,
    minutes,
    setMinutes,
    distance,
    setDistance,
    effort,
    setEffort,
    day,
    setDay,
    exercises,
    setExercises,
    notes,
    setNotes,
    /** The latest other workout of the sport. */
    last: usual[0],
    histories: exerciseHistories(others),
    /** Starts from the exercises of the sport's last workout that had any. */
    lastTime: lastSets && {
      label: `Copy ${lastSets.content.name}, ${dayNote(lastSets.day)}`,
      run: () => setExercises(draftExercises(lastSets.content.exercises)),
    },
    /**
     * What to save. It needs a sport and a time, and a name and repetitions for every
     * exercise and set.
     */
    content(): WorkoutContent {
      const { label, measures } = sports[sport!];
      return {
        kind: "workout",
        sport: sport!,
        name: name.trim() || label,
        start: saved?.start ?? null,
        minutes: minutes!,
        distance: measures === "distance" ? distance || null : null,
        effort,
        exercises:
          measures === "sets"
            ? exercises.map(({ name, sets }) => ({
                name: name.trim(),
                sets: sets.map(({ weight, reps }) => ({
                  weight: weight || null,
                  reps: reps!,
                })),
              }))
            : [],
        notes: notes.trim(),
      };
    },
  };
}
