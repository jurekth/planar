import { nutrient } from "@newfront/data/nutrition";
import {
  useGoalsEditor,
  useGoalsEstimate,
} from "@newfront/data/nutrition-goals";
import { amount } from "@newfront/data/vitals";
import {
  activityLevels,
  bodyMeasures,
  macros,
  weightAims,
  type NutritionGoals,
} from "@newfront/domain";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Amount, FigureInput, Slider } from "../../components/amount";
import { Button, Row, Segmented } from "../../components/controls";
import { Select } from "../../components/pickers";
import { Editor } from "../../components/sheet";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { DetailsRows } from "../health/body";
import { FigureRow } from "./fields";

/** A day's energy, and how the macros share it. */
export function GoalsEditor({ onClose }: { onClose: () => void }) {
  const { series } = useTheme();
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
        label="Estimate from my body"
        disabled={goals.pending}
        onPress={() => setEstimating(true)}
      />
      <Amount
        label="Energy"
        unit="kcal"
        value={goals.energy}
        onChange={goals.setEnergy}
        reach={4000}
        step={50}
        max={10000}
        color={series.energy}
      />
      {goals.macros.map(({ id, grams, share, reach, room, set }) => {
        const { label } = nutrient(id);
        return (
          <View key={id}>
            <View style={styles.macro}>
              <Text weight="medium" style={styles.fill}>
                {label}
                <Text size="mini" tone="muted">
                  {"  " + share}
                </Text>
              </Text>
              <FigureInput
                label={label + " in grams"}
                value={grams}
                max={room}
                onChange={set}
              />
              <Text size="mini" tone="muted">
                g
              </Text>
            </View>
            <Slider
              label={label}
              value={grams}
              onChange={set}
              max={reach}
              step={5}
              disabled={!goals.ready}
              color={series[id]}
              text={(value) => value + " g"}
            />
          </View>
        );
      })}
    </Editor>
  );
}

const weightRange = bodyMeasures.find(({ id }) => id === "weight")!;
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
      // A figure that can't be used leaves the estimate without one.
      disabled={!estimate.ready}
      onSubmit={estimate.save}
    >
      <Segmented
        label="Weight aim"
        options={weightAims.map(({ id, label }) => ({
          value: id,
          label,
          name: label + " weight",
        }))}
        value={estimate.aim}
        onChange={estimate.setAim}
      />
      <View>
        <DetailsRows editor={estimate.editor} onProblem={() => undefined} />
        <FigureRow
          name="Weight"
          label="Weight"
          unit="kg"
          min={weightRange.min}
          max={weightRange.max}
          value={estimate.weight}
          onChange={estimate.setWeight}
        />
        <Row label="Activity">
          <Select
            label="Activity"
            value={estimate.activity}
            options={activityLevels.map(({ id, label }) => ({
              value: id,
              label,
            }))}
            onChange={estimate.setActivity}
          />
        </Row>
      </View>
      <View style={styles.estimate}>
        {goals ? (
          <>
            <Text size="title" weight="semibold">
              {amount(goals.energy, "kcal")}
            </Text>
            <Text size="mini" tone="muted" align="center">
              {macros
                .map(
                  ({ id }) => `${nutrient(id).label} ${amount(goals[id], "g")}`,
                )
                .join(" · ")}
            </Text>
          </>
        ) : (
          <Text size="mini" tone="muted" align="center">
            {estimate.problem ?? "Fill in every field to see your estimate."}
          </Text>
        )}
      </View>
    </Editor>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  macro: { flexDirection: "row", alignItems: "center", gap: 8 },
  estimate: { minHeight: 56, alignItems: "center", justifyContent: "center" },
});
