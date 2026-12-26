import { useState } from "react";
import {
  activityLevels,
  macros,
  weightAims,
  type ActivityLevel,
  type NutritionGoals,
} from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Segmented } from "@newfront/ui/components/segmented";
import { Select } from "@newfront/ui/components/select";
import { Slider } from "@newfront/ui/components/slider";
import { nutrient } from "@newfront/data/nutrition";
import {
  useGoalsEditor,
  useGoalsEstimate,
} from "@newfront/data/nutrition-goals";
import { amount } from "@newfront/data/vitals";
import { Amount, FigureInput } from "@/components/amount";
import { Editor } from "@/features/dashboard/editors";
import { BodyRows } from "./body";

/** A day's energy, and how the macros share it. */
export function GoalsEditor({ onClose }: { onClose: () => void }) {
  const goals = useGoalsEditor(onClose);
  const { reset } = goals;
  const [estimating, setEstimating] = useState(false);
  if (estimating)
    return (
      <EstimateEditor
        onClose={() => setEstimating(false)}
        onEstimated={(next) => {
          goals.adopt(next);
          setEstimating(false);
        }}
      />
    );
  return (
    <Editor
      title="Daily goals"
      pending={goals.pending}
      error={goals.error}
      onClose={onClose}
      disabled={!goals.ready}
      remove={reset && { label: "Reset", run: reset }}
      onSubmit={goals.save}
    >
      <Button
        variant="secondary"
        disabled={goals.pending}
        onClick={() => setEstimating(true)}
      >
        Estimate from my body
      </Button>
      <div className="energy-goal" data-series="energy">
        <Amount
          label="Energy"
          unit="kcal"
          value={goals.energy}
          onChange={goals.setEnergy}
          reach={4000}
          step={50}
          max={10000}
        />
      </div>
      <div className="macro-goals">
        {goals.macros.map(({ id, grams, share, reach, room, set }) => (
          <div key={id} data-series={id}>
            <label>
              <span>
                {nutrient(id).label}
                <small>{share}</small>
              </span>
              <span>
                <FigureInput
                  label={nutrient(id).label + " in grams"}
                  value={grams}
                  max={room}
                  onChange={set}
                />
                g
              </span>
            </label>
            <Slider
              aria-label={nutrient(id).label}
              value={grams}
              onValueChange={set}
              max={reach}
              step={5}
              disabled={!goals.ready}
              text={(value) => value + " g"}
            />
          </div>
        ))}
      </div>
    </Editor>
  );
}

/** Asks for what the energy a body uses depends on, and works out goals from it. */
function EstimateEditor({
  onClose,
  onEstimated,
}: {
  onClose: () => void;
  onEstimated: (goals: NutritionGoals) => void;
}) {
  const estimate = useGoalsEstimate(onEstimated);
  const { goals } = estimate;
  return (
    <Editor
      title="Estimate goals"
      saveLabel="Use estimate"
      pending={estimate.pending}
      error={estimate.error}
      onClose={onClose}
      disabled={!estimate.ready}
      onSubmit={estimate.save}
    >
      <Segmented
        aria-label="Weight aim"
        options={weightAims.map(({ id, label }) => ({
          value: id,
          label: label + " weight",
        }))}
        value={estimate.aim}
        onValueChange={estimate.setAim}
      />
      <BodyRows
        editor={estimate.editor}
        weight={estimate.weight}
        onWeight={estimate.setWeight}
      >
        <label>
          Activity
          <Select
            aria-label="Activity"
            value={estimate.activity ?? ""}
            options={activityLevels.map(({ id, label }) => ({
              value: id,
              label,
            }))}
            onValueChange={(id) => estimate.setActivity(id as ActivityLevel)}
          />
        </label>
      </BodyRows>
      <div className="goals-estimate" role="status">
        {goals ? (
          <>
            <strong>{amount(goals.energy, "kcal")}</strong>
            <span>
              {macros
                .map(
                  ({ id }) => `${nutrient(id).label} ${amount(goals[id], "g")}`,
                )
                .join(" · ")}
            </span>
          </>
        ) : (
          <span>
            {estimate.problem ?? "Fill in every field to see your estimate."}
          </span>
        )}
      </div>
    </Editor>
  );
}
