import { useGoalDraft } from "@newfront/data/goal-draft";
import type { GoalSources } from "@newfront/data/goal-measures";
import type { Goal, GoalContent, GoalMeasure } from "@newfront/domain";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { FigureInput } from "../../components/amount";
import { Problem, Row } from "../../components/controls";
import { DatePicker, Select } from "../../components/pickers";
import { Editor } from "../../components/sheet";
import { Text } from "../../components/text";

export function GoalEditor({
  goal,
  only,
  sources,
  onSave,
  ...props
}: Omit<
  Parameters<typeof Editor>[0],
  "title" | "children" | "onSubmit" | "disabled"
> & {
  /** Null for a new goal. */
  goal: Goal | null;
  /** What it counts, where that isn't a choice. */
  only?: GoalMeasure;
  sources: GoalSources;
  onSave: (content: GoalContent) => void;
}) {
  const { title, content, count, workout, target, repeats, dates } =
    useGoalDraft(goal, sources, only);
  /** Why the typed amount can't be used. */
  const [problem, setProblem] = useState<string>();
  return (
    <Editor
      {...props}
      title={title}
      disabled={!content}
      onSubmit={() => {
        if (content) onSave(content);
      }}
    >
      <View style={styles.rows}>
        {count && (
          <Row label="Count">
            <Select label="Count" {...count} />
          </Row>
        )}
        {workout && (
          <>
            <Row label="Sport">
              <Select label="Sport" {...workout.sport} />
            </Row>
            <Row label="Measured in">
              <Select label="Measured in" {...workout.of} />
            </Row>
          </>
        )}
        <Row label="Goal">
          <View style={styles.target}>
            <FigureInput
              key={String(target.time)}
              label="Goal"
              autoFocus={!!only && !goal}
              value={target.value}
              onChange={target.onChange}
              onProblem={setProblem}
              time={target.time}
              max={target.max}
              placeholder={target.placeholder}
            />
            {!!target.unit && <Text tone="muted">{target.unit}</Text>}
          </View>
        </Row>
        {problem && target.value === undefined && <Problem>{problem}</Problem>}
        <Row label="Repeats">
          <Select label="Repeats" {...repeats} />
        </Row>
        {dates && (
          <>
            <Row label="Count from">
              <DatePicker
                label="Count from"
                max={dates.value.due ?? undefined}
                value={dates.value.from}
                onChange={(from) => dates.onChange({ ...dates.value, from })}
              />
            </Row>
            <Row label="Reach by">
              <DatePicker
                label="Reach by"
                placeholder="No date"
                min={dates.value.from}
                value={dates.value.due}
                onChange={(due) => dates.onChange({ ...dates.value, due })}
                onClear={() => dates.onChange({ ...dates.value, due: null })}
              />
            </Row>
          </>
        )}
      </View>
    </Editor>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 6 },
  target: { flexDirection: "row", alignItems: "center", gap: 8 },
});
