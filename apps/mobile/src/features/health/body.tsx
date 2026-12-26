import {
  sexOptions,
  useBody,
  useBodyEditor,
  useDetailsEditor,
  type DetailsEditor as Details,
} from "@newfront/data/body";
import { todayKey } from "@newfront/data/days";
import { heightRange } from "@newfront/domain";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Loading, Row, Segmented } from "../../components/controls";
import { Panel } from "../../components/panel";
import { DatePicker, Select } from "../../components/pickers";
import { Editor } from "../../components/sheet";
import { Text } from "../../components/text";
import { TrendChart } from "../../components/trend-chart";
import { FigureRow } from "../meals/fields";

/** Weight, body fat and waist over the last year, with height beside them. */
export function BodyPanel() {
  const { query, body } = useBody();
  const [opened, setOpened] = useState<"measurements" | "details">();
  const close = () => setOpened(undefined);
  const prompt = (text: string, label: string, run: () => void) => (
    <View style={styles.prompt}>
      <Text tone="muted">{text}</Text>
      <Button size="small" variant="secondary" label={label} onPress={run} />
    </View>
  );
  return (
    <>
      {body ? (
        <TrendChart
          label="Body"
          {...body.trend}
          selected={body.day}
          onSelect={body.pick}
          actions={
            <Button
              size="small"
              variant="secondary"
              label={body.picked ? "Edit day" : "Add"}
              accessibilityLabel={
                body.picked ? "Edit day’s measurements" : "Add measurements"
              }
              onPress={() => setOpened("measurements")}
            />
          }
        >
          {body.measures.length > 1 && (
            <Segmented
              label="Measurement"
              options={body.measures.map(({ id, label }) => ({
                value: id,
                label,
              }))}
              value={body.measure}
              onChange={body.choose}
            />
          )}
          <View style={styles.facts}>
            <Text size="mini" tone="muted" style={styles.fill}>
              {body.facts
                .map(({ label, value }) => `${label} ${value}`)
                .join(" · ")}
            </Text>
            <Button
              size="small"
              variant="plain"
              label="Personal details"
              onPress={() => setOpened("details")}
            />
          </View>
        </TrendChart>
      ) : (
        <Panel title="Body">
          {body === null ? (
            prompt(
              "Follow your weight, body fat and waist over time.",
              "Add measurements",
              () => setOpened("measurements"),
            )
          ) : query.isError ? (
            prompt("Couldn’t load your measurements.", "Try again", () => {
              void query.refetch();
            })
          ) : (
            <Loading label="Loading measurements" />
          )}
        </Panel>
      )}
      {opened === "measurements" && (
        <BodyEditor day={body?.picked ?? todayKey()} onClose={close} />
      )}
      {opened === "details" && <DetailsEditor onClose={close} />}
    </>
  );
}

/** What was measured on one day. Another day brings up its own record. */
function BodyEditor({ day, onClose }: { day: string; onClose: () => void }) {
  const editor = useBodyEditor(day, onClose);
  const [problems, setProblems] = useState<Record<string, string | undefined>>(
    {},
  );
  return (
    <Editor
      title="Body measurements"
      pending={editor.pending}
      error={editor.error}
      onClose={onClose}
      disabled={!editor.ready || Object.values(problems).some(Boolean)}
      remove={editor.remove && { label: "Delete", run: editor.remove }}
      onSubmit={editor.save}
    >
      <View>
        <Row label="Date">
          <DatePicker
            label="Date"
            max={todayKey()}
            value={editor.day}
            onChange={(next) => {
              setProblems({});
              editor.setDay(next);
            }}
            disabled={editor.pending}
          />
        </Row>
        {editor.fields.map(({ id, label, ...field }) => (
          <FigureRow
            key={editor.day + id}
            {...field}
            name={label}
            label={label}
            onProblem={(problem) => setProblems({ ...problems, [id]: problem })}
          />
        ))}
      </View>
    </Editor>
  );
}

/** The rows for what stays the same about the person. */
export function DetailsRows({
  editor,
  onProblem,
}: {
  editor: Details;
  /** Told why the height can't be used, or undefined once it can. */
  onProblem: (problem: string | undefined) => void;
}) {
  const { details, change, pending } = editor;
  return (
    <>
      <Row label="Birth date">
        <DatePicker
          label="Birth date"
          startWith="year"
          max={todayKey()}
          value={details.birthDate}
          onChange={(birthDate) => change({ birthDate })}
          onClear={() => change({ birthDate: null })}
          disabled={pending}
        />
      </Row>
      <Row label="Sex">
        <Select
          label="Sex"
          value={details.sex ?? undefined}
          options={[
            ...(details.sex
              ? [{ value: "none" as const, label: "Not set" }]
              : []),
            ...sexOptions,
          ]}
          onChange={(sex) => change({ sex: sex === "none" ? null : sex })}
          disabled={pending}
        />
      </Row>
      <FigureRow
        name="Height"
        label="Height"
        unit="cm"
        {...heightRange}
        value={details.height ?? undefined}
        onChange={(height) => change({ height: height ?? null })}
        onProblem={onProblem}
      />
    </>
  );
}

export function DetailsEditor({ onClose }: { onClose: () => void }) {
  const editor = useDetailsEditor(onClose);
  const [problem, setProblem] = useState<string>();
  return (
    <Editor
      title="Personal details"
      pending={editor.pending}
      error={editor.error}
      onClose={onClose}
      disabled={!!problem}
      onSubmit={editor.save}
    >
      <View>
        <DetailsRows editor={editor} onProblem={setProblem} />
      </View>
      <Text size="mini" tone="muted">
        Used for biological age, BMI and calorie estimates.
      </Text>
    </Editor>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  prompt: { alignItems: "flex-start", gap: 12 },
  facts: { flexDirection: "row", alignItems: "center", gap: 8 },
});
