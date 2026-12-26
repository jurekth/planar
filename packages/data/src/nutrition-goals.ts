import {
  ageOn,
  estimateGoals,
  macroRoom,
  macros,
  nutritionGoals,
  referenceGoals,
  scaleGoals,
  tradeMacro,
  type ActivityLevel,
  type NutritionGoals,
  type WeightAim,
} from "@newfront/domain";
import { useState } from "react";
import { useDetailsEditor, useSaveWeight } from "./body";
import { todayKey } from "./days";
import { percent } from "./nutrition";
import { useProfileEditor } from "./profile";

/** Edits a day's energy and how the macros share it, so they always add up to it. */
export function useGoalsEditor(onSaved: () => void) {
  const { profile, save, pending, error } = useProfileEditor(onSaved);
  /** The energy as typed. It is on its way to a usable amount while digits are missing. */
  const [energy, setEnergy] = useState<number | undefined>(
    profile?.goals?.energy ?? referenceGoals.energy,
  );
  /** The split chosen last. Other amounts of energy scale it, so none gets lost on the way. */
  const [split, setSplit] = useState(profile?.goals ?? referenceGoals);
  const scaled =
    energy === split.energy ? split : energy && scaleGoals(split, energy);
  const goals = nutritionGoals.safeParse(scaled).data;
  const shown = goals ?? split;
  return {
    energy,
    setEnergy: (value: number | undefined) =>
      setEnergy(value && Math.round(value)),
    macros: macros.map(({ id, energy: perGram }) => ({
      id,
      grams: shown[id],
      share: percent(shown[id] * perGram, shown.energy),
      /** All of the energy, so every slider has the same scale. */
      reach: Math.floor(shown.energy / perGram),
      room: macroRoom(shown, id),
      set: (grams: number | undefined) => {
        if (goals && grams !== undefined)
          setSplit(tradeMacro(goals, id, grams));
      },
    })),
    ready: !!goals,
    /** Takes over goals worked out elsewhere. */
    adopt(next: NutritionGoals) {
      setEnergy(next.energy);
      setSplit(next);
    },
    save: () => goals && save({ goals }),
    /** Returns to the reference goals. Absent while those apply. */
    reset: profile?.goals ? () => save({ goals: null }) : undefined,
    pending,
    error,
  };
}

const unfit = {
  young: "Estimates are for adults.",
  underweight:
    "This weight is already low for your height. Choose another aim.",
};
/** Works out goals from the body, and keeps what was entered for it. */
export function useGoalsEstimate(onEstimated: (goals: NutritionGoals) => void) {
  const [typedWeight, setWeight] = useState<{ value: number | undefined }>();
  const [activity, setActivity] = useState<ActivityLevel>();
  const [aim, setAim] = useState<WeightAim>("keep");
  const body = useSaveWeight();
  const weight = typedWeight ? typedWeight.value : body.latest;
  const editor = useDetailsEditor(() => goals && onEstimated(goals));
  const { birthDate, sex, height } = editor.details;
  const estimate =
    birthDate && sex && height && weight && activity
      ? estimateGoals({
          age: ageOn(birthDate, todayKey()),
          sex,
          height,
          weight,
          activity,
          aim,
        })
      : null;
  const goals = estimate && "goals" in estimate ? estimate.goals : undefined;
  return {
    editor,
    weight,
    setWeight: (value: number | undefined) => setWeight({ value }),
    activity,
    setActivity,
    aim,
    setAim,
    goals,
    problem: estimate && "unfit" in estimate ? unfit[estimate.unfit] : null,
    ready: !!goals && body.loaded,
    save() {
      if (weight)
        void body.save(weight).then(
          editor.save,
          // The open dialog shows the error.
          () => undefined,
        );
    },
    pending: body.pending || editor.pending,
    error: body.error ?? editor.error,
  };
}
